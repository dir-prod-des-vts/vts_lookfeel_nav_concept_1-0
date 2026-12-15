// Per-asset overview numbers, shared by the overview pages and the deals page KPIs.
export const ASSET_KPIS: Record<string, {
  rsf: string; occupancy: number; avgNer: string; nerBudgetDelta: string; nerBudgetUp: boolean;
  walt: string; expiring12mo: number; activeDeals: number; alert?: string
  inPlaceRent: number; uwDelta: number; rolloverSf: number
}> = {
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

/** "1.37M sf" or "823K sf" as a number of square feet. */
export function parseRsf(rsf: string): number {
  const n = parseFloat(rsf)
  if (Number.isNaN(n)) return 0
  return /M/i.test(rsf) ? n * 1_000_000 : /K/i.test(rsf) ? n * 1_000 : n
}

export function fmtSf(n: number): string {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)}M sf` : n >= 1_000 ? `${Math.round(n / 1_000)}K sf` : `${Math.round(n)} sf`
}

export function vacantSfOf(k: { rsf: string; occupancy: number }): number {
  return Math.round(parseRsf(k.rsf) * (100 - k.occupancy) / 100)
}

export function fmtDelta(n: number): string {
  return `${n > 0 ? "+" : n < 0 ? "-" : ""}${Math.abs(n).toFixed(1)}%`
}

type AssetKpi = (typeof ASSET_KPIS)[string]

/** Role-fit KPI strip for one asset or a group of assets. Rent and lease term are weighted by RSF. */
export type KpiTarget = "rsf" | "vacancy" | "rollover" | "walt" | "deals" | "post-loi"

export function rollupKpis(rows: AssetKpi[], pipeline: { active: number; postLoi: number }, onOpen?: (target: KpiTarget) => void) {
  const total = rows.reduce((s, k) => s + parseRsf(k.rsf), 0)
  const vacant = rows.reduce((s, k) => s + vacantSfOf(k), 0)
  const rollover = rows.reduce((s, k) => s + k.rolloverSf, 0)
  const leases = rows.reduce((s, k) => s + k.expiring12mo, 0)
  const weighted = (pick: (k: AssetKpi) => number) => total > 0 ? rows.reduce((s, k) => s + pick(k) * parseRsf(k.rsf), 0) / total : 0
  const { active: deals, postLoi } = pipeline
  return [
    { label: "Total RSF", value: fmtSf(total), subtitle: `${rows.length} asset${rows.length !== 1 ? "s" : ""}`, onClick: onOpen && (() => onOpen("rsf")) },
    { label: "Vacancy", value: fmtSf(vacant), subtitle: `${total > 0 ? ((vacant / total) * 100).toFixed(1) : "0.0"}% of RSF`, onClick: onOpen && (() => onOpen("vacancy")) },
    { label: "Rollover, 12 mo", value: `${leases} lease${leases !== 1 ? "s" : ""}`, subtitle: fmtSf(rollover), onClick: onOpen && (() => onOpen("rollover")) },
    { label: "WALT", value: `${weighted(k => parseFloat(k.walt) || 0).toFixed(1)} yrs`, subtitle: "Wtd. avg lease", onClick: onOpen && (() => onOpen("walt")) },
    { label: "Active deals", value: `${deals} deal${deals !== 1 ? "s" : ""}`, subtitle: "In pipeline", onClick: onOpen && (() => onOpen("deals")) },
    { label: "Post-LOI", value: `${postLoi} deal${postLoi !== 1 ? "s" : ""}`, subtitle: "Not executed", onClick: onOpen && (() => onOpen("post-loi")) },
  ]
}
