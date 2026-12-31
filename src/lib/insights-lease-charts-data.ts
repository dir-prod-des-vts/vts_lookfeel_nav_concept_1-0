// Page-specific mock data for Insights > Lease charts (portfolio level dashboard cards).

export interface LeaderRow { rank: number; label: string; value: number; spaces: number }

export const TOUR_PORTFOLIO_LEADERS: LeaderRow[] = [
  { rank: 1, label: "Midtown portfolio", value: 1.84, spaces: 12 },
  { rank: 2, label: "Downtown portfolio", value: 1.52, spaces: 9 },
  { rank: 3, label: "Chicago portfolio", value: 0.91, spaces: 7 },
  { rank: 4, label: "Waterfront portfolio", value: 0.64, spaces: 5 },
  { rank: 5, label: "Suburban portfolio", value: 0, spaces: 1 },
]
export const TOUR_ASSET_LEADERS: LeaderRow[] = [
  { rank: 1, label: "One Vanderbilt", value: 2.1, spaces: 6 },
  { rank: 2, label: "250 Park Ave", value: 1.7, spaces: 4 },
  { rank: 3, label: "Lakeside Tower", value: 1.1, spaces: 5 },
  { rank: 4, label: "Harbor Point", value: 0.8, spaces: 3 },
  { rank: 5, label: "Elm Street Plaza", value: 0.2, spaces: 2 },
]
export const TOUR_AVERAGE = 1.2

export const TOUR_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
export const TOUR_COUNTS = [8, 11, 9, 14, 12, 15, 10, 9, 13, 11, 8, 8]
export const TOUR_TOTAL = TOUR_COUNTS.reduce((a, b) => a + b, 0)

export const CONVERSION_PORTFOLIO_LEADERS: LeaderRow[] = [
  { rank: 1, label: "Midtown portfolio", value: 16.4, spaces: 12 },
  { rank: 2, label: "Chicago portfolio", value: 13.2, spaces: 7 },
  { rank: 3, label: "Downtown portfolio", value: 10.1, spaces: 9 },
  { rank: 4, label: "Waterfront portfolio", value: 7.5, spaces: 5 },
]
export const CONVERSION_ASSET_LEADERS: LeaderRow[] = [
  { rank: 1, label: "250 Park Ave", value: 18.2, spaces: 4 },
  { rank: 2, label: "One Vanderbilt", value: 14.9, spaces: 6 },
  { rank: 3, label: "Lakeside Tower", value: 9.6, spaces: 5 },
  { rank: 4, label: "Harbor Point", value: 6.3, spaces: 3 },
]
export const CONVERSION_AVERAGE = 12.6

export interface FunnelLevel { type: string; count: number; pct: number; days?: number }
export const FUNNEL: FunnelLevel[] = [
  { type: "Tour", count: 214, pct: 100, days: 12 },
  { type: "Proposal", count: 96, pct: 44.9, days: 9 },
  { type: "LOI", count: 51, pct: 23.8, days: 14 },
  { type: "Lease out", count: 38, pct: 17.8, days: 18 },
  { type: "Lease executed", count: 27, pct: 12.6 },
]

export interface FunnelDeal { tenant: string; property: string; stage: string; days: number; ner: number; size: string }
export const FUNNEL_DEALS: FunnelDeal[] = [
  { tenant: "Acme Corp", property: "250 Park Ave", stage: "Proposal", days: 3, ner: 74.2, size: "20,000 to 25,000 SF" },
  { tenant: "Northwind Partners", property: "One Vanderbilt", stage: "LOI", days: 8, ner: 81.5, size: "10,000 to 12,000 SF" },
  { tenant: "Globex Holdings", property: "Lakeside Tower", stage: "Lease out", days: 5, ner: 52.9, size: "30,000 to 35,000 SF" },
]

export const TERMS_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec 'YY"].map(m => m.replace(" 'YY", " '26"))
export const TERMS = TERMS_MONTHS.map((month, i) => ({
  month,
  baseRent: 62 + Math.round(i * 0.55 * 10) / 10,
  ti: 90 + Math.round(((i * 7) % 21) * 10) / 10,
  totalCapital: 120 + Math.round(((i * 5) % 17) * 10) / 10,
  ner: 48 + Math.round(i * 0.6 * 10) / 10,
}))

export const ACTIVITY_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
export const ACTIVITY = ACTIVITY_MONTHS.map((month, i) => ({
  month,
  tour: 8 + ((i * 3) % 7),
  proposal: 5 + ((i * 2) % 5),
  leaseOut: 3 + (i % 4),
  leaseExecuted: 1 + ((i * 5) % 4),
}))

export interface ActiveDeal { tenant: string; building: string; dealType: string; stage: string; size: string; ner: number }
export const TOP_ACTIVE_DEALS: ActiveDeal[] = [
  { tenant: "Acme Corp", building: "250 Park Ave", dealType: "New lease", stage: "Proposal", size: "20,000 to 25,000 SF", ner: 74 },
  { tenant: "Northwind Partners", building: "One Vanderbilt", dealType: "Renewal", stage: "LOI", size: "10,000 to 12,000 SF", ner: 82 },
  { tenant: "Globex Holdings", building: "Lakeside Tower", dealType: "Expansion", stage: "Tour", size: "8,000 to 9,500 SF", ner: 53 },
]

