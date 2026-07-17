import type { Metadata } from "next";
import { Suspense } from "react";
import { CompareClient } from "@/components/CompareClient";

export const metadata: Metadata = {
  title: "Compare — Massachusetts state spending",
  description: "Compare 2–4 towns, agencies, or vendors side by side using state payment data.",
  openGraph: {
    title: "Compare communities, agencies, and vendors",
    description: "Side-by-side comparison of Massachusetts state spending entities.",
  },
};

export default function ComparePage() {
  return (
    <Suspense fallback={null}>
      <CompareClient />
    </Suspense>
  );
}
