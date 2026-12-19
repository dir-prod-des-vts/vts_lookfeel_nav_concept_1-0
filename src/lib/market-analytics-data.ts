// Page-specific mock data for the Marketing analytics page: listing performance, company and industry views,
// email share leaderboards and the NYC engagement trends. Builds on the shared Market data so ids line up.
import { MARKET_LISTINGS, MARKET_CONTACTS, getBuilding, listingsForBuilding } from "@/lib/market-data"

// ── Listing performance ───────────────────────────────────────────────────────

export interface ListingPerformanceRow {
  id: string
  buildingName: string
  name: string
  daysOnMarket: number
  listedDate: string
  views: number
  tourViews: number
  inquiries: number
  saves: number
  listingShares: number
  emailShares: number
}

export const LISTING_PERFORMANCE: ListingPerformanceRow[] = MARKET_LISTINGS
  .filter(l => l.status === "on_market")
  .map((l, i) => {
    const listingShares = (i * 5 + 3) % 19
    const emailShares = (i * 7 + 2) % 23
    return {
      id: l.id,
      buildingName: l.buildingName,
      name: l.name,
      daysOnMarket: l.daysInStatus,
      listedDate: l.statusChangedAt.slice(0, 10),
      views: 120 + ((i * 37 + 11) % 17) * 61,
      tourViews: l.hasVideo || l.has3dTour ? 12 + ((i * 13) % 9) * 11 : (i * 3) % 7,
      inquiries: (i * 5) % 11,
      saves: 4 + ((i * 9) % 14) * 3,
      listingShares,
      emailShares,
    }
  })

// ── Company and industry views ────────────────────────────────────────────────

/** Weeks beginning Monday, 13 weeks ending the week of Dec 14, 2026. */
export const WEEK_LABELS: string[] = Array.from({ length: 13 }, (_, i) => {
  const start = new Date(Date.UTC(2026, 8, 21 + i * 7))
  const end = new Date(Date.UTC(2026, 8, 27 + i * 7))
  const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
  return `${fmt(start)} - ${fmt(end)}`
})

export const WEEK_TICKS: string[] = WEEK_LABELS.map(w => w.split(" - ")[0])

const WEEK_WEIGHTS = [3, 5, 4, 6, 7, 5, 8, 6, 9, 7, 6, 8, 10]

/** Splits a total across the 13 weeks, keeping the sum exact. */
function spread(total: number, seed: number): number[] {
  const weights = WEEK_WEIGHTS.map((_, i) => WEEK_WEIGHTS[(i + seed) % WEEK_WEIGHTS.length])
  const sum = weights.reduce((a, b) => a + b, 0)
  const parts = weights.map(w => Math.floor((total * w) / sum))
  let rest = total - parts.reduce((a, b) => a + b, 0)
  for (let i = parts.length - 1; rest > 0; i = (i - 1 + parts.length) % parts.length, rest--) parts[i] += 1
  return parts
}

export interface BuildingViews {
  buildingId: string
  buildingName: string
  locality: string
  views: number
  listings: { id: string; name: string; views: number }[]
  weekly: number[]
}

export interface CompanyViews {
  company: string
  industry: string
  views: number
  buildings: BuildingViews[]
  weekly: number[]
}

export interface IndustryViews {
  industry: string
  views: number
  companies: { company: string; views: number }[]
  buildings: BuildingViews[]
  weekly: number[]
}

export const REAL_ESTATE = "Real estate"

const COMPANY_SEEDS: { company: string; industry: string }[] = [
  { company: "Northbridge Capital", industry: "Financial services" },
  { company: "Harbor Legal LLP", industry: "Legal" },
  { company: "Summit Analytics", industry: "Technology" },
  { company: "Meridian Health", industry: "Healthcare" },
  { company: "Brightline Media", industry: "Media" },
  { company: "Crestview Realty Group", industry: REAL_ESTATE },
  { company: "Lakeshore Advisors", industry: "Financial services" },
  { company: "Cobalt Software", industry: "Technology" },
]

const LISTED_BUILDING_IDS = Array.from(new Set(
  MARKET_LISTINGS.filter(l => l.status === "on_market").map(l => l.buildingId),
))

function buildCompany(seed: { company: string; industry: string }, ci: number): CompanyViews {
  const count = Math.min(LISTED_BUILDING_IDS.length, 3 + (ci % 3))
  const buildings: BuildingViews[] = Array.from({ length: count }, (_, k) => {
    const buildingId = LISTED_BUILDING_IDS[(ci + k * 2) % LISTED_BUILDING_IDS.length]
    const onMarket = listingsForBuilding(buildingId).filter(l => l.status === "on_market").slice(0, 3)
    const listings = onMarket.map((l, li) => ({ id: l.id, name: l.name, views: 3 + ((ci * 7 + k * 5 + li * 3) % 9) * 2 }))
    const views = listings.reduce((s, l) => s + l.views, 0)
    return {
      buildingId,
      buildingName: getBuilding(buildingId)?.name ?? buildingId,
      locality: getBuilding(buildingId)?.market ?? "",
      views,
      listings,
      weekly: spread(views, ci + k),
    }
  })
  const views = buildings.reduce((s, b) => s + b.views, 0)
  const weekly = WEEK_LABELS.map((_, w) => buildings.reduce((s, b) => s + b.weekly[w], 0))
  return { ...seed, views, buildings, weekly }
}

const ALL_COMPANIES: CompanyViews[] = COMPANY_SEEDS.map(buildCompany).sort((a, b) => b.views - a.views)