export interface Availability { property: string; floor: number; unit: string; sf: number; days: number; deals: number; tour: number; proposal: number; leaseOut: number }
export const TOP_AVAILABILITIES: Availability[] = [
  { property: "One Vanderbilt", floor: 12, unit: "1200", sf: 24000, days: 118, deals: 6, tour: 3, proposal: 2, leaseOut: 1 },
  { property: "250 Park Ave", floor: 8, unit: "800", sf: 18500, days: 74, deals: 4, tour: 2, proposal: 1, leaseOut: 1 },
  { property: "Lakeside Tower", floor: 21, unit: "2100", sf: 15200, days: 203, deals: 2, tour: 2, proposal: 0, leaseOut: 0 },
]

export interface Slice { name: string; value: number }
export const DEMAND_FIRMS: Slice[] = [
  { name: "Acme Corp", value: 42 }, { name: "Northwind Partners", value: 31 }, { name: "Globex Holdings", value: 24 },
  { name: "Initech", value: 18 }, { name: "Umbrella Group", value: 12 }, { name: "Others", value: 38 },
]
export const DEMAND_INDUSTRIES: Slice[] = [
  { name: "Financial services", value: 58 }, { name: "Technology", value: 44 }, { name: "Legal", value: 27 },
  { name: "Healthcare", value: 16 }, { name: "Others", value: 20 },
]
export const DEMAND_SIZES: Slice[] = [
  { name: "0 to 5K SF", value: 64 }, { name: "5K to 10K SF", value: 48 }, { name: "10K to 25K SF", value: 35 }, { name: "25K+ SF", value: 18 },
]

export const LEASE_ROLL = [
  { quarter: "Q1'26", expiring: 42000 }, { quarter: "Q2'26", expiring: 18500 }, { quarter: "Q3'26", expiring: 61000 },
  { quarter: "Q4'26", expiring: 27500 }, { quarter: "Q1'27", expiring: 35000 }, { quarter: "Q2'27", expiring: 12000 },
  { quarter: "Q3'27", expiring: 48000 }, { quarter: "Q4'27", expiring: 22500 },
]

export interface BrokerMetric { broker: string; shares: number; logs: number; actions: number }
export const TEAM_METRICS: BrokerMetric[] = [
  { broker: "Broker A", shares: 48, logs: 112, actions: 74 },
  { broker: "Broker B", shares: 39, logs: 96, actions: 61 },
  { broker: "Broker C", shares: 31, logs: 80, actions: 52 },
  { broker: "Broker D", shares: 22, logs: 57, actions: 33 },
  { broker: "Broker E", shares: 14, logs: 41, actions: 25 },
]

export interface FirmRow { name: string; firm?: string; activeDeals: number; activeSf: number; executed: number; cnv: number; ner: number; avgSize: number; commissions: number }
export const TOP_FIRMS: FirmRow[] = [
  { name: "Firm One", activeDeals: 9, activeSf: 142000, executed: 21, cnv: 14.286, ner: 78.4, avgSize: 15800, commissions: 1240000 },
  { name: "Firm Two", activeDeals: 7, activeSf: 96500, executed: 17, cnv: 11.765, ner: 71.2, avgSize: 13800, commissions: 880000 },
  { name: "Firm Three", activeDeals: 6, activeSf: 88000, executed: 12, cnv: 10.5, ner: 66.9, avgSize: 14700, commissions: 640000 },
  { name: "Firm Four", activeDeals: 4, activeSf: 51000, executed: 9, cnv: 8.333, ner: 59.3, avgSize: 12700, commissions: 410000 },
  { name: "Firm Five", activeDeals: 3, activeSf: 33500, executed: 6, cnv: 6.25, ner: 55.1, avgSize: 11100, commissions: 260000 },
]
export const TOP_BROKERS: FirmRow[] = TOP_FIRMS.map((f, i) => ({
  ...f, name: `Broker ${String.fromCharCode(65 + i)}`, firm: f.name, activeDeals: Math.max(1, f.activeDeals - 2),
  activeSf: Math.round(f.activeSf * 0.6), executed: Math.max(1, f.executed - 4), commissions: Math.round(f.commissions * 0.4),
}))

export const FILTER_OPTIONS = {
  days: ["Last 7 days", "Last 30 days", "Last 90 days"],
  stage: ["Preview", "Tour", "Proposal", "LOI", "Lease out", "Lease executed"],
  dealType: ["New lease", "Renewal", "Expansion", "Sublease"],
  dealLead: ["Broker A", "Broker B", "Broker C"],
  assetType: ["Office", "Retail", "Industrial", "Mixed use"],
  condition: ["Pre-existing", "Pre-built", "White box", "Core and shell"],
  market: ["New York", "Chicago", "Boston"],
  submarket: ["Midtown", "Downtown", "Loop"],
  city: ["New York", "Chicago", "Boston"],
  region: ["Northeast", "Midwest"],
  assetManager: ["Manager A", "Manager B"],
  client: ["Client A", "Client B"],
  fund: ["Fund I", "Fund II"],
  jvPartner: ["Partner A", "Partner B"],
  propertyOwner: ["Owner A", "Owner B"],
}
