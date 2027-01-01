import * as React from "react"
import { Calculator, RotateCcw } from "lucide-react"
import { type ColumnDef } from "@tanstack/react-table"
import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts"
import { cn, cardBase } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { DataTable, DataTableColumnHeader } from "@/components/ui/data-table"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { StatStrip } from "@/components/tenant-profile"
import type { Deal } from "@/components/deals-page"
import type { CashFlowResult, MonthRow, YearRow } from "@/lib/budget-profile-data"
import { FAVOR_CLS, variance, type CompareTerms } from "@/lib/proposal-compare"
import { computeFields, type FieldValue, type RoundLike } from "@/lib/proposal-fields"

// The proposal form's metrics panel (KPIs, variances, NER override, NPV breakdown) and its net cash flow card.

const TABLE_FEATURES = { columnFilters: false, globalFilter: false, columnVisibility: false } as const

export const fmtMoney = (v: number, sym = "$") => {
  const a = Math.abs(v)
  const s = a >= 1e6 ? `${(a / 1e6).toFixed(1)}M` : a >= 1e3 ? `${Math.round(a / 1e3)}K` : `${Math.round(a)}`
  return `${v < 0 ? "-" : ""}${sym}${s}`
}
export const fmtPsf = (v: number, sym = "$") => `${v < 0 ? "-" : ""}${sym}${Math.abs(v).toFixed(2)}`
const full = (v: number, sym: string) => `${v < 0 ? "-" : ""}${sym}${Math.abs(Math.round(v)).toLocaleString()}`
const asNum = (v: FieldValue) => (v && "num" in v ? v.num : null)

function colHeader<T>(title: string, right = false): ColumnDef<T>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className={right ? "justify-end" : undefined} />
}

export interface MetricsPanelProps {
  result: CashFlowResult | null
  deal: Deal
  term: number
  area: number
  discountRate: number
  sym: string
  au: string
  /** The headline terms of the term shown, for the KPIs the cash flow does not give. */
  round: RoundLike | null
  /** The lease being replaced, for the leasing spread. */
  prior?: CompareTerms | null
  appraisalRent?: number
  nerOverride: string
  onNerOverride: (v: string) => void
  /** NER if the tenant leaves at the break, and with the downtime spread in. Null without a break or downtime. */
  nerToTermination: number | null
  nerWithDowntime: number | null
  termLabel: string
}

