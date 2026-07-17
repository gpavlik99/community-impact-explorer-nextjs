"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Sankey,
  Tooltip,
  Treemap,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import { CATEGORIES, CATEGORY_LIST } from "@/lib/categories";

export type PayRow = {
  year: string;
  town?: string;
  vendor: string;
  agency: string;
  program: string;
  amount: number;
  categoryKey: string;
};

const money = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const shortMoney = (n: number) => {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${n}`;
};

const CHART_COLORS = [
  "var(--primary)",
  "var(--accent)",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#14b8a6",
  "#ec4899",
  "#64748b",
  "#0ea5e9",
  "#a3a3a3",
];

// ---------- Stat cards ------------------------------------------------------
export function StatCardsWidget({ rows }: { rows: PayRow[] }) {
  const stats = useMemo(() => {
    const total = rows.reduce((a, b) => a + b.amount, 0);
    const vendors = new Set(rows.map((r) => r.vendor)).size;
    const agencies = new Set(rows.map((r) => r.agency)).size;
    // Year-over-year delta: most recent FY vs the FY before it.
    const byYear = new Map<string, number>();
    for (const r of rows) {
      if (!r.year) continue;
      byYear.set(r.year, (byYear.get(r.year) ?? 0) + r.amount);
    }
    const years = Array.from(byYear.keys()).sort();
    const latest = years[years.length - 1];
    const prior = years[years.length - 2];
    let yoy: { latest: string; pct: number; abs: number } | null = null;
    if (latest && prior) {
      const a = byYear.get(latest) ?? 0;
      const b = byYear.get(prior) ?? 0;
      const pct = b > 0 ? ((a - b) / b) * 100 : 0;
      yoy = { latest, pct, abs: a - b };
    }
    return { total, vendors, agencies, count: rows.length, yoy };
  }, [rows]);
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <Stat label="Total" value={money(stats.total)} delta={stats.yoy} />
      <Stat label="Payments" value={stats.count.toLocaleString()} />
      <Stat label="Vendors" value={stats.vendors.toLocaleString()} />
      <Stat label="Agencies" value={stats.agencies.toLocaleString()} />
    </div>
  );
}

function Stat({
  label,
  value,
  delta,
}: {
  label: string;
  value: string;
  delta?: { latest: string; pct: number; abs: number } | null;
}) {
  const arrow = delta ? (delta.pct >= 0 ? "▲" : "▼") : "";
  const color = delta ? (delta.pct >= 0 ? "text-emerald-600" : "text-rose-600") : "";
  return (
    <div className="border border-border bg-secondary/40 p-4">
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-2 font-serif text-2xl text-foreground">{value}</div>
      {delta && (
        <div className={`mt-1 text-xs ${color}`}>
          {arrow} {Math.abs(delta.pct).toFixed(1)}% YoY (FY{delta.latest})
        </div>
      )}
    </div>
  );
}

// ---------- Timeline --------------------------------------------------------
export function TimelineWidget({ rows }: { rows: PayRow[] }) {
  const data = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(r.year, (m.get(r.year) ?? 0) + r.amount);
    return Array.from(m.entries())
      .map(([year, amount]) => ({ year, amount }))
      .sort((a, b) => a.year.localeCompare(b.year));
  }, [rows]);
  if (!data.length) return <Empty>No timeline data.</Empty>;
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="year" stroke="var(--muted-foreground)" />
          <YAxis stroke="var(--muted-foreground)" tickFormatter={(v: number) => shortMoney(v)} />
          <Tooltip formatter={(v: number) => money(v)} />
          <Bar dataKey="amount" fill="var(--primary)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------- Category breakdown ----------------------------------------------
export function CategoryWidget({ rows }: { rows: PayRow[] }) {
  const data = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(r.categoryKey, (m.get(r.categoryKey) ?? 0) + r.amount);
    return Array.from(m.entries())
      .map(([key, amount]) => ({
        key,
        name: (CATEGORIES[key] ?? CATEGORIES.other).label,
        amount,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [rows]);
  if (!data.length) return <Empty>No category data.</Empty>;
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="amount" nameKey="name" cx="50%" cy="50%" outerRadius={90} innerRadius={50}>
            {data.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip formatter={(v: number) => money(v)} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------- Top N -----------------------------------------------------------
export function TopNWidget({
  rows,
  group,
  limit,
}: {
  rows: PayRow[];
  group: "vendor" | "agency" | "program" | "town";
  limit: number;
}) {
  const data = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const k = (group === "town" ? r.town ?? "Unknown" : r[group]) || "—";
      m.set(k, (m.get(k) ?? 0) + r.amount);
    }
    return Array.from(m.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, limit);
  }, [rows, group, limit]);
  if (!data.length) return <Empty>No data.</Empty>;
  const max = data[0].amount;
  return (
    <ol className="divide-y divide-border border border-border">
      {data.map((d, i) => (
        <li key={d.name + i} className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 px-3 py-2 text-sm">
          <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
          <div className="min-w-0">
            <div className="truncate text-foreground" title={d.name}>{d.name}</div>
            <div className="mt-1 h-1 bg-secondary">
              <div className="h-1 bg-primary" style={{ width: `${Math.max(2, (d.amount / max) * 100)}%` }} />
            </div>
          </div>
          <span className="font-mono text-xs tabular-nums text-foreground">{money(d.amount)}</span>
        </li>
      ))}
    </ol>
  );
}

// ---------- Heatmap (agency × category) -------------------------------------
export function HeatmapWidget({ rows }: { rows: PayRow[] }) {
  const { agencies, matrix, max } = useMemo(() => {
    const cats = CATEGORY_LIST.map((c) => c.key);
    const agencyTotals = new Map<string, number>();
    for (const r of rows) agencyTotals.set(r.agency, (agencyTotals.get(r.agency) ?? 0) + r.amount);
    const topAgencies = Array.from(agencyTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map((e) => e[0]);
    const idx = new Map(topAgencies.map((a, i) => [a, i] as const));
    const m: number[][] = topAgencies.map(() => cats.map(() => 0));
    let mx = 0;
    for (const r of rows) {
      const i = idx.get(r.agency);
      if (i == null) continue;
      const j = cats.indexOf(r.categoryKey);
      if (j < 0) continue;
      m[i][j] += r.amount;
      if (m[i][j] > mx) mx = m[i][j];
    }
    return { agencies: topAgencies, matrix: m, max: mx };
  }, [rows]);

  if (!agencies.length || !max) return <Empty>No heatmap data.</Empty>;
  const cats = CATEGORY_LIST;

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-background px-2 py-2 text-left font-normal text-muted-foreground">
              Agency
            </th>
            {cats.map((c) => (
              <th key={c.key} className="px-1 py-2 text-left font-normal text-muted-foreground" title={c.label}>
                <span className="block max-w-[5rem] truncate">{c.label}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {agencies.map((a, i) => (
            <tr key={a} className="border-t border-border">
              <th className="sticky left-0 z-10 bg-background px-2 py-1 text-left font-normal text-foreground">
                <span className="block max-w-[16rem] truncate" title={a}>{a}</span>
              </th>
              {cats.map((c, j) => {
                const v = matrix[i][j];
                const intensity = v / max;
                const bg = v ? `color-mix(in oklab, var(--primary) ${Math.max(8, intensity * 90).toFixed(0)}%, transparent)` : "transparent";
                return (
                  <td
                    key={c.key}
                    className="border border-border px-1 py-1 text-center font-mono tabular-nums text-foreground"
                    style={{ background: bg }}
                    title={`${a} · ${c.label}: ${money(v)}`}
                  >
                    {v ? shortMoney(v) : ""}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- Sankey (agency → vendor → program) -----------------------------
export function SankeyWidget({ rows, limit }: { rows: PayRow[]; limit: number }) {
  const data = useMemo(() => {
    // Pick top N of each layer by total amount touched
    const sum = (key: keyof PayRow) => {
      const m = new Map<string, number>();
      for (const r of rows) {
        const v = (r[key] as string) || "—";
        m.set(v, (m.get(v) ?? 0) + r.amount);
      }
      return new Set(
        Array.from(m.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, limit)
          .map((e) => e[0]),
      );
    };
    const A = sum("agency");
    const V = sum("vendor");
    const P = sum("program");

    const nodeMap = new Map<string, number>();
    const nodes: { name: string }[] = [];
    const addNode = (n: string) => {
      if (!nodeMap.has(n)) {
        nodeMap.set(n, nodes.length);
        nodes.push({ name: n });
      }
      return nodeMap.get(n)!;
    };

    const linkMap = new Map<string, number>();
    const addLink = (s: number, t: number, v: number) => {
      const k = `${s}>${t}`;
      linkMap.set(k, (linkMap.get(k) ?? 0) + v);
    };

    for (const r of rows) {
      if (!A.has(r.agency) || !V.has(r.vendor) || !P.has(r.program)) continue;
      const a = addNode(`A: ${r.agency}`);
      const v = addNode(`V: ${r.vendor}`);
      const p = addNode(`P: ${r.program}`);
      addLink(a, v, r.amount);
      addLink(v, p, r.amount);
    }
    const links = Array.from(linkMap.entries()).map(([k, value]) => {
      const [s, t] = k.split(">").map(Number);
      return { source: s, target: t, value };
    });
    return { nodes, links };
  }, [rows, limit]);

  if (!data.nodes.length || !data.links.length) return <Empty>Not enough overlap for a sankey.</Empty>;

  return (
    <div className="h-96">
      <ResponsiveContainer width="100%" height="100%">
        <Sankey
          data={data}
          nodePadding={20}
          nodeWidth={10}
          linkCurvature={0.5}
          iterations={32}
          link={{ stroke: "var(--primary)", strokeOpacity: 0.25 } as never}
          node={{ fill: "var(--primary)" } as never}
        >
          <Tooltip formatter={(v: number) => money(v)} />
        </Sankey>
      </ResponsiveContainer>
    </div>
  );
}

// ---------- Town map (treemap proxy) ----------------------------------------
export function TownMapWidget({ rows }: { rows: PayRow[] }) {
  const data = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const t = r.town;
      if (!t) continue;
      m.set(t, (m.get(t) ?? 0) + r.amount);
    }
    return Array.from(m.entries())
      .map(([name, size]) => ({ name, size }))
      .sort((a, b) => b.size - a.size)
      .slice(0, 80);
  }, [rows]);

  if (!data.length) return <Empty>No town-level data in scope.</Empty>;
  const max = data[0].size;

  return (
    <div className="h-96">
      <ResponsiveContainer width="100%" height="100%">
        <Treemap
          data={data}
          dataKey="size"
          stroke="var(--background)"
          content={<TownTile max={max} />}
        >
          <Tooltip formatter={(v: number) => money(v)} />
        </Treemap>
      </ResponsiveContainer>
    </div>
  );
}

function TownTile(props: {
  x?: number; y?: number; width?: number; height?: number;
  name?: string; size?: number; max?: number;
}) {
  const { x = 0, y = 0, width = 0, height = 0, name = "", size = 0, max = 1 } = props;
  const intensity = size / max;
  const fill = `color-mix(in oklab, var(--primary) ${Math.max(10, intensity * 95).toFixed(0)}%, var(--secondary))`;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={fill} stroke="var(--background)" />
      {width > 60 && height > 24 ? (
        <text x={x + 6} y={y + 16} fill="var(--foreground)" fontSize={11} className="pointer-events-none">
          {name}
        </text>
      ) : null}
      {width > 60 && height > 38 ? (
        <text x={x + 6} y={y + 30} fill="var(--muted-foreground)" fontSize={10} className="pointer-events-none">
          {shortMoney(size)}
        </text>
      ) : null}
    </g>
  );
}

// ---------- Table widget ----------------------------------------------------
export function TableWidget({ rows, limit }: { rows: PayRow[]; limit: number }) {
  const data = useMemo(
    () => [...rows].sort((a, b) => b.amount - a.amount).slice(0, limit),
    [rows, limit],
  );
  if (!data.length) return <Empty>No payments match.</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-border text-left text-muted-foreground">
            <th className="px-2 py-2 font-normal">FY</th>
            <th className="px-2 py-2 font-normal">Agency</th>
            <th className="px-2 py-2 font-normal">Vendor</th>
            <th className="px-2 py-2 font-normal">Program</th>
            <th className="px-2 py-2 text-right font-normal">Amount</th>
          </tr>
        </thead>
        <tbody>
          {data.map((r, i) => (
            <tr key={i} className="border-b border-border/60">
              <td className="px-2 py-1 font-mono text-muted-foreground">{r.year}</td>
              <td className="px-2 py-1"><span className="block max-w-[14rem] truncate" title={r.agency}>{r.agency}</span></td>
              <td className="px-2 py-1"><span className="block max-w-[14rem] truncate" title={r.vendor}>{r.vendor}</span></td>
              <td className="px-2 py-1"><span className="block max-w-[14rem] truncate" title={r.program}>{r.program}</span></td>
              <td className="px-2 py-1 text-right font-mono tabular-nums">{money(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > limit && (
        <p className="mt-2 text-right text-xs text-muted-foreground">
          Showing top {limit.toLocaleString()} of {rows.length.toLocaleString()} matching payments
        </p>
      )}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-12 text-center text-sm text-muted-foreground">{children}</p>;
}
