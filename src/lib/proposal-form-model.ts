import type { BudgetInputs, EscalationItem, LeaseStructure, OtherRevenueType } from "@/lib/budget-profile-data"

// The proposal form's data model: option lists, row shapes, the shape of a whole proposal with up to seven terms,
// validation, and what is kept in this browser (property defaults and the full form for each saved proposal).
// Fields, labels and tabs follow the legacy proposal form (deals/forms/proposal-form).

export type Opt<T extends string = string> = { value: T; label: string }
export type RentPeriod = "rsf/year" | "rsf/month" | "year" | "month"
export type OtherPeriod = RentPeriod | "quantity/month" | "quantity/year"
export type RecoveryMethod = "net" | "gross" | "modified_gross" | "amount"
export type CostType = "tenant_improvement" | "building_improvement" | "lease_incentive" | "other_credit"
export type CostUnit = "rsf" | "total" | "months_rent"
export type CommissionStructure = "%" | "months" | "total" | "rsf" | "rsf/year"
export type ProposalType = "landlord" | "tenant" | "final" | "scenario"
export type TermType = BudgetInputs["dealType"] | "Straight-line balance" | "Remaining lease obligations"
export type Currency = "USD" | "CAD" | "GBP" | "EUR" | "AUD"
export type AreaUnit = "sf" | "sm"

export const MAX_TERMS = 7

export const LEASE_TYPES: Opt<LeaseStructure>[] = [
  { value: "full service", label: "Full service gross" },
  { value: "modified gross", label: "Modified gross" },
  { value: "triple net", label: "Triple net" },
]
export const YEARS: Opt[] = [2025, 2026, 2027, 2028].map(y => ({ value: String(y), label: String(y) }))
export const PROPOSAL_TYPES: Opt<ProposalType>[] = [
  { value: "landlord", label: "Landlord" }, { value: "tenant", label: "Tenant" }, { value: "final", label: "Final" }, { value: "scenario", label: "Scenario" },
]
export const RENEWAL_OPTIONS: Opt[] = ["None", "1x5yr @ FMV", "2x5yr @ FMV", "1x10yr @ FMV"].map(v => ({ value: v, label: v }))
export const TERM_TYPES: Opt<TermType>[] = [
  { value: "New deal", label: "New deal" }, { value: "Renewal", label: "Renewal" }, { value: "Expansion", label: "Expansion" },
  { value: "Straight-line balance", label: "Straight-line balance" }, { value: "Remaining lease obligations", label: "Remaining lease obligations" },
]
export const BUILDOUT_UNITS: Opt[] = [{ value: "months", label: "Months" }, { value: "weeks", label: "Weeks" }, { value: "days", label: "Days" }]
export const CURRENCIES: (Opt<Currency> & { symbol: string })[] = [
  { value: "USD", label: "US dollar", symbol: "$" }, { value: "CAD", label: "Canadian dollar", symbol: "C$" }, { value: "GBP", label: "British pound", symbol: "£" },
  { value: "EUR", label: "Euro", symbol: "€" }, { value: "AUD", label: "Australian dollar", symbol: "A$" },
]
export const AREA_UNITS: Opt<AreaUnit>[] = [{ value: "sf", label: "Square feet" }, { value: "sm", label: "Square meters" }]
export const currencySymbol = (c: Currency) => CURRENCIES.find(x => x.value === c)?.symbol ?? "$"

/** Unit pickers that carry the term's currency symbol and area unit. */
export const rentUnits = (sym: string, au: string): Opt<RentPeriod>[] => [
  { value: "rsf/year", label: `${sym}/${au}/yr` }, { value: "rsf/month", label: `${sym}/${au}/mo` }, { value: "year", label: `${sym}/yr` }, { value: "month", label: `${sym}/mo` },
]
export const escalationUnits = (sym: string, au: string): Opt<EscalationItem["escalationType"]>[] => [{ value: "percentage", label: "%" }, { value: "bump", label: `${sym}/${au}/yr` }]
export const parkingUnits = (sym: string): Opt<OtherPeriod>[] => [{ value: "quantity/month", label: `${sym}/space/mo` }, { value: "quantity/year", label: `${sym}/space/yr` }]
export const expenseUnits = (sym: string, au: string): Opt<"rsf/year" | "rsf/month">[] => [{ value: "rsf/year", label: `${sym}/${au}/yr` }, { value: "rsf/month", label: `${sym}/${au}/mo` }]
export const costUnits = (sym: string, au: string, incentive: boolean): Opt<CostUnit>[] => [
  { value: "rsf", label: `${sym}/${au}` }, { value: "total", label: "Total" },
  ...(incentive ? [{ value: "months_rent" as CostUnit, label: "Months of base rent" }] : []),
]
export const commissionStructures = (sym: string, au: string): Opt<CommissionStructure>[] => [
  { value: "%", label: "% of rent" }, { value: "months", label: "Base rent months" }, { value: "total", label: sym }, { value: "rsf", label: `${sym}/${au}` }, { value: "rsf/year", label: `${sym}/${au}/yr` },
]

