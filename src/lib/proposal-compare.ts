// Math for the proposal compare view: the numbers behind each card, and which way a difference helps the landlord.
// Everything is from the landlord's side, for everyone. There are no roles yet.

export type CompareTerms = {
  rent: number
  ti: number
  freeRent: number
  term: number
  escalation: string
  options: string
}

export type CompareMetric = "ner" | "gross" | "npv" | "avg" | "gaap"
export type VarianceMode = "pct" | "abs"
export type Favor = "good" | "bad" | "even"

export const METRIC_LABELS: Record<CompareMetric, string> = { ner: "NER", gross: "Gross rent", npv: "NPV", avg: "Average rent", gaap: "GAAP rent" }

const OPEX_PSF = 18.5
const TAX_PSF = 6.0
const DISCOUNT_RATE = 0.08

export function favor(delta: number, higherIsBetter = true): Favor {
  if (Math.abs(delta) < 0.0001) return "even"
  return (delta > 0) === higherIsBetter ? "good" : "bad"
}

export const FAVOR_CLS: Record<Favor, string> = {
  good: "text-success",
  bad: "text-destructive",
  even: "text-muted-foreground",
}

/** Annual bump in percent, read from text such as "3.5% fixed" or "CPI cap 3%". Zero when there is none. */
export function escalationPct(text: string): number {
  const m = text.match(/(\d+(?:\.\d+)?)\s*%/)
  return m ? parseFloat(m[1]) : 0
}

/** Totals over the whole term, in dollars. Costs are negative. */
export function roundAmounts(r: CompareTerms, sf: number) {
  const yrs = r.term / 12
  const baseRentTotal = r.rent * sf * yrs
  const abated = -(r.rent * sf * r.freeRent / 12)
  const opex = sf * OPEX_PSF * yrs
  const retax = sf * TAX_PSF * yrs
  const grossRev = baseRentTotal + abated + opex + retax
  const totalExp = -(opex + retax)
  const netRev = grossRev + totalExp
  const ti = -(r.ti * sf)
  const commission = -(r.rent * sf * yrs * 0.03)
  const capital = ti + commission
  const ncf = netRev + capital
  return { yrs, baseRentTotal, abated, opex, retax, grossRev, totalExp, netRev, ti, commission, capital, ncf }
}

/** Net present value of the landlord's cash flow, month by month, with the escalation applied each year. */
export function npv(r: CompareTerms, sf: number): number {
  const { capital } = roundAmounts(r, sf)
  const esc = escalationPct(r.escalation) / 100
  const monthlyRate = DISCOUNT_RATE / 12
  let total = capital
  for (let m = 1; m <= r.term; m++) {
    if (m <= r.freeRent) continue
    const rent = (r.rent * sf / 12) * Math.pow(1 + esc, Math.floor((m - 1) / 12))
    total += rent / Math.pow(1 + monthlyRate, m)
  }
  return total
}

export type Measure = "psf-yr" | "psf-mo" | "total" | "annual" | "monthly"

/** The headline number for a card, for the chosen metric and the chosen way to show amounts. */
/** Base rent per sf per year averaged over the term with the escalation applied. GAAP also spreads the free rent over the term. */
function averageRentPsf(r: CompareTerms, gaap: boolean): number {
  const esc = escalationPct(r.escalation) / 100
  let total = 0
  for (let m = 1; m <= r.term; m++) {
    if (gaap || m > r.freeRent) total += (r.rent / 12) * Math.pow(1 + esc, Math.floor((m - 1) / 12)) * (!gaap || m > r.freeRent ? 1 : 0)
  }
  if (!gaap) {
    // Average excludes free rent: spread over the paid months only.
    const paid = Math.max(1, r.term - r.freeRent)
    let paidTotal = 0
    for (let m = r.freeRent + 1; m <= r.term; m++) paidTotal += (r.rent / 12) * Math.pow(1 + esc, Math.floor((m - 1) / 12))
    return (paidTotal / paid) * 12
  }
  return r.term > 0 ? (total / r.term) * 12 : r.rent
}

export function metricValue(r: CompareTerms, sf: number, measure: Measure, metric: CompareMetric): number {
  if (metric === "npv") return npv(r, sf)
  const rentPsf = metric === "gross" ? r.rent + OPEX_PSF + TAX_PSF : metric === "avg" ? averageRentPsf(r, false) : metric === "gaap" ? averageRentPsf(r, true) : r.rent
  const yearly = rentPsf * sf
  const yrs = r.term / 12
  return measure === "psf-yr" ? rentPsf
    : measure === "psf-mo" ? rentPsf / 12
    : measure === "annual" ? yearly
    : measure === "monthly" ? yearly / 12
    : yearly * yrs
}

export function fmtMetric(v: number, metric: CompareMetric): string {
  if (metric === "npv") return `${v < 0 ? "-" : ""}$${(Math.abs(v) / 1_000_000).toFixed(2)}M`
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`
  return `$${v >= 1000 ? Math.round(v).toLocaleString("en-US") : v.toFixed(2)}`
}

function compact(abs: number): string {
  return abs >= 1_000_000 ? `${(abs / 1_000_000).toFixed(2)}M`
    : abs >= 1_000 ? abs.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })
    : abs.toFixed(2)
}

export type Variance = { text: string; favor: Favor }

/** Difference between a value and its baseline. Percent mode shows the relative change, dollar mode the plain difference. */
export function variance(value: number, base: number, mode: VarianceMode, opts: { higherIsBetter?: boolean; unit?: string; digits?: number } = {}): Variance {
  const { higherIsBetter = true, unit = "$", digits = 2 } = opts
  const delta = value - base
  const f = favor(delta, higherIsBetter)
  if (f === "even") return { text: mode === "pct" ? "0.0%" : "0", favor: f }
  const sign = delta > 0 ? "+" : "-"
  if (mode === "pct" && base !== 0) {
    return { text: `${sign}${Math.abs((delta / Math.abs(base)) * 100).toFixed(1)}%`, favor: f }
  }
  const abs = Math.abs(delta)
  const body = unit === "$" ? `$${compact(abs)}` : unit === "pts" ? `${abs.toFixed(1)} pts` : `${abs.toFixed(digits === 0 ? 0 : digits)} ${unit}`
  return { text: `${sign}${body}`, favor: f }
}
