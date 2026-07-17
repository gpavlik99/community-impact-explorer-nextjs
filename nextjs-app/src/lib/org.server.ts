// Organization profile aggregator.
// Pulls statewide CTHRU rows for a vendor or agency, plus an AI-generated
// "what they do + likely website" enrichment cached in Lovable Cloud.
import { socrataFetch } from "@/lib/socrata.server";
import { DATASETS } from "@/lib/datasets/registry";
import { supabaseAdmin } from "@/integrations/supabase/client.flexible.server";
import { classify, CATEGORIES } from "@/lib/categories";
import { aiChatCompletion, hasAiKey } from "@/lib/ai-gateway.server";

const M = DATASETS.cthru_spending;

function cleanLabel(s: string): string {
  return s.replace(/^\([^)]+\)\s*/, "").trim() || s;
}
function escSoql(s: string): string {
  return s.replace(/'/g, "''");
}

export type OrgKind = "vendor" | "agency";

export type OrgInfo = {
  website: string | null;
  description: string;
  generated: boolean;
};

export type OrgProfileResult = {
  kind: OrgKind;
  name: string;
  info: OrgInfo;
  total: number;
  rowCount: number;
  byYear: { year: string; amount: number }[];
  byTown: { town: string; amount: number }[];
  byCounterpart: { name: string; amount: number }[]; // agencies (for vendor view) or vendors (for agency view)
  byCategory: { key: string; label: string; color: string; amount: number }[];
  topPrograms: { program: string; amount: number }[];
  fetchedAt: string;
  fromCache: boolean;
  error?: string;
};

/**
 * Fetch a statewide rollup for a vendor or an agency.
 * For vendors we filter on the vendor field; for agencies on the department field.
 */
export async function fetchOrgProfile(kind: OrgKind, name: string): Promise<OrgProfileResult> {
  const filterField = kind === "vendor" ? M.partnerField! : M.agencyField!;
  // Counterpart = the "other side" of the relationship.
  const counterpartField = kind === "vendor" ? M.agencyField! : M.partnerField!;

  const where = `state='MA' AND upper(${filterField}) like upper('%${escSoql(name)}%')`;

  const res = await socrataFetch<Record<string, string>>({
    domain: M.domain,
    dataset: M.dataset,
    townSlug: `org:${kind}:${name}`,
    params: {
      $where: where,
      $select: [
        `${M.dateField} as year`,
        `${M.townField} as town`,
        `${counterpartField} as counterpart`,
        `${M.purposeField} as purpose`,
        `${M.programField} as program`,
        `sum(${M.amountField}) as amount`,
      ].join(", "),
      $group: `year, town, counterpart, purpose, program`,
      $order: "amount DESC",
      $limit: 5000,
    },
  });

  const rows = (res.data ?? []).map((r) => {
    const purpose = cleanLabel(String(r.purpose ?? ""));
    const program = cleanLabel(String(r.program ?? ""));
    return {
      amount: Number(r.amount ?? 0),
      year: String(r.year ?? ""),
      town: cleanLabel(String(r.town ?? "Unknown")),
      counterpart: cleanLabel(String(r.counterpart ?? "Unknown")),
      purpose,
      program,
      categoryKey: classify(purpose, program).key,
    };
  });

  const total = rows.reduce((a, b) => a + b.amount, 0);

  const sumBy = <T extends string>(
    key: "year" | "town" | "counterpart" | "program" | "categoryKey",
  ) => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(String(r[key]), (m.get(String(r[key])) ?? 0) + r.amount);
    return Array.from(m, ([k, v]) => ({ k: k as T, amount: v }));
  };

  const byYear = sumBy("year")
    .map((x) => ({ year: x.k, amount: x.amount }))
    .sort((a, b) => a.year.localeCompare(b.year));
  const byTown = sumBy("town")
    .map((x) => ({ town: x.k, amount: x.amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 15);
  const byCounterpart = sumBy("counterpart")
    .map((x) => ({ name: x.k, amount: x.amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 15);
  const topPrograms = sumBy("program")
    .map((x) => ({ program: x.k, amount: x.amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);
  const byCategory = sumBy("categoryKey")
    .map((x) => {
      const meta = CATEGORIES[x.k] ?? CATEGORIES.other;
      return { key: x.k, label: meta.label, color: meta.color, amount: x.amount };
    })
    .sort((a, b) => b.amount - a.amount);

  const info = await enrichOrgInfo(kind, name);

  return {
    kind,
    name,
    info,
    total,
    rowCount: rows.length,
    byYear,
    byTown,
    byCounterpart,
    byCategory,
    topPrograms,
    fetchedAt: res.fetchedAt,
    fromCache: res.fromCache,
    error: res.error,
  };
}

// ---------------------------------------------------------------------------
// AI enrichment: ask the gateway for a short description + likely website.
// Cached in org_info_cache so we only call once per org.
// ---------------------------------------------------------------------------

async function enrichOrgInfo(kind: OrgKind, name: string): Promise<OrgInfo> {
  const orgKey = `${kind}:${name.toLowerCase()}`;
  const { data: cached } = await supabaseAdmin
    .from("org_info_cache")
    .select("info")
    .eq("org_key", orgKey)
    .maybeSingle();
  if (cached?.info) {
    const c = cached.info as { website: string | null; description: string };
    return { website: c.website ?? null, description: c.description ?? "", generated: false };
  }

  if (!hasAiKey()) {
    return { website: null, description: "", generated: false };
  }

  const sys =
    kind === "vendor"
      ? "You identify Massachusetts vendors and grant recipients. Return only the JSON tool call."
      : "You identify Massachusetts state agencies and departments. Return only the JSON tool call.";

  const userPrompt =
    kind === "vendor"
      ? `Vendor / recipient name (as it appears in Commonwealth payment records): "${name}".\n` +
        `Identify what this organization most likely is and its official website if you are confident. ` +
        `If you are not confident, return null for website. Description should be one sentence, neutral, no marketing language.`
      : `Massachusetts state agency / department name (as it appears in CTHRU): "${name}".\n` +
        `Provide the official mass.gov page if known. Description should be one sentence describing what the agency does.`;

  try {
    const res = await aiChatCompletion({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: sys },
        { role: "user", content: userPrompt },
      ],
      tools: [
        {
          type: "function",
          function: {
            name: "set_org_info",
            description: "Return the organization's website and a one-sentence description.",
            parameters: {
              type: "object",
              properties: {
                website: {
                  type: ["string", "null"],
                  description: "Full https URL to the official site, or null if unknown.",
                },
                description: {
                  type: "string",
                  description: "One neutral sentence (max 220 chars) describing what this org does.",
                },
              },
              required: ["website", "description"],
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "set_org_info" } },
    });

    if (!res.ok) {
      return { website: null, description: "", generated: false };
    }
    const data = (await res.json()) as {
      choices?: { message?: { tool_calls?: { function?: { arguments?: string } }[] } }[];
    };
    const raw = data.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
    if (!raw) return { website: null, description: "", generated: false };
    const parsed = JSON.parse(raw) as { website?: string | null; description?: string };

    // Sanitize website
    let website: string | null = null;
    if (parsed.website && typeof parsed.website === "string") {
      try {
        const u = new URL(parsed.website.startsWith("http") ? parsed.website : `https://${parsed.website}`);
        if (u.protocol === "http:" || u.protocol === "https:") website = u.toString();
      } catch {
        website = null;
      }
    }
    const description = String(parsed.description ?? "").slice(0, 280);

    await supabaseAdmin
      .from("org_info_cache")
      .upsert({ org_key: orgKey, info: { website, description } as never });

    return { website, description, generated: true };
  } catch {
    return { website: null, description: "", generated: false };
  }
}
