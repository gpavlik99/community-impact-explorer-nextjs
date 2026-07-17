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
import { SavedViews } from "@/components/SavedViews";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { ExportButtons } from "@/lib/export";
import { detectAnomalies, anomalyKey } from "@/lib/anomalies";
import { townPath, orgPath, orgId, programPath } from "@/lib/paths";

const PAGE_SIZE_OPTIONS = [25, 50, 100, 200] as const;
const DEFAULT_PAGE_SIZE = 50;

type ExploreFilters = {
  town?: string;
  year?: string;
  agency?: string;
  vendor?: string;
  categoryKey?: string;
  q?: string;
  minAmount?: number;
};

function money(n: number) {
  if (!isFinite(n)) return "—";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

async function fetchStatewidePayments(filters: ExploreFilters) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  }
  const res = await fetch(`/api/statewide-payments?${qs.toString()}`);
  if (!res.ok) throw new Error("Failed to load payments");
  return res.json() as Promise<{
    payments: {
      rows: { year: string; town?: string; categoryKey: string; agency: string; vendor: string; program: string; amount: number }[];
      totalAmount: number;
      truncated: boolean;
    } | null;
  }>;
}

export function ExploreClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const pageSizeRaw = Number(searchParams.get("pageSize") ?? DEFAULT_PAGE_SIZE);
  const pageSize = (PAGE_SIZE_OPTIONS as readonly number[]).includes(pageSizeRaw) ? pageSizeRaw : DEFAULT_PAGE_SIZE;

  const filters: ExploreFilters = {
    town: searchParams.get("town") ?? undefined,
    year: searchParams.get("year") ?? undefined,
    agency: searchParams.get("agency") ?? undefined,
    vendor: searchParams.get("vendor") ?? undefined,
    categoryKey: searchParams.get("categoryKey") ?? undefined,
    q: searchParams.get("q") ?? undefined,
    minAmount: searchParams.get("minAmount") ? Number(searchParams.get("minAmount")) : undefined,
  };

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["statewide-payments", filters],
    queryFn: () => fetchStatewidePayments(filters),
    staleTime: 1000 * 60 * 5,
  });

  const rows = data?.payments?.rows ?? [];
  const totalAmount = data?.payments?.totalAmount ?? 0;
  const truncated = data?.payments?.truncated ?? false;
  const hasAnyFilter = Object.values(filters).some((v) => v !== undefined && v !== "");

  type PayRow = (typeof rows)[number];
  const accessors = useMemo(
    () => ({
      year: (r: PayRow) => r.year,
      town: (r: PayRow) => r.town ?? "",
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
  const anomalies = useMemo(() => detectAnomalies(rows as never), [rows]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const startIdx = (currentPage - 1) * pageSize;
  const pageRows = useMemo(
    () => sorted.slice(startIdx, startIdx + pageSize),
    [sorted, startIdx, pageSize],
  );

  const update = (patch: Partial<ExploreFilters & { page: number; pageSize: number }>) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("page", "1");
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === "" || v === null) next.delete(k);
      else next.set(k, String(v));
    }
    router.push(`/explore?${next.toString()}`);
  };

  const goToPage = (p: number) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("page", String(p));
    router.push(`/explore?${next.toString()}`);
  };

  const setPageSize = (n: number) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("pageSize", String(n));
    next.set("page", "1");
    router.push(`/explore?${next.toString()}`);
  };

  const activeChips = [
    filters.town && { key: "town" as const, label: `Town: ${filters.town}` },
    filters.year && { key: "year" as const, label: `Year: ${filters.year}` },
    filters.agency && { key: "agency" as const, label: `Agency: ${filters.agency}` },
    filters.vendor && { key: "vendor" as const, label: `Vendor: ${filters.vendor}` },
    filters.categoryKey && {
      key: "categoryKey" as const,
      label: `Category: ${(CATEGORIES[filters.categoryKey] ?? CATEGORIES.other).label}`,
    },
    filters.q && { key: "q" as const, label: `Search: ${filters.q}` },
    filters.minAmount && {
      key: "minAmount" as const,
      label: `Min: $${filters.minAmount.toLocaleString()}`,
    },
  ].filter(Boolean) as { key: keyof ExploreFilters; label: string }[];

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <p className="text-xs uppercase tracking-[0.2em] text-accent">Statewide</p>
          <h1 className="mt-2 font-serif text-5xl text-foreground">Spending explorer</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Every Commonwealth payment we can see — no town required. Filter by agency,
            vendor, program, category, or community. Every filter is reflected in the URL.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-8">
        <form
          key={JSON.stringify(filters)}
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const get = (k: string) => (fd.get(k) ?? "").toString().trim();
            const minRaw = get("minAmount");
            update({
              q: get("q") || undefined,
              town: get("town") || undefined,
              year: get("year") || undefined,
              categoryKey: get("categoryKey") || undefined,
              agency: get("agency") || undefined,
              vendor: get("vendor") || undefined,
              minAmount: minRaw ? Number(minRaw) : undefined,
            });
          }}
          className="grid gap-4 md:grid-cols-12"
        >
          <label className="md:col-span-4 text-xs">
            <span className="uppercase tracking-widest text-muted-foreground">Search vendor or program</span>
            <input
              name="q"
              defaultValue={filters.q ?? ""}
              placeholder="e.g. MBTA, library, solar"
              className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
            />
          </label>

          <label className="md:col-span-3 text-xs">
            <span className="uppercase tracking-widest text-muted-foreground">Town</span>
            <input
              name="town"
              defaultValue={filters.town ?? ""}
              placeholder="Optional"
              className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
            />
          </label>

          <label className="md:col-span-2 text-xs">
            <span className="uppercase tracking-widest text-muted-foreground">Fiscal year</span>
            <input
              name="year"
              defaultValue={filters.year ?? ""}
              placeholder="2024"
              className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
            />
          </label>

          <label className="md:col-span-3 text-xs">
            <span className="uppercase tracking-widest text-muted-foreground">Category</span>
            <select
              name="categoryKey"
              defaultValue={filters.categoryKey ?? ""}
              className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
            >
              <option value="">All categories</option>
              {CATEGORY_LIST.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
          </label>

          <label className="md:col-span-4 text-xs">
            <span className="uppercase tracking-widest text-muted-foreground">Agency</span>
            <input
              name="agency"
              defaultValue={filters.agency ?? ""}
              placeholder="e.g. EOEEA, MassDOT"
              className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
            />
          </label>

          <label className="md:col-span-4 text-xs">
            <span className="uppercase tracking-widest text-muted-foreground">Vendor</span>
            <input
              name="vendor"
              defaultValue={filters.vendor ?? ""}
              placeholder="Filter rows by vendor name"
              className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
            />
          </label>

          <label className="md:col-span-4 text-xs">
            <span className="uppercase tracking-widest text-muted-foreground">Min payment ($)</span>
            <input
              name="minAmount"
              defaultValue={filters.minAmount ?? ""}
              inputMode="numeric"
              placeholder="100000"
              className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
            />
          </label>

          <div className="md:col-span-12 flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-foreground px-6 py-3 text-xs uppercase tracking-widest text-background hover:bg-accent hover:text-accent-foreground"
            >
              Search
            </button>
            <Link href="/explore?page=1" className="text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
              Reset filters
            </Link>
            {isFetching && <span className="text-xs text-muted-foreground">Updating…</span>}
            <span className="ml-auto"><ExportButtons baseName="ma-spending" rows={sorted as unknown as Record<string, unknown>[]} /></span>
          </div>
        </form>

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
            <Link href="/explore?page=1" className="text-xs uppercase tracking-widest text-accent hover:underline">
              Clear all
            </Link>
          </div>
        )}

        <div className="mt-6">
          <SavedViews
            storageKey="explore"
            currentSearch={typeof window !== "undefined" ? window.location.search.replace(/^\?/, "") : ""}
            onApply={(qs) => router.push(`/explore?${qs}`)}
          />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-4">
        <div className="grid gap-4 border-y border-border py-4 md:grid-cols-3">
          <Stat label="Matching payments" value={rows.length.toLocaleString() + (truncated ? "+" : "")} />
          <Stat label="Total in current filter" value={money(totalAmount)} />
          <Stat label="Largest single line" value={rows[0] ? money(rows[0].amount) : "—"} small />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-6">
        {!hasAnyFilter && (
          <p className="mb-4 max-w-3xl text-sm text-muted-foreground">
            Showing the largest line items statewide. Add a filter above to narrow — e.g.
            search &quot;library&quot;, pick a category, or type a town.
          </p>
        )}
        {!isLoading && pageRows.length > 0 && (
          <PaginationBar
            currentPage={currentPage}
            pageCount={pageCount}
            pageSize={pageSize}
            startIdx={startIdx}
            total={sorted.length}
            truncated={truncated}
            isFetching={isFetching}
            onPageChange={goToPage}
            onPageSizeChange={setPageSize}
          />
        )}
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
                  <SortableTh sort={sort} sortKey="town" onClick={() => toggle("town")} className="px-3 py-2">Town</SortableTh>
                  <SortableTh sort={sort} sortKey="categoryKey" onClick={() => toggle("categoryKey")} className="px-3 py-2">Category</SortableTh>
                  <SortableTh sort={sort} sortKey="agency" onClick={() => toggle("agency")} className="px-3 py-2">Agency</SortableTh>
                  <SortableTh sort={sort} sortKey="vendor" onClick={() => toggle("vendor")} className="px-3 py-2">Vendor</SortableTh>
                  <SortableTh sort={sort} sortKey="program" onClick={() => toggle("program")} className="px-3 py-2">Program</SortableTh>
                  <SortableTh sort={sort} sortKey="amount" onClick={() => toggle("amount")} className="px-3 py-2 text-right" align="right">Amount</SortableTh>
                </tr>
                <tr className="border-t border-border bg-background align-top">
                  <th className="px-3 py-2"><ColumnFilterInput value={colFilters.year ?? ""} onChange={(v) => { setCol("year", v); goToPage(1); }} placeholder="≥" type="number" /></th>
                  <th className="px-3 py-2"><ColumnFilterInput value={colFilters.town ?? ""} onChange={(v) => { setCol("town", v); goToPage(1); }} placeholder="Filter" /></th>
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
                  const slug = (r.town ?? "").toLowerCase().trim().replace(/\s+/g, "-");
                  const linkable = slug && slug !== "unknown";
                  return (
                    <tr key={`${r.year}-${r.town ?? ""}-${r.vendor}-${i}`} className="hover:bg-secondary/50">
                      <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{r.year}</td>
                      <td className="px-3 py-2">
                        {linkable ? (
                          <Link href={townPath(slug)} className="text-foreground hover:text-accent">
                            {r.town}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">{r.town || "—"}</span>
                        )}
                      </td>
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
                        <Link href={orgPath("agency", orgId(r.agency), r.agency)} className="text-foreground hover:text-accent">
                          {r.agency}
                        </Link>
                      </td>
                      <td className="px-3 py-2">
                        <Link href={orgPath("vendor", orgId(r.vendor), r.vendor)} className="text-foreground hover:text-accent">
                          {r.vendor}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        <Link href={programPath(orgId(r.program), r.program)} className="hover:text-accent">
                          {r.program}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-foreground">
                        {anomalies.has(anomalyKey(r as never)) && (
                          <span title="Unusually large for this agency" className="mr-2 text-amber-600">⚠</span>
                        )}
                        {money(r.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && pageRows.length > 0 && (
          <div className="mt-4">
            <PaginationBar
              currentPage={currentPage}
              pageCount={pageCount}
              pageSize={pageSize}
              startIdx={startIdx}
              total={sorted.length}
              truncated={truncated}
              isFetching={isFetching}
              onPageChange={goToPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        )}

        {truncated && (
          <p className="mt-6 max-w-2xl rounded-sm border border-border bg-secondary px-3 py-2 text-xs text-muted-foreground">
            Results were capped at the upstream limit. Narrow the filters (e.g. pick a fiscal year,
            town, or raise the minimum payment) to make sure you see every matching line.
          </p>
        )}
      </section>

      <SiteFooter />
    </div>
  );
}

function PaginationBar({
  currentPage,
  pageCount,
  pageSize,
  startIdx,
  total,
  truncated,
  isFetching,
  onPageChange,
  onPageSizeChange,
}: {
  currentPage: number;
  pageCount: number;
  pageSize: number;
  startIdx: number;
  total: number;
  truncated: boolean;
  isFetching: boolean;
  onPageChange: (p: number) => void;
  onPageSizeChange: (n: number) => void;
}) {
  const endIdx = Math.min(startIdx + pageSize, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3 text-xs uppercase tracking-widest text-muted-foreground">
      <span>
        {startIdx + 1}–{endIdx} of {total.toLocaleString()}
        {truncated && "+"}
        {isFetching && " · updating…"}
      </span>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2">
          <span>Per page</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="border border-border bg-background px-2 py-1 text-xs text-foreground focus:border-foreground outline-none"
          >
            {PAGE_SIZE_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="border border-border px-3 py-1 text-foreground disabled:opacity-40 hover:border-foreground"
          >
            ← Prev
          </button>
          <span className="font-mono text-foreground normal-case tracking-normal">
            {currentPage} / {pageCount}
          </span>
          <button
            type="button"
            disabled={currentPage >= pageCount}
            onClick={() => onPageChange(currentPage + 1)}
            className="border border-border px-3 py-1 text-foreground disabled:opacity-40 hover:border-foreground"
          >
            Next →
          </button>
        </div>
      </div>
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
