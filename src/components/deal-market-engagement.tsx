import * as React from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { ArrowDown, ArrowUp, ArrowUpDown, BarChart3, Building2, Info, Lightbulb, Plus } from "lucide-react"
import type { Deal } from "@/components/deals-page"
import { ASSETS, ASSET_DETAILS } from "@/App"
import { EDIT_DEAL_EVENT } from "@/components/deal-header-name"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useDealMeta } from "@/lib/deal-meta"
import { companyBreakdown, dealBuilding, dealCompanies, ENGAGEMENT_RANGES, type CompanyEngagement, type EngagementRange } from "@/lib/deal-engagement"

const VIEWS_CONFIG = { views: { label: "Page views", color: "var(--chart-1)" } } satisfies ChartConfig
const CHART_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 }
const BAR_RADIUS: [number, number, number, number] = [4, 4, 0, 0]

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })

function RangeSelect({ value, onChange }: { value: EngagementRange; onChange: (v: EngagementRange) => void }) {
  return (
    <Select items={ENGAGEMENT_RANGES.map(r => ({ value: r.value, label: r.label }))} value={value} onValueChange={v => { if (v) onChange(v as EngagementRange) }}>
      <SelectTrigger size="sm" aria-label="Time range" className="w-40"><SelectValue /></SelectTrigger>
      <SelectContent>{ENGAGEMENT_RANGES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
    </Select>
  )
}

/** One company's engagement in the deal's building: totals and page views by week. */
function BreakdownBody({ deal, company, range }: { deal: Deal; company: CompanyEngagement; range: EngagementRange }) {
  const b = companyBreakdown(deal, company, range)
  const tiles = [
    { label: "Page views", value: b.pageViews },
    { label: "Virtual tour views", value: b.tourViews },
    { label: "Image views", value: b.imageViews },
    { label: "Floor plan views", value: b.floorplanViews },
  ]
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(t => (
          <div key={t.label} className="rounded-xl border border-border p-3">
            <p className="text-xs text-muted-foreground">{t.label}</p>
            <p className="text-xl font-medium tabular-nums text-foreground">{t.value}</p>
          </div>
        ))}
      </div>
      <div>
        <p className="mb-1 text-sm font-medium text-foreground">{company.company}'s {deal.asset} page views over time</p>
        <ChartContainer config={VIEWS_CONFIG} className="aspect-auto h-48 w-full">
          <BarChart data={b.weekly} margin={CHART_MARGIN}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={6} interval="preserveStartEnd" />
            <YAxis allowDecimals={false} width={28} tickLine={false} axisLine={false} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
            <Bar dataKey="views" fill="var(--color-views)" radius={BAR_RADIUS} maxBarSize={28} />
          </BarChart>
        </ChartContainer>
        <p className="text-center text-xs text-muted-foreground">Week beginning</p>
      </div>
    </div>
  )
}

type SortKey = "company" | "listingViews" | "buildingViews" | "total" | "lastViewed"

function SortHead({ label, k, sort, onSort, right }: { label: string; k: SortKey; sort: { key: SortKey; desc: boolean }; onSort: (k: SortKey) => void; right?: boolean }) {
  const active = sort.key === k
  const Icon = !active ? ArrowUpDown : sort.desc ? ArrowDown : ArrowUp
  return (
    <TableHead className={right ? "text-right" : undefined}>
      <Button variant="ghost" size="xs" className={right ? "-mr-2.5 h-7 px-2.5 text-foreground" : "-ml-2.5 h-7 px-2.5 text-foreground"} onClick={() => onSort(k)}>
        {label}<Icon className="text-muted-foreground" data-icon="inline-end" />
      </Button>
    </TableHead>
  )
}

