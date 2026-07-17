"use client";

import { useEffect } from "react";

export function ReportBodyClass() {
  useEffect(() => {
    document.body.classList.add("report-body");
    return () => document.body.classList.remove("report-body");
  }, []);
  return null;
}

export function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 border border-foreground bg-foreground px-4 py-2 text-xs uppercase tracking-widest text-background hover:bg-background hover:text-foreground"
    >
      Print / save as PDF
    </button>
  );
}
