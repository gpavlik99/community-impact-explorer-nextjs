// Registry of Mass.gov / Socrata datasets used by Community Impact Explorer.
// Dataset IDs follow Socrata's 4x4 format. Confirm IDs in the Data Hub at
// data.mass.gov; many datasets are mirrored on cthru.data.socrata.com.

export type DatasetMeta = {
  id: string;
  title: string;
  domain: string;
  dataset: string;
  source: string;
  /** Column name that holds the municipality */
  townField?: string;
  /** Column name that holds the dollar amount */
  amountField?: string;
  /** Column name that holds the date / year */
  dateField?: string;
  /** Column for an agency / department */
  agencyField?: string;
  /** Column for the recipient / vendor / org */
  partnerField?: string;
  /** Column describing what the money was for (category) */
  purposeField?: string;
  /** Column for a more specific program / appropriation name */
  programField?: string;
  description: string;
};

export const DATASETS: Record<string, DatasetMeta> = {
  cthru_spending: {
    id: "cthru_spending",
    title: "Statewide Spending (CTHRU)",
    domain: "cthru.data.socrata.com",
    dataset: "pegc-naaa",
    source: "https://cthrupayments.mass.gov/",
    townField: "city",
    amountField: "amount",
    dateField: "budget_fiscal_year",
    agencyField: "department",
    partnerField: "vendor",
    purposeField: "object_class",
    programField: "appropriation_name",
    description:
      "Commonwealth check, EFT and credit card payments to vendors, organizations and individuals (grouped by the vendor's city in Massachusetts).",
  },
  grant_finder: {
    id: "grant_finder",
    title: "Community Grant Finder",
    domain: "data.mass.gov",
    dataset: "grants-finder",
    source:
      "https://www.mass.gov/info-details/community-grant-finder",
    description:
      "Searchable grant opportunities for municipalities, schools and nonprofits.",
  },
  eoed_programs: {
    id: "eoed_programs",
    title: "EOED Municipal Programs",
    domain: "data.mass.gov",
    dataset: "eoed-programs",
    source:
      "https://www.mass.gov/info-details/eoed-programs-and-grants-for-communities-and-municipalities",
    description:
      "Economic development programs and grants administered for municipalities.",
  },
  ada_grants: {
    id: "ada_grants",
    title: "Municipal ADA Improvement Grants",
    domain: "data.mass.gov",
    dataset: "ada-grants",
    source: "https://www.mass.gov/municipal-ada-improvement-grant-program",
    townField: "municipality",
    amountField: "award_amount",
    dateField: "fiscal_year",
    description: "Accessibility improvement awards to municipalities.",
  },
  stormwater: {
    id: "stormwater",
    title: "Stormwater Project Funding",
    domain: "data.mass.gov",
    dataset: "stormwater",
    source: "https://www.mass.gov/info-details/available-funding-for-stormwater-projects",
    description: "Funding opportunities and awarded projects for stormwater infrastructure.",
  },
  labor_wages: {
    id: "labor_wages",
    title: "Municipal Labor Force, Employment & Wages",
    domain: "data.mass.gov",
    dataset: "labor-wages",
    source: "https://www.mass.gov/info-details/municipal-labor-force-employment-and-wage-data",
    townField: "area_name",
    dateField: "year",
    description: "Annual labor force and average weekly wage data for each municipality.",
  },
  unemployment: {
    id: "unemployment",
    title: "Weekly Unemployment Claims",
    domain: "data.mass.gov",
    dataset: "unemployment",
    source: "https://www.mass.gov/lists/weekly-unemployment-claims-data",
    description: "Weekly initial unemployment insurance claims.",
  },
  ej_populations: {
    id: "ej_populations",
    title: "Environmental Justice Populations",
    domain: "data.mass.gov",
    dataset: "ej-populations",
    source: "https://www.mass.gov/info-details/environmental-justice-populations-in-massachusetts",
    description: "Census block groups meeting EJ criteria for income, minority or English isolation.",
  },
  district_expenditures: {
    id: "district_expenditures",
    title: "School District Expenditures by Function",
    domain: "data.mass.gov",
    dataset: "district-expend",
    source: "https://profiles.doe.mass.edu/statereport/ppx.aspx",
    description: "Per-pupil and total expenditures by function code for school districts.",
  },
  municipal_debt: {
    id: "municipal_debt",
    title: "Trends in Municipal Debt",
    domain: "data.mass.gov",
    dataset: "municipal-debt",
    source: "https://dlsgateway.dor.state.ma.us/",
    description: "Long-term debt outstanding for each municipality, by year.",
  },
  municipal_revenue: {
    id: "municipal_revenue",
    title: "Trends in Budgeted General Fund Revenue",
    domain: "data.mass.gov",
    dataset: "municipal-revenue",
    source: "https://dlsgateway.dor.state.ma.us/",
    description: "Budgeted general fund revenue by category, by year.",
  },
};

export const DATASET_LIST = Object.values(DATASETS);
