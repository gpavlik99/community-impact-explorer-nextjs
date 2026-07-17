import { supabaseAdmin } from "@/integrations/supabase/client.flexible.server";
import { fetchTownSpending } from "@/lib/datasets/cthru.server";
import { aiChatCompletion, hasAiKey } from "@/lib/ai-gateway.server";

const SYSTEM = `You write short, neutral, plain-language summaries of public Massachusetts state spending data for residents.

Strict rules:
- Plain English. No jargon. No bullet lists. No headings. No emojis.
- Do NOT speculate. Do NOT imply fraud, waste, favoritism, mismanagement, political influence, or wrongdoing.
- Do NOT rank organizations politically or assign blame.
- Acknowledge the data is incomplete and only reflects what is published in state datasets.
- Round dollar amounts to the nearest million or thousand for readability ("about $24 million", "roughly $1.2M").
- Do NOT add your own "Sources" line — sources are appended automatically.

You must return STRICT JSON of the form:
{
  "overview": "2-3 short sentences describing what is happening in the community in plain language.",
  "insight": "1-2 sentences explaining what the data means — e.g. which categories dominate, whether funding grew or shrank, how concentrated it is."
}
No commentary outside the JSON.`;

export async function getCommunitySummary(slug: string) {
  // 7-day cache
  const { data: cached } = await supabaseAdmin
    .from("ai_summary_cache")
    .select("summary, generated_at")
    .eq("town_slug", slug)
    .maybeSingle();
  if (cached) {
    const age = Date.now() - new Date(cached.generated_at).getTime();
    if (age < 7 * 24 * 60 * 60 * 1000) {
      return parseCached(cached.summary);
    }
  }

  const { data: town } = await supabaseAdmin
    .from("municipalities")
    .select("name, kind, county, population")
    .eq("slug", slug)
    .maybeSingle();
  if (!town) throw new Error("Town not found");

  const spending = await fetchTownSpending(town.name);
  const top = spending.byAgency.slice(0, 5).map((a) => `${a.agency}: $${Math.round(a.amount).toLocaleString()}`).join("; ");
  const years = spending.byYear.map((y) => `${y.year}: $${Math.round(y.amount).toLocaleString()}`).join("; ");
  const cats = spending.byCategory.slice(0, 5).map((c) => `${c.label}: $${Math.round(c.amount).toLocaleString()} across ${c.programCount} programs`).join("; ");
  const programs = spending.byProgram.slice(0, 6).map((p) => `${p.program}: $${Math.round(p.amount).toLocaleString()}`).join("; ");

  // Year-over-year direction (last two FYs in chronological order)
  const yr = spending.byYear;
  let trend = "";
  if (yr.length >= 2) {
    const last = yr[yr.length - 1];
    const prev = yr[yr.length - 2];
    const pct = prev.amount > 0 ? ((last.amount - prev.amount) / prev.amount) * 100 : 0;
    trend = `Most recent fiscal year change vs prior year: ${pct >= 0 ? "+" : ""}${pct.toFixed(0)}%.`;
  }

  const userPrompt = `Town: ${town.name} (${town.kind}, ${town.county} County, pop ${town.population ?? "n/a"}).
Total visible state payments connected to this community: $${Math.round(spending.total).toLocaleString()}.
Number of organizations involved: ${spending.byVendor.length}.
Number of distinct programs: ${spending.byProgram.length}.
By fiscal year — ${years || "no data"}.
${trend}
Top agencies — ${top || "no data"}.
Funding categories — ${cats || "no data"}.
Specific programs / appropriations — ${programs || "no data"}.

Write the JSON now. Overview should describe what is happening. Insight should explain what the numbers mean (concentration, dominant categories, direction of change).`;

  if (!hasAiKey()) {
    return {
      overview: "AI summary is not configured for this project.",
      insight: "",
      sources: "",
      cached: false,
    };
  }

  const res = await aiChatCompletion({
    model: "google/gemini-2.5-flash",
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return {
      overview: `Unable to generate summary right now (${res.status}).`,
      insight: "",
      sources: "",
      cached: false,
      error: text.slice(0, 200),
    };
  }
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const body = json.choices?.[0]?.message?.content?.trim() ?? "";

  let overview = "";
  let insight = "";
  try {
    const parsed = JSON.parse(body);
    overview = String(parsed.overview ?? "").trim();
    insight = String(parsed.insight ?? "").trim();
  } catch {
    overview = body;
  }

  const yearList = spending.byYear.map((y) => y.year).filter(Boolean);
  const yearRange = yearList.length ? `FY${yearList[0]}–FY${yearList[yearList.length - 1]}` : "recent fiscal years";
  const sources = `Sources: CTHRU statewide payments dataset (${yearRange}, ${spending.rows.length}+ aggregated records), Massachusetts municipalities registry. Data fetched ${new Date(spending.fetchedAt).toLocaleDateString()}.`;

  const payload = JSON.stringify({ overview, insight, sources });
  if (overview) {
    await supabaseAdmin
      .from("ai_summary_cache")
      .upsert({ town_slug: slug, summary: payload, generated_at: new Date().toISOString() });
  }
  return { overview, insight, sources, cached: false };
}

function parseCached(raw: string) {
  try {
    const p = JSON.parse(raw);
    if (typeof p === "object" && p && "overview" in p) {
      return {
        overview: String(p.overview ?? ""),
        insight: String(p.insight ?? ""),
        sources: String(p.sources ?? ""),
        cached: true,
      };
    }
  } catch {
    // legacy plain-text cache: split off the sources tail
    const idx = raw.lastIndexOf("Sources:");
    if (idx > 0) {
      return {
        overview: raw.slice(0, idx).trim(),
        insight: "",
        sources: raw.slice(idx).trim(),
        cached: true,
      };
    }
  }
  return { overview: raw, insight: "", sources: "", cached: true };
}

// ============================================================================
// Program description — short plain-language "what this is" for a program.
// ============================================================================

const PROGRAM_SYSTEM = `You write short, plain-language descriptions of Massachusetts state government programs / appropriations for residents.

Strict rules:
- 2 short sentences max. No jargon. No bullet lists. No headings. No emojis.
- Describe what the program does and who benefits, based ONLY on the program name and the data context provided. If the program is unfamiliar, say so plainly.
- Do NOT speculate about politics, intent, or wrongdoing.
- Do NOT invent facts not supported by the program name or the data.

Return STRICT JSON: { "description": "..." }`;

export async function getProgramDescription(data: {
  name: string;
  category?: string;
  topAgency?: string;
  topVendor?: string;
  townCount?: number;
}) {
  if (!hasAiKey()) return { description: "" };

  const ctx = [
    `Program name: ${data.name}`,
    data.category && `Category: ${data.category}`,
    data.topAgency && `Top administering agency: ${data.topAgency}`,
    data.topVendor && `Top recipient: ${data.topVendor}`,
    typeof data.townCount === "number" && `Communities reached: ${data.townCount}`,
  ].filter(Boolean).join("\n");

  const res = await aiChatCompletion({
    model: "google/gemini-2.5-flash-lite",
    messages: [
      { role: "system", content: PROGRAM_SYSTEM },
      { role: "user", content: ctx },
    ],
    response_format: { type: "json_object" },
  });
  if (!res.ok) return { description: "" };
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const body = json.choices?.[0]?.message?.content?.trim() ?? "";
  try {
    const p = JSON.parse(body);
    return { description: String(p.description ?? "").trim() };
  } catch {
    return { description: body };
  }
}
