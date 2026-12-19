import * as React from "react"
import { toast } from "sonner"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { cn, cardBase } from "@/lib/utils"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { FilterMenu, type FilterMenuData, type FilterMenuValue } from "@/components/blocks/filter-menu"
import { KpiBar } from "@/components/kpi-bar"
import { PageBreadcrumb } from "@/components/page-breadcrumb"
import { ChevronDown, Download, FileSpreadsheet, Info } from "lucide-react"
import {
  LAR_DATA, LAR_DEAL_TYPES, LAR_LATENCY_HOURS, LAR_LATENCY_TOOLTIP, LAR_NOTICE, LAR_REGIONS, LAR_STAGES,
  type LarAvailabilityRow, type LarPipelineRow, type LarRegion,
} from "@/lib/insights-leasing-activity-data"

const TABLE_FEATURES = { columnResizing: false, globalFilter: false, columnFilters: false, columnOrdering: false, rowSelection: false, columnVisibility: false } as const

const fmtNum = (n: number) => n.toLocaleString("en-US")
const fmtMoney = (n: number) => `$${n.toFixed(2)}`

function textHeader<T>(title: string): ColumnDef<T>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}

function numHeader<T>(title: string): ColumnDef<T>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className="justify-end" />
}

function NumCell({ children }: { children: React.ReactNode }) {
  return <span className="block text-right tabular-nums">{children}</span>
}

function DataLatency() {
  const hours: number = LAR_LATENCY_HOURS
  return (
    <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
      <span>{`Data last updated: ${hours} ${hours === 1 ? "hour" : "hours"} ago`}</span>
      <Tooltip>
        <TooltipTrigger render={<Info className="size-3.5" aria-label="About data latency" />} />
        <TooltipContent className="max-w-72">{LAR_LATENCY_TOOLTIP}</TooltipContent>
      </Tooltip>
    </div>
  )
}

function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="space-y-0.5">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
    </div>
  )
}

const STAGE_TONE: Record<string, "info" | "warning" | "success" | "neutral"> = {
  Tour: "neutral", Proposal: "info", LOI: "warning", "Lease out": "success",
}

const OPTS = (values: string[]) => values.map(v => ({ id: v, label: v }))

function filterData(assets: string[]): FilterMenuData {
  return {
    savedViews: [],
    groups: [
      {
        label: "Report",
        fields: [
          { type: "options", id: "asset", label: "Asset", options: OPTS(assets), pinned: true },
          { type: "options", id: "stage", label: "Stage", options: OPTS(LAR_STAGES), pinned: true },
          { type: "options", id: "type", label: "Deal type", options: OPTS(LAR_DEAL_TYPES) },
        ],
      },
    ],
  }
}

function listOf(value: FilterMenuValue, key: string) {
  const v = value[key]
  return Array.isArray(v) ? v : []
}

