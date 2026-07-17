"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import type { AnalyticsSummary } from "@/lib/analytics.server";

function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString();
}

function Card({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-sm border border-border bg-card p-5">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <p className="mt-2 font-serif text-4xl text-foreground">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Bar({ value, max }: { value: number; max: number }) {
  const w = max > 0 ? Math.max(2, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-1.5 w-full rounded-sm bg-secondary">
      <div className="h-full rounded-sm bg-primary" style={{ width: `${w}%` }} />
    </div>
  );
}

function List({
  title,
  rows,
  empty = "No data yet.",
}: {
  title: string;
  rows: { label: string; value: number }[];
  empty?: string;
}) {
  const max = rows.reduce((m, r) => Math.max(m, r.value), 0);
  return (
    <div className="rounded-sm border border-border bg-card p-5">
      <h3 className="font-serif text-xl text-foreground">{title}</h3>
      <div className="mt-4 space-y-3">
        {rows.length === 0 && <p className="text-sm text-muted-foreground">{empty}</p>}
        {rows.map((r) => (
          <div key={r.label} className="space-y-1">
            <div className="flex justify-between gap-3 text-sm">
              <span className="truncate text-foreground" title={r.label}>
                {r.label}
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{r.value}</span>
            </div>
            <Bar value={r.value} max={max} />
          </div>
        ))}
      </div>
    </div>
  );
}

async function fetchAnalytics(): Promise<AnalyticsSummary> {
  const res = await fetch("/api/analytics");
  if (!res.ok) throw new Error("Failed to load analytics");
  return res.json();
}

export function AnalyticsClient() {
  const { data, isLoading, error } = useQuery<AnalyticsSummary>({
    queryKey: ["analytics"],
    queryFn: fetchAnalytics,
    refetchInterval: 30_000,
  });

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <p className="text-xs uppercase tracking-[0.2em] text-accent">Site analytics</p>
          <h1 className="mt-2 font-serif text-4xl text-foreground">
            How people use this site
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            First-party analytics captured since launch. Anonymous session IDs only — no cookies,
            no third-party trackers. Geolocation derived from request headers.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-8 px-6 py-10">
        {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {error && (
          <p className="text-sm text-destructive">
            Could not load analytics: {(error as Error).message}
          </p>
        )}

        {data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card label="Pageviews" value={data.totalPageviews.toLocaleString()} />
              <Card label="Sessions" value={data.totalSessions.toLocaleString()} />
              <Card
                label="Countries"
                value={data.countries.length}
                hint={data.countries[0]?.country ? `Top: ${data.countries[0].country}` : ""}
              />
              <Card label="First visit" value={fmtDate(data.firstSeen)} />
            </div>

            <div className="rounded-sm border border-border bg-card p-5">
              <h3 className="font-serif text-xl text-foreground">Traffic over time</h3>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer>
                  <AreaChart data={data.daily}>
                    <defs>
                      <linearGradient id="pv" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
                    <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        fontSize: 12,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="pageviews"
                      stroke="hsl(var(--primary))"
                      fill="url(#pv)"
                    />
                    <Area
                      type="monotone"
                      dataKey="sessions"
                      stroke="hsl(var(--accent))"
                      fill="transparent"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <List
                title="Top pages"
                rows={data.topPaths.map((p) => ({ label: p.path, value: p.views }))}
              />
              <List
                title="Top referrers"
                rows={data.topReferrers.map((p) => ({ label: p.referrer, value: p.views }))}
                empty="Mostly direct traffic so far."
              />
              <List
                title="Countries"
                rows={data.countries.map((c) => ({ label: c.country, value: c.sessions }))}
              />
              <List
                title="Cities"
                rows={data.cities.map((c) => ({ label: c.label, value: c.sessions }))}
              />
              <List
                title="Devices"
                rows={data.devices.map((d) => ({ label: d.device, value: d.sessions }))}
              />
              <div className="rounded-sm border border-border bg-card p-5">
                <h3 className="font-serif text-xl text-foreground">Top journeys</h3>
                <p className="text-xs text-muted-foreground">
                  First three pages of each session.
                </p>
                <div className="mt-4 space-y-3">
                  {data.journeys.length === 0 && (
                    <p className="text-sm text-muted-foreground">No journeys yet.</p>
                  )}
                  {data.journeys.map((j, i) => (
                    <div
                      key={i}
                      className="flex items-baseline justify-between gap-3 border-b border-border pb-2 last:border-b-0"
                    >
                      <div className="flex min-w-0 flex-wrap items-baseline gap-1 text-sm">
                        {j.steps.map((s, k) => (
                          <span key={k} className="flex items-baseline gap-1">
                            <code className="truncate rounded-sm bg-secondary px-1.5 py-0.5 text-xs text-foreground">
                              {s}
                            </code>
                            {k < j.steps.length - 1 && (
                              <span className="text-muted-foreground">→</span>
                            )}
                          </span>
                        ))}
                      </div>
                      <span className="shrink-0 tabular-nums text-xs text-muted-foreground">
                        {j.count}×
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-sm border border-border bg-card p-5">
              <h3 className="font-serif text-xl text-foreground">Recent sessions</h3>
              <div className="mt-4 divide-y divide-border">
                {data.recentSessions.length === 0 && (
                  <p className="text-sm text-muted-foreground">No sessions yet.</p>
                )}
                {data.recentSessions.map((s) => (
                  <div key={s.session_id} className="py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted-foreground">
                      <span>
                        {fmtDate(s.started_at)} ·{" "}
                        <span className="text-foreground">
                          {[s.city, s.country].filter(Boolean).join(", ") || "Unknown location"}
                        </span>
                      </span>
                      <span className="font-mono">{s.session_id.slice(0, 8)}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-baseline gap-1 text-sm">
                      {s.steps.map((step, i) => (
                        <span key={i} className="flex items-baseline gap-1">
                          <code className="rounded-sm bg-secondary px-1.5 py-0.5 text-xs">
                            {step.path}
                          </code>
                          {i < s.steps.length - 1 && (
                            <span className="text-muted-foreground">→</span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
      <SiteFooter />
    </div>
  );
}
