import * as React from "react"
import { toast } from "sonner"
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"
import { BarChart3, Download, Info } from "lucide-react"
import { cn, cardBase } from "@/lib/utils"
import { useRouteParam } from "@/lib/route-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { KpiBar } from "@/components/kpi-bar"
import { PageBreadcrumb } from "@/components/page-breadcrumb"
import {
  ASSET_FILTER_OPTIONS, DASHBOARD_ASSETS, DASHBOARD_KPIS, DASHBOARD_LATENCY, DASHBOARD_SECTIONS, DATE_RANGE_OPTIONS,
  FILTER_ALL, LATENCY_TOOLTIP, LEASE_EXPIRATION_BY_YEAR, OCCUPANCY_TREND, PIPELINE_BY_STAGE, PORTFOLIO_DASHBOARDS,
  PROPERTY_TYPE_OPTIONS, REGION_OPTIONS, type DashboardAssetRow, type PortfolioDashboard,
} from "@/lib/insights-portfolio-dashboards-data"

const fmtNum = (n: number) => n.toLocaleString("en-US")

function textHeader(title: string): ColumnDef<DashboardAssetRow>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}
function numHeader(title: string): ColumnDef<DashboardAssetRow>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className="justify-end" />
}
function NumCell({ children }: { children: React.ReactNode }) {
  return <span className="block text-right tabular-nums">{children}</span>
}

const COLUMNS: ColumnDef<DashboardAssetRow>[] = [
  { id: "asset", accessorKey: "asset", header: textHeader("Asset"), cell: ({ row }) => <span className="font-medium">{row.original.asset}</span> },
  { id: "market", accessorKey: "market", header: textHeader("Market") },
  { id: "rsf", accessorKey: "rsf", header: numHeader("RSF"), cell: ({ row }) => <NumCell>{fmtNum(row.original.rsf)}</NumCell> },
  { id: "occupancy", accessorKey: "occupancy", header: numHeader("Occupancy"), cell: ({ row }) => <NumCell>{row.original.occupancy.toFixed(1)}%</NumCell> },
  { id: "avgRent", accessorKey: "avgRent", header: numHeader("Avg rent"), cell: ({ row }) => <NumCell>${row.original.avgRent.toFixed(2)}</NumCell> },
  { id: "expiring12mo", accessorKey: "expiring12mo", header: numHeader("Expiring 12 mo"), cell: ({ row }) => <NumCell>{fmtNum(row.original.expiring12mo)} SF</NumCell> },
  { id: "activeDeals", accessorKey: "activeDeals", header: numHeader("Active deals"), cell: ({ row }) => <NumCell>{row.original.activeDeals}</NumCell> },
]

const TABLE_FEATURES = { columnResizing: false, globalFilter: false, columnFilters: false, columnOrdering: false, rowSelection: false, columnVisibility: false } as const

function DataLatency() {
  const { updatedAt, hoursAgo } = DASHBOARD_LATENCY
  const ago = hoursAgo >= 1 ? ` (${hoursAgo} ${hoursAgo === 1 ? "hour" : "hours"} ago)` : ""
  return (
    <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
      <span>{`Data last updated: ${updatedAt}${ago}`}</span>
      <Tooltip>
        <TooltipTrigger render={<button type="button" aria-label="About data latency" className="inline-flex" />}>
          <Info className="size-3.5" />
        </TooltipTrigger>
        <TooltipContent className="max-w-72">{LATENCY_TOOLTIP}</TooltipContent>
      </Tooltip>
    </div>
  )
}

function DashboardCard({ dashboard, onOpen }: { dashboard: PortfolioDashboard; onOpen: (id: number) => void }) {
  return (
    <Card
      size="sm"
      role="button"
      tabIndex={0}
      className="cursor-pointer justify-center hover:bg-muted/50"
      onClick={() => onOpen(dashboard.id)}
      onKeyDown={e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpen(dashboard.id)
        }
      }}
    >
      <CardContent className="flex items-center gap-3">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <BarChart3 className="size-4" />
        </div>
        <h3 className="line-clamp-2 text-sm font-medium text-foreground">{dashboard.title}</h3>
      </CardContent>
    </Card>
  )
}

