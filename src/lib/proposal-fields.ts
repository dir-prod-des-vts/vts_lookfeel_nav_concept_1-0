// Every KPI and line item the proposal comparison can show, in one place.
//
// The comparison used to have a fixed list of 14 lines. The legacy comparison has well over a hundred, one for each
// unit (per year, per month, per sf, total). Here each item is one field, and the unit switch (per sf per year, per sf
// per month, total term, annual, monthly) is what changes the unit, so a field is one toggle in the cog.
//
// How a field is worked out:
//   - Dollar fields are held as a total over the term. Income is positive, costs are negative. The unit switch scales
//     them, so the lines add up in every unit.
//   - Dates, text, months, days and percents ignore the unit switch.
//   - A field this proposal has no data for is null, and shows a dash. Nothing is made up.
import * as React from "react"
import { roundAmounts, npv, escalationPct, type CompareTerms, type Measure } from "@/lib/proposal-compare"

export const DISCOUNT_RATE_PCT = 8

export type FieldKind = "money" | "text" | "date" | "months" | "days" | "percent" | "area"

export type GroupId =
  | "metrics" | "overview" | "income" | "recoveries" | "tenant-sales" | "other-income"
  | "concessions" | "expense" | "net-cash-flow" | "options" | "tenant-risks"

export type FieldDef = {
  id: string
  label: string
  group: GroupId
  kind: FieldKind
  /** Shown under another line and counted in its total. */
  child?: boolean
  /** A subtotal or total: bold, with a rule above it. */
  total?: boolean
  /** Shown for reference and not part of any sum. */
  memo?: boolean
  /** Always a total over the term, whatever the unit switch says. */
  fixedTotal?: boolean
  /** For a variance: false when a lower number is better. */
  higherIsBetter?: boolean
  defaultOn: boolean
  /** The legacy labels this field stands for. The unit variants of one legacy item all point at one field. */
  legacy: string[]
}

export const GROUPS: { id: GroupId; label: string; description: string }[] = [
  { id: "metrics", label: "KPIs", description: "The headline numbers at the top of each proposal" },
  { id: "overview", label: "Overview", description: "Dates, size and term" },
  { id: "income", label: "Income", description: "What the tenant pays, adding up to total income" },
  { id: "recoveries", label: "Recoveries", description: "Expenses the tenant reimburses, inside Income" },
  { id: "tenant-sales", label: "Tenant sales", description: "Retail sales and occupancy cost" },
  { id: "other-income", label: "Other income", description: "Parking, storage, signage and more, inside Income" },
  { id: "concessions", label: "Concessions", description: "Free rent, improvements and commissions" },
  { id: "expense", label: "Expenses", description: "What the landlord pays to run the space" },
  { id: "net-cash-flow", label: "Net cash flow", description: "Income less expenses and concessions" },
  { id: "options", label: "Options and rights", description: "Renewal, expansion and other rights" },
  { id: "tenant-risks", label: "Tenant risks", description: "Deposits, credit and guarantees" },
]

const f = (id: string, label: string, group: GroupId, kind: FieldKind, defaultOn: boolean, legacy: string[] = [], extra: Partial<FieldDef> = {}): FieldDef =>
  ({ id, label, group, kind, defaultOn, legacy, ...extra })

