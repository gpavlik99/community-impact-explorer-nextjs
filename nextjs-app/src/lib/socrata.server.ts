// Server-only Socrata SODA 2.1 fetcher with DB caching.
// Lovable Cloud DB caches every dataset response for 24h to stay fast and
// respect the public throttle. Set SOCRATA_APP_TOKEN to raise the limit.
import { supabaseAdmin } from "@/integrations/supabase/client.flexible.server";

const TTL_MS = 24 * 60 * 60 * 1000;
const META_TTL_MS = 6 * 60 * 60 * 1000;

/**
 * Fetch dataset metadata from Socrata (rowsUpdatedAt = upstream last-updated).
 * Cached in socrata_cache under a synthetic "meta|domain|dataset" key.
 */
export async function socrataMetadata(
  domain: string,
  dataset: string,
): Promise<{ sourceUpdatedAt: string | null; fromCache: boolean }> {
  const key = `meta|${domain}|${dataset}`;
  const { data: cached } = await supabaseAdmin
    .from("socrata_cache")
    .select("payload, fetched_at")
    .eq("cache_key", key)
    .maybeSingle();
  if (cached) {
    const age = Date.now() - new Date(cached.fetched_at).getTime();
    if (age < META_TTL_MS) {
      const p = cached.payload as { sourceUpdatedAt: string | null } | null;
      return { sourceUpdatedAt: p?.sourceUpdatedAt ?? null, fromCache: true };
    }
  }
  try {
    const res = await fetch(`https://${domain}/api/views/${dataset}.json`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      const stale = cached?.payload as { sourceUpdatedAt: string | null } | null;
      return { sourceUpdatedAt: stale?.sourceUpdatedAt ?? null, fromCache: !!cached };
    }
    const json = (await res.json()) as { rowsUpdatedAt?: number; dataUpdatedAt?: number };
    const ts = json.rowsUpdatedAt ?? json.dataUpdatedAt ?? null;
    const sourceUpdatedAt = ts ? new Date(ts * 1000).toISOString() : null;
    await supabaseAdmin.from("socrata_cache").upsert({
      cache_key: key,
      dataset,
      town_slug: null,
      payload: { sourceUpdatedAt } as never,
      fetched_at: new Date().toISOString(),
    });
    return { sourceUpdatedAt, fromCache: false };
  } catch {
    const stale = cached?.payload as { sourceUpdatedAt: string | null } | null;
    return { sourceUpdatedAt: stale?.sourceUpdatedAt ?? null, fromCache: !!cached };
  }
}

export type SocrataQuery = {
  /** Socrata domain, e.g. "cthru.data.socrata.com" */
  domain: string;
  /** 4x4 dataset id, e.g. "rjkk-mhx4" */
  dataset: string;
  /** SoQL params (where, select, order, limit, etc.) */
  params?: Record<string, string | number>;
  townSlug?: string;
};

function buildUrl(q: SocrataQuery): string {
  const u = new URL(`https://${q.domain}/resource/${q.dataset}.json`);
  for (const [k, v] of Object.entries(q.params ?? {})) {
    u.searchParams.set(k.startsWith("$") ? k : `$${k}`, String(v));
  }
  return u.toString();
}

function cacheKey(q: SocrataQuery): string {
  return `${q.domain}|${q.dataset}|${JSON.stringify(q.params ?? {})}`;
}

export async function socrataFetch<T = unknown>(q: SocrataQuery): Promise<{
  data: T[];
  fetchedAt: string;
  fromCache: boolean;
  error?: string;
}> {
  const key = cacheKey(q);
  const { data: cached } = await supabaseAdmin
    .from("socrata_cache")
    .select("payload, fetched_at")
    .eq("cache_key", key)
    .maybeSingle();

  if (cached) {
    const age = Date.now() - new Date(cached.fetched_at).getTime();
    if (age < TTL_MS) {
      return {
        data: (cached.payload as T[]) ?? [],
        fetchedAt: cached.fetched_at,
        fromCache: true,
      };
    }
  }

  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    const token = process.env.SOCRATA_APP_TOKEN;
    if (token) headers["X-App-Token"] = token;
    const res = await fetch(buildUrl(q), { headers });
    if (!res.ok) {
      // Fall back to stale cache if available
      if (cached) {
        return {
          data: (cached.payload as T[]) ?? [],
          fetchedAt: cached.fetched_at,
          fromCache: true,
          error: `Upstream ${res.status}`,
        };
      }
      return { data: [], fetchedAt: new Date().toISOString(), fromCache: false, error: `Upstream ${res.status}` };
    }
    const json = (await res.json()) as T[];
    const fetchedAt = new Date().toISOString();
    await supabaseAdmin.from("socrata_cache").upsert({
      cache_key: key,
      dataset: q.dataset,
      town_slug: q.townSlug ?? null,
      payload: json as never,
      fetched_at: fetchedAt,
    });
    return { data: json, fetchedAt, fromCache: false };
  } catch (e) {
    if (cached) {
      return {
        data: (cached.payload as T[]) ?? [],
        fetchedAt: cached.fetched_at,
        fromCache: true,
        error: e instanceof Error ? e.message : "fetch_failed",
      };
    }
    return {
      data: [],
      fetchedAt: new Date().toISOString(),
      fromCache: false,
      error: e instanceof Error ? e.message : "fetch_failed",
    };
  }
}
