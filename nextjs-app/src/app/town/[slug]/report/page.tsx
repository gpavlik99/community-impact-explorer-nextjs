import type { Metadata } from "next";
import Link from "next/link";
import { getTownProfile } from "@/lib/funding.server";
import { getCommunitySummary } from "@/lib/summary.server";
import { CATEGORIES } from "@/lib/categories";
import { ReportBodyClass, PrintButton } from "@/components/ReportControls";
import { townPath } from "@/lib/paths";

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
  return {
    title: `${titleCase(slug)} community report — Community Impact Explorer`,
    description: `Printable community report summarising state investment in ${titleCase(slug)}, Massachusetts.`,
  };
}

export default async function ReportPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const [profile, summary] = await Promise.all([
    getTownProfile(slug),
    getCommunitySummary(slug).catch(() => ({ overview: "", insight: "", sources: "" })),
  ]);

  if (!profile.town) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-24">
        <h1 className="font-serif text-3xl">Community not found.</h1>
        <Link href="/" className="mt-6 inline-block text-accent underline">Search again</Link>
      </main>
    );
  }

  const { town, spending } = profile;
  const topPrograms = (spending?.byProgram ?? []).slice(0, 5);
  const topOrgs = (spending?.byVendor ?? []).slice(0, 5);
  const topAgencies = (spending?.byAgency ?? []).slice(0, 5);
  const activity = [...(spending?.notableProjects ?? [])]
    .sort((a, b) => b.year.localeCompare(a.year) || b.amount - a.amount)
    .slice(0, 6);
  const categories = (spending?.byCategory ?? []).slice(0, 6);
  const totalReported = spending?.total ?? 0;

  return (
    <div className="min-h-screen bg-background text-foreground print:bg-white">
      <ReportBodyClass />
      {/* Screen-only toolbar */}
      <div className="border-b border-border print:hidden">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href={townPath(slug)} className="text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
            ← Back to {town.name}
          </Link>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">Tip: use your browser&apos;s &quot;Save as PDF&quot;.</span>
            <PrintButton />
          </div>
        </div>
      </div>

      <article className="mx-auto max-w-3xl px-6 py-10 print:py-6">
        {/* Header */}
        <header className="border-b border-border pb-6">
          <p className="text-xs uppercase tracking-[0.2em] text-accent">Community report · Massachusetts</p>
          <h1 className="mt-2 font-serif text-5xl">{town.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {town.kind} · {town.county ? `${town.county} County` : "Massachusetts"} · Population {town.population ? town.population.toLocaleString() : "—"}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Generated {new Date().toLocaleDateString()} by Community Impact Explorer.
          </p>
        </header>

        {/* Overview */}
        <Section title="Community overview">
          <p className="font-serif text-lg leading-relaxed">
            {summary.overview || "No overview available."}
          </p>
        </Section>

        {/* What this means */}
        {summary.insight && (
          <Section title="What this means">
            <p className="font-serif text-lg leading-relaxed">{summary.insight}</p>
          </Section>
        )}

        {/* Snapshot */}
        <Section title="At a glance">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <Row label="Active programs" value={String(spending?.byProgram.length ?? 0)} />
            <Row label="Organizations involved" value={String(spending?.byVendor.length ?? 0)} />
            <Row label="Funding categories" value={String((spending?.byCategory ?? []).filter((c) => c.amount > 0).length)} />
            <Row label="Years of data" value={String(spending?.byYear.length ?? 0)} />
            <Row label="Total visible state payments" value={money(totalReported)} />
            <Row label="Top agency" value={topAgencies[0]?.agency ?? "—"} />
          </dl>
        </Section>

        {/* Top programs */}
        {topPrograms.length > 0 && (
          <Section title="Top programs">
            <ul className="space-y-2 text-sm">
              {topPrograms.map((p, i) => (
                <li key={i} className="flex items-baseline justify-between gap-4 border-b border-border pb-2">
                  <span className="font-serif text-base">{p.program}</span>
                  <span className="font-mono text-muted-foreground">{money(p.amount)}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* Key organizations */}
        {topOrgs.length > 0 && (
          <Section title="Key organizations">
            <ul className="space-y-2 text-sm">
              {topOrgs.map((v, i) => (
                <li key={i} className="flex items-baseline justify-between gap-4 border-b border-border pb-2">
                  <span>{v.vendor}</span>
                  <span className="font-mono text-muted-foreground">{money(v.amount)}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* Funding highlights */}
        {categories.length > 0 && (
          <Section title="Funding highlights">
            <ul className="space-y-2 text-sm">
              {categories.map((c) => {
                const pct = totalReported > 0 ? (c.amount / totalReported) * 100 : 0;
                return (
                  <li key={c.key} className="flex items-baseline justify-between gap-4 border-b border-border pb-2">
                    <span className="inline-flex items-center gap-2">
                      <span className={`inline-block h-2 w-2 rounded-full ${c.color}`} aria-hidden />
                      {c.label}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {money(c.amount)} · {Math.round(pct)}%
                    </span>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        {/* Recent activity */}
        {activity.length > 0 && (
          <Section title="Recent activity">
            <ul className="space-y-3 text-sm">
              {activity.map((p, i) => {
                const cat = CATEGORIES[p.categoryKey] ?? CATEGORIES.other;
                return (
                  <li key={i} className="border-b border-border pb-3">
                    <p className="text-xs uppercase tracking-widest text-muted-foreground">
                      FY{p.year} · {cat.label} · {money(p.amount)}
                    </p>
                    <p className="mt-1 font-serif text-base">{p.program}</p>
                    <p className="mt-0.5 text-muted-foreground">{p.agency} → {p.vendor}</p>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        {/* Sources */}
        <Section title="Sources">
          <p className="text-xs text-muted-foreground">{summary.sources || "Massachusetts CTHRU statewide payments dataset."}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            AI-generated text in this report describes published data and does not assign blame, infer intent, or imply wrongdoing.
          </p>
        </Section>
      </article>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 print:mt-6 break-inside-avoid">
      <h2 className="font-serif text-2xl">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-xs uppercase tracking-widest text-muted-foreground">{label}</dt>
      <dd className="text-right font-serif text-base">{value}</dd>
    </>
  );
}
