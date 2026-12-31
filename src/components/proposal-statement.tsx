// The statement under a proposal: KPIs first, then line items that add up, in the unit the switch is set to.
// Cards and the table share this, so both show exactly the same lines in the same order.
import { cn } from "@/lib/utils"
import { variance, FAVOR_CLS, type Measure, type VarianceMode, type CompareTerms, type Variance } from "@/lib/proposal-compare"
import {
  FIELD_BY_ID, GROUPS, computeFields, formatField, isFieldOn, rawValue, unitFor,
  type FieldContext, type FieldDef, type FieldValue, type GroupId, type RoundLike,
} from "@/lib/proposal-fields"

type Prefs = Parameters<typeof isFieldOn>[0]

/** The order lines appear in. Recoveries and other income sit inside Income, so their lines follow the line they add up to. */
const SECTIONS: { id: string; label: string; fields: string[] }[] = [
  { id: "overview", label: "Overview", fields: ["label", "date_entered", "deal_type", "lease_type", "spaces", "size", "term", "downtime", "possession", "buildout_days", "buildout_months", "buildout_period", "lcd", "lock_in_end", "rcd"] },
  { id: "income", label: "Income", fields: ["base_rent", "recoveries", "rec_opex", "rec_taxes", "rec_cam", "rec_cleaning", "rec_electric", "rec_insurance", "rec_landscaping", "rec_management_fee", "rec_marketing", "rec_om", "rec_repairs", "rec_security", "rec_utilities", "rec_other", "other_income", "oi_parking", "oi_storage", "oi_signage", "oi_fitout", "oi_promotional", "oi_interest", "oi_miscellaneous", "percentage_rent", "total_income", "escalations", "avg_base_rent", "total_base_rent", "gross_rent", "zone_a", "other_income_growth"] },
  { id: "tenant-sales", label: "Tenant sales", fields: ["sales", "occupancy_cost_ratio"] },
  { id: "concessions", label: "Concessions", fields: ["free_rent", "tenant_improvements", "building_improvements", "other_fees", "lease_incentives", "commissions", "commissions_landlord", "commissions_tenant", "total_concessions", "free_rent_months", "concessions_ratio"] },
  { id: "expense", label: "Expenses", fields: ["exp_opex", "exp_taxes", "total_expenses", "expense_growth", "remaining_lease_obligation"] },
  { id: "net-cash-flow", label: "Cash flow", fields: ["noi", "net_cash_flow"] },
  { id: "options", label: "Options and rights", fields: ["options_types"] },
  { id: "tenant-risks", label: "Tenant risks", fields: ["risk_security_deposit", "risk_prepaid_rent", "risk_letter_of_credit", "risk_guarantor", "risk_other"] },
]

/** The metric the card already leads with, so the KPI strip does not repeat it. */
const LEAD_FIELD: Record<string, string> = { ner: "ner", gross: "ger", npv: "npv", gaap: "gaap_rent" }

export type Cell = { def: FieldDef; value: FieldValue; raw: number | null; text: string }
export type StatementColumn = { cells: Record<string, Cell> }

export function buildColumn(round: RoundLike, sf: number, measure: Measure, ctx: Omit<FieldContext, "sf">): StatementColumn {
  const values = computeFields(round, { ...ctx, sf })
  const cells: Record<string, Cell> = {}
  for (const [id, value] of Object.entries(values)) {
    const def = FIELD_BY_ID[id]
    cells[id] = { def, value, raw: rawValue(def, value, measure, sf, round.term), text: formatField(def, value, measure, sf, round.term) }
  }
  return { cells }
}

export type LayoutItem =
  | { kind: "section"; id: string; label: string }
  | { kind: "field"; def: FieldDef }

/** What to show: every turned-on field, in order. With hideEmpty, a field nobody in `columns` has data for is dropped. */
export function statementLayout(prefs: Prefs, columns: StatementColumn[], hideEmpty: boolean): { kpis: FieldDef[]; items: LayoutItem[] } {
  const keep = (id: string) => isFieldOn(prefs, id) && (!hideEmpty || columns.some(c => c.cells[id]?.value))
  const kpis = GROUPS.find(g => g.id === "metrics") ? Object.values(FIELD_BY_ID).filter(d => d.group === "metrics" && keep(d.id)) : []
  const items: LayoutItem[] = []
  for (const s of SECTIONS) {
    const ids = s.fields.filter(keep)
    if (!ids.length) continue
    items.push({ kind: "section", id: s.id, label: s.label })
    ids.forEach(id => items.push({ kind: "field", def: FIELD_BY_ID[id] }))
  }
  return { kpis, items }
}

