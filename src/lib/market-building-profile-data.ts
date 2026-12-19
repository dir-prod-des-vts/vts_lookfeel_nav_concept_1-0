// Page-specific mock data for the Market building profile page (profile details, engagement series, channel previews).
// Shared Market records live in market-data.ts; nothing here edits them.

import { getBuilding } from "@/lib/market-data"

export type AnalyticsRange = "14d" | "30d" | "13w" | "26w"

export const ANALYTICS_RANGES: { value: AnalyticsRange; label: string }[] = [
  { value: "14d", label: "Last 14 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "13w", label: "Last 13 weeks" },
  { value: "26w", label: "Last 26 weeks" },
]

export const ENGAGEMENT_KEYS = ["views", "tourViews", "saves", "teamShares"] as const
export type EngagementKey = (typeof ENGAGEMENT_KEYS)[number]

export const CHANNEL_KEYS = ["organic", "teamShares", "website", "microsite", "brochure", "email", "floorPlan", "social", "agentsSociety", "ads", "other"] as const
export type ChannelKey = (typeof CHANNEL_KEYS)[number]

export interface AnalyticsPoint {
  label: string
  engagement: Record<EngagementKey, number>
  channels: Record<ChannelKey, number>
}

export interface BuildingProfileDetails {
  locality: string
  region: string
  postalCode: string
  streetAddress: string
  neighborhood: string
  crossStreets: string
  countryCode: "US" | "UK"
  floors: number
  rbaSf: number
  yearBuilt: number
  yearRenovated: number
  liveAt: string
  description: string
  notableTenants: string[]
  assetType: "office" | "retail"
  amenities: Record<string, boolean>
  passengerElevators: number
  serviceElevators: number
  elevatorPosition: "side" | "core"
  evChargingCount: number
  entranceCount: number
  leed: string
  wired: string
  micrositeType: "standard" | "custom"
}

const NEIGHBORHOODS: Record<string, string> = {
  "New York": "Midtown",
  Providence: "Downtown",
  "San Francisco": "Financial District",
  Chicago: "The Loop",
  Atlanta: "Downtown",
  Seattle: "Downtown",
  Boston: "Back Bay",
}

export const NEIGHBORHOOD_OPTIONS = ["Midtown", "Downtown", "Financial District", "The Loop", "Back Bay", "Hudson Yards", "Chelsea"]
export const NOTABLE_TENANT_OPTIONS = ["Harbor Legal LLP", "Northwind Capital", "Example Analytics", "Sample Health Partners", "Demo Media Group", "Placeholder Insurance", "Acme Consulting", "Fictional Ventures"]

export const AMENITY_GROUPS: { title: string; columns: 1 | 2; items: { key: string; label: string }[] }[] = [
  { title: "Lobby", columns: 1, items: [
    { key: "communalLobby", label: "Communal lobby space" }, { key: "lobbyAttendant", label: "Lobby attendant" },
    { key: "lobbyBeverage", label: "Lobby beverage" }, { key: "lobbyFood", label: "Lobby food" },
  ] },
  { title: "Elevator", columns: 1, items: [{ key: "controlledElevator", label: "Controlled elevator access" }] },
  { title: "Communal space", columns: 1, items: [
    { key: "wifi", label: "Common area WiFi" }, { key: "outdoor", label: "Communal outdoor space" }, { key: "roof", label: "Communal roof access" },
  ] },
  { title: "Additional space", columns: 2, items: [
    "Barber", "Bar", "Bike storage", "Break-out space", "Cafe", "Car wash", "Conference center", "Event space", "Fitness center", "Flex space",
    "Food service", "General store", "Locker rooms", "Messenger center", "Pharmacy", "Phone booths", "Private outdoor space", "Restaurant",
    "Shared pantry", "Showers", "Spa", "Storage", "Tenant lounge", "Urgent care or doctor onsite", "Yoga studio",
  ].map(label => ({ key: label, label })) },
  { title: "Miscellaneous", columns: 2, items: [
    "Furnished", "Loading dock", "Networking events", "Option to add ISP", "Pets allowed", "Tenant portal or app", "Turnstiles",
  ].map(label => ({ key: label, label })) },
  { title: "Parking and transportation", columns: 2, items: [
    "Covered parking", "Electric vehicle (EV) charging station", "Parking", "Parking garage", "Shuttle", "Transportation accessible", "Valet parking",
  ].map(label => ({ key: label, label })) },
  { title: "Security and access", columns: 2, items: [
    "24/7 access", "24/7 security", "CCTV", "Key card building entry", "Property manager on-site", "Touchless turnstile entry", "Key card space entry",
  ].map(label => ({ key: label, label })) },
]

const DEFAULT_ON = ["lobbyAttendant", "wifi", "Fitness center", "Cafe", "Bike storage", "Parking garage", "24/7 security", "Key card building entry", "Showers", "Tenant lounge"]

function seeded(seed: number) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const hash = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, 7)