export const FIELDS: FieldDef[] = [
  // ── KPIs ──
  f("ner", "NER", "metrics", "money", false, ["NER ($/sf/yr)", "NER ($/sf/mo)"]),
  f("ger", "GER", "metrics", "money", false, ["GER ($/sf/yr)", "GER ($/sf/mo)"]),
  f("npv", "NPV", "metrics", "money", false, ["NPV", "NPV ($/sf)", "NPV ($/sf/yr)"]),
  f("irr", "IRR", "metrics", "percent", false, ["IRR"]),
  f("payback", "Payback (mo)", "metrics", "months", false, ["Payback (mo)"], { higherIsBetter: false }),
  f("capital", "Total capital", "metrics", "money", false, ["Total Capital", "Capital ($/sf)"]),
  f("gaap_rent", "GAAP rent", "metrics", "money", false, ["GAAP Rent ($/sf/yr)"]),
  f("ner_to_termination", "NER to termination", "metrics", "money", false, ["NER to Termination ($/sf/yr)", "NER to Termination ($/sf/mo)"]),
  f("ner_with_downtime", "NER with downtime", "metrics", "money", false, ["NER with Downtime ($/sf/yr)", "NER with Downtime ($/sf/mo)"]),
  f("ner_vs_last_offer", "NER vs. last offer", "metrics", "money", false, ["NER vs. Last Offer"]),
  f("ner_vs_budget", "NER vs. budget", "metrics", "money", false, ["NER vs. Budget"]),
  f("ner_to_termination_vs_budget", "NER to termination vs. budget", "metrics", "money", false, ["NER to Termination vs. Budget"]),
  f("leasing_spread", "Leasing spread", "metrics", "percent", false, ["Leasing Spread"]),
  f("total_net_rent", "Total net rent", "metrics", "money", false, ["Total Net Rent", "Net rent/size/yr", "Net rent/size/mo"]),
  f("discount_rate", "Discount rate", "metrics", "percent", false, ["Discount Rate"]),

  // ── Overview ──
  f("label", "Proposal", "overview", "text", false, []),
  f("date_entered", "Date entered", "overview", "date", false, []),
  f("deal_type", "Type", "overview", "text", false, []),
  f("lease_type", "Lease type", "overview", "text", false, []),
  f("spaces", "Spaces", "overview", "text", false, []),
  f("size", "Size", "overview", "area", false, []),
  f("term", "Term (mo)", "overview", "months", false, []),
  f("downtime", "Downtime (mo)", "overview", "months", false, []),
  f("possession", "Tenant possession date", "overview", "date", false, []),
  f("buildout_days", "Tenant buildout period (days)", "overview", "days", false, ["Tenant Buildout Period (days)"]),
  f("buildout_months", "Tenant buildout period (mo)", "overview", "months", false, ["Tenant Buildout Period (mo)"]),
  f("buildout_period", "Buildout period", "overview", "text", false, []),
  f("lcd", "LCD", "overview", "date", false, []),
  f("lock_in_end", "Lock-in end", "overview", "date", false, ["Lock-In End"]),
  f("rcd", "RCD", "overview", "date", false, ["RCD"]),

  // ── Income ──
  f("base_rent", "Base rent", "income", "money", true, ["Base Rent ($/yr)", "Base Rent ($/mo)", "Base Rent ($/sf/yr)", "Base Rent ($/sf/mo)"]),
  f("recoveries", "Recoveries", "income", "money", true, ["Recoveries ($/sf/yr)"]),
  f("other_income", "Other income", "income", "money", false, ["Total Other Income", "Total Other Income ($/sf/mo)"]),
  f("percentage_rent", "Percentage rent", "income", "money", false, ["Total Percentage Rent"]),
  f("total_income", "Total income", "income", "money", true, [], { total: true }),
  f("escalations", "Escalations", "income", "text", false, [], { memo: true }),
  f("avg_base_rent", "Average base rent", "income", "money", false, ["Average Base Rent ($/sf/yr)"], { memo: true }),
  f("total_base_rent", "Total base rent", "income", "money", false, ["Total Base Rent"], { memo: true, fixedTotal: true }),
  f("gross_rent", "Gross rent", "income", "money", false, ["Gross Rent ($/sf/yr)", "Gross Rent ($/sf/mo)"], { memo: true }),
  f("zone_a", "Zone A rent", "income", "money", false, [], { memo: true }),
  f("other_income_growth", "Other income growth rate", "income", "percent", false, ["Other Income Growth Rate"], { memo: true }),

  // ── Recoveries (inside Income) ──
  f("rec_opex", "Opex", "recoveries", "money", true, ["Opex ($/sf/yr)"], { child: true }),
  f("rec_taxes", "Real estate taxes", "recoveries", "money", true, ["Real Estate Taxes ($/sf/yr)"], { child: true }),
  f("rec_cam", "CAM", "recoveries", "money", false, ["CAM ($/sf/yr)"], { child: true }),
  f("rec_cleaning", "Cleaning", "recoveries", "money", false, ["Cleaning ($/sf/yr)"], { child: true }),
  f("rec_electric", "Electric", "recoveries", "money", false, ["Electric ($/sf/yr)"], { child: true }),
  f("rec_insurance", "Insurance", "recoveries", "money", false, ["Insurance ($/sf/yr)"], { child: true }),
  f("rec_landscaping", "Landscaping", "recoveries", "money", false, ["Landscaping ($/sf/yr)"], { child: true }),
  f("rec_management_fee", "Management fee", "recoveries", "money", false, ["Management Fee ($/sf/yr)", "Management Fee ($/sf/mo)"], { child: true }),
  f("rec_marketing", "Marketing", "recoveries", "money", false, ["Marketing ($/sf/yr)"], { child: true }),
  f("rec_om", "O&M", "recoveries", "money", false, ["O&M ($/sf/yr)"], { child: true }),
  f("rec_repairs", "Repairs and maintenance", "recoveries", "money", false, ["Repairs and Maintenance ($/sf/yr)"], { child: true }),
  f("rec_security", "Security", "recoveries", "money", false, ["Security ($/sf/yr)"], { child: true }),
  f("rec_utilities", "Utilities", "recoveries", "money", false, ["Utilities ($/sf/yr)"], { child: true }),
  f("rec_other", "Other", "recoveries", "money", false, ["Other ($/sf/yr)"], { child: true }),

  // ── Tenant sales ──
  f("sales", "Sales", "tenant-sales", "money", false, ["Sales ($/yr)", "Sales ($/sf/yr)"], { memo: true }),
  f("occupancy_cost_ratio", "Occupancy cost ratio", "tenant-sales", "percent", false, ["Occupancy Cost Ratio"], { memo: true, higherIsBetter: false }),

  // ── Other income (inside Income) ──
  f("oi_parking", "Parking", "other-income", "money", false, ["Parking ($/sf/yr)"], { child: true }),
  f("oi_storage", "Storage", "other-income", "money", false, ["Storage ($/sf/yr)"], { child: true }),
  f("oi_signage", "Signage", "other-income", "money", false, ["Signage ($/sf/yr)"], { child: true }),
  f("oi_fitout", "Fitout", "other-income", "money", false, ["Fitout ($/sf/yr)"], { child: true }),
  f("oi_promotional", "Promotional charges", "other-income", "money", false, ["Promotional Charges ($/sf/yr)"], { child: true }),
  f("oi_interest", "Interest", "other-income", "money", false, ["Interest ($/sf/yr)"], { child: true }),
  f("oi_miscellaneous", "Miscellaneous", "other-income", "money", false, ["Miscellaneous ($/sf/yr)"], { child: true }),

  // ── Concessions ──
  f("free_rent", "Free rent", "concessions", "money", true, []),
  f("tenant_improvements", "Tenant improvements", "concessions", "money", true, []),
  f("building_improvements", "Building improvements", "concessions", "money", false, ["Building Improvements ($/sf)"]),
  f("other_fees", "Other fees", "concessions", "money", false, ["Other Fees ($/sf)"]),
  f("lease_incentives", "Lease incentives", "concessions", "money", false, ["Lease Incentives ($/sf)"]),
  f("commissions", "Commissions", "concessions", "money", true, ["Commissions"]),
  f("commissions_landlord", "Landlord commissions", "concessions", "money", false, [], { child: true }),
  f("commissions_tenant", "Tenant commissions", "concessions", "money", false, [], { child: true }),
  f("total_concessions", "Total concessions", "concessions", "money", true, ["Total Concessions", "Concessions ($/sf)"], { total: true }),
  f("free_rent_months", "Free rent (mo)", "concessions", "months", false, [], { memo: true }),
  f("concessions_ratio", "Concessions / base rent", "concessions", "percent", false, ["Concessions/Base Rent"], { memo: true, higherIsBetter: false }),

  // ── Expenses ──
  f("exp_opex", "Opex", "expense", "money", true, [], { child: true }),
  f("exp_taxes", "Real estate taxes", "expense", "money", true, [], { child: true }),
  f("total_expenses", "Total expenses", "expense", "money", true, ["Expenses ($/sf/yr)"], { total: true }),
  f("expense_growth", "Expense growth rate", "expense", "percent", false, ["Expense Growth Rate"], { memo: true, higherIsBetter: false }),
  f("remaining_lease_obligation", "Remaining lease obligation", "expense", "money", false, [], { memo: true }),

  // ── Net cash flow ──
  f("noi", "Net operating income", "net-cash-flow", "money", true, [], { total: true }),
  f("net_cash_flow", "Net cash flow", "net-cash-flow", "money", true, ["Net Cash Flow", "Net Cash Flow ($/sf)", "Net Cash Flow ($/sf/yr)"], { total: true }),

  // ── Options and rights ──
  f("options_types", "Type(s)", "options", "text", false, ["Type(s)"]),

  // ── Tenant risks ──
  f("risk_security_deposit", "Security deposit", "tenant-risks", "money", false, ["Security Deposit"], { fixedTotal: true }),
  f("risk_prepaid_rent", "Prepaid rent", "tenant-risks", "money", false, ["Prepaid Rent"], { fixedTotal: true }),
  f("risk_letter_of_credit", "Letter of credit", "tenant-risks", "money", false, ["Letter of Credit"], { fixedTotal: true }),
  f("risk_guarantor", "Guarantor", "tenant-risks", "text", false, ["Guarantor"]),
  f("risk_other", "Other", "tenant-risks", "text", false, ["Other"]),
]

