"use client";

import { useQuery } from "@tanstack/react-query";

async function fetchDescription(body: {
  name: string;
  category?: string;
  topAgency?: string;
  topVendor?: string;
  townCount?: number;
}) {
  const res = await fetch("/api/program-description", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("Failed to load description");
  return res.json() as Promise<{ description: string }>;
}

export function ProgramDescription({
  name,
  category,
  topAgency,
  topVendor,
  townCount,
}: {
  name: string;
  category?: string;
  topAgency?: string;
  topVendor?: string;
  townCount?: number;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["program-desc", name, category, topAgency, topVendor, townCount],
    queryFn: () => fetchDescription({ name, category, topAgency, topVendor, townCount }),
    staleTime: 1000 * 60 * 60 * 24,
  });

  if (isLoading) return <DescSkeleton />;
  const text = data?.description?.trim();
  if (!text) {
    return (
      <p className="mt-3 max-w-3xl font-serif text-lg leading-relaxed text-muted-foreground">
        A {category ?? "state"} program tracked in the Commonwealth&apos;s payment records. See the data below for who administers it and where it shows up.
      </p>
    );
  }
  return <p className="mt-3 max-w-3xl font-serif text-lg leading-relaxed text-foreground">{text}</p>;
}

function DescSkeleton() {
  return (
    <div className="mt-3 max-w-3xl space-y-2" aria-hidden>
      <div className="h-5 w-3/4 animate-pulse rounded bg-secondary" />
      <div className="h-5 w-2/3 animate-pulse rounded bg-secondary" />
    </div>
  );
}