export function getProfileDetails(buildingId: string): BuildingProfileDetails | undefined {
  const b = getBuilding(buildingId)
  if (!b) return undefined
  const rnd = seeded(hash(buildingId))
  const parts = b.address.split(",").map(p => p.trim())
  const [streetAddress, locality = b.market, regionZip = ""] = parts
  const [region = "", postalCode = ""] = regionZip.split(" ")
  return {
    locality,
    region,
    postalCode,
    streetAddress,
    neighborhood: NEIGHBORHOODS[b.market] ?? "Downtown",
    crossStreets: "",
    countryCode: "US",
    floors: 20 + Math.floor(rnd() * 60),
    rbaSf: 600_000 + Math.floor(rnd() * 1_400_000),
    yearBuilt: 1960 + Math.floor(rnd() * 55),
    yearRenovated: 2010 + Math.floor(rnd() * 14),
    liveAt: "2024-03-12",
    description: `${b.name} is a landmark office tower in ${b.market} with efficient floorplates, strong natural light and a full amenity program for tenants.`,
    notableTenants: ["Harbor Legal LLP", "Northwind Capital"],
    assetType: "office",
    amenities: Object.fromEntries(DEFAULT_ON.map(k => [k, true])),
    passengerElevators: 8 + Math.floor(rnd() * 10),
    serviceElevators: 2 + Math.floor(rnd() * 3),
    elevatorPosition: "core",
    evChargingCount: 6,
    entranceCount: 2,
    leed: "Gold",
    wired: "",
    micrositeType: "standard",
  }
}

/** Engagement and channel series for a building, deterministic per building and range. */
export function getAnalyticsSeries(buildingId: string, range: AnalyticsRange): AnalyticsPoint[] {
  const daily = range === "14d" || range === "30d"
  const count = range === "14d" ? 14 : range === "30d" ? 30 : range === "13w" ? 13 : 26
  const rnd = seeded(hash(buildingId) + count)
  const scale = daily ? 1 : 6
  const end = new Date(2026, 11, 18)
  const fmt = (d: Date) => d.toLocaleDateString("en-US", { day: "2-digit", month: "short" })
  return Array.from({ length: count }, (_, i) => {
    const back = count - 1 - i
    const start = new Date(end.getTime() - back * (daily ? 1 : 7) * 86_400_000)
    const stop = new Date(start.getTime() + 6 * 86_400_000)
    const n = (max: number) => Math.floor(rnd() * max * scale)
    const views = 10 + n(18)
    const teamShares = n(5)
    const channels: Record<ChannelKey, number> = {
      organic: Math.round(views * 0.4), teamShares, website: n(4), microsite: n(3), brochure: n(3), email: n(3),
      floorPlan: n(2), social: n(2), agentsSociety: n(1), ads: n(2), other: n(2),
    }
    return {
      label: daily ? fmt(start) : `${fmt(start)} - ${fmt(stop)}`,
      engagement: { views, tourViews: n(6), saves: n(4), teamShares },
      channels,
    }
  })
}

export interface ProfileVideo { id: string; name: string; hidden: boolean }
export const PROFILE_VIDEOS: ProfileVideo[] = [
  { id: "v1", name: "Building walkthrough.mp4", hidden: false },
  { id: "v2", name: "Lobby renovation.mp4", hidden: true },
]

export const TOUR_URL = "https://my.matterport.com/show/?m=abc123"
export const TOUR_DOMAINS = ["my.matterport.com", "app.walkthruit.com", "viewer.archilogic.com"]
