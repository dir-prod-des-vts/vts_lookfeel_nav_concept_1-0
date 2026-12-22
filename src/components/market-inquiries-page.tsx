import * as React from "react"
import { toast } from "sonner"
import { cn, cardBase } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Mail, Phone } from "lucide-react"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { MARKET_INQUIRIES, getListing, getBuilding, type MarketInquiry } from "@/lib/market-data"

// ── Helpers ───────────────────────────────────────────────────────────────────

type InquiryStatus = "open" | "archived"

function Dash() {
  return <span className="text-muted-foreground/40">—</span>
}

function textHeader(title: string): ColumnDef<MarketInquiry>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC",
})

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** A sender counts as a matched broker when VTS has deals on record for them. */
const isBroker = (i: MarketInquiry) => i.sender.openDealCount + i.sender.closedDealCount > 0

type PendingAction = { kind: "archive" | "unarchive"; inquiry: MarketInquiry }

// ── Cells ─────────────────────────────────────────────────────────────────────

function SenderCell({ inquiry }: { inquiry: MarketInquiry }) {
  const { sender } = inquiry
  return (
    <div className="flex flex-col" onClick={e => e.stopPropagation()}>
      <HoverCard>
        <HoverCardTrigger render={<span className="w-fit cursor-default font-medium text-foreground" />}>
          {sender.name}
        </HoverCardTrigger>
        <HoverCardContent className="w-72 space-y-3">
          <div>
            <p className="text-sm font-medium text-foreground">{sender.name}</p>
            <p className="text-xs text-muted-foreground">{sender.title}, {sender.company}</p>
          </div>
          <div className="space-y-1 text-sm">
            <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-muted-foreground" />{sender.email}</p>
            <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-muted-foreground" />{sender.phone}</p>
          </div>
          {isBroker(inquiry) && (
            <div className="space-y-2 border-t pt-3">
              <p className="text-xs text-muted-foreground">
                {plural(sender.openDealCount, "active deal", "active deals")} | {plural(sender.closedDealCount, "closed deal", "closed deals")}
              </p>
              <Button size="sm" onClick={() => toast("Opening broker profile")}>View broker profile</Button>
            </div>
          )}
        </HoverCardContent>
      </HoverCard>
      <span className="text-xs text-muted-foreground">{sender.title}</span>
    </div>
  )
}

function ListingCell({ inquiry, onOpenListing }: { inquiry: MarketInquiry; onOpenListing: (id: string) => void }) {
  const listing = getListing(inquiry.listingId)
  const building = getBuilding(inquiry.buildingId)
  if (!listing) return <Dash />
  return (
    <div className="flex flex-col items-start">
      <span className="text-foreground">{building?.address ?? listing.buildingName}</span>
      <Button
        variant="link"
        className="h-auto p-0"
        onClick={e => { e.stopPropagation(); onOpenListing(listing.id) }}
      >
        {listing.suite}
      </Button>
    </div>
  )
}

function buildColumns(
  onOpenListing: (id: string) => void,
  onAction: (a: PendingAction) => void,
  onConvert: (i: MarketInquiry) => void,
): ColumnDef<MarketInquiry>[] {
  return [
    {
      id: "sent_at", accessorFn: i => i.sentAt, header: textHeader("Inquiry date"),
      cell: ({ row }) => <span className="whitespace-nowrap">{DATE_FORMAT.format(new Date(row.original.sentAt))}</span>,
      meta: { label: "Inquiry date" },
    },
    {
      id: "kind", accessorFn: i => i.kind, header: textHeader("Source"), enableSorting: false,
      cell: ({ row }) => <span className="whitespace-nowrap">{row.original.kind === "microsite" ? "Microsite" : "VTS Marketplace"}</span>,
      meta: { label: "Source" },
    },
    {
      id: "message", accessorFn: i => i.message, header: textHeader("Message"), enableSorting: false,
      cell: ({ row }) => <span className="block min-w-64 whitespace-normal">{row.original.message}</span>,
      meta: { label: "Message" },
    },
    {
      id: "space", accessorFn: i => getListing(i.listingId)?.suite ?? "", header: textHeader("Listing"), enableSorting: false,
      cell: ({ row }) => <ListingCell inquiry={row.original} onOpenListing={onOpenListing} />,
      meta: { label: "Listing" },
    },
    {
      id: "sender_user", accessorFn: i => i.sender.name, header: textHeader("Sender"), enableSorting: false,
      cell: ({ row }) => <SenderCell inquiry={row.original} />,
      meta: { label: "Sender" },
    },
    {
      id: "recipient_emails", accessorFn: i => i.recipientEmails.join(", "), header: textHeader("Recipient - leasing agent"), enableSorting: false,
      cell: ({ row }) => row.original.recipientEmails.length === 0
        ? <Dash />
        : <div className="flex flex-col">{row.original.recipientEmails.map(e => <span key={e} className="text-muted-foreground">{e}</span>)}</div>,
      meta: { label: "Recipient - leasing agent" },
    },
    {
      id: "action_buttons", header: () => null, enableSorting: false, enableHiding: false, size: 180,
      cell: ({ row }) => (
        <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
          {row.original.archived ? (
            <Button variant="ghost" size="sm" onClick={() => onAction({ kind: "unarchive", inquiry: row.original })}>Unarchive</Button>
          ) : (
            <>
              <Button size="sm" onClick={() => onConvert(row.original)}>+ Deal</Button>
              <Button variant="ghost" size="sm" onClick={() => onAction({ kind: "archive", inquiry: row.original })}>Archive</Button>
            </>
          )}
        </div>
      ),
    },
  ]
}