export const FIELD_BY_ID: Record<string, FieldDef> = Object.fromEntries(FIELDS.map(d => [d.id, d]))

/** Legacy section headings. They are groups here, not fields, so each one is covered by the group it became. */
export const LEGACY_HEADINGS: Record<string, GroupId> = {
  Overview: "overview", Income: "income", Recoveries: "recoveries", "Tenant Sales": "tenant-sales", "Other Income": "other-income",
  Concessions: "concessions", Expense: "expense", "Net Cash Flow": "net-cash-flow", "Options and Rights": "options",
  "Tenant Risks": "tenant-risks", Metrics: "metrics",
}

// ── The numbers ──

export type FieldContext = {
  sf: number
  dealType?: string
  space?: string
  budgetNer?: number
  /** The earlier lease the renewal is measured against. */
  prior?: CompareTerms | null
  /** The offer before this one. */
  last?: CompareTerms | null
}
export type RoundLike = CompareTerms & { label: string; date: string }

/** A value: a number for amounts, percents, months and days; text for the rest. Null when there is no data. */
export type FieldValue = { num: number } | { text: string } | null

const num = (n: number): FieldValue => (Number.isFinite(n) ? { num: n } : null)
const text = (s: string | undefined | null): FieldValue => (s && s.trim() ? { text: s } : null)
const nonZero = (n: number): FieldValue => (Math.abs(n) < 1e-9 ? null : num(n))

