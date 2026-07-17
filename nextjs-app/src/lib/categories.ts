// Friendly-category mapping for CTHRU object_class / appropriation strings.
// CTHRU's object_class field looks like "(PP) STATE AID/POL SUB" or
// "(AA) SALARIES". The first 2-letter code identifies the object class.
// We map both the 2-letter codes and noisy substrings to human buckets that
// residents can actually reason about.

export type FriendlyCategory = {
  key: string;
  label: string;
  /** One-sentence plain-English explanation for tooltips. */
  description: string;
  /** Tailwind-safe class for a small color dot. */
  color: string;
};

export const CATEGORIES: Record<string, FriendlyCategory> = {
  schools: {
    key: "schools",
    label: "Schools & Education",
    description: "K-12 districts, higher ed, scholarships, and education aid.",
    color: "bg-blue-500",
  },
  health: {
    key: "health",
    label: "Health & Human Services",
    description: "MassHealth, hospitals, public health, mental health, and elder services.",
    color: "bg-rose-500",
  },
  housing: {
    key: "housing",
    label: "Housing & Community",
    description: "Affordable housing, homelessness services, and community development.",
    color: "bg-amber-500",
  },
  transportation: {
    key: "transportation",
    label: "Roads & Transit",
    description: "MBTA, Chapter 90 road funds, bridges, regional transit, and highway projects.",
    color: "bg-emerald-600",
  },
  environment: {
    key: "environment",
    label: "Environment & Energy",
    description: "Parks, water, energy efficiency, climate resilience, and conservation.",
    color: "bg-green-600",
  },
  safety: {
    key: "safety",
    label: "Public Safety",
    description: "State police, fire, emergency management, and corrections.",
    color: "bg-red-700",
  },
  economic: {
    key: "economic",
    label: "Economic Development",
    description: "Small business, workforce training, tourism, and local grants.",
    color: "bg-orange-500",
  },
  grants: {
    key: "grants",
    label: "Grants to Local Orgs",
    description: "State aid and grants to municipalities, nonprofits, and other entities.",
    color: "bg-indigo-500",
  },
  payroll: {
    key: "payroll",
    label: "State Payroll & Benefits",
    description: "Salaries, pensions, and employee benefits for state workers based in the area.",
    color: "bg-slate-500",
  },
  contracts: {
    key: "contracts",
    label: "Contracts & Services",
    description: "Professional services, consultants, and operational contracts.",
    color: "bg-purple-500",
  },
  supplies: {
    key: "supplies",
    label: "Supplies & Equipment",
    description: "Materials, equipment purchases, and facility costs.",
    color: "bg-teal-500",
  },
  other: {
    key: "other",
    label: "Other",
    description: "Payments that don't fit a single resident-facing category.",
    color: "bg-stone-400",
  },
};

/** 2-letter CTHRU object class codes → friendly bucket. */
const CODE_MAP: Record<string, string> = {
  AA: "payroll", // SALARIES
  BB: "payroll", // EMPLOYEE BENEFITS
  CC: "contracts", // CONTRACT SERVICES
  DD: "contracts", // PENSION & INSURANCE
  EE: "supplies", // ADMINISTRATIVE EXPENSES
  FF: "supplies", // PROGRAM EXPENSES
  GG: "supplies", // EQUIPMENT
  HH: "contracts", // CONSULTANT SERVICES
  JJ: "contracts", // OPERATIONAL SERVICES
  KK: "supplies", // EQUIPMENT PURCHASE
  LL: "housing", // LAND/BUILDING
  MM: "contracts", // CAPITAL ACQUISITION
  NN: "contracts", // INFRASTRUCTURE
  PP: "grants", // STATE AID / POL SUB
  RR: "grants", // GRANTS / SUBSIDIES
  SS: "health", // BENEFIT PROGRAMS
  TT: "contracts", // DEBT SERVICE
  UU: "contracts", // LOANS
};

/** Keyword fallbacks scanned against the full purpose + program text. */
const KEYWORDS: Array<[RegExp, string]> = [
  [/school|education|university|college|student|pupil|chapter\s*70|\bk-?12\b|teacher|classroom|kindergarten/i, "schools"],
  [/health|hospital|medical|masshealth|medicaid|elder|nursing|mental|clinic|substance|opioid|public\s*health/i, "health"],
  [/hous|homeless|community\s*development|cdbg|chap(ter)?\s*40b|shelter|rental\s*assist|tenant|landlord/i, "housing"],
  [/transport|mbta|highway|\broad(s|way)?\b|bridge|chapter\s*90|transit|\brail\b|rta\b|paratransit|pavement|sidewalk|complete\s*streets|traffic/i, "transportation"],
  [/environ|conservation|\bpark(s|land)?\b|\bwater\b|sewer|climate|\benergy\b|solar|wetland|recycl|brownfield|open\s*space|trail|forest|coastal/i, "environment"],
  [/police|\bfire\b|safety|corrections|emergency|sheriff|911|first\s*responder|hazmat/i, "safety"],
  [/business|workforce|tourism|economic|small\s*biz|main\s*street|downtown|entrepreneur|startup|cultural\s*council|arts\s*grant/i, "economic"],
  [/salary|salaries|wages|payroll|pension|benefit/i, "payroll"],
  [/grant|aid|subsid|award/i, "grants"],
  [/consult|service|professional|contract/i, "contracts"],
  [/equipment|supply|materials|facility|lease|rent/i, "supplies"],
];

/** Resident-facing buckets that should win over generic CODE_MAP results. */
const RESIDENT_FACING = new Set([
  "schools",
  "health",
  "housing",
  "transportation",
  "environment",
  "safety",
  "economic",
]);

/** Classify a CTHRU purpose (object_class) + optional program string. */
export function classify(purpose: string, program = ""): FriendlyCategory {
  const haystack = `${purpose} ${program}`;

  // 1. Prefer resident-facing keyword matches — these are what the
  //    "Community priorities" UI surfaces and they're more informative
  //    than CTHRU's generic object-class buckets (grants, contracts, etc).
  for (const [re, key] of KEYWORDS) {
    if (RESIDENT_FACING.has(key) && re.test(haystack) && CATEGORIES[key]) {
      return CATEGORIES[key];
    }
  }

  // 2. Fall back to the 2-letter CTHRU object-class code.
  const codeMatch = /^\(([A-Z]{2})\)/.exec(purpose) ?? /^\(([A-Z]{2})/.exec(purpose);
  if (codeMatch) {
    const code = codeMatch[1].toUpperCase();
    const key = CODE_MAP[code];
    if (key && CATEGORIES[key]) return CATEGORIES[key];
  }

  // 3. Last resort: generic keyword buckets.
  for (const [re, key] of KEYWORDS) {
    if (!RESIDENT_FACING.has(key) && re.test(haystack) && CATEGORIES[key]) {
      return CATEGORIES[key];
    }
  }

  return CATEGORIES.other;
}


export const CATEGORY_LIST = Object.values(CATEGORIES);
