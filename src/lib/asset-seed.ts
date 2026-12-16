// Starting points for each asset. The numbers an asset shows (occupancy, vacancy, rollover, WALT, deals) are
// calculated from its leases, spaces and deals in asset-kpis.ts. These values are only the targets the
// generated leases and spaces are filled toward, plus the building facts that have no detail data
// (size, budget variance, alerts).
export type AssetKind = "office" | "industrial" | "retail"

export interface AssetSeed {
  name: string
  kind: AssetKind
  rsf: string; occupancy: number; avgNer: string; nerBudgetDelta: string; nerBudgetUp: boolean;
  walt: string; expiring12mo: number; activeDeals: number; alert?: string
  inPlaceRent: number; uwDelta: number; rolloverSf: number
}

/** "1.37M sf" or "823K sf" as a number of square feet. */
export function parseRsf(rsf: string): number {
  const n = parseFloat(rsf)
  if (Number.isNaN(n)) return 0
  return /M/i.test(rsf) ? n * 1_000_000 : /K/i.test(rsf) ? n * 1_000 : n
}

const NAME: Record<string, string> = {
  "vts-tower": "VTS Tower Headquarters",
  "one-financial": "One Financial Plaza",
  "empire-state": "Empire State Building",
  "salesforce": "Salesforce Tower",
  "willis": "Willis Tower",
  "hudson-yards": "30 Hudson Yards",
  "one-wtc": "One World Trade Center",
  "transamerica": "Transamerica Pyramid",
  "peachtree": "One Peachtree Center",
  "union-square": "Two Union Square",
  "200-berkeley": "200 Berkeley Street",
  "port-newark": "Port Newark Distribution Center",
  "harbor-square": "Harbor Square Mall",
  "meadowlands": "Meadowlands Logistics Center",
  "lehigh-commerce": "Lehigh Commerce Park",
  "ontario-terminal": "Ontario Cross-Dock Terminal",
  "cedar-grove": "Cedar Grove Power Center",
  "lakeshore-village": "Lakeshore Village",
  "sunset-plaza": "Sunset Plaza",
  "bayfront-marketplace": "Bayfront Marketplace",
  "alliance-flex": "Alliance Flex Park"
}
const KIND: Record<string, AssetKind> = {
  "port-newark": "industrial",
  "meadowlands": "industrial",
  "lehigh-commerce": "industrial",
  "ontario-terminal": "industrial",
  "alliance-flex": "industrial",
  "harbor-square": "retail",
  "cedar-grove": "retail",
  "lakeshore-village": "retail",
  "sunset-plaza": "retail",
  "bayfront-marketplace": "retail"
}

