import type { Metadata } from "next";
import { Suspense } from "react";
import { StatewideDashboardClient } from "@/components/StatewideDashboardClient";

export const metadata: Metadata = {
  title: "Build a dashboard — Massachusetts spending",
  description:
    "Compose your own dashboard of charts and tables from Massachusetts state spending data. Share via URL.",
  openGraph: {
    title: "Build a dashboard",
    description: "Create and share custom dashboards over Massachusetts state spending data.",
  },
};

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <StatewideDashboardClient />
    </Suspense>
  );
}