export const ESCALATION_OCCURS: Opt[] = [{ value: "12", label: "Annual" }, { value: "0", label: "One time" }]
export const FREE_RENT_UNITS: Opt<"net" | "gross">[] = [{ value: "net", label: "% of net: base rent" }, { value: "gross", label: "% of gross: base rent and recoveries" }]
export const BREAKPOINTS: Opt<"natural" | "unnatural">[] = [{ value: "natural", label: "Natural breakpoint" }, { value: "unnatural", label: "Unnatural breakpoint" }]
export const MINIMUM_UNITS: Opt<MinimumUnit>[] = [{ value: "year", label: "Per year" }, { value: "month", label: "Per month" }, { value: "rsf/year", label: "Per area per year" }]
export type MinimumUnit = "year" | "month" | "rsf/year"
export const OTHER_TYPES: Opt<OtherRevenueType>[] = [
  { value: "parking", label: "Parking" }, { value: "storage", label: "Storage" }, { value: "signage", label: "Signage" }, { value: "fitout", label: "Fitout" },
  { value: "promotional_charges", label: "Promotional charges" }, { value: "interest", label: "Interest" }, { value: "other", label: "Other" },
]
export const EXPENSE_TYPES: Opt[] = ["Operating expenses", "Real estate taxes", "Insurance", "Utilities", "Common area maintenance"].map(v => ({ value: v, label: v }))
export const RECOVERY_METHODS: Opt<RecoveryMethod>[] = [
  { value: "net", label: "Net" }, { value: "gross", label: "Gross" }, { value: "modified_gross", label: "Modified gross" }, { value: "amount", label: "Amount" },
]
export const COST_TYPES: Opt<CostType>[] = [
  { value: "tenant_improvement", label: "Tenant improvements" }, { value: "building_improvement", label: "Building improvements" },
  { value: "lease_incentive", label: "Lease incentives" }, { value: "other_credit", label: "Other fees" },
]
export const COMMISSION_TYPES: Opt<"tenant_rep" | "landlord">[] = [{ value: "tenant_rep", label: "Tenant" }, { value: "landlord", label: "Landlord" }]
export const COMMISSION_METHODS: Opt<"single" | "split">[] = [{ value: "single", label: "Paid in one payment" }, { value: "split", label: "Split between two payments" }]
export const NET_OR_GROSS: Opt<"gross" | "net">[] = [{ value: "gross", label: "Gross: base rent and recoveries" }, { value: "net", label: "Net: base rent" }]
export const COMMISSION_FREE_RENT: Opt<"amortize_over_term" | "occurs_in_month" | "exclude_free_rent">[] = [
  { value: "amortize_over_term", label: "Amortized over term" }, { value: "occurs_in_month", label: "Occurs in free rent months" }, { value: "exclude_free_rent", label: "Excluded from commissions calculation" },
]
export const OBLIGATION_TYPES: Opt[] = ["Remaining base rent", "Remaining operating expenses", "Unamortized tenant improvements", "Unamortized commissions", "Restoration", "Other"].map(v => ({ value: v, label: v }))

/* --------------------------------- Rows --------------------------------- */

export interface BaseRentRow { id: number; beginIn: string; rent: string; period: RentPeriod; description: string }
export interface EscalationRow { id: number; beginIn: string; escalation: string; escalationType: EscalationItem["escalationType"]; recurrence: string; description: string }
export interface FreeRentRow { id: number; beginIn: string; duration: string; percentage: string; freeRentType: "net" | "gross"; description: string }
export interface RateStepRow { id: number; fromYear: string; rate: string }
export interface PercentageRentRow {
  id: number; beginIn: string; minimumGuarantee: string; minimumUnit: MinimumUnit; sales: string; salesGrowth: string
  breakpoint: "natural" | "unnatural"; unnaturalBreakpoint: string; rate: string; steps: RateStepRow[]; description: string
}
export interface OtherIncomeRow { id: number; type: OtherRevenueType; beginIn: string; duration: string; amount: string; period: OtherPeriod; growth: string; quantity: string; description: string }
export interface ExpenseRow { id: number; type: string; recoveryMethod: RecoveryMethod; baseYear: string; amount: string; period: "rsf/year" | "rsf/month"; growth: string; expenseStop: string; recoveryAmount: string; description: string }
export interface CostRow { id: number; type: CostType; occurs: string; amount: string; unit: CostUnit; description: string }
export interface CommissionPeriodRow { id: number; fromYear: string; toYear: string; amount: string }
export interface CommissionRow {
  id: number; repType: "tenant_rep" | "landlord"; broker: string; date: Date | null; structure: CommissionStructure; amount: string; periods: CommissionPeriodRow[]
  payoutMonth: string; netOrGross: "gross" | "net"; freeRent: "amortize_over_term" | "occurs_in_month" | "exclude_free_rent"; description: string
  method: "single" | "split"; splitFirst: string; splitSecondMonth: string
}
export interface StraightLineRow { id: number; amount: string; asOf: Date | null; description: string }
export interface ObligationRow { id: number; type: string; monthsRemaining: string; amount: string; period: "month" | "year" | "total"; description: string }

