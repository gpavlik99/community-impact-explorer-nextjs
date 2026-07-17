"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { useTableSort } from "@/lib/useTableSort";
import { SortableTh } from "@/components/SortableTh";
import { useColumnFilters } from "@/lib/useColumnFilters";
import { ColumnFilterInput } from "@/components/ColumnFilterInput";
import { townPath } from "@/lib/paths";

type Row = { slug: string; name: string; kind: string; county: string | null; population: number | null };

async function searchTowns(q: string): Promise<{ towns: Row[] }> {
  const res = await fetch(`/api/town-search?q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error("Search failed");
  return res.json();
}

export function ExplorerClient() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const pageSize = 25;

  useEffect(() => {
    let cancel = false;
    searchTowns(q).then((r) => {
      if (cancel) return;
      setRows(r.towns ?? []);
      setPage(1);
    });
    return () => {
      cancel = true;
    };
  }, [q]);

  const accessors = useMemo(
    () => ({
      name: (r: Row) => r.name,
      kind: (r: Row) => r.kind,
      county: (r: Row) => r.county,
      population: (r: Row) => r.population,
    }),
    [],
  );
  const { filtered, filters, set, clear, hasFilters } = useColumnFilters(rows, accessors, {
    population: "number",
  });
  const { sorted, sort, toggle } = useTableSort(filtered, accessors);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * pageSize;
  const pageRows = sorted.slice(startIdx, startIdx + pageSize);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <p className="text-xs uppercase tracking-[0.2em] text-accent">Cross-community</p>
          <h1 className="mt-2 font-serif text-5xl text-foreground">Funding Explorer</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Search any of the 351 cities and towns to open its community profile. More
            cross-municipality filters are coming.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              searchTowns(q).then((r) => {
                setRows(r.towns ?? []);
                setPage(1);
              });
            }}
            className="mt-6 flex w-full max-w-xl gap-2"
          >
            <input
              placeholder="Search by town name…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="flex-1 rounded-sm border border-border bg-card px-4 py-3 text-lg text-foreground outline-none focus:border-primary"
            />
            <button
              type="submit"
              className="rounded-sm border border-foreground bg-foreground px-5 py-3 text-xs uppercase tracking-widest text-background hover:bg-background hover:text-foreground"
            >
              Search
            </button>
          </form>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-6 py-10">
        <table className="w-full border-y border-border text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-widest text-muted-foreground">
              <SortableTh sort={sort} sortKey="name" onClick={() => toggle("name")} className="py-3">
                Community
              </SortableTh>
              <SortableTh sort={sort} sortKey="kind" onClick={() => toggle("kind")}>
                Type
              </SortableTh>
              <SortableTh sort={sort} sortKey="county" onClick={() => toggle("county")}>
                County
              </SortableTh>
              <SortableTh
                sort={sort}
                sortKey="population"
                onClick={() => toggle("population")}
                className="text-right"
                align="right"
              >
                Population
              </SortableTh>
              <th></th>
            </tr>
            <tr className="border-t border-border align-top">
              <th className="py-2 pr-2"><ColumnFilterInput value={filters.name ?? ""} onChange={(v) => { set("name", v); setPage(1); }} placeholder="Community" /></th>
              <th className="pr-2"><ColumnFilterInput value={filters.kind ?? ""} onChange={(v) => { set("kind", v); setPage(1); }} placeholder="Type" /></th>
              <th className="pr-2"><ColumnFilterInput value={filters.county ?? ""} onChange={(v) => { set("county", v); setPage(1); }} placeholder="County" /></th>
              <th className="pr-2"><ColumnFilterInput value={filters.population ?? ""} onChange={(v) => { set("population", v); setPage(1); }} placeholder="Min" align="right" type="number" /></th>
              <th className="text-right">
                {hasFilters && (
                  <button type="button" onClick={() => { clear(); setPage(1); }} className="text-xs uppercase tracking-widest text-accent hover:underline">Clear</button>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((t) => (
              <tr key={t.slug} className="border-t border-border">
                <td className="py-3 font-serif text-lg text-foreground">{t.name}</td>
                <td className="text-muted-foreground">{t.kind}</td>
                <td className="text-muted-foreground">{t.county ?? "—"}</td>
                <td className="text-right font-mono text-muted-foreground">
                  {t.population?.toLocaleString() ?? "—"}
                </td>
                <td className="text-right">
                  <Link href={townPath(t.slug)} className="text-accent hover:underline">
                    View profile →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {sorted.length > 0 && (
          <div className="mt-6 flex items-center justify-between text-xs uppercase tracking-widest text-muted-foreground">
            <span>
              Showing {startIdx + 1}–{Math.min(startIdx + pageSize, sorted.length)} of {sorted.length}
              {hasFilters && ` (filtered from ${rows.length})`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="rounded-sm border border-border px-3 py-2 text-foreground hover:border-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                ← Prev
              </button>
              <span className="font-mono text-foreground">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="rounded-sm border border-border px-3 py-2 text-foreground hover:border-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </section>
      <SiteFooter />
    </div>
  );
}
