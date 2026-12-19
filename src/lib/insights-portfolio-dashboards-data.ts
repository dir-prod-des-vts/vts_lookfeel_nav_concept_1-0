// Page-specific mock data for Insights > Portfolio dashboards.

export type DashboardCategory = "lease-abstraction" | "guild-dashboards" | "custom" | "standard" | "rise"

export interface PortfolioDashboard { id: number; title: string; category: DashboardCategory }

export interface DashboardSection {
  category: DashboardCategory
  title: string
  description: string
  beta?: boolean
}

export const DASHBOARD_SECTIONS: DashboardSection[] = [
  { category: "lease-abstraction", title: "Lease abstraction reporting", description: "Dashboards built from your abstracted lease data" },
  { category: "guild-dashboards", title: "Essential dashboards", description: "Explore the latest VTS dashboards with insights powered across your entire portfolio", beta: true },
  { category: "custom", title: "Your dashboards", description: "Unlock custom insights designed specifically for your team" },
  { category: "standard", title: "Standard dashboards", description: "Explore powerful insights across your entire portfolio" },
  { category: "rise", title: "Rise dashboards", description: "Understand critical tenant insights fueled by VTS Activate" },
]

export const PORTFOLIO_DASHBOARDS: PortfolioDashboard[] = [
  { id: 2841, title: "Lease abstraction summary", category: "lease-abstraction" },
  { id: 2842, title: "Critical dates", category: "lease-abstraction" },
  { id: 2843, title: "Rent escalations", category: "lease-abstraction" },
  { id: 2801, title: "Portfolio overview", category: "guild-dashboards" },
  { id: 2802, title: "Occupancy and vacancy", category: "guild-dashboards" },
  { id: 2803, title: "Lease expiration", category: "guild-dashboards" },
  { id: 2804, title: "Rent roll summary", category: "guild-dashboards" },
  { id: 2805, title: "Leasing pipeline", category: "guild-dashboards" },
  { id: 2806, title: "Tenant retention", category: "guild-dashboards" },
  { id: 2811, title: "Asset manager scorecard", category: "custom" },
  { id: 2812, title: "Quarterly board report", category: "custom" },
  { id: 2821, title: "Deal pipeline", category: "standard" },
  { id: 2822, title: "Lease roll", category: "standard" },
  { id: 2823, title: "Rent and concessions", category: "standard" },
  { id: 2824, title: "Tour to lease conversion", category: "standard" },
  { id: 2825, title: "Broker performance", category: "standard" },
  { id: 2831, title: "Tenant engagement", category: "rise" },
  { id: 2832, title: "Amenity bookings", category: "rise" },
  { id: 2833, title: "Tenant satisfaction", category: "rise" },
]

export const DASHBOARD_LATENCY = { updatedAt: "Dec 18, 2026 6:00 AM", hoursAgo: 6 }
export const LATENCY_TOOLTIP =
  "This time indicates how recent BI's data update occurred, hence changes after this time are not yet available in BI."

export const DASHBOARD_KPIS = [
  { label: "Occupancy", value: "91.4%", subtitle: "Portfolio average" },
  { label: "Leased SF", value: "12.4M", subtitle: "Across all assets" },
  { label: "Vacant SF", value: "1.2M", subtitle: "Available to lease" },
  { label: "Avg asking rent", value: "$58.20", subtitle: "Per SF per year" },
  { label: "Avg NER YTD", value: "$46.10", subtitle: "Per SF per year" },
  { label: "WALT", value: "5.8 yrs", subtitle: "Weighted average lease term" },
]

export const OCCUPANCY_TREND = [
  { month: "Jan", occupancy: 88.9 }, { month: "Feb", occupancy: 89.1 }, { month: "Mar", occupancy: 89.4 },
  { month: "Apr", occupancy: 89.8 }, { month: "May", occupancy: 90.0 }, { month: "Jun", occupancy: 90.3 },
  { month: "Jul", occupancy: 90.5 }, { month: "Aug", occupancy: 90.6 }, { month: "Sep", occupancy: 90.9 },
  { month: "Oct", occupancy: 91.0 }, { month: "Nov", occupancy: 91.2 }, { month: "Dec", occupancy: 91.4 },
]

export const LEASE_EXPIRATION_BY_YEAR = [
  { year: "2027", sf: 1.1 }, { year: "2028", sf: 1.6 }, { year: "2029", sf: 0.9 }, { year: "2030", sf: 1.4 }, { year: "2031", sf: 0.7 },
]

export const PIPELINE_BY_STAGE = [
  { stage: "Tour", deals: 34 }, { stage: "Proposal", deals: 21 }, { stage: "LOI", deals: 12 },
  { stage: "Lease out", deals: 8 }, { stage: "Lease executed", deals: 5 },
]

export interface DashboardAssetRow {
  id: string
  asset: string
  market: string
  propertyType: string
  region: string
  rsf: number
  occupancy: number
  avgRent: number
  expiring12mo: number
  activeDeals: number
}

export const DASHBOARD_ASSETS: DashboardAssetRow[] = [
  { id: "a1", asset: "345 Park Avenue", market: "New York", propertyType: "Office", region: "Northeast", rsf: 1750000, occupancy: 93.2, avgRent: 94.5, expiring12mo: 120000, activeDeals: 6 },
  { id: "a2", asset: "1 Bryant Park", market: "New York", propertyType: "Office", region: "Northeast", rsf: 2100000, occupancy: 96.1, avgRent: 112, expiring12mo: 85000, activeDeals: 4 },
  { id: "a3", asset: "200 West Street", market: "New York", propertyType: "Office", region: "Northeast", rsf: 2000000, occupancy: 89.7, avgRent: 88, expiring12mo: 210000, activeDeals: 9 },
  { id: "a4", asset: "Hudson Commons", market: "Jersey City", propertyType: "Mixed use", region: "Northeast", rsf: 640000, occupancy: 84.3, avgRent: 46.5, expiring12mo: 60000, activeDeals: 3 },
  { id: "a5", asset: "Fulton Plaza", market: "Chicago", propertyType: "Office", region: "Midwest", rsf: 890000, occupancy: 87.5, avgRent: 52, expiring12mo: 140000, activeDeals: 5 },
]

export const FILTER_ALL = "all"
export const ASSET_FILTER_OPTIONS = ["345 Park Avenue", "1 Bryant Park", "200 West Street", "Hudson Commons", "Fulton Plaza"]
export const PROPERTY_TYPE_OPTIONS = ["Office", "Mixed use", "Retail", "Industrial"]
export const REGION_OPTIONS = ["Northeast", "Midwest", "Southeast", "West"]
export const DATE_RANGE_OPTIONS = ["Last 12 months", "Year to date", "Last 6 months", "Last 90 days"]
