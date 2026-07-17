import Link from "next/link";
import { orgId, orgPath, programPath, townPath } from "@/lib/paths";

// Generalized "relationship graph": a central entity with two sides.
// Each side is configurable so we can use it on town, program, and org pages.
// Pure SVG, no force-direction or extra deps — positions are placed on two
// arcs so it reads as a network without runtime cost.

export type NodeKind = "vendor" | "agency" | "town" | "program";
export type GraphNode = { name: string; amount: number };
export type GraphSide = {
  /** Short uppercase caption shown above this side. */
  label: string;
  /** Determines link target for each node. */
  kind: NodeKind;
  items: GraphNode[];
};

type Props = {
  centerLabel: string;
  /** Small badge under the center label. */
  centerKind: string;
  left: GraphSide;
  right: GraphSide;
};

function money(n: number) {
  if (!isFinite(n)) return "—";
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${Math.round(n)}`;
}

function townSlug(name: string) {
  return name.toLowerCase().trim().replace(/\s+/g, "-");
}

function NodeLink({
  kind,
  name,
  children,
}: {
  kind: NodeKind;
  name: string;
  children: React.ReactNode;
}) {
  if (kind === "town") {
    const slug = townSlug(name);
    if (!slug || slug === "unknown") return <>{children}</>;
    return <Link href={townPath(slug)}>{children}</Link>;
  }
  if (kind === "program") {
    return <Link href={programPath(orgId(name), name)}>{children}</Link>;
  }
  return <Link href={orgPath(kind, orgId(name), name)}>{children}</Link>;
}

export function RelationshipGraph({ centerLabel, centerKind, left, right }: Props) {
  const L = left.items.slice(0, 6);
  const R = right.items.slice(0, 8);
  const W = 960;
  const H = 460;
  const cx = W / 2;
  const cy = H / 2;
  const radius = 200;

  const maxL = Math.max(1, ...L.map((n) => n.amount));
  const maxR = Math.max(1, ...R.map((n) => n.amount));

  const placeArc = (count: number, side: -1 | 1) =>
    Array.from({ length: count }, (_, i) => {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const angle = (-Math.PI / 2 + t * Math.PI) * 0.85;
      const x = cx + side * radius * Math.cos(angle);
      const y = cy + radius * Math.sin(angle);
      return { x, y };
    });

  const lp = placeArc(L.length, -1);
  const rp = placeArc(R.length, 1);

  // fill colors per kind, mapped to design tokens
  const fillFor = (kind: NodeKind) =>
    kind === "town" ? "fill-primary" : kind === "program" ? "fill-chart-4" : "fill-accent";

  const a11ySummary =
    `${centerLabel} (${centerKind}) connects to ` +
    `${L.length} ${left.label.toLowerCase()} and ${R.length} ${right.label.toLowerCase()}.`;

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full min-w-[640px] text-foreground"
        role="img"
        aria-labelledby="graph-title graph-desc"
      >
        <title id="graph-title">{`Relationship graph for ${centerLabel}`}</title>
        <desc id="graph-desc">{a11ySummary} Node size represents total dollars. A full list follows below for screen readers and keyboard users.</desc>
        <defs>
          <radialGradient id="centerGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.18" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx={cx} cy={cy} r={140} fill="url(#centerGrad)" />

        <text
          x={40}
          y={28}
          className="fill-muted-foreground"
          style={{ fontSize: 11, letterSpacing: "0.2em", textTransform: "uppercase" }}
        >
          {left.label}
        </text>
        <text
          x={W - 40}
          y={28}
          textAnchor="end"
          className="fill-muted-foreground"
          style={{ fontSize: 11, letterSpacing: "0.2em", textTransform: "uppercase" }}
        >
          {right.label}
        </text>

        {L.map((n, i) => {
          const p = lp[i];
          const w = 0.5 + 4 * (n.amount / maxL);
          return (
            <line
              key={`le-${i}`}
              x1={p.x}
              y1={p.y}
              x2={cx}
              y2={cy}
              stroke="currentColor"
              strokeOpacity={0.25}
              strokeWidth={w}
            />
          );
        })}
        {R.map((n, i) => {
          const p = rp[i];
          const w = 0.5 + 4 * (n.amount / maxR);
          return (
            <line
              key={`re-${i}`}
              x1={cx}
              y1={cy}
              x2={p.x}
              y2={p.y}
              stroke="currentColor"
              strokeOpacity={0.25}
              strokeWidth={w}
            />
          );
        })}

        <circle cx={cx} cy={cy} r={42} className="fill-foreground" />
        <text
          x={cx}
          y={cy - 2}
          textAnchor="middle"
          className="fill-background"
          style={{ fontSize: 12, fontWeight: 600 }}
        >
          {truncate(centerLabel, 18)}
        </text>
        <text
          x={cx}
          y={cy + 14}
          textAnchor="middle"
          className="fill-background"
          style={{ fontSize: 9, letterSpacing: "0.18em", textTransform: "uppercase", opacity: 0.7 }}
        >
          {centerKind}
        </text>

        {L.map((n, i) => {
          const p = lp[i];
          const r = 14 + 14 * (n.amount / maxL);
          return (
            <g key={`ln-${i}`}>
              <NodeLink kind={left.kind} name={n.name}>
                <circle cx={p.x} cy={p.y} r={r} className={fillFor(left.kind)} opacity={0.85}>
                  <title>{`${n.name} — ${money(n.amount)}`}</title>
                </circle>
              </NodeLink>
              <text
                x={p.x - r - 8}
                y={p.y + 3}
                textAnchor="end"
                className="fill-foreground"
                style={{ fontSize: 11 }}
              >
                {truncate(n.name, 26)}
              </text>
              <text
                x={p.x - r - 8}
                y={p.y + 16}
                textAnchor="end"
                className="fill-muted-foreground"
                style={{ fontSize: 10 }}
              >
                {money(n.amount)}
              </text>
            </g>
          );
        })}

        {R.map((n, i) => {
          const p = rp[i];
          const r = 12 + 14 * (n.amount / maxR);
          return (
            <g key={`rn-${i}`}>
              <NodeLink kind={right.kind} name={n.name}>
                <circle cx={p.x} cy={p.y} r={r} className={fillFor(right.kind)} opacity={0.85}>
                  <title>{`${n.name} — ${money(n.amount)}`}</title>
                </circle>
              </NodeLink>
              <text
                x={p.x + r + 8}
                y={p.y + 3}
                className="fill-foreground"
                style={{ fontSize: 11 }}
              >
                {truncate(n.name, 22)}
              </text>
              <text
                x={p.x + r + 8}
                y={p.y + 16}
                className="fill-muted-foreground"
                style={{ fontSize: 10 }}
              >
                {money(n.amount)}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="mt-3 text-xs text-muted-foreground">
        Node size = total dollars · click a node to follow the relationship.
      </p>
      <details className="mt-4 rounded-sm border border-border bg-card p-3 text-sm">
        <summary className="cursor-pointer text-xs uppercase tracking-widest text-muted-foreground">
          List view (keyboard / screen reader friendly)
        </summary>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground">{left.label}</p>
            <ul className="mt-2 space-y-1">
              {L.map((n, i) => (
                <li key={`la-${i}`} className="flex items-baseline justify-between gap-2">
                  <NodeLink kind={left.kind} name={n.name}>
                    <span className="text-foreground underline-offset-2 hover:underline focus:underline">
                      {n.name}
                    </span>
                  </NodeLink>
                  <span className="font-mono text-xs text-muted-foreground">{money(n.amount)}</span>
                </li>
              ))}
              {L.length === 0 && <li className="text-muted-foreground">No data.</li>}
            </ul>
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground">{right.label}</p>
            <ul className="mt-2 space-y-1">
              {R.map((n, i) => (
                <li key={`ra-${i}`} className="flex items-baseline justify-between gap-2">
                  <NodeLink kind={right.kind} name={n.name}>
                    <span className="text-foreground underline-offset-2 hover:underline focus:underline">
                      {n.name}
                    </span>
                  </NodeLink>
                  <span className="font-mono text-xs text-muted-foreground">{money(n.amount)}</span>
                </li>
              ))}
              {R.length === 0 && <li className="text-muted-foreground">No data.</li>}
            </ul>
          </div>
        </div>
      </details>
    </div>
  );
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
