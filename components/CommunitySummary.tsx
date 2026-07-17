"use client";

import { useQuery } from "@tanstack/react-query";

async function fetchSummary(slug: string) {
  const res = await fetch("/api/community-summary", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slug }),
  });
  if (!res.ok) throw new Error("Failed to load summary");
  return res.json() as Promise<{ overview: string; insight: string; sources: string }>;
}

function useSummary(slug: string) {
  return useQuery({
    queryKey: ["town-summary", slug],
    queryFn: () => fetchSummary(slug),
    staleTime: 1000 * 60 * 60,
  });
}

export function CommunityOverview({ slug }: { slug: string }) {
  const { data, isLoading } = useSummary(slug);
  if (isLoading || !data) return <OverviewSkeleton />;
  const overview = data.overview || "We don't have an overview for this community yet.";
  return (
    <div className="mt-3 max-w-3xl">
      <p className="font-serif text-2xl leading-relaxed text-foreground">{overview}</p>
      {data.sources && <p className="mt-4 text-xs text-muted-foreground">{data.sources}</p>}
    </div>
  );
}

export function CommunityInsight({ slug }: { slug: string }) {
  const { data, isLoading } = useSummary(slug);
  if (isLoading) return <p className="mt-3 text-sm text-muted-foreground">Generating insight…</p>;
  const insight = data?.insight?.trim();
  if (!insight) {
    return <p className="mt-3 text-sm text-muted-foreground">No additional context available yet.</p>;
  }
  return <p className="mt-3 font-serif text-lg leading-relaxed text-foreground">{insight}</p>;
}

export function OverviewSkeleton() {
  return (
    <div className="mt-3 max-w-3xl space-y-3" aria-hidden>
      <div className="h-5 w-3/4 animate-pulse rounded bg-secondary" />
      <div className="h-5 w-5/6 animate-pulse rounded bg-secondary" />
      <div className="h-5 w-2/3 animate-pulse rounded bg-secondary" />
    </div>
  );
}
