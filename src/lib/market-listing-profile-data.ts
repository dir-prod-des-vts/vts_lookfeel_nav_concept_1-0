// Page-specific mock data for the Market listing profile (analytics series, sharing options, media, edit form defaults).
// Everything is derived deterministically from the listing id so the page is stable between renders.
import type { MarketListing } from "@/lib/market-data"

// ── Helpers ───────────────────────────────────────────────────────────────────

function seedOf(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 9973
  return h
}

/** Deterministic pseudo-random number in [0, 1) for a seed and a slot. */
function rand(seed: number, slot: number): number {
  const x = Math.sin(seed * 12.9898 + slot * 78.233) * 43758.5453
  return x - Math.floor(x)
}

const AS_OF = new Date(2026, 11, 14)

function weekLabel(weeksAgo: number): string {
  const d = new Date(AS_OF.getTime() - weeksAgo * 7 * 86_400_000)
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

// ── Analytics: companies viewing by industry ──────────────────────────────────

export const INDUSTRIES = ["Financial services", "Technology", "Legal", "Healthcare", "Real estate"] as const
export type Industry = (typeof INDUSTRIES)[number]

export interface IndustryWeek {
  week: string
  "Financial services": number
  Technology: number
  Legal: number
  Healthcare: number
  "Real estate": number
}

export function industrySeries(listingId: string): IndustryWeek[] {
  const s = seedOf(listingId)
  return Array.from({ length: 13 }, (_, i) => {
    const row: IndustryWeek = { week: weekLabel(12 - i), "Financial services": 0, Technology: 0, Legal: 0, Healthcare: 0, "Real estate": 0 }
    INDUSTRIES.forEach((ind, k) => {
      const base = [5, 4, 3, 2, 1][k]
      row[ind] = Math.round(base + rand(s, i * 7 + k) * base * 1.5)
    })
    return row
  })
}

// ── Analytics: listing engagement ─────────────────────────────────────────────

export const TIME_RANGES = [
  { value: "14d", label: "Last 14 days", weeks: 2 },
  { value: "30d", label: "Last 30 days", weeks: 4 },
  { value: "90d", label: "Last 90 days", weeks: 13 },
  { value: "180d", label: "Last 180 days", weeks: 26 },
  { value: "13w", label: "Last 13 weeks", weeks: 13 },
  { value: "26w", label: "Last 26 weeks", weeks: 26 },
] as const

export const ENGAGEMENT_DATASETS = [
  "Listing views", "Listing saves", "Shares from listing page", "Virtual tour views", "Video plays",
  "Leasing team shares", "Personal links", "Email shares", "Inquiries",
] as const

export const CHANNEL_DATASETS = [
  "Leasing team shares", "Brochure", "Email", "Floor plan", "Website", "Microsite",
  "Social", "Other", "Agents Society", "Ads", "VTS marketing", "Organic",
] as const

export const CHANNEL_SUB_DATA = ["Email shares", "Personal links", "Copy URL", "Tourbook"] as const

export type EngagementRow = { week: string } & Record<string, number | string>

export function engagementSeries(listingId: string, datasets: readonly string[], weeks: number): EngagementRow[] {
  const s = seedOf(listingId)
  return Array.from({ length: weeks }, (_, i) => {
    const row: EngagementRow = { week: weekLabel(weeks - 1 - i) }
    datasets.forEach((name, k) => {
      const base = Math.max(1, 24 - k * 2)
      row[name] = Math.round(base * (0.5 + rand(s, i * 13 + k)))
    })
    return row
  })
}

// ── Sharing ───────────────────────────────────────────────────────────────────

export const CHANNEL_TYPES = [
  { value: "web", label: "Website" },
  { value: "email", label: "Email" },
  { value: "floorplan", label: "Floor plan" },
  { value: "social", label: "Social" },
  { value: "brochure", label: "Brochure" },
  { value: "loi", label: "LOI" },
  { value: "rfp", label: "RFP" },
  { value: "agents_society", label: "Agents Society" },
  { value: "ad", label: "Ad" },
  { value: "other", label: "Other" },
] as const

export function trackingLink(listingId: string, medium: string, content: string): string {
  const q = content === "listing" ? "" : `&content=${content}`
  return `https://marketplace.example.com/listings/${seedOf(listingId) + 48000}?utm_medium=${medium}&utm_source=vts${q}`
}

// ── Media ─────────────────────────────────────────────────────────────────────

export const ROOM_AREAS = [
  "Balcony", "Bathroom", "Breakout area", "Call room", "Copy room", "Game room lounge",
  "Kitchen", "Main area", "Reception area", "Room", "Server room", "Storage room",
] as const

export interface MediaItem {
  id: string
  filename: string
  uploadedAt: string
  hidden: boolean
  area?: string
}

const PHOTO_NAMES = ["lobby", "reception", "main-area", "kitchen", "corner-office", "conference", "skyline-view", "breakout"]

export function photosFor(listing: MarketListing): MediaItem[] {
  const count = Math.min(listing.photoCount, 8)
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    filename: `${PHOTO_NAMES[i % PHOTO_NAMES.length]}.jpg`,
    uploadedAt: "Mar 14, 2026",
    hidden: i >= 6,
    area: i % 3 === 0 ? ROOM_AREAS[7] : undefined,
  }))
}

