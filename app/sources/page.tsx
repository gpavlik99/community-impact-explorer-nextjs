import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { DATASET_LIST } from "@/lib/datasets/registry";

export const metadata: Metadata = {
  title: "Data Sources — Community Impact Explorer",
  description: "Every dataset that powers Community Impact Explorer, with links to the originals.",
  openGraph: {
    title: "Data Sources",
    description: "Public Massachusetts datasets powering Community Impact Explorer.",
  },
};

export default function Sources() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <section className="border-b border-border">
        <div className="mx-auto max-w-4xl px-6 py-14">
          <p className="text-xs uppercase tracking-[0.2em] text-accent">Methodology</p>
          <h1 className="mt-2 font-serif text-5xl text-foreground">Data Sources</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            All data is fetched live from public Mass.gov and CTHRU datasets via the Socrata API,
            then cached for 24 hours to respect upstream limits. We do not modify the data — we only
            aggregate and present it. If a number looks off, follow the link to the source.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-4xl px-6 py-10">
        <ul className="divide-y divide-border border-y border-border">
          {DATASET_LIST.map((d) => (
            <li key={d.id} className="py-6">
              <h2 className="font-serif text-2xl text-foreground">{d.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{d.description}</p>
              <p className="mt-2 text-xs uppercase tracking-widest text-muted-foreground">
                {d.domain} · {d.dataset}
              </p>
              <a
                href={d.source}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block text-accent underline"
              >
                Open source →
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-sm text-muted-foreground">
          Excluded for the MVP: lobbying registrations, campaign finance, influence scoring,
          fraud detection, and any political conclusions. This site exists to surface data, not
          to interpret political intent.
        </p>
      </section>
      <SiteFooter />
    </div>
  );
}