export function InsightsLeasingActivityPage() {
  const [region, setRegion] = React.useState<LarRegion>("US")
  const [filters, setFilters] = React.useState<FilterMenuValue>({})
  const report = LAR_DATA[region]
  const assets = React.useMemo(() => [...new Set(report.pipeline.map(r => r.asset))], [report])
  const data = React.useMemo(() => filterData(assets), [assets])
  const pinnedFields = React.useMemo(
    () => data.groups.flatMap(g => g.fields).filter(f => "pinned" in f && f.pinned).map(f => f.id),
    [data],
  )

  const pipeline = React.useMemo(() => {
    const a = listOf(filters, "asset"), s = listOf(filters, "stage"), t = listOf(filters, "type")
    return report.pipeline.filter(r => (!a.length || a.includes(r.asset)) && (!s.length || s.includes(r.stage)) && (!t.length || t.includes(r.type)))
  }, [report, filters])
  const availabilities = React.useMemo(() => {
    const a = listOf(filters, "asset")
    return report.availabilities.filter(r => !a.length || a.includes(r.asset))
  }, [report, filters])

  const pipelineColumns = React.useMemo<ColumnDef<LarPipelineRow>[]>(() => [
    { id: "date", accessorFn: r => r.date, header: textHeader("Date"), size: 90 },
    { id: "prospect", accessorFn: r => r.prospect, header: textHeader("Prospect"), size: 180,
      cell: ({ row }) => <span className="font-medium text-foreground">{row.original.prospect}</span> },
    { id: "asset", accessorFn: r => r.asset, header: textHeader("Asset"), size: 200 },
    { id: "stage", accessorFn: r => r.stage, header: textHeader("Stage"), size: 120,
      cell: ({ row }) => <Badge variant={STAGE_TONE[row.original.stage] ?? "neutral"}>{row.original.stage}</Badge> },
    { id: "prob", accessorFn: r => r.prob, header: numHeader("Prob."), size: 80, cell: ({ row }) => <NumCell>{row.original.prob}%</NumCell> },
    { id: "type", accessorFn: r => r.type, header: textHeader("Type"), size: 110 },
    { id: "by", accessorFn: r => r.by, header: textHeader("By"), size: 170 },
    { id: "size", accessorFn: r => r.size, header: numHeader("Size"), size: 110, cell: ({ row }) => <NumCell>{fmtNum(row.original.size)} SF</NumCell> },
    { id: "lcd", accessorFn: r => r.lcd, header: textHeader("LCD"), size: 90 },
    { id: "term", accessorFn: r => r.term, header: numHeader("Term"), size: 90, cell: ({ row }) => <NumCell>{row.original.term} mo.</NumCell> },
    { id: "baseRent", accessorFn: r => r.baseRent, header: numHeader("Base rent"), size: 110, cell: ({ row }) => <NumCell>{fmtMoney(row.original.baseRent)}</NumCell> },
    { id: "esc", accessorFn: r => r.esc, header: numHeader("Esc."), size: 80, cell: ({ row }) => <NumCell>{row.original.esc.toFixed(1)}%</NumCell> },
    { id: "free", accessorFn: r => r.free, header: numHeader("Free"), size: 90, cell: ({ row }) => <NumCell>{row.original.free} mo.</NumCell> },
    { id: "ner", accessorFn: r => r.ner, header: numHeader("NER"), size: 100, cell: ({ row }) => <NumCell>{fmtMoney(row.original.ner)}</NumCell> },
    { id: "lead", accessorFn: r => r.lead, header: textHeader("Lead"), size: 130 },
    { id: "comments", accessorFn: r => r.comments, header: textHeader("Comments"), size: 200 },
  ], [])

  const availabilityColumns = React.useMemo<ColumnDef<LarAvailabilityRow>[]>(() => [
    { id: "asset", accessorFn: r => r.asset, header: textHeader("Asset"), size: 220,
      cell: ({ row }) => <span className="font-medium text-foreground">{row.original.asset}</span> },
    { id: "space", accessorFn: r => r.space, header: textHeader("Space"), size: 180 },
    { id: "size", accessorFn: r => r.size, header: numHeader("Size"), size: 120, cell: ({ row }) => <NumCell>{fmtNum(row.original.size)} SF</NumCell> },
    { id: "condition", accessorFn: r => r.condition, header: textHeader("Condition"), size: 150 },
    { id: "daysOnMarket", accessorFn: r => r.daysOnMarket, header: numHeader("Days on market"), size: 140, cell: ({ row }) => <NumCell>{row.original.daysOnMarket}</NumCell> },
    { id: "asking", accessorFn: r => r.asking, header: numHeader("Asking rent"), size: 130, cell: ({ row }) => <NumCell>{fmtMoney(row.original.asking)}</NumCell> },
  ], [])

  const rollConfig: ChartConfig = { sf: { label: "Expiring SF", color: "var(--chart-1)" } }
  const rollData = report.leaseRoll.map((m, i) => ({ ...m, key: `${i}`, label: `${m.month} ${i < 12 ? "2027" : "2028"}` }))

  return (
    <div className="space-y-4">
      <PageBreadcrumb crumbs={[{ label: "Insights" }, { label: "Leasing activity report" }]} />
      <DataLatency />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Alert className="w-auto max-w-2xl">
          <Info />
          <AlertDescription>{LAR_NOTICE}</AlertDescription>
        </Alert>
        <ToggleGroup type="single" value={region}
          onValueChange={v => { if (v === "US" || v === "UK" || v === "EU") { setRegion(v); setFilters({}) } }}
          className={FILTER_TAB_GROUP_CLS} aria-label="Region">
          {LAR_REGIONS.map(r => (
            <ToggleGroupItem key={r} value={r} size="sm" className={FILTER_TAB_ITEM_CLS}>{r}</ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="@container min-w-full flex-1 *:min-w-0 *:flex-1 md:min-w-0">
          <FilterMenu data={data} value={filters} onValueChange={setFilters} pinnedFields={pinnedFields} />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download className="h-3.5 w-3.5" />
              Export
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => toast.success("Your leasing activity report is downloading")}>
                <FileSpreadsheet className="h-3.5 w-3.5" />Leasing activity PDF
              </DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => toast.success("Your leasing activity report is downloading")}>
                <FileSpreadsheet className="h-3.5 w-3.5" />Leasing activity Excel
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <KpiBar kpis={report.kpis} />

      <section className={cn(cardBase, "min-w-0 space-y-4")}>
        <SectionTitle title="Pipeline" subtitle="Active deals across the portfolio" />
        <DataTable
          key={`pipeline-${region}`}
          data={{
            columns: pipelineColumns, rows: pipeline, getRowId: r => r.id, emptyMessage: "No deals match these filters",
            features: { ...TABLE_FEATURES, pagination: true }, pageSize: 10, pageSizeOptions: [10, 25, 100],
          }}
        />
      </section>

      <section className={cn(cardBase, "min-w-0 space-y-4")}>
        <SectionTitle title="Availabilities" subtitle="Spaces currently on the market" />
        <DataTable
          key={`avail-${region}`}
          data={{
            columns: availabilityColumns, rows: availabilities, getRowId: r => r.id, emptyMessage: "No availabilities match these filters",
            features: { ...TABLE_FEATURES, pagination: true }, pageSize: 10, pageSizeOptions: [10, 25, 100],
          }}
        />
      </section>

      <section className={cn(cardBase, "min-w-0 space-y-4")}>
        <SectionTitle title="18 month lease roll" subtitle="Square feet expiring by month" />
        <ChartContainer config={rollConfig} className="aspect-auto h-64 w-full">
          <BarChart data={rollData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="key" tickLine={false} axisLine={false} tickMargin={6} tickFormatter={(_, i) => rollData[i]?.month ?? ""} />
            <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={v => `${Math.round(Number(v) / 1000)}K`} />
            <ChartTooltip cursor={false}
              content={<ChartTooltipContent labelFormatter={(_, payload) => String(payload?.[0]?.payload?.label ?? "")} formatter={v => `${fmtNum(Number(v))} SF`} />} />
            <Bar dataKey="sf" fill="var(--color-sf)" maxBarSize={36} />
          </BarChart>
        </ChartContainer>
      </section>
    </div>
  )
}
