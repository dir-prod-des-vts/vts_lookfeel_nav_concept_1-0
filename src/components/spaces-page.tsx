import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { getSpaceEncumbranceCount } from "@/components/deal-profile"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FilterBar, toggleFilterValue, clearFilterKey } from "@/components/filter-chip"
import { FileText, Download, FileType2, FileSpreadsheet, ChevronDown } from "lucide-react"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { AgentBtn } from "@/components/agent-btn"
import { KpiBar } from "@/components/kpi-bar"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"

// ── Types ──────────────────────────────────────────────────────────────────────

type SpaceStatus   = "Available" | "Unavailable" | "Archived"
type ListingStatus = "Active" | "Inactive" | "Draft"
type Condition     = "As-Is" | "Pre-Built" | "Cold Dark Shell" | "Warm Shell"

export interface Space {
  id: string
  status: SpaceStatus
  floor: string
  floorNum: number
  space: string
  sf: number
  listingSf: number | null
  availability: string
  listingStatus: ListingStatus
  onMarketDate: string
  askingRent: number | null
  term: string
  condition: Condition
  days: number
  docs: number
  archivedDate: string | null
  asset: string
}


// ── Mock data ─────────────────────────────────────────────────────────────────

const SPACES: Space[] = [
  // VTS Tower Headquarters - all 19 spaces across 15 floors, matches stacking-plan.tsx
  { id:"s01", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 15",  floorNum:15, space:"Suite 1500",   sf:18000, listingSf:18000, availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2026-06-28", askingRent:62.00, term:"5–10 yr",  condition:"As-Is",            days:62,  docs:2, archivedDate:null },
  { id:"s21", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 14",  floorNum:14, space:"Suite 1400",   sf:10000, listingSf:null,  availability:"Jun 30, 2030",    listingStatus:"Inactive", onMarketDate:"2020-07-01", askingRent:null,  term:"TBD",      condition:"Pre-Built",        days:0,   docs:3, archivedDate:null },
  { id:"s02", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 14",  floorNum:14, space:"Suite 1410",   sf:8000,  listingSf:8000,  availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2026-04-06", askingRent:62.00, term:"3–5 yr",   condition:"Pre-Built",        days:145, docs:3, archivedDate:null },
  { id:"s22", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 13",  floorNum:13, space:"Suite 1300",   sf:18000, listingSf:null,  availability:"Jun 30, 2030",    listingStatus:"Inactive", onMarketDate:"2020-07-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:2, archivedDate:null },
  { id:"s23", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 12",  floorNum:12, space:"Suite 1200",   sf:18000, listingSf:null,  availability:"Dec 31, 2029",    listingStatus:"Inactive", onMarketDate:"2023-01-01", askingRent:null,  term:"TBD",      condition:"Pre-Built",        days:0,   docs:2, archivedDate:null },
  { id:"s24", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 11",  floorNum:11, space:"Suite 1100",   sf:18000, listingSf:null,  availability:"Sep 30, 2029",    listingStatus:"Inactive", onMarketDate:"2022-10-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:1, archivedDate:null },
  { id:"s25", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 10",  floorNum:10, space:"Suite 1000",   sf:18000, listingSf:null,  availability:"Sep 30, 2030",    listingStatus:"Inactive", onMarketDate:"2020-10-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:1, archivedDate:null },
  { id:"s03", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 9",   floorNum:9,  space:"Suite 0900",   sf:20000, listingSf:20000, availability:"Jan 1, 2027",     listingStatus:"Active",   onMarketDate:"2026-06-01", askingRent:65.00, term:"5–10 yr",  condition:"Cold Dark Shell",  days:90,  docs:4, archivedDate:null },
  { id:"s26", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 8",   floorNum:8,  space:"Suite 0800",   sf:20000, listingSf:null,  availability:"Apr 30, 2029",    listingStatus:"Inactive", onMarketDate:"2019-05-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:2, archivedDate:null },
  { id:"s27", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 7",   floorNum:7,  space:"Suite 0700",   sf:20000, listingSf:null,  availability:"Apr 30, 2029",    listingStatus:"Inactive", onMarketDate:"2019-05-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:3, archivedDate:null },
  { id:"s04", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 6",   floorNum:6,  space:"Suite 0600",   sf:6500,  listingSf:6500,  availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2026-02-01", askingRent:58.00, term:"3–5 yr",   condition:"As-Is",            days:210, docs:1, archivedDate:null },
  { id:"s05", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 6",   floorNum:6,  space:"Suite 0620",   sf:5500,  listingSf:5500,  availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2026-03-02", askingRent:56.00, term:"2–5 yr",   condition:"As-Is",            days:180, docs:2, archivedDate:null },
  { id:"s06", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 6",   floorNum:6,  space:"Suite 0640",   sf:8000,  listingSf:null,  availability:"Immediate",       listingStatus:"Draft",    onMarketDate:"2025-10-23", askingRent:null,  term:"TBD",      condition:"As-Is",            days:310, docs:0, archivedDate:null },
  { id:"s28", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 5",   floorNum:5,  space:"Suite 0500",   sf:20000, listingSf:null,  availability:"Nov 30, 2028",    listingStatus:"Inactive", onMarketDate:"2021-12-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:2, archivedDate:null },
  { id:"s29", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 4",   floorNum:4,  space:"Suite 0400",   sf:20000, listingSf:null,  availability:"Dec 31, 2029",    listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:2, archivedDate:null },
  { id:"s30", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 3",   floorNum:3,  space:"Suite 0300",   sf:12000, listingSf:null,  availability:"Mar 31, 2028",    listingStatus:"Inactive", onMarketDate:"2018-04-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:1, archivedDate:null },
  { id:"s07", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 3",   floorNum:3,  space:"Suite 0320",   sf:8000,  listingSf:8000,  availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2026-07-05", askingRent:55.00, term:"3–5 yr",   condition:"As-Is",            days:55,  docs:1, archivedDate:null },
  { id:"s31", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 2",   floorNum:2,  space:"Suite 0200",   sf:20000, listingSf:null,  availability:"Jun 30, 2028",    listingStatus:"Inactive", onMarketDate:"2018-07-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:3, archivedDate:null },
  { id:"s32", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 1",   floorNum:1,  space:"Suite 0100",   sf:5000,  listingSf:null,  availability:"Dec 31, 2027",    listingStatus:"Inactive", onMarketDate:"2018-01-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:1, archivedDate:null },
  { id:"s33", asset:"VTS Tower Headquarters",  status:"Archived",    floor:"Floor 11",  floorNum:11, space:"Suite 1150",   sf:4200,  listingSf:4200,  availability:"Was immediate",    listingStatus:"Inactive", onMarketDate:"2025-01-15", askingRent:60.00, term:"3–5 yr",   condition:"Pre-Built",        days:0,   docs:2, archivedDate:"2025-08-30" },
  { id:"s34", asset:"VTS Tower Headquarters",  status:"Archived",    floor:"Floor 6",   floorNum:6,  space:"Suite 0610",   sf:3800,  listingSf:3800,  availability:"Was immediate",    listingStatus:"Inactive", onMarketDate:"2024-09-01", askingRent:55.00, term:"2–3 yr",   condition:"As-Is",            days:0,   docs:1, archivedDate:"2025-04-12" },
  { id:"s35", asset:"VTS Tower Headquarters",  status:"Archived",    floor:"Floor 3",   floorNum:3,  space:"Suite 0310",   sf:6000,  listingSf:6000,  availability:"Was Mar 2025",     listingStatus:"Inactive", onMarketDate:"2024-06-01", askingRent:52.00, term:"3–5 yr",   condition:"As-Is",            days:0,   docs:3, archivedDate:"2025-06-01" },
  // Other assets
  { id:"s08", asset:"One Financial Plaza",      status:"Available",   floor:"Floor 12",  floorNum:12, space:"Suite 1200",   sf:34200, listingSf:34200, availability:"Sep 15, 2026",    listingStatus:"Active",   onMarketDate:"2026-03-01", askingRent:68.00, term:"7–10 yr",  condition:"Warm Shell",       days:181, docs:5, archivedDate:null },
  { id:"s09", asset:"Empire State Building",    status:"Available",   floor:"Floor 14",  floorNum:14, space:"Suite 1400",   sf:18600, listingSf:18600, availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2026-02-14", askingRent:60.00, term:"3–7 yr",   condition:"Pre-Built",        days:196, docs:3, archivedDate:null },
  { id:"s10", asset:"Salesforce Tower",         status:"Available",   floor:"Floor 18",  floorNum:18, space:"Suite 1800A",  sf:28000, listingSf:28000, availability:"Nov 1, 2026",     listingStatus:"Active",   onMarketDate:"2026-05-20", askingRent:72.00, term:"5–10 yr",  condition:"Cold Dark Shell",  days:101, docs:2, archivedDate:null },
  { id:"s11", asset:"Salesforce Tower",         status:"Available",   floor:"Floor 21",  floorNum:21, space:"Suite 2100",   sf:34200, listingSf:34200, availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2025-12-10", askingRent:75.00, term:"5–15 yr",  condition:"Warm Shell",       days:233, docs:6, archivedDate:null },
  { id:"s12", asset:"Salesforce Tower",         status:"Available",   floor:"Floor 24",  floorNum:24, space:"Full Floor",   sf:52000, listingSf:45000, availability:"Jan 1, 2027",     listingStatus:"Active",   onMarketDate:"2026-06-01", askingRent:82.00, term:"10–15 yr", condition:"Cold Dark Shell",  days:89,  docs:4, archivedDate:null },
  { id:"s13", asset:"Empire State Building",    status:"Available",   floor:"Floor 26",  floorNum:26, space:"Suite 2600",   sf:11200, listingSf:11200, availability:"Immediate",       listingStatus:"Draft",    onMarketDate:"2026-07-01", askingRent:78.00, term:"3–5 yr",   condition:"Pre-Built",        days:59,  docs:1, archivedDate:null },
  { id:"s14", asset:"Salesforce Tower",         status:"Available",   floor:"Floor 28",  floorNum:28, space:"Suite 2800",   sf:16500, listingSf:16500, availability:"Mar 1, 2027",     listingStatus:"Inactive", onMarketDate:"2026-06-15", askingRent:85.00, term:"5–10 yr",  condition:"As-Is",            days:75,  docs:2, archivedDate:null },
  { id:"s15", asset:"One Financial Plaza",      status:"Unavailable", floor:"Floor 11",  floorNum:11, space:"Floors 11–12", sf:62000, listingSf:null,  availability:"Dec 1, 2026",     listingStatus:"Inactive", onMarketDate:"2026-02-01", askingRent:null,  term:"TBD",      condition:"Cold Dark Shell",  days:0,   docs:1, archivedDate:null },
  { id:"s16", asset:"Empire State Building",    status:"Unavailable", floor:"Floor 15",  floorNum:15, space:"Suite 1500",   sf:24400, listingSf:null,  availability:"Jun 30, 2027",    listingStatus:"Inactive", onMarketDate:"2026-04-01", askingRent:null,  term:"TBD",      condition:"Warm Shell",       days:0,   docs:0, archivedDate:null },
  { id:"s17", asset:"Salesforce Tower",         status:"Unavailable", floor:"Floor 20",  floorNum:20, space:"Suite 2000",   sf:33000, listingSf:null,  availability:"Sep 1, 2027",     listingStatus:"Inactive", onMarketDate:"2026-05-01", askingRent:null,  term:"TBD",      condition:"Pre-Built",        days:0,   docs:3, archivedDate:null },
  { id:"s18", asset:"One Financial Plaza",      status:"Archived",    floor:"Floor 4",   floorNum:4,  space:"Suite 400B",   sf:12800, listingSf:12800, availability:"Was immediate",   listingStatus:"Inactive", onMarketDate:"2025-06-15", askingRent:48.00, term:"5 yr",     condition:"Pre-Built",        days:0,   docs:3, archivedDate:"2026-05-20" },
  { id:"s19", asset:"Empire State Building",    status:"Archived",    floor:"Floor 6",   floorNum:6,  space:"Suite 600",    sf:19800, listingSf:19800, availability:"Was Jun 2026",    listingStatus:"Inactive", onMarketDate:"2025-09-01", askingRent:55.00, term:"5–7 yr",   condition:"Warm Shell",       days:0,   docs:4, archivedDate:"2026-07-10" },
  { id:"s20", asset:"Salesforce Tower",         status:"Archived",    floor:"Floor 10",  floorNum:10, space:"Suite 1000",   sf:38000, listingSf:38000, availability:"Was Mar 2026",    listingStatus:"Inactive", onMarketDate:"2024-11-01", askingRent:60.00, term:"7–10 yr",  condition:"Cold Dark Shell",  days:0,   docs:1, archivedDate:"2026-04-15" },
]


// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtSf(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(0)}K sf` : `${n} sf`
}

const STATUS_CLS: Record<SpaceStatus, string> = {
  Available:   "bg-success/10 text-success-text",
  Unavailable: "bg-muted text-muted-foreground",
  Archived:    "bg-muted/60 text-muted-foreground/60",
}

const LISTING_CLS: Record<ListingStatus, string> = {
  Active:   "bg-primary/10 text-primary",
  Draft:    "bg-warning/10 text-warning-text",
  Inactive: "bg-muted text-muted-foreground",
}

function Dash() {
  return <span className="text-muted-foreground/40">-</span>
}

function NumCell({ children }: { children: React.ReactNode }) {
  return <span className="block text-right tabular-nums">{children}</span>
}

function textHeader(title: string): ColumnDef<Space>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}

function numHeader(title: string): ColumnDef<Space>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className="justify-end" />
}

// ── Columns ───────────────────────────────────────────────────────────────────

const ALL_COLUMNS: ColumnDef<Space>[] = [
  {
    id: "asset", accessorFn: s => s.asset, header: textHeader("Asset"),
    cell: ({ row }) => <span className="font-medium text-foreground whitespace-nowrap">{row.original.asset}</span>,
    meta: { label: "Asset" },
  },
  {
    id: "status", accessorFn: s => s.status, header: textHeader("Status"),
    cell: ({ row }) => <Badge variant="secondary" className={STATUS_CLS[row.original.status]}>{row.original.status}</Badge>,
    meta: { label: "Status" },
  },
  {
    id: "floor", accessorFn: s => s.floorNum, header: textHeader("Floor"),
    cell: ({ row }) => <span className="font-medium text-foreground whitespace-nowrap">{row.original.floor}</span>,
    meta: { label: "Floor" },
  },
  {
    id: "space", accessorFn: s => s.space, header: textHeader("Space"),
    cell: ({ row }) => <span className="whitespace-nowrap">{row.original.space}</span>,
    meta: { label: "Space" },
  },
  {
    id: "sf", accessorFn: s => s.sf, header: numHeader("Size"),
    cell: ({ row }) => <NumCell><span className="font-medium whitespace-nowrap">{fmtSf(row.original.sf)}</span></NumCell>,
    meta: { label: "Size" },
  },
  {
    id: "listingSf", accessorFn: s => s.listingSf ?? 0, header: numHeader("Listing size"),
    cell: ({ row }) => <NumCell>{row.original.listingSf ? fmtSf(row.original.listingSf) : <Dash />}</NumCell>,
    meta: { label: "Listing size" },
  },
  {
    id: "availability", accessorFn: s => s.availability, header: textHeader("Availability"),
    cell: ({ row }) => <span className="whitespace-nowrap">{row.original.availability}</span>,
    meta: { label: "Availability" },
  },
  {
    id: "listingStatus", accessorFn: s => s.listingStatus, header: textHeader("Listing status"),
    cell: ({ row }) => <Badge variant="secondary" className={LISTING_CLS[row.original.listingStatus]}>{row.original.listingStatus}</Badge>,
    meta: { label: "Listing status" },
  },
  {
    id: "onMarketDate", accessorFn: s => s.onMarketDate, header: textHeader("On market date"),
    cell: ({ row }) => <span className="text-muted-foreground whitespace-nowrap">{row.original.onMarketDate}</span>,
    meta: { label: "On market date" },
  },
  {
    id: "askingRent", accessorFn: s => s.askingRent ?? 0, header: numHeader("Asking rent"),
    cell: ({ row }) => {
      const rent = row.original.askingRent
      return <NumCell>{rent != null ? <span className="font-medium whitespace-nowrap">{`$${rent.toFixed(2)}/sf`}</span> : <Dash />}</NumCell>
    },
    meta: { label: "Asking rent" },
  },
  {
    id: "term", accessorFn: s => s.term, header: textHeader("Term"),
    cell: ({ row }) => <span className="whitespace-nowrap">{row.original.term}</span>,
    meta: { label: "Term" },
  },
  {
    id: "condition", accessorFn: s => s.condition, header: textHeader("Condition"),
    cell: ({ row }) => <span className="text-muted-foreground whitespace-nowrap">{row.original.condition}</span>,
    meta: { label: "Condition" },
  },
  {
    id: "days", accessorFn: s => s.days, header: numHeader("Days"),
    cell: ({ row }) => {
      const days = row.original.days
      return (
        <NumCell>
          {days > 0
            ? <span className={cn("font-medium", days >= 180 ? "text-warning" : "text-foreground")}>{days}d</span>
            : <Dash />}
        </NumCell>
      )
    },
    meta: { label: "Days" },
  },
  {
    id: "encumbrances", accessorFn: s => getSpaceEncumbranceCount(s.id), header: textHeader("Encumbrances"),
    cell: ({ row }) => {
      const count = getSpaceEncumbranceCount(row.original.id)
      return count === 0
        ? <Dash />
        : <Badge variant="destructive" className="min-w-6 tabular-nums">{count}</Badge>
    },
    meta: { label: "Encumbrances" },
  },
  {
    id: "docs", accessorFn: s => s.docs, header: numHeader("Docs"), enableSorting: false,
    cell: ({ row }) => (
      <NumCell>
        {row.original.docs > 0 ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <FileText className="h-3.5 w-3.5 shrink-0" />
            {row.original.docs}
          </span>
        ) : <Dash />}
      </NumCell>
    ),
    meta: { label: "Docs" },
  },
  {
    id: "archivedDate", accessorFn: s => s.archivedDate ?? "", header: textHeader("Archived date"), enableSorting: false,
    cell: ({ row }) => row.original.archivedDate
      ? <span className="text-muted-foreground whitespace-nowrap">{row.original.archivedDate}</span>
      : <Dash />,
    meta: { label: "Archived date" },
  },
  {
    id: "actions", header: () => null, enableSorting: false, enableHiding: false, size: 48,
    cell: ({ row }) => {
      const s = row.original
      return (
        <div className="flex items-center justify-end">
          <AgentBtn entity="Space" label={`${s.floor} · ${s.space} · ${fmtSf(s.sf)} · ${s.status} · asking $${s.askingRent ?? "TBD"}/sf · ${s.availability}`} />
        </div>
      )
    },
  },
]

const COLUMNS_NO_ASSET = ALL_COLUMNS.filter(c => c.id !== "asset")

const INITIAL_VISIBILITY = { listingSf: false, listingStatus: false, onMarketDate: false, archivedDate: false }

// ── Main page ─────────────────────────────────────────────────────────────────

const FLOORS_SORTED = Array.from(new Set(SPACES.map(s => s.floor))).sort((a, b) =>
  parseInt(a.replace(/\D/g, "")) - parseInt(b.replace(/\D/g, ""))
)

const BASE_FILTER_DEFS = [
  { key: "status",        label: "Status",          options: (["Available","Unavailable","Archived"] as SpaceStatus[]).map(v => ({ label: v, value: v })) },
  { key: "listingStatus", label: "Listing status",  options: (["Active","Draft","Inactive"] as ListingStatus[]).map(v => ({ label: v, value: v })) },
  { key: "condition",     label: "Condition",       options: (["As-Is","Pre-Built","Warm Shell","Cold Dark Shell"] as Condition[]).map(v => ({ label: v, value: v })) },
  { key: "floor",         label: "Floor",           options: FLOORS_SORTED.map(f => ({ label: f, value: f })) },
  { key: "availability",  label: "Availability",    options: Array.from(new Set(SPACES.map(s => s.availability))).map(v => ({ label: v, value: v })) },
  { key: "term",          label: "Term",            options: Array.from(new Set(SPACES.map(s => s.term))).map(v => ({ label: v, value: v })) },
]

interface AssetRef { id: string; name: string }

function SpacesKpi({ spaces }: { spaces: Space[] }) {
  const avail   = spaces.filter(s => s.status === "Available")
  const totalSf = avail.reduce((a, s) => a + s.sf, 0)
  const activeListings = avail.filter(s => s.listingStatus === "Active").length
  const withRent = avail.filter(s => s.askingRent !== null)
  const avgRent  = withRent.length ? withRent.reduce((a, s) => a + (s.askingRent ?? 0), 0) / withRent.length : 0
  const avgDays  = avail.length ? Math.round(avail.reduce((a, s) => a + s.days, 0) / avail.length) : 0
  const immediate = avail.filter(s => s.availability === "Immediate").length

  return (
    <KpiBar kpis={[
      { label: "Available spaces",   value: String(avail.length),        subtitle: `${immediate} immediate` },
      { label: "Available SF",       value: fmtSf(totalSf),              subtitle: "total available" },
      { label: "Active listings",    value: String(activeListings),      subtitle: `of ${avail.length} available`, trend: activeListings / (avail.length || 1) >= 0.7 ? "up" : "down" },
      { label: "Avg asking rent",    value: `$${avgRent.toFixed(0)}/sf`, subtitle: "active listings", trend: avgRent >= 65 ? "up" : "down" },
      { label: "Avg days on market", value: String(avgDays),             subtitle: "available spaces" },
    ]} />
  )
}

export function SpacesPage({ assets, onSpaceClick }: { assets?: AssetRef[], onSpaceClick?: (s: Space) => void }) {
  const isMultiAsset = (assets?.length ?? 0) > 1
  const [search, setSearch] = React.useState("")
  const [activeFilters, setActiveFilters] = React.useState<Record<string, string[]>>({})

  // When switching between single/multi-asset view, reset asset filter
  React.useEffect(() => {
    if (!isMultiAsset) setActiveFilters(prev => { const n = {...prev}; delete n.asset; return n })
  }, [isMultiAsset])

  const FILTER_DEFS = React.useMemo(() => {
    if (!isMultiAsset || !assets?.length) return BASE_FILTER_DEFS
    const assetFilter = { key: "asset", label: "Asset", options: assets.map(a => ({ label: a.name, value: a.name })) }
    return [assetFilter, ...BASE_FILTER_DEFS]
  }, [isMultiAsset, assets])

  function onToggle(key: string, value: string) { setActiveFilters(prev => toggleFilterValue(prev, key, value)) }
  function onClear(key: string) { setActiveFilters(prev => clearFilterKey(prev, key)) }
  function onClearAll() { setActiveFilters({}) }

  const filtered = React.useMemo(() => {
    let r = isMultiAsset ? [...SPACES] : [...SPACES].filter(s => !assets?.length || assets.some(a => a.name === s.asset))
    for (const [key, values] of Object.entries(activeFilters)) {
      if (!values.length) continue
      r = r.filter(s => values.includes(String(s[key as keyof Space])))
    }
    if (search.trim()) r = r.filter(x => matchesSearch(x, search))
    return r
  }, [activeFilters, isMultiAsset, assets, search])

  return (
    <div className="space-y-4">
      {/* Filter bar above KPIs */}
      <div className="flex flex-wrap items-center gap-2">
        <FilterBar search={search} onSearchChange={setSearch}
          filters={FILTER_DEFS}
          active={activeFilters}
          onToggle={onToggle}
          onClear={onClear}
          onClearAll={onClearAll}
          visibleCount={6}
        />
        <div className="ml-auto flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download className="h-3.5 w-3.5" />
              Export
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="gap-2 text-sm"><FileType2 className="h-3.5 w-3.5" />Download as PDF</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Download as Excel</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <SpacesKpi spaces={filtered} />

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          data={{
            columns: isMultiAsset ? ALL_COLUMNS : COLUMNS_NO_ASSET,
            rows: filtered,
            getRowId: s => s.id,
            initialSorting: [{ id: "floor", desc: false }],
            pageSize: 10,
            pageSizeOptions: [10, 25, 50],
            emptyMessage: "No spaces match your filters.",
            features: { globalFilter: false, columnFilters: false, columnOrdering: true },
            initialState: { columnVisibility: INITIAL_VISIBILITY },
          }}
          onRowClick={onSpaceClick}
          getRowLabel={s => `Open ${s.space} on ${s.floor}`}
        />
      </div>
    </div>
  )
}
