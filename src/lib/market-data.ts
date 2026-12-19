// Shared mock data for the Market section (listings, buildings, tourbooks, shares, inquiries).
// Listings are derived from the same spaces the Spaces page uses (BASE_SPACES) so both stay consistent.
// Records link by id: shares and tourbooks hold listing ids, inquiries hold a listing id and a building id.
import { BASE_SPACES } from "@/lib/spaces-data"

// ── Types ─────────────────────────────────────────────────────────────────────

export type MarketListingStatus = "on_market" | "ready_for_approval" | "unlisted" | "off_market"
export type MarketChannel = "marketplace" | "brochure" | "website" | "microsite"
export type MarketChannelStatus = "live" | "inactive" | "onboarding" | "ready_for_approval"
export type MarketBuildingStatus = "live" | "onboarding" | "ready_for_approval"
export type MarketSpaceType = "Office" | "Retail" | "Medical office" | "Industrial" | "Flex"

export interface MarketContact {
  id: string
  name: string
  email: string
  title: string
}

export interface MarketListing {
  id: string
  spaceId: string
  buildingId: string
  buildingName: string
  market: string
  name: string
  floor: string
  suite: string
  floorComposition: "entire" | "partial"
  sizeSf: number
  minimumDivisibleSf: number
  maximumContiguousSf: number
  spaceType: MarketSpaceType
  condition: string | null
  /** ISO date, or "now" when the space is available immediately. */
  availability: string
  /** Display label, for example "Avail. now" or "Avail. Jan 1, 2027". */
  availabilityLabel: string
  status: MarketListingStatus
  statusChangedAt: string
  daysInStatus: number
  askingRent: number | null
  photoCount: number
  hasVideo: boolean
  has3dTour: boolean
  hasFloorPlan: boolean
  /** True when required listing data is missing (shows a data issue indicator). */
  dataIssue: boolean
  listableOnMarket: boolean
  contactIds: string[]
}

export interface MarketChannelStatuses {
  marketplace: MarketChannelStatus
  brochure: MarketChannelStatus
  website: MarketChannelStatus
  microsite: MarketChannelStatus
}

export interface MarketBuilding {
  id: string
  name: string
  address: string
  market: string
  status: MarketBuildingStatus
  channels: MarketChannelStatuses
  onMarketCount: number
  needsReviewCount: number
  unlistedCount: number
  /** Total size of all on market listings, in SF. */
  availableSizeSf: number
  contactIds: string[]
}

export type MarketTourbookStatus = "shared" | "not_shared"

export interface MarketTourbook {
  id: string
  name: string
  listingIds: string[]
  createdAt: string
  updatedAt: string
  status: MarketTourbookStatus
  views: number
  createdBy: string
}

export interface MarketShareBuilding {
  buildingId: string
  listingIds: string[]
  /** False for emails that mention a building with no live listing. */
  listed: boolean
}

export interface MarketShareEngagement {
  views: number
  virtualTourPlays: number
  saves: number
  marketplaceShares: number
}

export interface MarketShareRecipient {
  name?: string
  email: string
  company?: string
}

export interface MarketShare {
  id: string
  type: "personal_link" | "email"
  /** Requirement name for personal links, subject line for emails. */
  title: string
  createdAt: string
  createdBy: string
  recipients: MarketShareRecipient[]
  buildings: MarketShareBuilding[]
  engagement: MarketShareEngagement
  hasDeal: boolean
}

export interface MarketInquirySender {
  name: string
  title: string
  company: string
  email: string
  phone: string
  openDealCount: number
  closedDealCount: number
}

export interface MarketInquiry {
  id: string
  sentAt: string
  kind: "marketplace" | "microsite"
  message: string
  archived: boolean
  listingId: string
  buildingId: string
  sender: MarketInquirySender
  recipientEmails: string[]
}

// ── Contacts ──────────────────────────────────────────────────────────────────