/* ------------------------ Options, lease info and risks ------------------------ */

export type FieldType = "text" | "number" | "date" | "select" | "percent" | "money"
export interface EntryField { key: string; label: string; type: FieldType; unit?: string; options?: Opt[]; hint?: string }
export interface EntryKind { value: string; label: string; fields: EntryField[] }
/** One repeatable entry. Dates inside `values` are ISO strings. */
export interface EntryRow { id: number; kind: string; values: Record<string, string>; description: string }

const o = (...labels: string[]): Opt[] => labels.map(l => ({ value: l, label: l }))
const RIGHT_BASIS = o("Fair market value", "Fixed rent", "Percent of current rent")

export const OPTION_KINDS: EntryKind[] = [
  { value: "renewal", label: "Renewal option", fields: [
    { key: "count", label: "Number of options", type: "number" }, { key: "lengthMonths", label: "Length of each option", type: "number", unit: "mo" },
    { key: "basis", label: "Rent basis", type: "select", options: RIGHT_BASIS }, { key: "rent", label: "Fixed rent", type: "money", unit: "/sf/yr", hint: "Used when the basis is fixed rent" },
    { key: "noticeMonths", label: "Notice required", type: "number", unit: "mo" },
  ] },
  { value: "expansion", label: "Expansion option", fields: [
    { key: "space", label: "Space", type: "text" }, { key: "area", label: "Size", type: "number", unit: "sf" }, { key: "startsOn", label: "Available from", type: "date" },
    { key: "basis", label: "Rent basis", type: "select", options: RIGHT_BASIS }, { key: "noticeMonths", label: "Notice required", type: "number", unit: "mo" },
  ] },
  { value: "contraction", label: "Contraction option", fields: [
    { key: "area", label: "Size released", type: "number", unit: "sf" }, { key: "earliestOn", label: "Earliest exercise date", type: "date" },
    { key: "noticeMonths", label: "Notice required", type: "number", unit: "mo" }, { key: "feeAmount", label: "Fee", type: "money", unit: "total" },
  ] },
  { value: "purchase", label: "Purchase option", fields: [
    { key: "price", label: "Purchase price", type: "money", unit: "total" }, { key: "earliestOn", label: "Earliest exercise date", type: "date" },
    { key: "noticeMonths", label: "Notice required", type: "number", unit: "mo" },
  ] },
  { value: "rofo", label: "Right of first offer", fields: [
    { key: "space", label: "Space", type: "text" }, { key: "expiresOn", label: "Expires", type: "date" }, { key: "responseDays", label: "Response time", type: "number", unit: "days" },
  ] },
  { value: "rofr", label: "Right of first refusal", fields: [
    { key: "space", label: "Space", type: "text" }, { key: "expiresOn", label: "Expires", type: "date" }, { key: "responseDays", label: "Response time", type: "number", unit: "days" },
  ] },
  { value: "rofn", label: "Right of first negotiation", fields: [
    { key: "space", label: "Space", type: "text" }, { key: "expiresOn", label: "Expires", type: "date" }, { key: "responseDays", label: "Response time", type: "number", unit: "days" },
  ] },
  { value: "break", label: "Break option", fields: [
    { key: "breakOn", label: "Break date", type: "date" }, { key: "noticeMonths", label: "Notice required", type: "number", unit: "mo" },
    { key: "feeAmount", label: "Fee", type: "money", unit: "" }, { key: "feeUnit", label: "Fee basis", type: "select", options: o("Fixed amount", "Months of base rent", "Unamortized costs") },
  ] },
  { value: "co_tenancy", label: "Co-tenancy", fields: [
    { key: "threshold", label: "Occupancy threshold", type: "percent", unit: "%" }, { key: "remedy", label: "Remedy", type: "select", options: o("Reduced rent", "Termination right", "Both") },
    { key: "reducedRent", label: "Reduced rent", type: "percent", unit: "% of base rent" }, { key: "cureMonths", label: "Cure period", type: "number", unit: "mo" },
  ] },
  { value: "exclusive_use", label: "Exclusive use", fields: [
    { key: "use", label: "Exclusive use", type: "text" }, { key: "scope", label: "Scope", type: "select", options: o("Building", "Floor", "Shopping center", "Radius") },
    { key: "radiusMiles", label: "Radius", type: "number", unit: "mi", hint: "Used when the scope is a radius" },
  ] },
]

