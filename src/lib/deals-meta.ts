import { ASSET_KPIS } from "@/lib/asset-kpis"
import type { Deal } from "@/components/deals-page"
import { ASSET_ATTRS } from "@/lib/asset-attrs"
import { TENANT_PARENT } from "@/lib/tenant-meta"

// Extra deal attributes used by the deals list filters, contact tooltip, proposal cell and terms row.
// The mock deals only carry a handful of fields, so everything here is derived from the deal id and asset.

const GEO: Record<string, { market: string; submarket: string; city: string; owner: string; assetType: string; manager: string }> = {
  "VTS Tower Headquarters": { market: "New York", submarket: "Midtown", city: "New York", owner: "Northgate Capital", assetType: "Office", manager: "Alex Rivera" },
  "Empire State Building": { market: "New York", submarket: "Midtown South", city: "New York", owner: "Empire Holdings", assetType: "Office", manager: "Jordan Lee" },
  "Salesforce Tower": { market: "San Francisco", submarket: "South of Market", city: "San Francisco", owner: "Bayline Partners", assetType: "Office", manager: "Casey Morgan" },
  "One Financial Plaza": { market: "Boston", submarket: "Financial District", city: "Boston", owner: "Harbor Realty Trust", assetType: "Office", manager: "Alex Rivera" },
  "Willis Tower": { market: "Chicago", submarket: "West Loop", city: "Chicago", owner: "Lakeshore Properties", assetType: "Office", manager: "Taylor Brooks" },
  "30 Hudson Yards": { market: "New York", submarket: "Hudson Yards", city: "New York", owner: "Northgate Capital", assetType: "Office", manager: "Jordan Lee" },
  "Transamerica Pyramid": { market: "San Francisco", submarket: "Financial District", city: "San Francisco", owner: "Bayline Partners", assetType: "Office", manager: "Casey Morgan" },
  "200 Berkeley Street": { market: "Boston", submarket: "Back Bay", city: "Boston", owner: "Harbor Realty Trust", assetType: "Office", manager: "Taylor Brooks" },
  "One Peachtree Center": { market: "Atlanta", submarket: "Downtown", city: "Atlanta", owner: "Peachtree Equity", assetType: "Mixed use", manager: "Morgan Hale" },
  "Two Union Square": { market: "Seattle", submarket: "Central business district", city: "Seattle", owner: "Cascade Investors", assetType: "Office", manager: "Morgan Hale" },
  "One World Trade Center": { market: "New York", submarket: "Downtown", city: "New York", owner: "Empire Holdings", assetType: "Office", manager: "Jordan Lee" },
  "Port Newark Distribution Center": { market: "Northern New Jersey", submarket: "Port Newark", city: "Newark", owner: "Garden State Industrial Partners", assetType: "Industrial", manager: "Jordan Ellis" },
  "Harbor Square Mall": { market: "Fairfield County", submarket: "Fairfield", city: "Fairfield", owner: "Sound Shore Retail Trust", assetType: "Retail", manager: "Priya Nair" },
  "Meadowlands Logistics Center": { market: "Northern New Jersey", submarket: "Meadowlands", city: "East Rutherford", owner: "Garden State Industrial Partners", assetType: "Industrial", manager: "Jordan Ellis" },
  "Lehigh Commerce Park": { market: "Lehigh Valley", submarket: "Allentown", city: "Allentown", owner: "Keystone Industrial Trust", assetType: "Industrial", manager: "Marcus Webb" },
  "Ontario Cross-Dock Terminal": { market: "Inland Empire", submarket: "Ontario", city: "Ontario", owner: "Pacific Gateway Industrial", assetType: "Industrial", manager: "Alicia Ramos" },
  "Alliance Flex Park": { market: "Dallas-Fort Worth", submarket: "Alliance", city: "Fort Worth", owner: "Lone Star Flex Fund", assetType: "Industrial", manager: "Tom Reilly" },
  "Cedar Grove Power Center": { market: "Austin", submarket: "Northwest Austin", city: "Austin", owner: "Hill Country Retail Partners", assetType: "Retail", manager: "Ricardo Salas" },
  "Lakeshore Village": { market: "Chicago", submarket: "Naperville", city: "Naperville", owner: "DuPage Retail Trust", assetType: "Retail", manager: "Hannah Voss" },
  "Sunset Plaza": { market: "Phoenix", submarket: "Scottsdale", city: "Scottsdale", owner: "Camelback Lifestyle Fund", assetType: "Retail", manager: "Camille Ortiz" },
  "Bayfront Marketplace": { market: "Tampa", submarket: "Westshore", city: "Tampa", owner: "Gulf Coast Retail Holdings", assetType: "Retail", manager: "Derek Pruitt" },
}