export const MARKET_CONTACTS: MarketContact[] = [
  { id: "c01", name: "Alex Morgan",   email: "alex.morgan@example.com",   title: "Leasing director" },
  { id: "c02", name: "Sam Rivera",    email: "sam.rivera@example.com",    title: "Senior leasing agent" },
  { id: "c03", name: "Jordan Avery",  email: "jordan.avery@example.com",  title: "Leasing manager" },
  { id: "c04", name: "Casey Brooks",  email: "casey.brooks@example.com",  title: "Marketing manager" },
  { id: "c05", name: "Taylor Quinn",  email: "taylor.quinn@example.com",  title: "Leasing associate" },
  { id: "c06", name: "Riley Hayes",   email: "riley.hayes@example.com",   title: "Asset manager" },
  { id: "c07", name: "Morgan Ellis",  email: "morgan.ellis@example.com",  title: "Leasing agent" },
  { id: "c08", name: "Jamie Foster",  email: "jamie.foster@example.com",  title: "Property manager" },
  { id: "c09", name: "Drew Parker",   email: "drew.parker@example.com",   title: "Leasing associate" },
  { id: "c10", name: "Avery Collins", email: "avery.collins@example.com", title: "Senior leasing agent" },
]

const CONTACT_BY_ID = new Map(MARKET_CONTACTS.map(c => [c.id, c]))
export const getContact = (id: string): MarketContact | undefined => CONTACT_BY_ID.get(id)

const pickContacts = (seed: number, count: number): string[] =>
  Array.from({ length: count }, (_, i) => MARKET_CONTACTS[(seed + i * 3) % MARKET_CONTACTS.length].id)

// ── Source buildings (office assets only; names copied from ASSETS in App.tsx) ──

const SOURCE_BUILDINGS = [
  { id: "vts-tower",     name: "VTS Tower Headquarters", address: "114 West 41st Street, New York, NY 10036",   market: "New York" },
  { id: "one-financial", name: "One Financial Plaza",    address: "1 Financial Plaza, Providence, RI 02903",    market: "Providence" },
  { id: "empire-state",  name: "Empire State Building",  address: "350 5th Ave, New York, NY 10118",            market: "New York" },
  { id: "salesforce",    name: "Salesforce Tower",       address: "415 Mission St, San Francisco, CA 94105",    market: "San Francisco" },
  { id: "willis",        name: "Willis Tower",           address: "233 S Wacker Dr, Chicago, IL 60606",         market: "Chicago" },
  { id: "hudson-yards",  name: "30 Hudson Yards",        address: "30 Hudson Yards, New York, NY 10001",        market: "New York" },
  { id: "one-wtc",       name: "One World Trade Center", address: "285 Fulton St, New York, NY 10007",          market: "New York" },
  { id: "transamerica",  name: "Transamerica Pyramid",   address: "600 Montgomery St, San Francisco, CA 94111", market: "San Francisco" },
  { id: "peachtree",     name: "One Peachtree Center",   address: "303 Peachtree St NE, Atlanta, GA 30308",     market: "Atlanta" },
  { id: "union-square",  name: "Two Union Square",       address: "601 Union St, Seattle, WA 98101",            market: "Seattle" },
  { id: "200-berkeley",  name: "200 Berkeley Street",    address: "200 Berkeley St, Boston, MA 02116",          market: "Boston" },
] as const

const BUILDING_ID_BY_NAME = new Map<string, string>(SOURCE_BUILDINGS.map(b => [b.name, b.id]))
const BUILDING_INFO_BY_ID = new Map<string, (typeof SOURCE_BUILDINGS)[number]>(SOURCE_BUILDINGS.map(b => [b.id, b]))

// ── Listings ──────────────────────────────────────────────────────────────────

interface ListingSeed {
  spaceId: string
  status: MarketListingStatus
  days: number
  photos: number
  video?: boolean
  tour?: boolean
  floorPlan?: boolean
  issue?: boolean
  spaceType?: MarketSpaceType
  composition?: "entire" | "partial"
  minDivisible?: number
}

