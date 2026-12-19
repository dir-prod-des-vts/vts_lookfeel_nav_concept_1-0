import * as React from "react"
import { toast } from "sonner"
import { Bar, ComposedChart, CartesianGrid, Line, XAxis, YAxis } from "recharts"
import {
  AlertCircle, Box, ChevronDown, Download, ExternalLink, Image as ImageIcon, Info, LayoutTemplate,
  Link2, Mail, Maximize2, Pencil, Play, Plus, Share2, TrainFront, X,
} from "lucide-react"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import {
  MARKET_CONTACTS, MARKET_LISTINGS, MARKET_TOURBOOKS, getContact,
  type MarketListing, type MarketTourbook,
} from "@/lib/market-data"
import {
  ARCHIVED_SPACE_IDS, BUILDING_PHOTO, CHANNEL_SERIES, CHANNEL_TYPES, CHART_RANGES, ENGAGEMENT_SERIES,
  LEASING_SHARES_SERIES, LINK_FORMATS, LISTABLE_SPACE_TYPES, LISTINGS_AS_OF, SPACE_CONDITIONS,
  SUBMARKET_BY_BUILDING, channelData, engagementData, rangeIsWeekly,
  type ChartPoint, type ChartRange, type ChartSeries,
} from "@/lib/market-listings-data"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback, AvatarGroup, AvatarImage } from "@/components/ui/avatar"
import { Badge, type BadgeTone } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Checkbox } from "@/components/ui/checkbox"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { FilterMenu, type FilterMenuData, type FilterMenuDateRange, type FilterMenuRange, type FilterMenuValue } from "@/components/blocks/filter-menu"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import type { Table as TanTable } from "@tanstack/react-table"

// ── Types and helpers ─────────────────────────────────────────────────────────

type StatusFilter = "on_market" | "pending" | "unlisted"
type ThumbMode = "photo" | "floorplan"

type ListingRow = MarketListing & { submarket: string; archived: boolean }

type Overlay =
  | { kind: "personal"; listings: ListingRow[]; reset?: () => void }
  | { kind: "channel"; listings: ListingRow[]; reset?: () => void }
  | { kind: "email"; listings: ListingRow[]; reset?: () => void }
  | { kind: "initiate"; listing: ListingRow }
  | { kind: "edit"; listing: ListingRow }
  | { kind: "floorplan"; listing: ListingRow }
  | { kind: "spacetype"; listing: ListingRow }

const SEARCH_ID = "_search"
const SIZE_MAX = 40000

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "on_market", label: "On market" },
  { value: "pending", label: "Pending" },
  { value: "unlisted", label: "Unlisted" },
]

const STATUS_LABEL: Record<MarketListing["status"], string> = {
  on_market: "On market", ready_for_approval: "Needs review", unlisted: "Unlisted", off_market: "Off market",
}
const STATUS_TONE: Record<MarketListing["status"], BadgeTone> = {
  on_market: "success", ready_for_approval: "warning", unlisted: "neutral", off_market: "neutral",
}

const fmtSf = (n: number) => `${n.toLocaleString("en-US")} SF`

function timeInStatus(days: number): string {
  if (days < 1) return "5 hours"
  return days === 1 ? "1 day" : `${days} days`
}

function initials(name: string): string {
  return name.split(" ").map(p => p[0]).join("").slice(0, 2).toUpperCase()
}

const listingLink = (l: ListingRow, content: string = "listing", source?: string) =>
  `https://example.com/listings/${l.id}${content === "listing" ? "" : `/${content}`}${source ? `?source=${source}` : ""}`

function Dash() {
  return <span className="text-muted-foreground/40">—</span>
}

function textHeader(title: string): ColumnDef<ListingRow>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}

function numHeader(title: string): ColumnDef<ListingRow>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className="justify-end" />
}

function groupByBuilding(listings: ListingRow[]): { buildingId: string; name: string; place: string; items: ListingRow[] }[] {
  const map = new Map<string, ListingRow[]>()
  for (const l of listings) map.set(l.buildingId, [...(map.get(l.buildingId) ?? []), l])
  return [...map.entries()].map(([buildingId, items]) => ({
    buildingId, name: items[0].buildingName, place: `${items[0].market} | ${items[0].submarket}`, items,
  }))
}

// ── Cells ─────────────────────────────────────────────────────────────────────

function ThumbnailCell({ row, mode, onOpenFloorPlan }: { row: ListingRow; mode: ThumbMode; onOpenFloorPlan: (l: ListingRow) => void }) {
  if (mode === "floorplan") {
    if (!row.hasFloorPlan) {
      return (
        <Tooltip>
          <TooltipTrigger render={<span className="inline-flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground" tabIndex={0} />}>
            <LayoutTemplate className="size-5" />
          </TooltipTrigger>
          <TooltipContent>Listing is missing a floor plan</TooltipContent>
        </Tooltip>
      )
    }
    return (
      <HoverCard>
        <HoverCardTrigger render={<Button variant="outline" size="icon" className="size-12 shrink-0" aria-label={`Floor plan of ${row.buildingName}`} onClick={e => { e.stopPropagation(); onOpenFloorPlan(row) }} />}>
          <LayoutTemplate className="size-5" />
        </HoverCardTrigger>
        <HoverCardContent className="w-56" side="right">
          <div className="flex flex-col items-center gap-2">
            <LayoutTemplate className="size-16 text-muted-foreground" />
            <Button variant="outline" size="sm" onClick={e => { e.stopPropagation(); onOpenFloorPlan(row) }}>
              <Maximize2 />Expand floor plan
            </Button>
          </div>
        </HoverCardContent>
      </HoverCard>
    )
  }
  return (
    <Avatar className="size-12 rounded-lg after:rounded-lg">
      <AvatarImage className="rounded-lg" src={BUILDING_PHOTO[row.buildingId]} alt={row.buildingName} />
      <AvatarFallback className="rounded-lg"><ImageIcon className="size-5" /></AvatarFallback>
    </Avatar>
  )
}

function DataIssueIcon({ onOpenListing, id }: { onOpenListing: (id: string) => void; id: string }) {
  return (
    <HoverCard>
      <HoverCardTrigger render={<span className="inline-flex text-destructive" tabIndex={0} aria-label="Data issue" onClick={e => e.stopPropagation()} />}>
        <AlertCircle className="size-3.5" />
      </HoverCardTrigger>
      <HoverCardContent>
        <p className="text-sm">
          There is a data issue with this listing that can be resolved on the{" "}
          <Button variant="link" className="h-auto p-0" onClick={e => { e.stopPropagation(); onOpenListing(id) }}>listing profile.</Button>
        </p>
      </HoverCardContent>
    </HoverCard>
  )
}

function SizeCell({ row }: { row: ListingRow }) {
  return (
    <div className="flex flex-col items-end text-right tabular-nums">
      <span className="font-medium whitespace-nowrap">{row.sizeSf ? fmtSf(row.sizeSf) : <Dash />}</span>
      <span className="text-xs text-muted-foreground whitespace-nowrap">
        {row.minimumDivisibleSf} - {fmtSf(row.maximumContiguousSf)}
      </span>
    </div>
  )
}

