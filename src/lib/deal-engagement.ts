// Sample market engagement for a deal's building: who looked at its listings, and how often.
// Deterministic per deal, so the same deal always shows the same companies and counts.
import type { Deal } from "@/components/deals-page"
import { ASSET_ATTRS } from "@/lib/asset-attrs"
import { industryOf } from "@/lib/deal-meta"

export type EngagementRange = "days14" | "days30" | "weeks13" | "weeks26"
export const ENGAGEMENT_RANGES: { value: EngagementRange; label: string; days: number }[] = [
  { value: "days14", label: "Last 14 days", days: 14 },
  { value: "days30", label: "Last 30 days", days: 30 },
  { value: "weeks13", label: "Last 13 weeks", days: 91 },
  { value: "weeks26", label: "Last 26 weeks", days: 182 },
]

/** The prototype's "now", so dates do not drift between renders. */
const NOW = new Date("2026-12-14T17:00:00")

const POOL = [
  { company: "Northbridge Capital", industry: "Financial services" },
  { company: "Harbor Legal LLP", industry: "Legal" },
  { company: "Summit Analytics", industry: "Technology" },
  { company: "Meridian Health", industry: "Healthcare" },
  { company: "Brightline Media", industry: "Media" },
  { company: "Crestview Realty Group", industry: "Real estate" },
  { company: "Lakeshore Advisors", industry: "Financial services" },
  { company: "Cobalt Software", industry: "Technology" },
  { company: "Alder and Finch", industry: "Professional services" },
  { company: "Ridgeway Logistics", industry: "Logistics" },
]

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 11)

export type CompanyEngagement = {
  company: string
  industry: string
  isDealTenant: boolean
  listingViews: number
  buildingViews: number
  total: number
  /** ISO date time of the latest view. */
  lastViewed: string
}

export type ListingRow = { id: string; name: string; sizeSf: number; status: "on_market" | "unlisted" }

export function dealBuilding(deal: Deal) {
  const a = ASSET_ATTRS[deal.asset]
  const early = ["Inquiry", "Touring", "Proposal"].includes(deal.stage)
  const place = a ? (a.submarket ? `${a.market} | ${a.submarket}` : a.market) : ""
  const listings: ListingRow[] = [{
    id: `${deal.id}-listing`,
    name: [deal.floor, deal.space].filter(Boolean).join(", ") || deal.asset,
    sizeSf: deal.sf,
    status: early ? "on_market" : "unlisted",
  }]
  return { name: deal.asset, place, listings }
}

export function dealCompanies(deal: Deal, undisclosed: boolean, range: EngagementRange): CompanyEngagement[] {
  const days = ENGAGEMENT_RANGES.find(r => r.value === range)?.days ?? 91
  const pool = [
    ...(undisclosed ? [] : [{ company: deal.tenant, industry: industryOf(deal.tenant) ?? "Other", isDealTenant: true }]),
    ...POOL.map(p => ({ ...p, isDealTenant: false })),
  ]
  return pool.flatMap((p, i) => {
    const h = hash(deal.id + p.company)
    const daysAgo = p.isDealTenant ? 1 + (h % 12) : 1 + ((h >>> 2) % 170)
    if (daysAgo > days) return []
    const scale = Math.min(1, days / 182)
    const listingViews = Math.max(1, Math.round((3 + (h % 14)) * scale))
    const buildingViews = Math.max(1, Math.round((2 + ((h >>> 4) % 11)) * scale))
    const when = new Date(NOW)
    when.setDate(when.getDate() - daysAgo)
    when.setHours(8 + ((h >>> 6) % 10), (h >>> 3) % 60, 0, 0)
    return [{ ...p, listingViews, buildingViews, total: listingViews + buildingViews, lastViewed: when.toISOString(), _i: i }]
  }).map(({ _i: _unused, ...c }) => c)
}

export type WeeklyPoint = { week: string; views: number }
export type EngagementBreakdown = { pageViews: number; tourViews: number; imageViews: number; floorplanViews: number; weekly: WeeklyPoint[] }

/** Page views by week for one company, plus the other engagement totals. */
export function companyBreakdown(deal: Deal, c: CompanyEngagement, range: EngagementRange): EngagementBreakdown {
  const days = ENGAGEMENT_RANGES.find(r => r.value === range)?.days ?? 91
  const weeks = Math.max(2, Math.ceil(days / 7))
  const h = hash(deal.id + c.company)
  const weights = Array.from({ length: weeks }, (_, w) => 1 + ((h >>> (w % 9)) + w * 3) % 5)
  const sum = weights.reduce((a, b) => a + b, 0)
  const counts = weights.map(w => Math.floor((c.total * w) / sum))
  let rest = c.total - counts.reduce((a, b) => a + b, 0)
  for (let w = weeks - 1; rest > 0; w = (w - 1 + weeks) % weeks, rest--) counts[w] += 1
  const end = new Date(NOW)
  const weekly = counts.map((views, w) => {
    const d = new Date(end)
    d.setDate(d.getDate() - (weeks - 1 - w) * 7)
    return { week: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }), views }
  })
  return {
    pageViews: c.total,
    tourViews: Math.round(c.listingViews * 0.3),
    imageViews: Math.round(c.listingViews * 1.6),
    floorplanViews: Math.round(c.listingViews * 0.5),
    weekly,
  }
}