/** Which Spaces page rows become market listings, and in which state. Spaces not listed here are not in Market. */
const LISTING_SEEDS: ListingSeed[] = [
  // On market (13)
  { spaceId: "s01", status: "on_market", days: 172, photos: 14, video: true,  tour: true,  floorPlan: true, composition: "entire", minDivisible: 6000 },
  { spaceId: "s02", status: "on_market", days: 256, photos: 9,  video: false, tour: false, floorPlan: true, minDivisible: 4000 },
  { spaceId: "s03", status: "on_market", days: 200, photos: 18, video: true,  tour: true,  floorPlan: true, composition: "entire", minDivisible: 5000 },
  { spaceId: "s04", status: "on_market", days: 320, photos: 6,  video: false, tour: false, floorPlan: false, issue: true },
  { spaceId: "s05", status: "on_market", days: 291, photos: 1,  video: false, tour: false, floorPlan: false, issue: true },
  { spaceId: "s07", status: "on_market", days: 166, photos: 11, video: true,  tour: false, floorPlan: true },
  { spaceId: "s08", status: "on_market", days: 292, photos: 22, video: true,  tour: true,  floorPlan: true, composition: "entire", minDivisible: 8500 },
  { spaceId: "s09", status: "on_market", days: 308, photos: 16, video: false, tour: true,  floorPlan: true },
  { spaceId: "s10", status: "on_market", days: 212, photos: 12, video: true,  tour: false, floorPlan: true, minDivisible: 7000 },
  { spaceId: "s11", status: "on_market", days: 3,   photos: 20, video: true,  tour: true,  floorPlan: true, composition: "entire", minDivisible: 8000 },
  { spaceId: "s12", status: "on_market", days: 0,   photos: 8,  video: false, tour: false, floorPlan: false, composition: "entire", minDivisible: 15000 },
  { spaceId: "m01", status: "on_market", days: 41,  photos: 13, video: true,  tour: false, floorPlan: true, composition: "entire" },
  { spaceId: "m02", status: "on_market", days: 87,  photos: 7,  video: false, tour: false, floorPlan: true, issue: true },
  // Needs review (5)
  { spaceId: "s06", status: "ready_for_approval", days: 56, photos: 5,  floorPlan: false, issue: true },
  { spaceId: "s13", status: "ready_for_approval", days: 170, photos: 10, video: true, floorPlan: true },
  { spaceId: "s14", status: "ready_for_approval", days: 2,   photos: 15, video: false, tour: true, floorPlan: true, composition: "entire" },
  { spaceId: "m03", status: "ready_for_approval", days: 9,   photos: 4,  floorPlan: false, composition: "partial" },
  { spaceId: "m04", status: "ready_for_approval", days: 14,  photos: 12, video: true, floorPlan: true, composition: "entire" },
  // Unlisted (5)
  { spaceId: "s15", status: "unlisted", days: 120, photos: 0 },
  { spaceId: "s17", status: "unlisted", days: 90,  photos: 0 },
  { spaceId: "s21", status: "unlisted", days: 365, photos: 0 },
  { spaceId: "s22", status: "unlisted", days: 365, photos: 0 },
  { spaceId: "m05", status: "unlisted", days: 33,  photos: 0, spaceType: "Medical office" },
]

/** Extra vacant suites for office assets that have no available space in the Spaces data yet. */
const EXTRA_SPACES = [
  { id: "m01", asset: "Willis Tower",          floor: "Floor 38", space: "Suite 3800", sf: 26500, availability: "Immediate",    askingRent: 58.0, condition: "Turnkey" },
  { id: "m02", asset: "Transamerica Pyramid",  floor: "Floor 12", space: "Suite 1200", sf: 9800,  availability: "Mar 1, 2027",  askingRent: 91.0, condition: "Category A+" },
  { id: "m03", asset: "30 Hudson Yards",       floor: "Floor 44", space: "Suite 4400", sf: 21000, availability: "Immediate",    askingRent: 112.0, condition: "White box" },
  { id: "m04", asset: "30 Hudson Yards",       floor: "Floor 52", space: "Full Floor", sf: 38400, availability: "Jul 1, 2027",  askingRent: 118.0, condition: "Spec suite" },
  { id: "m05", asset: "One Peachtree Center",  floor: "Floor 6",  space: "Suite 0600", sf: 5400,  availability: "Immediate",    askingRent: null,  condition: null },
] as const

interface SourceSpace {
  id: string
  asset: string
  floor: string
  space: string
  sf: number
  listingSf?: number | null
  availability: string
  askingRent: number | null
  condition: string | null
}

const SOURCE_SPACES = new Map<string, SourceSpace>([
  ...BASE_SPACES.map(s => [s.id, s as SourceSpace] as const),
  ...EXTRA_SPACES.map(s => [s.id, s as SourceSpace] as const),
])

const addDays = (iso: string, delta: number): string => {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + delta)
  return d.toISOString().slice(0, 10)
}

const AS_OF = "2026-12-18"

