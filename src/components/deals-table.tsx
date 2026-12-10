import * as React from "react"
import type { Row, Table as TanTable } from "@tanstack/react-table"
import {
  Bell, BellRing, AlertTriangle, CheckCircle2, ChevronDown, Hourglass, Info, Sparkle, Lock, MoreHorizontal, Star, X,
} from "lucide-react"
import { cn, agentIconBtn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DraftUpdateDialog, PEER_P75, buildDraft } from "@/components/draft-update-dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { TenantAvatar } from "@/components/tenant-avatar"
import { AgentBtn } from "@/components/agent-btn"
import { getLatestHumanUpdate, getEncumbranceCount, getDealHealth, DealHealthPopover } from "@/components/deal-profile"
import { dealMeta, dealTerms, rentMetrics } from "@/lib/deals-meta"
import type { Deal } from "@/components/deals-page"

// Deals list table, built on the shared DataTable. Modeled on the live deals list: contact, switchable size and
// rent columns, proposal state, starring and reminders, an expandable deal terms row, an activity popover and
// bulk actions.

export type Stage = Deal["stage"]
export const STAGES: Stage[] = ["Inquiry", "Touring", "Proposal", "LOI", "Legal", "Lease Out", "Executed"]
const LOCKED_STAGE: Stage = "Executed"

export function daysSince(iso: string) {
  const now = new Date("2026-07-16")
  return Math.floor((now.getTime() - new Date(iso).getTime()) / 86400000)
}

const STALE_DAYS = 14
const fmtDays = (n: number) => `${n} ${n === 1 ? "day" : "days"}`
function idleDays(d: Deal) { return Math.max(0, daysSince(d.lastUpdated)) }
function isStale(d: Deal) { return d.stage !== LOCKED_STAGE && idleDays(d) >= STALE_DAYS }
// Mock benchmarks: stable per deal so sorting and filtering behave.
function seed(d: Deal) { return Array.from(d.id).reduce((a, c) => a + c.charCodeAt(0), 0) }
function stageDays(d: Deal) { return idleDays(d) + 2 + (seed(d) % 45) }
function similarDays(d: Deal) { return 6 + (seed(d) % 12) }
function overDays(d: Deal) { return Math.max(0, idleDays(d) - similarDays(d)) }

/** AI action for a stale deal. Same button, hover glow, ping and sparkle as the agent icon button. */
function NudgeBtn({ onClick }: { onClick: () => void }) {
  const [hovered, setHovered] = React.useState(false)
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="secondary"
            onClick={e => { e.stopPropagation(); onClick() }}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            className={cn(agentIconBtn,"relative overflow-visible transition-all duration-300", hovered &&"agent-btn-active scale-105","active:scale-95")}
          />
        }
      >
        <span className={cn(
          "agent-glow-blob pointer-events-none absolute inset-[-5px] rounded-full opacity-0 blur-[8px] transition-opacity duration-400",
          "bg-gradient-to-br from-primary/80 via-primary to-primary/70",
          hovered && "opacity-40"
        )} />
        {hovered && <span className="pointer-events-none absolute inset-0 rounded-[inherit] bg-primary/40 animate-sparkle-ping" />}
        <Sparkle className={cn("agent-sparkle-icon relative z-10 h-3.5 w-3.5 transition-transform duration-300", hovered && "scale-105")} />
        <span className="relative z-10">Follow up</span>
      </TooltipTrigger>
      <TooltipContent side="top">
        <div className="flex items-center gap-1.5"><Sparkle className="h-3 w-3" />Draft a follow-up with VTS AI</div>
      </TooltipContent>
    </Tooltip>
  )
}