function MediaCell({ row }: { row: ListingRow }) {
  const items = [
    { icon: ImageIcon, on: row.photoCount > 0, tip: `${row.photoCount} ${row.photoCount === 1 ? "photo" : "photos"}` },
    { icon: Play, on: row.hasVideo, tip: row.hasVideo ? "1 video" : "0 videos" },
    { icon: Box, on: row.has3dTour, tip: row.has3dTour ? "1 3D tour" : "0 3D tours" },
  ]
  return (
    <div className="flex items-center gap-2">
      {items.map(({ icon: Icon, on, tip }) => (
        <Tooltip key={tip}>
          <TooltipTrigger render={<span className={cn("inline-flex", on ? "text-primary" : "text-muted-foreground/40")} tabIndex={0} />}>
            <Icon className="size-4" />
          </TooltipTrigger>
          <TooltipContent>{tip}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

function ContactsCell({ ids }: { ids: string[] }) {
  return (
    <AvatarGroup>
      {ids.map(id => {
        const c = getContact(id)
        return (
          <Tooltip key={id}>
            <TooltipTrigger render={<Avatar size="sm" />}>
              <AvatarFallback>{initials(c?.name ?? "?")}</AvatarFallback>
            </TooltipTrigger>
            <TooltipContent>{c?.name}</TooltipContent>
          </Tooltip>
        )
      })}
    </AvatarGroup>
  )
}

// ── Row actions ───────────────────────────────────────────────────────────────

type ShareKind = "personal" | "email" | "channel"

function ShareMenuItems({ onPick, disabledReason }: { onPick: (k: ShareKind) => void; disabledReason?: string }) {
  const items: { kind: ShareKind; label: string; description: string; off: string }[] = [
    { kind: "personal", label: "Personal link", description: "Share listings via a flexible use-anywhere link and track specific performance.", off: "Personal links can only be created for on-market listings" },
    { kind: "email", label: "Email", description: "Share listings via our pre-made VTS email template and track specific performance.", off: "" },
    { kind: "channel", label: "Channel-tracking link", description: "Link to listings or content in your marketing channels and track channel performance.", off: "Channel-tracking links are only available for on-market listings" },
  ]
  return (
    <>
      {items.map(i => {
        const off = i.kind !== "email" && !!disabledReason
        return (
          <DropdownMenuItem key={i.kind} disabled={off} className="flex-col items-start gap-0.5" onClick={() => onPick(i.kind)}>
            <span className="font-medium">{i.label}</span>
            <span className="text-xs text-muted-foreground">{off ? i.off : i.description}</span>
          </DropdownMenuItem>
        )
      })}
    </>
  )
}

function RowActions({ row, status, onShare, onEdit, onInitiate }: {
  row: ListingRow
  status: StatusFilter
  onShare: (k: ShareKind, l: ListingRow) => void
  onEdit: (l: ListingRow) => void
  onInitiate: (l: ListingRow) => void
}) {
  const editable = row.status === "ready_for_approval" || row.status === "on_market" || row.status === "off_market"
  const canList = row.listableOnMarket && (row.status === "unlisted" || row.status === "off_market")
  return (
    <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
      {status === "on_market" && (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="sm" aria-label={`Share ${row.buildingName} ${row.name}`} />}>
            <Share2 />Share<ChevronDown />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <ShareMenuItems onPick={k => onShare(k, row)} />
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {canList && (
        <Button variant="outline" size="sm" onClick={() => onInitiate(row)}><Plus />List on market</Button>
      )}
      {editable && (
        <Tooltip>
          <TooltipTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Edit listing" onClick={() => onEdit(row)} />}>
            <Pencil />
          </TooltipTrigger>
          <TooltipContent>Edit listing</TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}

// ── Bulk actions ──────────────────────────────────────────────────────────────

function BulkBar({ table, onShare, tourbookButton }: {
  table: TanTable<ListingRow>
  onShare: (k: ShareKind, listings: ListingRow[], reset: () => void) => void
  tourbookButton: (listings: ListingRow[], reset: () => void) => React.ReactNode
}) {
  const selected = table.getSelectedRowModel().rows.map(r => r.original)
  const reset = () => table.resetRowSelection()
  if (selected.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Tooltip>
          <TooltipTrigger render={<span tabIndex={0} />}>
            <Button variant="outline" size="sm" disabled><Share2 />Share</Button>
          </TooltipTrigger>
          <TooltipContent>Select listings to share.</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger render={<span tabIndex={0} />}>
            <Button variant="outline" size="sm" disabled><TrainFront />Add to tourbook</Button>
          </TooltipTrigger>
          <TooltipContent>Add listings to tourbook</TooltipContent>
        </Tooltip>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="sm" className="gap-1.5" onClick={reset}>
        {selected.length} selected<X className="text-muted-foreground" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
          <Share2 />Share<ChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          <ShareMenuItems onPick={k => onShare(k, selected, reset)} />
        </DropdownMenuContent>
      </DropdownMenu>
      {tourbookButton(selected, reset)}
    </div>
  )
}

// ── Add to tourbook popover ───────────────────────────────────────────────────

function TourbookPopover({ listings, tourbooks, setTourbooks, onDone }: {
  listings: ListingRow[]
  tourbooks: MarketTourbook[]
  setTourbooks: React.Dispatch<React.SetStateAction<MarketTourbook[]>>
  onDone: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const [mode, setMode] = React.useState<"list" | "create" | "info">(tourbooks.length ? "list" : "create")
  const [name, setName] = React.useState("")
  const [error, setError] = React.useState("")
  const ids = listings.map(l => l.id)
  const plural = ids.length > 1

  function toggle(tb: MarketTourbook) {
    const inCount = ids.filter(id => tb.listingIds.includes(id)).length
    const all = inCount === ids.length
    setTourbooks(prev => prev.map(t => t.id !== tb.id ? t : {
      ...t, listingIds: all ? t.listingIds.filter(id => !ids.includes(id)) : [...new Set([...t.listingIds, ...ids])],
    }))
    toast(all ? (plural ? "Listings removed from tourbook" : "Listing removed from tourbook") : (plural ? "Listings added successfully" : "Listing added successfully"), all ? undefined : { description: "View in My tourbooks" })
  }

  function create() {
    const trimmed = name.trim()
    if (!trimmed) { setError("Please provide a tourbook name"); return }
    if (trimmed.length > 90) { setError("Title cannot be more than 90 characters"); return }
    const now = LISTINGS_AS_OF
    setTourbooks(prev => [{ id: `tb_new_${prev.length}`, name: trimmed, listingIds: ids, createdAt: now, updatedAt: now, status: "not_shared", views: 0, createdBy: "You" }, ...prev])
    toast("New tourbook created", { description: "View your new tourbook" })
    setName(""); setError(""); setMode("list"); setOpen(false); onDone()
  }

  return (
    <Popover open={open} onOpenChange={o => { setOpen(o); if (o) setMode(tourbooks.length ? "list" : "create") }}>
      <PopoverTrigger render={<Button variant="outline" size="sm" />}>
        <TrainFront />Add to tourbook
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        {mode === "list" && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">Add to tourbook</h3>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon-sm" aria-label="Create a tourbook" onClick={() => setMode("create")}><Plus /></Button>
                <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={() => setOpen(false)}><X /></Button>
              </div>
            </div>
            <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
              {tourbooks.map(tb => {
                const already = listings.filter(l => tb.listingIds.includes(l.id))
                const all = already.length === ids.length
                const some = already.length > 0 && !all
                return (
                  <li key={tb.id}>
                    <Card size="sm" className="gap-1 py-2">
                      <CardContent className="flex items-center gap-2">
                        <Checkbox checked={all} indeterminate={some} onCheckedChange={() => toggle(tb)} aria-label={`Add to ${tb.name}`} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{tb.name}</p>
                          {some && (
                            <Popover>
                              <PopoverTrigger render={<Button variant="link" size="xs" className="h-auto p-0" />}>
                                {already.length} {already.length === 1 ? "listing" : "listings"}
                              </PopoverTrigger>
                              <PopoverContent className="w-64">
                                <ul className="flex flex-col gap-1 text-xs">
                                  {already.map(l => <li key={l.id}>{l.buildingName}, {l.name}</li>)}
                                </ul>
                                <p className="mt-2 text-xs text-muted-foreground">{already.length === 1 ? "is already in this tourbook" : "are already in this tourbook"}</p>
                              </PopoverContent>
                            </Popover>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
        {mode === "create" && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">Add to tourbook</h3>
              <Button variant="ghost" size="icon-sm" aria-label="What are tourbooks?" onClick={() => setMode("info")}><Info /></Button>
            </div>
            <div className="flex flex-col items-center gap-2 py-2">
              <TrainFront className="size-10 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">Create a tourbook</p>
            </div>
            <Field data-invalid={!!error || undefined}>
              <FieldLabel htmlFor="tourbook-name">Name your tourbook</FieldLabel>
              <Input id="tourbook-name" value={name} aria-invalid={!!error} onChange={e => { setName(e.target.value); setError("") }} />
              {error && <FieldDescription className="text-destructive">{error}</FieldDescription>}
            </Field>
            <div className="flex justify-end gap-2">
              {tourbooks.length > 0 && <Button variant="outline" size="sm" onClick={() => setMode("list")}>Back</Button>}
              <Button size="sm" onClick={create}>Create</Button>
            </div>
          </div>
        )}
        {mode === "info" && (
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-foreground">What are tourbooks?</h3>
            <p className="text-sm text-muted-foreground">
              A tourbook allows you to collect a set of listings that meet your client's needs, customize the look and feel, and share information in minutes, including video and virtual walkthroughs they can tour remotely.
            </p>
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setMode(tourbooks.length ? "list" : "create")}>Back</Button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

// ── Source tracking and share dialogs ─────────────────────────────────────────

function CopyLinkButton({ label, copied, onCopy, disabled }: { label: string; copied: boolean; onCopy: () => void; disabled?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="ghost" size="icon-sm" disabled={disabled} aria-label={label} onClick={onCopy} />}>
        <Link2 className={disabled ? "text-muted-foreground" : undefined} />
      </TooltipTrigger>
      <TooltipContent>{copied ? "Copied!" : label}</TooltipContent>
    </Tooltip>
  )
}

function BuildingLinkCards({ listings, renderRow }: { listings: ListingRow[]; renderRow: (l: ListingRow) => React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      {groupByBuilding(listings).map(g => (
        <Card key={g.buildingId} size="sm" className="gap-2">
          <CardHeader>
            <CardTitle>{g.name}</CardTitle>
            <p className="text-xs text-muted-foreground">{g.place}</p>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2">
              {g.items.map(l => (
                <li key={l.id} className="flex items-center gap-2">
                  <Avatar className="size-8 rounded-md after:rounded-md">
                    <AvatarImage className="rounded-md" src={BUILDING_PHOTO[l.buildingId]} alt="" />
                    <AvatarFallback className="rounded-md"><ImageIcon className="size-4" /></AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground">{l.name}</span>
                  {renderRow(l)}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function useCopied() {
  const [copied, setCopied] = React.useState<string | null>(null)
  const copy = React.useCallback((key: string, text: string, message?: string) => {
    void navigator.clipboard?.writeText(text).catch(() => undefined)
    setCopied(key)
    if (message) toast(message)
    window.setTimeout(() => setCopied(c => (c === key ? null : c)), 700)
  }, [])
  return { copied, copy }
}

function PersonalLinksDialog({ listings, onClose }: { listings: ListingRow[]; onClose: () => void }) {
  const [requirement, setRequirement] = React.useState("")
  const [contacts, setContacts] = React.useState<string[]>([])
  const [format, setFormat] = React.useState("formatted")
  const [confirmClose, setConfirmClose] = React.useState(false)
  const { copied, copy } = useCopied()
  const valid = requirement.trim().length > 0
  const dirty = valid || contacts.length > 0

  React.useEffect(() => {
    void navigator.clipboard?.writeText(listings.map(l => listingLink(l, "listing", "personal")).join("\n")).catch(() => undefined)
    toast("All links copied to clipboard!")
  }, [listings])

  const copyAll = () => copy("all", listings.map(l => listingLink(l, "listing", "personal")).join("\n"), "All links copied to clipboard!")
  const save = () => { toast(`Successfully saved personal link share`); onClose() }
  const tryClose = () => (dirty ? setConfirmClose(true) : onClose())

  return (
    <>
      <Dialog open onOpenChange={o => { if (!o) tryClose() }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Create personal links</DialogTitle>
            <DialogDescription>
              Personal links are unique listing links with built-in engagement tracking. You can view your results in My shares.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Tracking details</h3>
                <p className="text-xs text-muted-foreground">The information below is for your own tracking only. Your recipients won't see this information.</p>
              </div>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="requirement-info">Requirement info</FieldLabel>
                  <Input id="requirement-info" value={requirement} placeholder="Example: 10k sf in Midtown" onChange={e => setRequirement(e.target.value)} />
                  <FieldDescription>We need this to identify your share for tracking.</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel>Shared with</FieldLabel>
                  <Popover>
                    <PopoverTrigger render={<Button variant="outline" className="justify-between" />}>
                      {contacts.length ? contacts.map(id => getContact(id)?.name).join(", ") : "Select contacts"}
                      <ChevronDown />
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-64">
                      <ul className="flex flex-col gap-2">
                        {MARKET_CONTACTS.map(c => (
                          <li key={c.id}>
                            <Field orientation="horizontal">
                              <Checkbox id={`share-${c.id}`} checked={contacts.includes(c.id)}
                                onCheckedChange={on => setContacts(prev => (on ? [...prev, c.id] : prev.filter(x => x !== c.id)))} />
                              <FieldLabel htmlFor={`share-${c.id}`}>{c.name}</FieldLabel>
                            </Field>
                          </li>
                        ))}
                      </ul>
                    </PopoverContent>
                  </Popover>
                </Field>
              </FieldGroup>
            </div>
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">Copy links below to share your listings.</p>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <Field className="w-56">
                  <FieldLabel>Content</FieldLabel>
                  <Select items={LINK_FORMATS.map(f => ({ value: f.id, label: f.label }))} value={format} onValueChange={v => v && setFormat(v as string)}>
                    <SelectTrigger className="w-full" aria-label="Link format"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {LINK_FORMATS.map(f => (
                        <SelectItem key={f.id} value={f.id}>
                          <span className="flex flex-col"><span>{f.label}</span><span className="text-xs text-muted-foreground">{f.description}</span></span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Tooltip>
                  <TooltipTrigger render={<span tabIndex={valid ? undefined : 0} />}>
                    <Button variant="outline" disabled={!valid} onClick={copyAll}><Link2 />Copy all links</Button>
                  </TooltipTrigger>
                  {!valid && <TooltipContent>Please add required tracking info before sharing links.</TooltipContent>}
                </Tooltip>
              </div>
              <BuildingLinkCards listings={listings} renderRow={l => (
                <CopyLinkButton label="Copy listing link" copied={copied === l.id} disabled={!valid}
                  onCopy={() => copy(l.id, listingLink(l, "listing", "personal"))} />
              )} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={!valid} onClick={() => { toast("New deal form opened"); onClose() }}>{dirty ? "Save and create deal" : "Create deal"}</Button>
            <Button disabled={!dirty || !valid} onClick={save}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={confirmClose} onOpenChange={setConfirmClose}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes to tracking details?</AlertDialogTitle>
            <AlertDialogDescription>Your links will still be sharable and trackable.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={onClose}>Discard</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (valid) save(); else setConfirmClose(false) }}>{valid ? "Save changes" : "Continue editing"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function ChannelLinksDialog({ listings, onClose, onPersonal }: { listings: ListingRow[]; onClose: () => void; onPersonal: () => void }) {
  const [channel, setChannel] = React.useState("Website")
  const [content, setContent] = React.useState("listing")
  const { copied, copy } = useCopied()
  const hasVideo = listings.some(l => l.hasVideo)
  const hasTour = listings.some(l => l.has3dTour)
  const source = channel.toLowerCase().replace(/\s+/g, "-")
  const available = (l: ListingRow) => content === "listing" || (content === "video" && l.hasVideo) || (content === "3d-tour" && l.has3dTour)
  const unavailableTip = content === "video" ? "Video is not available for this listing." : "3D tour is not available for this listing."
  const rowLabel = content === "video" ? "Copy video link" : content === "3d-tour" ? "Copy 3D tour link" : "Copy listing link"
  const typeLabel = content === "video" ? "Video" : content === "3d-tour" ? "3D tour" : "Listing"

  function downloadCsv() {
    const rows = [["Building:", "Listing:", "Link Type:", "Source:", "Link:"], ...listings.filter(available).map(l => [l.buildingName, l.name, typeLabel, channel, listingLink(l, content, source)])]
    const csv = rows.map(r => r.map(c => `"${c}"`).join(",")).join("\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
    const a = document.createElement("a")
    a.href = url; a.download = "channel-tracking-links.csv"; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Dialog open onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Channel-tracking links</DialogTitle>
          <DialogDescription>
            Channel-tracking links allow you to track listing activity back to a specific referring medium, like a brochure or a marketing email. Analytics can be viewed in the listing engagement by channel chart.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <h3 className="text-sm font-semibold text-foreground">Link settings</h3>
            <FieldGroup>
              <Field>
                <FieldLabel>Channel type</FieldLabel>
                <Select items={CHANNEL_TYPES.map(c => ({ value: c, label: c }))} value={channel} onValueChange={v => v && setChannel(v as string)}>
                  <SelectTrigger className="w-full" aria-label="Channel type"><SelectValue /></SelectTrigger>
                  <SelectContent>{CHANNEL_TYPES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel>Content</FieldLabel>
                <ToggleGroup type="single" value={content} onValueChange={v => { if (typeof v === "string" && v) setContent(v) }} className={FILTER_TAB_GROUP_CLS}>
                  <ToggleGroupItem value="listing" size="sm" className={FILTER_TAB_ITEM_CLS}>Listing</ToggleGroupItem>
                  {hasVideo && <ToggleGroupItem value="video" size="sm" className={FILTER_TAB_ITEM_CLS}>Video</ToggleGroupItem>}
                  {hasTour && <ToggleGroupItem value="3d-tour" size="sm" className={FILTER_TAB_ITEM_CLS}>3D tour</ToggleGroupItem>}
                </ToggleGroup>
              </Field>
            </FieldGroup>
            <p className="text-xs text-muted-foreground">
              Note: These links are not personal, and can be used by anyone on your team. To track activity back to yourself,{" "}
              <Button variant="link" className="h-auto p-0 text-xs" onClick={onPersonal}>create a personal link.</Button>
            </p>
          </div>
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">Copy links below to share.</p>
              <Button variant="ghost" size="sm" onClick={downloadCsv}><Download />Download .CSV</Button>
            </div>
            <BuildingLinkCards listings={listings} renderRow={l => {
              const ok = available(l)
              const btn = <CopyLinkButton label={rowLabel} copied={copied === l.id} disabled={!ok}
                onCopy={() => copy(l.id, listingLink(l, content, source), "Link copied to clipboard!")} />
              return ok ? btn : (
                <Tooltip>
                  <TooltipTrigger render={<span tabIndex={0} />}>{btn}</TooltipTrigger>
                  <TooltipContent>{unavailableTip}</TooltipContent>
                </Tooltip>
              )
            }} />
          </div>
        </div>
        <DialogFooter><Button onClick={onClose}>Done</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EmailShareDialog({ listings, onClose }: { listings: ListingRow[]; onClose: () => void }) {
  const [to, setTo] = React.useState("")
  const [subject, setSubject] = React.useState(listings.length === 1 ? `${listings[0].buildingName}, ${listings[0].name}` : `${listings.length} listings for your review`)
  const [message, setMessage] = React.useState("Hi,\n\nHere are the listings we discussed. Let me know which ones you would like to tour.")
  return (
    <Dialog open onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Share by email</DialogTitle>
          <DialogDescription>Share listings via our pre-made VTS email template and track specific performance.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="email-to">To</FieldLabel>
            <Input id="email-to" type="email" value={to} placeholder="name@example.com" onChange={e => setTo(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="email-subject">Subject</FieldLabel>
            <Input id="email-subject" value={subject} onChange={e => setSubject(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="email-message">Message</FieldLabel>
            <Textarea id="email-message" value={message} onChange={e => setMessage(e.target.value)} />
          </Field>
        </FieldGroup>
        <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
          {listings.map(l => <li key={l.id}>{l.buildingName}, {l.name}</li>)}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!to.trim()} onClick={() => { toast("Email sent"); onClose() }}><Mail />Send</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Listing dialogs ───────────────────────────────────────────────────────────

function InitiateListingDialog({ listing, onClose, onSubmit }: { listing: ListingRow; onClose: () => void; onSubmit: () => void }) {
  const [rent, setRent] = React.useState(listing.askingRent ? String(listing.askingRent) : "")
  return (
    <Dialog open onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>List on market</DialogTitle>
          <DialogDescription>{listing.buildingName}, {listing.name}</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="init-size">Listing size (SF)</FieldLabel>
            <Input id="init-size" defaultValue={listing.sizeSf} />
          </Field>
          <Field>
            <FieldLabel htmlFor="init-avail">Availability</FieldLabel>
            <Input id="init-avail" defaultValue={listing.availabilityLabel.replace("Avail. ", "")} />
          </Field>
          <Field>
            <FieldLabel htmlFor="init-rent">Asking rent ($/SF/yr)</FieldLabel>
            <Input id="init-rent" value={rent} onChange={e => setRent(e.target.value)} />
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => { toast("Listing submitted for review"); onSubmit(); onClose() }}>List on market</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EditListingDialog({ listing, onClose, onSave }: { listing: ListingRow; onClose: () => void; onSave: (patch: Partial<MarketListing>) => void }) {
  const [size, setSize] = React.useState(String(listing.sizeSf))
  const [composition, setComposition] = React.useState<string>(listing.floorComposition)
  const [condition, setCondition] = React.useState(listing.condition ?? "")
  const [rent, setRent] = React.useState(listing.askingRent ? String(listing.askingRent) : "")
  const conditions = [...new Set([...(listing.condition ? [listing.condition] : []), ...SPACE_CONDITIONS])]
  return (
    <Dialog open onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit listing</DialogTitle>
          <DialogDescription>{listing.buildingName}, {listing.name}</DialogDescription>
        </DialogHeader>
        <Alert>
          <Info />
          <AlertDescription>This form contains linked data. Changes to linked data will update space data in VTS.</AlertDescription>
        </Alert>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="edit-size">Listing size (SF)</FieldLabel>
            <Input id="edit-size" value={size} onChange={e => setSize(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel>Floor composition</FieldLabel>
            <Select items={[{ value: "entire", label: "Entire floor" }, { value: "partial", label: "Partial floor" }]} value={composition} onValueChange={v => v && setComposition(v as string)}>
              <SelectTrigger className="w-full" aria-label="Floor composition"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="entire">Entire floor</SelectItem>
                <SelectItem value="partial">Partial floor</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>Space condition</FieldLabel>
            <Select items={conditions.map(c => ({ value: c, label: c }))} value={condition || null} onValueChange={v => v && setCondition(v as string)}>
              <SelectTrigger className="w-full" aria-label="Space condition"><SelectValue placeholder="Select a condition" /></SelectTrigger>
              <SelectContent>{conditions.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="edit-rent">Asking rent ($/SF/yr)</FieldLabel>
            <Input id="edit-rent" value={rent} onChange={e => setRent(e.target.value)} />
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => {
            const n = Number(size.replace(/,/g, ""))
            onSave({
              sizeSf: Number.isFinite(n) && n > 0 ? n : listing.sizeSf,
              floorComposition: composition === "entire" ? "entire" : "partial",
              condition: condition || null,
              askingRent: rent ? Number(rent) : null,
            })
            toast("Successfully saved listing")
            onClose()
          }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function FloorPlanDialog({ listing, onClose }: { listing: ListingRow; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Floor plan</DialogTitle>
          <DialogDescription>{listing.buildingName}, {listing.name}</DialogDescription>
        </DialogHeader>
        <Empty role="img" aria-label={`Floor plan of ${listing.buildingName}`}>
          <EmptyHeader>
            <EmptyMedia variant="icon"><LayoutTemplate /></EmptyMedia>
            <EmptyTitle>Floor plan preview</EmptyTitle>
            <EmptyDescription>The floor plan image is not available in this prototype.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </DialogContent>
    </Dialog>
  )
}

function SpaceTypeDialog({ listing, onClose, onSave }: { listing: ListingRow; onClose: () => void; onSave: (type: MarketListing["spaceType"]) => void }) {
  const [type, setType] = React.useState<string>(listing.spaceType)
  return (
    <Dialog open onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Update space type</DialogTitle>
          <DialogDescription>Currently office, retail, medical office, industrial and flex spaces are supported for listings.</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel>Space type</FieldLabel>
          <Select items={LISTABLE_SPACE_TYPES.map(t => ({ value: t, label: t }))} value={type} onValueChange={v => v && setType(v as string)}>
            <SelectTrigger className="w-full" aria-label="Space type"><SelectValue /></SelectTrigger>
            <SelectContent>{LISTABLE_SPACE_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => { onSave(type as MarketListing["spaceType"]); toast("Space type updated"); onClose() }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Performance card ──────────────────────────────────────────────────────────

const DOT_CLASS: Record<string, string> = {
  "1-1": "bg-chart-1", "1-0.6": "bg-chart-1/60", "1-0.35": "bg-chart-1/35",
  "2-1": "bg-chart-2", "2-0.6": "bg-chart-2/60", "2-0.35": "bg-chart-2/35",
  "3-1": "bg-chart-3", "3-0.6": "bg-chart-3/60", "3-0.35": "bg-chart-3/35",
  "4-1": "bg-chart-4", "4-0.6": "bg-chart-4/60", "4-0.35": "bg-chart-4/35",
  "5-1": "bg-chart-5", "5-0.6": "bg-chart-5/60", "5-0.35": "bg-chart-5/35",
}

const CHART_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 }
const BAR_RADIUS: [number, number, number, number] = [0, 0, 0, 0]

function PerformanceCard({ scale }: { scale: number }) {
  const [range, setRange] = React.useState<ChartRange>("13w")
  const [view, setView] = React.useState<"engagement" | "channels">("engagement")
  const [hidden, setHidden] = React.useState<string[]>([])
  const series: ChartSeries[] = view === "engagement" ? ENGAGEMENT_SERIES : CHANNEL_SERIES
  const lineSeries = view === "engagement" ? LEASING_SHARES_SERIES : null

  const data = React.useMemo<ChartPoint[]>(() => {
    const raw = view === "engagement" ? engagementData(range) : channelData(range)
    return raw.map(p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === "number" ? Math.round(v * scale) : v])) as ChartPoint)
  }, [view, range, scale])

  const config = React.useMemo<ChartConfig>(
    () => Object.fromEntries([...series, ...(lineSeries ? [lineSeries] : [])].map(s => [s.key, { label: s.label, color: `var(--chart-${s.color})` }])),
    [series, lineSeries],
  )

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle><h3 className="text-base font-semibold">Listing engagement over time</h3></CardTitle>
        <Select items={CHART_RANGES.map(r => ({ value: r.id, label: r.label }))} value={range} onValueChange={v => v && setRange(v as ChartRange)}>
          <SelectTrigger className="w-44" aria-label="Time range"><SelectValue /></SelectTrigger>
          <SelectContent>{CHART_RANGES.map(r => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}</SelectContent>
        </Select>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Tabs value={view} onValueChange={v => { setView(v as "engagement" | "channels"); setHidden([]) }}>
          <TabsList>
            <TabsTrigger value="engagement">Engagement types</TabsTrigger>
            <TabsTrigger value="channels">Channels</TabsTrigger>
          </TabsList>
        </Tabs>
        {view === "channels" && (
          <Alert>
            <Info />
            <AlertDescription>
              We changed how channel attribution is calculated starting July 19, 2022. Channel analytics before this date have not changed.{" "}
              <Button variant="link" className="h-auto p-0 text-sm"><ExternalLink />Learn more</Button>
            </AlertDescription>
          </Alert>
        )}
        <ChartContainer config={config} className="aspect-auto h-80 w-full">
          <ComposedChart data={data} margin={CHART_MARGIN}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} minTickGap={16}
              label={{ value: rangeIsWeekly(range) ? "Week beginning" : "Day", position: "insideBottom", offset: -4 }} height={44} />
            <YAxis tickLine={false} axisLine={false} width={44}
              label={{ value: view === "engagement" ? "Engagements" : "Page views", angle: -90, position: "insideLeft" }} />
            <ChartTooltip content={<ChartTooltipContent />} />
            {series.filter(s => !hidden.includes(s.key)).map(s => (
              <Bar key={s.key} dataKey={s.key} stackId="a" fill={`var(--color-${s.key})`} fillOpacity={s.opacity} radius={BAR_RADIUS} maxBarSize={40} />
            ))}
            {lineSeries && !hidden.includes(lineSeries.key) && (
              <Line type="monotone" dataKey={lineSeries.key} stroke={`var(--color-${lineSeries.key})`} strokeWidth={2} dot={false} />
            )}
          </ComposedChart>
        </ChartContainer>
        <div className="flex flex-wrap items-center gap-1">
          {[...series, ...(lineSeries ? [lineSeries] : [])].map(s => {
            const off = hidden.includes(s.key)
            return (
              <Button key={s.key} variant="ghost" size="xs" aria-pressed={!off}
                className={cn("text-muted-foreground", off && "opacity-50")}
                onClick={() => setHidden(prev => (off ? prev.filter(k => k !== s.key) : [...prev, s.key]))}>
                <span className={cn("size-2 rounded-full", DOT_CLASS[`${s.color}-${s.opacity}`])} />
                {s.label}
              </Button>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

// ── Filters ───────────────────────────────────────────────────────────────────

const opts = (values: string[]) => values.map(v => ({ id: v, label: v }))

const FIELD_IDS: Record<StatusFilter, string[]> = {
  on_market: [SEARCH_ID, "size", "condition", "media", "days", "availability", "availableBetween", "dataIssues"],
  pending: [SEARCH_ID, "size", "condition", "media", "days", "availability", "availableBetween", "dataIssues"],
  unlisted: [SEARCH_ID, "size", "media", "spaceType", "listingStatus"],
}

function filterData(status: StatusFilter, showDataIssues: boolean): FilterMenuData {
  const common: FilterMenuData["groups"][number]["fields"] = [
    { type: "keyword", id: SEARCH_ID, label: "Keyword", placeholder: "Keyword filter" },
    { type: "range", id: "size", label: "Size", min: 0, max: SIZE_MAX, step: 500, pinned: true, formatValue: n => `${n.toLocaleString("en-US")} SF` },
  ]
  const media = { type: "options" as const, id: "media", label: "Media", options: opts(["Photos", "Videos", "3D tours"]), pinned: true }
  const fields = status === "unlisted"
    ? [
        ...common, media,
        { type: "options" as const, id: "spaceType", label: "Space type", options: opts(LISTABLE_SPACE_TYPES), pinned: true },
        { type: "options" as const, id: "listingStatus", label: "Status", options: opts(["Unlisted", "Off market"]), pinned: true },
      ]
    : [
        ...common,
        { type: "options" as const, id: "condition", label: "Space condition", options: opts(SPACE_CONDITIONS), pinned: true },
        media,
        { type: "options" as const, id: "days", label: "Days in status", options: opts(["Less than 7 days", "Greater than 7 days", "Greater than 14 days", "Greater than 30 days"]) },
        { type: "options" as const, id: "availability", label: "Availability", options: opts(["Available now", "Not available"]) },
        { type: "date-range" as const, id: "availableBetween", label: "Available between" },
        ...(showDataIssues ? [{ type: "options" as const, id: "dataIssues", label: "Data issues", options: [{ id: "yes", label: "Has data issues" }] }] : []),
      ]
  return { savedViews: [], groups: [{ label: "Listing", fields }] }
}

function listOf(value: FilterMenuValue, key: string): string[] {
  const v = value[key]
  return Array.isArray(v) ? v : []
}

function applyFilters(rows: ListingRow[], value: FilterMenuValue, includeDivisible: boolean, skip: string[] = []): ListingRow[] {
  const search = typeof value[SEARCH_ID] === "string" ? (value[SEARCH_ID] as string) : ""
  const size = value.size as FilterMenuRange | undefined
  const between = value.availableBetween as FilterMenuDateRange | undefined
  const cond = listOf(value, "condition").map(c => c.toLowerCase())
  const media = listOf(value, "media")
  const days = listOf(value, "days")
  const avail = listOf(value, "availability")
  const types = listOf(value, "spaceType")
  const statuses = listOf(value, "listingStatus")
  return rows.filter(r => {
    if (search.trim() && !skip.includes(SEARCH_ID) && !matchesSearch(r, search)) return false
    if (size && !skip.includes("size")) {
      const inRange = (n: number) => n >= size.min && (size.max >= SIZE_MAX || n <= size.max)
      const overlaps = r.minimumDivisibleSf <= (size.max >= SIZE_MAX ? Infinity : size.max) && r.maximumContiguousSf >= size.min
      if (!(inRange(r.sizeSf) || (includeDivisible && overlaps))) return false
    }
    if (cond.length && !cond.includes((r.condition ?? "").toLowerCase())) return false
    if (media.includes("Photos") && r.photoCount === 0) return false
    if (media.includes("Videos") && !r.hasVideo) return false
    if (media.includes("3D tours") && !r.has3dTour) return false
    if (days.length && !days.some(d => (d.startsWith("Less") ? r.daysInStatus < 7 : d.includes(" 7 ") ? r.daysInStatus > 7 : d.includes("14") ? r.daysInStatus > 14 : r.daysInStatus > 30))) return false
    if (avail.length && !avail.includes(r.availability === "now" ? "Available now" : "Not available")) return false
    if (between && (between.from || between.to)) {
      const date = r.availability === "now" ? LISTINGS_AS_OF : r.availability
      if (between.from && date < between.from) return false
      if (between.to && date > between.to) return false
    }
    if (listOf(value, "dataIssues").length && !r.dataIssue) return false
    if (types.length && !types.includes(r.spaceType)) return false
    if (statuses.length && !statuses.includes(r.status === "off_market" ? "Off market" : "Unlisted")) return false
    return true
  })
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function MarketListingsPage({ onOpenListing, onOpenBuilding }: { onOpenListing: (id: string) => void; onOpenBuilding: (id: string) => void }) {
  const [status, setStatus] = React.useState<StatusFilter>("on_market")
  const [filterValue, setFilterValue] = React.useState<FilterMenuValue>({})
  const [includeDivisible, setIncludeDivisible] = React.useState(true)
  const [thumb, setThumb] = React.useState<ThumbMode>("photo")
  const [overrides, setOverrides] = React.useState<Record<string, Partial<MarketListing>>>({})
  const [tourbooks, setTourbooks] = React.useState<MarketTourbook[]>(MARKET_TOURBOOKS)
  const [overlay, setOverlay] = React.useState<Overlay | null>(null)

  const all = React.useMemo<ListingRow[]>(() => MARKET_LISTINGS.map(l => ({
    ...l, ...overrides[l.id],
    submarket: SUBMARKET_BY_BUILDING[l.buildingId] ?? "",
    archived: ARCHIVED_SPACE_IDS.includes(l.spaceId),
  })), [overrides])

  const inStatus = React.useCallback((s: StatusFilter) => all.filter(l =>
    s === "on_market" ? l.status === "on_market" : s === "pending" ? l.status === "ready_for_approval" : l.status === "unlisted" || l.status === "off_market"), [all])

  const issueOnMarket = inStatus("on_market").filter(l => l.dataIssue).length
  const issuePending = inStatus("pending").filter(l => l.dataIssue).length
  const issuesFilterOn = listOf(filterValue, "dataIssues").length > 0

  const data = React.useMemo(() => filterData(status, issueOnMarket + issuePending > 0), [status, issueOnMarket, issuePending])
  const pinnedFields = React.useMemo(
    () => data.groups.flatMap(g => g.fields).filter(f => f.type === "keyword" || ("pinned" in f && f.pinned)).map(f => f.id),
    [data],
  )

  const rows = React.useMemo(() => applyFilters(inStatus(status), filterValue, includeDivisible), [inStatus, status, filterValue, includeDivisible])
  const pendingCount = React.useMemo(() => applyFilters(inStatus("pending"), filterValue, includeDivisible).length, [inStatus, filterValue, includeDivisible])
  const chartScale = React.useMemo(() => {
    const total = inStatus("on_market").length
    return total ? applyFilters(inStatus("on_market"), filterValue, includeDivisible).length / total : 1
  }, [inStatus, filterValue, includeDivisible])

  function changeStatus(next: StatusFilter) {
    setStatus(next)
    setFilterValue(prev => Object.fromEntries(Object.entries(prev).filter(([k]) => FIELD_IDS[next].includes(k))))
  }

  const patchListing = (id: string, patch: Partial<MarketListing>) => setOverrides(prev => ({ ...prev, [id]: { ...prev[id], ...patch } }))
  const share = (k: ShareKind, listings: ListingRow[], reset?: () => void) => setOverlay({ kind: k, listings, reset })

  const issueCopy = (() => {
    const on = issueOnMarket === 1 ? "1 on market listing" : `${issueOnMarket} on market listings`
    const pe = issuePending === 1 ? "1 pending listing" : `${issuePending} pending listings`
    if (issueOnMarket && issuePending) return `${on} and ${pe} in your portfolio have data issues that need to be resolved.`
    if (issueOnMarket) return `${on} in your portfolio ${issueOnMarket === 1 ? "has" : "have"} data issues that need to be resolved.`
    return `${pe} in your portfolio ${issuePending === 1 ? "has" : "have"} data issues that need to be resolved.`
  })()

  const columns = React.useMemo<ColumnDef<ListingRow>[]>(() => {
    const actions: ColumnDef<ListingRow> = {
      id: "actions", header: () => null, enableSorting: false, enableHiding: false, size: status === "on_market" ? 220 : 160,
      cell: ({ row }) => (
        <RowActions row={row.original} status={status}
          onShare={(k, l) => share(k, [l])}
          onEdit={l => setOverlay({ kind: "edit", listing: l })}
          onInitiate={l => setOverlay({ kind: "initiate", listing: l })} />
      ),
    }
    const dataIssue = (r: ListingRow) => r.dataIssue ? <DataIssueIcon id={r.id} onOpenListing={onOpenListing} /> : null
    const buildingLink = (r: ListingRow) => (
      <Button variant="link" className="h-auto justify-start p-0 text-sm font-medium text-foreground" onClick={e => { e.stopPropagation(); onOpenBuilding(r.buildingId) }}>
        {r.buildingName}
      </Button>
    )
    const avail = (r: ListingRow) => (r.status === "unlisted" || r.status === "off_market")
      ? (r.availability === "now" ? "Avail. now" : "Not avail.")
      : r.availabilityLabel

    if (status === "unlisted") {
      return [
        {
          id: "building", accessorFn: r => r.buildingName, header: textHeader("Building"), size: 220, meta: { label: "Building" },
          cell: ({ row }) => (
            <div className="flex flex-col">
              <span className="flex items-center gap-1.5">{dataIssue(row.original)}{buildingLink(row.original)}</span>
              <span className="text-xs text-muted-foreground">{row.original.market} | {row.original.submarket}</span>
            </div>
          ),
        },
        { id: "listing", accessorFn: r => r.name, header: textHeader("Listing"), enableSorting: false, size: 200, meta: { label: "Listing" }, cell: ({ row }) => <span className="whitespace-nowrap">{row.original.name}</span> },
        { id: "size", accessorFn: r => r.sizeSf, header: numHeader("Size"), size: 150, meta: { label: "Size" }, cell: ({ row }) => <SizeCell row={row.original} /> },
        {
          id: "space_type", accessorFn: r => r.spaceType, header: textHeader("Space type"), size: 170, meta: { label: "Space type" },
          cell: ({ row }) => (
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              {row.original.spaceType}
              {!row.original.listableOnMarket && (
                <HoverCard>
                  <HoverCardTrigger render={<span className="inline-flex text-warning" tabIndex={0} aria-label="Space type not supported" onClick={e => e.stopPropagation()} />}><AlertCircle className="size-3.5" /></HoverCardTrigger>
                  <HoverCardContent>
                    <p className="text-sm">
                      Currently office, retail, medical office, industrial and flex spaces are supported for listings.{" "}
                      <Button variant="link" className="h-auto p-0" onClick={e => { e.stopPropagation(); setOverlay({ kind: "spacetype", listing: row.original }) }}>Update the space type</Button>
                      {" "}to create a listing.
                    </p>
                  </HoverCardContent>
                </HoverCard>
              )}
            </span>
          ),
        },
        {
          id: "status", accessorFn: r => r.status, header: textHeader("Status"), enableSorting: false, size: 170, meta: { label: "Status" },
          cell: ({ row }) => {
            const r = row.original
            return (
              <div className="flex flex-col items-start gap-1">
                <Badge variant={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  {avail(r)}
                  {r.availability === "now" && r.listableOnMarket && r.status === "unlisted" && (
                    <HoverCard>
                      <HoverCardTrigger render={<span className="inline-flex text-warning" tabIndex={0} aria-label="Available but unlisted" onClick={e => e.stopPropagation()} />}><AlertCircle className="size-3.5" /></HoverCardTrigger>
                      <HoverCardContent>
                        <p className="text-sm">
                          This space is currently available, but unlisted. We recommend{" "}
                          <Button variant="link" className="h-auto p-0" onClick={e => { e.stopPropagation(); setOverlay({ kind: "initiate", listing: r }) }}>listing on market</Button>
                          {" "}as soon as possible to start receiving views.
                        </p>
                      </HoverCardContent>
                    </HoverCard>
                  )}
                </span>
                {r.status === "off_market" && (
                  <Button variant="link" size="xs" className="h-auto p-0" onClick={e => { e.stopPropagation(); onOpenListing(r.id) }}>View previous listing</Button>
                )}
              </div>
            )
          },
        },
        { id: "media", accessorFn: r => r.photoCount, header: textHeader("Media"), enableSorting: false, size: 130, meta: { label: "Media" }, cell: ({ row }) => row.original.status === "unlisted" ? <Dash /> : <MediaCell row={row.original} /> },
        actions,
      ]
    }

    return [
      {
        id: "building_and_listing", accessorFn: r => `${r.buildingName} ${r.name}`, header: textHeader("Building and listing"), size: 400, meta: { label: "Building and listing" },
        cell: ({ row }) => {
          const r = row.original
          return (
            <div className="flex items-center gap-3">
              <ThumbnailCell row={r} mode={thumb} onOpenFloorPlan={l => setOverlay({ kind: "floorplan", listing: l })} />
              <div className="flex min-w-0 flex-col">
                <span className="flex items-center gap-1.5">
                  {dataIssue(r)}{buildingLink(r)}
                  {status === "on_market" && (
                    <Tooltip>
                      <TooltipTrigger render={<Button variant="ghost" size="icon-xs" aria-label="Create personal link" onClick={e => { e.stopPropagation(); share("personal", [r]) }} />}>
                        <Link2 />
                      </TooltipTrigger>
                      <TooltipContent>Create personal link</TooltipContent>
                    </Tooltip>
                  )}
                </span>
                <span className="text-sm text-foreground">{r.name}</span>
                <span className="text-xs text-muted-foreground">{r.market} | {r.submarket}</span>
              </div>
            </div>
          )
        },
      },
      { id: "size", accessorFn: r => r.sizeSf, header: numHeader("Size"), size: 160, meta: { label: "Size" }, cell: ({ row }) => <SizeCell row={row.original} /> },
      {
        id: "condition", accessorFn: r => r.condition ?? "", header: textHeader("Space condition"), size: 170, meta: { label: "Space condition" },
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="whitespace-nowrap">{row.original.condition ?? <Dash />}</span>
            <span className="text-xs text-muted-foreground whitespace-nowrap">{avail(row.original)}</span>
          </div>
        ),
      },
      {
        id: "status", accessorFn: r => r.status, header: textHeader("Status"), enableSorting: false, size: 150, meta: { label: "Status" },
        cell: ({ row }) => {
          const r = row.original
          return (
            <div className="flex flex-col items-start gap-1">
              <Badge variant={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
              {r.status === "on_market" && <span className="text-xs text-muted-foreground">{timeInStatus(r.daysInStatus)}</span>}
              {r.status === "ready_for_approval" && (
                <Button variant="link" size="xs" className="h-auto p-0" onClick={e => { e.stopPropagation(); onOpenListing(r.id) }}>Preview listing</Button>
              )}
            </div>
          )
        },
      },
      { id: "media", accessorFn: r => r.photoCount, header: textHeader("Media"), enableSorting: false, size: 130, meta: { label: "Media" }, cell: ({ row }) => <MediaCell row={row.original} /> },
      { id: "contacts", accessorFn: r => r.contactIds.length, header: textHeader("Contacts"), enableSorting: false, size: 160, meta: { label: "Contacts" }, cell: ({ row }) => <ContactsCell ids={row.original.contactIds} /> },
      actions,
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, thumb, onOpenListing, onOpenBuilding])

  const statusBadge = (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <Badge variant="destructive" className="min-w-5 tabular-nums">{pendingCount}</Badge>
      </TooltipTrigger>
      <TooltipContent>{pendingCount === 1 ? "1 listing needs to be reviewed before being published" : `${pendingCount} listings need to be reviewed before being published`}</TooltipContent>
    </Tooltip>
  )

  return (
    <div className="space-y-4">
      {issueOnMarket + issuePending > 0 && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>
            {issueCopy}{" "}
            <Button variant="link" className="h-auto p-0 text-sm"
              onClick={() => setFilterValue(issuesFilterOn ? {} : { dataIssues: ["yes"] })}>
              {issuesFilterOn ? "View all listings" : "View listings with data issues"}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <ToggleGroup type="single" value={status} aria-label="Listing status"
          onValueChange={v => { if (typeof v === "string" && v) changeStatus(v as StatusFilter) }} className={FILTER_TAB_GROUP_CLS}>
          {STATUS_OPTIONS.map(o => (
            <ToggleGroupItem key={o.value} value={o.value} size="sm" className={cn(FILTER_TAB_ITEM_CLS, "gap-1.5")}>
              {o.label}
              {o.value === "pending" && pendingCount > 0 && statusBadge}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {status !== "unlisted" && (
          <ToggleGroup type="single" value={thumb} aria-label="Thumbnail"
            onValueChange={v => { if (typeof v === "string" && v) setThumb(v as ThumbMode) }} className={FILTER_TAB_GROUP_CLS}>
            <ToggleGroupItem value="photo" size="sm" className={FILTER_TAB_ITEM_CLS} aria-label="Show photos"><ImageIcon className="size-3.5" />Photo</ToggleGroupItem>
            <ToggleGroupItem value="floorplan" size="sm" className={FILTER_TAB_ITEM_CLS} aria-label="Show floor plans"><LayoutTemplate className="size-3.5" />Floor plan</ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="@container min-w-full flex-1 *:min-w-0 *:flex-1 md:min-w-0">
          <FilterMenu data={data} value={filterValue} onValueChange={setFilterValue} pinnedFields={pinnedFields} />
        </div>
        <Field orientation="horizontal" className="w-fit">
          <Switch id="include-divisible" checked={includeDivisible} onCheckedChange={setIncludeDivisible} />
          <FieldLabel htmlFor="include-divisible">Include min. divisible/max. contiguous</FieldLabel>
        </Field>
      </div>

      {status === "on_market" && <PerformanceCard scale={chartScale} />}

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          key={status}
          data={{
            columns,
            rows,
            getRowId: r => r.id,
            canSelectRow: r => !r.archived,
            selectDisabledReason: () => "Sharing is disabled for listings connected to archived spaces",
            initialSorting: [{ id: status === "unlisted" ? "building" : "building_and_listing", desc: false }],
            pageSize: 25,
            pageSizeOptions: [25, 50],
            emptyMessage: "No matching listings",
            features: { columnResizing: true, globalFilter: false, columnFilters: false, columnOrdering: true, rowSelection: status !== "pending" },
          }}
          toolbar={status === "on_market"
            ? table => (
              <BulkBar table={table} onShare={(k, l, reset) => share(k, l, reset)}
                tourbookButton={(l, reset) => <TourbookPopover listings={l} tourbooks={tourbooks} setTourbooks={setTourbooks} onDone={reset} />} />
            )
            : undefined}
          onRowClick={r => (r.status === "unlisted" ? onOpenBuilding(r.buildingId) : onOpenListing(r.id))}
          getRowLabel={r => `Open ${r.buildingName}, ${r.name}`}
        />
      </div>

      {overlay?.kind === "personal" && (
        <PersonalLinksDialog listings={overlay.listings} onClose={() => { overlay.reset?.(); setOverlay(null) }} />
      )}
      {overlay?.kind === "channel" && (
        <ChannelLinksDialog listings={overlay.listings} onClose={() => { overlay.reset?.(); setOverlay(null) }}
          onPersonal={() => setOverlay({ kind: "personal", listings: overlay.listings, reset: overlay.reset })} />
      )}
      {overlay?.kind === "email" && (
        <EmailShareDialog listings={overlay.listings} onClose={() => { overlay.reset?.(); setOverlay(null) }} />
      )}
      {overlay?.kind === "initiate" && (
        <InitiateListingDialog listing={overlay.listing} onClose={() => setOverlay(null)}
          onSubmit={() => patchListing(overlay.listing.id, { status: "ready_for_approval", daysInStatus: 0 })} />
      )}
      {overlay?.kind === "edit" && (
        <EditListingDialog listing={overlay.listing} onClose={() => setOverlay(null)} onSave={patch => patchListing(overlay.listing.id, patch)} />
      )}
      {overlay?.kind === "floorplan" && <FloorPlanDialog listing={overlay.listing} onClose={() => setOverlay(null)} />}
      {overlay?.kind === "spacetype" && (
        <SpaceTypeDialog listing={overlay.listing} onClose={() => setOverlay(null)}
          onSave={type => patchListing(overlay.listing.id, { spaceType: type, listableOnMarket: true })} />
      )}
    </div>
  )
}