const toAvailability = (raw: string): { availability: string; label: string } => {
  if (/^immediate/i.test(raw)) return { availability: "now", label: "Avail. now" }
  const parsed = new Date(`${raw} 12:00:00 UTC`)
  const iso = Number.isNaN(parsed.getTime()) ? "now" : parsed.toISOString().slice(0, 10)
  return { availability: iso, label: `Avail. ${raw}` }
}

const buildListing = (seed: ListingSeed, index: number): MarketListing => {
  const s = SOURCE_SPACES.get(seed.spaceId)
  if (!s) throw new Error(`Unknown space ${seed.spaceId}`)
  const buildingId = BUILDING_ID_BY_NAME.get(s.asset) ?? "vts-tower"
  const info = BUILDING_INFO_BY_ID.get(buildingId)
  const sizeSf = s.listingSf ?? s.sf
  const composition = seed.composition ?? "partial"
  const avail = toAvailability(s.availability)
  const floorNum = s.floor.replace(/\D/g, "")
  const suite = s.space.replace(/^Suite\s+/i, "")
  const name = composition === "entire" && floorNum ? `Entire floor ${floorNum}` : s.space
  return {
    id: `lst_${seed.spaceId}`,
    spaceId: seed.spaceId,
    buildingId,
    buildingName: s.asset,
    market: info?.market ?? "New York",
    name,
    floor: floorNum,
    suite,
    floorComposition: composition,
    sizeSf,
    minimumDivisibleSf: seed.minDivisible ?? Math.max(1000, Math.round(sizeSf / 3 / 500) * 500),
    maximumContiguousSf: sizeSf,
    spaceType: seed.spaceType ?? "Office",
    condition: s.condition,
    availability: avail.availability,
    availabilityLabel: avail.label,
    status: seed.status,
    statusChangedAt: `${addDays(AS_OF, -seed.days)}T14:20:00Z`,
    daysInStatus: seed.days,
    askingRent: s.askingRent,
    photoCount: seed.photos,
    hasVideo: seed.video ?? false,
    has3dTour: seed.tour ?? false,
    hasFloorPlan: seed.floorPlan ?? false,
    dataIssue: seed.issue ?? false,
    listableOnMarket: seed.status !== "unlisted" || seed.spaceId !== "s21",
    contactIds: pickContacts(index, 1 + (index % 3)),
  }
}

export const MARKET_LISTINGS: MarketListing[] = LISTING_SEEDS.map(buildListing)

const LISTING_BY_ID = new Map(MARKET_LISTINGS.map(l => [l.id, l]))

export const getListing = (id: string): MarketListing | undefined => LISTING_BY_ID.get(id)

export const listingsForBuilding = (buildingId: string): MarketListing[] =>
  MARKET_LISTINGS.filter(l => l.buildingId === buildingId)

// ── Buildings ─────────────────────────────────────────────────────────────────

const CHANNELS_BY_BUILDING: Record<string, { status: MarketBuildingStatus; channels: MarketChannelStatuses }> = {
  "vts-tower":     { status: "live",               channels: { marketplace: "live", brochure: "live",     website: "live",     microsite: "live" } },
  "one-financial": { status: "live",               channels: { marketplace: "live", brochure: "live",     website: "inactive", microsite: "inactive" } },
  "empire-state":  { status: "live",               channels: { marketplace: "live", brochure: "inactive", website: "live",     microsite: "ready_for_approval" } },
  "salesforce":    { status: "live",               channels: { marketplace: "live", brochure: "live",     website: "live",     microsite: "live" } },
  "willis":        { status: "live",               channels: { marketplace: "live", brochure: "inactive", website: "inactive", microsite: "inactive" } },
  "hudson-yards":  { status: "ready_for_approval", channels: { marketplace: "ready_for_approval", brochure: "inactive", website: "inactive", microsite: "inactive" } },
  "one-wtc":       { status: "live",               channels: { marketplace: "live", brochure: "inactive", website: "onboarding", microsite: "inactive" } },
  "transamerica":  { status: "live",               channels: { marketplace: "live", brochure: "live",     website: "inactive", microsite: "live" } },
  "peachtree":     { status: "onboarding",         channels: { marketplace: "onboarding", brochure: "inactive", website: "inactive", microsite: "inactive" } },
  "union-square":  { status: "onboarding",         channels: { marketplace: "onboarding", brochure: "inactive", website: "inactive", microsite: "inactive" } },
  "200-berkeley":  { status: "ready_for_approval", channels: { marketplace: "ready_for_approval", brochure: "inactive", website: "inactive", microsite: "inactive" } },
}

