"use client";

import { useEffect, useState } from "react";
import TimelineChart from "@/components/TimelineChart";

export function TownTimelineChart({ data }: { data: { year: string; amount: number }[] }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return <div className="h-full w-full animate-pulse rounded bg-secondary" />;
  }
  return <TimelineChart data={data} />;
}
