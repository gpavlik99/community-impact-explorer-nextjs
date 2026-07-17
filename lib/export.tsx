"use client";

// Client-side CSV / JSON export helpers. Row arrays come straight from
// our server functions so the keys we care about are stable strings/numbers.

export type Exportable = Record<string, unknown>;

function csvEscape(v: unknown): string {
  if (v == null) return "";
  const s = String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function rowsToCsv(rows: Exportable[], columns?: string[]): string {
  if (!rows.length) return "";
  const cols = columns ?? Array.from(
    rows.reduce<Set<string>>((acc, r) => {
      Object.keys(r).forEach((k) => acc.add(k));
      return acc;
    }, new Set()),
  );
  const head = cols.map(csvEscape).join(",");
  const body = rows.map((r) => cols.map((c) => csvEscape(r[c])).join(",")).join("\n");
  return `${head}\n${body}`;
}

function download(filename: string, mime: string, body: string | Blob) {
  if (typeof window === "undefined") return;
  const blob = body instanceof Blob ? body : new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(filename: string, rows: Exportable[], columns?: string[]) {
  download(filename.endsWith(".csv") ? filename : `${filename}.csv`, "text/csv;charset=utf-8", rowsToCsv(rows, columns));
}

export function downloadJson(filename: string, data: unknown) {
  download(
    filename.endsWith(".json") ? filename : `${filename}.json`,
    "application/json;charset=utf-8",
    JSON.stringify(data, null, 2),
  );
}

export function ExportButtons({
  baseName,
  rows,
  columns,
  disabled,
}: {
  baseName: string;
  rows: Exportable[];
  columns?: string[];
  disabled?: boolean;
}) {
  const cls =
    "border border-border bg-secondary px-3 py-1 text-xs uppercase tracking-widest text-foreground hover:border-foreground disabled:opacity-40";
  return (
    <span className="inline-flex gap-2">
      <button
        type="button"
        disabled={disabled || !rows.length}
        onClick={() => downloadCsv(`${baseName}-${Date.now()}`, rows, columns)}
        className={cls}
      >
        CSV
      </button>
      <button
        type="button"
        disabled={disabled || !rows.length}
        onClick={() => downloadJson(`${baseName}-${Date.now()}`, rows)}
        className={cls}
      >
        JSON
      </button>
    </span>
  );
}
