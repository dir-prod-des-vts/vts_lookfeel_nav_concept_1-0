import * as React from "react"
import { toast } from "sonner"
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"
import { cn, cardBase } from "@/lib/utils"
import { Badge, badgeVariants } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Progress } from "@/components/ui/progress"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import {
  ArrowDown, ArrowUp, Building2, Check, ChevronDown, Copy, Eye, Heart, Info, Play, Share2, User,
} from "lucide-react"
import { MARKET_SHARES, getBuilding, getListing, type MarketShare, type MarketShareRecipient } from "@/lib/market-data"
import { engagementBreakdown, type EngagementMetric } from "@/lib/market-shares-data"
import {
  CONDITION_OPTIONS, CONDITION_TRENDS, EMAIL_SENDERS, LISTING_PERFORMANCE, SIZE_OPTIONS, SIZE_TRENDS,
  SUBMARKET_OPTIONS, SUBMARKET_TRENDS, TREND_MONTHS, TREND_OVERALL, TRENDS_UPDATED, VIEWS_GENERATED,
  WEEK_LABELS, WEEK_TICKS, companyViews, industryViews,
  type BuildingViews, type EmailSenderRow, type ListingPerformanceRow, type TrendMetric, type TrendRow,
  type ViewsGeneratedRow, type CompanyViews, type IndustryViews,
} from "@/lib/market-analytics-data"

// ── Helpers ───────────────────────────────────────────────────────────────────

const LAST_90 = "(last 90 days)"
const INDUSTRY_NOTE = "Industry information comes from a third-party service and may not match industry information in other parts of VTS."
const TABLE_FEATURES = { columnResizing: false, globalFilter: false, columnFilters: false, columnOrdering: false, rowSelection: false, columnVisibility: false } as const

function Dash() {
  return <span className="text-muted-foreground/40">—</span>
}

function NumCell({ children }: { children: React.ReactNode }) {
  return <span className="block text-right tabular-nums">{children}</span>
}

const fmtNum = (n: number) => n.toLocaleString("en-US")

function textHeader<T>(title: string): ColumnDef<T>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}

function numHeader<T>(title: string): ColumnDef<T>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className="justify-end" />
}

function InfoTip({ text, label = "More information" }: { text: string; label?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<button type="button" aria-label={label} className="inline-flex text-muted-foreground" />}>
        <Info className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent className="max-w-72">{text}</TooltipContent>
    </Tooltip>
  )
}

function CardTitle({ title, suffix, tip }: { title: string; suffix?: string; tip?: string }) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="text-lg font-semibold text-foreground">
        {title}
        {suffix && <span className="ml-1 font-normal text-muted-foreground">{suffix}</span>}
      </h2>
      {tip && <InfoTip text={tip} label={`About ${title}`} />}
    </div>
  )
}

function PersonAvatar({ label, initials = 1 }: { label?: string; initials?: 1 | 2 }) {
  const text = label?.trim() ?? ""
  const parts = text.split(/\s+/).filter(Boolean)
  const value = initials === 2 && parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : text.charAt(0)
  return (
    <Avatar>
      <AvatarFallback>{text ? value.toUpperCase() : <User className="size-4" />}</AvatarFallback>
    </Avatar>
  )
}

function createdLabel(iso: string) {
  const d = new Date(iso)
  const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" })
  return `Created ${date} at ${time}`
}

function listedLabel(iso: string) {
  return `Listed ${new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}`
}

const recipientName = (r: MarketShareRecipient) => r.name ?? r.email ?? r.company ?? "Unknown"

// ── Chart palette ─────────────────────────────────────────────────────────────

const SERIES_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--muted-foreground)"]
const SWATCH_CLS = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5", "bg-muted-foreground"]

function SeriesLegend({ items, hidden, onToggle }: {
  items: { key: string; label: string }[]; hidden: Set<string>; onToggle: (key: string) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {items.map((it, i) => (
        <Button
          key={it.key}
          variant="ghost"
          size="xs"
          aria-pressed={!hidden.has(it.key)}
          className={cn(hidden.has(it.key) && "opacity-50")}
          onClick={() => onToggle(it.key)}
        >
          <span className={cn("size-2.5 rounded-sm", SWATCH_CLS[i % SWATCH_CLS.length])} />
          {it.label}
        </Button>
      ))}
    </div>
  )
}