export const MARKET_BUILDINGS: MarketBuilding[] = SOURCE_BUILDINGS.map((b, i) => {
  const ls = listingsForBuilding(b.id)
  const onMarket = ls.filter(l => l.status === "on_market")
  const cfg = CHANNELS_BY_BUILDING[b.id]
  return {
    id: b.id,
    name: b.name,
    address: b.address,
    market: b.market,
    status: cfg.status,
    channels: cfg.channels,
    onMarketCount: onMarket.length,
    needsReviewCount: ls.filter(l => l.status === "ready_for_approval").length,
    unlistedCount: ls.filter(l => l.status === "unlisted").length,
    availableSizeSf: onMarket.reduce((sum, l) => sum + l.sizeSf, 0),
    contactIds: pickContacts(i, 1 + (i % 3)),
  }
})

const BUILDING_BY_ID = new Map(MARKET_BUILDINGS.map(b => [b.id, b]))

export const getBuilding = (id: string): MarketBuilding | undefined => BUILDING_BY_ID.get(id)

/** Buildings that are live, and buildings still pending review or onboarding. */
export const liveBuildings = (): MarketBuilding[] => MARKET_BUILDINGS.filter(b => b.status === "live")
export const pendingBuildings = (): MarketBuilding[] => MARKET_BUILDINGS.filter(b => b.status !== "live")

// ── Tourbooks ─────────────────────────────────────────────────────────────────

export const MARKET_TOURBOOKS: MarketTourbook[] = [
  { id: "tb_1001", name: "Midtown requirement for Northbridge client", listingIds: ["lst_s09", "lst_s13", "lst_s01"], createdAt: "2026-11-04", updatedAt: "2026-12-10", status: "shared",     views: 14, createdBy: "Alex Morgan" },
  { id: "tb_1002", name: "Downtown creative office shortlist",          listingIds: ["lst_s08", "lst_s02", "lst_s03", "lst_s07", "lst_s11"], createdAt: "2026-10-21", updatedAt: "2026-12-02", status: "shared", views: 38, createdBy: "Sam Rivera" },
  { id: "tb_1003", name: "Hudson Yards 20k SF options",                 listingIds: ["lst_m03", "lst_m04"], createdAt: "2026-12-01", updatedAt: "2026-12-12", status: "not_shared", views: 0,  createdBy: "Jordan Avery" },
  { id: "tb_1004", name: "San Francisco headquarters search",           listingIds: ["lst_s10", "lst_s11", "lst_s12", "lst_m02"], createdAt: "2026-09-15", updatedAt: "2026-11-28", status: "shared", views: 62, createdBy: "Casey Brooks" },
  { id: "tb_1005", name: "Turnkey suites under 10k SF",                 listingIds: ["lst_s02", "lst_s05", "lst_s07", "lst_m02"], createdAt: "2026-11-18", updatedAt: "2026-12-05", status: "shared", views: 21, createdBy: "Taylor Quinn" },
  { id: "tb_1006", name: "Chicago expansion tour",                      listingIds: ["lst_m01"], createdAt: "2026-12-08", updatedAt: "2026-12-08", status: "not_shared", views: 0, createdBy: "Riley Hayes" },
  { id: "tb_1007", name: "Full floor options, Q1 move in",              listingIds: ["lst_s03", "lst_s12", "lst_s11"], createdAt: "2026-10-02", updatedAt: "2026-11-20", status: "shared", views: 47, createdBy: "Morgan Ellis" },
  { id: "tb_1008", name: "Tower headquarters availability",             listingIds: ["lst_s01", "lst_s02", "lst_s03", "lst_s04", "lst_s05", "lst_s07"], createdAt: "2026-08-12", updatedAt: "2026-12-14", status: "shared", views: 105, createdBy: "Alex Morgan" },
  { id: "tb_1009", name: "Law firm requirement, 25k to 35k SF",         listingIds: ["lst_s08", "lst_s11", "lst_m01"], createdAt: "2026-11-25", updatedAt: "2026-12-09", status: "shared", views: 9, createdBy: "Jamie Foster" },
  { id: "tb_1010", name: "Draft: Providence options",                   listingIds: ["lst_s08"], createdAt: "2026-12-15", updatedAt: "2026-12-15", status: "not_shared", views: 0, createdBy: "Drew Parker" },
  { id: "tb_1011", name: "Sublease alternatives",                       listingIds: ["lst_s09", "lst_s10"], createdAt: "2026-07-30", updatedAt: "2026-10-18", status: "shared", views: 27, createdBy: "Avery Collins" },
  { id: "tb_1012", name: "Fintech startup shortlist",                   listingIds: ["lst_s04", "lst_s05", "lst_s07", "lst_s09"], createdAt: "2026-09-03", updatedAt: "2026-11-02", status: "not_shared", views: 3, createdBy: "Casey Brooks" },
]

