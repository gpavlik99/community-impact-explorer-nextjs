import type { Metadata } from "next";
import { Suspense } from "react";
import { TownExploreClient } from "@/components/TownExploreClient";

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
    title: `Explore spending in ${titleCase(slug)} — Community Impact Explorer`,
    description: `Search and filter every Massachusetts state payment connected to ${titleCase(slug)}.`,
  };
}

export default async function TownExplorePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  return (
    <Suspense fallback={null}>
      <TownExploreClient slug={slug} />
    </Suspense>
  );
}