export function companyViews(excludeRealEstate: boolean): CompanyViews[] {
  return ALL_COMPANIES.filter(c => !(excludeRealEstate && c.industry === REAL_ESTATE))
}

export function industryViews(excludeRealEstate: boolean): IndustryViews[] {
  const map = new Map<string, IndustryViews>()
  for (const c of companyViews(excludeRealEstate)) {
    const row = map.get(c.industry) ?? { industry: c.industry, views: 0, companies: [], buildings: [], weekly: WEEK_LABELS.map(() => 0) }
    row.views += c.views
    row.companies.push({ company: c.company, views: c.views })
    row.weekly = row.weekly.map((v, w) => v + c.weekly[w])
    for (const b of c.buildings) {
      const existing = row.buildings.find(x => x.buildingId === b.buildingId)
      if (existing) {
        existing.views += b.views
        for (const l of b.listings) {
          const el = existing.listings.find(x => x.id === l.id)
          if (el) el.views += l.views
          else existing.listings.push({ ...l })
        }
      } else {
        row.buildings.push({ ...b, listings: b.listings.map(l => ({ ...l })) })
      }
    }
    map.set(c.industry, row)
  }
  return Array.from(map.values())
    .map(r => ({ ...r, buildings: [...r.buildings].sort((a, b) => b.views - a.views) }))
    .sort((a, b) => b.views - a.views)
}

// ── Email share leaderboards ──────────────────────────────────────────────────

export interface EmailSenderRow { rank: number; email: string; count: number; recipients: number }
export interface ViewsGeneratedRow { rank: number; email: string; views: number }

export const EMAIL_SENDERS: EmailSenderRow[] = MARKET_CONTACTS
  .map((c, i) => ({ email: c.email, count: 48 - i * 4 - (i % 3), recipients: 132 - i * 11 - (i % 2) * 3 }))
  .map((r, i) => ({ rank: i + 1, ...r }))

export const VIEWS_GENERATED: ViewsGeneratedRow[] = MARKET_CONTACTS
  .map((c, i) => ({ email: c.email, views: 902 - i * 73 - (i % 4) * 9 }))
  .sort((a, b) => b.views - a.views)
  .map((r, i) => ({ rank: i + 1, ...r }))

// ── NYC engagement trends ─────────────────────────────────────────────────────

export const TREND_MONTHS = ["Jul 2026", "Aug 2026", "Sep 2026", "Oct 2026", "Nov 2026", "Dec 2026"]
export const TRENDS_UPDATED = "December 1, 2026"

export interface TrendMetric {
  /** Average monthly views per listing over the last 6 months. */
  views: number
  /** Same metric for the 6 months before. */
  before: number
  listings: number
  totalViews: number
}

export interface TrendRow {
  id: string
  label: string
  /** Neighborhoods shown in the row tooltip, when the row has them. */
  detail?: string
  nyc: TrendMetric
  mine: TrendMetric
  nycSeries: number[]
  mineSeries: number[]
}

const metric = (views: number, before: number, listings: number): TrendMetric => ({
  views, before, listings, totalViews: Math.round(views * listings * 6),
})

function row(id: string, label: string, nyc: [number, number, number], mine: [number, number, number], detail?: string): TrendRow {
  const curve = (avg: number, bias: number) =>
    [-0.12, -0.05, 0.02, 0.08, -0.03, 0.1].map((d, i) => Math.round(avg * (1 + d + bias * i * 0.01) * 10) / 10)
  return {
    id, label, detail,
    nyc: metric(...nyc), mine: metric(...mine),
    nycSeries: curve(nyc[0], 1), mineSeries: curve(mine[0], -1),
  }
}

export const TREND_OVERALL: TrendRow = row("overall", "New York City overall", [12.4, 11.0, 842], [15.2, 16.1, 6])

export const SUBMARKET_OPTIONS = ["All", "Downtown", "Midtown", "Midtown South"]
export const CONDITION_OPTIONS = ["All", "Pre-existing", "Pre-built", "Other"]
export const SIZE_OPTIONS = ["All", "0 - 10,000", "10,001 - 25,000", "25,001 - 50,000"]

export const SUBMARKET_TRENDS: TrendRow[] = [
  row("Midtown South", "Midtown South", [10.8, 9.9, 214], [13.1, 12.4, 2], "Chelsea, East Village, Flatiron, Gramercy, Greenwich Village, Hudson Square, NoHo, SoHo"),
  row("Midtown", "Midtown", [13.9, 12.6, 468], [16.4, 17.9, 3], "Columbus Circle, Grand Central, Hudson Yards, Midtown East, Penn Station, Times Square"),
  row("Downtown", "Downtown", [9.6, 10.2, 160], [11.7, 0, 1], "Battery Park City, Financial District, Tribeca, World Trade Center"),
]

export const CONDITION_TRENDS: TrendRow[] = [
  row("Pre-existing", "Pre-existing", [11.2, 10.4, 391], [14.3, 14.8, 3], "Spaces with an existing build out"),
  row("Pre-built", "Pre-built", [14.6, 13.1, 276], [17.2, 15.5, 2], "Spaces with a turnkey build out ready to occupy"),
  row("Other", "Other", [10.1, 10.1, 175], [12.0, 13.4, 1]),
]

export const SIZE_TRENDS: TrendRow[] = [
  row("0 - 10,000", "0 - 10,000", [15.3, 13.8, 402], [18.1, 16.2, 2]),
  row("10,001 - 25,000", "10,001 - 25,000", [12.1, 12.5, 301], [14.2, 14.9, 3]),
  row("25,001 - 50,000", "25,001 - 50,000", [8.7, 7.6, 139], [10.3, 9.9, 1]),
]