const TOURBOOK_BY_ID = new Map(MARKET_TOURBOOKS.map(t => [t.id, t]))
export const getTourbook = (id: string): MarketTourbook | undefined => TOURBOOK_BY_ID.get(id)

// ── Shares ────────────────────────────────────────────────────────────────────

const sb = (listingIds: string[], listed = true): MarketShareBuilding => ({
  buildingId: listingIds.length ? (LISTING_BY_ID.get(listingIds[0])?.buildingId ?? "vts-tower") : "vts-tower",
  listingIds,
  listed,
})

export const MARKET_SHARES: MarketShare[] = [
  { id: "sh_2001", type: "personal_link", title: "Midtown 20k SF requirement", createdAt: "2026-12-12T15:42:00Z", createdBy: "Alex Morgan",
    recipients: [{ name: "Jordan Lee", email: "jordan.lee@example.com", company: "Northbridge Capital" }],
    buildings: [sb(["lst_s09", "lst_s13"]), sb(["lst_s01", "lst_s02"])], engagement: { views: 42, virtualTourPlays: 9, saves: 5, marketplaceShares: 2 }, hasDeal: false },
  { id: "sh_2002", type: "email", title: "Available suites at VTS Tower", createdAt: "2026-12-10T10:05:00Z", createdBy: "Sam Rivera",
    recipients: [{ email: "pat.kim@example.com" }, { email: "robin.shah@example.com" }],
    buildings: [sb(["lst_s01", "lst_s03", "lst_s07"])], engagement: { views: 18, virtualTourPlays: 4, saves: 0, marketplaceShares: 0 }, hasDeal: false },
  { id: "sh_2003", type: "personal_link", title: "San Francisco HQ search", createdAt: "2026-12-08T17:30:00Z", createdBy: "Casey Brooks",
    recipients: [{ name: "Skyler Nguyen", email: "skyler.nguyen@example.com", company: "Summit Analytics" }, { name: "Dana Ortiz", email: "dana.ortiz@example.com", company: "Summit Analytics" }],
    buildings: [sb(["lst_s10", "lst_s11", "lst_s12"]), sb(["lst_m02"])], engagement: { views: 87, virtualTourPlays: 31, saves: 12, marketplaceShares: 6 }, hasDeal: true },
  { id: "sh_2004", type: "email", title: "Full floor options at Salesforce Tower", createdAt: "2026-12-05T13:18:00Z", createdBy: "Jordan Avery",
    recipients: [{ email: "lee.hart@example.com" }],
    buildings: [sb(["lst_s12"]), { buildingId: "transamerica", listingIds: [], listed: false }], engagement: { views: 7, virtualTourPlays: 0, saves: 0, marketplaceShares: 0 }, hasDeal: false },
  { id: "sh_2005", type: "personal_link", title: "Law firm requirement, 30k SF", createdAt: "2026-12-03T09:12:00Z", createdBy: "Taylor Quinn",
    recipients: [{ name: "Harper Stone", email: "harper.stone@example.com", company: "Brightline Legal" }],
    buildings: [sb(["lst_s08"]), sb(["lst_m01"])], engagement: { views: 23, virtualTourPlays: 8, saves: 3, marketplaceShares: 1 }, hasDeal: true },
  { id: "sh_2006", type: "email", title: "Updated availability: Empire State Building", createdAt: "2026-11-30T16:44:00Z", createdBy: "Riley Hayes",
    recipients: [{ email: "chris.dale@example.com" }, { email: "mel.bishop@example.com" }, { email: "quinn.reed@example.com" }],
    buildings: [sb(["lst_s09", "lst_s13"])], engagement: { views: 31, virtualTourPlays: 11, saves: 0, marketplaceShares: 0 }, hasDeal: false },
  { id: "sh_2007", type: "personal_link", title: "Creative office shortlist", createdAt: "2026-11-27T11:00:00Z", createdBy: "Morgan Ellis",
    recipients: [{ name: "Reese Walker", email: "reese.walker@example.com", company: "Lumen Studio" }],
    buildings: [sb(["lst_s02", "lst_s04", "lst_s05"])], engagement: { views: 15, virtualTourPlays: 2, saves: 4, marketplaceShares: 0 }, hasDeal: false },
  { id: "sh_2008", type: "email", title: "Turnkey space for Q1", createdAt: "2026-11-21T14:20:00Z", createdBy: "Jamie Foster",
    recipients: [{ email: "blake.moss@example.com" }],
    buildings: [sb(["lst_s02", "lst_s07"]), { buildingId: "one-wtc", listingIds: [], listed: false }], engagement: { views: 4, virtualTourPlays: 0, saves: 0, marketplaceShares: 0 }, hasDeal: false },
  { id: "sh_2009", type: "personal_link", title: "Hudson Yards 40k SF requirement", createdAt: "2026-11-18T08:55:00Z", createdBy: "Drew Parker",
    recipients: [{ name: "Emery Fox", email: "emery.fox@example.com", company: "Harbor Capital Partners" }],
    buildings: [sb(["lst_m03", "lst_m04"])], engagement: { views: 56, virtualTourPlays: 17, saves: 9, marketplaceShares: 3 }, hasDeal: true },
  { id: "sh_2010", type: "email", title: "Space options for your client", createdAt: "2026-11-12T12:31:00Z", createdBy: "Avery Collins",
    recipients: [{ email: "sage.price@example.com" }, { email: "ari.cole@example.com" }],
    buildings: [sb(["lst_s03", "lst_s11"]), sb(["lst_s08"])], engagement: { views: 12, virtualTourPlays: 1, saves: 0, marketplaceShares: 0 }, hasDeal: false },
  { id: "sh_2011", type: "personal_link", title: "Chicago expansion requirement", createdAt: "2026-11-06T15:10:00Z", createdBy: "Alex Morgan",
    recipients: [{ name: "Kai Bennett", email: "kai.bennett@example.com", company: "Crestview Logistics" }],
    buildings: [sb(["lst_m01"])], engagement: { views: 9, virtualTourPlays: 3, saves: 1, marketplaceShares: 0 }, hasDeal: false },
  { id: "sh_2012", type: "email", title: "Tower availability update", createdAt: "2026-10-29T09:40:00Z", createdBy: "Sam Rivera",
    recipients: [{ email: "tess.vaughn@example.com" }, { email: "noel.grant@example.com" }],
    buildings: [sb(["lst_s01", "lst_s02", "lst_s03", "lst_s04"])], engagement: { views: 26, virtualTourPlays: 7, saves: 0, marketplaceShares: 0 }, hasDeal: true },
]

