"use client";

import { useRef, useState } from "react";
import {
  type Widget,
  type WidgetFilter,
  type WidgetKind,
  applyWidgetFilter,
  makeWidget,
  stringifyWidgets,
} from "./widgets";
import {
  CategoryWidget,
  HeatmapWidget,
  SankeyWidget,
  StatCardsWidget,
  TableWidget,
  TimelineWidget,
  TopNWidget,
  TownMapWidget,
  type PayRow,
} from "./DashboardWidgets";
import { CATEGORY_LIST } from "@/lib/categories";
import { downloadCsv, downloadJson } from "@/lib/export";

type Props = {
  rows: PayRow[];
  widgets: Widget[];
  onWidgetsChange: (next: Widget[]) => void;
  isLoading?: boolean;
};

const KIND_LABEL: Record<WidgetKind, string> = {
  stat: "Stat cards",
  timeline: "Timeline chart",
  cat: "Category breakdown",
  top: "Top N list",
  heatmap: "Heatmap (agency × category)",
  sankey: "Sankey (agency → vendor → program)",
  townmap: "Town map (treemap)",
  table: "Spending table",
};

const GROUP_LABEL: Record<"vendor" | "agency" | "program" | "town", string> = {
  vendor: "Top vendors",
  agency: "Top agencies",
  program: "Top programs",
  town: "Top towns",
};

function widgetTitle(w: Widget): string {
  if (w.kind === "top") return `${GROUP_LABEL[w.group]} (top ${w.limit})`;
  if (w.kind === "sankey") return `Sankey (top ${w.limit} of each)`;
  if (w.kind === "table") return `Spending table (top ${w.limit})`;
  return KIND_LABEL[w.kind];
}


