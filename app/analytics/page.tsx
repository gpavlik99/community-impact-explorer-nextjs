import type { Metadata } from "next";
import { AnalyticsClient } from "@/components/AnalyticsClient";

export const metadata: Metadata = {
  title: "Site analytics — Community Impact Explorer",
  robots: { index: false, follow: false },
};

export default function AnalyticsPage() {
  return <AnalyticsClient />;
}
