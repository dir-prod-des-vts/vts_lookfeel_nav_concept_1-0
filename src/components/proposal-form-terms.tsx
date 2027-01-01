import { ChevronDown, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { DateField as DatePick } from "@/components/date-field"
import {
  AmountWithUnit, Choice, Description, FormSection, Repeatable, Row, Unit,
} from "@/components/proposal-form-fields"
import {
  AREA_UNITS, BREAKPOINTS, BUILDOUT_UNITS, COMMISSION_FREE_RENT, COMMISSION_METHODS, COMMISSION_TYPES, COST_TYPES, CURRENCIES, ESCALATION_OCCURS, EXPENSE_TYPES,
  FREE_RENT_UNITS, MINIMUM_UNITS, NET_OR_GROSS, OBLIGATION_TYPES, OTHER_TYPES, RECOVERY_METHODS, TERM_TYPES, YEARS,
  commissionStructures, costUnits, currencySymbol, escalationUnits, expenseUnits, isObligationTerm, labelOf, newId, parkingUnits, pos, rentUnits,
  type AreaUnit, type CommissionRow, type CommissionStructure, type CostType, type CostUnit, type CurrentValues, type Currency, type ListKey, type MinimumUnit,
  type OtherPeriod, type RecoveryMethod, type RentPeriod, type TermType,
} from "@/lib/proposal-form-model"
import type { OtherRevenueType, EscalationItem } from "@/lib/budget-profile-data"

export interface SpaceOption { value: string; label: string; sf: number }

export interface TermEditorProps {
  v: CurrentValues
  /** Term length in months, for defaults. */
  term: number
  assets: string[]
  spaceOptions: SpaceOption[]
  set: <K extends keyof CurrentValues>(key: K, value: CurrentValues[K]) => void
  patch: <K extends ListKey>(key: K, id: number, change: Partial<CurrentValues[K][number]>) => void
  add: <K extends ListKey>(key: K, row: CurrentValues[K][number]) => void
  remove: (key: ListKey, id: number) => void
  isAi: (key: string) => boolean
}

/** Pick any number of spaces. The rentable size becomes the sum of what is picked. */
function SpacePicker({ options, value, onChange, disabled }: { options: SpaceOption[]; value: string[]; onChange: (next: string[]) => void; disabled?: boolean }) {
  const total = options.filter(o => value.includes(o.value)).reduce((s, o) => s + o.sf, 0)
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" className="w-full justify-between font-normal" disabled={disabled} aria-label="Spaces" />}>
        <span className="truncate">
          {!options.length ? "No spaces on file" : value.length === 0 ? "Select spaces" : value.length === 1 ? value[0] : `${value.length} spaces, ${total.toLocaleString()} sf`}
        </span>
        <ChevronDown className="h-4 w-4 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="flex max-h-72 w-72 flex-col gap-1 overflow-y-auto p-2">
        {options.map(o => (
          <Label key={o.value} htmlFor={`space-${o.value}`} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 font-normal hover:bg-muted">
            <Checkbox id={`space-${o.value}`} checked={value.includes(o.value)} onCheckedChange={c => onChange(c ? [...value, o.value] : value.filter(x => x !== o.value))} />
            <span className="flex-1 truncate">{o.label}</span>
            <span className="text-xs tabular-nums text-muted-foreground">{o.sf.toLocaleString()} sf</span>
          </Label>
        ))}
      </PopoverContent>
    </Popover>
  )
}