function cashFlows(r: CompareTerms, sf: number): number[] {
  const { capital } = roundAmounts(r, sf)
  const esc = escalationPct(r.escalation) / 100
  const flows = [capital]
  for (let m = 1; m <= r.term; m++) {
    flows.push(m <= r.freeRent ? 0 : (r.rent * sf / 12) * Math.pow(1 + esc, Math.floor((m - 1) / 12)))
  }
  return flows
}

/** Yearly return on the landlord's cash flow. Null when the flow never turns positive. */
function irrPct(flows: number[]): number | null {
  if (flows[0] >= 0 || flows.every(x => x <= 0)) return null
  const value = (rate: number) => flows.reduce((acc, cf, m) => acc + cf / Math.pow(1 + rate, m), 0)
  let lo = 0, hi = 1
  if (value(lo) < 0) return null
  while (value(hi) > 0 && hi < 1000) hi *= 2
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (value(mid) > 0) lo = mid
    else hi = mid
  }
  return (Math.pow(1 + (lo + hi) / 2, 12) - 1) * 100
}

function paybackMonths(flows: number[]): number | null {
  let total = flows[0]
  for (let m = 1; m < flows.length; m++) {
    total += flows[m]
    if (total >= 0) return m
  }
  return null
}

export function computeFields(r: RoundLike, ctx: FieldContext): Record<string, FieldValue> {
  const { sf } = ctx
  const a = roundAmounts(r, sf)
  const span = sf * a.yrs
  const flows = cashFlows(r, sf)
  const nerTotal = r.rent * span
  const grossPsf = r.rent + (a.opex + a.retax) / span
  const avgPsf = (() => {
    const esc = escalationPct(r.escalation) / 100
    const paid = Math.max(1, r.term - r.freeRent)
    let total = 0
    for (let m = r.freeRent + 1; m <= r.term; m++) total += (r.rent / 12) * Math.pow(1 + esc, Math.floor((m - 1) / 12))
    return (total / paid) * 12
  })()
  const gaapPsf = (() => {
    const esc = escalationPct(r.escalation) / 100
    let total = 0
    for (let m = r.freeRent + 1; m <= r.term; m++) total += (r.rent / 12) * Math.pow(1 + esc, Math.floor((m - 1) / 12))
    return r.term > 0 ? (total / r.term) * 12 : r.rent
  })()
  const recoveries = a.opex + a.retax
  const totalIncome = a.baseRentTotal + recoveries
  const concessions = a.abated + a.ti + a.commission
  const noi = totalIncome + a.totalExp
  const prior = ctx.prior ?? null
  const last = ctx.last ?? null

  const v: Record<string, FieldValue> = {
    // KPIs
    ner: num(nerTotal),
    ger: num(grossPsf * span),
    npv: num(npv(r, sf)),
    irr: (() => { const x = irrPct(flows); return x === null ? null : num(x) })(),
    payback: (() => { const x = paybackMonths(flows); return x === null ? null : num(x) })(),
    capital: num(a.capital),
    gaap_rent: num(gaapPsf * span),
    ner_to_termination: null, // needs a break option, which the proposal does not carry
    ner_with_downtime: null, // needs a downtime period, which the proposal does not carry
    ner_vs_last_offer: last ? num((r.rent - last.rent) * span) : null,
    ner_vs_budget: ctx.budgetNer ? num((r.rent - ctx.budgetNer) * span) : null,
    ner_to_termination_vs_budget: null,
    leasing_spread: prior && prior.rent > 0 ? num(((r.rent - prior.rent) / prior.rent) * 100) : null,
    total_net_rent: num(a.baseRentTotal + a.abated),
    discount_rate: num(DISCOUNT_RATE_PCT),

    // Overview
    label: text(r.label),
    date_entered: text(r.date),
    deal_type: text(ctx.dealType),
    lease_type: text("Triple net"), // the model passes opex and taxes through in full
    spaces: text(ctx.space),
    size: num(sf),
    term: num(r.term),
    downtime: null, possession: null, buildout_days: null, buildout_months: null, buildout_period: null,
    lcd: null, lock_in_end: null, rcd: null,

    // Income
    base_rent: num(a.baseRentTotal),
    recoveries: nonZero(recoveries),
    other_income: null,
    percentage_rent: null,
    total_income: num(totalIncome),
    escalations: text(r.escalation),
    avg_base_rent: num(avgPsf * span),
    total_base_rent: num(a.baseRentTotal),
    gross_rent: num(grossPsf * span),
    zone_a: null,
    other_income_growth: null,

    // Recoveries
    rec_opex: nonZero(a.opex),
    rec_taxes: nonZero(a.retax),
    rec_cam: null, rec_cleaning: null, rec_electric: null, rec_insurance: null, rec_landscaping: null,
    rec_management_fee: null, rec_marketing: null, rec_om: null, rec_repairs: null, rec_security: null,
    rec_utilities: null, rec_other: null,

    // Tenant sales
    sales: null, occupancy_cost_ratio: null,

    // Other income
    oi_parking: null, oi_storage: null, oi_signage: null, oi_fitout: null, oi_promotional: null, oi_interest: null, oi_miscellaneous: null,

    // Concessions
    free_rent: nonZero(a.abated),
    tenant_improvements: nonZero(a.ti),
    building_improvements: null, other_fees: null, lease_incentives: null,
    commissions: nonZero(a.commission),
    commissions_landlord: nonZero(a.commission),
    commissions_tenant: null,
    total_concessions: num(concessions),
    free_rent_months: r.freeRent > 0 ? num(r.freeRent) : null,
    concessions_ratio: a.baseRentTotal > 0 ? num((Math.abs(concessions) / a.baseRentTotal) * 100) : null,

    // Expenses
    exp_opex: nonZero(-a.opex),
    exp_taxes: nonZero(-a.retax),
    total_expenses: num(a.totalExp),
    expense_growth: null,
    remaining_lease_obligation: null,

    // Net cash flow
    noi: num(noi),
    net_cash_flow: num(a.ncf),

    // Options and rights
    options_types: text(r.options),

    // Tenant risks
    risk_security_deposit: null, risk_prepaid_rent: null, risk_letter_of_credit: null, risk_guarantor: null, risk_other: null,
  }
  return v
}