// ── New deal dialog ───────────────────────────────────────────────────────────

/** Prefilled from the inquiry, like the legacy New deal form opened by + Deal. */
function NewDealDialog({ inquiry, onOpenChange }: { inquiry: MarketInquiry | null; onOpenChange: (open: boolean) => void }) {
  const listing = inquiry ? getListing(inquiry.listingId) : undefined
  const building = inquiry ? getBuilding(inquiry.buildingId) : undefined
  const comment = inquiry ? `Message from Alex Morgan: Inquiry about ${listing?.suite ?? "a listing"}\n${inquiry.message}` : ""
  const [undisclosed, setUndisclosed] = React.useState(true)

  return (
    <Dialog open={inquiry !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New deal</DialogTitle>
          <DialogDescription>Details from the inquiry are filled in for you.</DialogDescription>
        </DialogHeader>
        {inquiry && (
          <FieldGroup>
            <Field orientation="horizontal">
              <Switch id="deal-undisclosed" checked={undisclosed} onCheckedChange={setUndisclosed} />
              <FieldLabel htmlFor="deal-undisclosed">Undisclosed tenant</FieldLabel>
            </Field>
            <Field>
              <FieldLabel htmlFor="deal-property">Property</FieldLabel>
              <Input id="deal-property" defaultValue={building?.name ?? ""} />
            </Field>
            <Field>
              <FieldLabel htmlFor="deal-space">Space</FieldLabel>
              <Input id="deal-space" defaultValue={listing ? `${listing.suite}, ${listing.floor}` : ""} />
            </Field>
            <Field>
              <FieldLabel htmlFor="deal-space-type">Space type</FieldLabel>
              <Input id="deal-space-type" defaultValue={listing?.spaceType ?? ""} />
            </Field>
            <Field>
              <FieldLabel htmlFor="deal-inquiry-type">Inquiry type</FieldLabel>
              <Input id="deal-inquiry-type" defaultValue="VTS Marketplace" readOnly />
            </Field>
            <Field>
              <FieldLabel htmlFor="deal-broker">Broker contact</FieldLabel>
              <Input id="deal-broker" defaultValue={inquiry.sender.name} />
            </Field>
            <Field>
              <FieldLabel htmlFor="deal-broker-email">Broker email</FieldLabel>
              <Input id="deal-broker-email" defaultValue={inquiry.sender.email} />
            </Field>
            <Field>
              <FieldLabel htmlFor="deal-broker-phone">Broker phone</FieldLabel>
              <Input id="deal-broker-phone" defaultValue={inquiry.sender.phone} />
            </Field>
            <Field>
              <FieldLabel htmlFor="deal-comment">Comment</FieldLabel>
              <Textarea id="deal-comment" rows={4} defaultValue={comment} />
            </Field>
          </FieldGroup>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { toast("Deal created from inquiry"); onOpenChange(false) }}>Create deal</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function MarketInquiriesPage({ onOpenListing }: { onOpenListing: (id: string) => void }) {
  const [status, setStatus] = React.useState<InquiryStatus>("open")
  const [archivedIds, setArchivedIds] = React.useState<Record<string, boolean>>({})
  const [pending, setPending] = React.useState<PendingAction | null>(null)
  const [converting, setConverting] = React.useState<MarketInquiry | null>(null)

  const inquiries = React.useMemo(
    () => MARKET_INQUIRIES.map(i => ({ ...i, archived: archivedIds[i.id] ?? i.archived })),
    [archivedIds],
  )
  const rows = React.useMemo(
    () => inquiries.filter(i => i.archived === (status === "archived")),
    [inquiries, status],
  )
  const columns = React.useMemo(
    () => buildColumns(onOpenListing, setPending, setConverting),
    [onOpenListing],
  )

  const confirm = () => {
    if (!pending) return
    const archive = pending.kind === "archive"
    setArchivedIds(prev => ({ ...prev, [pending.inquiry.id]: archive }))
    toast(archive ? "Successfully archived an inquiry" : "Successfully unarchived an inquiry")
    setPending(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup type="single" variant="outline" size="sm" value={status} onValueChange={v => { if (v) setStatus(v as InquiryStatus) }} aria-label="Inquiry status">
          <ToggleGroupItem value="open" size="sm">Open</ToggleGroupItem>
          <ToggleGroupItem value="archived" size="sm">Archived</ToggleGroupItem>
        </ToggleGroup>
        <Badge variant="secondary">{rows.length}</Badge>
      </div>

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          key={status}
          data={{
            columns,
            rows,
            getRowId: i => i.id,
            initialSorting: [{ id: "sent_at", desc: true }],
            pageSize: 10,
            pageSizeOptions: [10, 25, 100],
            emptyMessage: "There are no items to display",
            features: { columnResizing: true, globalFilter: false, columnFilters: false, columnOrdering: false, rowSelection: false },
          }}
        />
      </div>

      <NewDealDialog inquiry={converting} onOpenChange={open => { if (!open) setConverting(null) }} />

      <AlertDialog open={pending !== null} onOpenChange={open => { if (!open) setPending(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pending?.kind === "unarchive" ? "Unarchive inquiry" : "Archive inquiry"}</AlertDialogTitle>
            <AlertDialogDescription>
              {pending?.kind === "unarchive"
                ? "This will move the inquiry back to your inbox where you can add it as a deal."
                : "This will remove the inquiry from your inbox and it will only be visible in your archived inquiry list."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirm}>{pending?.kind === "unarchive" ? "Unarchive" : "Archive"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