export const LEASE_INFO_KINDS: EntryKind[] = [
  { value: "insurance", label: "Insurance", fields: [
    { key: "coverage", label: "Coverage", type: "select", options: o("General liability", "Property", "Umbrella", "Workers compensation", "Other") }, { key: "amount", label: "Minimum amount", type: "money", unit: "total" },
  ] },
  { value: "hvac", label: "Hours of operation", fields: [
    { key: "weekday", label: "Weekday hours", type: "text" }, { key: "weekend", label: "Weekend hours", type: "text" },
  ] },
  { value: "parking", label: "Parking", fields: [
    { key: "spaces", label: "Spaces", type: "number" }, { key: "ratio", label: "Ratio", type: "text", hint: "For example 3 per 1,000 sf" },
  ] },
  { value: "signage", label: "Signage", fields: [
    { key: "location", label: "Location", type: "text" }, { key: "cost", label: "Cost to tenant", type: "money", unit: "total" },
  ] },
  { value: "holdover", label: "Holdover", fields: [{ key: "rate", label: "Holdover rent", type: "percent", unit: "% of base rent" }] },
  { value: "assignment", label: "Assignment and sublease", fields: [
    { key: "consent", label: "Landlord consent", type: "select", options: o("Required", "Not required", "Not unreasonably withheld") }, { key: "profitShare", label: "Profit share", type: "percent", unit: "%" },
  ] },
  { value: "relocation", label: "Relocation right", fields: [
    { key: "noticeMonths", label: "Notice required", type: "number", unit: "mo" }, { key: "paidBy", label: "Costs paid by", type: "select", options: o("Landlord", "Tenant", "Shared") },
  ] },
  { value: "other", label: "Other", fields: [{ key: "title", label: "Title", type: "text" }] },
]

export const RISK_KINDS: EntryKind[] = [
  { value: "security_deposit", label: "Security deposit", fields: [
    { key: "amount", label: "Amount", type: "money", unit: "total" }, { key: "months", label: "Months of rent", type: "number", unit: "mo" },
    { key: "form", label: "Form", type: "select", options: o("Cash", "Bond", "Other") },
  ] },
  { value: "letter_of_credit", label: "Letter of credit", fields: [
    { key: "amount", label: "Amount", type: "money", unit: "total" }, { key: "issuer", label: "Issuer", type: "text" }, { key: "expiresOn", label: "Expires", type: "date" },
    { key: "burnDown", label: "Burn down", type: "select", options: o("None", "Annual", "At milestones") },
  ] },
  { value: "prepaid_rent", label: "Prepaid rent", fields: [
    { key: "amount", label: "Amount", type: "money", unit: "total" }, { key: "months", label: "Months of rent", type: "number", unit: "mo" },
  ] },
  { value: "guarantor", label: "Guarantor", fields: [
    { key: "name", label: "Guarantor", type: "text" }, { key: "guaranteeType", label: "Type", type: "select", options: o("Corporate", "Personal") },
    { key: "cap", label: "Cap", type: "money", unit: "total" }, { key: "expiresOn", label: "Expires", type: "date" },
  ] },
  { value: "financials", label: "Financial review", fields: [
    { key: "revenue", label: "Annual revenue", type: "money", unit: "total" }, { key: "rating", label: "Credit rating", type: "text" }, { key: "reviewedOn", label: "Reviewed on", type: "date" },
  ] },
  { value: "other", label: "Other", fields: [{ key: "title", label: "Title", type: "text" }, { key: "amount", label: "Amount", type: "money", unit: "total" }] },
]

export const kindOf = (kinds: EntryKind[], kind: string) => kinds.find(k => k.value === kind) ?? kinds[0]

let nextId = 100
export const newId = () => ++nextId

export function blankEntry(kinds: EntryKind[], kind = kinds[0].value): EntryRow {
  return { id: newId(), kind, values: {}, description: "" }
}

/* --------------------------------- Values --------------------------------- */

