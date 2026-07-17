import type { Metadata } from "next";
import { ExplorerClient } from "@/components/ExplorerClient";

export const metadata: Metadata = {
  title: "Funding Explorer — Community Impact Explorer",
  description: "Search and compare state funding across all 351 Massachusetts municipalities.",
  openGraph: {
    title: "Funding Explorer",
    description: "Search across Massachusetts municipalities to see state funding.",
  },
};

export default function ExplorerPage() {
  return <ExplorerClient />;
}
