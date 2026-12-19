import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { getSpaceEncumbranceCount } from "@/components/deal-profile"
import { Badge, type BadgeTone } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FilterMenu, type FilterMenuData, type FilterMenuValue, type FilterMenuRange } from "@/components/blocks/filter-menu"
import { FileText, Download, FileSpreadsheet, ChevronDown, Plus, Pencil, FilePenLine, StickyNote, MoreHorizontal, Link2, Mail, X } from "lucide-react"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { AgentBtn } from "@/components/agent-btn"
import { Card } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Kpi, KpiGroup, type KpiProps } from "@/components/ui/kpi"
import { LEASES, type Lease } from "@/components/leases-page"
import { generateSpaces } from "@/lib/portfolio-fill"
import { BASE_SPACES } from "@/lib/spaces-data"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import type { Table as TanTable } from "@tanstack/react-table"

// ── Types ──────────────────────────────────────────────────────────────────────

type SpaceStatus   = "Available" | "Unavailable" | "Archived"
type ListingStatus = "Active" | "Inactive" | "Draft"

/** How VTS names a listing status. */
const LISTING_LABEL: Record<ListingStatus, string> = { Active: "On-market", Draft: "Onboarding", Inactive: "Off-market" }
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

// Vacant suites fill out each building. See portfolio-fill.ts.
export const SPACES: Space[] = [...BASE_SPACES, ...generateSpaces(LEASES, BASE_SPACES)]


// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtSf(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(0)}K sf` : `${n} sf`
}

/** Availability and status are two separate facts; the single stored status is split into both. */
const availabilityOf = (s: Space) => (s.status === "Available" ? "Available" : "Not available")
const lifecycleOf = (s: Space) => (s.status === "Archived" ? "Archived" : "Active")

const LISTING_TONE: Record<ListingStatus, BadgeTone> = {
  Active:   "info",
  Draft:    "warning",
  Inactive: "neutral",
}

