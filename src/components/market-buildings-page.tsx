import * as React from "react"
import { toast } from "sonner"
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid,
} from "recharts"
import {
  Building2, BookOpen, Check, Copy, Download, Globe, LayoutTemplate, Link2, MoreHorizontal, Pencil, Store, X,
} from "lucide-react"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarGroup } from "@/components/ui/avatar"
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { FilterMenu, type FilterMenuData, type FilterMenuValue } from "@/components/blocks/filter-menu"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import type { Table as TanTable } from "@tanstack/react-table"
import { ASSET_DETAILS } from "@/App"
import {
  MARKET_BUILDINGS, getContact, type MarketBuilding, type MarketBuildingStatus, type MarketChannel, type MarketChannelStatus,
} from "@/lib/market-data"
import {
  BUILDING_SUBMARKET, BUILDING_DETAILS, TIME_RANGE_OPTIONS, buildingContent, channelSeries, engagementSeries,
  type ChannelPoint, type EngagementPoint, type TimeRange,
} from "@/lib/market-buildings-data"

// ── Rows ──────────────────────────────────────────────────────────────────────

interface BuildingRow extends MarketBuilding {
  submarket: string
  image?: string
  floors: number
  yearBuilt: number | null
  yearRenovated: number | null
  description: string
}

interface BuildingEdit {
  name: string
  address: string
  floors: number
  yearBuilt: number | null
  yearRenovated: number | null
  description: string
}

function Dash() {
  return <span className="text-muted-foreground/40">—</span>
}

function NumCell({ children }: { children: React.ReactNode }) {
  return <span className="block text-right tabular-nums">{children}</span>
}

function textHeader(title: string): ColumnDef<BuildingRow>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}

function numHeader(title: string): ColumnDef<BuildingRow>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className="justify-end" />
}

const fmtSf = (n: number) => `${n.toLocaleString()} SF`
const placeLine = (b: BuildingRow) => (b.submarket ? `${b.market} | ${b.submarket}` : b.market)

function Thumb({ b, className }: { b: BuildingRow; className?: string }) {
  return b.image
    ? <img src={b.image} alt={b.name} className={cn("size-10 shrink-0 rounded-md object-cover", className)} />
    : (
      <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground", className)}>
        <Building2 className="size-4" />
      </div>
    )
}

const initials = (name: string) => name.split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase()

// ── Channel icons ─────────────────────────────────────────────────────────────

const CHANNEL_ICONS: { key: MarketChannel; label: string; icon: typeof Store }[] = [
  { key: "marketplace", label: "VTS Marketplace", icon: Store },
  { key: "microsite", label: "Microsite", icon: LayoutTemplate },
  { key: "website", label: "Portfolio website", icon: Globe },
  { key: "brochure", label: "Brochure", icon: BookOpen },
]

const channelShown = (s: MarketChannelStatus) => s === "live" || s === "onboarding" || s === "ready_for_approval"

function ChannelIcons({ b }: { b: BuildingRow }) {
  return (
    <div className="flex items-center gap-2">
      {CHANNEL_ICONS.filter(c => channelShown(b.channels[c.key])).map(({ key, label, icon: Icon }) => {
        const live = b.channels[key] === "live"
        return (
          <Tooltip key={key}>
            <TooltipTrigger render={<span tabIndex={0} aria-label={`${label}, ${live ? "live" : "in progress"}`} />}>
              <Icon className={cn("size-4", live ? "text-foreground" : "text-muted-foreground/50")} />
            </TooltipTrigger>
            <TooltipContent>{live ? label : `${label} (in progress)`}</TooltipContent>
          </Tooltip>
        )
      })}
    </div>
  )
}

// ── Dialogs ───────────────────────────────────────────────────────────────────