export function Dashboard({ rows, widgets, onWidgetsChange, isLoading }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState<"png" | "pdf" | null>(null);

  const update = (id: string, patch: Partial<Widget>) =>
    onWidgetsChange(widgets.map((w) => (w.id === id ? ({ ...w, ...patch } as Widget) : w)));
  const remove = (id: string) => onWidgetsChange(widgets.filter((w) => w.id !== id));
  const move = (id: string, dir: -1 | 1) => {
    const i = widgets.findIndex((w) => w.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= widgets.length) return;
    const next = [...widgets];
    [next[i], next[j]] = [next[j], next[i]];
    onWidgetsChange(next);
  };
  const add = (kind: WidgetKind) => onWidgetsChange([...widgets, makeWidget(kind)]);

  const doExport = async (kind: "png" | "pdf") => {
    if (!containerRef.current) return;
    setExporting(kind);
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(containerRef.current, {
        pixelRatio: 2,
        backgroundColor: getComputedStyle(document.body).backgroundColor || "#ffffff",
        cacheBust: true,
      });
      if (kind === "png") {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = `dashboard-${Date.now()}.png`;
        a.click();
      } else {
        const { jsPDF } = await import("jspdf");
        const img = new Image();
        img.src = dataUrl;
        await new Promise<void>((res) => { img.onload = () => res(); });
        const pdf = new jsPDF({ orientation: img.width > img.height ? "landscape" : "portrait", unit: "pt", format: "a4" });
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();
        const ratio = Math.min(pageW / img.width, pageH / img.height);
        const w = img.width * ratio;
        const h = img.height * ratio;
        pdf.addImage(dataUrl, "PNG", (pageW - w) / 2, (pageH - h) / 2, w, h);
        pdf.save(`dashboard-${Date.now()}.pdf`);
      }
    } finally {
      setExporting(null);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2 border-y border-border py-3">
        <span className="mr-2 text-xs uppercase tracking-widest text-muted-foreground">
          Add widget
        </span>
        {(Object.keys(KIND_LABEL) as WidgetKind[]).map((k) => (
          <button
            key={k}
            onClick={() => add(k)}
            className="border border-border bg-secondary px-3 py-1 text-xs text-foreground hover:border-foreground"
          >
            + {KIND_LABEL[k]}
          </button>
        ))}
        <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          {isLoading ? "Loading…" : `${rows.length.toLocaleString()} payments in scope`}
          <button
            onClick={() => downloadCsv(`dashboard-${Date.now()}`, rows as unknown as Record<string, unknown>[])}
            disabled={!rows.length}
            className="border border-border bg-secondary px-3 py-1 text-xs text-foreground hover:border-foreground disabled:opacity-40"
          >
            CSV
          </button>
          <button
            onClick={() => downloadJson(`dashboard-${Date.now()}`, rows)}
            disabled={!rows.length}
            className="border border-border bg-secondary px-3 py-1 text-xs text-foreground hover:border-foreground disabled:opacity-40"
          >
            JSON
          </button>
          <button
            onClick={() => doExport("png")}
            disabled={!!exporting || !widgets.length}
            className="border border-border bg-secondary px-3 py-1 text-xs text-foreground hover:border-foreground disabled:opacity-40"
          >
            {exporting === "png" ? "Exporting…" : "Export PNG"}
          </button>
          <button
            onClick={() => doExport("pdf")}
            disabled={!!exporting || !widgets.length}
            className="border border-border bg-secondary px-3 py-1 text-xs text-foreground hover:border-foreground disabled:opacity-40"
          >
            {exporting === "pdf" ? "Exporting…" : "Export PDF"}
          </button>
        </span>
      </div>

      {widgets.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          No widgets yet. Add one above to start your dashboard.
        </p>
      ) : (
        <div ref={containerRef} className="grid grid-cols-1 gap-6 bg-background md:grid-cols-12">
          {widgets.map((w, i) => {
            const scoped = applyWidgetFilter(rows, w.filter);
            return (
              <WidgetCard
                key={w.id}
                widget={w}
                rows={scoped}
                totalInScope={rows.length}
                index={i}
                isFirst={i === 0}
                isLast={i === widgets.length - 1}
                onChange={(patch) => update(w.id, patch)}
                onMove={(dir) => move(w.id, dir)}
                onRemove={() => remove(w.id)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function WidgetCard({
  widget,
  rows,
  totalInScope,
  index: _i,
  isFirst,
  isLast,
  onChange,
  onMove,
  onRemove,
}: {
  widget: Widget;
  rows: PayRow[];
  totalInScope: number;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  onChange: (patch: Partial<Widget>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const [filterOpen, setFilterOpen] = useState(false);
  const hasFilter = !!widget.filter && Object.keys(widget.filter).length > 0;

  return (
    <section className={`border border-border bg-background p-4 ${widgetSpan(widget)}`}>
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-serif text-lg text-foreground">{widgetTitle(widget)}</h3>
        <div className="flex flex-wrap items-center gap-1 text-xs">
          {widget.kind === "top" && (
            <>
              <select
                value={widget.group}
                onChange={(e) => onChange({ group: e.target.value as never } as Partial<Widget>)}
                className="border border-border bg-background px-2 py-1 text-xs"
              >
                <option value="vendor">Vendor</option>
                <option value="agency">Agency</option>
                <option value="program">Program</option>
                <option value="town">Town</option>
              </select>
              <LimitInput value={widget.limit} min={3} max={50} onChange={(v) => onChange({ limit: v } as Partial<Widget>)} />
            </>
          )}
          {widget.kind === "sankey" && (
            <LimitInput value={widget.limit} min={3} max={20} onChange={(v) => onChange({ limit: v } as Partial<Widget>)} />
          )}
          {widget.kind === "table" && (
            <LimitInput value={widget.limit} min={5} max={200} onChange={(v) => onChange({ limit: v } as Partial<Widget>)} />
          )}
          <button
            onClick={() => setFilterOpen((v) => !v)}
            className={`border px-2 py-1 ${hasFilter ? "border-accent text-accent" : "border-border text-muted-foreground hover:text-foreground"}`}
            title="Per-widget filters"
          >
            ⌕ {hasFilter ? "Filtered" : "Filter"}
          </button>
          <button onClick={() => onMove(-1)} disabled={isFirst} className="px-2 py-1 text-muted-foreground hover:text-foreground disabled:opacity-30" title="Move up">↑</button>
          <button onClick={() => onMove(1)} disabled={isLast} className="px-2 py-1 text-muted-foreground hover:text-foreground disabled:opacity-30" title="Move down">↓</button>
          <button onClick={onRemove} className="px-2 py-1 text-muted-foreground hover:text-accent" title="Remove">×</button>
        </div>
      </header>

      {filterOpen && (
        <WidgetFilterPanel
          filter={widget.filter}
          onChange={(f) => onChange({ filter: f } as Partial<Widget>)}
        />
      )}

      {hasFilter && !filterOpen && (
        <p className="mb-3 text-xs text-muted-foreground">
          Widget filter active — {rows.length.toLocaleString()} of {totalInScope.toLocaleString()} rows.
        </p>
      )}

      <WidgetBody widget={widget} rows={rows} />
    </section>
  );
}

function widgetSpan(w: Widget): string {
  if (w.kind === "stat" || w.kind === "timeline" || w.kind === "heatmap" || w.kind === "sankey" || w.kind === "townmap" || w.kind === "table") {
    return "md:col-span-12";
  }
  return "md:col-span-6";
}

function LimitInput({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <input
      type="number"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
      className="w-16 border border-border bg-background px-2 py-1 text-xs"
    />
  );
}

function WidgetFilterPanel({
  filter,
  onChange,
}: {
  filter: WidgetFilter | undefined;
  onChange: (f: WidgetFilter | undefined) => void;
}) {
  const f = filter ?? {};
  const set = (patch: Partial<WidgetFilter>) => {
    const next: WidgetFilter = { ...f, ...patch };
    (Object.keys(next) as (keyof WidgetFilter)[]).forEach((k) => {
      const v = next[k];
      if (v === "" || v == null) delete next[k];
    });
    onChange(Object.keys(next).length ? next : undefined);
  };
  const clear = () => onChange(undefined);

  return (
    <div className="mb-3 grid grid-cols-2 gap-2 border border-dashed border-border bg-secondary/30 p-3 md:grid-cols-6">
      <Mini label="Search" value={f.q ?? ""} onChange={(v) => set({ q: v })} />
      <Mini label="Year" value={f.year ?? ""} onChange={(v) => set({ year: v })} />
      <label className="text-xs">
        <span className="uppercase tracking-widest text-muted-foreground">Category</span>
        <select
          value={f.categoryKey ?? ""}
          onChange={(e) => set({ categoryKey: e.target.value })}
          className="mt-1 w-full border border-border bg-background px-2 py-1 text-xs"
        >
          <option value="">All</option>
          {CATEGORY_LIST.map((c) => (
            <option key={c.key} value={c.key}>{c.label}</option>
          ))}
        </select>
      </label>
      <Mini label="Agency" value={f.agency ?? ""} onChange={(v) => set({ agency: v })} />
      <Mini label="Vendor" value={f.vendor ?? ""} onChange={(v) => set({ vendor: v })} />
      <Mini
        label="Min $"
        value={f.minAmount?.toString() ?? ""}
        onChange={(v) => set({ minAmount: v ? Number(v) : undefined })}
        numeric
      />
      <div className="col-span-2 md:col-span-6 flex justify-end">
        <button onClick={clear} className="text-xs uppercase tracking-widest text-muted-foreground hover:text-accent">
          Clear widget filter
        </button>
      </div>
    </div>
  );
}

function Mini({ label, value, onChange, numeric }: { label: string; value: string; onChange: (v: string) => void; numeric?: boolean }) {
  return (
    <label className="text-xs">
      <span className="uppercase tracking-widest text-muted-foreground">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode={numeric ? "numeric" : undefined}
        className="mt-1 w-full border border-border bg-background px-2 py-1 text-xs"
      />
    </label>
  );
}

function WidgetBody({ widget, rows }: { widget: Widget; rows: PayRow[] }) {
  switch (widget.kind) {
    case "stat": return <StatCardsWidget rows={rows} />;
    case "timeline": return <TimelineWidget rows={rows} />;
    case "cat": return <CategoryWidget rows={rows} />;
    case "top": return <TopNWidget rows={rows} group={widget.group} limit={widget.limit} />;
    case "heatmap": return <HeatmapWidget rows={rows} />;
    case "sankey": return <SankeyWidget rows={rows} limit={widget.limit} />;
    case "townmap": return <TownMapWidget rows={rows} />;
    case "table": return <TableWidget rows={rows} limit={widget.limit} />;
  }
}

export { stringifyWidgets };
