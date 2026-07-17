import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { RelationshipGraph } from "@/components/RelationshipGraph";
import { CommunityOverview, CommunityInsight, OverviewSkeleton } from "@/components/CommunitySummary";
import { DiscoverySection } from "@/components/DiscoverySection";
import { TownTimelineChart } from "@/components/TownTimelineChart";
import { getTownProfile } from "@/lib/funding.server";
import { CATEGORIES } from "@/lib/categories";
import { townExplorePath, townReportPath, orgPath, orgId } from "@/lib/paths";
import { Suspense } from "react";

type Params = { slug: string };

function titleCase(slug: string) {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function money(n: number) {
  if (!isFinite(n)) return "—";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const title = `${titleCase(slug)} — Community Impact Explorer`;
  return {
    title,
    description: `State spending, grants, and community investments in ${titleCase(slug)}, Massachusetts.`,
    openGraph: {
      title,
      description: `What Massachusetts is funding in ${titleCase(slug)}.`,
    },
  };
}

function NotFoundView() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto max-w-3xl px-6 py-24">
        <h1 className="font-serif text-3xl text-foreground">Community not found.</h1>
        <Link href="/" className="mt-6 inline-block text-accent underline">
          Search again
        </Link>
      </div>
    </div>
  );
}

export default async function TownPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const data = await getTownProfile(slug);

  if (!data.town) return <NotFoundView />;
  const { town, spending } = data;

  const activeProgramCount = spending?.byProgram.length ?? 0;
  const orgCount = spending?.byVendor.length ?? 0;
  const recentActivity = spending?.notableProjects.length ?? 0;
  const categoriesActive = (spending?.byCategory ?? []).filter((c) => c.amount > 0).length;
  const recentYear = spending?.byYear[spending.byYear.length - 1]?.year;

  // Activity feed: notable projects sorted by year desc, then amount desc.
  const activityFeed = [...(spending?.notableProjects ?? [])]
    .sort((a, b) => b.year.localeCompare(a.year) || b.amount - a.amount)
    .slice(0, 8);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {/* HERO */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <p className="text-xs uppercase tracking-[0.2em] text-accent">
            {town.kind} · {town.county ? `${town.county} County` : "Massachusetts"}
          </p>
          <h1 className="mt-2 font-serif text-6xl text-foreground">{town.name}</h1>
          <p className="mt-3 text-muted-foreground">
            Population {town.population ? town.population.toLocaleString() : "—"}
            {town.population && spending?.total ? (
              <span className="ml-3 text-foreground">
                · ${Math.round(spending.total / town.population).toLocaleString()}/resident in state spending
              </span>
            ) : null}
          </p>
          {spending?.sourceUpdatedAt && (
            <p className="mt-2 text-xs text-muted-foreground">
              Source: Massachusetts CTHRU statewide payments · last updated{" "}
              {new Date(spending.sourceUpdatedAt).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          )}
          {spending?.error && (
            <p className="mt-4 max-w-xl rounded-sm border border-border bg-secondary px-3 py-2 text-xs text-muted-foreground">
              Live data note: {spending.error}. Showing {spending.fromCache ? "cached" : "partial"} results.
            </p>
          )}
        </div>
      </section>

      {/* COMMUNITY OVERVIEW (AI) — directly under hero, before any charts */}
      <section className="border-b border-border bg-card/50" aria-labelledby="overview-heading">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <p className="text-xs uppercase tracking-[0.2em] text-accent">Community overview</p>
          <h2 id="overview-heading" className="sr-only">Community overview</h2>
          <Suspense fallback={<OverviewSkeleton />}>
            <CommunityOverview slug={slug} />
          </Suspense>
        </div>
      </section>

      {/* COMMUNITY SNAPSHOT — impact-first metrics */}
      <section className="mx-auto max-w-6xl px-6 py-10" aria-labelledby="snapshot-heading">
        <h2 id="snapshot-heading" className="font-serif text-3xl text-foreground">Community snapshot</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The state&apos;s recent footprint in {town.name}, focused on programs and partners — not just dollars.
        </p>
        <div className="mt-6 grid gap-6 md:grid-cols-4">
          <Snap label="Active programs" value={String(activeProgramCount)} hint="State programs investing here" />
          <Snap label="Organizations involved" value={String(orgCount)} hint="Local groups receiving funding" />
          <Snap
            label="Recent investments"
            value={String(recentActivity)}
            hint={recentYear ? `Largest line items through FY${recentYear}` : "Largest recent line items"}
          />
          <Snap label="Funding categories" value={String(categoriesActive)} hint="Areas of resident impact" />
        </div>
      </section>

      {/* WHAT THIS MEANS */}
      <section className="mx-auto max-w-6xl px-6 pb-4" aria-labelledby="meaning-heading">
        <div className="border-l-2 border-accent bg-card p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-accent">What this means</p>
          <h2 id="meaning-heading" className="sr-only">What this means</h2>
          <Suspense fallback={<p className="mt-3 text-sm text-muted-foreground">Generating insight…</p>}>
            <CommunityInsight slug={slug} />
          </Suspense>
        </div>
      </section>

      {/* COMMUNITY ACTIVITY FEED — timeline cards */}
      {activityFeed.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 py-10" aria-labelledby="feed-heading">
          <h2 id="feed-heading" className="font-serif text-3xl text-foreground">Community activity feed</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The most recent state investments in {town.name}, newest first.
          </p>
          <ul className="mt-6 grid gap-4 md:grid-cols-2 list-none p-0">
            {activityFeed.map((p, i) => {
              const cat = CATEGORIES[p.categoryKey] ?? CATEGORIES.other;
              return (
                <li key={i} className="border border-border bg-card p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-widest text-muted-foreground">FY{p.year}</span>
                    <span className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                      <span className={`inline-block h-2 w-2 rounded-full ${cat.color}`} aria-hidden="true" />
                      {p.categoryLabel}
                    </span>
                  </div>
                  <p className="mt-3 font-serif text-xl text-foreground leading-snug">{p.program}</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    <span className="font-mono text-foreground">{money(p.amount)}</span> from {p.agency} to {p.vendor}.
                  </p>
                  <Link
                    href={townExplorePath(slug, { vendor: p.vendor, page: 1 })}
                    className="mt-3 inline-block text-xs uppercase tracking-widest text-accent hover:underline"
                  >
                    See all payments to this vendor →
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* COMMUNITY PRIORITIES */}
      {spending && spending.byCategory.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 py-10" aria-labelledby="priorities-heading">
          <h2 id="priorities-heading" className="font-serif text-3xl text-foreground">Community priorities</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            How recent state investment in {town.name} maps to the five priorities residents typically care about.
          </p>
          <ul className="mt-6 grid gap-4 md:grid-cols-3 lg:grid-cols-5 list-none p-0">
            {(["housing", "transportation", "health", "environment", "economic"] as const).map((key) => {
              const cat = CATEGORIES[key];
              const found = spending.byCategory.find((c) => c.key === key);
              const amount = found?.amount ?? 0;
              const programs = found?.programCount ?? 0;
              const topOrg = found?.topVendors[0]?.vendor;
              const labelMap: Record<string, string> = {
                housing: "Housing",
                transportation: "Transportation",
                health: "Public Health",
                environment: "Environment",
                economic: "Economic Development",
              };
              return (
                <li key={key}>
                  <Link
                    href={townExplorePath(slug, { categoryKey: key, page: 1 })}
                    className="block h-full border border-border bg-card p-4 hover:border-foreground"
                    aria-label={`${labelMap[key]} priority: ${money(amount)} across ${programs} programs`}
                  >
                    <span className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
                      <span className={`inline-block h-2 w-2 rounded-full ${cat.color}`} aria-hidden="true" />
                      {labelMap[key]}
                    </span>
                    <p className="mt-3 font-serif text-2xl text-foreground">{money(amount)}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {programs} {programs === 1 ? "program" : "programs"}
                    </p>
                    {topOrg && (
                      <p className="mt-1 text-xs text-foreground truncate" title={topOrg}>
                        Top org: {topOrg}
                      </p>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* FUNDING TIMELINE */}
      <section className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-3xl text-foreground">Funding timeline</h2>
          <Link
            href={townExplorePath(slug, { page: 1 })}
            className="text-xs uppercase tracking-widest text-accent hover:underline"
          >
            Explore every payment →
          </Link>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Commonwealth payments tied to {town.name} by fiscal year.
        </p>
        <div className="mt-6 h-72 w-full rounded-sm border border-border bg-card p-4">
          <TownTimelineChart data={spending?.byYear ?? []} />
        </div>
      </section>

      {/* WHAT FUNDING IS USED FOR */}
      <section className="mx-auto max-w-6xl px-6 py-10">
        <h2 className="font-serif text-3xl text-foreground">What the funding is used for</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Spending grouped into resident-facing categories. Click any category to see the underlying payments.
        </p>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {(spending?.byCategory ?? []).map((c) => {
            const pct = spending && spending.total > 0 ? (c.amount / spending.total) * 100 : 0;
            return (
              <Link
                key={c.key}
                href={townExplorePath(slug, { categoryKey: c.key, page: 1 })}
                className="group block border border-border bg-card p-4 hover:border-foreground"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="inline-flex items-center gap-2 font-serif text-lg text-foreground" title={c.description}>
                    <span className={`inline-block h-2.5 w-2.5 rounded-full ${c.color}`} />
                    {c.label}
                  </span>
                  <span className="font-mono text-sm text-muted-foreground whitespace-nowrap">
                    {money(c.amount)} · {Math.round(pct)}%
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{c.description}</p>
                <div className="mt-3 h-1 w-full bg-secondary">
                  <div className={`h-1 ${c.color}`} style={{ width: `${Math.min(100, Math.max(2, pct))}%` }} />
                </div>
              </Link>
            );
          })}
          {(spending?.byCategory ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">No data available.</p>
          )}
        </div>
      </section>

      {/* TOP AGENCIES / VENDORS */}
      <section className="mx-auto grid max-w-6xl gap-10 px-6 py-10 md:grid-cols-2">
        <TopTable title="Top agencies" rows={spending?.byAgency ?? []} labelKey="agency" slug={slug} />
        <TopTable title="Top vendors & partners" rows={spending?.byVendor ?? []} labelKey="vendor" slug={slug} />
      </section>

      {/* RELATIONSHIP GRAPH */}
      {spending && (spending.byAgency.length > 0 || spending.byVendor.length > 0) && (
        <section className="mx-auto max-w-6xl px-6 py-10">
          <h2 className="font-serif text-3xl text-foreground">Relationship graph</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            How {town.name} connects to the agencies funding it and the vendors delivering services here.
          </p>
          <div className="mt-6 rounded-sm border border-border bg-card p-4">
            <RelationshipGraph
              centerLabel={town.name}
              centerKind="community"
              left={{
                label: "Funded by ← agencies",
                kind: "agency",
                items: spending.byAgency.map((a) => ({ name: a.agency, amount: a.amount })),
              }}
              right={{
                label: "Delivered by → vendors",
                kind: "vendor",
                items: spending.byVendor.map((v) => ({ name: v.vendor, amount: v.amount })),
              }}
            />
          </div>
        </section>
      )}

      {/* DISCOVERY */}
      <DiscoverySection slug={slug} townName={town.name} />

      {/* DOWNLOAD REPORT */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="flex flex-col items-start gap-3 border-t-2 border-foreground pt-8 md:flex-row md:items-baseline md:justify-between">
          <div>
            <h2 className="font-serif text-2xl text-foreground">Take this with you</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              A one-page printable summary of {town.name} — overview, what it means, top programs, key organizations and recent activity.
            </p>
          </div>
          <Link
            href={townReportPath(slug)}
            className="inline-flex items-center gap-2 border border-foreground bg-foreground px-5 py-3 text-xs uppercase tracking-widest text-background hover:bg-background hover:text-foreground"
          >
            Open community report →
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

function Snap({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 border-t-2 border-foreground pt-4">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground leading-relaxed">{label}</p>
      <p className="stat-num mt-2 text-foreground">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function TopTable<T extends Record<string, string | number>>({
  title,
  rows,
  labelKey,
  slug,
}: {
  title: string;
  rows: T[];
  labelKey: "agency" | "vendor";
  slug: string;
}) {
  return (
    <div>
      <h3 className="font-serif text-2xl text-foreground">{title}</h3>
      <ul className="mt-4 divide-y divide-border border-y border-border">
        {rows.length === 0 && <li className="py-3 text-sm text-muted-foreground">No data available.</li>}
        {rows.map((r, i) => {
          const name = String(r[labelKey] ?? "—");
          const id = orgId(name);
          return (
            <li key={i} className="flex items-baseline justify-between gap-4 py-3 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <Link
                  href={orgPath(labelKey, id, name)}
                  className="text-foreground hover:text-accent truncate"
                  title={`Open ${name} profile`}
                >
                  {name}
                </Link>
                <Link
                  href={townExplorePath(slug, labelKey === "agency" ? { agency: name, page: 1 } : { vendor: name, page: 1 })}
                  className="text-xs uppercase tracking-widest text-muted-foreground hover:text-accent whitespace-nowrap"
                  title="Filter payments by this org"
                >
                  filter
                </Link>
              </div>
              <span className="font-mono text-muted-foreground">{money(Number(r.amount))}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