const LEADS = ["Sarah Chen", "Marcus Webb", "Priya Nair", "Dana Ruiz", "Eli Foster"]
// The inquiry types VTS offers on a deal.
const INQUIRY = ["Costar", "Crexi", "Email", "Event", "Internal referral", "LoopNet", "Mailer", "Marketing website", "Open house", "Other", "Phone", "VTS Marketplace"]
const SPACE_CONDITION = ["Pre-existing", "Pre-built", "White box", "Core and shell"]
const RETAIL_DEAL_TYPE = ["Permanent", "Specialty"]
const RETAIL_SPACE_TYPE = ["Anchor", "Inline", "Pad site"]
const REQUIREMENT = ["Office", "Retail", "Coworking", "Storage"]
const SPACE_TYPE = ["Office", "Office", "Office", "Retail", "Storage"]
// "Your approval" means the current user is the approver whose step is pending (see CURRENT_USER in deal-approval).
// "In approval" means the deal is waiting on other approvers.
const APPROVAL = ["Approved", "In approval", "Your approval", "Not submitted"]
const INDUSTRY = ["Technology", "Financial services", "Professional services", "Healthcare", "Consumer", "Media", "Energy"]

export const ASSET_NAMES = Object.keys(GEO)

export type DealMeta = {
  market: string; submarket: string; city: string; owner: string; assetType: string; manager: string
  lead: string; inquiry: string; requirement: string; spaceType: string; approval: string; industry: string
  seekingSf: number; email: string; phone: string
  spaceCondition: string; retailDealType: string; retailSpaceType: string
  country: string; region: string; fund: string; client: string; jvPartner: string; developmentStatus: string
}

const cache = new Map<string, DealMeta>()

function idx(deal: Deal) {
  const n = parseInt(deal.id.replace(/\D/g, ""), 10)
  return Number.isFinite(n) ? n : 0
}

export function dealMeta(deal: Deal): DealMeta {
  const hit = cache.get(deal.id)
  if (hit) return hit
  const i = idx(deal)
  const geo = GEO[deal.asset] ?? { market: "Other", submarket: "Other", city: "Other", owner: "Unknown", assetType: "Office", manager: "Unassigned" }
  const attrs = ASSET_ATTRS[deal.asset]
  const lateStage = ["LOI", "Legal", "Lease Out", "Executed"].includes(deal.stage)
  const first = (deal.contact ?? "Contact").split("·")[0].trim()
  const handle = first.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")
  const meta: DealMeta = {
    ...geo,
    country: "United States",
    region: attrs?.region ?? "Other",
    fund: attrs?.fund ?? "Unassigned",
    client: attrs?.client ?? "Unassigned",
    jvPartner: attrs?.jvPartner ?? "None",
    developmentStatus: attrs?.developmentStatus ?? "Stabilized",
    spaceCondition: SPACE_CONDITION[(i * 5) % SPACE_CONDITION.length],
    // Retail deal and space types only exist on retail deals, like retail leases.
    retailDealType: SPACE_TYPE[i % SPACE_TYPE.length] === "Retail" || geo.assetType === "Retail" ? RETAIL_DEAL_TYPE[i % RETAIL_DEAL_TYPE.length] : "",
    retailSpaceType: SPACE_TYPE[i % SPACE_TYPE.length] === "Retail" || geo.assetType === "Retail" ? RETAIL_SPACE_TYPE[(i * 7) % RETAIL_SPACE_TYPE.length] : "",
    lead: LEADS[i % LEADS.length],
    inquiry: INQUIRY[i % INQUIRY.length],
    requirement: REQUIREMENT[(i * 3) % REQUIREMENT.length],
    spaceType: SPACE_TYPE[i % SPACE_TYPE.length],
    approval: deal.stage === "Executed" || deal.stage === "Lease Out" ? "Approved" : lateStage ? APPROVAL[i % 3] : "Not submitted",
    industry: INDUSTRY[i % INDUSTRY.length],
    seekingSf: Math.round((deal.sf * (deal.stage === "Inquiry" || deal.stage === "Touring" ? 0.9 : 1)) / 100) * 100,
    email: `${handle || "contact"}@example.com`,
    phone: `(555) 01${String(i % 100).padStart(2, "0")}-${String(1000 + ((i * 37) % 9000))}`,
  }
  cache.set(deal.id, meta)
  return meta
}

