"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { townPath } from "@/lib/paths";

async function fetchSimilar(slug: string) {
  const res = await fetch(`/api/similar-towns?slug=${encodeURIComponent(slug)}`);
  if (!res.ok) throw new Error("Failed to load similar towns");
  return res.json() as Promise<{
    similar: { slug: string; name: string; county: string | null; population: number | null }[];
  }>;
}

export function DiscoverySection({ slug, townName }: { slug: string; townName: string }) {
  const { data } = useQuery({
    queryKey: ["similar-towns", slug],
    queryFn: () => fetchSimilar(slug),
    staleTime: 1000 * 60 * 60,
  });
  const items = data?.similar ?? [];
  if (items.length === 0) return null;
  return (
    <section className="border-t border-border bg-card/50" aria-labelledby="discover-heading">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <p className="text-xs uppercase tracking-[0.2em] text-accent">Keep exploring</p>
        <h2 id="discover-heading" className="mt-2 font-serif text-3xl text-foreground">
          Similar communities
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Communities people viewing {townName} often look at next — picked by region and population.
        </p>
        <ul className="mt-6 grid gap-3 md:grid-cols-3 list-none p-0">
          {items.map((t) => (
            <li key={t.slug}>
              <Link
                href={townPath(t.slug)}
                className="block border border-border bg-background p-4 hover:border-foreground"
              >
                <p className="font-serif text-xl text-foreground">{t.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t.county ? `${t.county} County` : "Massachusetts"} · pop {t.population ? t.population.toLocaleString() : "—"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
