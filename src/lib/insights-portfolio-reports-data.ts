// Mock data for Insights > Portfolio reports.

export type ReportDialog = "leasing-excel" | "asset-profile" | "tenancy" | null

export interface PortfolioReport {
  id: string
  title: string
  description: string
  format: "Excel" | "PDF"
  requiresAssets: boolean
  opensDialog: ReportDialog
  ukOnly: boolean
  usesFilters: boolean
}

export const PORTFOLIO_REPORTS: PortfolioReport[] = [
  { id: "leasing-excel", title: "Leasing activity", description: "An Excel report of the leasing activity in your open portfolio. Use this for an overview of your current leasing portfolio.", format: "Excel", requiresAssets: false, opensDialog: "leasing-excel", ukOnly: false, usesFilters: true },
  { id: "leasing-pdf", title: "Leasing activity", description: "A formatted report of the leasing activity in your open portfolio. Use this for an overview of your current leasing portfolio.", format: "PDF", requiresAssets: false, opensDialog: null, ukOnly: false, usesFilters: true },
  { id: "portfolio", title: "Portfolio", description: "A report summarizing your assets, deals, spaces, budgets, tenants, lease terms and options across your portfolio.", format: "Excel", requiresAssets: false, opensDialog: null, ukOnly: false, usesFilters: true },
  { id: "space-activity", title: "Space activity", description: "A drill-down report of leasing activity on your lease roll, organized by expiration years.", format: "Excel", requiresAssets: true, opensDialog: null, ukOnly: false, usesFilters: true },
  { id: "requirements", title: "Requirements", description: "A report listing out all the requirements you and your team are currently working on.", format: "Excel", requiresAssets: false, opensDialog: null, ukOnly: false, usesFilters: false },
  { id: "tour-activity", title: "Tour activity", description: "A report summarizing all the tours that your prospective deals have had.", format: "Excel", requiresAssets: false, opensDialog: null, ukOnly: false, usesFilters: true },
  { id: "comps", title: "Comps", description: "A report listing out all the comps you and your team are currently working on.", format: "Excel", requiresAssets: false, opensDialog: null, ukOnly: false, usesFilters: false },
  { id: "asset-profile", title: "Asset profile", description: "A beautifully formatted report showing a profile of a building's lease roll, leasing activity and other stats.", format: "PDF", requiresAssets: true, opensDialog: "asset-profile", ukOnly: false, usesFilters: true },
  { id: "tenancy", title: "Tenancy schedule", description: "A report on the tenants and their lease terms within each asset.", format: "Excel", requiresAssets: false, opensDialog: "tenancy", ukOnly: true, usesFilters: true },
]

export const SELECT_ASSETS_TOOLTIP = "Select one or more assets to export this report."

export const REPORT_ASSETS = ["VTS Tower Headquarters", "One Financial Plaza", "Empire State Building", "Salesforce Tower", "Willis Tower", "30 Hudson Yards"]

export const DAYS_OPTIONS = ["Last 7 days", "Last 14 days", "Last 30 days", "Last 60 days", "Last 90 days", "Last 365 days", "Custom date range"]

export const FILTER_OPTIONS: Record<string, string[]> = {
  owners: ["Northbridge Capital", "Harbor Point Partners", "Summit Realty Trust"],
  assetManagers: ["Asset manager A", "Asset manager B", "Asset manager C"],
  propertyTypes: ["Office", "Retail", "Industrial", "Mixed use"],
  regions: ["Northeast", "Midwest", "West"],
  markets: ["New York", "Chicago", "San Francisco", "Providence"],
  submarkets: ["Midtown", "Hudson Yards", "Loop", "SoMa", "Downtown"],
  cities: ["New York", "Chicago", "San Francisco", "Providence"],
  funds: ["Core fund I", "Value-add fund II"],
  clients: ["Client A", "Client B"],
  jvPartners: ["Partner A", "Partner B"],
  retailDealTypes: ["New lease", "Renewal", "Expansion"],
  retailSpaceTypes: ["Inline", "Anchor", "Pad", "Food court"],
  monthToMonth: ["Yes", "No"],
}

export const SAVED_TEMPLATES = ["Default LAR export settings", "Quarterly board report", "Weekly leasing update"]

export const DEAL_STAGES = ["Legal", "Lease out", "LOI", "Proposal", "Tour", "Preview", "Initial inquiry", "Tenants in the market", "Idle", "Dead deal", "Lease executed"]

export const DEAL_DETAIL_COLUMNS = [
  "Date (last updated)", "Deal ID", "Tenant", "Requirement details", "Requirement type", "Broker", "Tenant contact",
  "Address, floor, space", "Inquiry type", "Deal type", "Deal lead", "Probability", "Dead deal reason", "Comments",
  "Competitive set", "Affiliation", "Tenant current address", "Broker phone number", "Broker email",
]

export const PROPOSAL_DETAIL_COLUMNS = [
  "Proposal by", "Proposal type", "Date entered", "Proposal notes", "Size", "Term (mo.)", "LCD", "RCD", "Lock-in end", "LXD",
  "Base rent", "Escalations", "Total percentage rent", "Percentage rent description", "Free rent", "TI", "Commissions",
  "Gross rent", "Net rent", "Total other costs", "Concessions (currency/area)", "Concessions (currency/area/period)", "NER",
  "NER w/o BI", "NER (mo.)", "NER vs budget", "NER to termination", "NER to termination vs budget", "Discount rate",
  "Execution date", "Lease type", "Term type", "Downtime (mo.)", "Tenant possession date", "Total other income",
  "Total recoveries", "BI", "Remaining lease obligation", "Options", "NER w/ downtime", "NPV", "NPV (currency/area)",
  "Label", "Expenses", "Expense growth rate",
]

export const COMMENT_OPTIONS = ["Show last comment only", "Show last 3 comments", "Show all comments", "Show comments between two specified dates", "Do not show comments"]
export const BUDGET_OPTIONS = ["Show all related budgets", "Do not show budget"]
export const SORT_OPTIONS = ["Sort by date", "Sort by size"]
export const GROUP_OPTIONS = ["No grouping", "Group by deal type"]

export const FORMAT_OPTIONS = ["Portfolio overview", "Overview sheet per asset", "Display all proposals per deal", "Separate sheet for prospective and existing tenants"]
export const ASSET_LAYOUT_OPTIONS = [
  { value: "all_assets_single_tab", label: "Include all assets with deals into one sheet" },
  { value: "separate_asset_per_tab", label: "Separate asset per tab" },
  { value: "individual_workbooks", label: "Separate workbook per asset (download as a zip file)" },
]

export const ASSET_PROFILE_SECTIONS = ["Asset cover page", "Asset overview", "Lease roll", "Leasing activity", "Stacking plan", "Page numbers", "Show comments"]

export const TENANCY_COLUMNS = ["Tenant", "Suite", "Floor", "Size (SF)", "Lease start", "Lease expiry", "Break date", "Passing rent", "Rent review date", "Service charge", "Lease type", "Status"]
