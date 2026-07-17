"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CATEGORIES, CATEGORY_LIST } from "@/lib/categories";
import { useTableSort } from "@/lib/useTableSort";
import { SortableTh } from "@/components/SortableTh";
import { useColumnFilters } from "@/lib/useColumnFilters";
import { ColumnFilterInput } from "@/components/ColumnFilterInput";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { townPath, orgPath, orgId } from "@/lib/paths";

const PAGE_SIZE = 50;

type ExploreFilters = {
  year?: string;
  agency?: string;
  vendor?: string;
  categoryKey?: string;
  q?: string;
  minAmount?: number;
};

function titleCase(slug: string) {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
function money(n: number) {
  if (!isFinite(n)) return "—";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

async function fetchTownPayments(slug: string, filters: ExploreFilters) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  }
  const res = await fetch(`/api/town-payments/${slug}?${qs.toString()}`);
  if (!res.ok) throw new Error("Failed to load payments");
  return res.json() as Promise<{
    town: { name: string } | null;
    payments: {
      rows: { year: string; categoryKey: string; agency: string; vendor: string; program: string; amount: number }[];
      totalAmount: number;
      truncated: boolean;
    } | null;
  }>;
}

export function TownExploreClient({ slug }: { slug: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const filters: ExploreFilters = {
    year: searchParams.get("year") ?? undefined,
    agency: searchParams.get("agency") ?? undefined,
    vendor: searchParams.get("vendor") ?? undefined,
    categoryKey: searchParams.get("categoryKey") ?? undefined,
    q: searchParams.get("q") ?? undefined,
    minAmount: searchParams.get("minAmount") ? Number(searchParams.get("minAmount")) : undefined,
  };

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["town-payments", slug, filters],
    queryFn: () => fetchTownPayments(slug, filters),
    staleTime: 1000 * 60 * 5,
  });

  const rows = data?.payments?.rows ?? [];
  const totalAmount = data?.payments?.totalAmount ?? 0;
  const truncated = data?.payments?.truncated ?? false;
  const town = data?.town;

  type PayRow = (typeof rows)[number];
  const accessors = useMemo(
    () => ({
      year: (r: PayRow) => r.year,
      categoryKey: (r: PayRow) => (CATEGORIES[r.categoryKey] ?? CATEGORIES.other).label,
      agency: (r: PayRow) => r.agency,
      vendor: (r: PayRow) => r.vendor,
      program: (r: PayRow) => r.program,
      amount: (r: PayRow) => r.amount,
    }),
    [],
  );
  const { filtered, filters: colFilters, set: setCol } =
    useColumnFilters(rows, accessors, { year: "number", amount: "number" });
  const { sorted, sort, toggle } = useTableSort<PayRow, keyof typeof accessors>(
    filtered,
    accessors,
    { key: "amount", dir: "desc" },
  );

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const pageRows = useMemo(
    () => sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [sorted, page],
  );

  const update = (patch: Partial<ExploreFilters & { page: number }>) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("page", "1");
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === "" || v === null) next.delete(k);
      else next.set(k, String(v));
    }
    router.push(`/town/${slug}/explore?${next.toString()}`);
  };

  const goToPage = (p: number) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("page", String(p));
    router.push(`/town/${slug}/explore?${next.toString()}`);
  };

  const activeChips = [
    filters.year && { key: "year", label: `Year: ${filters.year}` },
    filters.agency && { key: "agency", label: `Agency: ${filters.agency}` },
    filters.vendor && { key: "vendor", label: `Vendor: ${filters.vendor}` },
    filters.categoryKey && {
      key: "categoryKey",
      label: `Category: ${(CATEGORIES[filters.categoryKey] ?? CATEGORIES.other).label}`,
    },
    filters.q && { key: "q", label: `Search: ${filters.q}` },
    filters.minAmount && { key: "minAmount", label: `Min: $${filters.minAmount.toLocaleString()}` },
  ].filter(Boolean) as { key: keyof ExploreFilters; label: string }[];

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <Link href={townPath(slug)} className="text-xs uppercase tracking-widest text-accent hover:underline">
            ← Back to {town?.name ?? titleCase(slug)}
          </Link>
          <h1 className="mt-3 font-serif text-5xl text-foreground">Deep dive: spending</h1>
          <p className="mt-2 text-muted-foreground">
            Every Commonwealth payment we can see tied to {town?.name ?? titleCase(slug)}. Filter by year,
            agency, vendor, or category — every filter is reflected in the URL so you can share it.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-8">
        <div className="grid gap-4 md:grid-cols-12">
          <label className="md:col-span-4 text-xs">
            <span className="uppercase tracking-widest text-muted-foreground">Search vendor or program</span>
            <input
              defaultValue={filters.q ?? ""}
              key={`q-${filters.q ?? ""}`}
              onKeyDown={(e) => {
                if (e.key === "Enter") update({ q: (e.target as HTMLInputElement).value });
              }}
              onBlur={(e) => update({ q: e.target.value })}
              placeholder="e.g. MBTA, lunch, library"
              className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
            />
          </label>

          <label className="md:col-span-2 text-xs">
            <span className="uppercase tracking-widest text-muted-foreground">Fiscal year</span>
            <input
              defaultValue={filters.year ?? ""}
              key={`year-${filters.year ?? ""}`}
              onBlur={(e) => update({ year: e.target.value })}
              placeholder="2024"
              className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
            />
          </label>

          <label className="md:col-span-3 text-xs">
            <span className="uppercase tracking-widest text-muted-foreground">Category</span>
            <select
              value={filters.categoryKey ?? ""}
              onChange={(e) => update({ categoryKey: e.target.value || undefined })}
              className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
            >
              <option value="">All categories</option>
              {CATEGORY_LIST.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
          </label>

          <label className="md:col-span-3 text-xs">
            <span className="uppercase tracking-widest text-muted-foreground">Min payment ($)</span>
            <input
              defaultValue={filters.minAmount ?? ""}
              key={`min-${filters.minAmount ?? ""}`}
              inputMode="numeric"
              onBlur={(e) => update({ minAmount: e.target.value ? Number(e.target.value) : undefined })}
              placeholder="10000"
              className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
            />
          </label>
        </div>

        {activeChips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                onClick={() => update({ [chip.key]: undefined } as Partial<ExploreFilters>)}
                className="inline-flex items-center gap-2 border border-border bg-secondary px-3 py-1 text-xs text-foreground hover:border-foreground"
              >
                {chip.label}
                <span aria-hidden>×</span>
              </button>
            ))}
            <Link href={`/town/${slug}/explore?page=1`} className="text-xs uppercase tracking-widest text-accent hover:underline">
              Clear all
            </Link>
          </div>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-4">
        <div className="grid gap-4 border-y border-border py-4 md:grid-cols-3">
          <Stat label="Matching payments" value={rows.length.toLocaleString() + (truncated ? "+" : "")} />
          <Stat label="Total in current filter" value={money(totalAmount)} />
          <Stat label="Largest single line" value={rows[0] ? money(rows[0].amount) : "—"} small />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-6">
        {isLoading ? (
          <p className="text-muted-foreground">Loading payments…</p>
        ) : pageRows.length === 0 ? (
          <p className="text-muted-foreground">
            No payments match these filters. Try widening the search or clearing a filter.
          </p>
        ) : (
          <div className="overflow-x-auto border border-border">
            <table className="w-full text-sm">
              <thead className="bg-secondary text-left text-xs uppercase tracking-widest text-muted-foreground">
                <tr>
                  <SortableTh sort={sort} sortKey="year" onClick={() => toggle("year")} className="px-3 py-2">FY</SortableTh>
                  <SortableTh sort={sort} sortKey="categoryKey" onClick={() => toggle("categoryKey")} className="px-3 py-2">Category</SortableTh>
                  <SortableTh sort={sort} sortKey="agency" onClick={() => toggle("agency")} className="px-3 py-2">Agency</SortableTh>
                  <SortableTh sort={sort} sortKey="vendor" onClick={() => toggle("vendor")} className="px-3 py-2">Vendor</SortableTh>
                  <SortableTh sort={sort} sortKey="program" onClick={() => toggle("program")} className="px-3 py-2">Program / appropriation</SortableTh>
                  <SortableTh sort={sort} sortKey="amount" onClick={() => toggle("amount")} className="px-3 py-2 text-right" align="right">Amount</SortableTh>
                </tr>
                <tr className="border-t border-border bg-background align-top">
                  <th className="px-3 py-2"><ColumnFilterInput value={colFilters.year ?? ""} onChange={(v) => { setCol("year", v); goToPage(1); }} placeholder="≥" type="number" /></th>
                  <th className="px-3 py-2"><ColumnFilterInput value={colFilters.categoryKey ?? ""} onChange={(v) => { setCol("categoryKey", v); goToPage(1); }} placeholder="Filter" /></th>
                  <th className="px-3 py-2"><ColumnFilterInput value={colFilters.agency ?? ""} onChange={(v) => { setCol("agency", v); goToPage(1); }} placeholder="Filter" /></th>
                  <th className="px-3 py-2"><ColumnFilterInput value={colFilters.vendor ?? ""} onChange={(v) => { setCol("vendor", v); goToPage(1); }} placeholder="Filter" /></th>
                  <th className="px-3 py-2"><ColumnFilterInput value={colFilters.program ?? ""} onChange={(v) => { setCol("program", v); goToPage(1); }} placeholder="Filter" /></th>
                  <th className="px-3 py-2"><ColumnFilterInput value={colFilters.amount ?? ""} onChange={(v) => { setCol("amount", v); goToPage(1); }} placeholder="Min $" align="right" type="number" /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageRows.map((r, i) => {
                  const cat = CATEGORIES[r.categoryKey] ?? CATEGORIES.other;
                  return (
                    <tr key={`${r.year}-${r.vendor}-${r.program}-${i}`} className="hover:bg-secondary/50">
                      <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{r.year}</td>
                      <td className="px-3 py-2">
                        <button
                          onClick={() => update({ categoryKey: r.categoryKey })}
                          className="inline-flex items-center gap-2 text-foreground hover:text-accent"
                          title={cat.description}
                        >
                          <span className={`inline-block h-2 w-2 rounded-full ${cat.color}`} />
                          {cat.label}
                        </button>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <button onClick={() => update({ agency: r.agency })} className="text-left text-foreground hover:text-accent">
                            {r.agency}
                          </button>
                          <Link
                            href={orgPath("agency", orgId(r.agency), r.agency)}
                            title="View agency profile"
                            className="text-xs text-muted-foreground hover:text-accent"
                          >
                            ↗
                          </Link>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <button onClick={() => update({ vendor: r.vendor })} className="text-left text-foreground hover:text-accent">
                            {r.vendor}
                          </button>
                          <Link
                            href={orgPath("vendor", orgId(r.vendor), r.vendor)}
                            title="View vendor profile"
                            className="text-xs text-muted-foreground hover:text-accent"
                          >
                            ↗
                          </Link>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{r.program}</td>
                      <td className="px-3 py-2 text-right font-mono text-foreground">{money(r.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pageCount > 1 && (
          <div className="mt-6 flex items-center justify-between text-sm text-muted-foreground">
            <span>
              Page {page} of {pageCount}
              {isFetching && " · updating…"}
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
                className="border border-border px-3 py-1 text-xs uppercase tracking-widest text-foreground disabled:opacity-40 hover:border-foreground"
              >
                ← Prev
              </button>
              <button
                disabled={page >= pageCount}
                onClick={() => goToPage(page + 1)}
                className="border border-border px-3 py-1 text-xs uppercase tracking-widest text-foreground disabled:opacity-40 hover:border-foreground"
              >
                Next →
              </button>
            </div>
          </div>
        )}

        {truncated && (
          <p className="mt-6 max-w-2xl rounded-sm border border-border bg-secondary px-3 py-2 text-xs text-muted-foreground">
            Results were capped at the upstream limit. Narrow the filters (e.g. pick a fiscal year or
            raise the minimum payment) to make sure you see every matching line.
          </p>
        )}
      </section>

      <SiteFooter />
    </div>
  );
}

function Stat({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <p className={small ? "mt-1 font-serif text-2xl text-foreground" : "mt-1 font-serif text-3xl text-foreground"}>
        {value}
      </p>
    </div>
  );
}
