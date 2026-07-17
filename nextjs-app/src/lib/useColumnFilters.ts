import { useMemo, useState } from "react";

export type ColumnFilters<K extends string> = Partial<Record<K, string>>;

/**
 * Per-column filter hook.
 *  - `text` columns: case-insensitive substring match against the accessor value
 *  - `number` columns: filter value is parsed as the minimum (>=) numeric threshold
 */
export function useColumnFilters<T, K extends string>(
  rows: T[],
  accessors: Record<K, (row: T) => string | number | null | undefined>,
  types: Partial<Record<K, "text" | "number">> = {},
) {
  const [filters, setFilters] = useState<ColumnFilters<K>>({});

  const set = (key: K, value: string) =>
    setFilters((f) => {
      const next = { ...f };
      if (!value) delete next[key];
      else next[key] = value;
      return next;
    });

  const clear = () => setFilters({});

  const filtered = useMemo(() => {
    const entries = (Object.keys(filters) as K[])
      .map((k) => [k, filters[k]] as const)
      .filter(([, v]) => v != null && v !== "");
    if (entries.length === 0) return rows;
    return rows.filter((row) =>
      entries.every(([key, raw]) => {
        const value = accessors[key](row);
        if (value == null) return false;
        const type = types[key] ?? "text";
        if (type === "number") {
          const min = Number(String(raw).replace(/[^0-9.\-]/g, ""));
          if (!isFinite(min)) return true;
          return Number(value) >= min;
        }
        return String(value).toLowerCase().includes(String(raw).toLowerCase());
      }),
    );
  }, [rows, filters, accessors, types]);

  const hasFilters = Object.values(filters).some((v) => v != null && v !== "");

  return { filtered, filters, set, clear, hasFilters };
}
