// Page-specific mock data for the Market listings page: submarkets, building photos, chart series.
// Building photos reuse the office building image URLs the asset cards in App.tsx already use.

export const LISTINGS_AS_OF = "2026-12-18"

export const SUBMARKET_BY_BUILDING: Record<string, string> = {
  "vts-tower": "Midtown",
  "one-financial": "Downtown Providence",
  "empire-state": "Midtown South",
  "salesforce": "SoMa",
  "willis": "West Loop",
  "hudson-yards": "Hudson Yards",
  "one-wtc": "Downtown",
  "transamerica": "Financial District",
  "peachtree": "Downtown Atlanta",
  "union-square": "Central Business District",
  "200-berkeley": "Back Bay",
}

export const BUILDING_PHOTO: Record<string, string> = {
  "vts-tower": "https://images.unsplash.com/photo-1583009640887-eafd1a994d30?w=800&h=500&fit=crop&crop=center&auto=format",
  "one-financial": "https://images.unsplash.com/photo-1554435493-93422e8220c8?w=800&h=500&fit=crop&auto=format",
  "empire-state": "https://images.unsplash.com/photo-1499092346589-b9b6be3e94b2?w=800&h=500&fit=crop&auto=format",
  "salesforce": "https://images.unsplash.com/photo-1464938050520-ef2270bb8ce8?w=800&h=500&fit=crop&auto=format",
  "willis": "https://images.unsplash.com/photo-1487958449943-2429e8be8625?w=800&h=500&fit=crop&auto=format",
  "hudson-yards": "https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=800&h=500&fit=crop&auto=format",
  "one-wtc": "https://images.unsplash.com/photo-1518005020951-eccb494ad742?w=800&h=500&fit=crop&auto=format",
  "transamerica": "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=800&h=500&fit=crop&auto=format",
  "peachtree": "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800&h=500&fit=crop&auto=format",
  "union-square": "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&h=500&fit=crop&auto=format",
}

/** Spaces that are archived: their listings cannot be selected for sharing. */
export const ARCHIVED_SPACE_IDS: string[] = ["s04"]

export const SPACE_CONDITIONS = [
  "2nd generation", "Category A+", "Challenged", "Core and shell", "Floor and shell", "Pre-built",
  "Pre-existing", "Raw", "Turnkey", "Under construction", "White box",
]

// ── Performance chart ─────────────────────────────────────────────────────────

export type ChartRange = "14d" | "30d" | "13w" | "26w"

export const CHART_RANGES: { id: ChartRange; label: string }[] = [
  { id: "14d", label: "Last 14 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "13w", label: "Last 13 weeks" },
  { id: "26w", label: "Last 26 weeks" },
]

export interface ChartSeries {
  key: string
  label: string
  /** Chart color token index, 1 to 5. */
  color: 1 | 2 | 3 | 4 | 5
  /** Lower opacity steps keep more than five series apart on five chart tokens. */
  opacity: 1 | 0.6 | 0.35
}

export const ENGAGEMENT_SERIES: ChartSeries[] = [
  { key: "listingViews", label: "Listing views", color: 1, opacity: 1 },
  { key: "virtualTourViews", label: "Virtual tour views", color: 2, opacity: 1 },
  { key: "listingSaves", label: "Listing saves", color: 3, opacity: 1 },
  { key: "sharesFromListing", label: "Shares from listing page", color: 4, opacity: 1 },
  { key: "inquiries", label: "Inquiries", color: 5, opacity: 1 },
]

/** Drawn as a line over the bars. Its tooltip detail is personal links and email shares. */
export const LEASING_SHARES_SERIES: ChartSeries = { key: "leasingTeamShares", label: "Leasing team shares", color: 1, opacity: 0.6 }

export const CHANNEL_SERIES: ChartSeries[] = [
  { key: "organic", label: "Organic", color: 1, opacity: 1 },
  { key: "vtsMarketing", label: "VTS marketing", color: 2, opacity: 1 },
  { key: "leasingTeam", label: "Leasing team shares", color: 3, opacity: 1 },
  { key: "website", label: "Website", color: 4, opacity: 1 },
  { key: "microsite", label: "Microsite", color: 5, opacity: 1 },
  { key: "brochure", label: "Brochure", color: 1, opacity: 0.6 },
  { key: "email", label: "Email", color: 2, opacity: 0.6 },
  { key: "floorPlan", label: "Floor plan", color: 3, opacity: 0.6 },
  { key: "social", label: "Social", color: 4, opacity: 0.6 },
  { key: "agentsSociety", label: "Agents Society", color: 5, opacity: 0.6 },
  { key: "ads", label: "Ads", color: 1, opacity: 0.35 },
  { key: "other", label: "Other", color: 2, opacity: 0.35 },
]

export type ChartPoint = { label: string } & Record<string, number | string>

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

const labelFor = (daysAgo: number): string => {
  const d = new Date(`${LISTINGS_AS_OF}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - daysAgo)
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`
}

/** Deterministic pseudo-random value from 0 to max, stable across renders. */
const wave = (seriesIndex: number, pointIndex: number, max: number): number => {
  const x = Math.sin((seriesIndex + 1) * 12.9898 + (pointIndex + 1) * 78.233) * 43758.5453
  const frac = x - Math.floor(x)
  const weight = 0.25 + ((seriesIndex * 7) % 10) / 14
  return Math.round(frac * max * weight)
}

const pointCount = (range: ChartRange): number => ({ "14d": 14, "30d": 30, "13w": 13, "26w": 26 })[range]

/** Weekly ranges label the week beginning, daily ranges label each day. */
const labelsFor = (range: ChartRange): string[] => {
  const n = pointCount(range)
  const weekly = range === "13w" || range === "26w"
  return Array.from({ length: n }, (_, i) => labelFor((n - 1 - i) * (weekly ? 7 : 1)))
}

const buildSeries = (range: ChartRange, series: ChartSeries[], max: number): ChartPoint[] =>
  labelsFor(range).map((label, i) => {
    const point: ChartPoint = { label }
    series.forEach((s, si) => { point[s.key] = wave(si, i, max) })
    return point
  })

export const engagementData = (range: ChartRange): ChartPoint[] =>
  buildSeries(range, [...ENGAGEMENT_SERIES, LEASING_SHARES_SERIES], 120)

export const channelData = (range: ChartRange): ChartPoint[] => buildSeries(range, CHANNEL_SERIES, 120)

export const rangeIsWeekly = (range: ChartRange): boolean => range === "13w" || range === "26w"

// ── Source tracking ───────────────────────────────────────────────────────────

export const CHANNEL_TYPES = ["Website", "Email", "Floor plan", "Social", "Brochure", "LOI", "RFP", "Agents Society", "Ad", "Other"]

export const LINK_FORMATS: { id: string; label: string; description: string }[] = [
  { id: "formatted", label: "Formatted link", description: "Hyperlinked text for pasting into email." },
  { id: "plain", label: "Plain text", description: "For social posts, text messages and other places that don't support formatting." },
  { id: "url", label: "URL only", description: "For embedding or linking directly." },
]

export const LISTABLE_SPACE_TYPES = ["Office", "Retail", "Medical office", "Industrial", "Flex"]
