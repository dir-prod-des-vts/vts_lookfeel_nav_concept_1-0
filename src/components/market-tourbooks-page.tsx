import * as React from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Badge, type BadgeTone } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { FilterMenu, type FilterMenuData, type FilterMenuValue } from "@/components/blocks/filter-menu"
import { PageHeader } from "@/components/blocks/page-header"
import { PageBreadcrumb } from "@/components/page-breadcrumb"
import { KpiBar } from "@/components/kpi-bar"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { BarChart3, Copy, Info, Link2, MoreHorizontal, Palette, Plus, Share2, Trash2 } from "lucide-react"
import {
  MARKET_TOURBOOKS, MARKET_LISTINGS, getListing,
  type MarketTourbook, type MarketListing, type MarketListingStatus, type MarketTourbookStatus,
} from "@/lib/market-data"
import { getTourbookAnalytics, TOURBOOK_ACCENTS, tourbookShareUrl } from "@/lib/market-tourbooks-data"

// ── Helpers ───────────────────────────────────────────────────────────────────

const ACCENT_BG: Record<string, string> = {
  "chart-1": "bg-chart-1", "chart-2": "bg-chart-2", "chart-3": "bg-chart-3", "chart-4": "bg-chart-4", "chart-5": "bg-chart-5",
}
const NAME_MAX = 90
const SEARCH_ID = "_search"

const STATUS_LABEL: Record<MarketTourbookStatus, string> = { shared: "Shared", not_shared: "Not shared" }
const STATUS_TONE: Record<MarketTourbookStatus, BadgeTone> = { shared: "success", not_shared: "neutral" }

const LISTING_STATUS_LABEL: Record<MarketListingStatus, string> = {
  on_market: "On market", ready_for_approval: "Needs review", unlisted: "Unlisted", off_market: "Off market",
}
const LISTING_STATUS_TONE: Record<MarketListingStatus, BadgeTone> = {
  on_market: "info", ready_for_approval: "warning", unlisted: "neutral", off_market: "neutral",
}

function Dash() {
  return <span className="text-muted-foreground/40">—</span>
}

function NumCell({ children }: { children: React.ReactNode }) {
  return <span className="block text-right tabular-nums">{children}</span>
}

function fmtDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

const fmtSf = (n: number) => `${n.toLocaleString("en-US")} sf`
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function textHeader<T>(title: string): ColumnDef<T>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}

function numHeader<T>(title: string): ColumnDef<T>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className="justify-end" />
}

function totalSf(t: MarketTourbook) {
  return t.listingIds.reduce((a, id) => a + (getListing(id)?.sizeSf ?? 0), 0)
}

const PAGE_OPTIONS = { pageSize: 10, pageSizeOptions: [10, 25, 100] }

// ── Dialogs ───────────────────────────────────────────────────────────────────