const SHARE_BY_ID = new Map(MARKET_SHARES.map(s => [s.id, s]))
export const getShare = (id: string): MarketShare | undefined => SHARE_BY_ID.get(id)

// ── Inquiries ─────────────────────────────────────────────────────────────────

const sender = (name: string, title: string, company: string, n: number): MarketInquirySender => {
  const slug = name.toLowerCase().replace(/\s+/g, ".")
  return { name, title, company, email: `${slug}@example.com`, phone: `(212) 555-01${String(n).padStart(2, "0")}`, openDealCount: n % 4, closedDealCount: (n * 2) % 7 }
}

const inq = (
  n: number, sentAt: string, kind: MarketInquiry["kind"], listingId: string, message: string, from: MarketInquirySender, archived = false,
): MarketInquiry => {
  const listing = LISTING_BY_ID.get(listingId)
  const building = listing ? BUILDING_BY_ID.get(listing.buildingId) : undefined
  return {
    id: `inq_${3000 + n}`,
    sentAt,
    kind,
    message,
    archived,
    listingId,
    buildingId: listing?.buildingId ?? "vts-tower",
    sender: from,
    recipientEmails: (building?.contactIds ?? ["c01"]).slice(0, 2).map(id => getContact(id)?.email ?? "alex.morgan@example.com"),
  }
}

