// Adapter for the CTHRU statewide spending dataset.
// Returns normalized rows + aggregated totals for a given town.
import { socrataFetch, socrataMetadata } from "@/lib/socrata.server";
import { DATASETS } from "@/lib/datasets/registry";
import { classify, CATEGORIES, type FriendlyCategory } from "@/lib/categories";

export type SpendingRow = {
  amount: number;
  year: string;
  agency: string;
  vendor: string;
  purpose: string;
  program: string;
  categoryKey: string;
};

export type NotableProject = {
  amount: number;
  year: string;
  agency: string;
  vendor: string;
  purpose: string;
  program: string;
  categoryKey: string;
  categoryLabel: string;
};

export type TownSpendingResult = {
  total: number;
  rows: SpendingRow[];
  byYear: { year: string; amount: number }[];
  byAgency: { agency: string; amount: number }[];
  byVendor: { vendor: string; amount: number }[];
  byPurpose: { purpose: string; amount: number }[];
  byProgram: { program: string; amount: number }[];
  /** Friendly resident-facing buckets. */
  byCategory: {
    key: string;
    label: string;
    description: string;
    color: string;
    amount: number;
    programCount: number;
    topVendors: { vendor: string; amount: number }[];
  }[];
  /** Largest individual aggregated payments — surfaced as "notable projects". */
  notableProjects: NotableProject[];
  fetchedAt: string;
  /** Upstream dataset "rowsUpdatedAt" timestamp (ISO), if available. */
  sourceUpdatedAt: string | null;
  fromCache: boolean;
  error?: string;
};

const M = DATASETS.cthru_spending;

/** Strip leading "(CODE) " prefixes used throughout CTHRU labels. */
function cleanLabel(s: string): string {
  return s.replace(/^\([^)]+\)\s*/, "").trim() || s;
}