export const withoutLead = (kpis: FieldDef[], lead: string) => kpis.filter(d => d.id !== LEAD_FIELD[lead])

export function cellVariance(def: FieldDef, cell: Cell | undefined, base: Cell | undefined, mode: VarianceMode): Variance | null {
  if (!cell || !base || cell.raw === null || base.raw === null) return null
  if (Math.abs(cell.raw) < 1e-9 && Math.abs(base.raw) < 1e-9) return null
  const unit = def.kind === "percent" ? "pts" : def.kind === "months" ? "mo" : def.kind === "days" ? "days" : "$"
  return variance(cell.raw, base.raw, mode, { higherIsBetter: def.higherIsBetter ?? true, unit, digits: unit === "$" ? 2 : 0 })
}

/** Puts the dollar sign inside the brackets of a negative amount. */
export const withDollar = (text: string) => (text.startsWith("(") ? `($${text.slice(1)}` : `$${text}`)

export const dollarPrefix = (def: FieldDef) => def.kind === "money" && (def.total || def.id === "base_rent") ? "$" : ""

function Var({ v, className }: { v: Variance | null; className?: string }) {
  if (!v) return null
  return <span className={cn("tabular-nums", FAVOR_CLS[v.favor], className)}>{v.text}</span>
}

/** KPIs at the top of a card. */
export function KpiStrip({ kpis, column, base, measure, showVariance, varMode }: {
  kpis: FieldDef[]; column: StatementColumn; base: StatementColumn | null; measure: Measure; showVariance: boolean; varMode: VarianceMode
}) {
  if (!kpis.length) return null
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 border-b border-border/40 px-4 py-3">
      {kpis.map(def => {
        const cell = column.cells[def.id]
        const v = showVariance ? cellVariance(def, cell, base?.cells[def.id], varMode) : null
        const unit = unitFor(def, measure)
        return (
          <div key={def.id} className="min-w-0">
            <dt className="truncate text-xxs text-muted-foreground">{def.label}</dt>
            <dd className="text-sm font-semibold tabular-nums text-foreground">
              {cell.value && def.kind === "money" ? withDollar(cell.text) : cell.text}
              {v && <Var v={v} className="ml-1.5 text-xxs font-medium" />}
            </dd>
            {unit && cell.value && <p className="truncate text-xxs text-muted-foreground">{unit}</p>}
          </div>
        )
      })}
    </dl>
  )
}

/** The line items of a card. */
export function StatementLines({ items, column, base, showVariance, varMode }: {
  items: LayoutItem[]; column: StatementColumn; base: StatementColumn | null; showVariance: boolean; varMode: VarianceMode
}) {
  if (!items.length) return <p className="text-xs text-muted-foreground">No line items are turned on. Turn some on in the compare settings.</p>
  return (
    <div className="flex flex-col">
      {items.map(item => {
        if (item.kind === "section") {
          return <p key={item.id} className="mt-3 mb-1 text-xs font-semibold text-foreground first:mt-0">{item.label}</p>
        }
        const def = item.def
        const cell = column.cells[def.id]
        const v = showVariance ? cellVariance(def, cell, base?.cells[def.id], varMode) : null
        const prefix = cell.value ? dollarPrefix(def) : ""
        return (
          <div key={def.id}>
            {def.total && <div className="mt-1.5 mb-0.5 border-t border-border/40" />}
            <div className="flex items-baseline gap-1.5 py-[3px]">
              <span className={cn("min-w-[4.5rem] flex-1 text-xs leading-snug", def.total ? "font-semibold text-foreground" : "text-muted-foreground", def.child && "pl-3", def.memo && "italic")}>{def.label}</span>
              <span className={cn("w-3 shrink-0 text-left text-xs tabular-nums text-foreground/80", def.total && "font-semibold")}>{prefix}</span>
              <span className={cn("shrink-0 whitespace-nowrap text-right text-xs tabular-nums", def.kind === "text" || def.kind === "date" ? "max-w-[7rem] truncate" : "w-[4.75rem]", def.total ? "font-semibold text-foreground" : "text-foreground/80", def.id === "net_cash_flow" && cell.raw !== null && cell.raw > 0 && "text-success")}>
                {cell.text}
              </span>
              {showVariance && <span className="w-12 shrink-0 whitespace-nowrap text-right text-xxs"><Var v={v} /></span>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export type { CompareTerms, GroupId }
