import * as React from "react"
import { toast } from "sonner"
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, XAxis, YAxis } from "recharts"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { DealTypeBadge } from "@/components/deal-type-badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { FilterMenu, type FilterMenuData, type FilterMenuValue } from "@/components/blocks/filter-menu"
import { ArrowDown, ArrowUp, Info } from "lucide-react"
import {
  ACTIVITY, CONVERSION_ASSET_LEADERS, CONVERSION_AVERAGE, CONVERSION_PORTFOLIO_LEADERS, DEMAND_FIRMS, DEMAND_INDUSTRIES,
  DEMAND_SIZES, FILTER_OPTIONS, FUNNEL, FUNNEL_DEALS, LEASE_ROLL, TEAM_METRICS, TERMS, TOP_ACTIVE_DEALS, TOP_AVAILABILITIES,
  TOP_BROKERS, TOP_FIRMS, TOUR_ASSET_LEADERS, TOUR_AVERAGE, TOUR_COUNTS, TOUR_MONTHS, TOUR_PORTFOLIO_LEADERS, TOUR_TOTAL,
  type FirmRow, type LeaderRow, type Slice,
} from "@/lib/insights-lease-charts-data"

// ── Helpers ───────────────────────────────────────────────────────────────────

function Dash() {
  return <span className="text-muted-foreground/40">—</span>
}

const SERIES_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--muted-foreground)"]
const fmtNum = (n: number) => n.toLocaleString("en-US")
const condensed = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}K` : String(n))
const money = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`

function InfoTip({ title, paragraphs, label }: { title: string; paragraphs: string[]; label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<button type="button" aria-label={label} className="inline-flex text-muted-foreground" />}>
        <Info className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent className="max-w-80">
        <div className="flex flex-col gap-1.5">
          <p className="font-semibold">{title}</p>
          {paragraphs.map(p => <p key={p}>{p}</p>)}
        </div>
      </TooltipContent>
    </Tooltip>
  )
}