export const MARKET_INQUIRIES: MarketInquiry[] = [
  inq(1,  "2026-12-17T15:42:00Z", "marketplace", "lst_s11", "We are looking for about 30,000 SF for a Q2 move in. Can you share floor plans and the current asking rent?", sender("Jordan Lee", "Director of real estate", "Northbridge Capital", 1)),
  inq(2,  "2026-12-16T11:08:00Z", "microsite",   "lst_s01", "Is this suite available for a tour next week? Our team is five people and growing.", sender("Skyler Nguyen", "Operations manager", "Summit Analytics", 2)),
  inq(3,  "2026-12-15T09:30:00Z", "marketplace", "lst_s08", "Does the landlord offer a tenant improvement allowance for a 10 year term?", sender("Harper Stone", "Office manager", "Brightline Legal", 3)),
  inq(4,  "2026-12-14T16:55:00Z", "marketplace", "lst_s09", "Please send the brochure and confirm the available date for suite 1400.", sender("Reese Walker", "Founder", "Lumen Studio", 4)),
  inq(5,  "2026-12-12T13:20:00Z", "microsite",   "lst_s10", "We would like to combine this suite with the floor above. Is that possible?", sender("Emery Fox", "Head of facilities", "Harbor Capital Partners", 5)),
  inq(6,  "2026-12-11T10:12:00Z", "marketplace", "lst_s03", "Can you confirm the floor load capacity and the sublease options?", sender("Kai Bennett", "Real estate lead", "Crestview Logistics", 6)),
  inq(7,  "2026-12-09T14:47:00Z", "marketplace", "lst_m01", "Interested in a hybrid layout with about 60 desks. What furniture is included?", sender("Pat Kim", "Workplace manager", "Orchard Health", 7)),
  inq(8,  "2026-12-08T09:03:00Z", "microsite",   "lst_s02", "Is parking included in the asking rent for this suite?", sender("Robin Shah", "Controller", "Atlas Design Group", 8)),
  inq(9,  "2026-12-05T17:25:00Z", "marketplace", "lst_s12", "We need a full floor with a view of the bay. When can we tour?", sender("Lee Hart", "Chief of staff", "Meridian Software", 9)),
  inq(10, "2026-12-03T12:40:00Z", "marketplace", "lst_s07", "Could you share the lease expiration for the neighboring tenants?", sender("Chris Dale", "Associate", "Kestrel Advisors", 10)),
  inq(11, "2026-12-01T08:15:00Z", "microsite",   "lst_s05", "Looking for a short term lease of 12 to 24 months. Is that something you offer?", sender("Mel Bishop", "Managing partner", "Fairmont Consulting", 11)),
  inq(12, "2026-11-28T15:00:00Z", "marketplace", "lst_s04", "Please add me to the list for any larger suites that open up in this building.", sender("Quinn Reed", "Principal", "Redwood Architects", 12)),
  inq(13, "2026-11-20T11:33:00Z", "marketplace", "lst_m02", "Do you have an updated floor plan with the new demising wall?", sender("Blake Moss", "Facilities lead", "Cobalt Biosciences", 13), true),
  inq(14, "2026-11-14T09:50:00Z", "microsite",   "lst_s09", "We signed elsewhere, but thank you for the quick response.", sender("Sage Price", "Director of operations", "Vantage Media", 14), true),
  inq(15, "2026-11-06T13:12:00Z", "marketplace", "lst_s13", "Can the suite be delivered in shell condition with a longer free rent period?", sender("Ari Cole", "VP of finance", "Ironwood Partners", 15), true),
  inq(16, "2026-10-29T10:45:00Z", "marketplace", "lst_s08", "Following up on our tour last week. Is the first floor lobby space still open?", sender("Tess Vaughn", "Office manager", "Pinecrest Education", 16), true),
]

const INQUIRY_BY_ID = new Map(MARKET_INQUIRIES.map(i => [i.id, i]))
export const getInquiry = (id: string): MarketInquiry | undefined => INQUIRY_BY_ID.get(id)

export const openInquiries = (): MarketInquiry[] => MARKET_INQUIRIES.filter(i => !i.archived)
export const archivedInquiries = (): MarketInquiry[] => MARKET_INQUIRIES.filter(i => i.archived)