// ── Showing a value ──

export const MEASURE_UNIT: Record<Measure, string> = { "psf-yr": "$/sf/yr", "psf-mo": "$/sf/mo", total: "total term", annual: "annual total", monthly: "monthly total" }

/** The factor that turns a total over the term into the chosen unit. */
export function measureScale(measure: Measure, sf: number, term: number): number {
  const yrs = term / 12
  return measure === "psf-yr" ? 1 / (sf * yrs)
    : measure === "psf-mo" ? 1 / (sf * yrs * 12)
    : measure === "annual" ? 1 / yrs
    : measure === "monthly" ? 1 / (yrs * 12)
    : 1
}

/** The number to compare and add up, in the chosen unit. Null for text and for fields with no data. */
export function rawValue(def: FieldDef, value: FieldValue, measure: Measure, sf: number, term: number): number | null {
  if (!value || !("num" in value)) return null
  if (def.kind !== "money") return value.num
  return def.fixedTotal ? value.num : value.num * measureScale(measure, sf, term)
}

function compactMoney(v: number): string {
  const abs = Math.abs(v)
  const s = abs >= 1_000_000 ? `${(abs / 1_000_000).toFixed(2)}M`
    : abs >= 1_000 ? abs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : abs.toFixed(2)
  return v < 0 ? `(${s})` : s
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
export function formatDate(d: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d)
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : d
}