export function TermEditor({ v, term, assets, spaceOptions, set, patch, add, remove, isAi }: TermEditorProps) {
  const sym = currencySymbol(v.currency)
  const au = v.areaUnit
  const RENT_UNITS = rentUnits(sym, au)
  const obligation = isObligationTerm(v)
  const sumSpaces = (ids: string[]) => spaceOptions.filter(o => ids.includes(o.value)).reduce((s, o) => s + o.sf, 0)
  const pickedTotal = sumSpaces(v.spaces)
  const firstRent = v.baseRents[0]

  return (
    <div className="flex flex-col gap-4">
      <FormSection title="Overview">
        <Row label="Building" required errorKey="asset"><Choice label="Building" items={assets.map(a => ({ value: a, label: a }))} value={v.asset} onChange={x => set("asset", x)} placeholder="Select a building" disabled /></Row>
        <Row label="Spaces" hint={v.spaces.length > 1 ? `Sum of ${v.spaces.length} selected spaces: ${pickedTotal.toLocaleString()} sf` : undefined}>
          <SpacePicker options={spaceOptions} value={v.spaces} onChange={next => { set("spaces", next); const total = sumSpaces(next); if (total > 0) set("rentableArea", String(total)) }} disabled={!spaceOptions.length} />
        </Row>
        <Row label="Rentable size" required htmlFor="b-area" errorKey="rentableArea" hint={pickedTotal > 0 && pickedTotal !== pos(v.rentableArea) ? `Selected spaces add up to ${pickedTotal.toLocaleString()} sf` : undefined}>
          <Unit id="b-area" unit={au} value={v.rentableArea} onChange={x => set("rentableArea", x)} />
        </Row>
        <Row label="Currency"><Choice label="Currency" items={CURRENCIES.map(c => ({ value: c.value, label: `${c.label} (${c.symbol})` }))} value={v.currency} onChange={x => set("currency", x as Currency)} /></Row>
        <Row label="Area unit"><Choice label="Area unit" items={AREA_UNITS} value={v.areaUnit} onChange={x => set("areaUnit", x as AreaUnit)} /></Row>
        <Row label="Term type"><Choice label="Term type" items={TERM_TYPES} value={v.termType} onChange={x => set("termType", x as TermType)} /></Row>
        <Row label="Downtime" htmlFor="b-downtime" errorKey="downtime"><Unit id="b-downtime" unit="mo" value={v.downtime} onChange={x => set("downtime", x)} /></Row>
        <Row label="Tenant possession"><DatePick label="Tenant possession" value={v.possessionDate} onChange={d => set("possessionDate", d ?? null)} /></Row>
        <Row label="Tenant buildout" htmlFor="b-buildout"><AmountWithUnit id="b-buildout" label="Tenant buildout" value={v.buildout} onChange={x => set("buildout", x)} unit={v.buildoutUnits} units={BUILDOUT_UNITS} onUnit={x => set("buildoutUnits", x)} /></Row>
        <Row label="Commencement date" required hint="Can be estimated or floating" ai={isAi("commencementDate")} errorKey="commencementDate"><DatePick label="Commencement date" value={v.commencementDate} onChange={d => set("commencementDate", d ?? null)} /></Row>
        <Row label="Term duration" required htmlFor="b-term" ai={isAi("term")} errorKey="term"><Unit id="b-term" unit="mo" value={v.term} onChange={x => set("term", x)} /></Row>
        <Row label="Rent commencement" errorKey="rentCommencementDate"><DatePick label="Rent commencement" value={v.rentCommencementDate} onChange={d => set("rentCommencementDate", d ?? null)} /></Row>
        <Row label="Lock-in end" errorKey="lockInEndDate"><DatePick label="Lock-in end" value={v.lockInEndDate} onChange={d => set("lockInEndDate", d ?? null)} /></Row>
      </FormSection>

      {!obligation && <>
        <FormSection title="Income">
          <Repeatable title="Base rent" required listKey="baseRents" items={v.baseRents} onRemove={id => remove("baseRents", id)}
            onAdd={() => add("baseRents", { id: newId(), beginIn: String(term ? Math.min(term, Math.round(term / 2) + 1) : 13), rent: "", period: firstRent?.period ?? "rsf/year", description: "" })}>
            {(r, i) => <>
              <Row label="Starts (mo)" required htmlFor={`br-start-${r.id}`}><Input id={`br-start-${r.id}`} inputMode="numeric" value={r.beginIn} disabled={i === 0} onChange={e => patch("baseRents", r.id, { beginIn: e.target.value })} /></Row>
              <Row label="Amount" required htmlFor={`br-rent-${r.id}`} ai={isAi("baseRent") && r.id === firstRent?.id}><AmountWithUnit id={`br-rent-${r.id}`} label="Base rent" value={r.rent} onChange={x => patch("baseRents", r.id, { rent: x })} unit={r.period} units={RENT_UNITS} onUnit={x => patch("baseRents", r.id, { period: x as RentPeriod })} /></Row>
              <Description id={`br-desc-${r.id}`} value={r.description} onChange={x => patch("baseRents", r.id, { description: x })} />
            </>}
          </Repeatable>
          <Repeatable title="Base rent escalation" listKey="escalations" items={v.escalations} onRemove={id => remove("escalations", id)}
            onAdd={() => add("escalations", { id: newId(), beginIn: "13", escalation: "", escalationType: "percentage", recurrence: "12", description: "" })}>
            {r => <>
              <Row label="Starts (mo)" required htmlFor={`esc-start-${r.id}`}><Input id={`esc-start-${r.id}`} inputMode="numeric" value={r.beginIn} onChange={e => patch("escalations", r.id, { beginIn: e.target.value })} /></Row>
              <Row label="Amount" required htmlFor={`esc-amt-${r.id}`} ai={isAi("escalation") && r.id === v.escalations[0]?.id}><AmountWithUnit id={`esc-amt-${r.id}`} label="Escalation" value={r.escalation} onChange={x => patch("escalations", r.id, { escalation: x })} unit={r.escalationType} units={escalationUnits(sym, au)} onUnit={x => patch("escalations", r.id, { escalationType: x as EscalationItem["escalationType"] })} /></Row>
              <Row label="Occurs"><Choice label="Occurs" items={ESCALATION_OCCURS} value={r.recurrence} onChange={x => patch("escalations", r.id, { recurrence: x })} /></Row>
              <Description id={`esc-desc-${r.id}`} value={r.description} onChange={x => patch("escalations", r.id, { description: x })} />
            </>}
          </Repeatable>
          <Repeatable title="Free rent" listKey="freeRents" items={v.freeRents} onRemove={id => remove("freeRents", id)}
            onAdd={() => add("freeRents", { id: newId(), beginIn: "1", duration: "", percentage: "100", freeRentType: "net", description: "" })}>
            {r => <>
              <Row label="Starts (mo)" required htmlFor={`fr-start-${r.id}`}><Input id={`fr-start-${r.id}`} inputMode="numeric" value={r.beginIn} onChange={e => patch("freeRents", r.id, { beginIn: e.target.value })} /></Row>
              <Row label="Duration" required htmlFor={`fr-dur-${r.id}`} ai={isAi("freeRent") && r.id === v.freeRents[0]?.id}><Unit id={`fr-dur-${r.id}`} unit="mo" value={r.duration} onChange={x => patch("freeRents", r.id, { duration: x })} /></Row>
              <Row label="Amount free" required htmlFor={`fr-pct-${r.id}`}><AmountWithUnit id={`fr-pct-${r.id}`} label="Amount free" value={r.percentage} onChange={x => patch("freeRents", r.id, { percentage: x })} unit={r.freeRentType} units={FREE_RENT_UNITS} onUnit={x => patch("freeRents", r.id, { freeRentType: x as "net" | "gross" })} /></Row>
              <Description id={`fr-desc-${r.id}`} value={r.description} onChange={x => patch("freeRents", r.id, { description: x })} />
            </>}
          </Repeatable>
          <Repeatable title="Percentage rent" listKey="percentageRents" items={v.percentageRents} onRemove={id => remove("percentageRents", id)}
            onAdd={() => add("percentageRents", { id: newId(), beginIn: "1", minimumGuarantee: "", minimumUnit: "year", sales: "", salesGrowth: "", breakpoint: "natural", unnaturalBreakpoint: "", rate: "6", steps: [], description: "" })}>
            {r => <>
              <Row label="Start month" htmlFor={`pr-start-${r.id}`}><Input id={`pr-start-${r.id}`} inputMode="numeric" value={r.beginIn} onChange={e => patch("percentageRents", r.id, { beginIn: e.target.value })} /></Row>
              <Row label="Minimum guarantee" htmlFor={`pr-min-${r.id}`}><AmountWithUnit id={`pr-min-${r.id}`} label="Minimum guarantee" value={r.minimumGuarantee} onChange={x => patch("percentageRents", r.id, { minimumGuarantee: x })} unit={r.minimumUnit} units={MINIMUM_UNITS.map(m => ({ value: m.value, label: m.value === "rsf/year" ? `${sym}/${au}/yr` : m.value === "month" ? `${sym}/mo` : `${sym}/yr` }))} onUnit={x => patch("percentageRents", r.id, { minimumUnit: x as MinimumUnit })} /></Row>
              <Row label="Projected year 1 sales" htmlFor={`pr-sales-${r.id}`}><Unit id={`pr-sales-${r.id}`} prefix={sym} unit="/yr" value={r.sales} onChange={x => patch("percentageRents", r.id, { sales: x })} /></Row>
              <Row label="Annual sales growth" htmlFor={`pr-growth-${r.id}`}><Unit id={`pr-growth-${r.id}`} unit="%/yr" value={r.salesGrowth} onChange={x => patch("percentageRents", r.id, { salesGrowth: x })} /></Row>
              <Row label="Sales overage breakpoints"><Choice label="Breakpoint" items={BREAKPOINTS} value={r.breakpoint} onChange={x => patch("percentageRents", r.id, { breakpoint: x as "natural" | "unnatural" })} /></Row>
              {r.breakpoint === "unnatural" && (
                <Row label="Sales exceeding" htmlFor={`pr-bp-${r.id}`}><Unit id={`pr-bp-${r.id}`} prefix={sym} unit="/yr" value={r.unnaturalBreakpoint} onChange={x => patch("percentageRents", r.id, { unnaturalBreakpoint: x })} /></Row>
              )}
              <Row label="Overage rate" htmlFor={`pr-rate-${r.id}`} hint="The rate for lease year 1. Add steps to change it in later years."><Unit id={`pr-rate-${r.id}`} unit="% of sales" value={r.rate} onChange={x => patch("percentageRents", r.id, { rate: x })} /></Row>
              <div className="flex flex-col gap-2 rounded-lg bg-muted/40 p-3">
                <p className="text-sm font-medium text-foreground">Stepped overage rate</p>
                {r.steps.length === 0 && <p className="text-xs text-muted-foreground">One rate applies for the whole term.</p>}
                {r.steps.map(s => (
                  <div key={s.id} className="flex items-end gap-2">
                    <div className="flex basis-0 grow flex-col gap-1.5">
                      <Label htmlFor={`prs-from-${s.id}`} className="text-xs font-normal text-muted-foreground">From lease year</Label>
                      <Input id={`prs-from-${s.id}`} inputMode="numeric" value={s.fromYear} onChange={e => patch("percentageRents", r.id, { steps: r.steps.map(x => x.id === s.id ? { ...x, fromYear: e.target.value } : x) })} />
                    </div>
                    <div className="flex basis-0 grow flex-col gap-1.5">
                      <Label htmlFor={`prs-rate-${s.id}`} className="text-xs font-normal text-muted-foreground">Rate</Label>
                      <Unit id={`prs-rate-${s.id}`} unit="%" value={s.rate} onChange={x => patch("percentageRents", r.id, { steps: r.steps.map(y => y.id === s.id ? { ...y, rate: x } : y) })} />
                    </div>
                    <Button variant="ghost" size="icon" aria-label="Remove rate step" onClick={() => patch("percentageRents", r.id, { steps: r.steps.filter(x => x.id !== s.id) })}><Trash2 /></Button>
                  </div>
                ))}
                <Button variant="outline" size="xs" className="self-end" onClick={() => patch("percentageRents", r.id, { steps: [...r.steps, { id: newId(), fromYear: String(r.steps.length + 2), rate: "" }] })}><Plus />Add rate step</Button>
              </div>
              <Description id={`pr-desc-${r.id}`} value={r.description} onChange={x => patch("percentageRents", r.id, { description: x })} />
            </>}
          </Repeatable>
        </FormSection>

        <FormSection title="Retail terms" defaultOpen={Boolean(v.zoneARent || v.itza)}>
          <Row label="Zone A rent" htmlFor="b-zonea" hint="Rent for the first slice of the shop front, the Zone A rate"><Unit id="b-zonea" prefix={sym} unit={`/${au}/yr`} value={v.zoneARent} onChange={x => set("zoneARent", x)} /></Row>
          <Row label="ITZA" htmlFor="b-itza" hint="Area in terms of Zone A, the shop weighted to Zone A"><Unit id="b-itza" unit={`${au} ITZA`} value={v.itza} onChange={x => set("itza", x)} /></Row>
          {pos(v.zoneARent) > 0 && pos(v.itza) > 0 && pos(v.rentableArea) > 0 && firstRent && (
            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/40 p-3">
              <p className="text-sm text-foreground">Zone A rent over ITZA works out to {sym}{((pos(v.zoneARent) * pos(v.itza)) / pos(v.rentableArea)).toFixed(2)}/{au}/yr on the rentable size.</p>
              <Button variant="outline" size="sm" className="shrink-0" onClick={() => patch("baseRents", firstRent.id, { rent: ((pos(v.zoneARent) * pos(v.itza)) / pos(v.rentableArea)).toFixed(2), period: "rsf/year" })}>Use as base rent</Button>
            </div>
          )}
        </FormSection>

        <FormSection title="Other income">
          <Repeatable title="Other income" listKey="otherIncome" items={v.otherIncome} onRemove={id => remove("otherIncome", id)}
            onAdd={() => add("otherIncome", { id: newId(), type: "parking", beginIn: "1", duration: "", amount: "", period: "quantity/month", growth: "", quantity: "", description: "" })}>
            {r => {
              const units = r.type === "parking" ? [...RENT_UNITS, ...parkingUnits(sym)] : RENT_UNITS
              return <>
                <Row label="Type"><Choice label="Other income type" items={OTHER_TYPES} value={r.type} onChange={x => patch("otherIncome", r.id, { type: x as OtherRevenueType, period: x === "parking" ? r.period : (r.period.startsWith("quantity") ? "month" : r.period) })} /></Row>
                <Row label="Starts (mo)" htmlFor={`oi-start-${r.id}`}><Input id={`oi-start-${r.id}`} inputMode="numeric" value={r.beginIn} onChange={e => patch("otherIncome", r.id, { beginIn: e.target.value })} /></Row>
                <Row label="Duration (mo)" htmlFor={`oi-dur-${r.id}`}><Input id={`oi-dur-${r.id}`} inputMode="numeric" value={r.duration} placeholder="Full term" onChange={e => patch("otherIncome", r.id, { duration: e.target.value })} /></Row>
                <Row label="Amount" htmlFor={`oi-amt-${r.id}`}><AmountWithUnit id={`oi-amt-${r.id}`} label="Other income" value={r.amount} onChange={x => patch("otherIncome", r.id, { amount: x })} unit={r.period} units={units} onUnit={x => patch("otherIncome", r.id, { period: x as OtherPeriod })} /></Row>
                <Row label="Growth rate" htmlFor={`oi-growth-${r.id}`}><Unit id={`oi-growth-${r.id}`} unit="%/yr" value={r.growth} onChange={x => patch("otherIncome", r.id, { growth: x })} /></Row>
                {r.type === "parking" && (
                  <Row label="Quantity" htmlFor={`oi-qty-${r.id}`} hint={r.period.startsWith("quantity") ? undefined : "Does not affect calculations"}>
                    <Input id={`oi-qty-${r.id}`} inputMode="numeric" value={r.quantity} onChange={e => patch("otherIncome", r.id, { quantity: e.target.value })} />
                  </Row>
                )}
                <Description id={`oi-desc-${r.id}`} value={r.description} onChange={x => patch("otherIncome", r.id, { description: x })} />
              </>
            }}
          </Repeatable>
        </FormSection>

        <FormSection title="Expenses and recoveries">
          <Row label="Expense growth rate" htmlFor="b-exp-growth" hint="Applies to every expense in this term unless a line sets its own"><Unit id="b-exp-growth" unit="%/yr" value={v.expenseGrowth} onChange={x => set("expenseGrowth", x)} /></Row>
          <Repeatable title="Expense or recovery" listKey="expenses" items={v.expenses} onRemove={id => remove("expenses", id)}
            onAdd={() => add("expenses", { id: newId(), type: "", recoveryMethod: "net", baseYear: "", amount: "", period: "rsf/year", growth: "", expenseStop: "", recoveryAmount: "", description: "" })}>
            {r => <>
              <Row label="Type"><Choice label="Expense type" items={EXPENSE_TYPES} value={r.type} onChange={x => patch("expenses", r.id, { type: x })} placeholder="Select expense or recovery" /></Row>
              <Row label="Recovery method"><Choice label="Recovery method" items={RECOVERY_METHODS} value={r.recoveryMethod} onChange={x => patch("expenses", r.id, { recoveryMethod: x as RecoveryMethod })} /></Row>
              {r.recoveryMethod === "modified_gross" && (
                <Row label="Base year"><Choice label="Base year" items={YEARS} value={r.baseYear} onChange={x => patch("expenses", r.id, { baseYear: x })} placeholder="Select a year" /></Row>
              )}
              <Row label="Expense amount" htmlFor={`ex-amt-${r.id}`}><AmountWithUnit id={`ex-amt-${r.id}`} label="Expense amount" value={r.amount} onChange={x => patch("expenses", r.id, { amount: x })} unit={r.period} units={expenseUnits(sym, au)} onUnit={x => patch("expenses", r.id, { period: x as "rsf/year" | "rsf/month" })} /></Row>
              <Row label="Growth rate" htmlFor={`ex-growth-${r.id}`} hint={r.growth.trim() === "" ? `Uses the term rate of ${v.expenseGrowth || 0}%` : undefined}><Unit id={`ex-growth-${r.id}`} unit="%/yr" value={r.growth} onChange={x => patch("expenses", r.id, { growth: x })} /></Row>
              {r.recoveryMethod === "modified_gross" && (
                <Row label="Expense stop" htmlFor={`ex-stop-${r.id}`}><Unit id={`ex-stop-${r.id}`} prefix={sym} unit={`/${au}/yr`} value={r.expenseStop} onChange={x => patch("expenses", r.id, { expenseStop: x })} /></Row>
              )}
              {r.recoveryMethod === "amount" && (
                <Row label="Recovery amount" htmlFor={`ex-rec-${r.id}`}><Unit id={`ex-rec-${r.id}`} prefix={sym} unit={`/${au}/yr`} value={r.recoveryAmount} onChange={x => patch("expenses", r.id, { recoveryAmount: x })} /></Row>
              )}
              <Description id={`ex-desc-${r.id}`} value={r.description} onChange={x => patch("expenses", r.id, { description: x })} />
            </>}
          </Repeatable>
          <Repeatable title="Cost" listKey="costs" items={v.costs} onRemove={id => remove("costs", id)}
            onAdd={() => add("costs", { id: newId(), type: "tenant_improvement", occurs: "1", amount: "", unit: "rsf", description: "" })}>
            {r => <>
              <Row label="Type"><Choice label="Cost type" items={COST_TYPES} value={r.type} onChange={x => patch("costs", r.id, { type: x as CostType, unit: x === "lease_incentive" || x === "other_credit" ? r.unit : r.unit === "months_rent" ? "total" : r.unit })} /></Row>
              <Row label="Occurs (mo)" htmlFor={`co-occ-${r.id}`}><Input id={`co-occ-${r.id}`} inputMode="numeric" value={r.occurs} onChange={e => patch("costs", r.id, { occurs: e.target.value })} /></Row>
              <Row label="Amount" htmlFor={`co-amt-${r.id}`} ai={isAi("ti") && r.id === v.costs[0]?.id}><AmountWithUnit id={`co-amt-${r.id}`} label="Cost amount" value={r.amount} onChange={x => patch("costs", r.id, { amount: x })} unit={r.unit} units={costUnits(sym, au, r.type === "lease_incentive" || r.type === "other_credit")} onUnit={x => patch("costs", r.id, { unit: x as CostUnit })} /></Row>
              <Description id={`co-desc-${r.id}`} value={r.description} onChange={x => patch("costs", r.id, { description: x })} />
            </>}
          </Repeatable>
          <Repeatable title="Commission" listKey="commissions" items={v.commissions} onRemove={id => remove("commissions", id)}
            onAdd={() => add("commissions", { id: newId(), repType: "tenant_rep", broker: "", date: null, structure: "%", amount: "", periods: [{ id: newId(), fromYear: "1", toYear: "", amount: "" }], payoutMonth: "1", netOrGross: "gross", freeRent: "amortize_over_term", description: "", method: "single", splitFirst: "50", splitSecondMonth: "1" })}>
            {r => <>
              <Row label="Type"><Choice label="Commission type" items={COMMISSION_TYPES} value={r.repType} onChange={x => patch("commissions", r.id, { repType: x as "tenant_rep" | "landlord" })} /></Row>
              <Row label="Broker" htmlFor={`cm-broker-${r.id}`}><Input id={`cm-broker-${r.id}`} value={r.broker} onChange={e => patch("commissions", r.id, { broker: e.target.value })} /></Row>
              <Row label="Date"><DatePick label="Commission date" value={r.date} onChange={d => patch("commissions", r.id, { date: d ?? null })} /></Row>
              <Row label="Structure"><Choice label="Commission structure" items={commissionStructures(sym, au)} value={r.structure} onChange={x => patch("commissions", r.id, { structure: x as CommissionStructure })} /></Row>
              {r.structure === "%" ? (
                <div className="flex flex-col gap-2 rounded-lg bg-muted/40 p-3">
                  <p className="text-sm font-medium text-foreground">Commission period</p>
                  {r.periods.map(p => (
                    <div key={p.id} className="flex items-end gap-2">
                      <div className="flex basis-0 grow flex-col gap-1.5">
                        <Label htmlFor={`cp-from-${p.id}`} className="text-xs font-normal text-muted-foreground">From year</Label>
                        <Input id={`cp-from-${p.id}`} inputMode="numeric" value={p.fromYear} onChange={e => patch("commissions", r.id, { periods: r.periods.map(x => x.id === p.id ? { ...x, fromYear: e.target.value } : x) })} />
                      </div>
                      <div className="flex basis-0 grow flex-col gap-1.5">
                        <Label htmlFor={`cp-to-${p.id}`} className="text-xs font-normal text-muted-foreground">To year</Label>
                        <Input id={`cp-to-${p.id}`} inputMode="numeric" placeholder="End of term" value={p.toYear} onChange={e => patch("commissions", r.id, { periods: r.periods.map(x => x.id === p.id ? { ...x, toYear: e.target.value } : x) })} />
                      </div>
                      <div className="flex basis-0 grow flex-col gap-1.5">
                        <Label htmlFor={`cp-amt-${p.id}`} className="text-xs font-normal text-muted-foreground">Amount</Label>
                        <Unit id={`cp-amt-${p.id}`} unit="%" value={p.amount} onChange={x => patch("commissions", r.id, { periods: r.periods.map(y => y.id === p.id ? { ...y, amount: x } : y) })} />
                      </div>
                      {r.periods.length > 1 && (
                        <Button variant="ghost" size="icon" aria-label="Remove commission period" onClick={() => patch("commissions", r.id, { periods: r.periods.filter(x => x.id !== p.id) })}><Trash2 /></Button>
                      )}
                    </div>
                  ))}
                  <Button variant="outline" size="xs" className="self-end" onClick={() => patch("commissions", r.id, { periods: [...r.periods, { id: newId(), fromYear: "", toYear: "", amount: "" }] })}>
                    <Plus />Add commission period
                  </Button>
                </div>
              ) : (
                <Row label="Amount" htmlFor={`cm-amt-${r.id}`}><Unit id={`cm-amt-${r.id}`} unit={labelOf(commissionStructures(sym, au), r.structure)} value={r.amount} onChange={x => patch("commissions", r.id, { amount: x })} /></Row>
              )}
              <Row label="Calculation method"><Choice label="Commission calculation method" items={COMMISSION_METHODS} value={r.method} onChange={x => patch("commissions", r.id, { method: x as CommissionRow["method"] })} /></Row>
              <Row label={r.method === "split" ? "First payment month" : "Payout month"} htmlFor={`cm-pay-${r.id}`}><Input id={`cm-pay-${r.id}`} inputMode="numeric" value={r.payoutMonth} onChange={e => patch("commissions", r.id, { payoutMonth: e.target.value })} /></Row>
              {r.method === "split" && <>
                <Row label="First payment" htmlFor={`cm-split-${r.id}`}><Unit id={`cm-split-${r.id}`} unit="% of commission" value={r.splitFirst} onChange={x => patch("commissions", r.id, { splitFirst: x })} /></Row>
                <Row label="Second payment month" htmlFor={`cm-split2-${r.id}`}><Input id={`cm-split2-${r.id}`} inputMode="numeric" value={r.splitSecondMonth} onChange={e => patch("commissions", r.id, { splitSecondMonth: e.target.value })} /></Row>
              </>}
              {r.structure === "%" && <>
                <Row label="Net or gross"><Choice label="Net or gross" items={NET_OR_GROSS} value={r.netOrGross} onChange={x => patch("commissions", r.id, { netOrGross: x as "gross" | "net" })} /></Row>
                <Row label="Free rent"><Choice label="Commission free rent" items={COMMISSION_FREE_RENT} value={r.freeRent} onChange={x => patch("commissions", r.id, { freeRent: x as CommissionRow["freeRent"] })} /></Row>
              </>}
              <Description id={`cm-desc-${r.id}`} value={r.description} onChange={x => patch("commissions", r.id, { description: x })} />
            </>}
          </Repeatable>
        </FormSection>
      </>}

      <FormSection title="Straight-line balance" defaultOpen={v.termType === "Straight-line balance" || v.straightLines.length > 0}>
        <p className="text-sm text-muted-foreground">The straight-line rent balance carried over from a prior lease. It is recorded with the proposal and is not part of the cash flow.</p>
        <Repeatable title="Straight-line balance" required={v.termType === "Straight-line balance"} listKey="straightLines" items={v.straightLines} onRemove={id => remove("straightLines", id)}
          onAdd={() => add("straightLines", { id: newId(), amount: "", asOf: null, description: "" })}>
          {r => <>
            <Row label="Balance" required htmlFor={`sl-amt-${r.id}`}><Unit id={`sl-amt-${r.id}`} prefix={sym} unit="" value={r.amount} onChange={x => patch("straightLines", r.id, { amount: x })} /></Row>
            <Row label="As of"><DatePick label="Straight-line balance as of" value={r.asOf} onChange={d => patch("straightLines", r.id, { asOf: d ?? null })} /></Row>
            <Description id={`sl-desc-${r.id}`} value={r.description} onChange={x => patch("straightLines", r.id, { description: x })} />
          </>}
        </Repeatable>
      </FormSection>

      <FormSection title="Remaining lease obligations" defaultOpen={v.termType === "Remaining lease obligations" || v.obligations.length > 0}>
        <p className="text-sm text-muted-foreground">What the tenant still owes on the prior lease. It is recorded with the proposal and is not part of the cash flow.</p>
        <Repeatable title="Remaining obligation" required={v.termType === "Remaining lease obligations"} listKey="obligations" items={v.obligations} onRemove={id => remove("obligations", id)}
          onAdd={() => add("obligations", { id: newId(), type: "Remaining base rent", monthsRemaining: "", amount: "", period: "total", description: "" })}>
          {r => <>
            <Row label="Type"><Choice label="Obligation type" items={OBLIGATION_TYPES} value={r.type} onChange={x => patch("obligations", r.id, { type: x })} /></Row>
            <Row label="Months remaining" htmlFor={`ob-mo-${r.id}`}><Unit id={`ob-mo-${r.id}`} unit="mo" value={r.monthsRemaining} onChange={x => patch("obligations", r.id, { monthsRemaining: x })} /></Row>
            <Row label="Amount" required htmlFor={`ob-amt-${r.id}`}>
              <AmountWithUnit id={`ob-amt-${r.id}`} label="Obligation amount" value={r.amount} onChange={x => patch("obligations", r.id, { amount: x })} unit={r.period}
                units={[{ value: "total", label: "Total" }, { value: "month", label: `${sym}/mo` }, { value: "year", label: `${sym}/yr` }]} onUnit={x => patch("obligations", r.id, { period: x as "month" | "year" | "total" })} />
            </Row>
            <Description id={`ob-desc-${r.id}`} value={r.description} onChange={x => patch("obligations", r.id, { description: x })} />
          </>}
        </Repeatable>
      </FormSection>
    </div>
  )
}