function CreateTourbookDialog({ open, onOpenChange, onCreate }: {
  open: boolean; onOpenChange: (open: boolean) => void; onCreate: (name: string) => void
}) {
  const [name, setName] = React.useState("")
  const [touched, setTouched] = React.useState(false)
  React.useEffect(() => { if (open) { setName(""); setTouched(false) } }, [open])
  const trimmed = name.trim()
  const error = !trimmed ? "Please provide a tourbook name" : trimmed.length > NAME_MAX ? "Title cannot be more than 90 characters" : ""
  const submit = () => {
    setTouched(true)
    if (error) return
    onCreate(trimmed)
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a tourbook</DialogTitle>
          <DialogDescription>Collect listings that meet your client's needs, then share them in minutes.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field data-invalid={touched && !!error}>
            <FieldLabel htmlFor="tourbook-name">Name your tourbook</FieldLabel>
            <Input
              id="tourbook-name" value={name} aria-invalid={touched && !!error}
              onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === "Enter") submit() }}
            />
            {touched && error && <FieldError>{error}</FieldError>}
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Back</Button>
          <Button onClick={submit}>Create</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AboutTourbooksDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>What are tourbooks?</DialogTitle>
          <DialogDescription>
            A tourbook allows you to collect a set of listings that meet your client's needs, customize the look and feel, and share information in minutes, including video and virtual walkthroughs they can tour remotely.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Back</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AddListingsDialog({ open, onOpenChange, existing, onAdd }: {
  open: boolean; onOpenChange: (open: boolean) => void; existing: string[]; onAdd: (ids: string[]) => void
}) {
  const [picked, setPicked] = React.useState<string[]>([])
  React.useEffect(() => { if (open) setPicked([]) }, [open])
  const available = MARKET_LISTINGS.filter(l => !existing.includes(l.id))
  const toggle = (id: string, on: boolean) => setPicked(p => (on ? [...p, id] : p.filter(x => x !== id)))
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add listings to tourbook</DialogTitle>
          <DialogDescription>Choose the listings to include.</DialogDescription>
        </DialogHeader>
        <div className="flex max-h-80 flex-col gap-1 overflow-y-auto">
          {available.length === 0 && <p className="text-sm text-muted-foreground">Every listing is already in this tourbook.</p>}
          {available.map(l => (
            <Field key={l.id} orientation="horizontal" className="items-center rounded-lg px-2 py-1.5 hover:bg-muted/50">
              <Checkbox id={`add-${l.id}`} checked={picked.includes(l.id)} onCheckedChange={c => toggle(l.id, c === true)} />
              <FieldLabel htmlFor={`add-${l.id}`} className="flex-1 font-normal">
                <span className="font-medium text-foreground">{l.buildingName}</span>
                <span className="text-muted-foreground">{l.name}</span>
              </FieldLabel>
            </Field>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={picked.length === 0} onClick={() => { onAdd(picked); onOpenChange(false) }}>
            Add {picked.length > 0 ? plural(picked.length, "listing", "listings") : "listings"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function LookAndFeelSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [accent, setAccent] = React.useState<string>(TOURBOOK_ACCENTS[0].id)
  const [video, setVideo] = React.useState(true)
  const [virtual, setVirtual] = React.useState(true)
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Look and feel</SheetTitle>
          <SheetDescription>Customize how this tourbook appears to your client.</SheetDescription>
        </SheetHeader>
        <FieldGroup className="px-4">
          <Field>
            <FieldLabel>Accent color</FieldLabel>
            <ToggleGroup type="single" value={accent} onValueChange={v => { if (typeof v === "string" && v) setAccent(v) }} variant="outline" size="sm">
              {TOURBOOK_ACCENTS.map(a => (
                <ToggleGroupItem key={a.id} value={a.id} aria-label={a.label}>
                  <span className={cn("size-3 rounded-full", ACCENT_BG[a.id])} />
                  {a.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </Field>
          <Field orientation="horizontal">
            <Switch id="tb-video" checked={video} onCheckedChange={setVideo} />
            <FieldLabel htmlFor="tb-video">Show video walkthroughs</FieldLabel>
          </Field>
          <Field orientation="horizontal">
            <Switch id="tb-virtual" checked={virtual} onCheckedChange={setVirtual} />
            <FieldLabel htmlFor="tb-virtual">Show virtual tours</FieldLabel>
          </Field>
        </FieldGroup>
        <SheetFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => onOpenChange(false)}>Save</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

// ── Tourbook list ─────────────────────────────────────────────────────────────

function filterData(): FilterMenuData {
  return {
    savedViews: [],
    groups: [{
      label: "Tourbook",
      fields: [
        { type: "keyword", id: SEARCH_ID, label: "Keyword", placeholder: "Keyword filter" },
        { type: "options", id: "status", label: "Status", pinned: true, options: [{ id: "Shared", label: "Shared" }, { id: "Not shared", label: "Not shared" }] },
      ],
    }],
  }
}

function TourbookList({ tourbooks, onOpen, onOpenAnalytics, onCreate, onDelete }: {
  tourbooks: MarketTourbook[]
  onOpen: (id: string) => void
  onOpenAnalytics: (id: string) => void
  onCreate: (name: string) => void
  onDelete: (id: string) => void
}) {
  const [filterValue, setFilterValue] = React.useState<FilterMenuValue>({})
  const [createOpen, setCreateOpen] = React.useState(false)
  const [aboutOpen, setAboutOpen] = React.useState(false)
  const data = React.useMemo(() => filterData(), [])
  const pinnedFields = React.useMemo(
    () => data.groups.flatMap(g => g.fields).filter(f => f.type === "keyword" || ("pinned" in f && f.pinned)).map(f => f.id),
    [data],
  )
  const search = typeof filterValue[SEARCH_ID] === "string" ? (filterValue[SEARCH_ID] as string) : ""
  const statuses = Array.isArray(filterValue.status) ? (filterValue.status as string[]) : []

  const rows = React.useMemo(() => {
    let r = [...tourbooks]
    if (statuses.length) r = r.filter(t => statuses.includes(STATUS_LABEL[t.status]))
    if (search.trim()) r = r.filter(t => matchesSearch(t, search))
    return r
  }, [tourbooks, statuses, search])

  const columns = React.useMemo<ColumnDef<MarketTourbook>[]>(() => [
    {
      id: "name", accessorFn: t => t.name, header: textHeader("Name"), size: 320,
      cell: ({ row }) => <span className="block whitespace-normal font-medium text-foreground">{row.original.name}</span>,
      meta: { label: "Name" },
    },
    {
      id: "listings", accessorFn: t => t.listingIds.length, header: numHeader("Listings"), size: 104,
      cell: ({ row }) => <NumCell>{row.original.listingIds.length}</NumCell>,
      meta: { label: "Listings" },
    },
    {
      id: "status", accessorFn: t => STATUS_LABEL[t.status], header: textHeader("Status"), size: 120,
      cell: ({ row }) => <Badge variant={STATUS_TONE[row.original.status]}>{STATUS_LABEL[row.original.status]}</Badge>,
      meta: { label: "Status" },
    },
    {
      id: "views", accessorFn: t => t.views, header: numHeader("Views"), size: 96,
      cell: ({ row }) => <NumCell>{row.original.views > 0 ? row.original.views : <Dash />}</NumCell>,
      meta: { label: "Views" },
    },
    {
      id: "createdBy", accessorFn: t => t.createdBy, header: textHeader("Created by"), size: 144,
      cell: ({ row }) => <span className="whitespace-nowrap">{row.original.createdBy}</span>,
      meta: { label: "Created by" },
    },
    {
      id: "createdAt", accessorFn: t => t.createdAt, header: textHeader("Created"), size: 128,
      cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground">{fmtDate(row.original.createdAt)}</span>,
      meta: { label: "Created" },
    },
    {
      id: "updatedAt", accessorFn: t => t.updatedAt, header: textHeader("Last updated"), size: 128,
      cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground">{fmtDate(row.original.updatedAt)}</span>,
      meta: { label: "Last updated" },
    },
    {
      id: "actions", header: () => null, enableSorting: false, enableHiding: false, size: 56,
      cell: ({ row }) => (
        <div className="flex justify-end" onClick={e => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-foreground" aria-label={`Actions for ${row.original.name}`} />}>
              <MoreHorizontal className="h-3.5 w-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="gap-2" onClick={() => onOpen(row.original.id)}><Link2 className="h-3.5 w-3.5" />Open tourbook</DropdownMenuItem>
              <DropdownMenuItem className="gap-2" onClick={() => onOpenAnalytics(row.original.id)}><BarChart3 className="h-3.5 w-3.5" />Analytics</DropdownMenuItem>
              <DropdownMenuItem className="gap-2" onClick={() => onDelete(row.original.id)}><Trash2 className="h-3.5 w-3.5" />Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ], [onOpen, onOpenAnalytics, onDelete])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHeader data={{ type: "simple", title: "My tourbooks", subtitle: "Curated collections of listings you can share with your clients." }} />
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setAboutOpen(true)}><Info className="h-3.5 w-3.5" />What are tourbooks?</Button>
          <Button onClick={() => setCreateOpen(true)}><Plus className="h-3.5 w-3.5" />Create tourbook</Button>
        </div>
      </div>

      <div className="@container min-w-0 *:min-w-0">
        <FilterMenu data={data} value={filterValue} onValueChange={setFilterValue} pinnedFields={pinnedFields} />
      </div>

      {tourbooks.length === 0 ? (
        <Empty className={cardBase}>
          <EmptyHeader>
            <EmptyTitle>No tourbooks yet</EmptyTitle>
            <EmptyDescription>Create a tourbook to collect listings and share them with a client.</EmptyDescription>
          </EmptyHeader>
          <Button onClick={() => setCreateOpen(true)}><Plus className="h-3.5 w-3.5" />Create tourbook</Button>
        </Empty>
      ) : (
        <div className={cn(cardBase, "min-w-0")}>
          <DataTable
            data={{
              columns,
              rows,
              getRowId: t => t.id,
              initialSorting: [{ id: "updatedAt", desc: true }],
              ...PAGE_OPTIONS,
              emptyMessage: "No tourbooks match your filters.",
              features: { columnResizing: true, globalFilter: false, columnFilters: false, columnOrdering: false, rowSelection: false },
            }}
            onRowClick={t => onOpen(t.id)}
            getRowLabel={t => `Open ${t.name}`}
          />
        </div>
      )}

      <CreateTourbookDialog open={createOpen} onOpenChange={setCreateOpen} onCreate={onCreate} />
      <AboutTourbooksDialog open={aboutOpen} onOpenChange={setAboutOpen} />
    </div>
  )
}

// ── Tourbook detail ───────────────────────────────────────────────────────────

function ShareCard({ tourbook, onToggle }: { tourbook: MarketTourbook; onToggle: (shared: boolean) => void }) {
  const shared = tourbook.status === "shared"
  const [copied, setCopied] = React.useState(false)
  const url = tourbookShareUrl(tourbook.id)
  const copy = () => {
    void navigator.clipboard?.writeText(url)
    setCopied(true)
  }
  return (
    <Card className="gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold text-foreground">Sharing</h2>
          <p className="text-xs text-muted-foreground">Anyone with the link can view this tourbook.</p>
        </div>
        <Field orientation="horizontal" className="w-auto items-center">
          <Switch id="tb-shared" checked={shared} onCheckedChange={onToggle} />
          <FieldLabel htmlFor="tb-shared">Shared</FieldLabel>
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor="tb-link">Tourbook link</FieldLabel>
        <div className="flex items-center gap-2">
          <Input id="tb-link" readOnly value={url} disabled={!shared} />
          <Button variant="outline" disabled={!shared} onClick={copy}><Copy className="h-3.5 w-3.5" />{copied ? "Copied" : "Copy link"}</Button>
        </div>
        <FieldDescription>{shared ? "Views are tracked in analytics." : "Turn on sharing to get a link."}</FieldDescription>
      </Field>
    </Card>
  )
}

function TourbookDetail({ tourbook, onOpenListing, onOpenAnalytics, onUpdate }: {
  tourbook: MarketTourbook
  onOpenListing: (id: string) => void
  onOpenAnalytics: () => void
  onUpdate: (patch: Partial<MarketTourbook>) => void
}) {
  const [addOpen, setAddOpen] = React.useState(false)
  const [lookOpen, setLookOpen] = React.useState(false)
  const listings = React.useMemo(
    () => tourbook.listingIds.map(id => getListing(id)).filter((l): l is MarketListing => !!l),
    [tourbook.listingIds],
  )

  const columns = React.useMemo<ColumnDef<MarketListing>[]>(() => [
    {
      id: "building", accessorFn: l => l.buildingName, header: textHeader("Building"), size: 200,
      cell: ({ row }) => <span className="block whitespace-normal font-medium text-foreground">{row.original.buildingName}</span>,
      meta: { label: "Building" },
    },
    {
      id: "listing", accessorFn: l => l.name, header: textHeader("Listing"), size: 200,
      cell: ({ row }) => <span className="whitespace-nowrap">{row.original.name}</span>,
      meta: { label: "Listing" },
    },
    {
      id: "status", accessorFn: l => LISTING_STATUS_LABEL[l.status], header: textHeader("Status"), size: 136,
      cell: ({ row }) => <Badge variant={LISTING_STATUS_TONE[row.original.status]}>{LISTING_STATUS_LABEL[row.original.status]}</Badge>,
      meta: { label: "Status" },
    },
    {
      id: "size", accessorFn: l => l.sizeSf, header: numHeader("Size"), size: 104,
      cell: ({ row }) => <NumCell><span className="whitespace-nowrap font-medium">{fmtSf(row.original.sizeSf)}</span></NumCell>,
      meta: { label: "Size" },
    },
    {
      id: "rent", accessorFn: l => l.askingRent ?? 0, header: numHeader("Asking rent"), size: 128,
      cell: ({ row }) => <NumCell>{row.original.askingRent != null ? <span className="whitespace-nowrap">{`$${row.original.askingRent.toFixed(2)}/sf`}</span> : <Dash />}</NumCell>,
      meta: { label: "Asking rent" },
    },
    {
      id: "availability", accessorFn: l => l.availability, header: textHeader("Availability"), size: 144,
      cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground">{row.original.availabilityLabel}</span>,
      meta: { label: "Availability" },
    },
    {
      id: "actions", header: () => null, enableSorting: false, enableHiding: false, size: 56,
      cell: ({ row }) => (
        <div className="flex justify-end" onClick={e => e.stopPropagation()}>
          <Tooltip>
            <TooltipTrigger render={<Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-foreground" aria-label={`Remove ${row.original.name} from tourbook`} onClick={() => onUpdate({ listingIds: tourbook.listingIds.filter(id => id !== row.original.id) })} />}>
              <Trash2 className="h-3.5 w-3.5" />
            </TooltipTrigger>
            <TooltipContent>Remove from tourbook</TooltipContent>
          </Tooltip>
        </div>
      ),
    },
  ], [tourbook.listingIds, onUpdate])

  const kpis = [
    { label: "Listings", value: String(listings.length) },
    { label: "Total size", value: fmtSf(totalSf(tourbook)) },
    { label: "Views", value: String(tourbook.views) },
    { label: "Status", value: STATUS_LABEL[tourbook.status], subtitle: `Updated ${fmtDate(tourbook.updatedAt)}` },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHeader data={{ type: "simple", title: tourbook.name, subtitle: `Created by ${tourbook.createdBy} on ${fmtDate(tourbook.createdAt)}` }} />
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setLookOpen(true)}><Palette className="h-3.5 w-3.5" />Look and feel</Button>
          <Button variant="outline" onClick={onOpenAnalytics}><BarChart3 className="h-3.5 w-3.5" />Analytics</Button>
          <Button onClick={() => onUpdate({ status: "shared" })}><Share2 className="h-3.5 w-3.5" />Share</Button>
        </div>
      </div>

      <KpiBar kpis={kpis} />
      <ShareCard tourbook={tourbook} onToggle={shared => onUpdate({ status: shared ? "shared" : "not_shared" })} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">Listings in this tourbook</h2>
        <Button variant="outline" onClick={() => setAddOpen(true)}><Plus className="h-3.5 w-3.5" />Add listings</Button>
      </div>
      {listings.length === 0 ? (
        <Empty className={cardBase}>
          <EmptyHeader>
            <EmptyTitle>No listings yet</EmptyTitle>
            <EmptyDescription>Add listings to build this tourbook.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className={cn(cardBase, "min-w-0")}>
          <DataTable
            data={{
              columns,
              rows: listings,
              getRowId: l => l.id,
              initialSorting: [{ id: "building", desc: false }],
              ...PAGE_OPTIONS,
              emptyMessage: "No listings in this tourbook.",
              features: { columnResizing: true, globalFilter: false, columnFilters: false, columnOrdering: false, rowSelection: false },
            }}
            onRowClick={l => onOpenListing(l.id)}
            getRowLabel={l => `Open ${l.name} at ${l.buildingName}`}
          />
        </div>
      )}

      <AddListingsDialog open={addOpen} onOpenChange={setAddOpen} existing={tourbook.listingIds} onAdd={ids => onUpdate({ listingIds: [...tourbook.listingIds, ...ids] })} />
      <LookAndFeelSheet open={lookOpen} onOpenChange={setLookOpen} />
    </div>
  )
}

// ── Tourbook analytics ────────────────────────────────────────────────────────

const VIEWS_CONFIG = { views: { label: "Views", color: "var(--chart-1)" } } satisfies ChartConfig
const CHART_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 }
const CHART_RADIUS: [number, number, number, number] = [4, 4, 0, 0]

interface ListingEngagement { listing: MarketListing; views: number; clicks: number }

function TourbookAnalytics({ tourbook, onOpenListing }: { tourbook: MarketTourbook; onOpenListing: (id: string) => void }) {
  const stats = React.useMemo(() => getTourbookAnalytics(tourbook), [tourbook])
  const [emailFreq, setEmailFreq] = React.useState("never")
  const rows = React.useMemo<ListingEngagement[]>(
    () => stats.perListing.flatMap(p => { const listing = getListing(p.listingId); return listing ? [{ listing, views: p.views, clicks: p.clicks }] : [] }),
    [stats],
  )

  const columns = React.useMemo<ColumnDef<ListingEngagement>[]>(() => [
    {
      id: "listing", accessorFn: r => `${r.listing.buildingName} ${r.listing.name}`, header: textHeader("Listing"), size: 320,
      cell: ({ row }) => (
        <span className="block whitespace-normal">
          <span className="font-medium text-foreground">{row.original.listing.buildingName}</span>
          <span className="block text-xs text-muted-foreground">{row.original.listing.name}</span>
        </span>
      ),
      meta: { label: "Listing" },
    },
    {
      id: "views", accessorFn: r => r.views, header: numHeader("Views"), size: 104,
      cell: ({ row }) => <NumCell>{row.original.views > 0 ? row.original.views : <Dash />}</NumCell>,
      meta: { label: "Views" },
    },
    {
      id: "clicks", accessorFn: r => r.clicks, header: numHeader("Clicks"), size: 104,
      cell: ({ row }) => <NumCell>{row.original.clicks > 0 ? row.original.clicks : <Dash />}</NumCell>,
      meta: { label: "Clicks" },
    },
  ], [])

  const kpis = [
    { label: "Views", value: String(stats.views) },
    { label: "Unique viewers", value: String(stats.uniqueViewers) },
    { label: "Avg. time spent", value: stats.avgMinutes ? `${stats.avgMinutes} min` : "0 min" },
    { label: "Listing clicks", value: String(stats.listingClicks) },
    { label: "Inquiries", value: String(stats.inquiries) },
  ]

  return (
    <div className="space-y-4">
      <PageHeader data={{ type: "simple", title: "Tourbook analytics", subtitle: tourbook.name }} />
      <KpiBar kpis={kpis} />

      <section className={cn(cardBase, "flex flex-col gap-3")}>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">Views by day</h2>
          <span className="text-xs text-muted-foreground">Last 14 days</span>
        </div>
        {stats.views === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No views yet</EmptyTitle>
              <EmptyDescription>Share this tourbook to start tracking engagement.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ChartContainer config={VIEWS_CONFIG} className="aspect-auto h-48 w-full">
            <BarChart data={stats.daily} margin={CHART_MARGIN}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={6} />
              <YAxis allowDecimals={false} width={32} tickLine={false} axisLine={false} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
              <Bar dataKey="views" fill="var(--color-views)" radius={CHART_RADIUS} maxBarSize={36} />
            </BarChart>
          </ChartContainer>
        )}
      </section>

      <h2 className="text-sm font-semibold text-foreground">Engagement by listing</h2>
      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          data={{
            columns,
            rows,
            getRowId: r => r.listing.id,
            initialSorting: [{ id: "views", desc: true }],
            ...PAGE_OPTIONS,
            emptyMessage: "No listings in this tourbook.",
            features: { columnResizing: false, globalFilter: false, columnFilters: false, columnOrdering: false, rowSelection: false },
          }}
          onRowClick={r => onOpenListing(r.listing.id)}
          getRowLabel={r => `Open ${r.listing.name} at ${r.listing.buildingName}`}
        />
      </div>

      <Card className="gap-3 p-4">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold text-foreground">Email notifications</h2>
          <p className="text-xs text-muted-foreground">How often you get tourbook analytics by email.</p>
        </div>
        <ToggleGroup type="single" value={emailFreq} onValueChange={v => { if (typeof v === "string" && v) setEmailFreq(v) }} variant="outline" size="sm" aria-label="Tourbook analytics email frequency">
          <ToggleGroupItem value="never">Never</ToggleGroupItem>
          <ToggleGroupItem value="daily">Daily</ToggleGroupItem>
        </ToggleGroup>
      </Card>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

type View = { kind: "list" } | { kind: "detail"; id: string } | { kind: "analytics"; id: string }

export function MarketTourbooksPage({ onOpenListing }: { onOpenListing: (id: string) => void }) {
  const [tourbooks, setTourbooks] = React.useState<MarketTourbook[]>(MARKET_TOURBOOKS)
  const [view, setView] = React.useState<View>({ kind: "list" })
  const current = view.kind === "list" ? undefined : tourbooks.find(t => t.id === view.id)

  const goList = React.useCallback(() => setView({ kind: "list" }), [])
  const open = React.useCallback((id: string) => setView({ kind: "detail", id }), [])
  const openAnalytics = React.useCallback((id: string) => setView({ kind: "analytics", id }), [])

  const create = React.useCallback((name: string) => {
    const today = "2026-12-18"
    const id = `tb_${Date.now()}`
    setTourbooks(prev => [...prev, { id, name, listingIds: [], createdAt: today, updatedAt: today, status: "not_shared", views: 0, createdBy: "Alex Morgan" }])
    setView({ kind: "detail", id })
  }, [])
  const remove = React.useCallback((id: string) => setTourbooks(prev => prev.filter(t => t.id !== id)), [])
  const update = React.useCallback((id: string, patch: Partial<MarketTourbook>) => {
    setTourbooks(prev => prev.map(t => (t.id === id ? { ...t, ...patch, updatedAt: "2026-12-18" } : t)))
  }, [])

  const crumbs = [
    { label: "My tourbooks", onClick: goList },
    ...(current ? [{ label: current.name, onClick: view.kind === "analytics" ? () => open(current.id) : undefined }] : []),
    ...(current && view.kind === "analytics" ? [{ label: "Analytics" }] : []),
  ]

  return (
    <div className="space-y-4">
      <PageBreadcrumb crumbs={[{ label: "Market", onClick: goList }, ...crumbs]} />
      {view.kind === "list" || !current ? (
        <TourbookList tourbooks={tourbooks} onOpen={open} onOpenAnalytics={openAnalytics} onCreate={create} onDelete={remove} />
      ) : view.kind === "detail" ? (
        <TourbookDetail
          tourbook={current}
          onOpenListing={onOpenListing}
          onOpenAnalytics={() => openAnalytics(current.id)}
          onUpdate={patch => update(current.id, patch)}
        />
      ) : (
        <TourbookAnalytics tourbook={current} onOpenListing={onOpenListing} />
      )}
    </div>
  )
}
