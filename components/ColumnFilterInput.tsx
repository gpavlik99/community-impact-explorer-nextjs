"use client";

export function ColumnFilterInput({
  value,
  onChange,
  placeholder = "Filter…",
  align = "left",
  type = "text",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  align?: "left" | "right";
  type?: "text" | "number";
}) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      inputMode={type === "number" ? "numeric" : undefined}
      className={`w-full min-w-0 border border-border bg-background px-2 py-1 text-xs font-normal normal-case tracking-normal text-foreground placeholder:text-muted-foreground/60 focus:border-foreground outline-none ${
        align === "right" ? "text-right" : ""
      }`}
    />
  );
}
