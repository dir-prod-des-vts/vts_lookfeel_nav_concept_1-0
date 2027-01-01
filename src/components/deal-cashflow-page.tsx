import * as React from "react"
import { toast } from "sonner"
import { Calculator, Download, LineChart, X } from "lucide-react"
import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts"
import { cardBase, cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { calculateCashFlow, type CashFlowInput } from "@/lib/budget-profile-data"
import type { Deal } from "@/components/deals-page"
import { CommissionCalculatorDialog } from "@/components/commission-calculator-dialog"
import { buildBudget } from "@/lib/proposal-form-build"
import { currencySymbol, currentOf, isObligationTerm, loadSnapshot, termLabel as formTermLabel, pos } from "@/lib/proposal-form-model"

// Full screen cash flow for one proposal. Page chrome follows the budget form; the content follows the
// Legacy cash flow page: deal term select with the primary metric, deal terms,
// net cash flow chart, and the schedule with NPV and total columns.

export interface CashflowRound {
  label: string
  rent: number
  ti: number
  freeRent: number
  term: number
  escalation: string
}

const DISCOUNT_RATE = 8
const OPEX_PSF = 14
const TAX_PSF = 6
const COMMENCEMENT = new Date(2027, 0, 1)
const CONFIG = { net: { label: "Net cash flow", color: "var(--chart-1)" } } satisfies ChartConfig
const MARGIN = { top: 8, right: 8, bottom: 0, left: 0 }
const RADIUS: [number, number, number, number] = [4, 4, 0, 0]
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

const compact = (n: number, sym = "$") => `${n < 0 ? "-" : ""}${sym}${Math.abs(n) >= 1_000_000 ? `${(Math.abs(n) / 1_000_000).toFixed(1)}M` : `${Math.round(Math.abs(n) / 1000)}K`}`
const longDate = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
const addMonths = (d: Date, m: number) => new Date(d.getFullYear(), d.getMonth() + m, d.getDate())

export function roundToInput(round: CashflowRound, area: number): CashFlowInput {
  const esc = parseFloat(round.escalation) || 3
  return {
    area, term: round.term, escalationRate: esc, discountRate: DISCOUNT_RATE,
    baseRents: [{ beginIn: 1, duration: round.term, period: "monthly", rent: round.rent, yearlyTotal: round.rent * area, monthlyTotal: (round.rent * area) / 12 }],
    freeRents: round.freeRent > 0 ? [{ beginIn: 1, duration: round.freeRent, freeRentType: "net", percentage: 100 }] : [],
    tiTotal: round.ti * area, biTotal: 0, incentiveTotal: 0,
    commissions: [{ repType: "landlord", firm: "Landlord broker", unit: "percentage", payoutMonth: 1, commissionScales: [{ fromYear: 1, toYear: null, rate: 4 }] }],
    reimbursableExpenses: [
      { label: "Operating expenses", recoveryMethod: "net", units: "rsf", amount: OPEX_PSF, growthRate: 3 },
      { label: "Real estate taxes", recoveryMethod: "net", units: "rsf", amount: TAX_PSF, growthRate: 3 },
    ],
    otherRevenues: [],
  }
}

type Period = {
  label: string; start: string
  baseRent: number; abated: number; opex: number; taxes: number; income: number
  ti: number; commissions: number; capital: number; net: number
}
type Metric = { key: keyof Period; label: string; bold?: boolean }

const INCOME_ROWS: Metric[] = [
  { key: "baseRent", label: "Base rent" },
  { key: "abated", label: "Abated base rent" },
  { key: "opex", label: "Opex recovery" },
  { key: "taxes", label: "Real estate tax recovery" },
  { key: "income", label: "Net operating income", bold: true },
]
const CAPITAL_ROWS: Metric[] = [
  { key: "ti", label: "Tenant improvements" },
  { key: "commissions", label: "Commissions" },
  { key: "capital", label: "Capital", bold: true },
  { key: "net", label: "Net cash flow", bold: true },
]

export function CashflowPage({ deal, rounds, selected, onSelect, onClose }: {
  deal: Deal
  rounds: CashflowRound[]
  selected: number
  onSelect: (i: number) => void
  onClose: () => void
}) {
  const [frequency, setFrequency] = React.useState<"yearly" | "monthly">("yearly")
  const [basis, setBasis] = React.useState<"total" | "area">("total")
  const [calcOpen, setCalcOpen] = React.useState(false)
  const round = rounds[selected]
  // A proposal saved from the proposal form carries its own terms, currency and area unit. Older ones use the headline terms.
  const snap = React.useMemo(() => loadSnapshot(deal.id, round.label), [deal.id, round.label])
  const [termIdx, setTermIdx] = React.useState(0)
  const idx = snap ? Math.min(termIdx, snap.terms.length - 1) : 0
  const cv = snap ? currentOf(snap, idx) : null
  const area = cv && pos(cv.rentableArea) ? pos(cv.rentableArea) : deal.sf
  const termMonths = cv && pos(cv.term) ? Math.round(pos(cv.term)) : round.term
  const sym = cv ? currencySymbol(cv.currency) : "$"
  const au = cv?.areaUnit ?? "sf"
  const commencement = cv?.commencementDate ?? COMMENCEMENT
  const discountRate = snap && snap.discountRate.trim() && Number.isFinite(Number(snap.discountRate)) ? Number(snap.discountRate) : DISCOUNT_RATE
  const built = React.useMemo(() => (cv && !isObligationTerm(cv) && pos(cv.baseRents[0]?.rent ?? "") && termMonths ? buildBudget(cv, area, termMonths, discountRate) : null), [cv, area, termMonths, discountRate])
  const input = React.useMemo(() => built?.cashFlow ?? roundToInput(round, deal.sf), [built, round, deal.sf])
  const result = React.useMemo(() => calculateCashFlow(input), [input])
  const usd = React.useCallback((n: number) => { const r = Math.round(n); return r < 0 ? `(${sym}${Math.abs(r).toLocaleString()})` : `${sym}${(r === 0 ? 0 : r).toLocaleString()}` }, [sym])
  const usd2 = React.useCallback((n: number) => { const r = Math.round(n * 100) / 100; return r < 0 ? `(${sym}${Math.abs(r).toFixed(2)})` : `${sym}${(r === 0 ? 0 : r).toFixed(2)}` }, [sym])
  const override = snap && snap.nerOverride.trim() && Number.isFinite(Number(snap.nerOverride)) ? Number(snap.nerOverride) : null
  const commissionDeal = React.useMemo(() => ({
    sf: area, termMonths, rentPsf: round.rent, escalationPct: parseFloat(round.escalation) || 3,
    tiPsf: round.ti, freeRentMonths: round.freeRent,
  }), [area, termMonths, round])
  // Split recoveries between opex and taxes by what the expenses say. Without them, the standard split.
  const recoveryShare = React.useMemo(() => {
    if (!cv || !cv.expenses.length) return OPEX_PSF / (OPEX_PSF + TAX_PSF)
    const taxes = cv.expenses.filter(e => /tax/i.test(e.type)).reduce((x, e) => x + pos(e.amount), 0)
    const all = cv.expenses.reduce((x, e) => x + pos(e.amount), 0)
    return all ? 1 - taxes / all : 1
  }, [cv])

  const toPeriod = React.useCallback((r: { baseRent: number; freeRent: number; concessions: number; recoveries: number; otherRevenue: number; net: number }, label: string, start: string, range: [number, number]): Period => {
    const ti = input.costs
      ? -input.costs.filter(c => c.category === "ti" && c.month >= range[0] && c.month <= range[1]).reduce((x, c) => x + c.amount, 0)
      : range[0] === 1 ? -input.tiTotal : 0
    const capital = -r.concessions
    return {
      label, start, baseRent: r.baseRent, abated: -r.freeRent, opex: r.recoveries * recoveryShare, taxes: r.recoveries * (1 - recoveryShare),
      income: r.baseRent - r.freeRent + r.recoveries + r.otherRevenue, ti, commissions: capital - ti, capital, net: r.net,
    }
  }, [input.tiTotal, input.costs, recoveryShare])

  const years = React.useMemo(() => result.years.map(y => toPeriod(y, `Year ${y.year}`, `${MONTHS[commencement.getMonth()]} ${commencement.getFullYear() + y.year - 1}`, [(y.year - 1) * 12 + 1, y.year * 12])), [result, toPeriod, commencement])
  const months = React.useMemo(() => result.months.map(m => {
    const d = addMonths(commencement, m.month - 1)
    return toPeriod(m, `Month ${m.month}`, `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, [m.month, m.month])
  }), [result, toPeriod, commencement])
  const periods = frequency === "yearly" ? years : months

  const scale = basis === "area" ? 1 / area : 1
  const fmt = (n: number) => (basis === "area" ? usd2(n * scale) : usd(n))
  const totalOf = (k: keyof Period) => years.reduce((s, y) => s + (y[k] as number), 0)
  const npvOf = (k: keyof Period) => years.reduce((s, y, i) => s + (y[k] as number) / Math.pow(1 + discountRate / 100, i + 1), 0)

  const chartRows = periods.map(p => ({ label: p.label, net: p.net }))
  const expiration = addMonths(commencement, termMonths)
  const termRows = [
    [
      { label: "Rentable area", value: `${area.toLocaleString()} ${au}` },
      { label: "Commencement", value: longDate(commencement) },
      { label: "Lease type", value: snap ? ({ "full service": "Full service gross", "modified gross": "Modified gross", "triple net": "Triple net" } as Record<string, string>)[snap.leaseStructure] : "Full service" },
      { label: "Free rent", value: `${round.freeRent} months` },
      { label: "Building improvements", value: usd(0) },
      { label: "Tenant commissions", value: usd(Math.abs(totalOf("commissions")) * 0.5) },
      { label: "Real estate taxes", value: snap ? (cv?.expenses.find(e => /tax/i.test(e.type)) ? `${usd2(pos(cv.expenses.find(e => /tax/i.test(e.type))!.amount))}/${au}` : "None") : `${usd2(TAX_PSF)}/sf` },
    ],
    [
      { label: "Lease term", value: `${termMonths} months` },
      { label: "Expiration", value: longDate(expiration) },
      { label: "Base rent", value: `${usd2(round.rent)}/${au}/yr` },
      { label: "Tenant improvements", value: usd(built ? Math.abs(result.totals.ti) : round.ti * deal.sf) },
      { label: "Other fees", value: usd(0) },
      { label: "Landlord commissions", value: usd(Math.abs(totalOf("commissions")) * 0.5) },
      { label: "Opex", value: snap ? (cv?.expenses.find(e => /operating/i.test(e.type)) ? `${usd2(pos(cv.expenses.find(e => /operating/i.test(e.type))!.amount))}/${au}` : "None") : `${usd2(OPEX_PSF)}/sf` },
    ],
  ]

  return (
    <div className="flex flex-1 flex-col gap-4 pb-8">
      <div className="flex items-center gap-4 py-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:h-16 sm:w-16" aria-hidden="true">
          <LineChart className="h-6 w-6 sm:h-7 sm:w-7" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="eyebrow text-xs text-muted-foreground">Cash flow</p>
          <h1 className="truncate text-xl font-medium leading-tight text-foreground sm:text-2xl lg:text-3xl">
            {deal.tenant}<span className="font-light text-muted-foreground"> | {deal.asset}</span>
          </h1>
        </div>
        <Button variant="outline" onClick={() => toast.success("Export started", { description: "The cash flow will download as an Excel file." })}>
          <Download />Export cash flow
        </Button>
        <Button variant="outline" onClick={() => setCalcOpen(true)}><Calculator />Commission calculator</Button>
        <Button variant="ghost" size="icon" className="shrink-0" aria-label="Close and go back" onClick={onClose}><X /></Button>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <Select items={rounds.map((r, i) => ({ value: String(i), label: r.label }))} value={String(selected)} onValueChange={v => { if (v !== null) onSelect(Number(v)) }}>
          <SelectTrigger className="w-72" aria-label="Deal term"><SelectValue /></SelectTrigger>
          <SelectContent>{rounds.map((r, i) => <SelectItem key={`${r.label}-${i}`} value={String(i)}>{r.label}</SelectItem>)}</SelectContent>
        </Select>
        {snap && snap.terms.length > 1 && (
          <Select items={snap.terms.map((t, i) => ({ value: String(i), label: formTermLabel(t, i) }))} value={String(idx)} onValueChange={v => { if (v !== null) setTermIdx(Number(v)) }}>
            <SelectTrigger className="w-56" aria-label="Term of the proposal"><SelectValue /></SelectTrigger>
            <SelectContent>{snap.terms.map((t, i) => <SelectItem key={i} value={String(i)}>{formTermLabel(t, i)}</SelectItem>)}</SelectContent>
          </Select>
        )}
        <div className="flex flex-col items-end gap-0.5">
          <p className="eyebrow text-xs text-muted-foreground">{override === null ? `NER/${au}/yr` : `NER/${au}/yr, override`}</p>
          <p className="text-3xl font-medium tabular-nums text-foreground">{usd2(override ?? result.ner)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className={cn(cardBase, "flex flex-col gap-3")}>
          <h2 className="text-base font-semibold text-foreground">Deal terms</h2>
          <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {termRows.map((col, i) => (
              <dl key={i} className="flex flex-col divide-y divide-border/60">
                {col.map(r => (
                  <div key={r.label} className="flex items-center justify-between gap-3 py-2">
                    <dt className="text-sm text-muted-foreground">{r.label}</dt>
                    <dd className="text-sm font-medium tabular-nums text-foreground">{r.value}</dd>
                  </div>
                ))}
              </dl>
            ))}
          </div>
        </section>

        <section className={cn(cardBase, "flex flex-col gap-3")}>
          <h2 className="text-base font-semibold text-foreground">Net cash flow</h2>
          <ChartContainer config={CONFIG} className="aspect-auto h-72 w-full">
            <BarChart data={chartRows} margin={MARGIN}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} minTickGap={12} />
              <YAxis tickFormatter={n => compact(Number(n), sym)} width={56} tickLine={false} axisLine={false} />
              <ReferenceLine y={0} stroke="var(--color-border)" />
              <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator formatter={x => usd(Number(x))} />} />
              <Bar dataKey="net" fill="var(--color-net)" radius={RADIUS} maxBarSize={frequency === "yearly" ? 40 : 10} />
            </BarChart>
          </ChartContainer>
        </section>
      </div>

      <section className={cn(cardBase, "flex flex-col gap-4")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">Cash flow</h2>
          <div className="flex flex-wrap items-center gap-2">
            <ToggleGroup type="single" value={basis} onValueChange={v => { if (typeof v === "string" && v) setBasis(v as "total" | "area") }} className={FILTER_TAB_GROUP_CLS} aria-label="Show amounts as">
              <ToggleGroupItem value="total" size="sm" className={FILTER_TAB_ITEM_CLS}>Total</ToggleGroupItem>
              <ToggleGroupItem value="area" size="sm" className={FILTER_TAB_ITEM_CLS}>{`Per ${au}`}</ToggleGroupItem>
            </ToggleGroup>
            <ToggleGroup type="single" value={frequency} onValueChange={v => { if (typeof v === "string" && v) setFrequency(v as "yearly" | "monthly") }} className={FILTER_TAB_GROUP_CLS} aria-label="Period">
              <ToggleGroupItem value="monthly" size="sm" className={FILTER_TAB_ITEM_CLS}>Monthly</ToggleGroupItem>
              <ToggleGroupItem value="yearly" size="sm" className={FILTER_TAB_ITEM_CLS}>Yearly</ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="sticky left-0 z-10 min-w-48 bg-muted">Line item</TableHead>
                <TableHead className="min-w-32 border-l border-border/60 text-right">NPV ({discountRate}%)</TableHead>
                <TableHead className="min-w-32 text-right">Total</TableHead>
                {periods.map(p => (
                  <TableHead key={p.label} className="min-w-28 whitespace-nowrap text-right">
                    <div>{p.label}</div>
                    <div className="text-xs font-normal text-muted-foreground">{p.start}</div>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {[INCOME_ROWS, CAPITAL_ROWS].map((group, gi) => group.map((m, ri) => (
                <TableRow key={m.key} className={cn(m.bold && "bg-muted/30", gi === 1 && ri === 0 && "border-t-2 border-border")}>
                  <TableCell className={cn("sticky left-0 z-10 whitespace-nowrap", m.bold ? "bg-muted font-semibold text-foreground" : "bg-card text-muted-foreground")}>{m.label}</TableCell>
                  <TableCell className={cn("border-l border-border/60 text-right tabular-nums", m.bold && "font-semibold text-foreground")}>{fmt(npvOf(m.key))}</TableCell>
                  <TableCell className={cn("text-right tabular-nums", m.bold && "font-semibold text-foreground")}>{fmt(totalOf(m.key))}</TableCell>
                  {periods.map(p => {
                    const v = p[m.key] as number
                    return (
                      <TableCell key={p.label} className={cn("text-right tabular-nums", m.bold ? "font-semibold text-foreground" : "text-foreground/80", m.key === "net" && v > 0 && "text-success", m.key === "net" && v < 0 && "text-destructive")}>
                        {fmt(v)}
                      </TableCell>
                    )
                  })}
                </TableRow>
              )))}
            </TableBody>
          </Table>
        </div>
      </section>
      <CommissionCalculatorDialog open={calcOpen} onOpenChange={setCalcOpen} deal={commissionDeal} title={`${deal.tenant} | ${deal.asset}`} />
    </div>
  )
}
