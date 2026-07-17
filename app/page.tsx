"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { orgPath, programPath, townPath, orgId } from "@/lib/paths";
import type { SearchHit } from "@/lib/search.server";

type Hit = SearchHit;

const KIND_LABEL: Record<Hit["type"], string> = {
  town: "Community",
  vendor: "Vendor",
  agency: "Agency",
  program: "Program",
};

function money(n: number) {
  if (!isFinite(n) || n === 0) return "";
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${Math.round(n)}`;
}

export default function Home() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    const handle = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((r) => {
          if (!cancel) setHits((r.hits ?? []) as Hit[]);
        })
        .finally(() => !cancel && setLoading(false));
    }, q.length >= 3 ? 250 : 0);
    return () => {
      cancel = true;
      clearTimeout(handle);
    };
  }, [q]);

  const goTo = (h: Hit) => {
    if (h.type === "town") router.push(townPath(h.slug));
    else if (h.type === "program") router.push(programPath(orgId(h.name), h.name));
    else router.push(orgPath(h.type, orgId(h.name), h.name));
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 md:grid-cols-12 md:py-24">
          <div className="md:col-span-7">
            <p className="text-xs uppercase tracking-[0.2em] text-accent">Public transparency</p>
            <h1 className="mt-4 font-serif text-5xl leading-[1.05] text-foreground md:text-6xl">
              What is Massachusetts investing in where you live?
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              Search any community, state agency, nonprofit vendor, or funded program — and
              see how communities, organizations and dollars are connected.
            </p>
            <div className="mt-8 flex flex-wrap gap-3 text-xs uppercase tracking-widest">
              <Link
                href="/explore"
                className="border border-foreground px-4 py-2 text-foreground hover:bg-foreground hover:text-background"
              >
                Browse statewide spending →
              </Link>
              <Link
                href="/sources"
                className="border border-border px-4 py-2 text-muted-foreground hover:border-foreground hover:text-foreground"
              >
                Data sources
              </Link>
            </div>
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Search towns, organizations, or programs
            </label>
            <div className="mt-3 flex gap-2">
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. Lowell, MBTA, Chapter 90, YMCA…"
                className="flex-1 rounded-sm border border-border bg-card px-4 py-3 text-lg text-foreground outline-none focus:border-primary"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && hits[0]) goTo(hits[0]);
                }}
              />
              <button
                type="button"
                onClick={() => hits[0] && goTo(hits[0])}
                disabled={!hits[0]}
                className="rounded-sm border border-foreground bg-foreground px-5 py-3 text-xs uppercase tracking-widest text-background hover:bg-background hover:text-foreground disabled:opacity-40 disabled:hover:bg-foreground disabled:hover:text-background"
              >
                Search
              </button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {q.length < 3
                ? "Type 3+ characters to also search agencies, vendors, and programs."
                : "Mixed results across communities, agencies, vendors, and programs."}
            </p>
            <div className="mt-3 max-h-[28rem] overflow-y-auto rounded-sm border border-border bg-card">
              {loading && hits.length === 0 && (
                <p className="px-4 py-3 text-sm text-muted-foreground">Searching…</p>
              )}
              {hits.map((h, i) => (
                <button
                  key={`${h.type}-${"slug" in h ? h.slug : h.name}-${i}`}
                  onClick={() => goTo(h)}
                  className="flex w-full items-baseline justify-between gap-3 border-b border-border px-4 py-3 text-left text-sm last:border-b-0 hover:bg-secondary"
                >
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="shrink-0 rounded-sm border border-border px-1.5 py-0.5 text-[10px] uppercase tracking-widest text-muted-foreground">
                      {KIND_LABEL[h.type]}
                    </span>
                    <span className="truncate font-serif text-base text-foreground">{h.name}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs text-muted-foreground">
                    {"total" in h && h.total > 0 ? (
                      <>
                        {money(h.total)}
                        <span className="block text-[10px] uppercase tracking-widest">
                          statewide
                        </span>
                      </>
                    ) : (
                      "subtitle" in h ? h.subtitle : ""
                    )}
                  </span>
                </button>
              ))}
              {!loading && hits.length === 0 && (
                <p className="px-4 py-3 text-sm text-muted-foreground">No matches.</p>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="font-serif text-3xl text-foreground">
          See how communities, agencies, and programs connect
        </h2>
        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {[
            ["Community profiles", "Funding snapshot, programs, and major organizations for any of the 351 cities and towns."],
            ["Organization & program pages", "Statewide rollups for every vendor, agency, and appropriation — with a relationship graph."],
            ["Statewide spending explorer", "Filter every state payment by year, agency, vendor, category, or community."],
          ].map(([t, d]) => (
            <div key={t} className="border-t border-foreground pt-6">
              <p className="text-xs uppercase tracking-[0.2em] text-accent">Section</p>
              <h3 className="mt-2 font-serif text-2xl text-foreground">{t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
