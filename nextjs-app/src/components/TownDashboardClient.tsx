"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CATEGORY_LIST } from "@/lib/categories";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { SavedViews } from "@/components/SavedViews";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { parseWidgets, stringifyWidgets } from "@/components/dashboard/widgets";
import { townPath, townExplorePath, townDashboardPath } from "@/lib/paths";

type DashFilters = {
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

async function fetchTownPayments(slug: string, filters: DashFilters) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  }
  const res = await fetch(`/api/town-payments/${slug}?${qs.toString()}`);
  if (!res.ok) throw new Error("Failed to load payments");
  return res.json();
}

export function TownDashboardClient({ slug }: { slug: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const filters: DashFilters = {
    year: searchParams.get("year") ?? undefined,
    agency: searchParams.get("agency") ?? undefined,
    vendor: searchParams.get("vendor") ?? undefined,
    categoryKey: searchParams.get("categoryKey") ?? undefined,
    q: searchParams.get("q") ?? undefined,
    minAmount: searchParams.get("minAmount") ? Number(searchParams.get("minAmount")) : undefined,
  };
  const widgetsRaw = searchParams.get("widgets") ?? undefined;
  const widgets = useMemo(() => parseWidgets(widgetsRaw), [widgetsRaw]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["town-payments-dash", slug, filters],
    queryFn: () => fetchTownPayments(slug, filters),
    staleTime: 1000 * 60 * 5,
  });
  const rows = data?.payments?.rows ?? [];
  const town = data?.town;

  const update = (patch: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === "" || v === null) next.delete(k);
      else next.set(k, String(v));
    }
    router.push(`${townDashboardPath(slug)}?${next.toString()}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <p className="text-xs uppercase tracking-[0.2em] text-accent">Community dashboard</p>
          <h1 className="mt-2 font-serif text-5xl text-foreground">
            {town?.name ?? titleCase(slug)}
          </h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            A custom dashboard of state spending touching this community. Add or rearrange widgets
            below — your layout lives in the URL.
          </p>
          <div className="mt-4 flex gap-4 text-xs uppercase tracking-widest">
            <Link href={townPath(slug)} className="text-muted-foreground hover:text-foreground">
              ← Community profile
            </Link>
            <Link href={townExplorePath(slug)} className="text-muted-foreground hover:text-foreground">
              Spending table
            </Link>
          </div>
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
              year: get("year") || undefined,
              categoryKey: get("categoryKey") || undefined,
              agency: get("agency") || undefined,
              vendor: get("vendor") || undefined,
              minAmount: minRaw ? Number(minRaw) : undefined,
            });
          }}
          className="grid gap-4 md:grid-cols-12"
        >
          <Field name="q" label="Search vendor or program" defaultValue={filters.q} colSpan={4} />
          <Field name="year" label="Fiscal year" defaultValue={filters.year} placeholder="2024" colSpan={2} />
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
          <Field name="agency" label="Agency" defaultValue={filters.agency} colSpan={3} />
          <Field name="vendor" label="Vendor" defaultValue={filters.vendor} colSpan={6} />
          <Field name="minAmount" label="Min payment ($)" defaultValue={filters.minAmount?.toString()} placeholder="100000" colSpan={6} numeric />
          <div className="md:col-span-12 flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-foreground px-6 py-3 text-xs uppercase tracking-widest text-background hover:bg-accent hover:text-accent-foreground"
            >
              Apply filters
            </button>
            <Link href={townDashboardPath(slug)} className="text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
              Reset
            </Link>
            {isFetching && <span className="text-xs text-muted-foreground">Updating…</span>}
          </div>
        </form>

        <div className="mt-6">
          <SavedViews
            storageKey={`town-dashboard:${slug}`}
            currentSearch={typeof window !== "undefined" ? window.location.search.replace(/^\?/, "") : ""}
            onApply={(qs) => {
              router.push(`${townDashboardPath(slug)}?${qs}`);
            }}
          />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-16">
        <Dashboard
          rows={rows}
          widgets={widgets}
          isLoading={isLoading}
          onWidgetsChange={(next) => update({ widgets: stringifyWidgets(next) || undefined })}
        />
      </section>

      <SiteFooter />
    </div>
  );
}

function Field({
  name,
  label,
  defaultValue,
  placeholder,
  colSpan,
  numeric,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
  colSpan: number;
  numeric?: boolean;
}) {
  return (
    <label className={`md:col-span-${colSpan} text-xs`}>
      <span className="uppercase tracking-widest text-muted-foreground">{label}</span>
      <input
        name={name}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        inputMode={numeric ? "numeric" : undefined}
        className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
      />
    </label>
  );
}
