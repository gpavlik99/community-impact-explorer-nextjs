// Anomaly detection: rows whose amount is unusually large relative to
// peers within the same agency (statewide). Uses median + MAD (median
// absolute deviation) so a single huge payment doesn't make everything
// look "normal" by inflating the mean.
import type { PayRow } from "@/components/dashboard/DashboardWidgets";

export type AnomalySet = Set<string>;

export function anomalyKey(r: PayRow): string {
  return `${r.year}|${r.town ?? ""}|${r.agency}|${r.vendor}|${r.program}|${r.amount}`;
}

function median(nums: number[]): number {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function detectAnomalies(rows: PayRow[]): AnomalySet {
  const flagged: AnomalySet = new Set();
  const byAgency = new Map<string, PayRow[]>();
  for (const r of rows) {
    if (!byAgency.has(r.agency)) byAgency.set(r.agency, []);
    byAgency.get(r.agency)!.push(r);
  }
  for (const [, group] of byAgency) {
    if (group.length < 8) continue; // not enough signal
    const amts = group.map((r) => r.amount);
    const med = median(amts);
    if (med <= 0) continue;
    const mad = median(amts.map((a) => Math.abs(a - med))) || 1;
    const threshold = Math.max(med + 6 * mad, med * 5, 250_000);
    for (const r of group) {
      if (r.amount >= threshold) flagged.add(anomalyKey(r));
    }
  }
  return flagged;
}
