import type { Metadata } from "next";
import { Suspense } from "react";
import { ExploreClient } from "@/components/ExploreClient";

export const metadata: Metadata = {
  title: "Statewide explorer — every Massachusetts state payment",
  description:
    "Search and filter every payment the Commonwealth has made, across all 351 cities and towns.",
  openGraph: {
    title: "Statewide spending explorer",
    description: "Browse Massachusetts state grants, contracts and payments without picking a town first.",
  },
};

export default function ExplorePage() {
  return (
    <Suspense fallback={null}>
      <ExploreClient />
    </Suspense>
  );
}