export function formatField(def: FieldDef, value: FieldValue, measure: Measure, sf: number, term: number): string {
  if (!value) return "\u2014"
  if ("text" in value) return def.kind === "date" ? formatDate(value.text) : value.text
  const n = value.num
  switch (def.kind) {
    case "money": return compactMoney(rawValue(def, value, measure, sf, term) ?? 0)
    case "percent": return `${n.toFixed(1)}%`
    case "months": return `${Math.round(n)}`
    case "days": return `${Math.round(n)}`
    case "area": return `${Math.round(n).toLocaleString("en-US")} sf`
    default: return String(n)
  }
}

/** The unit under a KPI: the switch for dollar amounts, nothing for the rest. */
export function unitFor(def: FieldDef, measure: Measure): string {
  if (def.kind === "money") return def.fixedTotal ? "total term" : MEASURE_UNIT[measure]
  if (def.kind === "percent") return def.id === "discount_rate" ? "per year" : def.id === "irr" ? "per year" : ""
  if (def.kind === "months") return "months"
  return ""
}

// ── What is turned on ──

const KEY = "vts-proposal-fields"
type Prefs = { on: Record<string, boolean>; hideEmpty: boolean }

const loadPrefs = (): Prefs => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null")
    if (raw && typeof raw === "object" && raw.on) return { on: raw.on, hideEmpty: Boolean(raw.hideEmpty) }
  } catch { /* fall through to the defaults */ }
  return { on: {}, hideEmpty: false }
}

let prefs: Prefs = loadPrefs()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const save = (next: Prefs) => {
  prefs = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}

export const isFieldOn = (p: Prefs, id: string) => p.on[id] ?? FIELD_BY_ID[id]?.defaultOn ?? false
export const useProposalFieldPrefs = () => React.useSyncExternalStore(subscribe, () => prefs)

export function setFieldOn(id: string, on: boolean) { save({ ...prefs, on: { ...prefs.on, [id]: on } }) }
export function setGroupOn(group: GroupId, on: boolean) {
  const next = { ...prefs.on }
  FIELDS.filter(d => d.group === group).forEach(d => { next[d.id] = on })
  save({ ...prefs, on: next })
}
export function setAllFields(on: boolean) { save({ ...prefs, on: Object.fromEntries(FIELDS.map(d => [d.id, on])) }) }
export function setHideEmpty(hideEmpty: boolean) { save({ ...prefs, hideEmpty }) }
export function resetFields() { save({ on: {}, hideEmpty: false }) }
export const fieldsCustomized = (p: Prefs) => p.hideEmpty || FIELDS.some(d => isFieldOn(p, d.id) !== d.defaultOn)
