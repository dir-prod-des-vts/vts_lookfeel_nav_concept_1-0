import * as React from "react"
import { AiActionButton } from "@/components/ai-action-button"
import { toast } from "sonner"
import {
  ChevronDown, Download, FileSpreadsheet, FileType2, MessageSquarePlus, MoreHorizontal, Pencil, X,
} from "lucide-react"
import type { Table as TanTable } from "@tanstack/react-table"
import { cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarGroup } from "@/components/ui/avatar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { FilterBar, toggleFilterValue, clearFilterKey } from "@/components/filter-chip"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { TenantAvatar } from "@/components/tenant-avatar"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { setAddDealOpen } from "@/lib/add-deal"
import { setRequirementLists, useRequirementLists, type RequirementList } from "@/lib/requirement-lists"

// Fields, filters and actions follow the legacy requirements page.

// ── Types ──────────────────────────────────────────────────────────────────────

export type RequirementStatus = "hot" | "prospect" | "active" | "under_offer" | "on_hold" | "complete" | "inactive"

export const STATUS_OPTIONS: { value: RequirementStatus; label: string }[] = [
  { value: "hot", label: "Hot" },
  { value: "prospect", label: "Prospect" },
  { value: "active", label: "Active" },
  { value: "under_offer", label: "Under offer" },
  { value: "on_hold", label: "On hold" },
  { value: "complete", label: "Complete" },
  { value: "inactive", label: "Inactive" },
]
const STATUS_LABEL = Object.fromEntries(STATUS_OPTIONS.map(s => [s.value, s.label])) as Record<RequirementStatus, string>

export interface RequirementContact {
  name: string
  role: "Broker" | "Contact"
  company?: string
}

export interface RequirementComment {
  author: string
  text: string
  /** Shown as written, for example "3 days ago". */
  when: string
}

export interface Requirement {
  id: string
  tenant: string
  /** The tenant's standardized name, when it differs from the name entered. */
  standardizedName?: string
  industry: string
  contacts: RequirementContact[]
  status: RequirementStatus
  /** Target submarkets, shown joined as the target location. */
  submarkets: string[]
  sizeMin: number | null
  sizeMax: number | null
  deskMin: number | null
  deskMax: number | null
  spaceType: string
  listId: string
  lead: string
  /** MM/DD/YY */
  created: string
  /** Current lease expiration, MM/DD/YYYY. */
  leaseExpiration: string
  currentSize: number | null
  currentRent: number | null
  currentAddress: string
  priceFrom: number | null
  priceTo: number | null
  priceUnit: string
  currency: string
  /** Desired commencement, MM/DD/YYYY. */
  commencement: string
  description: string
  comments: RequirementComment[]
}

function RequirementProfile({ r, onClose, onEdit }: { r: Requirement | null; onClose: () => void; onEdit?: (r: Requirement) => void }) {
  // Keep the last requirement while the sheet animates closed.
  const [shown, setShown] = React.useState<Requirement | null>(null)
  React.useEffect(() => { if (r) setShown(r) }, [r])
  const q = shown
  const money = (n: number | null) => (n === null ? "Not set" : `$${n.toLocaleString()}`)
  const rows: [string, string][] = q ? [
    ["Status", q.status], ["Industry", q.industry || "Not set"], ["Lead", q.lead || "Not set"], ["Created", q.created],
    ["Target location", q.submarkets.join(", ") || "Not set"], ["Target size", formatTargetSize(q) || "Not set"],
    ["Space type", q.spaceType || "Not set"], ["Desired commencement", q.commencement || "Not set"],
    ["Price", q.priceFrom !== null || q.priceTo !== null ? `${money(q.priceFrom)} to ${money(q.priceTo)} ${q.priceUnit}` : "Not set"],
    ["Current address", q.currentAddress || "Not set"], ["Current size", q.currentSize ? `${q.currentSize.toLocaleString()} sf` : "Not set"],
    ["Current rent", money(q.currentRent)], ["Lease expiration", q.leaseExpiration || "Not set"],
  ] : []
  return (
    <Sheet open={r !== null} onOpenChange={o => { if (!o) onClose() }}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-border/60 p-5">
          <SheetTitle>{q?.tenant}</SheetTitle>
          <SheetDescription>Requirement details</SheetDescription>
        </SheetHeader>
        {q && (
          <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-5">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              {rows.map(([k, v]) => (
                <div key={k} className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="text-sm text-foreground">{v}</dd>
                </div>
              ))}
            </dl>
            {q.contacts.length > 0 && (
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-foreground">Contacts</h3>
                <ul className="flex flex-col gap-1.5">
                  {q.contacts.map(c => <li key={c.name} className="text-sm text-muted-foreground"><span className="text-foreground">{c.name}</span>, {c.role}{c.company ? `, ${c.company}` : ""}</li>)}
                </ul>
              </section>
            )}
            {q.description && (
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-foreground">Description</h3>
                <p className="text-sm text-muted-foreground">{q.description}</p>
              </section>
            )}
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-foreground">Comments</h3>
              {q.comments.length === 0
                ? <p className="text-sm text-muted-foreground">No comments yet.</p>
                : <ul className="flex flex-col gap-2">{q.comments.map((c, i) => <li key={i} className="text-sm text-muted-foreground"><span className="text-foreground">{c.author}</span>, {c.when}: {c.text}</li>)}</ul>}
            </section>
          </div>
        )}
        <SheetFooter className="flex-row justify-end border-t border-border/60 p-4">
          <Button variant="outline" onClick={onClose}>Close</Button>
          {onEdit && q && <Button onClick={() => { onClose(); onEdit(q) }}>Edit requirement</Button>}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