/** Everything that belongs to one term. A proposal can carry up to seven. */
export interface TermValues {
  currency: Currency; areaUnit: AreaUnit
  spaces: string[]; rentableArea: string; termType: TermType; downtime: string; possessionDate: Date | null
  buildout: string; buildoutUnits: string; commencementDate: Date | null; term: string; rentCommencementDate: Date | null; lockInEndDate: Date | null
  zoneARent: string; itza: string; expenseGrowth: string
  baseRents: BaseRentRow[]; escalations: EscalationRow[]; freeRents: FreeRentRow[]; percentageRents: PercentageRentRow[]
  otherIncome: OtherIncomeRow[]; expenses: ExpenseRow[]; costs: CostRow[]; commissions: CommissionRow[]
  straightLines: StraightLineRow[]; obligations: ObligationRow[]
}
export type TermKey = keyof TermValues

/** Everything that belongs to the proposal as a whole. */
export interface ProposalValues {
  label: string; proposalType: ProposalType; notes: string; renewalOption: string; enteredDate: Date; leaseStructure: LeaseStructure; discountRate: string; executionDate: Date | null
  asset: string; options: EntryRow[]; leaseInfo: EntryRow[]; risks: EntryRow[]; nerOverride: string
}
export interface FormValues extends ProposalValues { terms: TermValues[] }
/** The proposal with one term's values on top: what the form shows for the selected term tab. */
export type CurrentValues = ProposalValues & TermValues
export type ListKey = "baseRents" | "escalations" | "freeRents" | "percentageRents" | "otherIncome" | "expenses" | "costs" | "commissions" | "straightLines" | "obligations"
export type EntryListKey = "options" | "leaseInfo" | "risks"

export const TERM_KEYS: ReadonlySet<string> = new Set<TermKey>([
  "currency", "areaUnit", "spaces", "rentableArea", "termType", "downtime", "possessionDate", "buildout", "buildoutUnits", "commencementDate", "term",
  "rentCommencementDate", "lockInEndDate", "zoneARent", "itza", "expenseGrowth", "baseRents", "escalations", "freeRents", "percentageRents", "otherIncome",
  "expenses", "costs", "commissions", "straightLines", "obligations",
])

export const num = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(/,/g, "")))
export const pos = (v: string) => { const n = num(v); return Number.isFinite(n) && n > 0 ? n : 0 }
export const month = (v: string, fallback = 1) => Math.max(1, Math.round(pos(v)) || fallback)
export const labelOf = <T extends string>(opts: Opt<T>[], v: T) => opts.find(x => x.value === v)?.label ?? v
export const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
export const fromIso = (s: string | undefined): Date | null => {
  const m = s?.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}
export const addMonths = (d: Date, m: number) => new Date(d.getFullYear(), d.getMonth() + m, d.getDate())
export const isObligationTerm = (t: Pick<TermValues, "termType">) => t.termType === "Straight-line balance" || t.termType === "Remaining lease obligations"

/** Annual amount per area unit from an amount in any rent unit. */
export const toAnnualPsf = (amount: number, period: RentPeriod, area: number) =>
  period === "rsf/year" ? amount : period === "rsf/month" ? amount * 12 : period === "year" ? (area ? amount / area : 0) : area ? (amount * 12) / area : 0

export const blankTerm = (): TermValues => ({
  currency: "USD", areaUnit: "sf", spaces: [], rentableArea: "", termType: "New deal", downtime: "", possessionDate: null,
  buildout: "", buildoutUnits: "months", commencementDate: null, term: "", rentCommencementDate: null, lockInEndDate: null,
  zoneARent: "", itza: "", expenseGrowth: "3",
  baseRents: [{ id: newId(), beginIn: "1", rent: "", period: "rsf/year", description: "" }], escalations: [], freeRents: [], percentageRents: [],
  otherIncome: [], expenses: [], costs: [], commissions: [], straightLines: [], obligations: [],
})

export const blankProposal = (): ProposalValues => ({
  label: "", proposalType: "landlord", notes: "", renewalOption: "None", enteredDate: new Date(), leaseStructure: "full service", discountRate: "", executionDate: null,
  asset: "", options: [], leaseInfo: [], risks: [], nerOverride: "",
})

/** The values the form shows for term `index`. */
export const currentOf = (v: FormValues, index: number): CurrentValues => {
  const { terms, ...proposal } = v
  return { ...proposal, ...(terms[Math.min(index, terms.length - 1)]) }
}

/** The term the rest of the app sees: the first one that carries rent. */
export const primaryIndex = (v: FormValues) => Math.max(0, v.terms.findIndex(t => !isObligationTerm(t)))

export const termLabel = (t: TermValues, i: number) => {
  const mo = Math.round(pos(t.term))
  return mo ? `Term ${i + 1}: ${mo % 12 === 0 ? `${mo / 12} yr` : `${mo} mo`}` : `Term ${i + 1}`
}