function EditBuildingDialog({ building, open, onOpenChange, onSave }: {
  building: BuildingRow; open: boolean; onOpenChange: (open: boolean) => void; onSave: (id: string, edit: BuildingEdit) => void
}) {
  const [draft, setDraft] = React.useState<BuildingEdit>(() => toEdit(building))
  React.useEffect(() => { if (open) setDraft(toEdit(building)) }, [open, building])
  const num = (v: string) => (v === "" ? null : Number(v))
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" onClick={e => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Edit building</DialogTitle>
          <DialogDescription>Update how this building appears on VTS Marketplace and your marketing channels.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={`edit-name-${building.id}`}>Building name</FieldLabel>
            <Input id={`edit-name-${building.id}`} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`edit-address-${building.id}`}>Display address</FieldLabel>
            <Input id={`edit-address-${building.id}`} value={draft.address} onChange={e => setDraft({ ...draft, address: e.target.value })} />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field>
              <FieldLabel htmlFor={`edit-floors-${building.id}`}>Number of floors</FieldLabel>
              <Input id={`edit-floors-${building.id}`} type="number" value={draft.floors} onChange={e => setDraft({ ...draft, floors: Number(e.target.value) })} />
            </Field>
            <Field>
              <FieldLabel htmlFor={`edit-built-${building.id}`}>Year built</FieldLabel>
              <Input id={`edit-built-${building.id}`} type="number" value={draft.yearBuilt ?? ""} onChange={e => setDraft({ ...draft, yearBuilt: num(e.target.value) })} />
            </Field>
            <Field>
              <FieldLabel htmlFor={`edit-renovated-${building.id}`}>Year renovated</FieldLabel>
              <Input id={`edit-renovated-${building.id}`} type="number" value={draft.yearRenovated ?? ""} onChange={e => setDraft({ ...draft, yearRenovated: num(e.target.value) })} />
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor={`edit-description-${building.id}`}>Description</FieldLabel>
            <Textarea id={`edit-description-${building.id}`} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} />
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { onSave(building.id, draft); onOpenChange(false) }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function toEdit(b: BuildingRow): BuildingEdit {
  return { name: b.name, address: b.address, floors: b.floors, yearBuilt: b.yearBuilt, yearRenovated: b.yearRenovated, description: b.description }
}

