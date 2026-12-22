import * as React from "react"
import { toast } from "sonner"
import { cn, cardBase } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DataTable, type ColumnDef } from "@/components/ui/data-table"
import {
  FilterMenu, type FilterMenuData, type FilterMenuDateRange, type FilterMenuValue,
} from "@/components/blocks/filter-menu"
import { Building2, Check, Copy, Eye, Heart, MoreHorizontal, Pencil, Play, Plus, Share2, Trash2, User } from "lucide-react"
import { MARKET_SHARES, getBuilding, getListing, type MarketShare, type MarketShareRecipient } from "@/lib/market-data"
import { engagementBreakdown, type EngagementMetric } from "@/lib/market-shares-data"

// ── Helpers ───────────────────────────────────────────────────────────────────

const SHARE_TYPE_ID = "shareType"
const CREATED_ID = "createdAt"
const PERSONAL = "Personal links"
const EMAILS = "Emails"

function Dash() {
  return <span className="text-muted-foreground/40">—</span>
}

function createdLabel(iso: string) {
  const d = new Date(iso)
  const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" })
  return `Created ${date} at ${time}`
}

function recipientName(r: MarketShareRecipient) {
  return r.name ?? r.email ?? r.company ?? "Unknown"
}

function initialOf(text: string) {
  return text.trim().charAt(0).toUpperCase()
}

function PersonAvatar({ label }: { label?: string }) {
  return (
    <Avatar>
      <AvatarFallback>{label ? initialOf(label) : <User className="size-4" />}</AvatarFallback>
    </Avatar>
  )
}

/** The "+ N more" link: the other contacts or emails show in a tooltip. */
function MoreRecipients({ others }: { others: MarketShareRecipient[] }) {
  if (!others.length) return null
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="link" size="xs" className="h-auto p-0 text-xs" />}>
        + {others.length} more
      </TooltipTrigger>
      <TooltipContent side="bottom" align="start" className="flex flex-col gap-2">
        {others.map(o => (
          <span key={o.email} className="flex items-center gap-2">
            <PersonAvatar label={recipientName(o)} />
            {recipientName(o)}
          </span>
        ))}
      </TooltipContent>
    </Tooltip>
  )
}

function ContactCell({ share, showType }: { share: MarketShare; showType: boolean }) {
  const isEmail = share.type === "email"
  const [first, ...others] = share.recipients
  const title = share.title
  return (
    <div className="flex items-start gap-3 py-1">
      <PersonAvatar label={first ? (isEmail ? first.email : recipientName(first)) : undefined} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-x-2">
          <span className="font-medium">{first ? (isEmail ? first.email : recipientName(first)) : "Unknown"}</span>
          <MoreRecipients others={others} />
        </div>
        {title.length > 38 ? (
          <Tooltip>
            <TooltipTrigger render={<p className="max-w-64 truncate text-sm" />}>{title}</TooltipTrigger>
            <TooltipContent className="max-w-72">{title}</TooltipContent>
          </Tooltip>
        ) : (
          <p className="text-sm">{title}</p>
        )}
        <div className="flex items-center gap-2">
          <p className="text-xs text-muted-foreground">{createdLabel(share.createdAt)}</p>
          {showType && <Badge variant="outline">{isEmail ? "Email" : "Personal link"}</Badge>}
        </div>
      </div>
    </div>
  )
}

function SuitePills({ listingIds, onOpenListing }: { listingIds: string[]; onOpenListing: (id: string) => void }) {
  return (
    <>
      {listingIds.map(id => (
        <Badge
          key={id}
          variant="neutral"
          render={<button type="button" onClick={() => onOpenListing(id)} aria-label={`Open suite ${getListing(id)?.suite ?? id}`} />}
        >
          {getListing(id)?.suite ?? id}
        </Badge>
      ))}
    </>
  )
}