/* -------------------------------- Validation -------------------------------- */

export type IssueTab = "info" | "terms" | "options"
export interface Issue {
  id: string
  tab: IssueTab
  /** Index of the term the issue belongs to, for the terms tab. */
  term?: number
  /** A field key, scoped to its term, that the form uses to mark the field. */
  key: string
  message: string
  /** Missing issues only show once the person tries to save. Invalid ones always show. */
  kind: "missing" | "invalid"
}
export interface Validation { issues: Issue[]; warnings: { id: string; message: string }[] }

const dupes = (values: number[]) => values.filter((x, i) => values.indexOf(x) !== i)

export function validateProposal(v: FormValues): Validation {
  const issues: Issue[] = []
  const warnings: Validation["warnings"] = []
  const add = (tab: IssueTab, key: string, message: string, kind: Issue["kind"], term?: number) =>
    issues.push({ id: `${tab}:${term ?? ""}:${key}:${issues.length}`, tab, term, key, message, kind })

  if (!v.label.trim()) add("info", "label", "Add a proposal name", "missing")
  if (v.discountRate.trim() !== "" && !(num(v.discountRate) >= 0 && num(v.discountRate) <= 100)) add("info", "discountRate", "Discount rate must be between 0 and 100", "invalid")
  if (!v.asset) add("terms", "asset", "Select a building", "missing", 0)

  v.terms.forEach((t, ti) => {
    const at = (key: string, message: string, kind: Issue["kind"]) => add("terms", key, `Term ${ti + 1}: ${message}`, kind, ti)
    const area = pos(t.rentableArea)
    const term = Math.round(pos(t.term))
    if (!area) at("rentableArea", "add a rentable size", "missing")
    if (!t.commencementDate) at("commencementDate", "add a commencement date", "missing")
    if (t.term.trim() === "") at("term", "add a term duration", "missing")
    else if (!Number.isInteger(num(t.term)) || num(t.term) < 1 || num(t.term) > 600) at("term", "term duration must be a whole number from 1 to 600 months", "invalid")
    if (t.rentCommencementDate && t.commencementDate && t.rentCommencementDate < t.commencementDate) at("rentCommencementDate", "rent commencement cannot be before commencement", "invalid")
    if (t.lockInEndDate && t.commencementDate && term && (t.lockInEndDate < t.commencementDate || t.lockInEndDate > addMonths(t.commencementDate, term))) at("lockInEndDate", "lock-in end must fall within the term", "invalid")
    if (t.downtime.trim() !== "" && !(num(t.downtime) >= 0)) at("downtime", "downtime cannot be negative", "invalid")
    if (isObligationTerm(t)) {
      if (t.termType === "Straight-line balance" && !t.straightLines.some(s => num(s.amount) !== 0 && Number.isFinite(num(s.amount)))) at("straightLines", "add the straight-line balance", "missing")
      if (t.termType === "Remaining lease obligations" && !t.obligations.some(s => pos(s.amount))) at("obligations", "add a remaining obligation", "missing")
      return
    }
    if (!pos(t.baseRents[0]?.rent ?? "")) at(`baseRents.${t.baseRents[0]?.id}`, "add a base rent", "missing")

    const bound = (key: string, what: string, value: string, allowBlank = false) => {
      if (allowBlank && value.trim() === "") return
      const n = num(value)
      if (!Number.isFinite(n) || n < 1) at(key, `${what} must be month 1 or later`, "invalid")
      else if (term && n > term) at(key, `${what} must be within the ${term} month term`, "invalid")
    }
    t.baseRents.forEach((r, i) => { if (i > 0) bound(`baseRents.${r.id}`, "base rent start", r.beginIn) })
    t.escalations.forEach(e => { bound(`escalations.${e.id}`, "escalation start", e.beginIn); if (e.escalation.trim() === "" || !pos(e.escalation)) at(`escalations.${e.id}`, "escalation needs an amount", "missing") })
    t.freeRents.forEach(f => {
      bound(`freeRents.${f.id}`, "free rent start", f.beginIn)
      if (!pos(f.duration)) at(`freeRents.${f.id}`, "free rent needs a duration", "missing")
      else if (term && num(f.beginIn) + num(f.duration) - 1 > term) at(`freeRents.${f.id}`, "free rent runs past the end of the term", "invalid")
      if (num(f.percentage) > 100) at(`freeRents.${f.id}`, "free rent cannot exceed 100%", "invalid")
    })
    t.percentageRents.forEach(p => { bound(`percentageRents.${p.id}`, "percentage rent start", p.beginIn); if (num(p.rate) > 100) at(`percentageRents.${p.id}`, "percentage rent rate cannot exceed 100%", "invalid") })
    t.otherIncome.forEach(x => bound(`otherIncome.${x.id}`, "other income start", x.beginIn))
    t.costs.forEach(c => bound(`costs.${c.id}`, "cost month", c.occurs))

    const uniq = (list: { id: number; beginIn: string }[], key: string, what: string, skipFirst = false) => {
      const starts = list.map(r => Math.round(num(r.beginIn))).filter(Number.isFinite)
      const d = new Set(dupes(skipFirst ? [1, ...starts.slice(1)] : starts))
      list.forEach((r, i) => { if (d.has(Math.round(num(r.beginIn))) && !(skipFirst && i === 0)) at(`${key}.${r.id}`, `${what} start months must be unique (month ${Math.round(num(r.beginIn))} is used twice)`, "invalid") })
    }
    uniq(t.baseRents, "baseRents", "base rent", true)
    uniq(t.escalations, "escalations", "escalation")
    uniq(t.freeRents, "freeRents", "free rent")

    const seen = new Set<string>()
    t.expenses.forEach(e => {
      if (!e.type && pos(e.amount)) at(`expenses.${e.id}`, "expense needs a type", "missing")
      if (e.type && !pos(e.amount) && e.recoveryMethod !== "gross") at(`expenses.${e.id}`, `${e.type.toLowerCase()} needs an amount`, "missing")
      if (e.type && seen.has(e.type)) at(`expenses.${e.id}`, `${e.type.toLowerCase()} is entered twice`, "invalid")
      seen.add(e.type)
      if (e.recoveryMethod === "modified_gross" && !e.baseYear) at(`expenses.${e.id}`, "modified gross needs a base year", "missing")
      if (e.recoveryMethod === "amount" && !pos(e.recoveryAmount)) at(`expenses.${e.id}`, "recovery amount is required", "missing")
    })

    const years = Math.ceil(term / 12)
    t.commissions.forEach(c => {
      const key = `commissions.${c.id}`
      if (c.structure === "%") {
        const ps = c.periods.map(p => ({ from: Math.round(pos(p.fromYear)), to: pos(p.toYear) ? Math.round(pos(p.toYear)) : years, rate: num(p.amount) }))
        if (!ps.some(p => p.rate > 0)) at(key, "commission needs a percentage", "missing")
        if (ps.some(p => p.rate > 100)) at(key, "commission percentage cannot exceed 100%", "invalid")
        if (ps.some(p => p.from < 1 || p.to < p.from)) at(key, "commission periods need a from year before the to year", "invalid")
        if (years && ps.some(p => p.to > years || p.from > years)) at(key, "commission periods run past the end of the term", "invalid")
        const sorted = [...ps].sort((a, b) => a.from - b.from)
        if (sorted.some((p, i) => i > 0 && p.from <= sorted[i - 1].to)) at(key, "commission periods overlap", "invalid")
      } else if (!pos(c.amount)) at(key, "commission needs an amount", "missing")
      if (c.payoutMonth.trim() !== "" && term && (num(c.payoutMonth) < 1 || num(c.payoutMonth) > term)) at(key, "commission payout month must be within the term", "invalid")
      if (c.method === "split" && (!(num(c.splitFirst) > 0) || num(c.splitFirst) >= 100)) at(key, "split commission needs a first payment between 0 and 100%", "invalid")
    })

    // A lease type that does not match how the expenses are recovered.
    const methods = new Set(t.expenses.filter(e => e.type).map(e => e.recoveryMethod))
    if (v.leaseStructure === "full service" && methods.has("net")) warnings.push({ id: `lt-fs-${ti}`, message: `Term ${ti + 1}: the lease type is full service gross, but an expense is recovered as net.` })
    if (v.leaseStructure === "triple net" && (methods.has("gross") || methods.has("modified_gross"))) warnings.push({ id: `lt-nnn-${ti}`, message: `Term ${ti + 1}: the lease type is triple net, but an expense is recovered as gross or modified gross.` })
    if (v.leaseStructure === "triple net" && t.expenses.length === 0) warnings.push({ id: `lt-nnn-empty-${ti}`, message: `Term ${ti + 1}: the lease type is triple net, but no expenses or recoveries are entered.` })
    if (v.leaseStructure === "modified gross" && t.expenses.length > 0 && !methods.has("modified_gross") && !methods.has("amount")) warnings.push({ id: `lt-mg-${ti}`, message: `Term ${ti + 1}: the lease type is modified gross, but no expense has a base year or stop.` })
  })

  // Break options need a date inside the primary term.
  const p = v.terms[primaryIndex(v)]
  const start = p?.commencementDate
  const end = start && pos(p.term) ? addMonths(start, Math.round(pos(p.term))) : null
  v.options.forEach(opt => {
    if (opt.kind !== "break") return
    const key = `options.${opt.id}`
    const d = fromIso(opt.values.breakOn)
    if (!d) { add("options", key, "Break option needs a break date", "missing"); return }
    if (start && d <= start) add("options", key, "Break date must be after the commencement date", "invalid")
    else if (end && d >= end) add("options", key, "Break date must be before the expiration date", "invalid")
    else if (p?.lockInEndDate && d < p.lockInEndDate) add("options", key, "Break date cannot be before the lock-in end", "invalid")
    if (opt.values.noticeMonths && num(opt.values.noticeMonths) < 0) add("options", key, "Break notice cannot be negative", "invalid")
  })
  v.options.forEach(opt => {
    const kind = kindOf(OPTION_KINDS, opt.kind)
    kind.fields.filter(f => f.type === "percent").forEach(f => { if (num(opt.values[f.key] ?? "") > 100) add("options", `options.${opt.id}`, `${kind.label}: ${f.label.toLowerCase()} cannot exceed 100%`, "invalid") })
  })
  return { issues, warnings }
}