export function videosFor(listing: MarketListing): MediaItem[] {
  return listing.hasVideo ? [{ id: "v0", filename: "walkthrough.mp4", uploadedAt: "Mar 20, 2026", hidden: false }] : []
}

export function floorPlansFor(listing: MarketListing): MediaItem[] {
  return listing.hasFloorPlan ? [{ id: "f0", filename: "floor-plan.pdf", uploadedAt: "Mar 14, 2026", hidden: false }] : []
}

export const TOUR_DOMAINS = ["my.matterport.com", "layout.fastoffice.com", "viewer.archilogic.com", "app.walkthruit.com", "vts.walkthruit.com"] as const

// ── Edit form ─────────────────────────────────────────────────────────────────

export const FLOOR_COMPOSITIONS = [
  { value: "entire", label: "Entire" },
  { value: "partial", label: "Partial" },
]
export const SUITE_DESIGNATORS = [
  { value: "none", label: "(None)" },
  { value: "building", label: "Building" },
  { value: "room", label: "Room" },
  { value: "space", label: "Space" },
  { value: "suite", label: "Suite" },
  { value: "unit", label: "Unit" },
]
export const AVAILABILITY_TYPES = [
  { value: "available_now", label: "Available now" },
  { value: "specified", label: "Specified" },
  { value: "not_available", label: "Not available" },
]
export const LEASE_TYPES = [
  { value: "direct", label: "Direct" },
  { value: "flex", label: "Flex" },
  { value: "sublease", label: "Sublease" },
]
export const SPACE_CONDITIONS = [
  { value: "Turnkey", label: "Turnkey" },
  { value: "Spec suite", label: "Spec suite" },
  { value: "White box", label: "White box" },
  { value: "Category A+", label: "Category A+" },
  { value: "Shell", label: "Shell" },
]
export const FURNISHED_OPTIONS = [
  { value: "Yes", label: "Yes" },
  { value: "Partial", label: "Partial" },
  { value: "No", label: "No" },
]
export const YES_NO = [
  { value: "Yes", label: "Yes" },
  { value: "No", label: "No" },
]

export interface EditForm {
  floorComposition: string
  displayFloorName: string
  suiteDesignator: string
  displaySuiteName: string
  listingSize: string
  minimumDivisible: string
  maximumContiguous: string
  estimatedCapacity: string
  availabilityType: string
  availabilityDate: string
  removeListing: boolean
  leaseType: string
  spaceCondition: string
  furnished: string
  passengerElevators: string
  serviceElevators: string
  breakOutSpace: string
  phoneBooths: string
  keyCardEntry: string
  privateOutdoor: string
  sharedPantry: string
  slabWhole: string
  slabRemainder: string
  ceilingWhole: string
  ceilingRemainder: string
  description: string
  tourUrl: string
  // Asking rent
  priceVisible: boolean
  minYears: string
  maxYears: string
  sameRent: string
  singleRent: string
  rents: Record<string, string>
}

export function editFormFor(listing: MarketListing): EditForm {
  const dateIso = listing.availability === "now" ? "" : listing.availability
  return {
    floorComposition: listing.floorComposition,
    displayFloorName: listing.floor,
    suiteDesignator: "suite",
    displaySuiteName: listing.suite,
    listingSize: String(listing.sizeSf),
    minimumDivisible: String(listing.minimumDivisibleSf),
    maximumContiguous: String(listing.maximumContiguousSf),
    estimatedCapacity: String(Math.round(listing.sizeSf / 150)),
    availabilityType: listing.availability === "now" ? "available_now" : "specified",
    availabilityDate: dateIso,
    removeListing: false,
    leaseType: "direct",
    spaceCondition: listing.condition ?? "",
    furnished: "Partial",
    passengerElevators: "6",
    serviceElevators: "2",
    breakOutSpace: "Yes",
    phoneBooths: "No",
    keyCardEntry: "Yes",
    privateOutdoor: "No",
    sharedPantry: "Yes",
    slabWhole: "14",
    slabRemainder: "2",
    ceilingWhole: "10",
    ceilingRemainder: "0",
    description: "Corner suite with skyline views.",
    tourUrl: listing.has3dTour ? "https://my.matterport.com/show/?m=abc123" : "",
    priceVisible: listing.askingRent !== null,
    minYears: listing.askingRent !== null ? "3" : "",
    maxYears: listing.askingRent !== null ? "10" : "",
    sameRent: "",
    singleRent: "",
    rents: listing.askingRent !== null
      ? { "3": String(listing.askingRent), "4": String(listing.askingRent + 2), "5": String(listing.askingRent + 4) }
      : {},
  }
}

export const YEAR_OPTIONS = Array.from({ length: 20 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))

export const CONTENT_TERMS =
  "VTS does not permit the use of infringing materials on its services. By uploading material into this service you agree and represent to VTS that you have all necessary rights to use that material in connection with VTS."
