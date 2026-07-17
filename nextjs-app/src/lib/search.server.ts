// Statewide universal search: towns + vendors + agencies + programs.
// Towns come from the municipalities table; orgs/programs come from CTHRU
// via grouped SoQL queries (cached by socrataFetch).
import { socrataFetch } from "@/lib/socrata.server";
import { DATASETS } from "@/lib/datasets/registry";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const M = DATASETS.cthru_spending;

// Public anon client — municipalities has a public-read RLS policy, so this
// works even when SUPABASE_SERVICE_ROLE_KEY isn't configured on the host.
let _publicClient: ReturnType<typeof createClient<Database>> | null = null;
function publicSupabase() {
  if (_publicClient) return _publicClient;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY");
  _publicClient = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
  });
  return _publicClient;
}

function cleanLabel(s: string): string {
  return s.replace(/^([^)]+)\s*/, "").trim() || s;
}
function escSoql(s: string): string {
  return s.replace(/'/g, "''");
}

export type SearchHit =
  | { type: "town"; slug: string; name: string; subtitle: string }
  | {
      type: "vendor" | "agency" | "program";
      name: string;
      subtitle: string;
      total: number;
    };

async function searchField(
  field: string,
  q: string,
  kind: "vendor" | "agency" | "program",
): Promise<SearchHit[]> {
  const where = `state='MA' AND upper(${field}) like upper('%${escSoql(q)}%')`;
  const res = await socrataFetch<Record<string, string>>({
    domain: M.domain,
    dataset: M.dataset,
    townSlug: `search:${kind}:${q.toLowerCase()}`,
    params: {
      $where: where,
      $select: `${field} as name, sum(${M.amountField}) as total`,
      $group: field,
      $order: "total DESC",
      $limit: 6,
    },
  });
  const subtitle =
    kind === "program"
      ? "Program / appropriation"
      : kind === "agency"
        ? "State agency"
        : "Vendor / recipient";
  return (res.data ?? [])
    .map((r) => ({
      type: kind,
      name: cleanLabel(String(r.name ?? "")),
      total: Number(r.total ?? 0),
      subtitle,
    }))
    .filter((h) => h.name && h.name.toLowerCase() !== "unknown")
    .map((h) => h as SearchHit);
}

export async function universalSearch(q: string): Promise<SearchHit[]> {
  const trimmed = q.trim();

  let townsQ = publicSupabase()
    .from("municipalities")
    .select("slug, name, kind, county, population")
    .order("population", { ascending: false })
    .limit(8);
  if (trimmed) {
    townsQ = publicSupabase()
      .from("municipalities")
      .select("slug, name, kind, county, population")
      .ilike("name", `${trimmed.toLowerCase()}%`)
      .order("population", { ascending: false })
      .limit(8);
  }
  const { data: towns } = await townsQ;
  type TownRow = { slug: string; name: string; kind: string; county: string | null; population: number | null };
  const townHits: SearchHit[] = ((towns ?? []) as TownRow[]).map((t) => ({
    type: "town",
    slug: t.slug,
    name: t.name,
    subtitle:
      `${t.kind}` +
      (t.county ? ` · ${t.county} Co` : "") +
      (t.population ? ` · pop ${t.population.toLocaleString()}` : ""),
  }));

  // Only hit CTHRU for org/program search once the query is meaningful —
  // keeps short-prefix typing snappy and avoids enormous result sets.
  if (trimmed.length < 3) return townHits;

  const [vendors, agencies, programs] = await Promise.all([
    searchField(M.partnerField!, trimmed, "vendor"),
    searchField(M.agencyField!, trimmed, "agency"),
    searchField(M.programField!, trimmed, "program"),
  ]);

  return [...townHits, ...vendors, ...agencies, ...programs];
}