function Dash() {
  return <span className="text-muted-foreground/40">—</span>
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

/** The lease in place on an unavailable space, matched on asset and suite as the Leases page lists it. */
function leaseOf(s: Space): Lease | undefined {
  if (s.status !== "Unavailable") return undefined
  const suite = s.space.replace(/^Suite /, "")
  return LEASES.find(l => l.asset === s.asset && (l.suite === suite || l.suite === s.space))
}

function lcol(
  id: string,
  label: string,
  value: (l: Lease) => string | number,
  opts: { right?: boolean; money?: boolean } = {},
): ColumnDef<Space> {
  const header = opts.right ? numHeader(label) : textHeader(label)
  return {
    id,
    accessorFn: s => { const l = leaseOf(s); return l ? value(l) : "" },
    header,
    cell: ({ row }) => {
      const l = leaseOf(row.original)
      const v = l ? value(l) : ""
      if (v === "" || v == null) return opts.right ? <NumCell><Dash /></NumCell> : <Dash />
      const text = opts.money && typeof v === "number" ? `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : String(v)
      return opts.right ? <NumCell>{text}</NumCell> : <span className="text-muted-foreground whitespace-nowrap">{text}</span>
    },
    meta: { label },
  }
}

const COLUMN_DEFS: ColumnDef<Space>[] = [
  {
    id: "active", accessorFn: s => lifecycleOf(s), header: textHeader("Status"),
    cell: ({ row }) => <Badge variant={row.original.status === "Archived" ? "faded" : "success"}>{lifecycleOf(row.original)}</Badge>,
    meta: { label: "Status" },
  },
  {
    id: "asset", accessorFn: s => s.asset, header: textHeader("Property"),
    cell: ({ row }) => <span className="block whitespace-normal font-medium text-foreground">{row.original.asset}</span>,
    meta: { label: "Property" },
  },
  {
    id: "floor", accessorFn: s => s.floorNum, header: textHeader("Floor"),
    cell: ({ row }) => <span className="font-medium text-foreground whitespace-nowrap">{row.original.floor}</span>,
    meta: { label: "Floor" },
  },
  {
    id: "space", accessorFn: s => s.space, header: textHeader("Unit"),
    cell: ({ row }) => <span className="whitespace-nowrap">{row.original.space}</span>,
    meta: { label: "Unit" },
  },
  {
    id: "available", accessorFn: s => availabilityOf(s), header: textHeader("Availability"),
    cell: ({ row }) => <Badge variant={row.original.status === "Available" ? "success" : "neutral"}>{availabilityOf(row.original)}</Badge>,
    meta: { label: "Availability" },
  },
  {
    id: "sf", accessorFn: s => s.sf, header: numHeader("Area"),
    cell: ({ row }) => <NumCell><span className="font-medium whitespace-nowrap">{fmtSf(row.original.sf)}</span></NumCell>,
    meta: { label: "Area" },
  },
  {
    id: "listingSf", accessorFn: s => s.listingSf ?? 0, header: numHeader("Listing area"),
    cell: ({ row }) => <NumCell>{row.original.listingSf ? fmtSf(row.original.listingSf) : <Dash />}</NumCell>,
    meta: { label: "Listing area" },
  },
  lcol("tenant", "Tenant", l => l.tenant),
  lcol("lcd", "LCD", l => l.lcd),
  lcol("lxd", "LXD", l => l.lxd),
  {
    id: "listingStatus", accessorFn: s => s.listingStatus, header: textHeader("Listing status"),
    cell: ({ row }) => <Badge variant={LISTING_TONE[row.original.listingStatus]}>{LISTING_LABEL[row.original.listingStatus]}</Badge>,
    meta: { label: "Listing status" },
  },
  {
    id: "onMarketDate", accessorFn: s => s.onMarketDate, header: textHeader("Listing on market date"),
    cell: ({ row }) => <span className="text-muted-foreground whitespace-nowrap">{row.original.onMarketDate}</span>,
    meta: { label: "Listing on market date" },
  },
  lcol("executionDate", "Execution date", l => l.executionDate),
  lcol("breakDate", "Break date", l => l.terminationDate),
  lcol("breakType", "Break type", l => l.terminationType),
  lcol("rentReviewDate", "Rent review date", l => l.rentReviewDate),
  lcol("tenantAct", "Tenant act", l => l.tenantAct),
  lcol("inPlaceBase", "In-place base rent/size/yr", l => l.baseRent, { right: true, money: true }),
  lcol("annualRent", "Annual rent", l => l.annualRent, { right: true, money: true }),
  lcol("inPlaceGross", "In-place gross rent/size/yr", l => l.grossRentPsf, { right: true, money: true }),
  lcol("expiringBase", "Expiring base rent/size/yr", l => l.baseRent, { right: true, money: true }),
  lcol("marketRentPsf", "Market rent/size/yr", l => l.marketRentPsf, { right: true, money: true }),
  lcol("marketRent", "Market rent", l => l.marketRentPsf * l.sf, { right: true, money: true }),
  {
    id: "rentVsMarket", accessorFn: s => { const l = leaseOf(s); return l ? (l.baseRent - l.marketRentPsf) / l.marketRentPsf : 0 },
    header: numHeader("Rent vs. market"),
    cell: ({ row }) => {
      const l = leaseOf(row.original)
      if (!l) return <NumCell><Dash /></NumCell>
      const diff = ((l.baseRent - l.marketRentPsf) / l.marketRentPsf) * 100
      return <NumCell><span className={cn("font-medium", diff >= 0 ? "text-success" : "text-destructive")}>{diff > 0 ? "+" : ""}{diff.toFixed(1)}%</span></NumCell>
    },
    meta: { label: "Rent vs. market" },
  },
  {
    id: "availability", accessorFn: s => s.availability, header: textHeader("Available date"),
    cell: ({ row }) => <span className="whitespace-nowrap">{row.original.availability}</span>,
    meta: { label: "Available date" },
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
    id: "days", accessorFn: s => s.days, header: numHeader("Days on market"),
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
    meta: { label: "Days on market" },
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
    id: "encumbrances", accessorFn: s => getSpaceEncumbranceCount(s.id), header: textHeader("Encumbrances"),
    cell: ({ row }) => {
      const count = getSpaceEncumbranceCount(row.original.id)
      return count === 0
        ? <Dash />
        : <Badge variant="destructive" className="min-w-6 tabular-nums">{count}</Badge>
    },
    meta: { label: "Encumbrances" },
  },
]

/** Column widths in px, sized to each header and its longest value. */
const COLUMN_WIDTHS: Record<string, number> = {
  active: 96, asset: 192, floor: 96, space: 136, available: 136, sf: 96, listingSf: 128,
  tenant: 176, lcd: 104, lxd: 104, listingStatus: 144, onMarketDate: 208,
  executionDate: 144, breakDate: 128, breakType: 144, rentReviewDate: 160, tenantAct: 128,
  inPlaceBase: 248, annualRent: 128, inPlaceGross: 256, expiringBase: 248,
  marketRentPsf: 200, marketRent: 128, rentVsMarket: 144,
  availability: 136, askingRent: 128, term: 96, condition: 120, days: 144, docs: 80,
  archivedDate: 136, encumbrances: 144,
}

const ALL_COLUMNS: ColumnDef<Space>[] = COLUMN_DEFS.map(c => ({ ...c, size: COLUMN_WIDTHS[c.id as string] ?? c.size }))


// ── Row actions and bulk actions, as in the VTS spaces list ─────────────────────

function NoteDialog({ space, note, open, onOpenChange, onSave }: {
  space: Space; note: string; open: boolean; onOpenChange: (open: boolean) => void; onSave: (id: string, note: string) => void
}) {
  const [draft, setDraft] = React.useState(note)
  React.useEffect(() => { if (open) setDraft(note) }, [open, note])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClick={e => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>{note ? "Edit note" : "Add note"}</DialogTitle>
        </DialogHeader>
        <Textarea value={draft} onChange={e => setDraft(e.target.value)} placeholder={`Note for ${space.space}`} aria-label="Note" />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { onSave(space.id, draft); onOpenChange(false) }}>Update</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RowActions({ space, note, onSaveNote }: { space: Space; note: string; onSaveNote: (id: string, note: string) => void }) {
  const [noteOpen, setNoteOpen] = React.useState(false)
  return (
    <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
      <AgentBtn entity="Space" label={`${space.floor} · ${space.space} · ${fmtSf(space.sf)} · ${space.status} · asking $${space.askingRent ?? "TBD"}/sf · ${space.availability}`} />
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-foreground" aria-label={`Actions for ${space.space}`} />}>
          <MoreHorizontal className="h-3.5 w-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {space.status === "Available" && <DropdownMenuItem className="gap-2"><Plus className="h-3.5 w-3.5" />Add lease</DropdownMenuItem>}
          <DropdownMenuItem className="gap-2"><Pencil className="h-3.5 w-3.5" />Edit space</DropdownMenuItem>
          <DropdownMenuItem className="gap-2" onClick={() => setNoteOpen(true)}><StickyNote className="h-3.5 w-3.5" />{note ? "Edit note" : "Add note"}</DropdownMenuItem>
          <DropdownMenuItem className="gap-2"><FileText className="h-3.5 w-3.5" />Documents</DropdownMenuItem>
          {leaseOf(space) && <DropdownMenuItem className="gap-2"><FilePenLine className="h-3.5 w-3.5" />Edit lease</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      <NoteDialog space={space} note={note} open={noteOpen} onOpenChange={setNoteOpen} onSave={onSaveNote} />
    </div>
  )
}

/** Quick actions live in the row menu beside the agent button: add lease, edit space, note, documents and edit lease. */
function actionsColumn(notes: Record<string, string>, onSaveNote: (id: string, note: string) => void): ColumnDef<Space> {
  return {
    id: "actions", header: () => null, enableSorting: false, enableHiding: false, size: 80,
    cell: ({ row }) => <RowActions space={row.original} note={notes[row.original.id] ?? ""} onSaveNote={onSaveNote} />,
  }
}

/** Bulk bar, like the other tables: nothing until rows are selected. Links need on-market (active) listings. */
function SpacesBulkBar({ table }: { table: TanTable<Space> }) {
  const rows = table.getSelectedRowModel().rows
  if (rows.length === 0) return null
  const onMarket = rows.every(r => r.original.listingStatus === "Active")
  // The wording is VTS's own: each button explains itself, and says why when it is off.
  const actions = [
    { label: "Email", icon: Mail, enabled: true,
      tip: "Share spaces using our pre-made VTS email template.", off: "" },
    { label: "Personal links", icon: Link2, enabled: onMarket,
      tip: "Share unique listing links through any communication platform and track your personal performance.",
      off: "Personal links can only be created for on-market listings" },
    { label: "Channel-tracking links", icon: Link2, enabled: onMarket,
      tip: "Link to VTS content in your website, brochures, and other sources, and track aggregate results.",
      off: "Channel-tracking links are only available for on-market listings" },
  ]
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => table.resetRowSelection()}>
        {rows.length} selected<X className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>
      {actions.map(({ label, icon: Icon, enabled, tip, off }) => (
        <Tooltip key={label}>
          <TooltipTrigger render={<span tabIndex={enabled ? undefined : 0} />}>
            <Button variant="outline" size="sm" disabled={!enabled} onClick={label === "Email" ? () => table.resetRowSelection() : undefined}>
              <Icon className="h-3.5 w-3.5" />{label}
            </Button>
          </TooltipTrigger>
          <TooltipContent className="max-w-64">{enabled ? tip : off}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

// ── Views: the same four options as the VTS app tabs, each with its own default columns ───

type View = "available" | "not_available" | "all" | "archived"

const LEASE_COLUMNS = [
  "tenant", "lcd", "lxd", "executionDate", "breakDate", "breakType", "rentReviewDate", "tenantAct",
  "inPlaceBase", "annualRent", "inPlaceGross", "expiringBase", "marketRentPsf", "marketRent", "rentVsMarket",
]
const LISTING_COLUMNS = ["availability", "askingRent", "term", "condition", "days", "docs"]

/** Columns that start on for a view, as in VTS. Every column stays in the column menu in every view, so any of them can be turned on. */
function viewVisibility(view: View): Record<string, boolean> {
  const on = new Set(["asset", "floor", "space", "available", "active", "sf", "listingSf"])
  if (view === "available") [...LISTING_COLUMNS, "listingStatus"].forEach(id => on.add(id))
  if (view === "not_available" || view === "all") [...LEASE_COLUMNS, "listingStatus"].forEach(id => on.add(id))
  if (view === "archived") [...LISTING_COLUMNS.filter(id => id !== "term"), "archivedDate"].forEach(id => on.add(id))
  const all = ALL_COLUMNS.map(c => c.id as string).filter(id => id !== "actions")
  return Object.fromEntries(all.map(id => [id, on.has(id)]))
}

/** Listing status sits after availability in the available view and after LXD in the leased views. */
function viewOrder(view: View): string[] {
  const rest = ALL_COLUMNS.map(c => c.id as string).filter(id => id !== "listingStatus")
  const after = view === "available" ? "availability" : "lxd"
  const i = rest.indexOf(after)
  return ["__select__", ...rest.slice(0, i + 1), "listingStatus", ...rest.slice(i + 1), "actions"]
}

// ── Main page ─────────────────────────────────────────────────────────────────

// The same filters as the VTS spaces list, in the same groups. VTS shows Occupancy, Listing status
// and Size range beside the search; Status is added to them here.
interface AssetAttrs {
  region: string; market: string; submarket: string; city: string
  assetManager: string; fund: string; client: string; jvPartner: string; developmentStatus: string; assetType: string
}

const ASSET_ATTRS: Record<string, AssetAttrs> = {
  "VTS Tower Headquarters": { region: "Northeast", market: "New York", submarket: "Midtown", city: "New York", assetManager: "Dana Whitfield", fund: "VTS Core Fund I", client: "Hudson Capital", jvPartner: "Brookfield", developmentStatus: "Stabilized", assetType: "Office" },
  "Empire State Building": { region: "Northeast", market: "New York", submarket: "Midtown South", city: "New York", assetManager: "Marcus Lee", fund: "VTS Core Fund I", client: "Hudson Capital", jvPartner: "Brookfield", developmentStatus: "Stabilized", assetType: "Office" },
  "One Financial Plaza": { region: "Northeast", market: "Providence", submarket: "Downtown Providence", city: "Providence", assetManager: "Marcus Lee", fund: "VTS Value Fund II", client: "Anchor Partners", jvPartner: "Meridian JV", developmentStatus: "Stabilized", assetType: "Office" },
  "Port Newark Distribution Center": { region: "Northeast", market: "Northern New Jersey", submarket: "Port Newark", city: "Newark", assetManager: "Jordan Ellis", fund: "VTS Core Fund I", client: "Garden State Industrial Partners", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Harbor Square Mall": { region: "Northeast", market: "Fairfield County", submarket: "Fairfield", city: "Fairfield", assetManager: "Priya Nair", fund: "VTS Value Fund II", client: "Sound Shore Retail Trust", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Meadowlands Logistics Center": { region: "Northeast", market: "Northern New Jersey", submarket: "Meadowlands", city: "East Rutherford", assetManager: "Jordan Ellis", fund: "VTS Core Fund I", client: "Garden State Industrial Partners", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Lehigh Commerce Park": { region: "Northeast", market: "Lehigh Valley", submarket: "Allentown", city: "Allentown", assetManager: "Marcus Webb", fund: "VTS Value Fund II", client: "Keystone Industrial Trust", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Ontario Cross-Dock Terminal": { region: "West", market: "Inland Empire", submarket: "Ontario", city: "Ontario", assetManager: "Alicia Ramos", fund: "VTS Core Fund I", client: "Pacific Gateway Industrial", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Alliance Flex Park": { region: "Southwest", market: "Dallas-Fort Worth", submarket: "Alliance", city: "Fort Worth", assetManager: "Tom Reilly", fund: "VTS Value Fund II", client: "Lone Star Flex Fund", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Cedar Grove Power Center": { region: "South", market: "Austin", submarket: "Northwest Austin", city: "Austin", assetManager: "Ricardo Salas", fund: "VTS Core Fund I", client: "Hill Country Retail Partners", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Lakeshore Village": { region: "Midwest", market: "Chicago", submarket: "Naperville", city: "Naperville", assetManager: "Hannah Voss", fund: "VTS Value Fund II", client: "DuPage Retail Trust", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Sunset Plaza": { region: "West", market: "Phoenix", submarket: "Scottsdale", city: "Scottsdale", assetManager: "Camille Ortiz", fund: "VTS Core Fund I", client: "Camelback Lifestyle Fund", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Bayfront Marketplace": { region: "Southeast", market: "Tampa", submarket: "Westshore", city: "Tampa", assetManager: "Derek Pruitt", fund: "VTS Value Fund II", client: "Gulf Coast Retail Holdings", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Salesforce Tower": { region: "West", market: "San Francisco", submarket: "SoMa", city: "San Francisco", assetManager: "Priya Patel", fund: "VTS Core Fund I", client: "Pacific Holdings", jvPartner: "Brookfield", developmentStatus: "Lease-up", assetType: "Office" },
}

const attr = (key: keyof AssetAttrs) => (s: Space) => ASSET_ATTRS[s.asset]?.[key] ?? ""
const unique = (key: keyof AssetAttrs) => Array.from(new Set(Object.values(ASSET_ATTRS).map(a => a[key]))).sort()

/** The value each filter key matches on, where it isn't a plain field of the space. */
const FILTER_VALUE: Record<string, (s: Space) => string> = {
  availability: availabilityOf,
  lifecycle: lifecycleOf,
  occupancy: s => (s.status === "Unavailable" ? "Occupied" : "Vacant"),
  listingStatus: s => LISTING_LABEL[s.listingStatus],
  spaceType: s => (s.floorNum === 1 ? "Retail" : "Office"),
  divisible: s => (s.status === "Available" && s.sf >= 15000 ? "Yes" : "No"),
  retailSpaceType: s => (s.floorNum === 1 ? "Inline" : ""),
  region: attr("region"), market: attr("market"), submarket: attr("submarket"), city: attr("city"),
  assetManager: attr("assetManager"), fund: attr("fund"), client: attr("client"), jvPartner: attr("jvPartner"),
  developmentStatus: attr("developmentStatus"), assetType: attr("assetType"),
}

const opts = (values: string[]) => values.map(v => ({ id: v, label: v }))
const options = (id: string, label: string, values: string[], pinned = false) =>
  ({ type: "options" as const, id, label, options: opts(values), pinned })

const SEARCH_ID = "_search"
const SIZE_MAX = 60000

function filterData(): FilterMenuData {
  return {
    savedViews: [],
    groups: [
      {
        label: "Space",
        fields: [
          { type: "keyword", id: SEARCH_ID, label: "Keyword", placeholder: "Keyword filter" },
          options("lifecycle", "Status", ["Active", "Archived"], true),
          options("availability", "Availability", ["Available", "Not available"], true),
          options("occupancy", "Occupancy", ["Vacant", "Occupied", "Committed lease"], true),
          options("listingStatus", "Listing status", ["Onboarding", "Needs review", "On-market", "Off-market"], true),
          { type: "range" as const, id: "size", label: "Size range", min: 0, max: SIZE_MAX, step: 500, pinned: true },
          options("spaceType", "Space type", ["Office", "Retail", "Industrial and warehouse", "Flex", "Lab", "Storage", "Parking", "Other"]),
          options("divisible", "Include divisible and contiguous", ["Yes", "No"]),
          options("condition", "Space condition", ["As-Is", "Pre-Built", "Warm Shell", "Cold Dark Shell"]),
          options("assetType", "Asset type", unique("assetType")),
          options("retailSpaceType", "Retail space type", ["Inline", "Anchor", "Pad", "Food court"]),
        ],
      },
      {
        label: "Location",
        fields: [
          options("region", "Region", unique("region")),
          options("market", "Market", unique("market")),
          options("submarket", "Submarket", unique("submarket")),
          options("city", "City", unique("city")),
        ],
      },
      {
        label: "Other",
        fields: [
          options("assetManager", "Asset manager", unique("assetManager")),
          options("fund", "Fund", unique("fund")),
          options("client", "Client", unique("client")),
          options("jvPartner", "JV partner", unique("jvPartner")),
          options("developmentStatus", "Development status", unique("developmentStatus")),
        ],
      },
    ],
  }
}

interface AssetRef { id: string; name: string }

/** The portfolio metrics VTS shows above the spaces list: area, occupancy, vacancy, available, lease roll and sublease. */
function SpacesKpi({ spaces }: { spaces: Space[] }) {
  const live = spaces.filter(s => s.status !== "Archived")
  const sizeOf = (list: Space[]) => list.reduce((a, s) => a + s.sf, 0)
  const area = sizeOf(live)
  const pct = (n: number, of = area) => (of ? `${((n / of) * 100).toFixed(1)}%` : "—")
  const horizon = new Date(); horizon.setMonth(horizon.getMonth() + 18)
  const leaseOfSpace = new Map(live.map(s => [s.id, leaseOf(s)] as const))
  // Leased counts in-place tenants and committed leases. Physical counts only tenants already in place.
  const isLeased = (s: Space) => s.status === "Unavailable"
  const isOccupied = (s: Space) => isLeased(s) && leaseOfSpace.get(s.id)?.leaseStatus !== "Committed"
  const isAvailable = (s: Space) => s.status === "Available"
  const rolls = (s: Space) => { const l = leaseOfSpace.get(s.id); return !!l && new Date(l.lxd) <= horizon }
  const subleased = (s: Space) => leaseOfSpace.get(s.id)?.type === "Sublease"
  const isVacant = (s: Space) => !isOccupied(s)

  const leased = sizeOf(live.filter(isLeased))
  const occupied = sizeOf(live.filter(isOccupied))
  const vacant = sizeOf(live.filter(isVacant))
  const available = sizeOf(live.filter(isAvailable))
  const roll = sizeOf(live.filter(rolls))
  const sub = sizeOf(live.filter(subleased))

  // Like VTS: the five biggest space types, then the rest rolled into one row.
  function breakdown(title: string, part: string, test: (s: Space) => boolean) {
    const groups = new Map<string, { part: number; total: number }>()
    for (const s of live) {
      const key = FILTER_VALUE.spaceType(s)
      const g = groups.get(key) ?? { part: 0, total: 0 }
      g.total += s.sf
      if (test(s)) g.part += s.sf
      groups.set(key, g)
    }
    const sorted = [...groups.entries()].sort((x, y) => y[1].total - x[1].total)
    const row = (label: string, g: { part: number; total: number }) => ({ label, values: [fmtSf(g.part), fmtSf(g.total), pct(g.part, g.total)] })
    const head = sorted.slice(0, 5).map(([label, g]) => row(label, g))
    const rest = sorted.slice(5)
    if (rest.length) head.push(row(`${rest.length} remaining`, { part: rest.reduce((a, [, g]) => a + g.part, 0), total: rest.reduce((a, [, g]) => a + g.total, 0) }))
    return { title, columns: ["Space type", part, "Total", "Share"], rows: head }
  }

  const kpis: KpiProps[] = [
      { label: "Area", value: fmtSf(area), subtext: `${live.length} spaces`,
        info: "Area is the total size of the spaces shown, not counting archived spaces." },
      { label: "Leased occupancy", value: pct(leased), subtext: fmtSf(leased),
        info: "Leased occupancy represents the percentage of size in your assets that currently have either in-place tenants or committed leases.",
        breakdown: breakdown("Leased occupancy", "Leased", isLeased) },
      { label: "Physical occupancy", value: pct(occupied), subtext: fmtSf(occupied),
        info: "Physical occupancy represents the percentage of size in your assets that currently have in-place tenants.",
        breakdown: breakdown("Physical occupancy", "Occupied", isOccupied) },
      { label: "Physical vacancy", value: pct(vacant), subtext: fmtSf(vacant),
        info: "Physical vacancy represents the percentage of size that does not currently have an in-place tenant.",
        breakdown: breakdown("Physical vacancy", "Vacant", isVacant) },
      { label: "Total available", value: pct(available), subtext: fmtSf(available),
        info: "Total available represents the percentage of size that is currently marked as available. You can set a space as available or not available by editing it.",
        breakdown: breakdown("Total available", "Available", isAvailable) },
      { label: "18 month lease roll", value: pct(roll), subtext: fmtSf(roll),
        info: "The 18 month lease roll represents the percentage of size with leases expiring in the next 18 months.",
        breakdown: breakdown("18 month lease roll", "Rolling", rolls) },
      { label: "Subleased area", value: pct(sub), subtext: fmtSf(sub),
        info: "Subleased area represents the percentage of size currently subleased by the tenant.",
        breakdown: breakdown("Subleased area", "Subleased", subleased) },
      { label: "Sublease available", value: "—", subtext: "none listed",
        info: "Sublease available represents the percentage of size that tenants have listed as available for sublease." },
  ]

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h2 className="text-sm font-medium text-foreground">Portfolio totals:</h2>
        <p className="text-xs text-muted-foreground">Keyword search and filters do not apply.</p>
      </div>
      <Card className="gap-0 py-0">
        <KpiGroup className="@6xl:grid-cols-8">
          {kpis.map(k => <Kpi key={k.label} {...k} />)}
        </KpiGroup>
      </Card>
    </div>
  )
}

export function SpacesPage({ assets, onSpaceClick, initialFilters }: { assets?: AssetRef[], onSpaceClick?: (s: Space) => void, initialFilters?: FilterMenuValue }) {
  const isMultiAsset = (assets?.length ?? 0) > 1
  const [notes, setNotes] = React.useState<Record<string, string>>({})
  const saveNote = React.useCallback((id: string, note: string) => setNotes(prev => ({ ...prev, [id]: note })), [])
  const [filterValue, setFilterValue] = React.useState<FilterMenuValue>(initialFilters ?? { availability: ["Available"], lifecycle: ["Active"] })
  const listOf = (key: string) => (Array.isArray(filterValue[key]) ? (filterValue[key] as string[]) : [])
  const search = typeof filterValue[SEARCH_ID] === "string" ? (filterValue[SEARCH_ID] as string) : ""

  // Availability and status are separate filters. The view only decides which columns start on.
  const availabilities = listOf("availability")
  const lifecycles = listOf("lifecycle")
  const view: View = lifecycles.length === 1 && lifecycles[0] === "Archived"
    ? "archived"
    : availabilities.length === 1
      ? (availabilities[0] === "Available" ? "available" : "not_available")
      : "all"

  const data = React.useMemo(() => filterData(), [])
  const pinnedFields = React.useMemo(
    () => data.groups.flatMap(g => g.fields).filter(f => f.type === "keyword" || ("pinned" in f && f.pinned)).map(f => f.id),
    [data],
  )

  const columns = React.useMemo(
    () => [...(isMultiAsset ? ALL_COLUMNS : ALL_COLUMNS.filter(c => c.id !== "asset")), actionsColumn(notes, saveNote)],
    [isMultiAsset, notes, saveNote],
  )

  const filtered = React.useMemo(() => {
    let r = [...SPACES].filter(s => !assets?.length || assets.some(a => a.name === s.asset))
    for (const [key, v] of Object.entries(filterValue)) {
      if (key === SEARCH_ID) continue
      if (key === "size") {
        const { min, max } = v as FilterMenuRange
        r = r.filter(s => s.sf >= min && (max >= SIZE_MAX || s.sf <= max))
        continue
      }
      const values = v as string[]
      if (!values.length) continue
      // Archived spaces have no live availability: they only show when Archived is picked, whatever the availability filter says.
      if (key === "availability") { r = r.filter(s => (s.status === "Archived" && lifecycles.includes("Archived")) || values.includes(availabilityOf(s))); continue }
      r = r.filter(s => values.includes(FILTER_VALUE[key]?.(s) ?? String(s[key as keyof Space])))
    }
    if (search.trim()) r = r.filter(x => matchesSearch(x, search))
    return r
  }, [filterValue, isMultiAsset, assets, search, lifecycles])

  // As in VTS, the metrics follow the filters but not the keyword search or the availability and status tabs, so they always describe the whole portfolio in scope.
  const kpiSpaces = React.useMemo(() => {
    let r = [...SPACES].filter(sp => !assets?.length || assets.some(a => a.name === sp.asset))
    for (const [key, v] of Object.entries(filterValue)) {
      if (key === SEARCH_ID || key === "availability" || key === "lifecycle") continue
      if (key === "size") {
        const { min, max } = v as FilterMenuRange
        r = r.filter(sp => sp.sf >= min && (max >= SIZE_MAX || sp.sf <= max))
        continue
      }
      const values = v as string[]
      if (!values.length) continue
      r = r.filter(sp => values.includes(FILTER_VALUE[key]?.(sp) ?? String(sp[key as keyof Space])))
    }
    return r
  }, [filterValue, assets])

  return (
    <div className="space-y-4">
      <SpacesKpi spaces={kpiSpaces} />

      <div className="flex flex-wrap items-center gap-2">
        <div className="@container min-w-full flex-1 *:min-w-0 *:flex-1 md:min-w-0">
          <FilterMenu data={data} value={filterValue} onValueChange={setFilterValue} pinnedFields={pinnedFields} />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download className="h-3.5 w-3.5" />
              Export
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Leasing activity Excel</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Portfolio data</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Tenancy schedule</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Tour activity</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Approval and deal task audit</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Retail sales</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {view !== "archived" && (
            <Button variant="outline">
              <Plus className="h-3.5 w-3.5" />Add scenario
            </Button>
          )}
          {view !== "archived" && (
            <Button>
              <Plus className="h-3.5 w-3.5" />Add space
            </Button>
          )}
        </div>
      </div>

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          key={view}
          data={{
            columns,
            rows: filtered,
            getRowId: s => s.id,
            // As in VTS, rows can only be selected on the Available view, and only available spaces can be shared.
            canSelectRow: s => s.status === "Available",
            selectDisabledReason: () => "Only available spaces can be selected",
            initialSorting: [{ id: "floor", desc: false }],
            pageSize: 25,
            pageSizeOptions: [10, 25, 50],
            emptyMessage: "No spaces match your filters.",
            features: { columnResizing: true, globalFilter: false, columnFilters: false, columnOrdering: true, rowSelection: true },
            initialState: { columnVisibility: viewVisibility(view), columnOrder: viewOrder(view), columnPinning: { left: ["active", "asset", "floor", "space"], right: [] } },
          }}
          toolbar={table => <SpacesBulkBar table={table} />}
          onRowClick={onSpaceClick}
          getRowLabel={s => `Open ${s.space} on ${s.floor}`}
        />
      </div>
    </div>
  )
}
