// Page-specific mock data for the Market buildings page: submarkets, edit details and the engagement chart series.
// Chart series are generated deterministically per building so the keyword filter can sum any subset.
import { listingsForBuilding } from "@/lib/market-data"

// ── Building details ──────────────────────────────────────────────────────────

export const BUILDING_SUBMARKET: Record<string, string> = {
  "vts-tower": "Midtown",
  "one-financial": "Downtown",
  "empire-state": "Midtown South",
  "salesforce": "South of Market",
  "willis": "West Loop",
  "hudson-yards": "Hudson Yards",
  "one-wtc": "Financial District",
  "transamerica": "Financial District",
  "peachtree": "Downtown",
  "union-square": "Central Business District",
  "200-berkeley": "Back Bay",
}

export interface MarketBuildingDetails {
  floors: number
  yearBuilt: number
  yearRenovated: number | null
  description: string
}

export const BUILDING_DETAILS: Record<string, MarketBuildingDetails> = {
  "vts-tower": { floors: 52, yearBuilt: 2017, yearRenovated: null, description: "Class A tower with full floor suites, a tenant lounge and direct transit access." },
  "one-financial": { floors: 36, yearBuilt: 1992, yearRenovated: 2021, description: "Downtown office tower with a renovated lobby and flexible suite sizes." },
  "empire-state": { floors: 102, yearBuilt: 1931, yearRenovated: 2012, description: "Landmark office building with prebuilt suites and a full service lobby." },
  "salesforce": { floors: 61, yearBuilt: 2018, yearRenovated: null, description: "High rise with panoramic views, fitness center and rooftop event space." },
  "willis": { floors: 110, yearBuilt: 1973, yearRenovated: 2019, description: "Large floor plates, conference center and indoor connections to transit." },
  "hudson-yards": { floors: 73, yearBuilt: 2019, yearRenovated: null, description: "Modern tower with column free floors and on site amenities." },
  "one-wtc": { floors: 104, yearBuilt: 2014, yearRenovated: null, description: "Modern high security office tower with efficient floor plates." },
  "transamerica": { floors: 48, yearBuilt: 1972, yearRenovated: 2020, description: "Iconic tower with renovated common areas and flexible suites." },
  "peachtree": { floors: 60, yearBuilt: 1992, yearRenovated: 2018, description: "Downtown campus with covered parking and a tenant portal." },
  "union-square": { floors: 56, yearBuilt: 1989, yearRenovated: 2016, description: "Central office tower with a fitness center and bike storage." },
  "200-berkeley": { floors: 26, yearBuilt: 1964, yearRenovated: 2022, description: "Boutique office building with refreshed suites and a rooftop deck." },
}

export function buildingContent(buildingId: string): { hasVideo: boolean; has3dTour: boolean } {
  const ls = listingsForBuilding(buildingId)
  return { hasVideo: ls.some(l => l.hasVideo), has3dTour: ls.some(l => l.has3dTour) }
}

// ── Time ranges and weeks ─────────────────────────────────────────────────────

export type TimeRange = "days14" | "days30" | "weeks13" | "weeks26"

export const TIME_RANGE_OPTIONS: { value: TimeRange; label: string; weeks: number }[] = [
  { value: "days14", label: "Last 14 days", weeks: 2 },
  { value: "days30", label: "Last 30 days", weeks: 5 },
  { value: "weeks13", label: "Last 13 weeks", weeks: 13 },
  { value: "weeks26", label: "Last 26 weeks", weeks: 26 },
]

const LAST_WEEK_START = Date.UTC(2026, 11, 14)
const WEEK_MS = 7 * 24 * 60 * 60 * 1000

function weekLabel(index: number, total: number): string {
  const d = new Date(LAST_WEEK_START - (total - 1 - index) * WEEK_MS)
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
}

// ── Deterministic noise ───────────────────────────────────────────────────────

function hash(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) }
  return (h >>> 0) / 4294967295
}

function amount(buildingId: string, key: string, week: number, base: number): number {
  const noise = 0.55 + hash(`${buildingId}|${key}|${week}`) * 0.9
  const size = 0.5 + hash(`${buildingId}|size`) * 1.1
  return Math.round(base * size * noise)
}

// ── Engagement types ──────────────────────────────────────────────────────────

export interface EngagementPoint {
  week: string
  pageViews: number
  tourViews: number
  saves: number
  teamShares: number
  personalLinks: number
}

export function engagementSeries(buildingIds: string[], weeks: number): EngagementPoint[] {
  return Array.from({ length: weeks }, (_, i) => {
    const w = 26 - weeks + i
    const point: EngagementPoint = { week: weekLabel(i, weeks), pageViews: 0, tourViews: 0, saves: 0, teamShares: 0, personalLinks: 0 }
    for (const id of buildingIds) {
      point.pageViews += amount(id, "views", w, 26)
      point.tourViews += amount(id, "tour", w, 7)
      point.saves += amount(id, "saves", w, 3)
      const links = amount(id, "links", w, 2)
      point.personalLinks += links
      point.teamShares += links + amount(id, "shares", w, 2)
    }
    return point
  })
}

// ── Channels ──────────────────────────────────────────────────────────────────

export interface ChannelPoint {
  week: string
  organic: number
  teamShares: number
  web: number
  microsite: number
  brochure: number
  email: number
  floorPlan: number
  social: number
  agentsSociety: number
  ad: number
  other: number
  // Sub rows shown in the tooltip only.
  marketplace: number
  seo: number
  personalLinks: number
  loi: number
  rfp: number
  otherSource: number
}

export function channelSeries(buildingIds: string[], weeks: number): ChannelPoint[] {
  return Array.from({ length: weeks }, (_, i) => {
    const w = 26 - weeks + i
    const p: ChannelPoint = {
      week: weekLabel(i, weeks), organic: 0, teamShares: 0, web: 0, microsite: 0, brochure: 0, email: 0, floorPlan: 0,
      social: 0, agentsSociety: 0, ad: 0, other: 0, marketplace: 0, seo: 0, personalLinks: 0, loi: 0, rfp: 0, otherSource: 0,
    }
    for (const id of buildingIds) {
      const marketplace = amount(id, "marketplace", w, 9)
      const seo = amount(id, "seo", w, 5)
      const links = amount(id, "links", w, 2)
      const loi = amount(id, "loi", w, 1)
      const rfp = amount(id, "rfp", w, 1)
      const otherSource = amount(id, "othersrc", w, 1)
      p.marketplace += marketplace
      p.seo += seo
      p.organic += marketplace + seo
      p.personalLinks += links
      p.teamShares += links + amount(id, "shares", w, 2)
      p.loi += loi
      p.rfp += rfp
      p.otherSource += otherSource
      p.other += loi + rfp + otherSource
      p.web += amount(id, "web", w, 6)
      p.microsite += amount(id, "microsite", w, 3)
      p.brochure += amount(id, "brochure", w, 2)
      p.email += amount(id, "email", w, 4)
      p.floorPlan += amount(id, "floorplan", w, 1)
      p.social += amount(id, "social", w, 2)
      p.agentsSociety += amount(id, "agents", w, 1)
      p.ad += amount(id, "ad", w, 2)
    }
    return p
  })
}