export function fmtSf(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(0)}K sf` : `${n} sf`
}

const usd = (n: number) => `$${n.toFixed(2)}`
const stageIndex = (s: Stage) => STAGES.indexOf(s)
const HEALTH_RANK: Record<string, number> = { strong: 0, "on-track": 1, caution: 2, "at-risk": 3 }

type Entry = { message: string; name: string; timestamp: string }
type Dialogs =
  | { kind: "stage" | "comment" | "requirement" | "tim"; ids: string[] }
  | { kind: "complete" | "dead"; ids: string[] }
  | null

function Dash() {
  return <span className="text-muted-foreground/50">-</span>
}

function NumCell({ children }: { children: React.ReactNode }) {
  return <span className="block text-right tabular-nums">{children}</span>
}

const COLUMN_LABELS: Record<string, string> = {
  tenant: "Tenant", contact: "Contact", dealType: "Deal type", asset: "Asset", floor: "Floor", space: "Space",
  seekingSf: "Seeking area", sf: "Total area", stage: "Stage", proposal: "Approval", status: "Health",
  update: "Latest update", lastUpdated: "Last updated", encumbrances: "Encumbrances", ner: "NER", budgetNer: "Budget NER", nerVariance: "NER vs budget", star: "Starred", reminder: "Reminder", nerMonth: "NER ($/sf/mo)",
  baseYear: "Base rent ($/sf/yr)", baseMonth: "Base rent ($/sf/mo)", totalBase: "Total base rent ($/yr)",
  grossYear: "Gross rent ($/sf/yr)", grossMonth: "Gross rent ($/sf/mo)",
  inStage: "In stage", idle: "Idle", nudge: "Follow up", over: "Over",
}

function numHeader(title: string): ColumnDef<Deal>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className="justify-end" />
}

function textHeader(title: string): ColumnDef<Deal>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}

// ── Cells ──────────────────────────────────────────────────────────────────────

function UpdateCell({ deal, extra, onPost }: { deal: Deal; extra: Entry[]; onPost: (id: string, message: string) => void }) {
  const [open, setOpen] = React.useState(false)
  const [draft, setDraft] = React.useState("")
  const latest = getLatestHumanUpdate(deal.id, deal.stage)
  const entries: Entry[] = [
    ...extra,
    ...(latest ? [latest] : []),
    { message: `Deal moved to ${deal.stage}`, name: "System", timestamp: `${Math.max(daysSince(deal.lastUpdated), 1)}d ago` },
  ]
  const shown = extra[0] ?? latest
  function post() {
    const text = draft.trim()
    if (!text) return
    onPost(deal.id, text)
    setDraft("")
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="ghost" className="h-auto w-full min-w-0 flex-col items-start gap-0.5 px-0 py-0 text-left whitespace-normal hover:bg-transparent" />}>
        {shown ? (
          <>
            <span className="flex w-full items-baseline justify-between gap-2">
              <span className="truncate text-xs font-semibold text-foreground">{shown.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{shown.timestamp}</span>
            </span>
            <span className="line-clamp-2 text-xs leading-snug text-muted-foreground">{shown.message}</span>
          </>
        ) : (
          <span className="text-xs text-primary">Leave an update</span>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-80 flex-col gap-3 p-3">
        <p className="text-sm font-semibold text-foreground">Activity</p>
        <ul className="flex max-h-56 flex-col gap-3 overflow-y-auto">
          {entries.map((e, i) => (
            <li key={`${e.timestamp}-${i}`} className="flex flex-col gap-0.5">
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">{e.name}</span>
                <span className="text-xs text-muted-foreground">{e.timestamp}</span>
              </span>
              <span className="text-xs leading-snug text-muted-foreground">{e.message}</span>
            </li>
          ))}
        </ul>
        <Textarea
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder="Leave an update"
          rows={2}
          aria-label={`Update for ${deal.tenant}`}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => { setDraft(""); setOpen(false) }}>Cancel</Button>
          <Button size="sm" disabled={!draft.trim()} onClick={post}>Post</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function TermsRow({ deal }: { deal: Deal }) {
  const t = dealTerms(deal)
  const locked = deal.stage === LOCKED_STAGE
  const stats = [
    { label: "Base rent", value: t.baseRent > 0 ? `${usd(t.baseRent)}/sf/yr` : "Not set" },
    { label: "Free rent", value: t.baseRent > 0 ? `${t.freeRentMonths} months` : "Not set" },
    { label: "Escalation", value: t.escalation },
    { label: "Term", value: t.term },
    { label: "Variance to budget", value: t.variance === null ? "Not set" : `${t.variance >= 0 ? "+" : ""}${t.variance.toFixed(1)}%` },
  ]
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map(s => (
          <div key={s.label} className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="text-sm font-medium tabular-nums text-foreground">{s.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center gap-2">
        {locked && (
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex items-center gap-1 text-xs text-muted-foreground" />}>
              <Lock className="h-3.5 w-3.5" />Locked
            </TooltipTrigger>
            <TooltipContent>Terms are locked after the deal is executed.</TooltipContent>
          </Tooltip>
        )}
        <Button variant="outline" size="sm" disabled={locked}>New terms</Button>
        <Button variant="outline" size="sm" disabled={locked}>Edit</Button>
        <Button variant="outline" size="sm" disabled={locked}>Delete</Button>
      </div>
    </div>
  )
}

// ── Bulk action bar ────────────────────────────────────────────────────────────

function BulkBar({ table, onOpen }: { table: TanTable<Deal>; onOpen: (kind: NonNullable<Dialogs>["kind"], ids: string[]) => void }) {
  const ids = table.getSelectedRowModel().rows.map(r => r.original.id)
  if (ids.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => table.resetRowSelection()}>
        {ids.length} selected<X className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>
      <Button variant="outline" size="sm" onClick={() => onOpen("stage", ids)}>Change stage</Button>
      <Button variant="outline" size="sm" onClick={() => onOpen("comment", ids)}>Comment</Button>
      <Button variant="outline" size="sm" onClick={() => onOpen("requirement", ids)}>Add requirement</Button>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon" className="size-8" aria-label="More bulk actions" />}>
          <MoreHorizontal className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-48">
          <DropdownMenuItem onClick={() => onOpen("tim", ids)}>Add to TIM list</DropdownMenuItem>
          <DropdownMenuItem onClick={() => onOpen("complete", ids)}>Complete deals</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => onOpen("dead", ids)}>Move to dead</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

// ── Table ──────────────────────────────────────────────────────────────────────

const TIM_LISTS = ["Q1 tour targets", "Large block prospects", "Renewal watch list"]
const REQUIREMENT_TYPES = ["Office", "Retail", "Coworking", "Storage"]

// A filter on one of these brings its columns into view, and clearing the filter takes them out again.
const FILTER_COLUMNS: Record<string, string[]> = {
  approval: ["proposal"],
  inactivity: ["idle", "nudge"],
  health: ["status"],
  dealType: ["dealType"],
}

export function DealsTable({ deals, onDealClick, onEdit, activeFilters }: {
  deals: Deal[]
  activeFilters?: Record<string, string[]>
  onDealClick?: (deal: Deal, initialTab?: string) => void
  onEdit?: (deal: Deal) => void
}) {
  const [starred, setStarred] = React.useState<Set<string>>(new Set())
  const [reminders, setReminders] = React.useState<Set<string>>(new Set())
  const [stageOverrides, setStageOverrides] = React.useState<Record<string, Stage>>({})
  const [comments, setComments] = React.useState<Record<string, Entry[]>>({})
  const [dead, setDead] = React.useState<Set<string>>(new Set())
  const [dialog, setDialog] = React.useState<Dialogs>(null)
  const [nudgeFor, setNudgeFor] = React.useState<Deal | null>(null)
  const [pickedStage, setPickedStage] = React.useState<Stage>("Proposal")
  const [pickedList, setPickedList] = React.useState(TIM_LISTS[0])
  const [pickedReq, setPickedReq] = React.useState(REQUIREMENT_TYPES[0])
  const [reqSf, setReqSf] = React.useState("")
  const [commentDraft, setCommentDraft] = React.useState("")
  const tableRef = React.useRef<TanTable<Deal> | null>(null)

  const stageOf = React.useCallback((d: Deal): Stage => stageOverrides[d.id] ?? d.stage, [stageOverrides])
  const rows = React.useMemo(() => deals.filter(d => !dead.has(d.id)).map(d => ({ ...d, stage: stageOf(d) })), [deals, dead, stageOf])

  function toggle(setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) {
    setter(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })
  }
  function postComment(id: string, message: string) {
    setComments(prev => ({ ...prev, [id]: [{ message, name: "You", timestamp: "Just now" }, ...(prev[id] ?? [])] }))
  }
  function openDialog(kind: NonNullable<Dialogs>["kind"], ids: string[]) {
    setCommentDraft(""); setReqSf("")
    setDialog({ kind, ids })
  }
  function closeDialog(clearSelection = false) {
    setDialog(null)
    if (clearSelection) tableRef.current?.resetRowSelection()
  }

  const dialogDeals = dialog ? deals.filter(d => dialog.ids.includes(d.id)) : []
  const lockedCount = dialogDeals.filter(d => stageOf(d) === LOCKED_STAGE).length

  const columns = React.useMemo<ColumnDef<Deal>[]>(() => {
    const defs: ColumnDef<Deal>[] = [
      {
        id: "star",
        accessorFn: d => (starred.has(d.id) ? 1 : 0),
        header: () => <span className="sr-only">Starred</span>,
        enableHiding: false,
        enableSorting: false,
        size: 32,
        minSize: 32,
        cell: ({ row }: { row: Row<Deal> }) => {
          const d = row.original
          const isStarred = starred.has(d.id)
          return (
            <Button
              variant="ghost"
              size="icon"
              className="-mx-1 size-6 text-muted-foreground"
              aria-label={isStarred ? `Unstar ${d.tenant} deal` : `Star ${d.tenant} deal`}
              aria-pressed={isStarred}
              onClick={e => { e.stopPropagation(); toggle(setStarred, d.id) }}
            >
              <Star className={cn("h-3.5 w-3.5", isStarred && "fill-current text-warning")} />
            </Button>
          )
        },
      },
      {
        id: "tenant",
        accessorFn: d => d.tenant.toLowerCase(),
        header: textHeader("Tenant"),
        enableHiding: false,
        size: 220,
        cell: ({ row }: { row: Row<Deal> }) => (
          <div className="flex min-w-0 items-center gap-2.5">
            <TenantAvatar name={row.original.tenant} />
            <span className="truncate text-sm font-medium text-foreground">{row.original.tenant}</span>
          </div>
        ),
      },
      {
        id: "stage",
        accessorFn: d => stageIndex(d.stage),
        header: textHeader("Stage"),
        size: 150,
        cell: ({ row }) => {
          const d = row.original
          const locked = d.stage === LOCKED_STAGE
          if (locked) {
            return (
              <Tooltip>
                <TooltipTrigger render={<span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground" />}>
                  <Lock className="h-3.5 w-3.5" />{d.stage}
                </TooltipTrigger>
                <TooltipContent>Stage is locked after the deal is executed.</TooltipContent>
              </Tooltip>
            )
          }
          return (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" className="w-full min-w-30 justify-between" />}>
                <span className="truncate">{d.stage}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-36">
                {STAGES.filter(s => s !== LOCKED_STAGE).map(s => (
                  <DropdownMenuItem key={s} className={cn(d.stage === s && "font-medium text-primary")} onClick={() => setStageOverrides(prev => ({ ...prev, [d.id]: s }))}>
                    {s}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
      },
      {
        id: "proposal",
        accessorFn: d => dealMeta(d).approval,
        header: textHeader("Approval"),
        cell: ({ row }) => {
          const approval = dealMeta(row.original).approval
          if (approval === "Approved") {
            return (
              <Tooltip>
                <TooltipTrigger render={<span className="inline-flex items-center gap-1.5 text-sm text-success" />}>
                  <CheckCircle2 className="h-4 w-4" />Approved
                </TooltipTrigger>
                <TooltipContent>Proposal approved</TooltipContent>
              </Tooltip>
            )
          }
          if (approval === "Your approval") {
            return (
              <Tooltip>
                <TooltipTrigger render={<span className="inline-flex items-center gap-1.5 text-sm text-destructive" />}>
                  <AlertTriangle className="h-4 w-4" />Your approval
                </TooltipTrigger>
                <TooltipContent>Needs your approval</TooltipContent>
              </Tooltip>
            )
          }
          if (approval === "In approval") {
            return (
              <Tooltip>
                <TooltipTrigger render={<span className="inline-flex items-center gap-1.5 text-sm text-primary" />}>
                  <Hourglass className="h-4 w-4" />In approval
                </TooltipTrigger>
                <TooltipContent>Waiting on other approvers</TooltipContent>
              </Tooltip>
            )
          }
          return null
        },
      },
      {
        id: "inStage",
        accessorFn: stageDays,
        header: numHeader("In stage"),
        cell: ({ row }) => <NumCell><span className="text-sm text-foreground/80">{fmtDays(stageDays(row.original))}</span></NumCell>,
      },
      {
        id: "idle",
        accessorFn: idleDays,
        header: numHeader("Idle"),
        cell: ({ row }) => {
          const d = row.original
          if (!isStale(d)) return <NumCell><span className="text-sm text-foreground/80">{fmtDays(idleDays(d))}</span></NumCell>
          return (
            <div className="flex items-center justify-end gap-1.5 text-sm font-medium text-warning">
              {fmtDays(idleDays(d))}
              <Tooltip>
                <TooltipTrigger render={<span className="inline-flex" aria-label="Why this deal is idle" />}>
                  <Info className="h-3.5 w-3.5" />
                </TooltipTrigger>
                <TooltipContent className="max-w-56">
                  Similar deals are typically idle {fmtDays(similarDays(d))}. This deal is {fmtDays(overDays(d))} over, so a follow-up may help keep it moving.
                </TooltipContent>
              </Tooltip>
            </div>
          )
        },
      },
      {
        id: "nudge",
        accessorFn: (d: Deal) => (isStale(d) ? 1 : 0),
        header: textHeader("Follow up"),
        size: 100,
        cell: ({ row }) => isStale(row.original)
          ? <NudgeBtn onClick={() => setNudgeFor(row.original)} />
          : <Dash />,
      },
      {
        id: "status",
        accessorFn: d => HEALTH_RANK[getDealHealth(d.id, d.stage as never).score] ?? 1,
        header: textHeader("Health"),
        cell: ({ row }) => {
          const d = row.original
          const cfg = getDealHealth(d.id, d.stage as never)
          return (
            <DealHealthPopover dealId={d.id} stage={d.stage as never} onShowTasks={() => onDealClick?.(d, "tasks")}>
              <span className={cn("inline-flex cursor-pointer items-center rounded-full border px-2 py-0.5 text-xs font-medium transition-opacity hover:opacity-80", cfg.cls)}>{cfg.label}</span>
            </DealHealthPopover>
          )
        },
      },
      {
        id: "update",
        accessorFn: d => d.lastUpdated,
        header: textHeader("Latest update"),
        size: 200,
        cell: ({ row }) => <div className="w-44 max-w-44"><UpdateCell deal={row.original} extra={comments[row.original.id] ?? []} onPost={postComment} /></div>,
      },
      {
        id: "lastUpdated",
        accessorFn: d => d.lastUpdated,
        header: textHeader("Last updated"),
        cell: ({ row }) => {
          const days = daysSince(row.original.lastUpdated)
          return <span className="whitespace-nowrap text-sm text-foreground/80">{days <= 0 ? "Today" : days === 1 ? "1 day ago" : days < 7 ? `${days} days ago` : new Date(`${row.original.lastUpdated}T12:00:00`).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "2-digit" })}</span>
        },
      },
      {
        id: "contact",
        accessorFn: d => d.contact ?? "",
        header: textHeader("Contact"),
        cell: ({ row }) => {
          const d = row.original
          if (!d.contact) return <Dash />
          const m = dealMeta(d)
          return (
            <Tooltip>
              <TooltipTrigger render={<span className="block max-w-36 truncate text-sm text-foreground/80" />}>{d.contact}</TooltipTrigger>
              <TooltipContent className="flex flex-col gap-0.5">
                <span className="font-medium">{d.contact}</span>
                <span>{m.email}</span>
                <span>{m.phone}</span>
              </TooltipContent>
            </Tooltip>
          )
        },
      },
      {
        id: "dealType",
        accessorFn: d => d.dealType,
        header: textHeader("Deal type"),
        cell: ({ row }) => <Badge variant="secondary">{row.original.dealType}</Badge>,
      },
      {
        id: "reminder",
        accessorFn: d => (reminders.has(d.id) ? 1 : 0),
        header: textHeader("Reminder"),
        size: 100,
        cell: ({ row }) => reminders.has(row.original.id)
          ? (
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex text-primary" aria-label="Reminder set" />}><BellRing className="h-3.5 w-3.5" /></TooltipTrigger>
              <TooltipContent>Reminder set</TooltipContent>
            </Tooltip>
          )
          : <Dash />,
      },
      {
        id: "asset",
        accessorFn: d => d.asset.toLowerCase(),
        header: textHeader("Asset"),
        cell: ({ row }) => <span className="block max-w-36 truncate text-sm text-foreground/80">{row.original.asset}</span>,
      },
      {
        id: "floor",
        accessorFn: d => d.floor,
        header: textHeader("Floor"),
        cell: ({ row }) => (row.original.floor ? <span className="text-sm text-muted-foreground">{row.original.floor}</span> : <Dash />),
      },
      {
        id: "space",
        accessorFn: d => d.space,
        header: textHeader("Space"),
        cell: ({ row }) => (row.original.space ? <span className="block max-w-28 truncate text-sm text-muted-foreground">{row.original.space}</span> : <Dash />),
      },
      {
        id: "seekingSf",
        accessorFn: d => dealMeta(d).seekingSf,
        header: numHeader("Seeking area"),
        cell: ({ row }) => <NumCell>{fmtSf(dealMeta(row.original).seekingSf)}</NumCell>,
      },
      {
        id: "sf",
        accessorFn: d => d.sf,
        header: numHeader("Total area"),
        cell: ({ row }) => <NumCell><span className="font-medium text-foreground">{fmtSf(row.original.sf)}</span></NumCell>,
      },
      {
        id: "encumbrances",
        accessorFn: d => getEncumbranceCount(d.id),
        header: numHeader("Encumbrances"),
        cell: ({ row }) => {
          const count = getEncumbranceCount(row.original.id)
          if (count === 0) return <NumCell><Dash /></NumCell>
          return <NumCell><span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-destructive px-2 text-sm font-bold text-white">{count}</span></NumCell>
        },
      },
      {
        id: "ner",
        accessorFn: d => d.ner,
        header: numHeader("NER"),
        cell: ({ row }) => <NumCell>{row.original.ner > 0 ? <span className="font-medium text-foreground">{usd(row.original.ner)}</span> : <Dash />}</NumCell>,
      },
      {
        id: "budgetNer",
        accessorFn: d => d.budgetNer,
        header: numHeader("Budget NER"),
        cell: ({ row }) => <NumCell>{row.original.budgetNer > 0 ? usd(row.original.budgetNer) : <Dash />}</NumCell>,
      },
      {
        id: "nerVariance",
        accessorFn: d => (d.budgetNer > 0 ? (d.ner - d.budgetNer) / d.budgetNer : 0),
        header: numHeader("NER vs budget"),
        cell: ({ row }) => {
          const d = row.original
          if (d.ner <= 0 || d.budgetNer <= 0) return <NumCell><Dash /></NumCell>
          const diff = d.ner - d.budgetNer
          const pct = Math.round((diff / d.budgetNer) * 100)
          return <NumCell><span className={cn("text-sm font-medium", diff >= 0 ? "text-success" : "text-destructive")}>{diff >= 0 ? "+" : ""}{pct}%</span></NumCell>
        },
      },
      ...([
        { id: "nerMonth", title: "NER ($/sf/mo)", get: (d: Deal) => rentMetrics(d).nerMonth },
        { id: "baseYear", title: "Base rent ($/sf/yr)", get: (d: Deal) => rentMetrics(d).baseYear },
        { id: "baseMonth", title: "Base rent ($/sf/mo)", get: (d: Deal) => rentMetrics(d).baseMonth },
        { id: "totalBase", title: "Total base rent ($/yr)", get: (d: Deal) => rentMetrics(d).totalBase },
        { id: "grossYear", title: "Gross rent ($/sf/yr)", get: (d: Deal) => rentMetrics(d).grossYear },
        { id: "grossMonth", title: "Gross rent ($/sf/mo)", get: (d: Deal) => rentMetrics(d).grossMonth },
      ].map(c => ({
        id: c.id,
        accessorFn: c.get,
        header: numHeader(c.title),
        cell: ({ row }: { row: Row<Deal> }) => {
          const v = c.get(row.original)
          if (v <= 0) return <NumCell><Dash /></NumCell>
          return <NumCell>{c.id === "totalBase" ? `$${Math.round(v).toLocaleString()}` : usd(v)}</NumCell>
        },
      })) as ColumnDef<Deal>[]),
      {
        id: "over",
        accessorFn: overDays,
        header: numHeader("Over"),
        cell: ({ row }) => {
          const n = overDays(row.original)
          return <NumCell><span className={cn("text-sm", n > 0 ? "text-destructive" : "text-foreground/80")}>{fmtDays(n)}</span></NumCell>
        },
      },
      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        size: 72,
        cell: ({ row }) => {
          const d = row.original
          return (
            <div className="flex items-center justify-end gap-0.5">
              <AgentBtn entity="Deal" label={`${d.tenant}, ${d.dealType}, ${d.sf.toLocaleString()} sf, ${d.space} at ${d.asset}, stage: ${d.stage}${d.note ? `, ${d.note}` : ""}`} />
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-7 text-muted-foreground" aria-label={`Actions for ${d.tenant}`} />}>
                  <MoreHorizontal className="h-4 w-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem onClick={() => toggle(setReminders, d.id)}>
                    {reminders.has(d.id) ? <><Bell className="mr-2 h-3.5 w-3.5" />Clear reminder</> : <><BellRing className="mr-2 h-3.5 w-3.5" />Set reminder</>}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onEdit?.(d)}>Edit</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => openDialog("tim", [d.id])}>Add to TIM list</DropdownMenuItem>
                  <DropdownMenuItem disabled={d.stage === LOCKED_STAGE} onClick={() => openDialog("complete", [d.id])}>Complete deal</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => openDialog("dead", [d.id])}>Move to dead</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        },
      },
    ]
    return defs.map(c => ({ ...c, meta: { label: COLUMN_LABELS[c.id ?? ""] } }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [starred, reminders, comments, onDealClick, onEdit])

  const filterKey = Object.keys(FILTER_COLUMNS).filter(k => activeFilters?.[k]?.length).join()
  const shownByFilter = React.useRef<Set<string>>(new Set())
  React.useEffect(() => {
    const table = tableRef.current
    if (!table) return
    const wanted = new Set(filterKey.split(",").filter(Boolean).flatMap(k => FILTER_COLUMNS[k]))
    const change: Record<string, boolean> = {}
    wanted.forEach(id => { if (!shownByFilter.current.has(id)) change[id] = true })
    shownByFilter.current.forEach(id => { if (!wanted.has(id)) change[id] = false })
    shownByFilter.current = wanted
    if (Object.keys(change).length) table.setColumnVisibility(prev => ({ ...prev, ...change }))
  }, [filterKey])

  const dialogTitle = dialog?.ids.length === 1 ? "this deal" : `${dialog?.ids.length ?? 0} deals`

  return (
    <>
      <DataTable
        data={{ columns, rows, getRowId: d => d.id, initialSorting: [{ id: "idle", desc: true }], pageSize: 10, pageSizeOptions: [10, 25, 50], emptyMessage: "No deals match your filters.", features: { globalFilter: false, rowSelection: true, expanding: true, columnFilters: false, columnOrdering: true }, initialState: {
          // Same default columns and order as the VTS app deals table.
          columnOrder: ["__select__", "__expand__", "star", "tenant", "dealType", "sf", "asset", "stage", "proposal", "status", "idle", "nudge", "ner", "contact", "update", "lastUpdated", "actions"],
          columnVisibility: {
            proposal: false, inStage: false, idle: false, nudge: false, status: false, dealType: false, reminder: false,
            floor: false, space: false, seekingSf: false, budgetNer: false, nerVariance: false, nerMonth: false, baseYear: false,
            baseMonth: false, totalBase: false, grossYear: false, grossMonth: false, encumbrances: false, over: false,
          },
        } }}
        getRowCanExpand={row => Boolean(row.original.term)}
        renderSubComponent={({ row }) => <TermsRow deal={row.original} />}
        onRowClick={d => onDealClick?.(d, undefined)}
        getRowLabel={d => `Open ${d.tenant} deal at ${d.asset}`}
        toolbar={table => {
          tableRef.current = table
          return <BulkBar table={table} onOpen={openDialog} />
        }}
      />

      <Dialog open={dialog?.kind === "stage"} onOpenChange={o => { if (!o) closeDialog() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change stage</DialogTitle>
            <DialogDescription>Move {dialogTitle} to a new stage.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>New stage</Label>
              <Select value={pickedStage} onValueChange={v => { if (v) setPickedStage(v as Stage) }}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STAGES.filter(s => s !== LOCKED_STAGE).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {lockedCount > 0 && (
              <p className="text-sm text-muted-foreground">
                {lockedCount === 1 ? "1 selected deal is locked and will not change." : `${lockedCount} selected deals are locked and will not change.`}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => closeDialog()}>Cancel</Button>
            <Button
              disabled={lockedCount === dialogDeals.length}
              onClick={() => {
                setStageOverrides(prev => {
                  const next = { ...prev }
                  dialogDeals.filter(d => stageOf(d) !== LOCKED_STAGE).forEach(d => { next[d.id] = pickedStage })
                  return next
                })
                closeDialog(true)
              }}
            >
              Change stage
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog?.kind === "comment"} onOpenChange={o => { if (!o) closeDialog() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Comment</DialogTitle>
            <DialogDescription>Add the same update to {dialogTitle}.</DialogDescription>
          </DialogHeader>
          <Textarea value={commentDraft} onChange={e => setCommentDraft(e.target.value)} rows={4} placeholder="Leave an update" aria-label="Comment" />
          <DialogFooter>
            <Button variant="outline" onClick={() => closeDialog()}>Cancel</Button>
            <Button
              disabled={!commentDraft.trim()}
              onClick={() => { dialogDeals.forEach(d => postComment(d.id, commentDraft.trim())); closeDialog(true) }}
            >
              Post update
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog?.kind === "requirement"} onOpenChange={o => { if (!o) closeDialog() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add requirement</DialogTitle>
            <DialogDescription>Add a space requirement to {dialogTitle}.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Requirement type</Label>
              <Select value={pickedReq} onValueChange={v => { if (v) setPickedReq(v as string) }}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REQUIREMENT_TYPES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="req-sf">Size (sf)</Label>
              <Input id="req-sf" inputMode="numeric" value={reqSf} onChange={e => setReqSf(e.target.value.replace(/[^\d]/g, ""))} placeholder="25000" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => closeDialog()}>Cancel</Button>
            <Button disabled={!reqSf} onClick={() => closeDialog(true)}>Add requirement</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog?.kind === "tim"} onOpenChange={o => { if (!o) closeDialog() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add to TIM list</DialogTitle>
            <DialogDescription>Add the tenants on {dialogTitle} to a tenant intelligence list.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label>List</Label>
            <Select value={pickedList} onValueChange={v => { if (v) setPickedList(v as string) }}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TIM_LISTS.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => closeDialog()}>Cancel</Button>
            <Button onClick={() => closeDialog(true)}>Add to list</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={dialog?.kind === "complete"} onOpenChange={o => { if (!o) closeDialog() }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Complete {dialogTitle}?</AlertDialogTitle>
            <AlertDialogDescription>The stage will move to Executed and the stage and terms will be locked.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              setStageOverrides(prev => { const n = { ...prev }; dialogDeals.forEach(d => { n[d.id] = LOCKED_STAGE }); return n })
              closeDialog(true)
            }}>Complete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={dialog?.kind === "dead"} onOpenChange={o => { if (!o) closeDialog() }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move {dialogTitle} to dead?</AlertDialogTitle>
            <AlertDialogDescription>Dead deals leave the active pipeline. You can reopen them from the deal profile.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              setDead(prev => { const n = new Set(prev); dialogDeals.forEach(d => n.add(d.id)); return n })
              closeDialog(true)
            }}>Move to dead</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <DraftUpdateDialog
        open={nudgeFor !== null}
        tenant={nudgeFor?.tenant}
        noun="follow-up"
        initialText={nudgeFor ? buildDraft(nudgeFor, stageDays(nudgeFor), PEER_P75[nudgeFor.stage] ?? 45, idleDays(nudgeFor)) : ""}
        onClose={() => setNudgeFor(null)}
        onPost={() => setNudgeFor(null)}
      />
    </>
  )
}
