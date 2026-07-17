import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { RelationshipGraph } from "@/components/RelationshipGraph";
import { ProgramDescription } from "@/components/ProgramDescription";
import { fetchProgramProfile } from "@/lib/program.server";
import { townPath, orgPath, orgId } from "@/lib/paths";

type Params = { id: string };
type SearchParams = { name?: string };

function money(n: number) {
  if (!isFinite(n)) return "—";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { id } = await params;
  const fallback = decodeURIComponent(id).replace(/-/g, " ");
  return {
    title: `${fallback} — Program profile`,
    description: `Statewide spending, communities reached, and partners involved in the ${fallback} program.`,
  };
}

export default async function ProgramPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { name } = await searchParams;
  if (!name) notFound();

  const data = await fetchProgramProfile(name);

  const yearsActive = data.byYear.length;
  const firstYear = data.byYear[0]?.year;
  const lastYear = data.byYear[data.byYear.length - 1]?.year;
  const topAgency = data.byAgency[0]?.name;
  const topVendor = data.byVendor[0]?.name;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <p className="text-xs uppercase tracking-[0.2em] text-accent">
            State program / appropriation
          </p>
          <h1 className="mt-2 font-serif text-4xl text-foreground md:text-5xl">{data.name}</h1>
          <p className="mt-4 inline-flex items-center gap-2 text-sm text-muted-foreground">
            <span className={`inline-block h-2.5 w-2.5 rounded-full ${data.category.color}`} />
            {data.category.label}
            <span className="text-muted-foreground/70">· {data.category.description}</span>
          </p>
          {data.error && (
            <p className="mt-4 max-w-xl rounded-sm border border-border bg-secondary px-3 py-2 text-xs text-muted-foreground">
              Live data note: {data.error}. Showing {data.fromCache ? "cached" : "partial"} results.
            </p>
          )}
        </div>
      </section>

      {/* Plain-language summary */}
      <section className="border-b border-border bg-card/50">
        <div className="mx-auto max-w-6xl px-6 py-8">
          <p className="text-xs uppercase tracking-[0.2em] text-accent">Program summary</p>
          <ProgramDescription
            name={data.name}
            category={data.category.label}
            topAgency={topAgency}
            topVendor={topVendor}
            townCount={data.byTown.length}
          />
        </div>
      </section>

      {/* Impact snapshot */}
      <section className="mx-auto grid max-w-6xl gap-6 px-6 py-10 md:grid-cols-4">
        <Stat label="Funding amount" value={money(data.total)} />
        <Stat label="Communities served" value={String(data.byTown.length)} />
        <Stat label="Organizations involved" value={String(data.byVendor.length)} />
        <Stat
          label="Years active"
          value={
            yearsActive > 0
              ? yearsActive === 1
                ? `1 (FY${firstYear})`
                : `${yearsActive} (FY${firstYear}–FY${lastYear})`
              : "—"
          }
        />
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-6 py-10 md:grid-cols-2">
        <div>
          <h3 className="font-serif text-2xl text-foreground">Communities served</h3>
          <p className="mt-1 text-sm text-muted-foreground">Where this program shows up across Massachusetts.</p>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {data.byTown.length === 0 && (
              <li className="py-3 text-sm text-muted-foreground">No community-level data.</li>
            )}
            {data.byTown.map((t, i) => {
              const slug = t.town.toLowerCase().trim().replace(/\s+/g, "-");
              const linkable = slug && slug !== "unknown";
              return (
                <li key={i} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                  {linkable ? (
                    <Link href={townPath(slug)} className="text-foreground hover:text-accent">
                      {t.town}
                    </Link>
                  ) : (
                    <span className="text-foreground">{t.town}</span>
                  )}
                  <span className="font-mono text-muted-foreground">{money(t.amount)}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <h3 className="font-serif text-2xl text-foreground">Organizations involved</h3>
          <p className="mt-1 text-sm text-muted-foreground">Agencies that administer this program and the partners that deliver it.</p>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {data.byAgency.length === 0 && (
              <li className="py-3 text-sm text-muted-foreground">No agency data.</li>
            )}
            {data.byAgency.map((a, i) => (
              <li key={i} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                <Link
                  href={orgPath("agency", orgId(a.name), a.name)}
                  className="text-foreground hover:text-accent"
                >
                  {a.name}
                  <span className="ml-2 text-xs uppercase tracking-widest text-muted-foreground">agency</span>
                </Link>
                <span className="font-mono text-muted-foreground">{money(a.amount)}</span>
              </li>
            ))}
            {data.byVendor.slice(0, 6).map((v, i) => (
              <li key={`v-${i}`} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                <Link
                  href={orgPath("vendor", orgId(v.name), v.name)}
                  className="text-foreground hover:text-accent"
                >
                  {v.name}
                  <span className="ml-2 text-xs uppercase tracking-widest text-muted-foreground">recipient</span>
                </Link>
                <span className="font-mono text-muted-foreground">{money(v.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {(data.byAgency.length > 0 || data.byTown.length > 0) && (
        <section className="mx-auto max-w-6xl px-6 py-10">
          <h2 className="font-serif text-3xl text-foreground">Relationship graph</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            How this program connects the agencies that administer it to the communities it reaches.
          </p>
          <div className="mt-6 rounded-sm border border-border bg-card p-4">
            <RelationshipGraph
              centerLabel={data.name}
              centerKind="program"
              left={{
                label: "Administered by ← agencies",
                kind: "agency",
                items: data.byAgency.map((a) => ({ name: a.name, amount: a.amount })),
              }}
              right={{
                label: "Reaches → communities",
                kind: "town",
                items: data.byTown.map((t) => ({ name: t.town, amount: t.amount })),
              }}
            />
          </div>
        </section>
      )}

      <SiteFooter />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-t-2 border-foreground pt-4">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <p className="mt-2 stat-num text-foreground">{value}</p>
    </div>
  );
}