/** Stacked weekly bars: one series per building (company view) or per industry (industry view). */
function WeeklyViewsChart({ series, weekly }: { series: { key: string; label: string }[]; weekly: Record<string, string | number>[] }) {
  const [hidden, setHidden] = React.useState<Set<string>>(new Set())
  const config: ChartConfig = Object.fromEntries(series.map((s, i) => [s.key, { label: s.label, color: SERIES_COLORS[i % SERIES_COLORS.length] }]))
  const toggle = (key: string) => setHidden(prev => {
    const next = new Set(prev)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return next
  })
  return (
    <div className="space-y-2">
      <ChartContainer config={config} className="aspect-auto h-64 w-full">
        <BarChart data={weekly} margin={{ top: 8, right: 8, left: 0, bottom: 20 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="tick" tickLine={false} axisLine={false} tickMargin={6} minTickGap={12}
            label={{ value: "Week beginning", position: "insideBottom", offset: -14, fill: "var(--color-muted-foreground)" }} />
          <YAxis tickLine={false} axisLine={false} width={48} tickCount={6} allowDecimals={false} domain={[0, "auto"]}
            label={{ value: "Views", angle: -90, position: "insideLeft", fill: "var(--color-muted-foreground)" }} />
          <ChartTooltip
            cursor={false}
            content={<ChartTooltipContent labelFormatter={(_, payload) => String(payload?.[0]?.payload?.week ?? "")} />}
          />
          {series.map(s => (
            <Bar key={s.key} dataKey={s.key} stackId="views" fill={`var(--color-${s.key})`} hide={hidden.has(s.key)} maxBarSize={36} />
          ))}
        </BarChart>
      </ChartContainer>
      <SeriesLegend items={series} hidden={hidden} onToggle={toggle} />
    </div>
  )
}

// ── Building pills ────────────────────────────────────────────────────────────

function BuildingPill({ building, onOpenListing }: { building: BuildingViews; onOpenListing: (id: string) => void }) {
  return (
    <HoverCard>
      <HoverCardTrigger render={<span className={cn(badgeVariants({ variant: "neutral" }), "cursor-default")} />}>
        <Building2 className="size-3" />
        {building.buildingName}
        <Eye className="size-3" />
        {building.views}
      </HoverCardTrigger>
      <HoverCardContent align="start" className="flex w-72 flex-col gap-2">
        <div className="flex items-center gap-2">
          <Avatar>
            <AvatarFallback><Building2 className="size-4" /></AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate font-medium">{building.buildingName}</p>
            <p className="text-xs text-muted-foreground">{building.locality}</p>
          </div>
          <span className="ml-auto inline-flex items-center gap-1 tabular-nums text-muted-foreground"><Eye className="size-3.5" />{building.views}</span>
        </div>
        <div className="flex flex-col gap-1">
          {building.listings.map(l => (
            <div key={l.id} className="flex items-center justify-between gap-2">
              <Button variant="link" size="sm" className="h-auto p-0" onClick={() => onOpenListing(l.id)}>{l.name}</Button>
              <span className="tabular-nums text-muted-foreground">{l.views}</span>
            </div>
          ))}
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}

const PILL_LIMIT = 10

function BuildingPills({ buildings, onOpenListing }: { buildings: BuildingViews[]; onOpenListing: (id: string) => void }) {
  const [expanded, setExpanded] = React.useState(false)
  const shown = expanded ? buildings : buildings.slice(0, PILL_LIMIT)
  const extra = buildings.length - PILL_LIMIT
  return (
    <div className="flex flex-wrap items-center gap-1.5 py-1">
      {shown.map(b => <BuildingPill key={b.buildingId} building={b} onOpenListing={onOpenListing} />)}
      {extra > 0 && (
        <Button variant="link" size="xs" onClick={() => setExpanded(v => !v)}>
          {expanded ? "Show fewer" : `Show ${extra} more`}
        </Button>
      )}
    </div>
  )
}

function ViewsCell({ views }: { views: number }) {
  return (
    <span className="inline-flex w-full items-center justify-end gap-1.5 tabular-nums">
      <Eye className="size-3.5 text-muted-foreground" />
      {fmtNum(views)}
    </span>
  )
}

function IndustryHeader() {
  return (
    <span className="inline-flex items-center gap-1.5">
      Industry
      <InfoTip text={INDUSTRY_NOTE} label="About industry data" />
    </span>
  )
}

// ── Companies viewing your listings ───────────────────────────────────────────

function CompaniesCard({ onOpenListing }: { onOpenListing: (id: string) => void }) {
  const [excludeRealEstate, setExcludeRealEstate] = React.useState(false)
  const [groupBy, setGroupBy] = React.useState<"company" | "industry">("company")
  const companies = React.useMemo(() => companyViews(excludeRealEstate), [excludeRealEstate])
  const industries = React.useMemo(() => industryViews(excludeRealEstate), [excludeRealEstate])
  const [selected, setSelected] = React.useState<string>(companies[0]?.company ?? "")
  const current = companies.find(c => c.company === selected) ?? companies[0]

  const companyColumns = React.useMemo<ColumnDef<CompanyViews>[]>(() => [
    { id: "company", accessorFn: c => c.company, header: "Company", enableSorting: false, size: 220,
      cell: ({ row }) => <span className="font-medium text-foreground">{row.original.company}</span> },
    { id: "industry", accessorFn: c => c.industry, header: () => <IndustryHeader />, enableSorting: false, size: 180,
      cell: ({ row }) => row.original.industry },
    { id: "views", accessorFn: c => c.views, header: numHeader("Views"), size: 110,
      cell: ({ row }) => <ViewsCell views={row.original.views} /> },
    { id: "buildings", accessorFn: c => c.buildings.length, header: "Listings viewed by building", enableSorting: false, size: 520,
      cell: ({ row }) => <BuildingPills buildings={[...row.original.buildings].sort((a, b) => b.views - a.views)} onOpenListing={onOpenListing} /> },
  ], [onOpenListing])

  const industryColumns = React.useMemo<ColumnDef<IndustryViews>[]>(() => [
    { id: "industry", accessorFn: i => i.industry, header: () => <IndustryHeader />, enableSorting: false, size: 260,
      cell: ({ row }) => {
        const idx = industries.findIndex(i => i.industry === row.original.industry)
        return (
          <HoverCard>
            <HoverCardTrigger render={<span className="inline-flex cursor-default items-center gap-2" />}>
              <span className={cn("size-2.5 rounded-sm", SWATCH_CLS[Math.min(idx, 5)])} />
              <span className="font-medium text-foreground">{row.original.industry}</span>
              <Info className="size-3.5 text-muted-foreground" />
            </HoverCardTrigger>
            <HoverCardContent align="start" className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{row.original.industry}</p>
                <span className="inline-flex items-center gap-1 tabular-nums text-muted-foreground"><Eye className="size-3.5" />{row.original.views}</span>
              </div>
              {row.original.companies.map(c => (
                <div key={c.company} className="flex items-center justify-between gap-2">
                  <span>{c.company}</span>
                  <span className="tabular-nums text-muted-foreground">{c.views}</span>
                </div>
              ))}
            </HoverCardContent>
          </HoverCard>
        )
      } },
    { id: "views", accessorFn: i => i.views, header: numHeader("Views"), size: 110,
      cell: ({ row }) => <ViewsCell views={row.original.views} /> },
    { id: "buildings", accessorFn: i => i.buildings.length, header: "Listings viewed by building", enableSorting: false, size: 520,
      cell: ({ row }) => <BuildingPills buildings={row.original.buildings} onOpenListing={onOpenListing} /> },
  ], [industries, onOpenListing])

  const companySeries = (current?.buildings ?? []).map((b, i) => ({ key: `s${i}`, label: b.buildingName }))
  const companyWeekly = WEEK_LABELS.map((week, w) => ({
    week, tick: WEEK_TICKS[w],
    ...Object.fromEntries((current?.buildings ?? []).map((b, i) => [`s${i}`, b.weekly[w]])),
  })) as Record<string, string | number>[]

  const industrySeries = industries.slice(0, 6).map((ind, i) => ({ key: `s${i}`, label: ind.industry }))
  const industryWeekly = WEEK_LABELS.map((week, w) => ({
    week, tick: WEEK_TICKS[w],
    ...Object.fromEntries(industries.slice(0, 6).map((ind, i) => [`s${i}`, ind.weekly[w]])),
  })) as Record<string, string | number>[]

  return (
    <section className={cn(cardBase, "min-w-0 space-y-4")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle title="Companies viewing your listings" suffix={LAST_90} />
        <Field orientation="horizontal" className="w-auto">
          <Checkbox id="exclude-real-estate" checked={excludeRealEstate}
            onCheckedChange={v => { setExcludeRealEstate(v === true); setSelected("") }} />
          <FieldLabel htmlFor="exclude-real-estate">Exclude real estate</FieldLabel>
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup type="single" value={groupBy}
          onValueChange={v => { if (v === "company" || v === "industry") setGroupBy(v) }}
          className={FILTER_TAB_GROUP_CLS} aria-label="Group by">
          <ToggleGroupItem value="company" size="sm" className={FILTER_TAB_ITEM_CLS}>By company</ToggleGroupItem>
          <ToggleGroupItem value="industry" size="sm" className={FILTER_TAB_ITEM_CLS}>By industry</ToggleGroupItem>
        </ToggleGroup>
        {groupBy === "company" ? (
          <Select items={companies.map(c => ({ value: c.company, label: c.company }))} value={current?.company ?? null}
            onValueChange={x => x && setSelected(x as string)}>
            <SelectTrigger className="w-64" aria-label="Company"><SelectValue /></SelectTrigger>
            <SelectContent>{companies.map(c => <SelectItem key={c.company} value={c.company}>{c.company}</SelectItem>)}</SelectContent>
          </Select>
        ) : (
          <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            Industry data
            <InfoTip text={INDUSTRY_NOTE} label="About industry data" />
          </p>
        )}
      </div>

      {groupBy === "company"
        ? <WeeklyViewsChart key={`c-${current?.company}`} series={companySeries} weekly={companyWeekly} />
        : <WeeklyViewsChart key={`i-${industrySeries.length}`} series={industrySeries} weekly={industryWeekly} />}

      {groupBy === "company" ? (
        <DataTable
          data={{
            columns: companyColumns, rows: companies, getRowId: c => c.company, initialSorting: [{ id: "views", desc: true }],
            emptyMessage: "No data to show", features: { ...TABLE_FEATURES, pagination: false },
          }}
          onRowClick={c => setSelected(c.company)}
          getRowLabel={c => `Show ${c.company} in the chart`}
        />
      ) : (
        <DataTable
          data={{
            columns: industryColumns, rows: industries, getRowId: i => i.industry, initialSorting: [{ id: "views", desc: true }],
            emptyMessage: "No data to show", features: { ...TABLE_FEATURES, pagination: false },
          }}
        />
      )}
    </section>
  )
}

// ── Share dialogs ─────────────────────────────────────────────────────────────

type ShareMode = "personal" | "email" | "channel"

function ShareDialog({ target, mode, onModeChange, onClose }: {
  target: ListingPerformanceRow | null; mode: ShareMode; onModeChange: (m: ShareMode) => void; onClose: () => void
}) {
  const [requirement, setRequirement] = React.useState("")
  const [recipients, setRecipients] = React.useState("")
  const [subject, setSubject] = React.useState("")
  const [message, setMessage] = React.useState("")
  const [source, setSource] = React.useState("email")
  const [channel, setChannel] = React.useState("")
  const [copied, setCopied] = React.useState(false)
  React.useEffect(() => {
    if (target) {
      setRequirement(""); setRecipients(""); setMessage(""); setChannel(""); setSource("email"); setCopied(false)
      setSubject(`${target.buildingName}, ${target.name}`)
    }
  }, [target])
  const sources = [
    { value: "email", label: "Email campaign" }, { value: "social", label: "Social media" },
    { value: "website", label: "Website" }, { value: "other", label: "Other" },
  ]
  const title = mode === "personal" ? "Create personal link" : mode === "email" ? "Share by email" : "Channel-tracking links"
  const description = mode === "personal"
    ? "Share listings via a flexible use-anywhere link and track specific performance."
    : mode === "email"
      ? "Share listings via our pre-made VTS email template and track specific performance."
      : "Link to listings or content in your marketing channels and track channel performance."
  const spaceLabel = target ? `${target.buildingName}, ${target.name}` : ""
  return (
    <Dialog open={!!target} onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="share-space">Listing</FieldLabel>
            <Input id="share-space" readOnly value={spaceLabel} />
          </Field>
          {mode === "personal" && (
            <>
              <Field>
                <FieldLabel htmlFor="share-requirement">Requirement info</FieldLabel>
                <Input id="share-requirement" value={requirement} onChange={e => setRequirement(e.target.value)} />
                <FieldDescription>Name your share something that will help you track it.</FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="share-contacts">Shared with</FieldLabel>
                <Input id="share-contacts" value={recipients} onChange={e => setRecipients(e.target.value)} />
                <FieldDescription>This is only visible to you.</FieldDescription>
              </Field>
            </>
          )}
          {mode === "email" && (
            <>
              <Field>
                <FieldLabel htmlFor="share-to">To</FieldLabel>
                <Input id="share-to" value={recipients} onChange={e => setRecipients(e.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="share-subject">Subject</FieldLabel>
                <Input id="share-subject" value={subject} onChange={e => setSubject(e.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="share-message">Message</FieldLabel>
                <Textarea id="share-message" value={message} onChange={e => setMessage(e.target.value)} />
              </Field>
            </>
          )}
          {mode === "channel" && (
            <>
              <Field>
                <FieldLabel htmlFor="share-channel">Channel name</FieldLabel>
                <Input id="share-channel" value={channel} onChange={e => setChannel(e.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="share-source">Source</FieldLabel>
                <Select items={sources} value={source} onValueChange={x => x && setSource(x as string)}>
                  <SelectTrigger id="share-source" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{sources.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="share-link">Tracking link</FieldLabel>
                <Input id="share-link" readOnly value={`https://vts.example.com/l/${target?.id ?? ""}?source=${source}`} />
              </Field>
            </>
          )}
        </FieldGroup>
        <DialogFooter className="sm:justify-between">
          {mode === "channel" ? (
            <Button variant="outline" onClick={() => onModeChange("personal")}>Create a personal link instead</Button>
          ) : (
            <Button variant="outline" onClick={() => setCopied(true)}>
              {copied ? <Check /> : <Copy />}
              {copied ? "Link copied to clipboard!" : "Copy link"}
            </Button>
          )}
          <Button onClick={() => {
            toast(mode === "email" ? "Email shared" : mode === "personal" ? "Personal link created" : "Tracking link copied", { description: spaceLabel })
            onClose()
          }}>
            {mode === "email" ? "Send email" : mode === "personal" ? "Create link" : "Copy tracking link"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ShareMenu({ row, onPick }: { row: ListingPerformanceRow; onPick: (m: ShareMode) => void }) {
  const items: { mode: ShareMode; label: string; text: string }[] = [
    { mode: "personal", label: "Personal link", text: "Share listings via a flexible use-anywhere link and track specific performance" },
    { mode: "email", label: "Email", text: "Share listings via our pre-made VTS email template and track specific performance" },
    { mode: "channel", label: "Channel-tracking link", text: "Link to listings or content in your marketing channels and track channel performance" },
  ]
  return (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button size="sm" aria-label={`Share ${row.buildingName}, ${row.name}`} />}>
          <Share2 />
          Share
          <ChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80">
          {items.map(it => (
            <DropdownMenuItem key={it.mode} className="flex-col items-start gap-0.5" onClick={() => onPick(it.mode)}>
              <span className="font-medium">{it.label}</span>
              <span className="whitespace-normal text-xs text-muted-foreground">{it.text}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

// ── Listing engagement ────────────────────────────────────────────────────────

function ListingEngagementCard({ onOpenListing }: { onOpenListing: (id: string) => void }) {
  const [shareTarget, setShareTarget] = React.useState<ListingPerformanceRow | null>(null)
  const [shareMode, setShareMode] = React.useState<ShareMode>("personal")

  const columns = React.useMemo<ColumnDef<ListingPerformanceRow>[]>(() => [
    { id: "listing", accessorFn: r => `${r.buildingName} ${r.name}`, header: "Listing", enableSorting: false, size: 240,
      cell: ({ row }) => (
        <div className="flex flex-col items-start py-1">
          <span className="text-sm text-muted-foreground">{row.original.buildingName}</span>
          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => onOpenListing(row.original.id)}>{row.original.name}</Button>
        </div>
      ) },
    { id: "days", accessorFn: r => r.daysOnMarket, header: textHeader("Days on market"), size: 150,
      cell: ({ row }) => (
        <div className="flex flex-col py-1">
          <span>{row.original.daysOnMarket === 0 ? "today" : row.original.daysOnMarket === 1 ? "1 day" : `${row.original.daysOnMarket} days`}</span>
          <span className="text-xs text-muted-foreground">{listedLabel(row.original.listedDate)}</span>
        </div>
      ) },
    { id: "views", accessorFn: r => r.views, header: numHeader("Listing views"), size: 130,
      cell: ({ row }) => <NumCell>{fmtNum(row.original.views)}</NumCell> },
    { id: "tourViews", accessorFn: r => r.tourViews, size: 170,
      header: ({ column, table }) => (
        <span className="inline-flex items-center justify-end gap-1">
          <DataTableColumnHeader column={column} table={table} title="Virtual tour views" className="justify-end" />
          <InfoTip text="How many times a virtual tour was played in the last 90 days." label="About virtual tour views" />
        </span>
      ),
      cell: ({ row }) => <NumCell>{row.original.tourViews ? fmtNum(row.original.tourViews) : <Dash />}</NumCell> },
    { id: "inquiries", accessorFn: r => r.inquiries, header: numHeader("Marketplace inquiries"), size: 180,
      cell: ({ row }) => <NumCell>{row.original.inquiries ? fmtNum(row.original.inquiries) : <Dash />}</NumCell> },
    { id: "saves", accessorFn: r => r.saves, header: numHeader("Listing saves"), size: 130,
      cell: ({ row }) => <NumCell>{row.original.saves ? fmtNum(row.original.saves) : <Dash />}</NumCell> },
    { id: "shares", accessorFn: r => r.listingShares + r.emailShares, header: numHeader("Shares"), size: 240,
      cell: ({ row }) => (
        <div className="flex flex-col items-end py-1 tabular-nums">
          <span>{row.original.listingShares + row.original.emailShares}</span>
          <span className="text-xs text-muted-foreground">{row.original.listingShares} Shares from listing page | {row.original.emailShares} VTS</span>
        </div>
      ) },
    { id: "actions", header: () => null, enableSorting: false, enableHiding: false, size: 130,
      cell: ({ row }) => <ShareMenu row={row.original} onPick={m => { setShareMode(m); setShareTarget(row.original) }} /> },
  ], [onOpenListing])

  return (
    <section className={cn(cardBase, "min-w-0 space-y-4")}>
      <CardTitle title="Listing engagement" suffix={LAST_90} tip="On market listings ranked by total views in the last 90 days." />
      <DataTable
        data={{
          columns, rows: LISTING_PERFORMANCE, getRowId: r => r.id, initialSorting: [{ id: "views", desc: true }],
          pageSize: 10, pageSizeOptions: [10, 25, 100], emptyMessage: "No data to show", features: TABLE_FEATURES,
        }}
      />
      <ShareDialog target={shareTarget} mode={shareMode} onModeChange={setShareMode} onClose={() => setShareTarget(null)} />
    </section>
  )
}

// ── Share logs ────────────────────────────────────────────────────────────────

function MoreRecipients({ others }: { others: MarketShareRecipient[] }) {
  if (!others.length) return null
  return (
    <HoverCard>
      <HoverCardTrigger render={<span className="cursor-default text-xs text-primary" />}>+ {others.length} more</HoverCardTrigger>
      <HoverCardContent align="start" className="flex flex-col gap-2">
        {others.map(o => (
          <span key={o.email} className="flex items-center gap-2">
            <PersonAvatar label={recipientName(o)} />
            {recipientName(o)}
          </span>
        ))}
      </HoverCardContent>
    </HoverCard>
  )
}

function SenderCell({ share }: { share: MarketShare }) {
  const isEmail = share.type === "email"
  const [first, ...others] = share.recipients
  const firstLabel = first ? (isEmail ? first.email : recipientName(first)) : "Unknown"
  return (
    <div className="flex items-start gap-3 py-1">
      <PersonAvatar label={share.createdBy} initials={2} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="font-medium">{share.createdBy || "Unknown"}</span>
        <div className="flex flex-wrap items-center gap-x-2 text-sm">
          to
          {firstLabel.length > 38 ? (
            <Tooltip>
              <TooltipTrigger render={<span className="max-w-60 truncate" />}>{firstLabel}</TooltipTrigger>
              <TooltipContent>{firstLabel}</TooltipContent>
            </Tooltip>
          ) : <span>{firstLabel}</span>}
          <MoreRecipients others={others} />
        </div>
        <p className="text-xs text-muted-foreground">{createdLabel(share.createdAt)}</p>
      </div>
    </div>
  )
}

function SuitePills({ listingIds, onOpenListing }: { listingIds: string[]; onOpenListing: (id: string) => void }) {
  return (
    <>
      {listingIds.map(id => (
        <Badge key={id} variant="neutral"
          render={<button type="button" onClick={() => onOpenListing(id)} aria-label={`Open suite ${getListing(id)?.suite ?? id}`} />}>
          Suite {getListing(id)?.suite ?? id}
        </Badge>
      ))}
    </>
  )
}

function ListingsCell({ share, onOpenListing }: { share: MarketShare; onOpenListing: (id: string) => void }) {
  const listed = share.buildings.filter(b => b.listed)
  const unlisted = share.buildings.filter(b => !b.listed)
  return (
    <div className="flex flex-col gap-2 py-1">
      {listed.map(b => {
        const name = getBuilding(b.buildingId)?.name ?? b.buildingId
        return (
          <div key={b.buildingId} className="flex items-start gap-2">
            <Avatar size="sm"><AvatarFallback><Building2 className="size-3" /></AvatarFallback></Avatar>
            <div className="flex min-w-0 flex-col gap-1">
              {name.length > 60 ? (
                <Tooltip>
                  <TooltipTrigger render={<span className="max-w-72 truncate text-sm" />}>{name}</TooltipTrigger>
                  <TooltipContent>{name}</TooltipContent>
                </Tooltip>
              ) : <span className="text-sm">{name}</span>}
              <div className="flex flex-wrap gap-1"><SuitePills listingIds={b.listingIds} onOpenListing={onOpenListing} /></div>
            </div>
          </div>
        )
      })}
      {unlisted.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs text-muted-foreground">Unlisted spaces</p>
          {unlisted.map(b => <span key={b.buildingId} className="text-sm">{getBuilding(b.buildingId)?.name ?? b.buildingId}</span>)}
        </div>
      )}
    </div>
  )
}

const METRICS: { id: EngagementMetric; title: string; icon: typeof Eye; personalOnly: boolean }[] = [
  { id: "views", title: "Listing views", icon: Eye, personalOnly: false },
  { id: "virtualTourPlays", title: "Virtual tour plays", icon: Play, personalOnly: false },
  { id: "saves", title: "Saves", icon: Heart, personalOnly: true },
  { id: "marketplaceShares", title: "Shares from listing page", icon: Share2, personalOnly: true },
]

function EngagementItem({ share, metric }: { share: MarketShare; metric: (typeof METRICS)[number] }) {
  const count = share.engagement[metric.id]
  const Icon = metric.icon
  const breakdown = share.type === "personal_link" ? engagementBreakdown(share, metric.id) : []
  if (count > 0 && breakdown.length > 0) {
    return (
      <HoverCard>
        <HoverCardTrigger render={<span className="inline-flex cursor-default items-center gap-1 text-sm tabular-nums text-muted-foreground" />}>
          <Icon className="size-3.5" />{count}
        </HoverCardTrigger>
        <HoverCardContent align="start" className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between gap-4 font-medium">
            <span className="inline-flex items-center gap-1"><Icon className="size-3.5" />{metric.title}</span>
            {count}
          </span>
          {breakdown.map(b => (
            <div key={b.buildingId} className="flex flex-col gap-0.5">
              <span className="flex items-center justify-between gap-4">{b.buildingName}<span>{b.total}</span></span>
              {b.listings.map(l => (
                <span key={l.listingId} className="flex items-center justify-between gap-4 text-xs text-muted-foreground">
                  Suite {l.suite}<span>{l.count}</span>
                </span>
              ))}
            </div>
          ))}
        </HoverCardContent>
      </HoverCard>
    )
  }
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex items-center gap-1 text-sm tabular-nums text-muted-foreground" />}>
        <Icon className="size-3.5" />{count}
      </TooltipTrigger>
      <TooltipContent>{metric.title}</TooltipContent>
    </Tooltip>
  )
}

function EngagementCell({ share }: { share: MarketShare }) {
  const metrics = METRICS.filter(m => share.type === "personal_link" || !m.personalOnly)
  return <div className="flex items-center gap-4">{metrics.map(m => <EngagementItem key={m.id} share={share} metric={m} />)}</div>
}

function ShareLogTable({ type, onOpenListing }: { type: MarketShare["type"]; onOpenListing: (id: string) => void }) {
  const rows = React.useMemo(() => MARKET_SHARES.filter(s => s.type === type), [type])
  const columns = React.useMemo<ColumnDef<MarketShare>[]>(() => [
    { id: "sender", header: "Sender and recipients", enableSorting: false, size: 320,
      cell: ({ row }) => <SenderCell share={row.original} /> },
    { id: "listings", header: "Listings", enableSorting: false, size: 360,
      cell: ({ row }) => <ListingsCell share={row.original} onOpenListing={onOpenListing} /> },
    { id: "engagement", header: `Engagement ${LAST_90}`, enableSorting: false, size: 260,
      cell: ({ row }) => <EngagementCell share={row.original} /> },
    { id: "deal", header: () => null, enableSorting: false, enableHiding: false, size: 150,
      cell: ({ row }) => row.original.hasDeal ? (
        <div className="flex justify-end">
          <Button variant="link" size="sm" className="gap-1 text-success-text"><Check />Deal created</Button>
        </div>
      ) : null },
  ], [onOpenListing])
  return (
    <DataTable
      data={{
        columns, rows, getRowId: s => s.id, pageSize: 25, pageSizeOptions: [25, 50],
        emptyMessage: type === "email" ? "No matching shares" : "No shares found", features: TABLE_FEATURES,
      }}
    />
  )
}

// ── Leaderboards ──────────────────────────────────────────────────────────────

function RankCell({ rank }: { rank: number }) {
  return <span className={cn("tabular-nums", rank === 1 ? "font-semibold text-success-text" : "text-muted-foreground")}>{rank}</span>
}

function BarCell({ value, top, rank }: { value: number; top: number; rank: number }) {
  return (
    <div className="flex items-center gap-3">
      <Progress value={(value / top) * 100} className={cn("flex-1", rank === 1 && "**:data-[slot=progress-indicator]:bg-success")} aria-label={`${value}`} />
      <span className={cn("w-12 text-right tabular-nums", rank === 1 && "font-semibold text-success-text")}>{fmtNum(value)}</span>
    </div>
  )
}

function SendersCard() {
  const top = EMAIL_SENDERS[0]?.count ?? 1
  const columns = React.useMemo<ColumnDef<EmailSenderRow>[]>(() => [
    { id: "rank", header: "#", enableSorting: false, size: 56, cell: ({ row }) => <RankCell rank={row.original.rank} /> },
    { id: "email", header: "Sender (leasing team member)", enableSorting: false, size: 260, cell: ({ row }) => row.original.email },
    { id: "count", header: "Emails sent", enableSorting: false, size: 200, cell: ({ row }) => <BarCell value={row.original.count} top={top} rank={row.original.rank} /> },
    { id: "recipients", header: numHeader("Recipients"), enableSorting: false, size: 110,
      cell: ({ row }) => <NumCell>{row.original.recipients ? fmtNum(row.original.recipients) : <Dash />}</NumCell> },
  ], [top])
  return (
    <section className={cn(cardBase, "min-w-0 space-y-4")}>
      <CardTitle title="Email shares by user" suffix={LAST_90}
        tip="Leasing team members with the most emails in the last 90 days, and the total count of unique recipients. Recipient count excludes the sender. Limited to emails from VTS with on-market listings only." />
      <DataTable data={{ columns, rows: EMAIL_SENDERS, getRowId: r => r.email, pageSize: 10, pageSizeOptions: [10, 25], emptyMessage: "No data to show", features: TABLE_FEATURES }} />
    </section>
  )
}

function ViewsGeneratedCard() {
  const top = VIEWS_GENERATED[0]?.views ?? 1
  const columns = React.useMemo<ColumnDef<ViewsGeneratedRow>[]>(() => [
    { id: "rank", header: "#", enableSorting: false, size: 56, cell: ({ row }) => <RankCell rank={row.original.rank} /> },
    { id: "email", header: "Sender (leasing team member)", enableSorting: false, size: 260, cell: ({ row }) => row.original.email },
    { id: "views", header: "Listing views generated", enableSorting: false, size: 260, cell: ({ row }) => <BarCell value={row.original.views} top={top} rank={row.original.rank} /> },
  ], [top])
  return (
    <section className={cn(cardBase, "min-w-0 space-y-4")}>
      <CardTitle title="Listing views generated" suffix={LAST_90}
        tip="Leasing team members whose emails have generated the most listing views. Limited to emails sent from VTS in the last 90 days." />
      <DataTable data={{ columns, rows: VIEWS_GENERATED, getRowId: r => r.email, pageSize: 10, pageSizeOptions: [10, 25], emptyMessage: "No data to show", features: TABLE_FEATURES }} />
    </section>
  )
}

// ── NYC engagement trends ─────────────────────────────────────────────────────

function Variance({ metric }: { metric: TrendMetric }) {
  if (!metric.before) {
    return (
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        n/a
        <InfoTip text="% change is not available because there were no views in the previous 6 months." label="About n/a" />
      </span>
    )
  }
  const pct = ((metric.views - metric.before) / metric.before) * 100
  const rounded = Math.abs(pct).toFixed(1)
  if (Number(rounded) === 0) return <span className="text-muted-foreground">0.0%</span>
  return (
    <span className={cn("inline-flex items-center gap-0.5", pct > 0 ? "text-success-text" : "text-destructive-text")}>
      {pct > 0 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
      {rounded}%
    </span>
  )
}

function MetricCell({ metric }: { metric: TrendMetric }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 tabular-nums">
      <span className="font-medium">{metric.views.toFixed(1)}</span>
      <Variance metric={metric} />
    </span>
  )
}

function scaleRow(row: TrendRow, factor: number): TrendRow {
  const scale = (m: TrendMetric): TrendMetric => ({ ...m, views: m.views * factor, before: m.before * factor, totalViews: Math.round(m.totalViews * factor) })
  return {
    ...row,
    nyc: scale(row.nyc), mine: scale(row.mine),
    nycSeries: row.nycSeries.map(v => Math.round(v * factor * 10) / 10),
    mineSeries: row.mineSeries.map(v => Math.round(v * factor * 10) / 10),
  }
}

function TrendLineChart({ lines, height }: {
  lines: { key: string; label: string; values: number[]; dashed?: boolean }[]; height: "h-56" | "h-44"
}) {
  const config: ChartConfig = Object.fromEntries(lines.map((l, i) => [l.key, { label: l.label, color: SERIES_COLORS[i % 3] }]))
  const data = TREND_MONTHS.map((month, m) => ({ month, ...Object.fromEntries(lines.map(l => [l.key, l.values[m]])) }))
  return (
    <ChartContainer config={config} className={cn("aspect-auto w-full", height)}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={6} />
        <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={v => Number(v).toFixed(1)} domain={[0, "auto"]}
          label={height === "h-56" ? { value: "Avg. views per listing", angle: -90, position: "insideLeft", fill: "var(--color-muted-foreground)" } : undefined} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent formatter={(v, name) => `${config[String(name)]?.label ?? name}: ${Number(v).toFixed(1)}`} />} />
        {lines.map(l => (
          <Line key={l.key} dataKey={l.key} type="monotone" stroke={`var(--color-${l.key})`} strokeWidth={2}
            strokeDasharray={l.dashed ? "6 4" : undefined} dot={false} />
        ))}
      </LineChart>
    </ChartContainer>
  )
}

function TrendHeaderCells({ first }: { first: string }) {
  return (
    <>
      <TableRow>
        <TableHead rowSpan={2}>{first}</TableHead>
        <TableHead colSpan={2}>
          <span className="inline-flex items-center gap-1">
            Average monthly views per listing
            <InfoTip text="Monthly average views per on-market listing and % change from previous 6 months." label="About average monthly views" />
          </span>
        </TableHead>
        <TableHead colSpan={2}>
          <span className="inline-flex items-center gap-1">
            Number of listings
            <InfoTip text="The average number of listings on market." label="About number of listings" />
          </span>
        </TableHead>
      </TableRow>
      <TableRow>
        <TableHead>NYC listings</TableHead>
        <TableHead>My listings</TableHead>
        <TableHead>NYC listings</TableHead>
        <TableHead>My listings</TableHead>
      </TableRow>
    </>
  )
}

function OverallTrendCard({ row }: { row: TrendRow }) {
  return (
    <section className={cn(cardBase, "min-w-0 space-y-4")}>
      <CardTitle title="New York City overall trends" />
      <h3 className="text-sm font-semibold text-foreground">Views per listing by month</h3>
      <TrendLineChart height="h-56" lines={[
        { key: "nyc", label: "All NYC listings", values: row.nycSeries },
        { key: "mine", label: "My listings", values: row.mineSeries, dashed: true },
      ]} />
      <div className="flex items-center gap-4 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-chart-1" />All NYC listings</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed border-chart-2" />My listings</span>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold text-foreground">Totals</h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead colSpan={2}>
                <span className="inline-flex items-center gap-1">
                  Average monthly views per listing
                  <InfoTip text="Monthly average views per on-market listing and % change from previous 6 months." label="About average monthly views" />
                </span>
              </TableHead>
              <TableHead colSpan={2}>
                <span className="inline-flex items-center gap-1">
                  Number of listings
                  <InfoTip text="The average number of listings on market." label="About number of listings" />
                </span>
              </TableHead>
              <TableHead colSpan={2}>Total views</TableHead>
            </TableRow>
            <TableRow>
              <TableHead>NYC</TableHead><TableHead>My listings</TableHead>
              <TableHead>NYC</TableHead><TableHead>My listings</TableHead>
              <TableHead>NYC</TableHead><TableHead>My listings</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell><MetricCell metric={row.nyc} /></TableCell>
              <TableCell><MetricCell metric={row.mine} /></TableCell>
              <TableCell className="tabular-nums">{fmtNum(row.nyc.listings)}</TableCell>
              <TableCell className="tabular-nums">{fmtNum(row.mine.listings)}</TableCell>
              <TableCell className="tabular-nums">{fmtNum(row.nyc.totalViews)}</TableCell>
              <TableCell className="tabular-nums">{fmtNum(row.mine.totalViews)}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </section>
  )
}

function TrendCard({ heading, title, labelHeader, rows }: { heading: string; title: string; labelHeader: string; rows: TrendRow[] }) {
  const [series, setSeries] = React.useState<"nyc" | "mine">("mine")
  const lines = rows.map(r => ({ key: `r${rows.indexOf(r)}`, label: r.label, values: series === "nyc" ? r.nycSeries : r.mineSeries }))
  return (
    <section className={cn(cardBase, "min-w-0 space-y-4")}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 eyebrow text-xs text-muted-foreground">Monthly views per listing by</p>
          <h2 className="text-xl font-semibold text-foreground">{title}</h2>
        </div>
        <ToggleGroup type="single" value={series}
          onValueChange={v => { if (v === "nyc" || v === "mine") setSeries(v) }}
          className={FILTER_TAB_GROUP_CLS} aria-label="Series">
          <ToggleGroupItem value="nyc" size="sm" className={FILTER_TAB_ITEM_CLS}>NYC</ToggleGroupItem>
          <ToggleGroupItem value="mine" size="sm" className={FILTER_TAB_ITEM_CLS}>My listings</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <h3 className="text-sm font-semibold text-foreground">{heading}</h3>
      {rows.length ? <TrendLineChart height="h-44" lines={lines} /> : null}
      <Table>
        <TableHeader><TrendHeaderCells first={labelHeader} /></TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={r.id}>
              <TableCell>
                <span className="inline-flex items-center gap-2">
                  <span className={cn("size-2.5 rounded-sm", SWATCH_CLS[i % 3])} />
                  <span className="font-medium">{r.label}</span>
                  {r.detail && <InfoTip text={r.detail} label={`About ${r.label}`} />}
                </span>
              </TableCell>
              <TableCell><MetricCell metric={r.nyc} /></TableCell>
              <TableCell><MetricCell metric={r.mine} /></TableCell>
              <TableCell className="tabular-nums">{fmtNum(r.nyc.listings)}</TableCell>
              <TableCell className="tabular-nums">{fmtNum(r.mine.listings)}</TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow><TableCell colSpan={5} className="text-muted-foreground">No data to show</TableCell></TableRow>
          )}
        </TableBody>
      </Table>
    </section>
  )
}

function FilterSelect({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <Select items={options.map(o => ({ value: o, label: o }))} value={value} onValueChange={x => x && onChange(x as string)}>
      <SelectTrigger className="w-48" aria-label={label}>
        <span className="text-muted-foreground">{label}:</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>{options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
    </Select>
  )
}

function TrendsPage() {
  const [submarket, setSubmarket] = React.useState("All")
  const [condition, setCondition] = React.useState("All")
  const [size, setSize] = React.useState("All")
  const active = [submarket, condition, size].filter(v => v !== "All").length
  const overall = scaleRow(TREND_OVERALL, 0.9 ** active)
  const pick = (rows: TrendRow[], v: string) => (v === "All" ? rows : rows.filter(r => r.id === v))
  const sub = pick(SUBMARKET_TRENDS, submarket).map(r => scaleRow(r, 0.95 ** (active - (submarket !== "All" ? 1 : 0))))
  const cond = pick(CONDITION_TRENDS, condition).map(r => scaleRow(r, 0.95 ** (active - (condition !== "All" ? 1 : 0))))
  const sz = pick(SIZE_TRENDS, size).map(r => scaleRow(r, 0.95 ** (active - (size !== "All" ? 1 : 0))))
  return (
    <div className="space-y-4">
      <div className={cn(cardBase, "min-w-0 space-y-3")}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-xl font-semibold text-foreground">New York City listing engagement trends</h2>
          <p className="text-sm text-muted-foreground">Last 6 months</p>
          <p className="text-sm text-muted-foreground">Last updated {TRENDS_UPDATED}</p>
          <InfoTip text="This page updates monthly. The current month's data will be available at the beginning of next month." label="About this page" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Filter by:</span>
          <FilterSelect label="Submarket" options={SUBMARKET_OPTIONS} value={submarket} onChange={setSubmarket} />
          <FilterSelect label="Space condition" options={CONDITION_OPTIONS} value={condition} onChange={setCondition} />
          <FilterSelect label="Size" options={SIZE_OPTIONS} value={size} onChange={setSize} />
        </div>
      </div>
      <OverallTrendCard row={overall} />
      <TrendCard heading="Views per listing over time by submarket" title="Submarket" labelHeader="Submarket" rows={sub} />
      <TrendCard heading="Views per listing over time by space condition" title="Space condition" labelHeader="Space condition" rows={cond} />
      <TrendCard heading="Views per listing over time by size" title="Size" labelHeader="Size" rows={sz} />
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function MarketAnalyticsPage({ onOpenListing }: { onOpenListing: (id: string) => void }) {
  const [tab, setTab] = React.useState("listing-engagement")
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">Updated 1 hour ago</p>

      <Tabs value={tab} onValueChange={v => setTab(String(v))} className="w-full">
        <TabsList variant="line" className="max-w-full justify-start overflow-x-auto">
          <TabsTrigger value="listing-engagement">Listing engagement</TabsTrigger>
          <TabsTrigger value="email-shares">Email shares</TabsTrigger>
          <TabsTrigger value="personal-link-shares">Personal link shares</TabsTrigger>
          <TabsTrigger value="nyc-trends">
            NYC engagement trends
            <Badge variant="info">Beta</Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="listing-engagement" className="space-y-4">
          <CompaniesCard onOpenListing={onOpenListing} />
          <ListingEngagementCard onOpenListing={onOpenListing} />
        </TabsContent>

        <TabsContent value="email-shares" className="space-y-4">
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <SendersCard />
            <ViewsGeneratedCard />
          </div>
          <section className={cn(cardBase, "min-w-0 space-y-4")}>
            <CardTitle title="All email shares" suffix={LAST_90}
              tip="Listing emails sent in the last 90 days along with the number of listing views and video plays generated. Limited to emails sent from VTS." />
            <ShareLogTable type="email" onOpenListing={onOpenListing} />
          </section>
        </TabsContent>

        <TabsContent value="personal-link-shares" className="space-y-4">
          <section className={cn(cardBase, "min-w-0 space-y-4")}>
            <CardTitle title="Personal link shares" suffix={LAST_90} />
            <ShareLogTable type="personal_link" onOpenListing={onOpenListing} />
          </section>
        </TabsContent>

        <TabsContent value="nyc-trends">
          <TrendsPage />
        </TabsContent>
      </Tabs>
    </div>
  )
}