export function MarketEngagementTab({ deal }: { deal: Deal }) {
  const [meta] = useDealMeta(deal.id)
  const undisclosed = Boolean(meta.undisclosed)
  const [range, setRange] = React.useState<EngagementRange>("weeks13")
  const [sort, setSort] = React.useState<{ key: SortKey; desc: boolean }>({ key: "lastViewed", desc: true })
  const [open, setOpen] = React.useState<CompanyEngagement | null>(null)
  const building = dealBuilding(deal)
  const image = ASSET_DETAILS[ASSETS.find(a => a.name === deal.asset)?.id ?? ""]?.image
  const companies = React.useMemo(() => dealCompanies(deal, undisclosed, range), [deal, undisclosed, range])
  const tenantRow = companies.find(c => c.isDealTenant)
  const rows = React.useMemo(() => [...companies].sort((a, b) => {
    const d = sort.key === "company" ? a.company.localeCompare(b.company) : sort.key === "lastViewed" ? a.lastViewed.localeCompare(b.lastViewed) : a[sort.key] - b[sort.key]
    return sort.desc ? -d : d
  }), [companies, sort])
  const onSort = (k: SortKey) => setSort(s => s.key === k ? { key: k, desc: !s.desc } : { key: k, desc: k !== "company" })
  const rangeLabel = ENGAGEMENT_RANGES.find(r => r.value === range)?.label.toLowerCase() ?? ""
  const addSpace = () => window.dispatchEvent(new CustomEvent(EDIT_DEAL_EVENT, { detail: { dealId: deal.id, focusId: "spaces" } }))

  return (
    <div className="flex flex-col gap-4">
      {undisclosed && (
        <Alert>
          <Lightbulb />
          <AlertTitle>Identify this tenant early with VTS Market company views</AlertTitle>
          <AlertDescription>Reveal who this undisclosed tenant might be using Market engagement data.</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>VTS Market listings</CardTitle>
          <CardAction>
            <Button variant="outline" size="xs" className="h-7 px-2.5" onClick={addSpace}><Plus data-icon="inline-start" />Add a space</Button>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            {image
              ? <img src={image} alt={building.name} className="size-10 shrink-0 rounded-md object-cover" />
              : <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><Building2 className="size-4" /></div>}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">{building.name}</p>
              <p className="text-xs text-muted-foreground">{building.place}</p>
            </div>
            <Tooltip>
              <TooltipTrigger render={<span tabIndex={0} />}><Badge variant="success">Live</Badge></TooltipTrigger>
              <TooltipContent>View building page details</TooltipContent>
            </Tooltip>
          </div>
          <Table>
            <TableBody>
              {building.listings.map(l => (
                <TableRow key={l.id}>
                  <TableCell className="text-foreground">{l.name}</TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">{l.sizeSf.toLocaleString()} sf</TableCell>
                  <TableCell className="text-right">
                    <Tooltip>
                      <TooltipTrigger render={<span tabIndex={0} />}><Badge variant={l.status === "on_market" ? "success" : "neutral"}>{l.status === "on_market" ? "On market" : "Unlisted"}</Badge></TooltipTrigger>
                      <TooltipContent>View listing details</TooltipContent>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {tenantRow && (
        <Card>
          <CardHeader>
            <CardTitle>{tenantRow.company}'s engagement on listings and buildings in this deal</CardTitle>
            <CardAction><RangeSelect value={range} onChange={setRange} /></CardAction>
          </CardHeader>
          <CardContent><BreakdownBody deal={deal} company={tenantRow} range={range} /></CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            All companies' engagement
            <Tooltip>
              <TooltipTrigger render={<span tabIndex={0} aria-label="About this data" />}><Info className="size-3.5 text-muted-foreground" /></TooltipTrigger>
              <TooltipContent className="max-w-64">This data comes from a third-party service and may not match company and industry information in other parts of VTS.</TooltipContent>
            </Tooltip>
          </CardTitle>
          <CardAction><RangeSelect value={range} onChange={setRange} /></CardAction>
          <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">{companies.length} {companies.length === 1 ? "company" : "companies"}</span> viewed buildings and listings in this deal in the {rangeLabel}</p>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <SortHead label="Company" k="company" sort={sort} onSort={onSort} />
                <SortHead label="Listing page" k="listingViews" sort={sort} onSort={onSort} right />
                <SortHead label="Building page" k="buildingViews" sort={sort} onSort={onSort} right />
                <SortHead label="Total" k="total" sort={sort} onSort={onSort} right />
                <SortHead label="Last viewed" k="lastViewed" sort={sort} onSort={onSort} right />
                <TableHead className="w-10"><span className="sr-only">Engagement details</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && <TableRow><TableCell colSpan={6} className="text-muted-foreground">No company views in this time range.</TableCell></TableRow>}
              {rows.map(c => (
                <TableRow key={c.company} className="cursor-pointer" onClick={() => setOpen(c)}>
                  <TableCell>
                    <p className={c.isDealTenant ? "font-medium text-primary" : "font-medium text-foreground"}>{c.company}</p>
                    <p className="text-xs text-muted-foreground">{c.industry}</p>
                  </TableCell>
                  {[c.listingViews, c.buildingViews, c.total].map((n, i) => (
                    <TableCell key={i} className="text-right tabular-nums">
                      {n}
                      <p className="text-xs text-muted-foreground">{n === 1 ? "view" : "views"}</p>
                    </TableCell>
                  ))}
                  <TableCell className="text-right tabular-nums">
                    {fmtDate(c.lastViewed)}
                    <p className="text-xs text-muted-foreground">{fmtTime(c.lastViewed)}</p>
                  </TableCell>
                  <TableCell>
                    <Tooltip>
                      <TooltipTrigger render={<Button variant="ghost" size="icon-xs" aria-label="View engagement details" onClick={e => { e.stopPropagation(); setOpen(c) }} />}><BarChart3 /></TooltipTrigger>
                      <TooltipContent side="left">View engagement details</TooltipContent>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open !== null} onOpenChange={o => { if (!o) setOpen(null) }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Company engagement breakdown</DialogTitle>
            <DialogDescription>{open?.company}'s engagement on listings and buildings in this deal</DialogDescription>
          </DialogHeader>
          {open && (
            <>
              <div><RangeSelect value={range} onChange={setRange} /></div>
              <BreakdownBody deal={deal} company={open} range={range} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
