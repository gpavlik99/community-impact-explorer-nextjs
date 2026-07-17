import type { Metadata } from "next";
import { Suspense } from "react";
import { TownDashboardClient } from "@/components/TownDashboardClient";

type Params = { slug: string };

function titleCase(slug: string) {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `Dashboard — ${titleCase(slug)} spending`,
    description: `Build a shareable dashboard of charts for ${titleCase(slug)} state spending.`,
  };
}

export default async function TownDashboardPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  return (
    <Suspense fallback={null}>
      <TownDashboardClient slug={slug} />
    </Suspense>
  );
}