function PublishDialog({ building, open, onOpenChange, onPublish }: {
  building: BuildingRow; open: boolean; onOpenChange: (open: boolean) => void; onPublish: (id: string) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onClick={e => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Publish building to Marketplace</DialogTitle>
          <DialogDescription>Are you sure you want to publish {building.name} to VTS Marketplace?</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { onPublish(building.id); onOpenChange(false) }}>Publish</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const CHANNEL_TYPES = ["Website", "Email", "Floor plan", "Social", "Brochure", "LOI", "RFP", "Agents society", "Ad", "Other"]
const CHANNEL_TYPE_ITEMS = CHANNEL_TYPES.map(c => ({ value: c, label: c }))
type LinkContent = "building" | "video" | "tour"
const COPY_LABEL: Record<LinkContent, string> = { building: "Copy building link", video: "Copy video link", tour: "Copy 3D tour link" }

function linkFor(b: BuildingRow, channel: string, content: LinkContent) {
  const path = content === "video" ? "/video" : content === "tour" ? "/tour" : ""
  return `https://market.example.com/buildings/${b.id}${path}?source=${channel.toLowerCase().replace(/\s+/g, "-")}`
}

function TrackingLinksDialog({ rows, open, onOpenChange }: { rows: BuildingRow[]; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [channel, setChannel] = React.useState("Website")
  const [content, setContent] = React.useState<LinkContent>("building")
  const [copied, setCopied] = React.useState<string | null>(null)
  const info = React.useMemo(() => new Map(rows.map(r => [r.id, buildingContent(r.id)])), [rows])
  const anyVideo = rows.some(r => info.get(r.id)?.hasVideo)
  const anyTour = rows.some(r => info.get(r.id)?.has3dTour)
  const available = (r: BuildingRow) => content === "building" || (content === "video" ? info.get(r.id)?.hasVideo : info.get(r.id)?.has3dTour)

  const copy = (r: BuildingRow) => {
    void navigator.clipboard?.writeText(linkFor(r, channel, content)).catch(() => undefined)
    setCopied(r.id)
  }
  const downloadCsv = () => {
    const lines = [["Building:", "Link type:", "Source:", "Link:"], ...rows.map(r => [r.name, content, channel, linkFor(r, channel, content)])]
    const blob = new Blob([lines.map(l => l.map(c => `"${c}"`).join(",")).join("\n")], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "channel-tracking-links.csv"
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl" onClick={e => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Channel-tracking links</DialogTitle>
          <DialogDescription>
            Channel-tracking links allow you to track building activity back to a specific referring medium, like a brochure or a marketing email.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Link settings</h3>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="tracking-channel">Channel type</FieldLabel>
                <Select items={CHANNEL_TYPE_ITEMS} value={channel} onValueChange={v => { if (v) { setChannel(v as string); setCopied(null) } }}>
                  <SelectTrigger id="tracking-channel" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{CHANNEL_TYPE_ITEMS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>Content</FieldLabel>
                <ToggleGroup type="single" variant="outline" value={content} onValueChange={v => { if (v) { setContent(v as LinkContent); setCopied(null) } }}>
                  <ToggleGroupItem value="building">Building</ToggleGroupItem>
                  {anyVideo && <ToggleGroupItem value="video">Video</ToggleGroupItem>}
                  {anyTour && <ToggleGroupItem value="tour">3D tour</ToggleGroupItem>}
                </ToggleGroup>
              </Field>
            </FieldGroup>
            <p className="text-xs text-muted-foreground">Note: These links are not personal, and can be used by anyone on your team.</p>
          </div>
          <div className="min-w-0 space-y-3 md:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">Copy links below to share.</p>
              <Tooltip>
                <TooltipTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Download .CSV" onClick={downloadCsv} />}>
                  <Download />
                </TooltipTrigger>
                <TooltipContent>Download .CSV</TooltipContent>
              </Tooltip>
            </div>
            <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border">
              {rows.map(r => {
                const ok = !!available(r)
                return (
                  <li key={r.id} className="flex items-center gap-3 p-3">
                    <Thumb b={r} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{r.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{placeLine(r)}</p>
                    </div>
                    <Tooltip>
                      <TooltipTrigger render={<span tabIndex={ok ? undefined : 0} />}>
                        <Button variant="outline" size="sm" disabled={!ok} onClick={() => copy(r)}>
                          {copied === r.id ? <Check /> : <Copy />}
                          {copied === r.id ? "Copied!" : COPY_LABEL[content]}
                        </Button>
                      </TooltipTrigger>
                      {!ok && <TooltipContent>{content === "video" ? "Video is not available for this building." : "3D tour is not available for this building."}</TooltipContent>}
                    </Tooltip>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Row actions and bulk bar ──────────────────────────────────────────────────

function RowActions({ b, onSave, onPublish }: { b: BuildingRow; onSave: (id: string, edit: BuildingEdit) => void; onPublish: (id: string) => void }) {
  const [editOpen, setEditOpen] = React.useState(false)
  const [publishOpen, setPublishOpen] = React.useState(false)
  return (
    <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
      <Tooltip>
        <TooltipTrigger render={<Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-foreground" aria-label={`Edit ${b.name}`} onClick={() => setEditOpen(true)} />}>
          <Pencil />
        </TooltipTrigger>
        <TooltipContent>Edit building</TooltipContent>
      </Tooltip>
      {b.status === "ready_for_approval" && (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-foreground" aria-label={`Actions for ${b.name}`} />}>
            <MoreHorizontal />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem className="gap-2" onClick={() => setPublishOpen(true)}><Store className="h-3.5 w-3.5" />Publish building</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <EditBuildingDialog building={b} open={editOpen} onOpenChange={setEditOpen} onSave={onSave} />
      <PublishDialog building={b} open={publishOpen} onOpenChange={setPublishOpen} onPublish={onPublish} />
    </div>
  )
}

function BuildingsBulkBar({ table }: { table: TanTable<BuildingRow> }) {
  const [open, setOpen] = React.useState(false)
  const rows = table.getSelectedRowModel().rows.map(r => r.original)
  const none = rows.length === 0
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!none && (
        <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => table.resetRowSelection()}>
          {rows.length} selected<X className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>
      )}
      <Tooltip>
        <TooltipTrigger render={<span tabIndex={none ? 0 : undefined} />}>
          <Button variant="outline" size="sm" disabled={none} onClick={() => setOpen(true)}>
            <Link2 className="h-3.5 w-3.5" />Get channel-tracking links
          </Button>
        </TooltipTrigger>
        {none && <TooltipContent>Select buildings to share.</TooltipContent>}
      </Tooltip>
      <TrackingLinksDialog
        rows={rows}
        open={open}
        onOpenChange={o => { setOpen(o); if (!o) table.resetRowSelection() }}
      />
    </div>
  )
}

// ── Analytics chart ───────────────────────────────────────────────────────────

type ChartView = "engagement" | "channels"
type Level = 1 | 2 | 3

interface SeriesDef {
  key: string
  label: string
  tone: 1 | 2 | 3 | 4 | 5
  level: Level
  line?: boolean
  subs?: { key: string; label: string }[]
}

const OPACITY: Record<Level, number> = { 1: 1, 2: 0.6, 3: 0.35 }

const DOT: Record<string, string> = {
  "1-1": "bg-chart-1", "1-2": "bg-chart-1/60", "1-3": "bg-chart-1/35",
  "2-1": "bg-chart-2", "2-2": "bg-chart-2/60", "2-3": "bg-chart-2/35",
  "3-1": "bg-chart-3", "3-2": "bg-chart-3/60", "3-3": "bg-chart-3/35",
  "4-1": "bg-chart-4", "4-2": "bg-chart-4/60", "4-3": "bg-chart-4/35",
  "5-1": "bg-chart-5", "5-2": "bg-chart-5/60", "5-3": "bg-chart-5/35",
}

const ENGAGEMENT_SERIES: SeriesDef[] = [
  { key: "teamShares", label: "Leasing team shares", tone: 1, level: 1, line: true, subs: [{ key: "personalLinks", label: "Personal links" }] },
  { key: "pageViews", label: "Building page views", tone: 2, level: 1 },
  { key: "tourViews", label: "Virtual tour views", tone: 3, level: 1 },
  { key: "saves", label: "Saves", tone: 4, level: 1 },
]

const CHANNEL_KEYS: Omit<SeriesDef, "tone" | "level">[] = [
  { key: "organic", label: "Organic", subs: [{ key: "marketplace", label: "Marketplace" }, { key: "seo", label: "SEO" }] },
  { key: "teamShares", label: "Leasing team shares", subs: [{ key: "personalLinks", label: "Personal links" }] },
  { key: "web", label: "Web" },
  { key: "microsite", label: "Microsite" },
  { key: "brochure", label: "Brochure" },
  { key: "email", label: "Email" },
  { key: "floorPlan", label: "Floor plan" },
  { key: "social", label: "Social" },
  { key: "agentsSociety", label: "Agents society" },
  { key: "ad", label: "Ad" },
  { key: "other", label: "Other", subs: [{ key: "loi", label: "LOI" }, { key: "rfp", label: "RFP" }, { key: "otherSource", label: "Other" }] },
]

const CHANNEL_SERIES: SeriesDef[] = CHANNEL_KEYS.map((s, i) => ({
  ...s,
  tone: ((i % 5) + 1) as SeriesDef["tone"],
  level: (Math.floor(i / 5) + 1) as Level,
}))

type ChartPoint = EngagementPoint | ChannelPoint

function ChartTip({ active, point, series }: { active?: boolean; point?: ChartPoint; series: SeriesDef[] }) {
  if (!active || !point) return null
  const values = point as unknown as Record<string, number>
  const rows = series.filter(s => values[s.key] > 0).sort((a, b) => values[b.key] - values[a.key])
  const total = rows.reduce((sum, s) => sum + values[s.key], 0)
  return (
    <div className="min-w-48 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <p className="mb-1.5 font-semibold">Week of {point.week}</p>
      {rows.map(s => (
        <div key={s.key} className="my-1">
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5">
              <span className={cn("size-2 rounded-full", DOT[`${s.tone}-${s.level}`])} />{s.label}
            </span>
            <span className="tabular-nums">{values[s.key]} ({Math.round((values[s.key] / total) * 100)}%)</span>
          </div>
          {s.subs?.filter(sub => values[sub.key] > 0).map(sub => (
            <div key={sub.key} className="flex items-center justify-between gap-4 pl-3.5 text-muted-foreground">
              <span>{sub.label}</span><span className="tabular-nums">{values[sub.key]}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

const RANGE_KEY = "marketBuildingsTimeRange"
const VIEW_KEY = "marketBuildingsChartView"

function readPref<T extends string>(key: string, valid: readonly T[], fallback: T): T {
  try {
    const v = window.localStorage.getItem(key) as T | null
    return v && valid.includes(v) ? v : fallback
  } catch { return fallback }
}

function writePref(key: string, value: string) {
  try { window.localStorage.setItem(key, value) } catch { /* storage unavailable */ }
}

function EngagementCard({ buildingIds }: { buildingIds: string[] }) {
  const [range, setRange] = React.useState<TimeRange>(() => readPref(RANGE_KEY, TIME_RANGE_OPTIONS.map(o => o.value), "weeks13"))
  const [view, setView] = React.useState<ChartView>(() => readPref(VIEW_KEY, ["engagement", "channels"] as const, "engagement"))
  const [hidden, setHidden] = React.useState<string[]>([])
  const weeks = TIME_RANGE_OPTIONS.find(o => o.value === range)?.weeks ?? 13
  const series = view === "engagement" ? ENGAGEMENT_SERIES : CHANNEL_SERIES
  const visible = series.filter(s => !hidden.includes(s.key))
  const data = React.useMemo<ChartPoint[]>(
    () => (view === "engagement" ? engagementSeries(buildingIds, weeks) : channelSeries(buildingIds, weeks)),
    [view, buildingIds, weeks],
  )
  const config = React.useMemo<ChartConfig>(
    () => Object.fromEntries(series.map(s => [s.key, { label: s.label, color: `var(--chart-${s.tone})` }])),
    [series],
  )
  const empty = buildingIds.length === 0
  const toggleSeries = (key: string) => setHidden(h => (h.includes(key) ? h.filter(k => k !== key) : [...h, key]))

  return (
    <div className={cn(cardBase, "min-w-0 space-y-4")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-foreground">Building page engagement over time</h3>
        <Select
          items={TIME_RANGE_OPTIONS}
          value={range}
          onValueChange={v => { if (v) { setRange(v as TimeRange); writePref(RANGE_KEY, v as string) } }}
        >
          <SelectTrigger size="sm" className="w-40" aria-label="Time range"><SelectValue /></SelectTrigger>
          <SelectContent>{TIME_RANGE_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <ToggleGroup
        type="single"
        value={view}
        onValueChange={v => { if (v) { setView(v as ChartView); setHidden([]); writePref(VIEW_KEY, v as string) } }}
        className={FILTER_TAB_GROUP_CLS}
      >
        <ToggleGroupItem value="engagement" size="sm" className={FILTER_TAB_ITEM_CLS}>Engagement types</ToggleGroupItem>
        <ToggleGroupItem value="channels" size="sm" className={FILTER_TAB_ITEM_CLS}>Channels</ToggleGroupItem>
      </ToggleGroup>

      {empty ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{view === "engagement" ? "No building page engagements for this time range." : "No building page views for this time range."}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">{view === "engagement" ? "Engagements" : "Page views"}</p>
          <ChartContainer config={config} className="aspect-auto h-80 w-full">
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
              <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
              <ChartTooltip
                cursor={false}
                content={({ active, payload }) => (
                  <ChartTip active={active} point={payload?.[0]?.payload as ChartPoint | undefined} series={visible} />
                )}
              />
              {visible.filter(s => !s.line).map(s => (
                <Bar key={s.key} dataKey={s.key} stackId="a" fill={`var(--color-chart-${s.tone})`} fillOpacity={OPACITY[s.level]} maxBarSize={36} />
              ))}
              {visible.filter(s => s.line).map(s => (
                <Line key={s.key} dataKey={s.key} type="monotone" stroke={`var(--color-chart-${s.tone})`} strokeWidth={2} dot={false} />
              ))}
            </ComposedChart>
          </ChartContainer>
          <p className="text-center text-xs text-muted-foreground">Week beginning</p>
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            {series.map(s => (
              <Button
                key={s.key}
                variant="ghost"
                size="xs"
                aria-pressed={!hidden.includes(s.key)}
                className={cn("gap-1.5", hidden.includes(s.key) && "text-muted-foreground line-through")}
                onClick={() => toggleSeries(s.key)}
              >
                <span className={cn("size-2 rounded-full", DOT[`${s.tone}-${s.level}`])} />{s.label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Filters ───────────────────────────────────────────────────────────────────

const SEARCH_ID = "_search"

function filterData(pendingReview: number): FilterMenuData {
  return {
    savedViews: [],
    groups: [
      {
        label: "Buildings",
        fields: [
          { type: "keyword" as const, id: SEARCH_ID, label: "Keyword", placeholder: "Keyword filter" },
          {
            type: "options" as const, id: "status", label: "Status", pinned: true,
            options: [
              { id: "live", label: "Live" },
              { id: "pending", label: pendingReview > 0 ? `Pending (${pendingReview})` : "Pending" },
            ],
          },
        ],
      },
    ],
  }
}

const matchesStatus = (status: MarketBuildingStatus, picked: string[]) => {
  if (picked.length !== 1) return true
  return picked[0] === "live" ? status === "live" : status !== "live"
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function MarketBuildingsPage({ onOpenBuilding }: { onOpenBuilding: (id: string) => void }) {
  const [published, setPublished] = React.useState<string[]>([])
  const [edits, setEdits] = React.useState<Record<string, BuildingEdit>>({})
  const [filterValue, setFilterValue] = React.useState<FilterMenuValue>({ status: ["live"] })

  const rows = React.useMemo<BuildingRow[]>(() => MARKET_BUILDINGS.map(b => {
    const d = BUILDING_DETAILS[b.id]
    const base: BuildingRow = {
      ...b,
      status: published.includes(b.id) ? "live" : b.status,
      channels: published.includes(b.id) ? { ...b.channels, marketplace: "live" } : b.channels,
      submarket: BUILDING_SUBMARKET[b.id] ?? "",
      image: ASSET_DETAILS[b.id]?.image,
      floors: d?.floors ?? 0,
      yearBuilt: d?.yearBuilt ?? null,
      yearRenovated: d?.yearRenovated ?? null,
      description: d?.description ?? "",
    }
    return edits[b.id] ? { ...base, ...edits[b.id] } : base
  }), [published, edits])

  const pendingReview = rows.filter(r => r.status === "ready_for_approval").length
  const data = React.useMemo(() => filterData(pendingReview), [pendingReview])
  const pinnedFields = React.useMemo(
    () => data.groups.flatMap(g => g.fields).filter(f => f.type === "keyword" || ("pinned" in f && f.pinned)).map(f => f.id),
    [data],
  )

  const picked = Array.isArray(filterValue.status) ? (filterValue.status as string[]) : []
  const search = typeof filterValue[SEARCH_ID] === "string" ? (filterValue[SEARCH_ID] as string) : ""
  const view = picked.length === 1 ? picked[0] : "all"

  // The keyword applies to the chart as well as the table, as in VTS.
  const keywordRows = React.useMemo(
    () => rows.filter(r => !search.trim() || matchesSearch({ name: r.name, market: r.market, submarket: r.submarket, address: r.address }, search)),
    [rows, search],
  )
  const tableRows = React.useMemo(() => keywordRows.filter(r => matchesStatus(r.status, picked)), [keywordRows, picked])
  const chartIds = React.useMemo(() => keywordRows.map(r => r.id), [keywordRows])

  const saveEdit = React.useCallback((id: string, edit: BuildingEdit) => {
    setEdits(prev => ({ ...prev, [id]: edit }))
    toast("Successfully updated building")
  }, [])
  const publish = React.useCallback((id: string) => {
    setPublished(prev => [...prev, id])
    toast("Building published to VTS Marketplace")
  }, [])

  const columns = React.useMemo<ColumnDef<BuildingRow>[]>(() => [
    {
      id: "building", header: textHeader("Building"), enableSorting: false, size: 340,
      cell: ({ row }) => {
        const b = row.original
        return (
          <div className="flex items-center gap-3">
            <Thumb b={b} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{b.name}</p>
              <p className="truncate text-xs text-muted-foreground">{placeLine(b)}</p>
            </div>
            {b.status === "live" && (
              <div onClick={e => e.stopPropagation()}>
                <Tooltip>
                  <TooltipTrigger render={<Button variant="ghost" size="icon-xs" className="text-muted-foreground hover:text-foreground" aria-label={`Create personal link for ${b.name}`} onClick={() => toast(`Personal link created for ${b.name}`)} />}>
                    <Link2 />
                  </TooltipTrigger>
                  <TooltipContent>Create personal link</TooltipContent>
                </Tooltip>
              </div>
            )}
          </div>
        )
      },
    },
    {
      id: "availableSize", accessorKey: "availableSizeSf", enableSorting: false, size: 152,
      header: ({ column, table }) => (
        <Tooltip>
          <TooltipTrigger render={<div />}>
            <DataTableColumnHeader column={column} table={table} title="Available size" className="justify-end" />
          </TooltipTrigger>
          <TooltipContent>The total size of all on-market and pending listings</TooltipContent>
        </Tooltip>
      ),
      cell: ({ row }) => <NumCell>{fmtSf(row.original.availableSizeSf)}</NumCell>,
    },
    {
      id: "listings", header: numHeader("Listings"), enableSorting: false, size: 152,
      cell: ({ row }) => {
        const b = row.original
        const review = b.needsReviewCount
        const reviewText = `${review} ${review === 1 ? "needs" : "need"} review`
        if (b.status === "live") {
          if (b.onMarketCount === 0 && review === 0) return <NumCell><Dash /></NumCell>
          return (
            <div className="flex flex-col items-end text-right">
              {b.onMarketCount > 0 && <span className="tabular-nums">{b.onMarketCount} on market</span>}
              {review > 0 && (
                <Button variant="link" size="xs" className="h-auto p-0" onClick={e => e.stopPropagation()}>{reviewText}</Button>
              )}
            </div>
          )
        }
        return review > 0
          ? <NumCell><span className="text-muted-foreground">{reviewText}</span></NumCell>
          : <NumCell><Dash /></NumCell>
      },
    },
    {
      id: "status", header: textHeader("Status"), enableSorting: false, size: 168,
      cell: ({ row }) => {
        const b = row.original
        if (b.status === "live") return <ChannelIcons b={b} />
        if (b.status === "ready_for_approval") {
          return (
            <div className="flex flex-col items-start gap-1">
              <Badge variant="warning">Needs review</Badge>
              <Button variant="link" size="xs" className="h-auto p-0" onClick={e => { e.stopPropagation(); onOpenBuilding(b.id) }}>
                Preview and publish
              </Button>
            </div>
          )
        }
        return <Badge variant="neutral">Onboarding</Badge>
      },
    },
    {
      id: "contacts", header: textHeader("Contacts"), enableSorting: false, size: 200,
      cell: ({ row }) => {
        const people = row.original.contactIds.map(getContact).filter((c): c is NonNullable<typeof c> => !!c)
        if (!people.length) return <Dash />
        return (
          <AvatarGroup>
            {people.map(c => (
              <Tooltip key={c.id}>
                <TooltipTrigger render={<Avatar size="sm" />}><AvatarFallback>{initials(c.name)}</AvatarFallback></TooltipTrigger>
                <TooltipContent>{c.name}</TooltipContent>
              </Tooltip>
            ))}
          </AvatarGroup>
        )
      },
    },
    {
      id: "actions", header: () => null, enableSorting: false, enableHiding: false, size: 96,
      cell: ({ row }) => <RowActions b={row.original} onSave={saveEdit} onPublish={publish} />,
    },
  ], [onOpenBuilding, saveEdit, publish])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="@container min-w-full flex-1 *:min-w-0 *:flex-1 md:min-w-0">
          <FilterMenu data={data} value={filterValue} onValueChange={setFilterValue} pinnedFields={pinnedFields} />
        </div>
      </div>

      <EngagementCard buildingIds={chartIds} />

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          key={view}
          data={{
            columns,
            rows: tableRows,
            getRowId: b => b.id,
            // As in VTS, only live buildings can be selected for channel-tracking links.
            canSelectRow: b => b.status === "live",
            selectDisabledReason: () => "Only live buildings can be selected",
            pageSize: 10,
            pageSizeOptions: [10, 25, 100],
            emptyMessage: "No matching buildings",
            features: { columnResizing: true, globalFilter: false, columnFilters: false, columnOrdering: true, rowSelection: view !== "pending" },
            initialState: { columnPinning: { left: ["building"], right: [] } },
          }}
          toolbar={view === "pending" ? undefined : table => <BuildingsBulkBar table={table} />}
          onRowClick={b => onOpenBuilding(b.id)}
          getRowLabel={b => `Open ${b.name}`}
        />
      </div>
    </div>
  )
}
