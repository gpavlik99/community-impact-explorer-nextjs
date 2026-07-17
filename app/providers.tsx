"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, useState } from "react";

const CommandPalette = lazy(() =>
  import("@/components/CommandPalette").then((m) => ({ default: m.CommandPalette })),
);
const AnalyticsTracker = lazy(() =>
  import("@/components/AnalyticsTracker").then((m) => ({ default: m.AnalyticsTracker })),
);

export function Providers({ children }: { children: React.ReactNode }) {
  // One QueryClient per browser session (not per render) — same intent as
  // the TanStack version's `new QueryClient()` in getRouter().
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Suspense fallback={null}>
        <CommandPalette />
        <AnalyticsTracker />
      </Suspense>
    </QueryClientProvider>
  );
}