export function MetricsPanel({ result, deal, term, area, discountRate, sym, au, round, prior, appraisalRent, nerOverride, onNerOverride, nerToTermination, nerWithDowntime, termLabel }: MetricsPanelProps) {
  const [npvOpen, setNpvOpen] = React.useState(false)
  const fields = React.useMemo(() => (round && area ? computeFields(round, { sf: area, dealType: deal.dealType, space: deal.space, budgetNer: deal.budgetNer, prior: prior ?? null }) : null), [round, area, deal, prior])
  const override = Number.isFinite(Number(nerOverride)) && nerOverride.trim() !== "" ? Number(nerOverride) : null
  const ner = result ? (override ?? result.ner) : null
  const span = area * (term / 12)
  const irr = fields ? asNum(fields.irr) : null
  const payback = fields ? asNum(fields.payback) : null
  const spread = fields ? asNum(fields.leasing_spread) : null
  const capital = fields ? asNum(fields.capital) : null
  const netRent = fields ? asNum(fields.total_net_rent) : null
  const ger = fields && span ? (asNum(fields.ger) ?? 0) / span : null
  const dash = "—"

  const rows = [
    { label: "Budget", base: deal.budgetNer > 0 ? deal.budgetNer : null },
    { label: "Appraisal", base: appraisalRent && appraisalRent > 0 ? appraisalRent : null },
  ]

  return (
    <section className={cn(cardBase, "flex flex-col gap-4")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Metrics</h2>
          <p className="mt-1 text-xs text-muted-foreground">{termLabel}. Updates as you fill in the form</p>
        </div>
        {result && <Button variant="outline" size="sm" onClick={() => setNpvOpen(true)}><Calculator />NPV breakdown</Button>}
      </div>
      {!result || ner === null
        ? <Empty><EmptyHeader><EmptyDescription>Please enter all the required information.</EmptyDescription></EmptyHeader></Empty>
        : (
          <div className="flex flex-col gap-3">
            <StatStrip stats={[
              { label: override === null ? "NER" : "NER (override)", value: fmtPsf(ner, sym), hint: `Per ${au} per year` },
              { label: "NPV", value: fmtMoney(result.npv, sym), hint: `${discountRate}% discount rate` },
              { label: "Net over term", value: fmtMoney(result.totals.net, sym), hint: `${term} months` },
            ]} />
            <StatStrip stats={[
              { label: "IRR", value: irr === null ? dash : `${irr.toFixed(1)}%`, hint: "Yearly, on the headline terms" },
              { label: "Leasing spread", value: spread === null ? dash : `${spread >= 0 ? "+" : ""}${spread.toFixed(1)}%`, hint: prior ? "Against the prior lease" : "No prior lease on file" },
              { label: "Payback", value: payback === null ? dash : `${payback} mo`, hint: "Until capital is earned back" },
            ]} />
            <StatStrip stats={[
              { label: "Total capital", value: capital === null ? dash : fmtMoney(Math.abs(capital), sym), hint: "Improvements and commissions" },
              { label: "Total net rent", value: netRent === null ? dash : fmtMoney(netRent, sym), hint: "Base rent less free rent" },
              { label: "Gross effective rent", value: ger === null || !Number.isFinite(ger) ? dash : fmtPsf(ger, sym), hint: `Per ${au} per year` },
            ]} />
            <StatStrip stats={[
              { label: "NER to termination", value: nerToTermination === null ? dash : fmtPsf(nerToTermination, sym), hint: nerToTermination === null ? "Add a break option" : "To the break date" },
              { label: "NER with downtime", value: nerWithDowntime === null ? dash : fmtPsf(nerWithDowntime, sym), hint: nerWithDowntime === null ? "Add downtime" : "Downtime spread in" },
              { label: "Base rent", value: fmtMoney(result.totals.baseRent, sym), hint: `${fmtPsf(span ? result.totals.baseRent / span : 0, sym)} avg per ${au} per year` },
            ]} />
            <StatStrip stats={[
              { label: "Concessions", value: fmtMoney(result.totals.concessions + result.totals.freeRent, sym), hint: "Free rent, costs, commissions" },
              { label: "Other income", value: fmtMoney(result.totals.recoveries + result.totals.otherRevenue, sym), hint: "Recoveries and other income" },
              { label: "Term", value: `${term} mo`, hint: `${(term / 12).toFixed(1)} years` },
            ]} />

            <div className="flex flex-col gap-2 rounded-lg border border-border/60 p-3">
              <p className="text-sm font-medium text-foreground">Variance</p>
              <dl className="flex flex-col divide-y divide-border/60">
                {rows.map(r => {
                  const pct = r.base === null ? null : variance(ner, r.base, "pct")
                  const abs = r.base === null ? null : variance(ner, r.base, "abs")
                  return (
                    <div key={r.label} className="flex items-baseline justify-between gap-3 py-1.5 first:pt-0 last:pb-0 text-sm">
                      <dt className="text-muted-foreground">NER against {r.label.toLowerCase()}{r.base !== null && <span className="tabular-nums"> ({fmtPsf(r.base, sym)})</span>}</dt>
                      <dd className={cn("font-medium tabular-nums", pct ? FAVOR_CLS[pct.favor] : "text-muted-foreground")}>{pct && abs ? `${pct.text}, ${abs.text}` : dash}</dd>
                    </div>
                  )
                })}
              </dl>
            </div>

            <div className="flex flex-col gap-2 rounded-lg border border-border/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="ner-override" className="text-sm font-medium text-foreground">NER override</Label>
                {override !== null && <Badge variant="warning" size="sm">Overridden</Badge>}
              </div>
              <div className="flex gap-2">
                <InputGroup>
                  <InputGroupAddon><InputGroupText>{sym}</InputGroupText></InputGroupAddon>
                  <InputGroupInput id="ner-override" inputMode="decimal" placeholder={result.ner.toFixed(2)} value={nerOverride} onChange={e => onNerOverride(e.target.value.replace(/[^\d.]/g, ""))} />
                  <InputGroupAddon align="inline-end"><InputGroupText>/{au}/yr</InputGroupText></InputGroupAddon>
                </InputGroup>
                {override !== null && <Button variant="outline" size="icon" aria-label="Clear NER override" onClick={() => onNerOverride("")}><RotateCcw /></Button>}
              </div>
              <p className="text-xs text-muted-foreground">Replaces the calculated NER on the proposal. The calculated value is {fmtPsf(result.ner, sym)}.</p>
            </div>
          </div>
        )}
      {result && <NpvDialog open={npvOpen} onOpenChange={setNpvOpen} result={result} discountRate={discountRate} sym={sym} />}
    </section>
  )
}

/** How the NPV adds up: each year's net cash flow, discounted, and what each part of the cash flow is worth today. */
function NpvDialog({ open, onOpenChange, result, discountRate, sym }: { open: boolean; onOpenChange: (o: boolean) => void; result: CashFlowResult; discountRate: number; sym: string }) {
  const factor = (y: number) => 1 / Math.pow(1 + discountRate / 100, y)
  const pv = (pick: (r: YearRow) => number) => result.years.reduce((s, r) => s + pick(r) * factor(r.year), 0)
  const parts = [
    { label: "Base rent", value: pv(r => r.baseRent) },
    { label: "Free rent", value: pv(r => -r.freeRent) },
    { label: "Recoveries", value: pv(r => r.recoveries) },
    { label: "Other income", value: pv(r => r.otherRevenue) },
    { label: "Improvements, incentives and commissions", value: pv(r => -r.concessions) },
  ]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-4 overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>NPV breakdown</DialogTitle>
          <DialogDescription>Each year's net cash flow, discounted at {discountRate}% and added up.</DialogDescription>
        </DialogHeader>
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>Year</TableHead><TableHead className="text-right">Net cash flow</TableHead><TableHead className="text-right">Discount factor</TableHead><TableHead className="text-right">Present value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.years.map(r => (
                <TableRow key={r.year}>
                  <TableCell>Year {r.year}</TableCell>
                  <TableCell className="text-right tabular-nums">{full(r.net, sym)}</TableCell>
                  <TableCell className="text-right tabular-nums">{factor(r.year).toFixed(4)}</TableCell>
                  <TableCell className="text-right tabular-nums">{full(r.net * factor(r.year), sym)}</TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/30 font-semibold hover:bg-muted/30">
                <TableCell colSpan={3}>NPV</TableCell>
                <TableCell className="text-right tabular-nums">{full(result.npv, sym)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-foreground">What it is made of</h3>
          <dl className="flex flex-col divide-y divide-border/60">
            {parts.map(p => (
              <div key={p.label} className="flex items-baseline justify-between gap-3 py-1.5 text-sm first:pt-0">
                <dt className="text-muted-foreground">{p.label}</dt>
                <dd className={cn("font-medium tabular-nums", p.value < 0 && "text-destructive")}>{full(p.value, sym)}</dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-3 pt-1.5 text-sm font-semibold">
              <dt>Total</dt><dd className="tabular-nums">{full(parts.reduce((s, p) => s + p.value, 0), sym)}</dd>
            </div>
          </dl>
        </div>
      </DialogContent>
    </Dialog>
  )
}

type Frequency = "yearly" | "monthly"
type Display = "chart" | "table"
type Basis = "total" | "psf"
type FlowRow = { label: string; baseRent: number; concessions: number; income: number; net: number }

const FREQUENCIES = [{ value: "yearly", label: "Yearly" }, { value: "monthly", label: "Monthly" }]
const FLOW_CONFIG = { net: { label: "Net cash flow", color: "var(--chart-1)" } } satisfies ChartConfig
const FLOW_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 }
const FLOW_RADIUS: [number, number, number, number] = [4, 4, 0, 0]

export function NetCashFlowCard({ result, area, sym }: { result: CashFlowResult | null; area: number; sym: string }) {
  const [frequency, setFrequency] = React.useState<Frequency>("yearly")
  const [display, setDisplay] = React.useState<Display>("chart")
  const [basis, setBasis] = React.useState<Basis>("total")
  const scale = basis === "psf" && area ? 1 / area : 1
  const fmt = React.useCallback((n: number) => (basis === "psf" ? fmtPsf(n, sym) : fmtMoney(n, sym)), [basis, sym])
  const rows: FlowRow[] = React.useMemo(() => {
    if (!result) return []
    const src: (YearRow | MonthRow)[] = frequency === "yearly" ? result.years : result.months
    return src.map(r => ({
      label: "year" in r ? `Yr ${r.year}` : `Mo ${r.month}`,
      baseRent: r.baseRent * scale,
      concessions: -(r.freeRent + r.concessions) * scale,
      income: (r.recoveries + r.otherRevenue) * scale,
      net: r.net * scale,
    }))
  }, [result, frequency, scale])
  const columns = React.useMemo<ColumnDef<FlowRow>[]>(() => {
    const cell = (key: keyof Omit<FlowRow, "label">, strong = false): ColumnDef<FlowRow>["cell"] => ({ row }) => {
      const n = row.original[key]
      return <p className={cn("text-right tabular-nums", strong && "font-semibold", strong && n < 0 && "text-destructive")}>{n ? fmt(n) : "None"}</p>
    }
    return [
      { id: "label", accessorKey: "label", header: colHeader<FlowRow>("Period"), enableSorting: false },
      { id: "baseRent", accessorKey: "baseRent", header: colHeader<FlowRow>("Base rent", true), cell: cell("baseRent") },
      { id: "concessions", accessorKey: "concessions", header: colHeader<FlowRow>("Concessions", true), cell: cell("concessions") },
      { id: "income", accessorKey: "income", header: colHeader<FlowRow>("Other income", true), cell: cell("income") },
      { id: "net", accessorKey: "net", header: colHeader<FlowRow>("Net", true), cell: cell("net", true) },
    ]
  }, [fmt])
  return (
    <section className={cn(cardBase, "flex flex-col gap-4 lg:flex-1")}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-base font-semibold text-foreground mr-auto">Net cash flow</h2>
        <Select items={FREQUENCIES} value={frequency} onValueChange={x => x && setFrequency(x as Frequency)}>
          <SelectTrigger size="sm" className="w-28" aria-label="Frequency"><SelectValue /></SelectTrigger>
          <SelectContent>{FREQUENCIES.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}</SelectContent>
        </Select>
        <ToggleGroup type="single" value={display} onValueChange={x => { if (x === "chart" || x === "table") setDisplay(x) }} className={FILTER_TAB_GROUP_CLS} aria-label="Show as">
          <ToggleGroupItem value="chart" size="sm" className={FILTER_TAB_ITEM_CLS}>Chart</ToggleGroupItem>
          <ToggleGroupItem value="table" size="sm" className={FILTER_TAB_ITEM_CLS}>Table</ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup type="single" value={basis} onValueChange={x => { if (x === "total" || x === "psf") setBasis(x) }} className={FILTER_TAB_GROUP_CLS} aria-label="Amounts">
          <ToggleGroupItem value="total" size="sm" className={FILTER_TAB_ITEM_CLS}>Total</ToggleGroupItem>
          <ToggleGroupItem value="psf" size="sm" className={FILTER_TAB_ITEM_CLS}>Per area</ToggleGroupItem>
        </ToggleGroup>
      </div>
      {!result
        ? <Empty><EmptyHeader><EmptyDescription>Please enter all the required information.</EmptyDescription></EmptyHeader></Empty>
        : display === "chart"
          ? (
            <ChartContainer config={FLOW_CONFIG} className="aspect-auto h-72 w-full">
              <BarChart data={rows} margin={FLOW_MARGIN}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} minTickGap={12} />
                <YAxis tickFormatter={fmt} width={56} tickLine={false} axisLine={false} />
                <ReferenceLine y={0} stroke="var(--color-border)" />
                <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator formatter={x => fmt(Number(x))} />} />
                <Bar dataKey="net" fill="var(--color-net)" radius={FLOW_RADIUS} maxBarSize={frequency === "yearly" ? 40 : 10} />
              </BarChart>
            </ChartContainer>
          )
          : <DataTable
            data={{ columns, rows, pageSize: 10, pageSizeOptions: [10, 25, 100], features: { ...TABLE_FEATURES, pagination: rows.length > 10 } }}
          />}
    </section>
  )
}
