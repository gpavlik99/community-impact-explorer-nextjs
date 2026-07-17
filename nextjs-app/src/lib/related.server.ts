// "Related" finder: given an org or program, find peers that share its
// largest counterpart (e.g. vendors also paid by the same top agency).
import { socrataFetch } from "@/lib/socrata.server";
import { DATASETS } from "@/lib/datasets/registry";

const M = DATASETS.cthru_spending;

function cleanLabel(s: string): string {
  return s.replace(/^\([^)]+\)\s*/, "").trim() || s;
}
function escSoql(s: string): string {
  return s.replace(/'/g, "''");
}

export type RelatedItem = { name: string; amount: number };
export type RelatedResult = {
  via: string | null; // The shared counterpart this is grouped by
  viaLabel: string;
  items: RelatedItem[];
  fetchedAt: string;
  fromCache: boolean;
};

async function topCounterpart(filterField: string, counterpartField: string, name: string): Promise<string | null> {
  const where = `state='MA' AND upper(${filterField}) like upper('%${escSoql(name)}%')`;
  const res = await socrataFetch<Record<string, string>>({
    domain: M.domain,
    dataset: M.dataset,
    townSlug: `related:top:${filterField}:${name.toLowerCase()}`,
    params: {
      $where: where,
      $select: `${counterpartField} as cp, sum(${M.amountField}) as amount`,
      $group: counterpartField,
      $order: "amount DESC",
      $limit: 1,
    },
  });
  const cp = res.data?.[0]?.cp;
  return cp ? cleanLabel(String(cp)) : null;
}

async function peersByCounterpart(
  filterField: string,
  counterpartField: string,
  counterpart: string,
  exclude: string,
): Promise<RelatedItem[]> {
  const where =
    `state='MA' AND upper(${counterpartField}) like upper('%${escSoql(counterpart)}%') ` +
    `AND upper(${filterField}) not like upper('%${escSoql(exclude)}%')`;
  const res = await socrataFetch<Record<string, string>>({
    domain: M.domain,
    dataset: M.dataset,
    townSlug: `related:peers:${counterpartField}:${counterpart.toLowerCase()}:not:${exclude.toLowerCase()}`,
    params: {
      $where: where,
      $select: `${filterField} as name, sum(${M.amountField}) as amount`,
      $group: filterField,
      $order: "amount DESC",
      $limit: 8,
    },
  });
  return (res.data ?? [])
    .map((r) => ({ name: cleanLabel(String(r.name ?? "")), amount: Number(r.amount ?? 0) }))
    .filter((r) => r.name && r.name.toLowerCase() !== "unknown");
}

/** For a vendor: other vendors paid by the same top agency.
 *  For an agency: other agencies paying the same top vendor.
 *  For a program: other programs administered by the same top agency. */
export async function fetchRelated(
  kind: "vendor" | "agency" | "program",
  name: string,
): Promise<RelatedResult> {
  let filterField: string;
  let counterpartField: string;
  if (kind === "vendor") {
    filterField = M.partnerField!;
    counterpartField = M.agencyField!;
  } else if (kind === "agency") {
    filterField = M.agencyField!;
    counterpartField = M.partnerField!;
  } else {
    filterField = M.programField!;
    counterpartField = M.agencyField!;
  }

  const cp = await topCounterpart(filterField, counterpartField, name);
  if (!cp) {
    return {
      via: null,
      viaLabel: "",
      items: [],
      fetchedAt: new Date().toISOString(),
      fromCache: false,
    };
  }
  const items = await peersByCounterpart(filterField, counterpartField, cp, name);
  const viaLabel =
    kind === "vendor"
      ? `Other vendors paid by ${cp}`
      : kind === "agency"
        ? `Other agencies paying ${cp}`
        : `Other programs administered by ${cp}`;
  return {
    via: cp,
    viaLabel,
    items,
    fetchedAt: new Date().toISOString(),
    fromCache: false,
  };
}