// ── Data ───────────────────────────────────────────────────────────────────────

export const LEADS = ["Enrique Sacasa", "Priya Nair", "Marcus Hale", "Dana Okafor"]
export const SPACE_TYPES = ["Office", "Retail", "Industrial", "Flex", "Medical office"]
export const INDUSTRIES = ["Technology", "Financial services", "Legal", "Healthcare", "Media and advertising", "Professional services", "Retail", "Education"]
export const SUBMARKETS = ["Midtown, New York", "Midtown South, New York", "Downtown, New York", "Hudson Yards, New York", "Brooklyn, New York", "Jersey City, New Jersey", "Stamford, Connecticut"]
export const PRICE_UNITS = [
  { value: "rsf/year", label: "$/sf/yr" },
  { value: "rsf/month", label: "$/sf/mo" },
  { value: "year", label: "$/yr" },
  { value: "month", label: "$/mo" },
]
export const CURRENCIES = ["USD", "CAD", "EUR", "GBP"]

const blank = {
  standardizedName: undefined, deskMin: null, deskMax: null, currentSize: null, currentRent: null, currentAddress: "",
  priceFrom: null, priceTo: null, priceUnit: "rsf/year", currency: "USD", commencement: "", description: "",
} as const

export const REQUIREMENTS: Requirement[] = [
  { ...blank, id: "r01", tenant: "Amazon.com LLC", standardizedName: "Amazon.com, Inc.", industry: "Technology", contacts: [{ name: "Jim Stuy", role: "Broker", company: "CBRE" }], status: "active", submarkets: ["Outside NYC"], sizeMin: 20000, sizeMax: 40000, deskMin: 150, deskMax: 260, spaceType: "Office", listId: "l1", lead: "Enrique Sacasa", created: "10/20/22", leaseExpiration: "06/30/2027", currentSize: 32000, currentRent: 58, currentAddress: "410 Terry Ave N, Seattle, WA", priceFrom: 48, priceTo: 62, commencement: "01/01/2028", description: "Looking for a campus anchor with room to grow.", comments: [{ author: "Enrique Sacasa", text: "This is a comment", when: "1511 days ago" }] },
  { ...blank, id: "r02", tenant: "Google LLC", industry: "Technology", contacts: [{ name: "Abigail Barkwell", role: "Contact" }, { name: "Astro Teller", role: "Contact" }], status: "active", submarkets: [], sizeMin: null, sizeMax: null, spaceType: "Office", listId: "l1", lead: "Priya Nair", created: "10/12/22", leaseExpiration: "", comments: [] },
  { ...blank, id: "r03", tenant: "Goldman Sachs", industry: "Financial services", contacts: [{ name: "Elena Marchetti", role: "Broker", company: "JLL" }], status: "hot", submarkets: ["Midtown, New York", "Hudson Yards, New York"], sizeMin: 80000, sizeMax: 120000, spaceType: "Office", listId: "l2", lead: "Marcus Hale", created: "03/04/26", leaseExpiration: "12/31/2028", currentSize: 96000, currentRent: 112, currentAddress: "200 West St, New York, NY", priceFrom: 105, priceTo: 135, commencement: "07/01/2028", description: "Trading floor and a private client wing.", comments: [{ author: "Marcus Hale", text: "Touring two towers next week.", when: "2 days ago" }] },
  { ...blank, id: "r04", tenant: "Kirkland & Ellis", industry: "Legal", contacts: [{ name: "Tom Reyes", role: "Broker", company: "Cushman & Wakefield" }, { name: "Alisa Cho", role: "Contact" }], status: "prospect", submarkets: ["Midtown, New York"], sizeMin: 45000, sizeMax: 60000, spaceType: "Office", listId: "l2", lead: "Dana Okafor", created: "02/18/26", leaseExpiration: "09/30/2027", currentSize: 52000, currentRent: 96, currentAddress: "601 Lexington Ave, New York, NY", comments: [] },
  { ...blank, id: "r05", tenant: "Stripe, Inc.", industry: "Technology", contacts: [{ name: "Noor Haddad", role: "Contact" }], status: "under_offer", submarkets: ["Midtown South, New York"], sizeMin: 30000, sizeMax: 35000, deskMin: 180, deskMax: 220, spaceType: "Office", listId: "l1", lead: "Enrique Sacasa", created: "01/09/26", leaseExpiration: "03/31/2027", priceFrom: 90, priceTo: 110, commencement: "04/01/2027", comments: [{ author: "Enrique Sacasa", text: "Lease draft with counsel.", when: "5 days ago" }] },
  { ...blank, id: "r06", tenant: "Mount Sinai Health", industry: "Healthcare", contacts: [{ name: "Dr. Ruth Okoye", role: "Contact" }], status: "active", submarkets: ["Brooklyn, New York"], sizeMin: 12000, sizeMax: 18000, spaceType: "Medical office", listId: "l3", lead: "Priya Nair", created: "11/22/25", leaseExpiration: "", comments: [] },
  { ...blank, id: "r07", tenant: "Condé Nast", industry: "Media and advertising", contacts: [{ name: "Priscilla Dunn", role: "Broker", company: "Newmark" }], status: "on_hold", submarkets: ["Downtown, New York"], sizeMin: 70000, sizeMax: 90000, spaceType: "Office", listId: "l3", lead: "Marcus Hale", created: "08/14/25", leaseExpiration: "05/31/2029", currentSize: 85000, currentRent: 84, currentAddress: "1 World Trade Center, New York, NY", comments: [{ author: "Marcus Hale", text: "Paused until budget approval in Q3.", when: "30 days ago" }] },
  { ...blank, id: "r08", tenant: "Deloitte", industry: "Professional services", contacts: [{ name: "Kwame Asante", role: "Broker", company: "JLL" }], status: "prospect", submarkets: ["Hudson Yards, New York"], sizeMin: 150000, sizeMax: null, spaceType: "Office", listId: "l2", lead: "Dana Okafor", created: "04/02/26", leaseExpiration: "12/31/2030", comments: [] },
  { ...blank, id: "r09", tenant: "Warby Parker", industry: "Retail", contacts: [{ name: "Jess Lindqvist", role: "Contact" }], status: "hot", submarkets: ["Midtown South, New York"], sizeMin: 2500, sizeMax: 4000, spaceType: "Retail", listId: "l3", lead: "Enrique Sacasa", created: "05/11/26", leaseExpiration: "", comments: [] },
  { ...blank, id: "r10", tenant: "Columbia University", industry: "Education", contacts: [], status: "inactive", submarkets: ["Jersey City, New Jersey"], sizeMin: 25000, sizeMax: 30000, spaceType: "Flex", listId: "l3", lead: "Priya Nair", created: "06/30/24", leaseExpiration: "", comments: [] },
  { ...blank, id: "r11", tenant: "Morgan Stanley", industry: "Financial services", contacts: [{ name: "Hugo Brandt", role: "Broker", company: "CBRE" }], status: "complete", submarkets: ["Midtown, New York"], sizeMin: 200000, sizeMax: 240000, spaceType: "Office", listId: "l2", lead: "Marcus Hale", created: "12/05/24", leaseExpiration: "10/31/2026", currentSize: 220000, currentRent: 101, comments: [{ author: "Marcus Hale", text: "Signed. Moving to a deal.", when: "60 days ago" }] },
  { ...blank, id: "r12", tenant: "Datadog", industry: "Technology", contacts: [{ name: "Camille Vidal", role: "Contact" }], status: "active", submarkets: ["Midtown, New York", "Stamford, Connecticut"], sizeMin: 55000, sizeMax: 70000, deskMin: 300, deskMax: 380, spaceType: "Office", listId: "l1", lead: "Priya Nair", created: "03/27/26", leaseExpiration: "08/31/2027", comments: [] },
]

