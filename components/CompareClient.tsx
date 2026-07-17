"use client";

import { useQueries } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { TimelineWidget, type PayRow } from "@/components/dashboard/DashboardWidgets";

type Scope = "town" | "agency" | "vendor";

function parseItems(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4),
    ),
  );
}

function money(n: number) {
  if (!isFinite(n)) return "—";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

function filterFor(scope: Scope, item: string, year?: string) {
  const qs = new URLSearchParams();
  if (scope === "town") qs.set("town", item);
  if (scope === "agency") qs.set("agency", item);
  if (scope === "vendor") qs.set("vendor", item);
  if (year) qs.set("year", year);
  return qs;
}

async function fetchCompareData(scope: Scope, item: string, year?: string) {
  const qs = filterFor(scope, item, year);
  const res = await fetch(`/api/statewide-payments?${qs.toString()}`);
  if (!res.ok) throw new Error("Failed to load");
  return res.json();
}

export function CompareClient() {
  const searchParams = useSearchParams();
  const scope = (searchParams.get("scope") as Scope) || "town";
  const itemsRaw = searchParams.get("items") ?? "";
  const year = searchParams.get("year") ?? undefined;
  const items = useMemo(() => parseItems(itemsRaw), [itemsRaw]);

  const queries = useQueries({
    queries: items.map((item) => ({
      queryKey: ["compare", scope, item, year ?? ""],
      queryFn: () => fetchCompareData(scope, item, year),
      staleTime: 1000 * 60 * 5,
    })),
  });

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <p className="text-xs uppercase tracking-[0.2em] text-accent">Compare</p>
          <h1 className="mt-2 font-serif text-5xl text-foreground">Side-by-side comparison</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Compare two to four towns, agencies, or vendors at once. Filters live in the URL — share
            this page to share the comparison.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-8">
        <CompareForm initial={{ scope, items: itemsRaw, year }} />
      </section>

      {items.length < 2 ? (
        <section className="mx-auto max-w-6xl px-6 pb-16">
          <p className="border border-dashed border-border bg-secondary/30 px-4 py-6 text-sm text-muted-foreground">
            Add at least two items (comma-separated). Examples:&nbsp;
            <Link href="/compare?scope=town&items=Boston%2CWorcester%2CSpringfield" className="underline">
              Boston, Worcester, Springfield
            </Link>{" "}
            ·{" "}
            <Link href="/compare?scope=agency&items=MassDOT%2CEOEEA" className="underline">
              MassDOT vs EOEEA
            </Link>
          </p>
        </section>
      ) : (
        <section className="mx-auto max-w-6xl px-6 pb-16">
          <div className={`grid gap-6 ${items.length >= 3 ? "md:grid-cols-2 xl:grid-cols-4" : "md:grid-cols-2"}`}>
            {items.map((item, i) => {
              const q = queries[i];
              const rows = (q?.data?.payments?.rows ?? []) as PayRow[];
              const total = q?.data?.payments?.totalAmount ?? 0;
              const vendors = new Set(rows.map((r) => r.vendor)).size;
              const agencies = new Set(rows.map((r) => r.agency)).size;
              return (
                <div key={item} className="border border-border bg-background p-4">
                  <h2 className="font-serif text-2xl text-foreground">{item}</h2>
                  <p className="text-xs uppercase tracking-widest text-muted-foreground">{scope}</p>
                  {q?.isLoading ? (
                    <p className="mt-6 text-sm text-muted-foreground">Loading…</p>
                  ) : (
                    <>
                      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <Stat label="Total" value={money(total)} />
                        <Stat label="Payments" value={rows.length.toLocaleString()} />
                        <Stat label="Vendors" value={vendors.toLocaleString()} />
                        <Stat label="Agencies" value={agencies.toLocaleString()} />
                      </dl>
                      <div className="mt-4">
                        <TimelineWidget rows={rows} />
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <SiteFooter />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-border bg-secondary/40 p-3">
      <dt className="text-xs uppercase tracking-widest text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-serif text-lg text-foreground">{value}</dd>
    </div>
  );
}

function CompareForm({ initial }: { initial: { scope: Scope; items: string; year?: string } }) {
  return (
    <form method="get" action="/compare" className="grid gap-4 md:grid-cols-12">
      <label className="md:col-span-3 text-xs">
        <span className="uppercase tracking-widest text-muted-foreground">Compare by</span>
        <select
          name="scope"
          defaultValue={initial.scope}
          className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
        >
          <option value="town">Town</option>
          <option value="agency">Agency</option>
          <option value="vendor">Vendor</option>
        </select>
      </label>
      <label className="md:col-span-7 text-xs">
        <span className="uppercase tracking-widest text-muted-foreground">
          Items (comma-separated, up to 4)
        </span>
        <input
          name="items"
          defaultValue={initial.items}
          placeholder="e.g. Boston, Cambridge, Somerville"
          className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
        />
      </label>
      <label className="md:col-span-2 text-xs">
        <span className="uppercase tracking-widest text-muted-foreground">Fiscal year</span>
        <input
          name="year"
          defaultValue={initial.year ?? ""}
          placeholder="All"
          className="mt-2 w-full border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-foreground outline-none"
        />
      </label>
      <div className="md:col-span-12">
        <button
          type="submit"
          className="inline-flex items-center gap-2 bg-foreground px-6 py-3 text-xs uppercase tracking-widest text-background hover:bg-accent hover:text-accent-foreground"
        >
          Compare
        </button>
      </div>
    </form>
  );
}