type Raw = Omit<AssetSeed, "name" | "kind">
const RAW: Record<string, Raw> = {
  "vts-tower":     { rsf: "1.37M sf", occupancy: 70, avgNer: "$74/sf", nerBudgetDelta: "+9.4%", nerBudgetUp: true,  walt: "4.2 yrs", expiring12mo: 3, activeDeals: 6, inPlaceRent: 68, uwDelta: 3.2, rolloverSf: 142000 },
  "one-financial": { rsf: "823K sf",  occupancy: 88, avgNer: "$43/sf", nerBudgetDelta: "+2.1%", nerBudgetUp: true,  walt: "5.1 yrs", expiring12mo: 1, activeDeals: 2, inPlaceRent: 41, uwDelta: 0.9, rolloverSf: 38000 },
  "empire-state":  { rsf: "2.77M sf", occupancy: 94, avgNer: "$57/sf", nerBudgetDelta: "-1.3%", nerBudgetUp: false, walt: "3.8 yrs", expiring12mo: 5, activeDeals: 4, alert: "2 options expiring", inPlaceRent: 54, uwDelta: -2.4, rolloverSf: 210000 },
  "salesforce":    { rsf: "1.42M sf", occupancy: 82, avgNer: "$88/sf", nerBudgetDelta: "+5.7%", nerBudgetUp: true,  walt: "6.3 yrs", expiring12mo: 2, activeDeals: 3, inPlaceRent: 82, uwDelta: 4.1, rolloverSf: 76000 },
  "willis":        { rsf: "3.80M sf", occupancy: 76, avgNer: "$46/sf", nerBudgetDelta: "-3.1%", nerBudgetUp: false, walt: "2.9 yrs", expiring12mo: 4, activeDeals: 1, alert: "Below occupancy target", inPlaceRent: 44, uwDelta: -3.8, rolloverSf: 164000 },
  "hudson-yards":  { rsf: "1.74M sf", occupancy: 97, avgNer: "$83/sf", nerBudgetDelta: "+11.2%", nerBudgetUp: true, walt: "7.6 yrs", expiring12mo: 0, activeDeals: 5, inPlaceRent: 79, uwDelta: 6.0, rolloverSf: 0 },
  "one-wtc":       { rsf: "3.11M sf", occupancy: 91, avgNer: "$76/sf", nerBudgetDelta: "+3.8%", nerBudgetUp: true,  walt: "5.4 yrs", expiring12mo: 2, activeDeals: 2, inPlaceRent: 72, uwDelta: 1.7, rolloverSf: 88000 },
  "transamerica":  { rsf: "530K sf",  occupancy: 68, avgNer: "$38/sf", nerBudgetDelta: "-6.5%", nerBudgetUp: false, walt: "2.1 yrs", expiring12mo: 6, activeDeals: 3, alert: "High vacancy risk", inPlaceRent: 36, uwDelta: -5.2, rolloverSf: 61000 },
  "peachtree":     { rsf: "1.09M sf", occupancy: 85, avgNer: "$33/sf", nerBudgetDelta: "+1.9%", nerBudgetUp: true,  walt: "4.7 yrs", expiring12mo: 1, activeDeals: 0, inPlaceRent: 31, uwDelta: 0.4, rolloverSf: 29000 },
  "union-square":  { rsf: "940K sf",  occupancy: 93, avgNer: "$56/sf", nerBudgetDelta: "+4.4%", nerBudgetUp: true,  walt: "5.9 yrs", expiring12mo: 3, activeDeals: 4, inPlaceRent: 52, uwDelta: 2.8, rolloverSf: 105000 },
  "200-berkeley":  { rsf: "678K sf",  occupancy: 79, avgNer: "$71/sf", nerBudgetDelta: "-0.8%", nerBudgetUp: false, walt: "3.3 yrs", expiring12mo: 2, activeDeals: 1, inPlaceRent: 67, uwDelta: -1.5, rolloverSf: 54000 },
  "port-newark":   { rsf: "412K sf",  occupancy: 100, avgNer: "$16/sf", nerBudgetDelta: "+2.6%", nerBudgetUp: true,  walt: "5.2 yrs", expiring12mo: 0, activeDeals: 3, alert: "Expansion pad available", inPlaceRent: 17, uwDelta: 2.6, rolloverSf: 0 },
  "harbor-square": { rsf: "125K sf",  occupancy: 93, avgNer: "$26/sf", nerBudgetDelta: "-1.1%", nerBudgetUp: false, walt: "2.4 yrs", expiring12mo: 5, activeDeals: 5, alert: "5 leases expiring", inPlaceRent: 28, uwDelta: -1.1, rolloverSf: 37000 },
  "meadowlands":   { rsf: "540K sf",  occupancy: 72, avgNer: "$16/sf", nerBudgetDelta: "+1.4%", nerBudgetUp: true,  walt: "1.6 yrs", expiring12mo: 1, activeDeals: 3, alert: "Suite 300 vacant", inPlaceRent: 16, uwDelta: 1.4, rolloverSf: 180000 },
  "lehigh-commerce": { rsf: "470K sf", occupancy: 87, avgNer: "$9/sf",  nerBudgetDelta: "+3.2%", nerBudgetUp: true,  walt: "2.5 yrs", expiring12mo: 1, activeDeals: 3, inPlaceRent: 9,  uwDelta: 3.2, rolloverSf: 75000 },
  "ontario-terminal": { rsf: "285K sf", occupancy: 100, avgNer: "$14/sf", nerBudgetDelta: "-2.0%", nerBudgetUp: false, walt: "0.6 yrs", expiring12mo: 1, activeDeals: 3, alert: "Lease expires Jan 2027", inPlaceRent: 14, uwDelta: -2.0, rolloverSf: 285000 },
  "cedar-grove": { rsf: "292K sf", occupancy: 91, avgNer: "$21/sf", nerBudgetDelta: "+0.6%", nerBudgetUp: true, walt: "4.8 yrs", expiring12mo: 2, activeDeals: 5, alert: "2 spaces vacant", inPlaceRent: 22, uwDelta: 0.6, rolloverSf: 44000 },
  "lakeshore-village": { rsf: "122K sf", occupancy: 93, avgNer: "$29/sf", nerBudgetDelta: "+1.4%", nerBudgetUp: true, walt: "5.6 yrs", expiring12mo: 3, activeDeals: 4, alert: "3 leases expiring", inPlaceRent: 30, uwDelta: 1.4, rolloverSf: 18000 },
  "sunset-plaza": { rsf: "152K sf", occupancy: 89, avgNer: "$57/sf", nerBudgetDelta: "-0.9%", nerBudgetUp: false, walt: "5.2 yrs", expiring12mo: 1, activeDeals: 4, alert: "2 spaces vacant", inPlaceRent: 59, uwDelta: -0.9, rolloverSf: 21000 },
  "bayfront-marketplace": { rsf: "157K sf", occupancy: 86, avgNer: "$20/sf", nerBudgetDelta: "-0.4%", nerBudgetUp: false, walt: "4.1 yrs", expiring12mo: 4, activeDeals: 5, alert: "3 spaces vacant", inPlaceRent: 21, uwDelta: -0.4, rolloverSf: 31000 },
  "alliance-flex": { rsf: "101K sf",  occupancy: 83, avgNer: "$12/sf", nerBudgetDelta: "+0.8%", nerBudgetUp: true,  walt: "2.0 yrs", expiring12mo: 2, activeDeals: 5, alert: "2 spaces vacant", inPlaceRent: 12, uwDelta: 0.8, rolloverSf: 28000 },
}

export const ASSET_SEED: Record<string, AssetSeed> = Object.fromEntries(
  Object.entries(RAW).map(([id, r]) => [id, { ...r, name: NAME[id], kind: KIND[id] ?? "office" }]),
)