function FilterSelect({ label, value, options, onChange, allLabel }: {
  label: string; value: string; options: string[]; onChange: (v: string) => void; allLabel?: string
}) {
  const items = [...(allLabel ? [{ value: FILTER_ALL, label: allLabel }] : []), ...options.map(o => ({ value: o, label: o }))]
  return (
    <Select items={items} value={value} onValueChange={v => v && onChange(v as string)}>
      <SelectTrigger className="w-48" aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent>
        {items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

const OCC_CONFIG: ChartConfig = { occupancy: { label: "Occupancy", color: "var(--chart-1)" } }
const EXP_CONFIG: ChartConfig = { sf: { label: "Expiring SF (millions)", color: "var(--chart-2)" } }
const PIPE_CONFIG: ChartConfig = { deals: { label: "Deals", color: "var(--chart-3)" } }

function DashboardDetail({ dashboard, onBack }: { dashboard: PortfolioDashboard; onBack: () => void }) {
  const [asset, setAsset] = React.useState(FILTER_ALL)
  const [propertyType, setPropertyType] = React.useState(FILTER_ALL)
  const [region, setRegion] = React.useState(FILTER_ALL)
  const [dateRange, setDateRange] = React.useState(DATE_RANGE_OPTIONS[0])

  const rows = DASHBOARD_ASSETS.filter(r =>
    (asset === FILTER_ALL || r.asset === asset) &&
    (propertyType === FILTER_ALL || r.propertyType === propertyType) &&
    (region === FILTER_ALL || r.region === region))

  return (
    <div className="space-y-4">
      <PageBreadcrumb crumbs={[
        { label: "Insights" },
        { label: "Portfolio dashboards", onClick: onBack },
        { label: dashboard.title },
      ]} />
      <DataLatency />
      {dashboard.id === 2774 && (
        <Alert>
          <AlertDescription>Some assets in your portfolio do not have access to this report.</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-foreground">{dashboard.title}</h1>
        <Button variant="outline" onClick={() => toast.success("Your dashboard is downloading")}>
          <Download className="size-4" />
          Download
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect label="Asset" value={asset} options={ASSET_FILTER_OPTIONS} onChange={setAsset} allLabel="All assets" />
        <FilterSelect label="Property type" value={propertyType} options={PROPERTY_TYPE_OPTIONS} onChange={setPropertyType} allLabel="All property types" />
        <FilterSelect label="Region" value={region} options={REGION_OPTIONS} onChange={setRegion} allLabel="All regions" />
        <FilterSelect label="Date range" value={dateRange} options={DATE_RANGE_OPTIONS} onChange={setDateRange} />
      </div>
      <KpiBar kpis={DASHBOARD_KPIS} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={cn(cardBase, "min-w-0 space-y-4")}>
          <h2 className="text-lg font-semibold text-foreground">Occupancy trend</h2>
          <ChartContainer config={OCC_CONFIG} className="aspect-auto h-56 w-full">
            <LineChart data={OCCUPANCY_TREND} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={6} />
              <YAxis tickLine={false} axisLine={false} width={48} domain={[88, 92]} tickFormatter={v => `${v}%`} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Line dataKey="occupancy" type="monotone" stroke="var(--color-occupancy)" strokeWidth={2} dot={false} />
            </LineChart>
          </ChartContainer>
        </section>
        <section className={cn(cardBase, "min-w-0 space-y-4")}>
          <h2 className="text-lg font-semibold text-foreground">Lease expiration by year</h2>
          <ChartContainer config={EXP_CONFIG} className="aspect-auto h-56 w-full">
            <BarChart data={LEASE_EXPIRATION_BY_YEAR} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="year" tickLine={false} axisLine={false} tickMargin={6} />
              <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={v => `${v}M`} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Bar dataKey="sf" fill="var(--color-sf)" maxBarSize={36} />
            </BarChart>
          </ChartContainer>
        </section>
        <section className={cn(cardBase, "min-w-0 space-y-4 lg:col-span-2")}>
          <h2 className="text-lg font-semibold text-foreground">Pipeline by stage</h2>
          <ChartContainer config={PIPE_CONFIG} className="aspect-auto h-56 w-full">
            <BarChart data={PIPELINE_BY_STAGE} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="stage" tickLine={false} axisLine={false} tickMargin={6} />
              <YAxis tickLine={false} axisLine={false} width={48} allowDecimals={false} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Bar dataKey="deals" fill="var(--color-deals)" maxBarSize={48} />
            </BarChart>
          </ChartContainer>
        </section>
      </div>
      <section className={cn(cardBase, "min-w-0 space-y-4")}>
        <h2 className="text-lg font-semibold text-foreground">Assets</h2>
        <DataTable
          data={{
            columns: COLUMNS,
            rows,
            getRowId: r => r.id,
            initialSorting: [{ id: "asset", desc: false }],
            pageSize: 10,
            pageSizeOptions: [10, 25, 100],
            emptyMessage: "No assets match your filters.",
            features: TABLE_FEATURES,
          }}
        />
      </section>
    </div>
  )
}

export function InsightsPortfolioDashboardsPage() {
  const [openParam, setOpenParam] = useRouteParam("dashboard")
  const open = PORTFOLIO_DASHBOARDS.find(d => String(d.id) === openParam) ?? null
  const setOpenId = (id: number | null) => setOpenParam(id === null ? null : String(id))

  if (open) return <DashboardDetail dashboard={open} onBack={() => setOpenId(null)} />

  const sections = DASHBOARD_SECTIONS
    .map(s => ({ ...s, items: PORTFOLIO_DASHBOARDS.filter(d => d.category === s.category).sort((a, b) => a.title.localeCompare(b.title)) }))
    .filter(s => s.items.length > 0)

  return (
    <div className="space-y-6">
      <PageBreadcrumb crumbs={[{ label: "Insights" }, { label: "Portfolio dashboards" }]} />
      <DataLatency />
      {sections.map(s => (
        <section key={s.category} className={cn(cardBase, "space-y-3")}>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-foreground">{s.title}</h2>
              {s.beta && <Badge variant="info">Beta</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">{s.description}</p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {s.items.map(d => <DashboardCard key={d.id} dashboard={d} onOpen={setOpenId} />)}
          </div>
        </section>
      ))}
    </div>
  )
}
