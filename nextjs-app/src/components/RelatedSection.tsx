"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { orgPath, orgId } from "@/lib/paths";

type RelatedKind = "vendor" | "agency";

function money(n: number) {
  if (!isFinite(n)) return "—";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

async function fetchRelated(kind: RelatedKind, name: string) {
  const res = await fetch(`/api/related?kind=${kind}&name=${encodeURIComponent(name)}`);
  if (!res.ok) throw new Error("Failed to load related");
  return res.json() as Promise<{ viaLabel: string; items: { name: string; amount: number }[] }>;
}

export function RelatedSection({ kind, name }: { kind: RelatedKind; name: string }) {
  const { data } = useQuery({
    queryKey: ["related", kind, name],
    queryFn: () => fetchRelated(kind, name),
    staleTime: 1000 * 60 * 30,
  });
  if (!data || !data.items.length) return null;

  const otherKind = kind;

  return (
    <section className="mx-auto max-w-6xl px-6 py-10">
      <h2 className="font-serif text-3xl text-foreground">Related</h2>
      <p className="mt-1 text-sm text-muted-foreground">{data.viaLabel}</p>
      <ul className="mt-4 divide-y divide-border border-y border-border">
        {data.items.map((it, i) => (
          <li key={i} className="flex items-baseline justify-between gap-4 py-3 text-sm">
            <Link href={orgPath(otherKind, orgId(it.name), it.name)} className="text-foreground hover:text-accent">
              {it.name}
            </Link>
            <span className="font-mono text-muted-foreground">{money(it.amount)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