export const FILTER_VALUES = {
  lead: LEADS,
  inquiry: INQUIRY,
  requirement: REQUIREMENT,
  spaceType: Array.from(new Set(SPACE_TYPE)),
  approval: APPROVAL,
  industry: INDUSTRY,
  market: Array.from(new Set(Object.values(GEO).map(g => g.market))).sort(),
  submarket: Array.from(new Set(Object.values(GEO).map(g => g.submarket))).sort(),
  city: Array.from(new Set(Object.values(GEO).map(g => g.city))).sort(),
  owner: Array.from(new Set(Object.values(GEO).map(g => g.owner))).sort(),
  assetType: Array.from(new Set(Object.values(GEO).map(g => g.assetType))).sort(),
  manager: Array.from(new Set(Object.values(GEO).map(g => g.manager))).sort(),
  spaceCondition: SPACE_CONDITION,
  retailDealType: RETAIL_DEAL_TYPE,
  retailSpaceType: RETAIL_SPACE_TYPE,
  country: ["United States"],
  region: Array.from(new Set(Object.values(ASSET_ATTRS).map(a => a.region))).sort(),
  fund: Array.from(new Set(Object.values(ASSET_ATTRS).map(a => a.fund))).sort(),
  client: Array.from(new Set(Object.values(ASSET_ATTRS).map(a => a.client))).sort(),
  jvPartner: Array.from(new Set(Object.values(ASSET_ATTRS).map(a => a.jvPartner))).sort(),
  developmentStatus: Array.from(new Set(Object.values(ASSET_ATTRS).map(a => a.developmentStatus))).sort(),
}

// Rent metrics. Base and gross rent are derived from NER so the switchable rent columns have values.
export function rentMetrics(deal: Deal) {
  const ner = deal.ner
  const base = ner > 0 ? ner + 4 : 0
  const gross = base > 0 ? base + 14 : 0
  return {
    nerYear: ner,
    nerMonth: ner / 12,
    baseYear: base,
    baseMonth: base / 12,
    totalBase: base * deal.sf,
    grossYear: gross,
    grossMonth: gross / 12,
  }
}

export function dealTerms(deal: Deal) {
  const m = rentMetrics(deal)
  const months = deal.term ?? 60
  const free = Math.max(0, Math.round(months / 12) * 1)
  return {
    baseRent: m.baseYear,
    freeRentMonths: m.baseYear > 0 ? free : 0,
    escalation: m.baseYear > 0 ? "3.0% annual" : "Not set",
    variance: deal.budgetNer > 0 && deal.ner > 0 ? ((deal.ner - deal.budgetNer) / deal.budgetNer) * 100 : null,
    term: deal.term ? `${deal.term} months` : "Not set",
  }
}

// Asset ids by name, for the shared per-asset numbers.
const ASSET_IDS: Record<string, string> = {
  "VTS Tower Headquarters": "vts-tower", "One Financial Plaza": "one-financial", "Empire State Building": "empire-state",
  "Salesforce Tower": "salesforce", "Willis Tower": "willis", "30 Hudson Yards": "hudson-yards", "One World Trade Center": "one-wtc",
  "Transamerica Pyramid": "transamerica", "One Peachtree Center": "peachtree", "Two Union Square": "union-square", "200 Berkeley Street": "200-berkeley",
  "Port Newark Distribution Center": "port-newark", "Harbor Square Mall": "harbor-square",
  "Meadowlands Logistics Center": "meadowlands", "Lehigh Commerce Park": "lehigh-commerce", "Ontario Cross-Dock Terminal": "ontario-terminal", "Alliance Flex Park": "alliance-flex",
  "Cedar Grove Power Center": "cedar-grove", "Lakeshore Village": "lakeshore-village", "Sunset Plaza": "sunset-plaza", "Bayfront Marketplace": "bayfront-marketplace",
}

function parseRsf(v: string) {
  const n = parseFloat(v)
  return /M/i.test(v) ? n * 1_000_000 : /K/i.test(v) ? n * 1_000 : n
}

/** Buildings, rentable size, available sf and vacancy for a set of assets, from the same numbers the overview pages show. */
export function assetStats(assetNames: string[]) {
  const names = [...new Set(assetNames)]
  let size = 0
  let available = 0
  for (const name of names) {
    const k = ASSET_KPIS[ASSET_IDS[name] ?? ""]
    if (!k) continue
    const rsf = parseRsf(k.rsf)
    size += rsf
    available += rsf * (1 - k.occupancy / 100)
  }
  return { buildings: names.length, size, available, vacancy: size > 0 ? (available / size) * 100 : 0 }
}

// ── Derived extras for the deals list ──────────────────────────────────────────

const dealIndex = (deal: Deal) => idx(deal) + deal.tenant.length