export async function fetchTownSpending(townName: string): Promise<TownSpendingResult> {
  const where = `state='MA' AND upper(${M.townField}) = upper('${townName.replace(/'/g, "''")}')`;
  const [res, meta] = await Promise.all([
    socrataFetch<Record<string, string>>({
    domain: M.domain,
    dataset: M.dataset,
    townSlug: townName,
    params: {
      $where: where,
      $select: [
        `${M.dateField} as year`,
        `${M.agencyField} as agency`,
        `${M.partnerField} as vendor`,
        `${M.purposeField} as purpose`,
        `${M.programField} as program`,
        `sum(${M.amountField}) as amount`,
      ].join(", "),
      $group: `year, agency, vendor, purpose, program`,
      $order: "amount DESC",
      $limit: 5000,
    },
    }),
    socrataMetadata(M.domain, M.dataset),
  ]);

  const rows: SpendingRow[] = (res.data ?? []).map((r) => {
    const purposeRaw = String(r.purpose ?? "");
    const programRaw = String(r.program ?? "");
    const cat = classify(purposeRaw, programRaw);
    return {
      amount: Number(r.amount ?? 0),
      year: String(r.year ?? ""),
      agency: cleanLabel(String(r.agency ?? "Unknown agency")),
      vendor: cleanLabel(String(r.vendor ?? "Unknown vendor")),
      purpose: cleanLabel(purposeRaw || "Unspecified"),
      program: cleanLabel(programRaw || "Unspecified"),
      categoryKey: cat.key,
    };
  });

  const total = rows.reduce((a, b) => a + b.amount, 0);
  const sumBy = <K extends keyof SpendingRow>(key: K) => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const k = String(r[key]);
      m.set(k, (m.get(k) ?? 0) + r.amount);
    }
    return Array.from(m, ([k, v]) => ({ key: k, amount: v }));
  };

  const byYear = sumBy("year")
    .map((x) => ({ year: x.key, amount: x.amount }))
    .sort((a, b) => a.year.localeCompare(b.year));
  const byAgency = sumBy("agency")
    .map((x) => ({ agency: x.key, amount: x.amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);
  const byVendor = sumBy("vendor")
    .map((x) => ({ vendor: x.key, amount: x.amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);
  const byPurpose = sumBy("purpose")
    .map((x) => ({ purpose: x.key, amount: x.amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);
  const byProgram = sumBy("program")
    .map((x) => ({ program: x.key, amount: x.amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);

  const catTotals = new Map<string, number>();
  const catPrograms = new Map<string, Set<string>>();
  const catVendors = new Map<string, Map<string, number>>();
  for (const r of rows) {
    catTotals.set(r.categoryKey, (catTotals.get(r.categoryKey) ?? 0) + r.amount);
    if (!catPrograms.has(r.categoryKey)) catPrograms.set(r.categoryKey, new Set());
    catPrograms.get(r.categoryKey)!.add(r.program);
    if (!catVendors.has(r.categoryKey)) catVendors.set(r.categoryKey, new Map());
    const vm = catVendors.get(r.categoryKey)!;
    vm.set(r.vendor, (vm.get(r.vendor) ?? 0) + r.amount);
  }
  const byCategory = Array.from(catTotals, ([key, amount]) => {
    const meta: FriendlyCategory = CATEGORIES[key] ?? CATEGORIES.other;
    const topVendors = Array.from(catVendors.get(key) ?? new Map(), ([vendor, amt]) => ({
      vendor,
      amount: amt as number,
    }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3);
    return {
      key,
      label: meta.label,
      description: meta.description,
      color: meta.color,
      amount,
      programCount: catPrograms.get(key)?.size ?? 0,
      topVendors,
    };
  }).sort((a, b) => b.amount - a.amount);

  // Notable projects = largest aggregated payments, deduped by (vendor, program)
  // so a single big line item doesn't fill the list across multiple years.
  const seen = new Set<string>();
  const notableProjects: NotableProject[] = [];
  for (const r of [...rows].sort((a, b) => b.amount - a.amount)) {
    const key = `${r.vendor}|${r.program}`;
    if (seen.has(key)) continue;
    seen.add(key);
    notableProjects.push({
      amount: r.amount,
      year: r.year,
      agency: r.agency,
      vendor: r.vendor,
      purpose: r.purpose,
      program: r.program,
      categoryKey: r.categoryKey,
      categoryLabel: (CATEGORIES[r.categoryKey] ?? CATEGORIES.other).label,
    });
    if (notableProjects.length >= 8) break;
  }

  return {
    total,
    rows: rows.slice(0, 500),
    byYear,
    byAgency,
    byVendor,
    byPurpose,
    byProgram,
    byCategory,
    notableProjects,
    fetchedAt: res.fetchedAt,
    sourceUpdatedAt: meta.sourceUpdatedAt,
    fromCache: res.fromCache,
    error: res.error,
  };
}

// ============================================================================
// Drill-down: paginated payment-row fetcher for the town explorer.
// ============================================================================

export type PaymentFilters = {
  year?: string;
  agency?: string;
  vendor?: string;
  categoryKey?: string;
  q?: string;
  minAmount?: number;
};

export type PaymentRow = SpendingRow & { categoryLabel: string; town?: string };

export type TownPaymentsResult = {
  rows: PaymentRow[];
  totalAmount: number;
  fetchedAt: string;
  fromCache: boolean;
  error?: string;
  /** True if upstream truncated at the limit and more rows likely exist. */
  truncated: boolean;
};

function escSoql(s: string): string {
  return s.replace(/'/g, "''");
}

/**
 * Fetch grouped payment lines for a town with optional filters. We push
 * year/agency/q filters down to Socrata to keep payloads small; vendor and
 * category filters are applied client-side after fetch (vendor strings have
 * code prefixes that are easier to filter post-clean; category is derived).
 */
export async function fetchTownPayments(
  townName: string,
  filters: PaymentFilters,
  limit = 1000,
): Promise<TownPaymentsResult> {
  const where: string[] = [
    `state='MA'`,
    `upper(${M.townField}) = upper('${escSoql(townName)}')`,
  ];
  if (filters.year) where.push(`${M.dateField}='${escSoql(filters.year)}'`);
  if (filters.agency) where.push(`upper(${M.agencyField}) like upper('%${escSoql(filters.agency)}%')`);
  if (filters.q) {
    const q = escSoql(filters.q);
    where.push(
      `(upper(${M.partnerField}) like upper('%${q}%') or upper(${M.programField}) like upper('%${q}%'))`,
    );
  }
  if (filters.minAmount && filters.minAmount > 0) {
    where.push(`${M.amountField} >= ${filters.minAmount}`);
  }

  const res = await socrataFetch<Record<string, string>>({
    domain: M.domain,
    dataset: M.dataset,
    townSlug: townName,
    params: {
      $where: where.join(" AND "),
      $select: [
        `${M.dateField} as year`,
        `${M.agencyField} as agency`,
        `${M.partnerField} as vendor`,
        `${M.purposeField} as purpose`,
        `${M.programField} as program`,
        `sum(${M.amountField}) as amount`,
      ].join(", "),
      $group: `year, agency, vendor, purpose, program`,
      $order: "amount DESC",
      $limit: limit,
    },
  });

  let rows: PaymentRow[] = (res.data ?? []).map((r) => {
    const purposeRaw = String(r.purpose ?? "");
    const programRaw = String(r.program ?? "");
    const cat = classify(purposeRaw, programRaw);
    return {
      amount: Number(r.amount ?? 0),
      year: String(r.year ?? ""),
      agency: cleanLabel(String(r.agency ?? "Unknown agency")),
      vendor: cleanLabel(String(r.vendor ?? "Unknown vendor")),
      purpose: cleanLabel(purposeRaw || "Unspecified"),
      program: cleanLabel(programRaw || "Unspecified"),
      categoryKey: cat.key,
      categoryLabel: cat.label,
    };
  });

  if (filters.categoryKey) {
    rows = rows.filter((r) => r.categoryKey === filters.categoryKey);
  }
  if (filters.vendor) {
    const v = filters.vendor.toLowerCase();
    rows = rows.filter((r) => r.vendor.toLowerCase().includes(v));
  }

  const totalAmount = rows.reduce((a, b) => a + b.amount, 0);

  return {
    rows,
    totalAmount,
    fetchedAt: res.fetchedAt,
    fromCache: res.fromCache,
    error: res.error,
    truncated: (res.data ?? []).length >= limit,
  };
}

// ============================================================================
// Statewide payments fetcher — same shape as fetchTownPayments but no town
// is required. Each row includes its own town for context in the UI.
// ============================================================================

export type StatewideFilters = PaymentFilters & { town?: string };

export async function fetchStatewidePayments(
  filters: StatewideFilters,
  limit = 1000,
): Promise<TownPaymentsResult> {
  const where: string[] = [`state='MA'`];
  if (filters.town) {
    where.push(`upper(${M.townField}) like upper('%${escSoql(filters.town)}%')`);
  }
  if (filters.year) where.push(`${M.dateField}='${escSoql(filters.year)}'`);
  if (filters.agency) {
    where.push(`upper(${M.agencyField}) like upper('%${escSoql(filters.agency)}%')`);
  }
  if (filters.q) {
    const q = escSoql(filters.q);
    where.push(
      `(upper(${M.partnerField}) like upper('%${q}%') or upper(${M.programField}) like upper('%${q}%'))`,
    );
  }
  if (filters.minAmount && filters.minAmount > 0) {
    where.push(`${M.amountField} >= ${filters.minAmount}`);
  }

  const res = await socrataFetch<Record<string, string>>({
    domain: M.domain,
    dataset: M.dataset,
    townSlug: `statewide:${JSON.stringify(filters)}`,
    params: {
      $where: where.join(" AND "),
      $select: [
        `${M.dateField} as year`,
        `${M.townField} as town`,
        `${M.agencyField} as agency`,
        `${M.partnerField} as vendor`,
        `${M.purposeField} as purpose`,
        `${M.programField} as program`,
        `sum(${M.amountField}) as amount`,
      ].join(", "),
      $group: "year, town, agency, vendor, purpose, program",
      $order: "amount DESC",
      $limit: limit,
    },
  });

  let rows: PaymentRow[] = (res.data ?? []).map((r) => {
    const purposeRaw = String(r.purpose ?? "");
    const programRaw = String(r.program ?? "");
    const cat = classify(purposeRaw, programRaw);
    return {
      amount: Number(r.amount ?? 0),
      year: String(r.year ?? ""),
      town: cleanLabel(String(r.town ?? "")),
      agency: cleanLabel(String(r.agency ?? "Unknown agency")),
      vendor: cleanLabel(String(r.vendor ?? "Unknown vendor")),
      purpose: cleanLabel(purposeRaw || "Unspecified"),
      program: cleanLabel(programRaw || "Unspecified"),
      categoryKey: cat.key,
      categoryLabel: cat.label,
    };
  });

  if (filters.categoryKey) rows = rows.filter((r) => r.categoryKey === filters.categoryKey);
  if (filters.vendor) {
    const v = filters.vendor.toLowerCase();
    rows = rows.filter((r) => r.vendor.toLowerCase().includes(v));
  }

  const totalAmount = rows.reduce((a, b) => a + b.amount, 0);

  return {
    rows,
    totalAmount,
    fetchedAt: res.fetchedAt,
    fromCache: res.fromCache,
    error: res.error,
    truncated: (res.data ?? []).length >= limit,
  };
}
