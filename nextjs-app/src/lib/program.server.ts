// Program / appropriation profile aggregator. A "program" is a CTHRU
// appropriation_name string (e.g. "CHAPTER 90 LOCAL ROAD PROGRAM"). We
// aggregate statewide spending grouped by that string and roll it up.
import { socrataFetch } from "@/lib/socrata.server";
import { DATASETS } from "@/lib/datasets/registry";
import { classify, CATEGORIES } from "@/lib/categories";

const M = DATASETS.cthru_spending;

function cleanLabel(s: string): string {
  return s.replace(/^\([^)]+\)\s*/, "").trim() || s;
}
function escSoql(s: string): string {
  return s.replace(/'/g, "''");
}

export type ProgramProfile = {
  name: string;
  total: number;
  rowCount: number;
  category: { key: string; label: string; color: string; description: string };
  byYear: { year: string; amount: number }[];
  byTown: { town: string; amount: number }[];
  byAgency: { name: string; amount: number }[];
  byVendor: { name: string; amount: number }[];
  fetchedAt: string;
  fromCache: boolean;
  error?: string;
};

export async function fetchProgramProfile(name: string): Promise<ProgramProfile> {
  const where = `state='MA' AND upper(${M.programField}) like upper('%${escSoql(name)}%')`;
  const res = await socrataFetch<Record<string, string>>({
    domain: M.domain,
    dataset: M.dataset,
    townSlug: `program:${name.toLowerCase()}`,
    params: {
      $where: where,
      $select: [
        `${M.dateField} as year`,
        `${M.townField} as town`,
        `${M.agencyField} as agency`,
        `${M.partnerField} as vendor`,
        `${M.purposeField} as purpose`,
        `sum(${M.amountField}) as amount`,
      ].join(", "),
      $group: "year, town, agency, vendor, purpose",
      $order: "amount DESC",
      $limit: 5000,
    },
  });

  const rows = (res.data ?? []).map((r) => ({
    amount: Number(r.amount ?? 0),
    year: String(r.year ?? ""),
    town: cleanLabel(String(r.town ?? "Unknown")),
    agency: cleanLabel(String(r.agency ?? "Unknown")),
    vendor: cleanLabel(String(r.vendor ?? "Unknown")),
    purpose: cleanLabel(String(r.purpose ?? "")),
  }));

  const total = rows.reduce((a, b) => a + b.amount, 0);

  const sumBy = (key: "year" | "town" | "agency" | "vendor") => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(r[key], (m.get(r[key]) ?? 0) + r.amount);
    return Array.from(m, ([k, v]) => ({ name: k, amount: v }));
  };

  const byYear = sumBy("year")
    .map((x) => ({ year: x.name, amount: x.amount }))
    .sort((a, b) => a.year.localeCompare(b.year));
  const byTown = sumBy("town")
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 20)
    .map((x) => ({ town: x.name, amount: x.amount }));
  const byAgency = sumBy("agency").sort((a, b) => b.amount - a.amount).slice(0, 10);
  const byVendor = sumBy("vendor").sort((a, b) => b.amount - a.amount).slice(0, 10);

  // Pick the modal-ish category by classifying every row and taking the
  // largest bucket by dollars (more representative than just the first row).
  const catTotals = new Map<string, number>();
  for (const r of rows) {
    const k = classify(r.purpose, name).key;
    catTotals.set(k, (catTotals.get(k) ?? 0) + r.amount);
  }
  let catKey = "other";
  let max = -1;
  for (const [k, v] of catTotals) {
    if (v > max) {
      max = v;
      catKey = k;
    }
  }
  const meta = CATEGORIES[catKey] ?? CATEGORIES.other;

  return {
    name,
    total,
    rowCount: rows.length,
    category: { key: meta.key, label: meta.label, color: meta.color, description: meta.description },
    byYear,
    byTown,
    byAgency,
    byVendor,
    fetchedAt: res.fetchedAt,
    fromCache: res.fromCache,
    error: res.error,
  };
}
