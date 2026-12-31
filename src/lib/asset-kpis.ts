// Per-asset overview numbers. Everything countable is calculated from the asset's detail rows: in-place leases,
// available spaces and open deals. The same rows are what the Leases, Spaces and Deals pages list, so a number
// here and the page it opens always agree. Budget figures (NER, variance) have no detail data and come from the seed.
import { ASSET_SEED, parseRsf, type AssetSeed } from "@/lib/asset-seed"
import { LEASES } from "@/components/leases-page"
import { SPACES } from "@/components/spaces-page"
import { DEALS } from "@/components/deals-page"

export { parseRsf }

export interface AssetKpi extends Omit<AssetSeed, "name" | "kind"> {
  /** Exact building area: occupied plus available. */
  rsfSf: number
  /** Exact available area, the sum of the asset's available spaces. */
  vacantSf: number
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

function deriveKpi(id: string): AssetKpi {
  const seed = ASSET_SEED[id]
  const leases = LEASES.filter(l => l.asset === seed.name && l.leaseStatus === "In Place")
  const spaces = SPACES.filter(s => s.asset === seed.name && s.status === "Available")
  const occupied = leases.reduce((t, l) => t + l.sf, 0)
  const vacantSf = spaces.reduce((t, sp) => t + sp.sf, 0)
  const rsfSf = occupied + vacantSf
  const rolling = leases.filter(l => l.remaining <= 12)
  const waltYears = occupied > 0 ? leases.reduce((t, l) => t + l.remaining * l.sf, 0) / occupied / 12 : 0
  const rent = occupied > 0 ? leases.reduce((t, l) => t + l.baseRent * l.sf, 0) / occupied : seed.inPlaceRent
  const open = DEALS.filter(d => d.asset === seed.name && d.status !== "executed" && d.stage !== "Executed").length

  // The alert keeps its wording, with its count taken from the data.
  const alert = seed.alert
    ?.replace(/^\d+ spaces? vacant$/, plural(spaces.length, "space") + " vacant")
    .replace(/^\d+ leases expiring$/, plural(rolling.length, "lease") + " expiring")

  return {
    ...seed,
    rsfSf, vacantSf,
    rsf: fmtSf(rsfSf),
    occupancy: rsfSf > 0 ? Math.round((occupied / rsfSf) * 100) : 0,
    walt: `${waltYears.toFixed(1)} yrs`,
    expiring12mo: rolling.length,
    rolloverSf: rolling.reduce((t, l) => t + l.sf, 0),
    activeDeals: open,
    inPlaceRent: Math.round(rent),
    alert,
  }
}

const cache: Record<string, AssetKpi> = {}
export const ASSET_KPIS: Record<string, AssetKpi> = {}
for (const id of Object.keys(ASSET_SEED)) {
  Object.defineProperty(ASSET_KPIS, id, { enumerable: true, get: () => (cache[id] ??= deriveKpi(id)) })
}

export function fmtSf(n: number): string {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)}M sf` : n >= 1_000 ? `${Math.round(n / 1_000)}K sf` : `${Math.round(n)} sf`
}

export function vacantSfOf(k: { vacantSf: number }): number {
  return k.vacantSf
}

export function fmtDelta(n: number): string {
  return `${n > 0 ? "+" : n < 0 ? "-" : ""}${Math.abs(n).toFixed(1)}%`
}


/** Role-fit KPI strip for one asset or a group of assets. Rent and lease term are weighted by RSF. */
export type KpiTarget = "rsf" | "vacancy" | "rollover" | "walt" | "deals" | "post-loi"

export function rollupKpis(rows: AssetKpi[], pipeline: { active: number; postLoi: number }, onOpen?: (target: KpiTarget) => void) {
  const total = rows.reduce((s, k) => s + k.rsfSf, 0)
  const vacant = rows.reduce((s, k) => s + vacantSfOf(k), 0)
  const rollover = rows.reduce((s, k) => s + k.rolloverSf, 0)
  const leases = rows.reduce((s, k) => s + k.expiring12mo, 0)
  const weighted = (pick: (k: AssetKpi) => number) => total > 0 ? rows.reduce((s, k) => s + pick(k) * k.rsfSf, 0) / total : 0
  const { active: deals, postLoi } = pipeline
  return [
    { label: "Total RSF", value: fmtSf(total), subtitle: `${rows.length} asset${rows.length !== 1 ? "s" : ""}`, onClick: onOpen && (() => onOpen("rsf")), hint: "View all spaces" },
    { label: "Vacancy", value: fmtSf(vacant), subtitle: `${total > 0 ? ((vacant / total) * 100).toFixed(1) : "0.0"}% of RSF`, onClick: onOpen && (() => onOpen("vacancy")), hint: "View available spaces" },
    { label: "Rollover, 12 mo", value: `${leases} lease${leases !== 1 ? "s" : ""}`, subtitle: fmtSf(rollover), onClick: onOpen && (() => onOpen("rollover")), hint: "View leases expiring within 12 months" },
    { label: "WALT", value: `${weighted(k => parseFloat(k.walt) || 0).toFixed(1)} yrs`, subtitle: "Wtd. avg lease", onClick: onOpen && (() => onOpen("walt")), hint: "View in-place leases" },
    { label: "Active deals", value: `${deals} deal${deals !== 1 ? "s" : ""}`, subtitle: "In pipeline", onClick: onOpen && (() => onOpen("deals")), hint: "View active deals" },
    { label: "Post-LOI", value: `${postLoi} deal${postLoi !== 1 ? "s" : ""}`, subtitle: "Not executed", onClick: onOpen && (() => onOpen("post-loi")), hint: "View deals at LOI and later" },
    { label: "Occupancy", value: `${total > 0 ? (((total - vacant) / total) * 100).toFixed(1) : "0.0"}%`, subtitle: "Of RSF", optional: true },
    { label: "In-place rent", value: `$${weighted(k => k.inPlaceRent).toFixed(2)}`, subtitle: "$/sf/yr, weighted", optional: true },
  ]
}
