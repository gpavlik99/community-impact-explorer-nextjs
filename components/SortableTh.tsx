"use client";

import type { SortState } from "@/lib/useTableSort";
import { sortIndicator } from "@/lib/useTableSort";

export function SortableTh<K extends string>({
  sort,
  sortKey,
  onClick,
  children,
  className = "",
  align = "left",
}: {
  sort: SortState<K>;
  sortKey: K;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
  align?: "left" | "right";
}) {
  const active = sort?.key === sortKey;
  return (
    <th className={className}>
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center gap-1 uppercase tracking-widest hover:text-foreground ${
          active ? "text-foreground" : ""
        } ${align === "right" ? "flex-row-reverse" : ""}`}
      >
        <span>{children}</span>
        <span aria-hidden className={active ? "opacity-100" : "opacity-40"}>
          {sortIndicator(sort, sortKey)}
        </span>
      </button>
    </th>
  );
}