/** How much the market is looking at this deal. Stable per deal, so the numbers do not jump between renders. */
export function marketEngagement(deal: Deal) {
  const i = dealIndex(deal)
  const early = ["Inquiry", "Touring", "Proposal"].includes(deal.stage)
  return {
    potentialTenants: (i * 7) % 11 + (early ? 3 : 0),
    companyViews: (i * 13) % 37 + (early ? 8 : 0),
  }
}

/** Whether anyone on the team knows someone at this tenant. Manual connections are added by the caller. */
export const hasDerivedConnection = (deal: Deal) => (idx(deal) * 5 + deal.tenant.length) % 3 === 0

/** Date the lease is expected to execute, YYYY-MM-DD. A deal can carry its own. Inquiries have none yet. */
export function projectedExecutionDate(deal: Deal): string | null {
  if (deal.projectedExecution) return deal.projectedExecution
  if (deal.stage === "Inquiry") return null
  if (deal.stage === "Executed") return deal.lastUpdated
  const d = new Date("2026-07-16T12:00:00")
  d.setDate(d.getDate() + 20 + ((idx(deal) * 11) % 150))
  return d.toISOString().slice(0, 10)
}

export type MarketBasis = "submarket" | "market"

/** Sample NER benchmark for the submarket or market the deal sits in, $/sf/yr. */
export function marketBenchmark(deal: Deal, basis: MarketBasis) {
  const base = deal.budgetNer > 0 ? deal.budgetNer : deal.ner
  if (base <= 0) return 0
  const i = dealIndex(deal)
  const tilt = basis === "submarket" ? 0.97 + (i % 7) * 0.01 : 0.94 + (i % 9) * 0.01
  return base * tilt
}

/** Tours logged against a deal, newest first. Deals before the Touring stage have none. */
export function dealTours(deal: Deal): { message: string; name: string; timestamp: string }[] {
  if (deal.stage === "Inquiry") return []
  const place = [deal.floor, deal.space].filter(Boolean).join(", ") || deal.asset
  const m = dealMeta(deal)
  const done = deal.stage !== "Touring"
  const days = 10 + (idx(deal) % 20)
  return [{
    message: done ? `Tour completed at ${place} with ${m.lead}.` : `Tour scheduled at ${place} with ${m.lead}.`,
    name: "Tour",
    timestamp: done ? `${days}d ago` : `In ${3 + (idx(deal) % 9)}d`,
  }]
}

/** Stages where the file normally needs a document before it can move on. */
export const DOC_STAGES = ["LOI", "Legal", "Lease Out"]

export const DEAD_REASONS = [
  "Lost to a competing building", "Tenant changed requirements", "Budget or rent too high", "Tenant went dark", "Space not available", "Other",
]

/** People who can be mentioned in a deal comment. */
export const TEAM_MEMBERS = ["Sarah Chen", "Marcus Webb", "Priya Nair", "Dana Ruiz", "Eli Foster"]

/** Standardized company names for tenants that deals list under a shorter or informal name. */
const DEAL_STANDARDIZED_NAME: Record<string, string> = {
  "Amazon.com": "Amazon.com, Inc.",
  "TJ Maxx": "The TJX Companies, Inc.",
  "HomeGoods": "The TJX Companies, Inc.",
  "Marshalls": "The TJX Companies, Inc.",
  "Google LLC": "Alphabet Inc.",
  "Home Depot": "The Home Depot, Inc.",
  "Dick's Sporting Goods": "Dick's Sporting Goods, Inc.",
  "Goldman Sachs": "The Goldman Sachs Group, Inc.",
  "JPMorgan Chase": "JPMorgan Chase & Co.",
  "Wells Fargo": "Wells Fargo & Company",
  "Dunkin'": "Inspire Brands, Inc.",
  "Deloitte LLP": "Deloitte Touche Tohmatsu Limited",
  "PwC": "PricewaterhouseCoopers International Limited",
  "Ernst & Young": "Ernst & Young Global Limited",
  "KPMG": "KPMG International Limited",
  "Accenture": "Accenture plc",
  "Adobe Systems": "Adobe Inc.",
  "Twitter/X": "X Corp.",
  "Levi Strauss": "Levi Strauss & Co.",
  "Best Buy": "Best Buy Co., Inc.",
  "Nordstrom": "Nordstrom, Inc.",
  "Delta Air Lines": "Delta Air Lines, Inc.",
}

/** The standardized name for a deal's tenant, or null when it already matches. */
export function standardizedTenantName(tenant: string): string | null {
  const name = TENANT_PARENT[tenant] ?? DEAL_STANDARDIZED_NAME[tenant]
  return name && name !== tenant ? name : null
}