function ChartCard({ title, description, tip, footer, className, children }: {
  title: string
  description?: string
  tip?: { title: string; paragraphs: string[] }
  footer?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <Card className={cn("min-w-0", className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {title}
          {tip && <InfoTip title={tip.title} paragraphs={tip.paragraphs} label={`About ${title.toLowerCase()}`} />}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
      {footer && <CardFooter className="text-xs text-muted-foreground">{footer}</CardFooter>}
    </Card>
  )
}

function ViewAllFooter({ label }: { label: string }) {
  return <Button variant="link" size="sm" onClick={() => toast(label)}>View all</Button>
}

// ── Filters ───────────────────────────────────────────────────────────────────

const opts = (values: string[]) => values.map(v => ({ id: v, label: v }))
const options = (id: string, label: string, values: string[], pinned = false) =>
  ({ type: "options" as const, id, label, options: opts(values), pinned })

const FILTER_DATA: FilterMenuData = {
  savedViews: [],
  groups: [
    { label: "Deal", fields: [
      options("days", "Stage update (days)", FILTER_OPTIONS.days, true),
      options("stage", "Stage", FILTER_OPTIONS.stage, true),
      options("dealType", "Deal type", FILTER_OPTIONS.dealType),
      options("dealLead", "Deal lead", FILTER_OPTIONS.dealLead),
    ] },
    { label: "Space", fields: [
      options("assetType", "Asset type", FILTER_OPTIONS.assetType, true),
      options("condition", "Space condition", FILTER_OPTIONS.condition),
    ] },
    { label: "Location", fields: [
      options("market", "Market", FILTER_OPTIONS.market, true),
      options("submarket", "Submarket", FILTER_OPTIONS.submarket),
      options("city", "City", FILTER_OPTIONS.city),
      options("region", "Region", FILTER_OPTIONS.region),
    ] },
    { label: "Other", fields: [
      options("assetManager", "Asset manager", FILTER_OPTIONS.assetManager),
      options("client", "Client", FILTER_OPTIONS.client),
      options("fund", "Fund", FILTER_OPTIONS.fund),
      options("jvPartner", "JV partner", FILTER_OPTIONS.jvPartner),
      options("propertyOwner", "Property owner", FILTER_OPTIONS.propertyOwner),
    ] },
  ],
}
const PINNED = FILTER_DATA.groups.flatMap(g => g.fields).filter(f => "pinned" in f && f.pinned).map(f => f.id)

// ── Leaderboard ───────────────────────────────────────────────────────────────

type LeaderTab = "portfolio" | "asset"

function Leaderboard({ portfolio, asset, average, sortLabel, format, sortable }: {
  portfolio: LeaderRow[]
  asset: LeaderRow[]
  average: number
  sortLabel: string
  format: (v: number) => string
  sortable?: boolean
}) {
  const [tab, setTab] = React.useState<LeaderTab>("portfolio")
  const [asc, setAsc] = React.useState(false)
  const rows = React.useMemo(() => {
    const src = tab === "portfolio" ? portfolio : asset
    const sorted = [...src].sort((a, b) => (asc ? a.value - b.value : b.value - a.value))
    return sorted.map((r, i) => ({ ...r, rank: i + 1 }))
  }, [tab, asc, portfolio, asset])
  const max = Math.max(...rows.map(r => r.value), average, 1)
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="text-sm font-semibold text-foreground">Internal benchmarking</h3>
      <ToggleGroup type="single" value={tab} onValueChange={v => { if (v === "portfolio" || v === "asset") setTab(v) }}
        className={FILTER_TAB_GROUP_CLS} aria-label="Benchmark by">
        <ToggleGroupItem value="portfolio" size="sm" className={FILTER_TAB_ITEM_CLS}>Portfolio</ToggleGroupItem>
        <ToggleGroupItem value="asset" size="sm" className={FILTER_TAB_ITEM_CLS}>Asset</ToggleGroupItem>
      </ToggleGroup>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-16">Rank</TableHead>
            <TableHead>{tab === "portfolio" ? "Portfolio" : "Asset"}</TableHead>
            <TableHead className="text-right">
              {sortable ? (
                <Button variant="ghost" size="xs" onClick={() => setAsc(v => !v)}>
                  {sortLabel}
                  {asc ? <ArrowUp /> : <ArrowDown />}
                </Button>
              ) : sortLabel}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(r => (
            <TableRow key={r.label}>
              <TableCell className="tabular-nums text-muted-foreground">{r.rank}</TableCell>
              <TableCell>
                <div className="flex min-w-0 items-center gap-2">
                  <Avatar><AvatarFallback>{r.label.charAt(0)}</AvatarFallback></Avatar>
                  <span className="truncate font-medium text-foreground">{r.label}</span>
                </div>
              </TableCell>
              <TableCell>
                <Tooltip>
                  <TooltipTrigger render={<div className="flex flex-col items-end gap-1" />}>
                    <span className="tabular-nums">{r.spaces <= 1 ? "No available spaces" : format(r.value)}</span>
                    <Progress value={(r.value / max) * 100} aria-label={`${r.label} ${format(r.value)}`}
                      className={cn("w-32", r.value >= average && "**:data-[slot=progress-indicator]:bg-success")} />
                  </TooltipTrigger>
                  <TooltipContent>Portfolio average: {format(average)}</TooltipContent>
                </Tooltip>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function Eyebrow({ title, metric }: { title: string; metric: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{title}</h3>
      <p className="text-3xl font-light text-foreground">{metric}</p>
    </div>
  )
}

// ── Cards ─────────────────────────────────────────────────────────────────────

function TourActivityCard() {
  const config: ChartConfig = { tours: { label: "Total tours", color: "var(--chart-1)" } }
  const data = TOUR_MONTHS.map((month, i) => ({ month, tours: TOUR_COUNTS[i] }))
  return (
    <ChartCard className="lg:col-span-2" title="Tour activity"
      tip={{ title: "How is tour activity calculated?", paragraphs: [
        "The total tours number for a specific month is calculated as the number of unique deals which were either created as touring deals or changed into touring stage during this month. The log tour in comments of a deal does not affect this number.",
        "The average number of tours per available space is a normalized tour number VTS invented to help you benchmark inside your portfolio for tour performance. For a specific asset, the number is calculated as the total number of tours for the past 30 days divided by total number of available spaces as of today.",
      ] }}
      footer={"* Only includes deals in touring stage, not tours logged in deal comments."}>
      <div className="grid gap-6 lg:grid-cols-2">
        <Leaderboard portfolio={TOUR_PORTFOLIO_LEADERS} asset={TOUR_ASSET_LEADERS} average={TOUR_AVERAGE}
          sortLabel="Avg. tours per avail. space" format={v => v.toFixed(2)} sortable />
        <div className="flex min-w-0 flex-col gap-3">
          <Eyebrow title="Last 12 months tours" metric={`${TOUR_TOTAL} tours`} />
          <ChartContainer config={config} className="aspect-auto h-64 w-full">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={6} />
              <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Bar dataKey="tours" fill="var(--color-tours)" radius={2} />
            </BarChart>
          </ChartContainer>
        </div>
      </div>
    </ChartCard>
  )
}

function FunnelBar({ level, index }: { level: (typeof FUNNEL)[number]; index: number }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-3">
        <span className="hidden w-28 shrink-0 text-sm font-medium text-foreground md:block">{level.type}</span>
        <Tooltip>
          <TooltipTrigger render={<div className="flex min-w-0 flex-1 flex-col gap-1" />}>
            <span className="text-xs tabular-nums text-muted-foreground">{level.count}* <span className="md:hidden">{level.type}</span></span>
            <Progress value={level.pct} aria-label={`${level.type} ${level.count}`} />
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-96">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-4">
                <span className="font-semibold">{level.type}</span>
                <span className="text-muted-foreground">Past 12 months</span>
              </div>
              {index > 0 && <p>Conversion from {FUNNEL[index - 1].type}: {((level.count / FUNNEL[index - 1].count) * 100).toFixed(1)}%</p>}
              <p>Conversion from {FUNNEL[0].type}: {level.pct.toFixed(1)}%</p>
              {FUNNEL_DEALS.slice(0, 3).map(d => (
                <p key={d.tenant}>{d.tenant}, {d.property}, {d.stage}, {d.days} days ago, NER {d.ner.toFixed(1)}, {d.size}</p>
              ))}
            </div>
          </TooltipContent>
        </Tooltip>
        <span className="w-16 shrink-0 text-right text-sm tabular-nums">{index > 0 ? `${level.pct.toFixed(1)}%` : ""}</span>
      </div>
      {level.days !== undefined && <p className="text-center text-xs text-muted-foreground">{level.days} days</p>}
    </div>
  )
}

function DealConversionCard() {
  const last = FUNNEL[FUNNEL.length - 1]
  return (
    <ChartCard className="lg:col-span-2" title="Deal conversion" description="For new deals over the last 12 months"
      tip={{ title: "How is deal conversion calculated?", paragraphs: [
        "The deal conversion funnel is based off deals that have entered the pipeline over the last 12 months.",
        "A deal may skip stages in practice. In order for us to provide the most consistent metric we assume each deal goes through all the previous stages. For example if a deal is created as a proposal we assume the deal went through the touring stage as well.",
        "The touring to lease executed conversion rate is that assumed number of tours, the total count of deals that are the tour stage or later, divided by the number of leases executed.",
        "The log tour in comments of a deal does not affect this number.",
      ] }}
      footer="* This number includes deals that skipped stages.">
      <div className="grid gap-6 lg:grid-cols-2">
        <Leaderboard portfolio={CONVERSION_PORTFOLIO_LEADERS} asset={CONVERSION_ASSET_LEADERS} average={CONVERSION_AVERAGE}
          sortLabel="Touring to leases exec. past 12 mon." format={v => `${v.toFixed(1)}%`} />
        <div className="flex min-w-0 flex-col gap-3">
          <Eyebrow title="Touring to leases exec." metric={`${last.pct.toFixed(1)}%`} />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Stage</span>
            <span>Conversion</span>
          </div>
          {FUNNEL.map((level, i) => <FunnelBar key={level.type} level={level} index={i} />)}
        </div>
      </div>
    </ChartCard>
  )
}

function TrailingTermsCard() {
  const config: ChartConfig = {
    baseRent: { label: "Base rent", color: SERIES_COLORS[0] },
    ti: { label: "TI", color: SERIES_COLORS[1] },
    totalCapital: { label: "Total capital", color: SERIES_COLORS[2] },
    ner: { label: "NER", color: SERIES_COLORS[3] },
  }
  return (
    <ChartCard title="Trailing deal terms" description="$/SF displayed monthly"
      tip={{ title: "What does this chart show?", paragraphs: ["The trailing deal terms chart displays the average amount of base rent, TI, total capital, and NER from the latest deal term of all deals. Data is calculated and displayed by month for the past 12 months."] }}>
      <ChartContainer config={config} className="aspect-auto h-72 w-full">
        <LineChart data={TERMS} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={6} minTickGap={12} />
          <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={v => `$${v}`}
            label={{ value: "$/SF/yr", angle: -90, position: "insideLeft", fill: "var(--color-muted-foreground)" }} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <ChartLegend content={<ChartLegendContent />} />
          {Object.keys(config).map(k => (
            <Line key={k} dataKey={k} type="monotone" stroke={`var(--color-${k})`} strokeWidth={2} dot={false} />
          ))}
        </LineChart>
      </ChartContainer>
    </ChartCard>
  )
}

function DealActivityCard() {
  const config: ChartConfig = {
    tour: { label: "Tour", color: SERIES_COLORS[0] },
    proposal: { label: "Proposal", color: SERIES_COLORS[1] },
    leaseOut: { label: "Lease out", color: SERIES_COLORS[2] },
    leaseExecuted: { label: "Lease executed", color: SERIES_COLORS[3] },
  }
  return (
    <ChartCard title="Deal activity" description="Monthly">
      <ChartContainer config={config} className="aspect-auto h-72 w-full">
        <LineChart data={ACTIVITY} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={6} />
          <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <ChartLegend content={<ChartLegendContent />} />
          {Object.keys(config).map(k => (
            <Line key={k} dataKey={k} type="monotone" stroke={`var(--color-${k})`} strokeWidth={2} dot={false} />
          ))}
        </LineChart>
      </ChartContainer>
    </ChartCard>
  )
}

function TopActiveDealsCard() {
  return (
    <ChartCard title="Top active deals" footer={<ViewAllFooter label="Opening deals list" />}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tenant</TableHead>
            <TableHead>Stage</TableHead>
            <TableHead>Requirement size</TableHead>
            <TableHead className="text-right">NER/yr</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {TOP_ACTIVE_DEALS.map(d => (
            <TableRow key={d.tenant} className="cursor-pointer" onClick={() => toast(`Opening ${d.tenant}`)}>
              <TableCell>
                <div className="flex flex-col gap-0.5">
                  <span className="font-medium text-foreground">{d.tenant || <Dash />}</span>
                  <span className="text-xs text-muted-foreground">{d.building}</span>
                  <DealTypeBadge dealType={d.dealType} className="w-fit" />
                </div>
              </TableCell>
              <TableCell>{d.stage}</TableCell>
              <TableCell>{d.size || <Dash />}</TableCell>
              <TableCell className="text-right tabular-nums">{money(d.ner)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ChartCard>
  )
}

function TopAvailabilitiesCard() {
  return (
    <ChartCard title="Top availabilities" footer={<ViewAllFooter label="Opening spaces list" />}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Space</TableHead>
            <TableHead className="text-right">Size</TableHead>
            <TableHead className="text-right">Days</TableHead>
            <TableHead className="text-right">Deals</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {TOP_AVAILABILITIES.map(a => (
            <TableRow key={`${a.property}-${a.unit}`} className="cursor-pointer" onClick={() => toast(`Opening ${a.property}`)}>
              <TableCell>
                <div className="flex flex-col gap-0.5">
                  <span className="font-medium text-foreground">{a.property}</span>
                  <span className="text-xs text-muted-foreground">Floor {a.floor} - Space {a.unit}</span>
                </div>
              </TableCell>
              <TableCell className="text-right tabular-nums">{condensed(a.sf)} SF</TableCell>
              <TableCell className="text-right tabular-nums">{a.days}</TableCell>
              <TableCell className="text-right">
                <Tooltip>
                  <TooltipTrigger render={<span className="tabular-nums" />}>{a.deals}</TooltipTrigger>
                  <TooltipContent>
                    <div className="flex flex-col gap-0.5">
                      <span>Tour: {a.tour}</span>
                      <span>Proposal: {a.proposal}</span>
                      <span>Lease out: {a.leaseOut}</span>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ChartCard>
  )
}

function DemandChart({ title, data }: { title: string; data: Slice[] }) {
  const config: ChartConfig = Object.fromEntries(data.map((d, i) => [d.name, { label: d.name, color: SERIES_COLORS[i % SERIES_COLORS.length] }]))
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <ChartContainer config={config} className="aspect-auto h-64 w-full">
        <PieChart>
          <ChartTooltip content={<ChartTooltipContent hideLabel />} />
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%">
            {data.map((d, i) => <Cell key={d.name} fill={SERIES_COLORS[i % SERIES_COLORS.length]} />)}
          </Pie>
          <ChartLegend content={<ChartLegendContent nameKey="name" />} />
        </PieChart>
      </ChartContainer>
    </div>
  )
}

function DealDemandCard() {
  return (
    <ChartCard className="lg:col-span-2" title="Deal demand" description="Includes all deals in pipeline">
      <div className="grid gap-6 md:grid-cols-3">
        <DemandChart title="Firms" data={DEMAND_FIRMS} />
        <DemandChart title="Industries" data={DEMAND_INDUSTRIES} />
        <DemandChart title="Size" data={DEMAND_SIZES} />
      </div>
    </ChartCard>
  )
}

function LeaseRollCard() {
  const config: ChartConfig = { expiring: { label: "Expiring", color: "var(--chart-1)" } }
  return (
    <ChartCard title="Lease roll" description="2 years" footer={<ViewAllFooter label="Opening leases list" />}>
      <ChartContainer config={config} className="aspect-auto h-72 w-full">
        <BarChart data={LEASE_ROLL} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="quarter" tickLine={false} axisLine={false} tickMargin={6} />
          <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={v => condensed(Number(v))}
            label={{ value: "SF", angle: -90, position: "insideLeft", fill: "var(--color-muted-foreground)" }} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar dataKey="expiring" fill="var(--color-expiring)" radius={2} />
        </BarChart>
      </ChartContainer>
    </ChartCard>
  )
}

function TeamOutreachCard() {
  return (
    <ChartCard title="Team outreach">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Agency broker</TableHead>
            <TableHead className="text-right">Total shares</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {TEAM_METRICS.map(b => (
            <TableRow key={b.broker}>
              <TableCell className="font-medium text-foreground">{b.broker}</TableCell>
              <TableCell className="text-right tabular-nums">{b.shares}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ChartCard>
  )
}

function ActivityLogsCard() {
  return (
    <ChartCard title="Activity logs">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Agency broker</TableHead>
            <TableHead className="text-right">Total logs</TableHead>
            <TableHead className="text-right">Total actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {TEAM_METRICS.map(b => (
            <TableRow key={b.broker}>
              <TableCell className="font-medium text-foreground">{b.broker}</TableCell>
              <TableCell className="text-right tabular-nums">{b.logs}</TableCell>
              <TableCell className="text-right tabular-nums">{b.actions}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ChartCard>
  )
}

function FirmsTable({ title, rows, nameLabel, withFirm }: { title: string; rows: FirmRow[]; nameLabel: string; withFirm?: boolean }) {
  return (
    <ChartCard className="lg:col-span-2" title={title}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{nameLabel}</TableHead>
            {withFirm && <TableHead>Brokerage firm</TableHead>}
            <TableHead className="text-right">Active requirements</TableHead>
            <TableHead className="text-right">Lease executed all time</TableHead>
            <TableHead className="text-right">CNV</TableHead>
            <TableHead className="text-right">NER</TableHead>
            <TableHead className="text-right">Avg size</TableHead>
            <TableHead className="text-right">Commissions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(r => (
            <TableRow key={r.name}>
              <TableCell className="font-medium text-foreground">{r.name}</TableCell>
              {withFirm && <TableCell>{r.firm ?? <Dash />}</TableCell>}
              <TableCell className="text-right tabular-nums">{r.activeDeals} deals / {fmtNum(r.activeSf)} SF</TableCell>
              <TableCell className="text-right tabular-nums">{r.executed}</TableCell>
              <TableCell className="text-right tabular-nums">{r.cnv.toFixed(3)}%</TableCell>
              <TableCell className="text-right tabular-nums">{money(r.ner)}</TableCell>
              <TableCell className="text-right tabular-nums">{fmtNum(r.avgSize)} SF</TableCell>
              <TableCell className="text-right tabular-nums">{money(r.commissions)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ChartCard>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function InsightsLeaseChartsPage() {
  const [filterValue, setFilterValue] = React.useState<FilterMenuValue>({
    days: ["Last 30 days"], market: ["New York", "Chicago"], assetType: ["Office"],
  })
  return (
    <div className="flex flex-col gap-4">
      <div className="@container min-w-full flex-1 *:min-w-0 *:flex-1 md:min-w-0">
        <FilterMenu data={FILTER_DATA} value={filterValue} onValueChange={setFilterValue} pinnedFields={PINNED} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <TourActivityCard />
        <DealConversionCard />
        <TrailingTermsCard />
        <DealActivityCard />
        <TopActiveDealsCard />
        <TopAvailabilitiesCard />
        <DealDemandCard />
        <LeaseRollCard />
        <TeamOutreachCard />
        <ActivityLogsCard />
        <FirmsTable title="Top firms" rows={TOP_FIRMS} nameLabel="Brokerage firm" />
        <FirmsTable title="Top brokers" rows={TOP_BROKERS} nameLabel="Broker" withFirm />
      </div>
    </div>
  )
}