function ListingsCell({ share, onOpenListing }: { share: MarketShare; onOpenListing: (id: string) => void }) {
  const listed = share.buildings.filter(b => b.listed)
  const unlisted = share.buildings.filter(b => !b.listed)
  const isEmail = share.type === "email"
  return (
    <div className="flex flex-col gap-2 py-1">
      {listed.map(b => (
        <div key={b.buildingId} className="flex items-start gap-2">
          {isEmail && (
            <Avatar size="sm">
              <AvatarFallback><Building2 className="size-3" /></AvatarFallback>
            </Avatar>
          )}
          <div className="flex min-w-0 flex-col gap-1">
            <span className="truncate text-sm">{getBuilding(b.buildingId)?.name ?? b.buildingId}</span>
            <div className="flex flex-wrap gap-1">
              <SuitePills listingIds={b.listingIds} onOpenListing={onOpenListing} />
            </div>
          </div>
        </div>
      ))}
      {unlisted.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs text-muted-foreground">Unlisted spaces</p>
          {unlisted.map(b => (
            <span key={b.buildingId} className="text-sm">{getBuilding(b.buildingId)?.name ?? b.buildingId}</span>
          ))}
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
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex items-center gap-1 text-sm tabular-nums text-muted-foreground" />}>
        <Icon className="size-3.5" />
        {count}
      </TooltipTrigger>
      <TooltipContent className="flex flex-col gap-1">
        {count > 0 && breakdown.length > 0 ? (
          <>
            <span className="flex items-center justify-between gap-4 font-medium">
              <span className="inline-flex items-center gap-1"><Icon className="size-3.5" />{metric.title}</span>
              {count}
            </span>
            {breakdown.map(b => (
              <div key={b.buildingId} className="flex flex-col gap-0.5">
                <span className="flex items-center justify-between gap-4">{b.buildingName}<span>{b.total}</span></span>
                {b.listings.map(l => (
                  <span key={l.listingId} className="flex items-center justify-between gap-4 text-xs opacity-70">
                    Suite {l.suite}<span>{l.count}</span>
                  </span>
                ))}
              </div>
            ))}
          </>
        ) : (
          metric.title
        )}
      </TooltipContent>
    </Tooltip>
  )
}

function EngagementCell({ share }: { share: MarketShare }) {
  const metrics = METRICS.filter(m => share.type === "personal_link" || !m.personalOnly)
  return (
    <div className="flex items-center gap-4">
      {metrics.map(m => <EngagementItem key={m.id} share={share} metric={m} />)}
    </div>
  )
}

// ── Dialogs ───────────────────────────────────────────────────────────────────

function EditShareDialog({ share, onClose, onSave }: {
  share: MarketShare | null; onClose: () => void; onSave: (id: string, title: string) => void
}) {
  const [title, setTitle] = React.useState("")
  const [copied, setCopied] = React.useState(false)
  const [confirmDiscard, setConfirmDiscard] = React.useState(false)
  React.useEffect(() => {
    if (share) { setTitle(share.title); setCopied(false); setConfirmDiscard(false) }
  }, [share])
  const dirty = !!share && title !== share.title
  const requestClose = () => (dirty ? setConfirmDiscard(true) : onClose())
  return (
    <>
      <Dialog open={!!share} onOpenChange={open => { if (!open) requestClose() }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>View or edit personal link share</DialogTitle>
            <DialogDescription>Update the name of this share and copy its link.</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="share-title">Requirement info</FieldLabel>
              <Input id="share-title" value={title} onChange={e => setTitle(e.target.value)} />
              <FieldDescription>Name your share something that will help you track it.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="share-contacts">Shared with</FieldLabel>
              <Input id="share-contacts" readOnly value={share?.recipients.map(recipientName).join(", ") ?? ""} />
              <FieldDescription>This is only visible to you.</FieldDescription>
            </Field>
          </FieldGroup>
          <DialogFooter className="sm:justify-between">
            <Button variant="outline" onClick={() => setCopied(true)}>
              {copied ? <Check /> : <Copy />}
              {copied ? "Link copied to clipboard!" : "Copy personal link"}
            </Button>
            <Button
              disabled={!dirty || !title.trim()}
              onClick={() => { if (share) { onSave(share.id, title.trim()); toast("Successfully saved personal link share", { description: title.trim() }) } onClose() }}
            >
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>Your changes to this share will be lost.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back to form</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { setConfirmDiscard(false); onClose() }}>Discard</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function DeleteShareDialog({ share, onClose, onDelete }: {
  share: MarketShare | null; onClose: () => void; onDelete: (id: string) => void
}) {
  return (
    <AlertDialog open={!!share} onOpenChange={open => { if (!open) onClose() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this share?</AlertDialogTitle>
          <AlertDialogDescription>You will also permanently lose all of this share's engagement data.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => { if (share) { onDelete(share.id); toast("Successfully deleted personal link share", { description: share.title }) } onClose() }}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function NewDealDialog({ share, onClose, onCreate }: {
  share: MarketShare | null; onClose: () => void; onCreate: (id: string) => void
}) {
  const [undisclosed, setUndisclosed] = React.useState(true)
  const [comment, setComment] = React.useState("")
  React.useEffect(() => {
    if (share) {
      setUndisclosed(true)
      setComment(`${share.type === "email" ? "Email share" : "Personal link share"}\n${share.title}`)
    }
  }, [share])
  const spaces = share
    ? share.buildings.flatMap(b => b.listingIds.map(id => `${getBuilding(b.buildingId)?.name ?? b.buildingId}, suite ${getListing(id)?.suite ?? id}`))
    : []
  return (
    <Dialog open={!!share} onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New deal</DialogTitle>
          <DialogDescription>Prefilled from this share.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field orientation="horizontal">
            <Checkbox id="deal-undisclosed" checked={undisclosed} onCheckedChange={v => setUndisclosed(v === true)} />
            <FieldLabel htmlFor="deal-undisclosed">Undisclosed tenant</FieldLabel>
          </Field>
          <Field>
            <FieldLabel htmlFor="deal-spaces">Spaces</FieldLabel>
            <Textarea id="deal-spaces" readOnly value={spaces.join("\n")} />
          </Field>
          <Field>
            <FieldLabel htmlFor="deal-contacts">Contacts</FieldLabel>
            <Input id="deal-contacts" readOnly value={share?.recipients.map(recipientName).join(", ") ?? ""} />
          </Field>
          <Field>
            <FieldLabel htmlFor="deal-comment">Comment</FieldLabel>
            <Textarea id="deal-comment" value={comment} onChange={e => setComment(e.target.value)} />
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={() => { if (share) onCreate(share.id); onClose() }}>Create deal</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Filters ───────────────────────────────────────────────────────────────────

const FILTER_DATA: FilterMenuData = {
  savedViews: [],
  groups: [
    {
      label: "Shares",
      fields: [
        { type: "options", id: SHARE_TYPE_ID, label: "Share type", options: [{ id: PERSONAL, label: PERSONAL }, { id: EMAILS, label: EMAILS }], pinned: true },
        { type: "date-range", id: CREATED_ID, label: "Date created", pinned: true },
      ],
    },
  ],
}
const PINNED_FIELDS = [SHARE_TYPE_ID, CREATED_ID]

function inDateRange(iso: string, range: FilterMenuDateRange | undefined) {
  if (!range || range.preset === "all-time") return true
  const day = iso.slice(0, 10)
  if (range.from && day < range.from) return false
  if (range.to && day > range.to) return false
  return true
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function MarketSharesPage({ onOpenListing }: { onOpenListing: (id: string) => void }) {
  const [shares, setShares] = React.useState<MarketShare[]>(MARKET_SHARES)
  const [filterValue, setFilterValue] = React.useState<FilterMenuValue>({ [SHARE_TYPE_ID]: [PERSONAL] })
  const [editing, setEditing] = React.useState<MarketShare | null>(null)
  const [deleting, setDeleting] = React.useState<MarketShare | null>(null)
  const [dealFor, setDealFor] = React.useState<MarketShare | null>(null)

  const types = Array.isArray(filterValue[SHARE_TYPE_ID]) ? (filterValue[SHARE_TYPE_ID] as string[]) : []
  const showBoth = types.length !== 1
  const rawRange = filterValue[CREATED_ID]
  const range = rawRange && typeof rawRange === "object" && !Array.isArray(rawRange) ? (rawRange as FilterMenuDateRange) : undefined

  const rows = React.useMemo(
    () => shares.filter(s => {
      if (types.length === 1 && (types[0] === PERSONAL) !== (s.type === "personal_link")) return false
      return inDateRange(s.createdAt, range)
    }),
    [shares, types, range],
  )

  const columns = React.useMemo<ColumnDef<MarketShare>[]>(() => [
    {
      id: "contact", header: "Recipients and requirement info", enableSorting: false, size: 300,
      cell: ({ row }) => <ContactCell share={row.original} showType={showBoth} />,
    },
    {
      id: "listings", header: "Listings", enableSorting: false, size: 360,
      cell: ({ row }) => <ListingsCell share={row.original} onOpenListing={onOpenListing} />,
    },
    {
      id: "engagement", header: "Engagement (last 90 days)", enableSorting: false, size: 260,
      cell: ({ row }) => <EngagementCell share={row.original} />,
    },
    {
      id: "deal", header: () => null, enableSorting: false, enableHiding: false, size: 150,
      cell: ({ row }) => row.original.hasDeal ? (
        <div className="flex justify-end">
          <Button variant="link" size="sm" className="gap-1 text-success-text"><Check />Deal created</Button>
        </div>
      ) : (
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={() => setDealFor(row.original)}><Plus />Create deal</Button>
        </div>
      ),
    },
    {
      id: "actions", header: () => null, enableSorting: false, enableHiding: false, size: 56,
      cell: ({ row }) => row.original.type === "personal_link" ? (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-foreground" aria-label={`Actions for ${row.original.title}`} />}>
              <MoreHorizontal className="size-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="gap-2" onClick={() => setEditing(row.original)}><Pencil className="size-3.5" />Edit share</DropdownMenuItem>
              <DropdownMenuItem variant="destructive" className="gap-2" onClick={() => setDeleting(row.original)}><Trash2 className="size-3.5" />Delete share</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : <div className="flex justify-end"><Dash /></div>,
    },
  ], [onOpenListing, showBoth])

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">Engagement updated 3 hours ago</p>

      <div className={cn("@container min-w-full flex-1 *:min-w-0 *:flex-1 md:min-w-0")}>
        <FilterMenu data={FILTER_DATA} value={filterValue} onValueChange={setFilterValue} pinnedFields={PINNED_FIELDS} />
      </div>

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          data={{
            columns,
            rows,
            getRowId: s => s.id,
            pageSize: 25,
            pageSizeOptions: [25, 50],
            emptyMessage: "No matching shares",
            features: { columnResizing: false, globalFilter: false, columnFilters: false, columnOrdering: false, rowSelection: false },
          }}
        />
      </div>

      <EditShareDialog
        share={editing}
        onClose={() => setEditing(null)}
        onSave={(id, title) => setShares(prev => prev.map(s => (s.id === id ? { ...s, title } : s)))}
      />
      <DeleteShareDialog
        share={deleting}
        onClose={() => setDeleting(null)}
        onDelete={id => setShares(prev => prev.filter(s => s.id !== id))}
      />
      <NewDealDialog
        share={dealFor}
        onClose={() => setDealFor(null)}
        onCreate={id => setShares(prev => prev.map(s => (s.id === id ? { ...s, hasDeal: true } : s)))}
      />
    </div>
  )
}
