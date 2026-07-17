import { supabaseAdmin } from "@/integrations/supabase/client.flexible.server";

type Row = {
  session_id: string;
  path: string;
  referrer: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  user_agent: string | null;
  created_at: string;
};

export type AnalyticsSummary = {
  firstSeen: string | null;
  totalPageviews: number;
  totalSessions: number;
  daily: { date: string; pageviews: number; sessions: number }[];
  topPaths: { path: string; views: number }[];
  topReferrers: { referrer: string; views: number }[];
  countries: { country: string; sessions: number }[];
  cities: { label: string; sessions: number }[];
  devices: { device: string; sessions: number }[];
  journeys: { steps: string[]; count: number }[];
  recentSessions: {
    session_id: string;
    started_at: string;
    country: string | null;
    city: string | null;
    steps: { path: string; at: string }[];
  }[];
};

function detectDevice(ua: string | null): string {
  if (!ua) return "Unknown";
  if (/bot|crawl|spider|slurp/i.test(ua)) return "Bot";
  if (/iPad|Tablet/i.test(ua)) return "Tablet";
  if (/Mobi|Android|iPhone/i.test(ua)) return "Mobile";
  return "Desktop";
}

export async function getAnalytics(): Promise<AnalyticsSummary> {
  // Pull recent events (cap at 50k to stay snappy)
  const { data, error } = await supabaseAdmin
    .from("analytics_events")
    .select("session_id,path,referrer,country,region,city,user_agent,created_at")
    .order("created_at", { ascending: true })
    .limit(50000);

  if (error) {
    console.error(error);
    throw new Error("Failed to load analytics");
  }
  const rows = (data ?? []) as Row[];

  const dailyMap = new Map<string, { pageviews: number; sessions: Set<string> }>();
  const pathMap = new Map<string, number>();
  const refMap = new Map<string, number>();
  const countryMap = new Map<string, Set<string>>();
  const cityMap = new Map<string, Set<string>>();
  const deviceMap = new Map<string, Set<string>>();
  const sessionSteps = new Map<
    string,
    { country: string | null; city: string | null; started_at: string; steps: { path: string; at: string }[] }
  >();
  const sessionSet = new Set<string>();

  for (const r of rows) {
    const day = r.created_at.slice(0, 10);
    if (!dailyMap.has(day)) dailyMap.set(day, { pageviews: 0, sessions: new Set() });
    const d = dailyMap.get(day)!;
    d.pageviews++;
    d.sessions.add(r.session_id);

    pathMap.set(r.path, (pathMap.get(r.path) ?? 0) + 1);

    if (r.referrer) {
      let ref = r.referrer;
      try {
        ref = new URL(r.referrer).hostname || ref;
      } catch {}
      refMap.set(ref, (refMap.get(ref) ?? 0) + 1);
    }

    if (r.country) {
      if (!countryMap.has(r.country)) countryMap.set(r.country, new Set());
      countryMap.get(r.country)!.add(r.session_id);
    }
    const cityLabel = [r.city, r.region, r.country].filter(Boolean).join(", ");
    if (cityLabel) {
      if (!cityMap.has(cityLabel)) cityMap.set(cityLabel, new Set());
      cityMap.get(cityLabel)!.add(r.session_id);
    }
    const dev = detectDevice(r.user_agent);
    if (!deviceMap.has(dev)) deviceMap.set(dev, new Set());
    deviceMap.get(dev)!.add(r.session_id);

    sessionSet.add(r.session_id);
    if (!sessionSteps.has(r.session_id)) {
      sessionSteps.set(r.session_id, {
        country: r.country,
        city: r.city,
        started_at: r.created_at,
        steps: [],
      });
    }
    sessionSteps.get(r.session_id)!.steps.push({ path: r.path, at: r.created_at });
  }

  // Top journeys (first 3 steps)
  const journeyMap = new Map<string, number>();
  for (const s of sessionSteps.values()) {
    const key = s.steps
      .slice(0, 3)
      .map((x) => x.path)
      .join(" → ");
    if (!key) continue;
    journeyMap.set(key, (journeyMap.get(key) ?? 0) + 1);
  }

  const sortDesc = <T,>(arr: T[], pick: (t: T) => number) =>
    arr.sort((a, b) => pick(b) - pick(a));

  const daily = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, pageviews: v.pageviews, sessions: v.sessions.size }));

  const recent = Array.from(sessionSteps.entries())
    .map(([session_id, v]) => ({
      session_id,
      started_at: v.started_at,
      country: v.country,
      city: v.city,
      steps: v.steps,
    }))
    .sort((a, b) => b.started_at.localeCompare(a.started_at))
    .slice(0, 25);

  return {
    firstSeen: rows[0]?.created_at ?? null,
    totalPageviews: rows.length,
    totalSessions: sessionSet.size,
    daily,
    topPaths: sortDesc(
      Array.from(pathMap.entries()).map(([path, views]) => ({ path, views })),
      (x) => x.views,
    ).slice(0, 15),
    topReferrers: sortDesc(
      Array.from(refMap.entries()).map(([referrer, views]) => ({ referrer, views })),
      (x) => x.views,
    ).slice(0, 15),
    countries: sortDesc(
      Array.from(countryMap.entries()).map(([country, set]) => ({
        country,
        sessions: set.size,
      })),
      (x) => x.sessions,
    ).slice(0, 25),
    cities: sortDesc(
      Array.from(cityMap.entries()).map(([label, set]) => ({ label, sessions: set.size })),
      (x) => x.sessions,
    ).slice(0, 25),
    devices: sortDesc(
      Array.from(deviceMap.entries()).map(([device, set]) => ({
        device,
        sessions: set.size,
      })),
      (x) => x.sessions,
    ),
    journeys: sortDesc(
      Array.from(journeyMap.entries()).map(([k, count]) => ({
        steps: k.split(" → "),
        count,
      })),
      (x) => x.count,
    ).slice(0, 15),
    recentSessions: recent,
  };
}
