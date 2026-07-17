// Widget config encoded in the URL search param `widgets`.
//
// Two encodings are supported (both round-trip through parseWidgets):
//   1. JSON, URL-safe base64 (preferred — needed for v2 widgets & per-widget filter overrides)
//   2. Legacy comma tokens: "stat", "timeline", "cat", "top:<group>:<n>"
export type WidgetKind =
  | "stat"
  | "timeline"
  | "cat"
  | "top"
  | "heatmap"
  | "sankey"
  | "townmap"
  | "table";

export type TopGroup = "vendor" | "agency" | "program" | "town";

export type WidgetFilter = {
  q?: string;
  year?: string;
  agency?: string;
  vendor?: string;
  categoryKey?: string;
  minAmount?: number;
};

type Base = { id: string; filter?: WidgetFilter };

export type Widget =
  | (Base & { kind: "stat" })
  | (Base & { kind: "timeline" })
  | (Base & { kind: "cat" })
  | (Base & { kind: "top"; group: TopGroup; limit: number })
  | (Base & { kind: "heatmap" })
  | (Base & { kind: "sankey"; limit: number })
  | (Base & { kind: "townmap" })
  | (Base & { kind: "table"; limit: number });

const newId = () => Math.random().toString(36).slice(2, 8);

// --- URL-safe base64 ---------------------------------------------------------
function b64encode(s: string): string {
  const b = typeof btoa !== "undefined" ? btoa(s) : Buffer.from(s, "utf8").toString("base64");
  return b.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64decode(s: string): string {
  const padded = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  return typeof atob !== "undefined" ? atob(padded) : Buffer.from(padded, "base64").toString("utf8");
}

// --- Parse -------------------------------------------------------------------
export function parseWidgets(raw: string | undefined): Widget[] {
  if (!raw) return defaultWidgets();

  // Try JSON+base64 first
  try {
    const json = b64decode(raw);
    const arr = JSON.parse(json);
    if (Array.isArray(arr)) {
      const out = arr.map(sanitizeWidget).filter(Boolean) as Widget[];
      if (out.length) return out;
    }
  } catch {
    // fall through to legacy parser
  }

  // Legacy tokens
  const out: Widget[] = [];
  for (const tok of raw.split(",").map((s) => s.trim()).filter(Boolean)) {
    const [kind, a, b] = tok.split(":");
    if (kind === "stat") out.push({ id: newId(), kind: "stat" });
    else if (kind === "timeline") out.push({ id: newId(), kind: "timeline" });
    else if (kind === "cat") out.push({ id: newId(), kind: "cat" });
    else if (kind === "top") {
      const g: TopGroup = (["vendor", "agency", "program", "town"] as const).includes(a as never)
        ? (a as TopGroup)
        : "vendor";
      out.push({ id: newId(), kind: "top", group: g, limit: clampN(b, 10, 3, 50) });
    }
  }
  return out.length ? out : defaultWidgets();
}

function clampN(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeFilter(f: unknown): WidgetFilter | undefined {
  if (!f || typeof f !== "object") return undefined;
  const src = f as Record<string, unknown>;
  const out: WidgetFilter = {};
  const strKeys: (keyof WidgetFilter)[] = ["q", "year", "agency", "vendor", "categoryKey"];
  for (const k of strKeys) {
    const v = src[k];
    if (typeof v === "string" && v.trim()) out[k] = v.slice(0, 120) as never;
  }
  if (typeof src.minAmount === "number" && Number.isFinite(src.minAmount) && src.minAmount > 0) {
    out.minAmount = src.minAmount;
  }
  return Object.keys(out).length ? out : undefined;
}

function sanitizeWidget(w: unknown): Widget | null {
  if (!w || typeof w !== "object") return null;
  const src = w as Record<string, unknown>;
  const id = typeof src.id === "string" ? src.id : newId();
  const filter = sanitizeFilter(src.filter);
  const kind = src.kind;
  const base = filter ? { id, filter } : { id };

  switch (kind) {
    case "stat":
    case "timeline":
    case "cat":
    case "heatmap":
    case "townmap":
      return { ...base, kind } as Widget;
    case "top": {
      const group: TopGroup = (["vendor", "agency", "program", "town"] as const).includes(src.group as never)
        ? (src.group as TopGroup)
        : "vendor";
      return { ...base, kind: "top", group, limit: clampN(src.limit, 10, 3, 50) };
    }
    case "sankey":
      return { ...base, kind: "sankey", limit: clampN(src.limit, 8, 3, 20) };
    case "table":
      return { ...base, kind: "table", limit: clampN(src.limit, 25, 5, 200) };
    default:
      return null;
  }
}

// --- Stringify ---------------------------------------------------------------
export function stringifyWidgets(widgets: Widget[]): string {
  if (!widgets.length) return "";
  return b64encode(JSON.stringify(widgets));
}

export function defaultWidgets(): Widget[] {
  return [
    { id: newId(), kind: "stat" },
    { id: newId(), kind: "timeline" },
    { id: newId(), kind: "cat" },
    { id: newId(), kind: "top", group: "vendor", limit: 10 },
  ];
}

export function makeWidget(kind: WidgetKind): Widget {
  switch (kind) {
    case "top": return { id: newId(), kind: "top", group: "vendor", limit: 10 };
    case "sankey": return { id: newId(), kind: "sankey", limit: 8 };
    case "table": return { id: newId(), kind: "table", limit: 25 };
    default: return { id: newId(), kind } as Widget;
  }
}

// --- Per-widget filter application ------------------------------------------
type RowLike = {
  year: string;
  town?: string;
  vendor: string;
  agency: string;
  program: string;
  amount: number;
  categoryKey: string;
};

export function applyWidgetFilter<T extends RowLike>(rows: T[], filter?: WidgetFilter): T[] {
  if (!filter) return rows;
  const q = filter.q?.toLowerCase();
  return rows.filter((r) => {
    if (filter.year && r.year !== filter.year) return false;
    if (filter.categoryKey && r.categoryKey !== filter.categoryKey) return false;
    if (filter.agency && !r.agency.toLowerCase().includes(filter.agency.toLowerCase())) return false;
    if (filter.vendor && !r.vendor.toLowerCase().includes(filter.vendor.toLowerCase())) return false;
    if (filter.minAmount && r.amount < filter.minAmount) return false;
    if (q) {
      const hay = `${r.vendor} ${r.program} ${r.agency} ${r.town ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