/* ------------------------------ Kept in the browser ------------------------------ */

/** Defaults a person sets once for a property. New proposals for that property start from them. */
export interface PropertyDefaults { leaseStructure: LeaseStructure; discountRate: string; expenseGrowth: string; currency: Currency; areaUnit: AreaUnit }
const DEFAULTS_KEY = "vts-proposal-form-defaults"
const SNAPSHOT_KEY = "vts-proposal-form-snapshots"
const read = <T,>(key: string, fallback: T): T => { try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) ?? "{}") } } catch { return fallback } }
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage unavailable */ } }

export const loadDefaults = (asset: string): PropertyDefaults | null => read<Record<string, PropertyDefaults>>(DEFAULTS_KEY, {})[asset] ?? null
export const saveDefaults = (asset: string, d: PropertyDefaults) => write(DEFAULTS_KEY, { ...read<Record<string, PropertyDefaults>>(DEFAULTS_KEY, {}), [asset]: d })
export const clearDefaults = (asset: string) => { const all = read<Record<string, PropertyDefaults>>(DEFAULTS_KEY, {}); delete all[asset]; write(DEFAULTS_KEY, all) }

const DATE_KEYS = new Set(["enteredDate", "executionDate", "possessionDate", "commencementDate", "rentCommencementDate", "lockInEndDate", "date", "asOf"])
const snapKey = (dealId: string, label: string) => `${dealId}::${label}`

