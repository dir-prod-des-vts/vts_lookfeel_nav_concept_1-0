import * as React from "react"

// Commission tier rules and the net effective rent (NER) maths used by the commission calculator.
export interface CommissionTier { id: string; fromYear: number; toYear: number | null; rate: number }
export interface CommissionRules { tiers: CommissionTier[]; landlordRepShare: number }

export const DEFAULT_RULES: CommissionRules = {
  tiers: [
    { id: "t1", fromYear: 1, toYear: 5, rate: 4 },
    { id: "t2", fromYear: 6, toYear: 10, rate: 2 },
  ],
  landlordRepShare: 50,
}

const KEY = "vts-commission-rules"
let current: CommissionRules = (() => {
  try { return { ...DEFAULT_RULES, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") } } catch { return DEFAULT_RULES }
})()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export function setCommissionRules(next: CommissionRules) {
  current = next
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}
export const getCommissionRules = () => current
export const useCommissionRules = () => React.useSyncExternalStore(subscribe, getCommissionRules)

export interface CommissionDeal {
  sf: number
  termMonths: number
  /** Year 1 base rent per sf per year. */
  rentPsf: number
  /** Annual escalation, percent. */
  escalationPct: number
  /** Tenant improvement allowance per sf. */
  tiPsf: number
  freeRentMonths: number
}

export interface CommissionYear {
  year: number
  /** Base rent for the year before free rent. */
  grossRent: number
  freeRent: number
  /** Base rent payable, the commission base. */
  rentPayable: number
  rate: number
  commission: number
}

export interface CommissionResult {
  years: CommissionYear[]
  totalCommission: number
  landlordRep: number
  tenantRep: number
  totalRent: number
  totalFreeRent: number
  totalTi: number
  termYears: number
  /** Average base rent per sf per year before free rent. */
  avgRentPsf: number
  freeRentPsfYr: number
  tiPsfYr: number
  commissionPsfYr: number
  nerBefore: number
  nerAfter: number
}

export const tierRate = (tiers: CommissionTier[], year: number) =>
  tiers.find(t => year >= t.fromYear && (t.toYear === null || year <= t.toYear))?.rate ?? 0

/** Problems with the tier list, empty when the tiers are valid. */
export function tierIssues(tiers: CommissionTier[]): string[] {
  const issues: string[] = []
  tiers.forEach((t, i) => {
    if (t.toYear !== null && t.toYear < t.fromYear) issues.push(`Tier ${i + 1} ends before it starts.`)
    if (t.rate < 0 || t.rate > 100) issues.push(`Tier ${i + 1} rate must be between 0 and 100.`)
    tiers.slice(i + 1).forEach((u, j) => {
      const end = (x: CommissionTier) => x.toYear ?? Infinity
      if (t.fromYear <= end(u) && u.fromYear <= end(t)) issues.push(`Tiers ${i + 1} and ${i + j + 2} overlap.`)
    })
  })
  return issues
}

export function calculateCommission(deal: CommissionDeal, rules: CommissionRules): CommissionResult {
  const { sf, termMonths, rentPsf, escalationPct, tiPsf, freeRentMonths } = deal
  const termYears = Math.max(termMonths, 1) / 12
  const yearCount = Math.ceil(termYears)
  const years: CommissionYear[] = []
  let remainingFree = Math.max(freeRentMonths, 0)
  for (let y = 1; y <= yearCount; y++) {
    const monthsInYear = Math.min(12, termMonths - (y - 1) * 12)
    const annual = rentPsf * sf * Math.pow(1 + escalationPct / 100, y - 1)
    const grossRent = (annual / 12) * monthsInYear
    const freeMonths = Math.min(remainingFree, monthsInYear)
    remainingFree -= freeMonths
    const freeRent = (annual / 12) * freeMonths
    const rentPayable = grossRent - freeRent
    const rate = tierRate(rules.tiers, y)
    years.push({ year: y, grossRent, freeRent, rentPayable, rate, commission: rentPayable * rate / 100 })
  }
  const sum = (f: (y: CommissionYear) => number) => years.reduce((s, y) => s + f(y), 0)
  const totalCommission = sum(y => y.commission)
  const totalRent = sum(y => y.grossRent)
  const totalFreeRent = sum(y => y.freeRent)
  const totalTi = tiPsf * sf
  const per = (n: number) => (sf > 0 ? n / sf / termYears : 0)
  const avgRentPsf = per(totalRent)
  const freeRentPsfYr = per(totalFreeRent)
  const tiPsfYr = per(totalTi)
  const commissionPsfYr = per(totalCommission)
  return {
    years, totalCommission, totalRent, totalFreeRent, totalTi, termYears,
    landlordRep: totalCommission * rules.landlordRepShare / 100,
    tenantRep: totalCommission * (100 - rules.landlordRepShare) / 100,
    avgRentPsf, freeRentPsfYr, tiPsfYr, commissionPsfYr,
    nerBefore: avgRentPsf - freeRentPsfYr - tiPsfYr,
    nerAfter: avgRentPsf - freeRentPsfYr - tiPsfYr - commissionPsfYr,
  }
}
