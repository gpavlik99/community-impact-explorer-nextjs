import { supabaseAdmin } from "@/integrations/supabase/client.flexible.server";

export async function searchTowns(q: string) {
  const query = q.trim().toLowerCase();
  let builder = supabaseAdmin
    .from("municipalities")
    .select("slug, name, kind, county, population")
    .order("population", { ascending: false })
    .limit(12);
  if (query) {
    builder = supabaseAdmin
      .from("municipalities")
      .select("slug, name, kind, county, population")
      .ilike("name", `${query}%`)
      .order("population", { ascending: false })
      .limit(12);
  }
  const { data: rows, error } = await builder;
  if (error) return { towns: [], error: error.message };
  return { towns: rows ?? [] };
}

export async function getTown(slug: string) {
  const { data: row, error } = await supabaseAdmin
    .from("municipalities")
    .select("slug, name, kind, county, population")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return { town: row };
}

export async function getSimilarTowns(slug: string) {
  const { data: me } = await supabaseAdmin
    .from("municipalities")
    .select("slug, name, county, population")
    .eq("slug", slug)
    .maybeSingle();
  if (!me) return { similar: [] };
  const pop = me.population ?? 0;
  const low = Math.floor(pop * 0.55);
  const high = Math.ceil(pop * 1.8) + 5000;
  // Prefer same county, then nearby population.
  const { data: countyMatches } = await supabaseAdmin
    .from("municipalities")
    .select("slug, name, county, population")
    .eq("county", me.county ?? "")
    .neq("slug", me.slug)
    .order("population", { ascending: false })
    .limit(6);
  const { data: popMatches } = await supabaseAdmin
    .from("municipalities")
    .select("slug, name, county, population")
    .gte("population", low)
    .lte("population", high)
    .neq("slug", me.slug)
    .order("population", { ascending: false })
    .limit(8);
  const seen = new Set<string>();
  const out: { slug: string; name: string; county: string | null; population: number | null }[] = [];
  for (const row of [...(countyMatches ?? []), ...(popMatches ?? [])]) {
    if (seen.has(row.slug)) continue;
    seen.add(row.slug);
    out.push(row);
    if (out.length >= 6) break;
  }
  return { similar: out };
}