/** The full form of a saved proposal, or null when it was saved before the form kept it. */
export function loadSnapshot(dealId: string, label: string): FormValues | null {
  try {
    const raw = read<Record<string, string>>(SNAPSHOT_KEY, {})[snapKey(dealId, label)]
    if (!raw) return null
    const parsed = JSON.parse(raw, (k, val) => (DATE_KEYS.has(k) && typeof val === "string" ? new Date(val) : val)) as FormValues
    return { ...blankProposal(), ...parsed, terms: (parsed.terms?.length ? parsed.terms : [blankTerm()]).map(t => ({ ...blankTerm(), ...t })) }
  } catch { return null }
}
export const saveSnapshot = (dealId: string, label: string, v: FormValues) => write(SNAPSHOT_KEY, { ...read<Record<string, string>>(SNAPSHOT_KEY, {}), [snapKey(dealId, label)]: JSON.stringify(v) })
export function removeSnapshot(dealId: string, label: string) { const all = read<Record<string, string>>(SNAPSHOT_KEY, {}); delete all[snapKey(dealId, label)]; write(SNAPSHOT_KEY, all) }

/** Short text for the options column: renewal rights read as "2x5yr @ FMV", otherwise the kinds in use. */
export function optionsSummary(v: Pick<ProposalValues, "options" | "renewalOption">): string {
  const renewal = v.options.find(x => x.kind === "renewal")
  if (renewal && pos(renewal.values.count ?? "") && pos(renewal.values.lengthMonths ?? "")) {
    const yrs = pos(renewal.values.lengthMonths) / 12
    return `${pos(renewal.values.count)}x${Number.isInteger(yrs) ? yrs : yrs.toFixed(1)}yr @ ${(renewal.values.basis ?? "Fair market value") === "Fair market value" ? "FMV" : (renewal.values.basis ?? "FMV").toLowerCase()}`
  }
  if (v.options.length) return Array.from(new Set(v.options.map(x => kindOf(OPTION_KINDS, x.kind).label))).join(", ")
  return v.renewalOption || "None"
}