// ── Helpers ────────────────────────────────────────────────────────────────────

const compact = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}K` : String(n))
/** MM/DD/YY to a sortable YYMMDD string. */
const dateKey = (s: string) => (s ? `${s.slice(6, 8)}${s.slice(0, 2)}${s.slice(3, 5)}` : "")
const initials = (name: string) => name.split(" ").map(p => p[0]).slice(0, 2).join("").toUpperCase()

export function formatTargetSize(r: Pick<Requirement, "sizeMin" | "sizeMax">): string {
  const { sizeMin: a, sizeMax: b } = r
  if (a && b) return `${compact(a)} to ${compact(b)} sf`
  if (a) return `${compact(a)}+ sf`
  if (b) return `Up to ${compact(b)} sf`
  return ""
}

function sizeBucket(r: Requirement): string {
  const n = r.sizeMax ?? r.sizeMin
  if (n == null) return "Not specified"
  if (n < 10000) return "Under 10K sf"
  if (n < 25000) return "10K to 25K sf"
  if (n < 50000) return "25K to 50K sf"
  return "50K+ sf"
}
const INITIAL_VISIBILITY = { standardized: false, budget: false, commencement: false, leaseExpiration: false, currentSize: false, currentRent: false, currentAddress: false, description: false }
const SIZE_BUCKETS = ["Under 10K sf", "10K to 25K sf", "25K to 50K sf", "50K+ sf", "Not specified"]

const leaseYear = (r: Requirement) => r.leaseExpiration.slice(-4) || "Not specified"

const Dash = () => <span className="text-muted-foreground/40">{"-"}</span>
const Muted = ({ children }: { children: React.ReactNode }) => <span className="text-muted-foreground">{children}</span>

// ── Cells ──────────────────────────────────────────────────────────────────────

function TenantCell({ r }: { r: Requirement }) {
  return (
    <div className="flex items-center gap-2.5">
      <TenantAvatar name={r.tenant} />
      <span className="font-medium text-foreground">{r.tenant}</span>
    </div>
  )
}

function ContactsCell({ r }: { r: Requirement }) {
  if (r.contacts.length === 0) return <Dash />
  return (
    <span className="flex flex-wrap gap-x-1 text-muted-foreground">
      {r.contacts.map((c, i) => (
        <Tooltip key={c.name}>
          <TooltipTrigger render={<span className="cursor-default" />}>{c.name}{i < r.contacts.length - 1 ? "," : ""}</TooltipTrigger>
          <TooltipContent>{c.role}{c.company ? `, ${c.company}` : ""}</TooltipContent>
        </Tooltip>
      ))}
    </span>
  )
}

function StatusCell({ r, onChange }: { r: Requirement; onChange: (s: RequirementStatus) => void }) {
  return (
    <Select items={STATUS_OPTIONS} value={r.status} onValueChange={x => x && onChange(x as RequirementStatus)}>
      <SelectTrigger size="sm" className="w-32" aria-label={`Status for ${r.tenant}`} onClick={e => e.stopPropagation()}><SelectValue /></SelectTrigger>
      <SelectContent>{STATUS_OPTIONS.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
    </Select>
  )
}

function CommentCell({ r, onAdd }: { r: Requirement; onAdd: (text: string) => void }) {
  const [open, setOpen] = React.useState(false)
  const [text, setText] = React.useState("")
  const latest = r.comments[0]
  return (
    <div className="flex items-start gap-2" onClick={e => e.stopPropagation()}>
      <Avatar size="sm"><AvatarFallback>{initials(latest?.author ?? "Enrique Sacasa")}</AvatarFallback></Avatar>
      <div className="flex min-w-0 flex-col items-start">
        {latest && <span className="max-w-56 truncate text-sm text-foreground">{latest.text}</span>}
        {latest && <span className="text-xs text-muted-foreground">{latest.author}, {latest.when}</span>}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger render={<Button variant="link" size="sm" className="h-auto p-0 text-xs" />}>
            {r.comments.length > 1 ? `${r.comments.length} comments` : "Leave a comment"}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80">
            <div className="flex flex-col gap-3">
              {r.comments.map((c, i) => (
                <div key={i} className="flex flex-col gap-0.5 text-sm">
                  <span className="text-foreground">{c.text}</span>
                  <span className="text-xs text-muted-foreground">{c.author}, {c.when}</span>
                </div>
              ))}
              <Textarea aria-label="Comment" placeholder="Write a comment" value={text} onChange={e => setText(e.target.value)} />
              <Button size="sm" className="self-end" disabled={!text.trim()} onClick={() => { onAdd(text.trim()); setText(""); setOpen(false) }}>
                <MessageSquarePlus className="h-3.5 w-3.5" />Post
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}

// ── Bulk action bar ────────────────────────────────────────────────────────────

function BulkBar({ table, onAddToList }: { table: TanTable<Requirement>; onAddToList: (ids: string[]) => void }) {
  const rows = table.getSelectedRowModel().rows
  if (rows.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => table.resetRowSelection()}>
        {rows.length} selected<X className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>
      <Button variant="outline" size="sm" onClick={() => onAddToList(rows.map(r => r.original.id))}>Add to list</Button>
    </div>
  )
}

// ── Dialogs ────────────────────────────────────────────────────────────────────

const NEW_LIST = "__new__"

function AddToListDialog({ open, count, lists, onClose, onConfirm }: {
  open: boolean; count: number; lists: RequirementList[]; onClose: () => void; onConfirm: (listId: string, newName?: string) => void
}) {
  const [listId, setListId] = React.useState<string>("")
  const [name, setName] = React.useState("")
  React.useEffect(() => { if (open) { setListId(lists[0]?.id ?? NEW_LIST); setName("") } }, [open, lists])
  const items = [...lists.map(l => ({ value: l.id, label: l.name })), { value: NEW_LIST, label: "Create a new list" }]
  const valid = listId !== NEW_LIST || name.trim().length > 0
  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add to list</DialogTitle>
          <DialogDescription>{count === 1 ? "Add 1 requirement to a list." : `Add ${count} requirements to a list.`}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>List</Label>
            <Select items={items} value={listId || null} onValueChange={x => x && setListId(x as string)}>
              <SelectTrigger className="w-full" aria-label="List"><SelectValue /></SelectTrigger>
              <SelectContent>{items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {listId === NEW_LIST && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-list-name">List name</Label>
              <Input id="new-list-name" value={name} onChange={e => setName(e.target.value)} />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!valid} onClick={() => onConfirm(listId, listId === NEW_LIST ? name.trim() : undefined)}>Add</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EditListDialog({ list, onClose, onSave }: { list: RequirementList | null; onClose: () => void; onSave: (next: RequirementList) => void }) {
  const [name, setName] = React.useState("")
  const [members, setMembers] = React.useState<string[]>([])
  React.useEffect(() => { if (list) { setName(list.name); setMembers(list.members) } }, [list])
  return (
    <Dialog open={list !== null} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit list</DialogTitle>
          <DialogDescription>Rename the list or change who it is shared with.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-list-name">List name</Label>
            <Input id="edit-list-name" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Shared with</Label>
            <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
              {LEADS.map(u => {
                const on = members.includes(u)
                return (
                  <li key={u} className="flex items-center gap-3 px-3 py-2">
                    <Avatar size="sm"><AvatarFallback>{initials(u)}</AvatarFallback></Avatar>
                    <span className="flex-1 text-sm text-foreground">{u}</span>
                    <Button variant={on ? "outline" : "ghost"} size="sm" onClick={() => setMembers(m => (on ? m.filter(x => x !== u) : [...m, u]))}>
                      {on ? "Remove" : "Add"}
                    </Button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!name.trim()} onClick={() => list && onSave({ ...list, name: name.trim(), members })}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

export function RequirementsPage({ onAddRequirement, onEditRequirement, extraRequirements = [], overrides, removedIds = [] }: {
  onAddRequirement?: () => void
  onEditRequirement?: (r: Requirement) => void
  /** Requirements added this session, shown first. */
  extraRequirements?: Requirement[]
  /** Edited versions of list requirements, by id. */
  overrides?: Record<string, Requirement>
  /** Ids deleted this session. */
  removedIds?: string[]
}) {
  const [search, setSearch] = React.useState("")
  const [activeFilters, setActiveFilters] = React.useState<Record<string, string[]>>({})
  const lists = useRequirementLists()
  const setLists = setRequirementLists
  const [patches, setPatches] = React.useState<Record<string, Partial<Requirement>>>({})
  const [addToList, setAddToList] = React.useState<string[] | null>(null)
  const [editingList, setEditingList] = React.useState<RequirementList | null>(null)
  const [viewing, setViewing] = React.useState<Requirement | null>(null)

  const all = React.useMemo(
    () => [...extraRequirements, ...REQUIREMENTS.map(r => overrides?.[r.id] ?? r)].filter(r => !removedIds.includes(r.id)).map(r => ({ ...r, ...patches[r.id] })),
    [extraRequirements, overrides, patches, removedIds],
  )
  const listName = React.useCallback((id: string) => lists.find(l => l.id === id)?.name ?? "", [lists])

  function onToggle(key: string, value: string) { setActiveFilters(prev => toggleFilterValue(prev, key, value)) }
  function onClear(key: string) { setActiveFilters(prev => clearFilterKey(prev, key)) }
  function onClearAll() { setActiveFilters({}) }

  const filterDefs = React.useMemo(() => [
    { key: "listId", label: "List", options: lists.map(l => ({ label: l.name, value: l.id })) },
    { key: "lead", label: "Requirement lead", options: LEADS.map(v => ({ label: v, value: v })) },
    { key: "status", label: "Status", options: STATUS_OPTIONS.map(s => ({ label: s.label, value: s.value })) },
    { key: "_size", label: "Target size", options: SIZE_BUCKETS.map(v => ({ label: v, value: v })) },
    { key: "spaceType", label: "Space type", options: SPACE_TYPES.map(v => ({ label: v, value: v })) },
    { key: "industry", label: "Industry", options: INDUSTRIES.map(v => ({ label: v, value: v })) },
    { key: "_lxd", label: "Lease expiration", options: ["2026", "2027", "2028", "2029", "2030", "Not specified"].map(v => ({ label: v, value: v })) },
    { key: "_submarket", label: "Submarket", options: SUBMARKETS.map(v => ({ label: v, value: v })) },
  ], [lists])

  const filtered = React.useMemo(() => {
    let r = [...all]
    for (const [key, values] of Object.entries(activeFilters)) {
      if (!values.length) continue
      if (key === "_size") r = r.filter(x => values.includes(sizeBucket(x)))
      else if (key === "_lxd") r = r.filter(x => values.includes(leaseYear(x)))
      else if (key === "_submarket") r = r.filter(x => x.submarkets.some(s => values.includes(s)))
      else r = r.filter(x => values.includes(String(x[key as keyof Requirement] ?? "")))
    }
    if (search.trim()) {
      r = r.filter(x => matchesSearch({
        tenant: x.tenant, standardizedName: x.standardizedName ?? "", industry: x.industry, status: STATUS_LABEL[x.status],
        location: x.submarkets.join(" "), contacts: x.contacts.map(c => c.name).join(" "), lead: x.lead, list: listName(x.listId),
      }, search))
    }
    return r
  }, [all, activeFilters, search, listName])

  const patch = React.useCallback((id: string, change: Partial<Requirement>) => setPatches(p => ({ ...p, [id]: { ...p[id], ...change } })), [])

  const columns = React.useMemo<ColumnDef<Requirement>[]>(() => [
    {
      id: "tenant", accessorFn: r => r.tenant.toLowerCase(), meta: { label: "Tenant" }, aggregatedCell: () => null, enableHiding: false, size: 240,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Tenant" enableColumnPinning enableGrouping />,
      cell: ({ row }) => <TenantCell r={row.original} />,
    },
    {
      id: "standardized", accessorFn: r => r.standardizedName ?? "", meta: { label: "Standardized name" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Standardized name" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (row.original.standardizedName ? <Muted>{row.original.standardizedName}</Muted> : <Dash />),
    },
    {
      id: "industry", accessorFn: r => r.industry, meta: { label: "Industry" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Industry" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (row.original.industry ? <Muted>{row.original.industry}</Muted> : <Dash />),
    },
    {
      id: "contacts", accessorFn: r => r.contacts.map(c => c.name).join(", "), meta: { label: "Contacts and brokers" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Contacts and brokers" enableColumnPinning enableGrouping />,
      enableSorting: false,
      cell: ({ row }) => <ContactsCell r={row.original} />,
    },
    {
      id: "list", accessorFn: r => listName(r.listId), meta: { label: "List" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="List" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (listName(row.original.listId) ? <Muted>{listName(row.original.listId)}</Muted> : <Dash />),
    },
    {
      id: "lead", accessorFn: r => r.lead, meta: { label: "Requirement lead" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Requirement lead" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (row.original.lead ? <Muted>{row.original.lead}</Muted> : <Dash />),
    },
    {
      id: "status", accessorFn: r => STATUS_LABEL[r.status], meta: { label: "Status" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Status" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (
        <StatusCell r={row.original} onChange={s => { patch(row.original.id, { status: s }); toast.success("Requirement updated", { description: `${row.original.tenant} is now ${STATUS_LABEL[s].toLowerCase()}.` }) }} />
      ),
    },
    {
      id: "location", accessorFn: r => r.submarkets.join(", "), meta: { label: "Target location" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Target location" enableColumnPinning enableGrouping />,
      enableSorting: false,
      cell: ({ row }) => (row.original.submarkets.length ? <Muted>{row.original.submarkets.join(", ")}</Muted> : <Dash />),
    },
    {
      id: "size", accessorFn: r => r.sizeMax ?? r.sizeMin ?? 0, meta: { label: "Target size" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Target size" className="justify-end" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (formatTargetSize(row.original) ? <span className="block text-right tabular-nums text-muted-foreground">{formatTargetSize(row.original)}</span> : <span className="block text-right"><Dash /></span>),
    },
    {
      id: "desks", accessorFn: r => r.deskMax ?? r.deskMin ?? 0, meta: { label: "Desk count" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Desk count" className="justify-end" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (row.original.deskMin || row.original.deskMax ? <span className="block text-right tabular-nums text-muted-foreground">{row.original.deskMin ?? ""}{row.original.deskMin && row.original.deskMax ? " to " : ""}{row.original.deskMax ?? ""}</span> : <span className="block text-right"><Dash /></span>),
    },
    {
      id: "spaceType", accessorFn: r => r.spaceType, meta: { label: "Space type" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Space type" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (row.original.spaceType ? <Muted>{row.original.spaceType}</Muted> : <Dash />),
    },
    {
      id: "budget", accessorFn: r => r.priceTo ?? r.priceFrom ?? 0, meta: { label: "Target budget" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Target budget" className="justify-end" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (row.original.priceFrom || row.original.priceTo ? <span className="block text-right tabular-nums text-muted-foreground">{row.original.priceFrom ? `$${row.original.priceFrom}` : ""}{row.original.priceFrom && row.original.priceTo ? " to " : ""}{row.original.priceTo ? `$${row.original.priceTo}` : ""} {PRICE_UNITS.find(u => u.value === row.original.priceUnit)?.label}</span> : <span className="block text-right"><Dash /></span>),
    },
    {
      id: "commencement", accessorFn: r => dateKey(r.commencement), meta: { label: "Commencement" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Commencement" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (row.original.commencement ? <Muted>{row.original.commencement}</Muted> : <Dash />),
    },
    {
      id: "leaseExpiration", accessorFn: r => dateKey(r.leaseExpiration), meta: { label: "Lease expiration" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Lease expiration" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (row.original.leaseExpiration ? <Muted>{row.original.leaseExpiration}</Muted> : <Dash />),
    },
    {
      id: "currentSize", accessorFn: r => r.currentSize ?? 0, meta: { label: "Current size" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Current size" className="justify-end" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (row.original.currentSize ? <span className="block text-right tabular-nums text-muted-foreground">{compact(row.original.currentSize)} sf</span> : <span className="block text-right"><Dash /></span>),
    },
    {
      id: "currentRent", accessorFn: r => r.currentRent ?? 0, meta: { label: "Current rent" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Current rent" className="justify-end" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (row.original.currentRent ? <span className="block text-right tabular-nums text-muted-foreground">${row.original.currentRent}/sf/yr</span> : <span className="block text-right"><Dash /></span>),
    },
    {
      id: "currentAddress", accessorFn: r => r.currentAddress, meta: { label: "Current address" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Current address" enableColumnPinning enableGrouping />,
      cell: ({ row }) => (row.original.currentAddress ? <Muted>{row.original.currentAddress}</Muted> : <Dash />),
    },
    {
      id: "description", accessorFn: r => r.description, meta: { label: "Description" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Description" enableColumnPinning enableGrouping />,
      enableSorting: false,
      cell: ({ row }) => (row.original.description ? <span className="block max-w-64 truncate text-muted-foreground">{row.original.description}</span> : <Dash />),
    },
    {
      id: "created", accessorFn: r => dateKey(r.created), meta: { label: "Created" }, aggregatedCell: () => null,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Created" enableColumnPinning enableGrouping />,
      cell: ({ row }) => <Muted>{row.original.created}</Muted>,
    },
    {
      id: "comments", header: () => "Comments", enableSorting: false, meta: { label: "Comments" }, aggregatedCell: () => null,
      cell: ({ row }) => (
        <CommentCell
          r={row.original}
          onAdd={text => { patch(row.original.id, { comments: [{ author: "Enrique Sacasa", text, when: "Just now" }, ...row.original.comments] }); toast.success("Comment added") }}
        />
      ),
    },
    {
      id: "actions", header: () => null, enableSorting: false, enableHiding: false, size: 56,
      cell: ({ row }) => (
        <div className="flex justify-end" onClick={e => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-foreground" aria-label={`Actions for ${row.original.tenant}`} />}>
              <MoreHorizontal className="h-3.5 w-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={() => onEditRequirement?.(row.original)}>Edit</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setAddDealOpen(true)}>New deal from requirement</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setAddToList([row.original.id])}>Add to list</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [lists, patch, onEditRequirement])

  // The list header names the one list being filtered, or all requirements.
  const activeList = activeFilters.listId?.length === 1 ? lists.find(l => l.id === activeFilters.listId[0]) ?? null : null

  function confirmAddToList(listId: string, newName?: string) {
    const ids = addToList ?? []
    let target = listId
    if (newName) {
      target = `l${Date.now()}`
      setLists(prev => [...prev, { id: target, name: newName, members: ["Enrique Sacasa"] }])
    }
    setPatches(p => Object.fromEntries([...Object.entries(p), ...ids.map(id => [id, { ...p[id], listId: target }])]))
    toast.success("Added to list", { description: `${ids.length} ${ids.length === 1 ? "requirement" : "requirements"} added to ${newName ?? listName(listId)}.` })
    setAddToList(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <FilterBar
          search={search}
          onSearchChange={setSearch}
          filters={filterDefs}
          active={activeFilters}
          onToggle={onToggle}
          onClear={onClear}
          onClearAll={onClearAll}
          visibleCount={3}
        />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download className="h-3.5 w-3.5" />
              Export
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => toast.success("Export started", { description: "Your PDF will download shortly." })}><FileType2 className="h-3.5 w-3.5" />Download as PDF</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => toast.success("Export started", { description: "Your spreadsheet will download shortly." })}><FileSpreadsheet className="h-3.5 w-3.5" />Download as Excel</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <AiActionButton label="Requirements AI" tooltip="Add requirements with VTS AI" onClick={() => onAddRequirement?.()} />
        </div>
      </div>

      <div className={cardBase}>
        <DataTable
          data={{
            columns,
            rows: filtered,
            getRowId: r => r.id,
            initialSorting: [{ id: "tenant", desc: false }],
            initialState: { columnVisibility: INITIAL_VISIBILITY },
            pageSize: 10,
            pageSizeOptions: [10, 25, 100],
            emptyMessage: "No requirements found.",
            features: { globalFilter: false, rowSelection: true, columnOrdering: true, columnFilters: false, columnPinning: true, grouping: true },
          }}
          onRowClick={setViewing}
          isRowClickable={() => true}
          getRowLabel={r => `Open ${r.tenant}`}
          toolbar={table => (
            <>
              <h2 className="text-base font-semibold text-foreground">{activeList?.name ?? "All requirements"}</h2>
              {activeList && (
                <>
                  <AvatarGroup>
                    {activeList.members.slice(0, 5).map(m => (
                      <Tooltip key={m}>
                        <TooltipTrigger render={<Avatar size="sm" />}><AvatarFallback>{initials(m)}</AvatarFallback></TooltipTrigger>
                        <TooltipContent>{m}</TooltipContent>
                      </Tooltip>
                    ))}
                  </AvatarGroup>
                  <Button variant="ghost" size="icon" className="size-7" aria-label="Edit list" onClick={() => setEditingList(activeList)}><Pencil className="h-3.5 w-3.5" /></Button>
                </>
              )}
              <BulkBar table={table} onAddToList={setAddToList} />
            </>
          )}
        />
      </div>

      <AddToListDialog open={addToList !== null} count={addToList?.length ?? 0} lists={lists} onClose={() => setAddToList(null)} onConfirm={confirmAddToList} />
      <RequirementProfile r={viewing} onClose={() => setViewing(null)} onEdit={onEditRequirement} />
      <EditListDialog
        list={editingList}
        onClose={() => setEditingList(null)}
        onSave={next => { setLists(prev => prev.map(l => (l.id === next.id ? next : l))); setEditingList(null); toast.success("List updated") }}
      />
    </div>
  )
}
