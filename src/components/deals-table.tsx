import * as React from "react"
import type { Row, Table as TanTable } from "@tanstack/react-table"
import {
  ChevronDown, Eye, EyeOff, Info, Sparkle, Lock, MoreHorizontal, Star, UsersRound, X,
} from "lucide-react"
import { cn, agentIconBtn } from "@/lib/utils"
import { DealTypeBadge } from "@/components/deal-type-badge"
import { Button } from "@/components/ui/button"
import { DraftUpdateDialog, PEER_P75, buildDraft } from "@/components/draft-update-dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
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
import { getLatestHumanUpdate } from "@/components/deal-profile"
import { dealMeta, dealTours, marketBenchmark, marketEngagement, rentMetrics, standardizedTenantName } from "@/lib/deals-meta"
import { relationshipFor, TenantRelationshipLink } from "@/components/tenant-relationship"
import { DealTermsRow } from "@/components/deals-list-terms"
import { ReminderPopover } from "@/components/deals-list-reminders"
import { StageChangeDialog, DEAD_STAGE, type StageChange } from "@/components/deals-list-stage-dialog"
import {
  addDealActivity, getDealsTablePrefs, toggleStarredDeal, updateDealsTablePrefs, useDealActivity, useDealsTablePrefs, usePrivacyMode, useStarredDeals,
} from "@/lib/deals-list-store"
import type { Deal } from "@/components/deals-page"
import { staleLimitFor } from "@/lib/thresholds"

// Deals list table, built on the shared DataTable. Modeled on the live deals list: contact, switchable size and
// rent columns, proposal state, starring and reminders, an expandable deal terms row, an activity popover and
// bulk actions.

export type Stage = Deal["stage"]
export const STAGES: Stage[] = ["Inquiry", "Touring", "Proposal", "LOI", "Legal", "Lease Out", "Executed"]
const LOCKED_STAGE: Stage = "Executed"
const HIDDEN = "Hidden"

export function daysSince(iso: string) {
  const now = new Date("2026-07-16")
  return Math.floor((now.getTime() - new Date(iso).getTime()) / 86400000)
}

const STANDARDIZED_TIP = "VTS has linked this tenant to their standardized tenants. This enables you to view other deals and leases with this tenant in the portfolio."

function idleDays(d: Deal) { return Math.max(0, daysSince(d.lastUpdated)) }
// Mock benchmarks: stable per deal so sorting and filtering behave.
function seed(d: Deal) { return Array.from(d.id).reduce((a, c) => a + c.charCodeAt(0), 0) }
export function stageDays(d: Deal) { return idleDays(d) + 2 + (seed(d) % 45) }

/** Sample probability by stage. A deal can carry its own value; the deal form already has a Probability field. */
const STAGE_PROBABILITY: Record<string, number> = { Inquiry: 10, Touring: 25, Proposal: 40, LOI: 60, Legal: 80, "Lease Out": 90, Executed: 100 }
export const dealProbability = (d: Deal) => d.probability ?? STAGE_PROBABILITY[d.stage] ?? 0
export const PROBABILITY_BANDS = [
  { id: "lt25", label: "Under 25%", test: (n: number) => n < 25 },
  { id: "25-49", label: "25% to 49%", test: (n: number) => n >= 25 && n < 50 },
  { id: "50-74", label: "50% to 74%", test: (n: number) => n >= 50 && n < 75 },
  { id: "75+", label: "75% and above", test: (n: number) => n >= 75 },
]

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

const relationshipCount = (d: Deal) => Math.max(0, relationshipFor(d).others)
const usd = (n: number) => `$${n.toFixed(2)}`
const stageIndex = (s: Stage) => STAGES.indexOf(s)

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
  tenant: "Tenant", dealType: "Deal type", space: "Space", seekingSf: "Requirement size", sf: "Total size", asset: "Asset", stage: "Stage", ner: "NER/size/yr",
  contact: "Contact", update: "Comment", lastUpdated: "Last updated", nudge: "Follow up", star: "Starred",
  probability: "Probability", daysInStage: "Days in stage", relationship: "Tenant relationship", views: "Company views", potential: "Potential tenants", vsSubmarket: "Vs submarket", vsMarket: "Vs market",
}

function numHeader<T = Deal>(title: string): ColumnDef<T>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className="justify-end" />
}

function textHeader<T = Deal>(title: string): ColumnDef<T>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}

// ── Cells ──────────────────────────────────────────────────────────────────────

function UpdateCell({ deal, extra, onPost }: { deal: Deal; extra: Entry[]; onPost: (id: string, message: string) => void }) {
  const tours = dealTours(deal)
  const [open, setOpen] = React.useState(false)
  const [draft, setDraft] = React.useState("")
  const latest = getLatestHumanUpdate(deal.id, deal.stage)
  const entries: Entry[] = [
    ...extra,
    ...tours,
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

// ── Bulk action bar ────────────────────────────────────────────────────────────

function BulkBar({ table, onOpen }: { table: TanTable<Deal>; onOpen: (kind: NonNullable<Dialogs>["kind"], ids: string[]) => void }) {
  const rows = table.getSelectedRowModel().rows
  const ids = rows.map(r => r.original.id)
  if (ids.length === 0) return null
  const anyLocked = rows.some(r => r.original.stage === LOCKED_STAGE)
  const lockedTip = "A selected deal is executed, so its stage is locked. Clear it from the selection to continue."
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => table.resetRowSelection()}>
        {ids.length} selected<X className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>
      {anyLocked ? (
        <Tooltip>
          <TooltipTrigger render={<span tabIndex={0} />}><Button variant="outline" size="sm" disabled>Change stage</Button></TooltipTrigger>
          <TooltipContent className="max-w-56">{lockedTip}</TooltipContent>
        </Tooltip>
      ) : (
        <Button variant="outline" size="sm" onClick={() => onOpen("stage", ids)}>Change stage</Button>
      )}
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
          <DropdownMenuItem disabled={anyLocked} onClick={() => onOpen("dead", ids)}>Move to dead{anyLocked ? " (a selected deal is locked)" : ""}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

// ── Rent metric ────────────────────────────────────────────────────────────────

type RentMetricKey =
  | "ner_per_area_per_year" | "ner_per_area_per_month"
  | "base_rent_per_year" | "base_rent_per_month"
  | "base_rent_per_area_per_year" | "base_rent_per_area_per_month"
  | "total_base_rent"
  | "gross_rent_per_area_per_year" | "gross_rent_per_area_per_month"

interface RentMetricOption { key: RentMetricKey; label: string; tooltip?: string; value: (d: Deal) => number; whole?: boolean }

const STEPPED_RENT_TIP = "If there is base rent escalation, this displays the year 1 base rent amount."
const GROSS_RENT_TIP = "Gross rent: base rent + rent escalation + recoveries + percentage rent + other income in month 1"

/** The rent columns of the VTS deals table. The Rent metric menu shows exactly one at a time. */
const RENT_METRICS: RentMetricOption[] = [
  { key: "ner_per_area_per_year", label: "NER (price/sf/yr)", value: d => rentMetrics(d).nerYear },
  { key: "ner_per_area_per_month", label: "NER (price/sf/mo)", value: d => rentMetrics(d).nerMonth },
  { key: "base_rent_per_year", label: "Base rent (price/yr)", tooltip: STEPPED_RENT_TIP, whole: true, value: d => rentMetrics(d).baseYear * d.sf },
  { key: "base_rent_per_month", label: "Base rent (price/mo)", tooltip: STEPPED_RENT_TIP, whole: true, value: d => (rentMetrics(d).baseYear * d.sf) / 12 },
  { key: "base_rent_per_area_per_year", label: "Base rent (price/sf/yr)", tooltip: STEPPED_RENT_TIP, value: d => rentMetrics(d).baseYear },
  { key: "base_rent_per_area_per_month", label: "Base rent (price/sf/mo)", tooltip: STEPPED_RENT_TIP, value: d => rentMetrics(d).baseMonth },
  { key: "total_base_rent", label: "Total base rent", tooltip: "Base rent over the full term, including base rent escalations, after free rent.", whole: true, value: d => rentMetrics(d).totalBase },
  { key: "gross_rent_per_area_per_year", label: "Gross rent (price/sf/yr)", tooltip: GROSS_RENT_TIP, value: d => rentMetrics(d).grossYear },
  { key: "gross_rent_per_area_per_month", label: "Gross rent (price/sf/mo)", tooltip: GROSS_RENT_TIP, value: d => rentMetrics(d).grossMonth },
]

const DEFAULT_RENT_METRIC: RentMetricKey = "ner_per_area_per_year"

function fmtRent(n: number, whole?: boolean) {
  return whole ? `$${Math.round(n).toLocaleString()}` : usd(n)
}

function RentMetricOptions({ value, onChange }: { value: RentMetricKey; onChange: (key: RentMetricKey) => void }) {
  return (
    <DropdownMenuRadioGroup value={value} onValueChange={v => onChange(v as RentMetricKey)}>
      <DropdownMenuLabel className="px-3 pt-2.5 pb-1 text-xs">Rent metric</DropdownMenuLabel>
      <div className="px-1 pb-1.5">
        {RENT_METRICS.map(m => <DropdownMenuRadioItem key={m.key} value={m.key}>{m.label}</DropdownMenuRadioItem>)}
      </div>
    </DropdownMenuRadioGroup>
  )
}

// ── Table ──────────────────────────────────────────────────────────────────────

const TIM_LISTS = ["Q1 tour targets", "Large block prospects", "Renewal watch list"]
const REQUIREMENT_TYPES = ["Office", "Retail", "Coworking", "Storage"]

/** Settings the user last chose: hidden columns and page size. Read once, when the table first renders. */
function savedTableState() {
  const prefs = getDealsTablePrefs()
  return {
    // The columns and order of the VTS deals table, then Follow up. Requirement size, Follow up and Vs market start hidden.
    columnOrder: ["__select__", "__expand__", "star", "tenant", "relationship", "dealType", "seekingSf", "sf", "asset", "space", "stage", "daysInStage", "probability", "ner", "vsSubmarket", "vsMarket", "views", "potential", "contact", "update", "lastUpdated", "nudge", "actions"],
    columnVisibility: { seekingSf: false, nudge: false, vsSubmarket: false, vsMarket: false, ...prefs.columnVisibility },
    pagination: { pageIndex: 0, pageSize: prefs.pageSize },
  }
}

export function DealsTable({ deals, onDealClick, onEdit }: {
  deals: Deal[]
  onDealClick?: (deal: Deal, initialTab?: string) => void
  onEdit?: (deal: Deal) => void
}) {
  const [initialState] = React.useState(savedTableState)
  const prefs = useDealsTablePrefs()
  const rentKey = (RENT_METRICS.some(m => m.key === prefs.rentKey) ? prefs.rentKey : DEFAULT_RENT_METRIC) as RentMetricKey
  const rentMetric = RENT_METRICS.find(m => m.key === rentKey) ?? RENT_METRICS[0]
  const privacy = usePrivacyMode()
  const starredList = useStarredDeals()
  const starred = React.useMemo(() => new Set(starredList), [starredList])
  const comments = useDealActivity()
  const [stageOverrides, setStageOverrides] = React.useState<Record<string, Stage>>({})
  const [dead, setDead] = React.useState<Set<string>>(new Set())
  const [dialog, setDialog] = React.useState<Dialogs>(null)
  const [nudgeFor, setNudgeFor] = React.useState<Deal | null>(null)
  const [dialogStage, setDialogStage] = React.useState<string>("Proposal")
  const [pickedList, setPickedList] = React.useState(TIM_LISTS[0])
  const [pickedReq, setPickedReq] = React.useState(REQUIREMENT_TYPES[0])
  const [reqSf, setReqSf] = React.useState("")
  const [commentDraft, setCommentDraft] = React.useState("")
  const tableRef = React.useRef<TanTable<Deal> | null>(null)

  const stageOf = React.useCallback((d: Deal): Stage => stageOverrides[d.id] ?? d.stage, [stageOverrides])
  const rows = React.useMemo(() => deals.filter(d => !dead.has(d.id)).map(d => ({ ...d, stage: stageOf(d) })), [deals, dead, stageOf])

  function postComment(id: string, message: string) { addDealActivity(id, message) }
  function openDialog(kind: NonNullable<Dialogs>["kind"], ids: string[], stage?: string) {
    setCommentDraft(""); setReqSf("")
    if (kind === "stage" || kind === "dead") setDialogStage(kind === "dead" ? DEAD_STAGE : (stage ?? "Proposal"))
    setDialog({ kind, ids })
  }
  function applyStageChange(change: StageChange) {
    const targets = dialogDeals.filter(d => stageOf(d) !== LOCKED_STAGE)
    const isDead = change.stage === DEAD_STAGE
    if (isDead) setDead(prev => { const n = new Set(prev); targets.forEach(d => n.add(d.id)); return n })
    else setStageOverrides(prev => { const n = { ...prev }; targets.forEach(d => { n[d.id] = change.stage as Stage }); return n })
    targets.forEach(d => {
      const parts = [`Stage changed from ${stageOf(d)} to ${change.stage}.`]
      if (change.reasons.length) parts.push(`Reasons: ${change.reasons.join(", ")}.`)
      if (change.comment) parts.push(change.comment)
      if (change.files.length) parts.push(`Attached ${change.files.length === 1 ? change.files[0] : `${change.files.length} files`}.`)
      addDealActivity(d.id, parts.join(" "))
    })
    closeDialog(true)
  }
  function closeDialog(clearSelection = false) {
    setDialog(null)
    if (clearSelection) tableRef.current?.resetRowSelection()
  }

  const dialogDeals = dialog ? deals.filter(d => dialog.ids.includes(d.id)) : []
  const lockedCount = dialogDeals.filter(d => stageOf(d) === LOCKED_STAGE).length
  const dialogDealsStaged = dialogDeals.map(d => ({ ...d, stage: stageOf(d) }))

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
              onClick={e => { e.stopPropagation(); toggleStarredDeal(d.id) }}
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
        size: 208,
        cell: ({ row }: { row: Row<Deal> }) => {
          const d = row.original
          const standardized = standardizedTenantName(d.tenant)
          return (
            <div className="flex min-w-0 items-center gap-2.5">
              {privacy
                ? <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground ring-1 ring-border/30"><EyeOff className="h-3.5 w-3.5" /></span>
                : <TenantAvatar name={d.tenant} />}
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium text-foreground">{privacy ? HIDDEN : d.tenant}</span>
                {!privacy && standardized && (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <span className="truncate">{standardized}</span>
                    <Tooltip>
                      <TooltipTrigger render={<span className="inline-flex" />}><Info className="size-3 shrink-0" /></TooltipTrigger>
                      <TooltipContent className="max-w-64">{STANDARDIZED_TIP}</TooltipContent>
                    </Tooltip>
                  </span>
                )}
              </div>
            </div>
          )
        },
      },
      {
        id: "relationship",
        accessorFn: d => relationshipCount(d),
        header: textHeader("Tenant relationship"),
        size: 176,
        cell: ({ row }) => privacy ? <Dash /> : <TenantRelationshipLink deal={row.original} />,
      },
      {
        id: "views",
        accessorFn: d => marketEngagement(d).companyViews,
        header: numHeader("Company views"),
        size: 156,
        cell: ({ row }) => (
          <NumCell>
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex cursor-default items-center gap-1.5 text-sm text-foreground" />}>
                <Eye className="size-3.5 text-muted-foreground" aria-hidden />{marketEngagement(row.original).companyViews}
              </TooltipTrigger>
              <TooltipContent>{marketEngagement(row.original).companyViews} company views in the market</TooltipContent>
            </Tooltip>
          </NumCell>
        ),
      },
      {
        id: "potential",
        accessorFn: d => marketEngagement(d).potentialTenants,
        header: numHeader("Potential tenants"),
        size: 164,
        cell: ({ row }) => (
          <NumCell>
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex cursor-default items-center gap-1.5 text-sm text-foreground" />}>
                <UsersRound className="size-3.5 text-muted-foreground" aria-hidden />{marketEngagement(row.original).potentialTenants}
              </TooltipTrigger>
              <TooltipContent>{marketEngagement(row.original).potentialTenants} potential tenants in the market</TooltipContent>
            </Tooltip>
          </NumCell>
        ),
      },
      {
        id: "stage",
        accessorFn: d => stageIndex(d.stage),
        header: textHeader("Stage"),
        enableHiding: false,
        size: 144,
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
                  <DropdownMenuItem key={s} className={cn(d.stage === s && "font-medium text-primary")} onClick={() => openDialog("stage", [d.id], s)}>
                    {s}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
      },
      {
        id: "nudge",
        accessorFn: (d: Deal) => idleDays(d),
        header: textHeader("Follow up"),
        size: 100,
        cell: ({ row }) => <NudgeBtn onClick={() => setNudgeFor(row.original)} />,
      },
      {
        id: "update",
        accessorFn: d => d.lastUpdated,
        header: textHeader("Comment"),
        enableSorting: false,
        enableHiding: false,
        size: 200,
        cell: ({ row }) => <div className="w-44 max-w-44"><UpdateCell deal={row.original} extra={comments[row.original.id] ?? []} onPost={postComment} /></div>,
      },
      {
        id: "probability",
        accessorFn: d => dealProbability(d),
        header: numHeader("Probability"),
        size: 124,
        cell: ({ row }) => <span className="tabular-nums text-sm text-foreground/80">{dealProbability(row.original)}%</span>,
      },
      {
        id: "daysInStage",
        accessorFn: d => stageDays(d),
        header: numHeader("Days in stage"),
        size: 140,
        cell: ({ row }) => {
          const n = stageDays(row.original)
          const limit = staleLimitFor(row.original.stage)
          const flagged = n >= limit
          return (
            <Tooltip>
              <TooltipTrigger render={<span className={cn("tabular-nums text-sm cursor-default", flagged ? "font-medium text-warning-text" : "text-foreground/80")} />}>{n}</TooltipTrigger>
              <TooltipContent>{flagged ? `Flagged: ${n} days in ${row.original.stage}, limit ${limit}.` : `${n} days in ${row.original.stage}, flagged at ${limit}.`}</TooltipContent>
            </Tooltip>
          )
        },
      },
      {
        id: "lastUpdated",
        accessorFn: d => d.lastUpdated,
        header: textHeader("Last updated"),
        enableHiding: false,
        cell: ({ row }) => {
          const days = daysSince(row.original.lastUpdated)
          return <span className="whitespace-nowrap text-sm text-foreground/80">{days <= 0 ? "Today" : days === 1 ? "1 day ago" : days < 7 ? `${days} days ago` : new Date(`${row.original.lastUpdated}T12:00:00`).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "2-digit" })}</span>
        },
        size: 140,
      },
      {
        id: "contact",
        accessorFn: d => d.contact ?? "",
        header: textHeader("Contact"),
        enableSorting: false,
        enableHiding: false,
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
        size: 128,
      },
      {
        id: "asset",
        accessorFn: d => d.asset.toLowerCase(),
        header: textHeader("Asset"),
        enableHiding: false,
        size: 224,
        cell: ({ row }) => <span className="block truncate text-sm text-foreground/80">{row.original.asset}</span>,
      },
      {
        id: "dealType",
        accessorFn: d => d.dealType,
        header: textHeader("Deal type"),
        enableHiding: false,
        size: 116,
        cell: ({ row }) => <DealTypeBadge dealType={row.original.dealType} />,
      },
      {
        id: "space",
        accessorFn: d => [d.floor, d.space].filter(Boolean).join(", "),
        header: textHeader("Space"),
        enableHiding: false,
        size: 96,
        cell: ({ row }) => {
          const space = [row.original.floor, row.original.space].filter(Boolean).join(", ")
          if (privacy) return <span className="block truncate text-sm text-muted-foreground">{HIDDEN}</span>
          return space ? <span className="block truncate text-sm text-muted-foreground">{space}</span> : <Dash />
        },
      },
      {
        id: "seekingSf",
        accessorFn: d => dealMeta(d).seekingSf,
        header: numHeader("Requirement size"),
        cell: ({ row }) => <NumCell>{privacy ? "•••" : fmtSf(dealMeta(row.original).seekingSf)}</NumCell>,
      },
      {
        id: "sf",
        accessorFn: d => d.sf,
        header: numHeader("Total size"),
        cell: ({ row }) => <NumCell><span className="font-medium text-foreground">{privacy ? "•••" : fmtSf(row.original.sf)}</span></NumCell>,
        size: 112,
      },
      {
        id: "ner",
        accessorFn: d => rentMetric.value(d),
        header: ({ column, table }) => {
          const title = <DataTableColumnHeader column={column} table={table} title={rentMetric.label} className="justify-end" />
          if (!rentMetric.tooltip) return title
          return (
            <Tooltip>
              <TooltipTrigger render={<div className="flex justify-end" />}>{title}</TooltipTrigger>
              <TooltipContent className="max-w-64">{rentMetric.tooltip}</TooltipContent>
            </Tooltip>
          )
        },
        enableHiding: false,
        cell: ({ row }) => {
          const v = rentMetric.value(row.original)
          return <NumCell>{v > 0 ? <span className="font-medium text-foreground">{fmtRent(v, rentMetric.whole)}</span> : <Dash />}</NumCell>
        },
        size: 164,
      },
      ...(["submarket", "market"] as const).map((basis): ColumnDef<Deal> => ({
        id: basis === "market" ? "vsMarket" : "vsSubmarket",
        accessorFn: d => { const b = marketBenchmark(d, basis); return b > 0 && d.ner > 0 ? ((d.ner - b) / b) * 100 : 0 },
        header: numHeader(basis === "market" ? "Vs market" : "Vs submarket"),
        size: 144,
        cell: ({ row }) => {
          const d = row.original
          const b = marketBenchmark(d, basis)
          if (b <= 0 || d.ner <= 0) return <NumCell><Dash /></NumCell>
          const v = ((d.ner - b) / b) * 100
          return (
            <NumCell>
              <Tooltip>
                <TooltipTrigger render={<span className={cn("cursor-default text-sm font-medium", v >= 0 ? "text-success" : "text-destructive")} />}>{v >= 0 ? "+" : ""}{v.toFixed(1)}%</TooltipTrigger>
                <TooltipContent>NER {usd(d.ner)} against a sample {basis} benchmark of {usd(b)}</TooltipContent>
              </Tooltip>
            </NumCell>
          )
        },
      })),
      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        size: 104,
        cell: ({ row }) => {
          const d = row.original
          return (
            <div className="flex items-center justify-end gap-0.5">
              <ReminderPopover deal={d} />
              <AgentBtn entity="Deal" label={`${d.tenant}, ${d.dealType}, ${d.sf.toLocaleString()} sf, ${d.space} at ${d.asset}, stage: ${d.stage}${d.note ? `, ${d.note}` : ""}`} />
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-7 text-muted-foreground" aria-label={`Actions for ${d.tenant}`} />}>
                  <MoreHorizontal className="h-4 w-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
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
  }, [starred, comments, onDealClick, onEdit, rentMetric, privacy])

  const dialogTitle = dialog?.ids.length === 1 ? "this deal" : `${dialog?.ids.length ?? 0} deals`

  return (
    <>
      <DataTable
        data={{ columns, rows, getRowId: d => d.id, initialSorting: [{ id: "lastUpdated", desc: true }], pageSize: initialState.pagination?.pageSize, pageSizeOptions: [10, 25, 50], emptyMessage: "No deals match your filters.", features: { columnResizing: true, globalFilter: false, rowSelection: true, expanding: true, columnFilters: false, columnOrdering: true }, initialState }}
        getRowCanExpand={row => Boolean(row.original.term)}
        renderSubComponent={({ row }) => <DealTermsRow deal={row.original} />}
        onRowClick={d => onDealClick?.(d, undefined)}
        getRowLabel={d => (privacy ? `Open deal at ${d.asset}` : `Open ${d.tenant} deal at ${d.asset}`)}
        columnMenuExtra={<RentMetricOptions value={rentKey} onChange={key => updateDealsTablePrefs({ rentKey: key })} />}
        onStateChange={st => {
          const size = st.pagination.pageSize
          const vis = st.columnVisibility
          const cur = getDealsTablePrefs()
          if (size !== cur.pageSize || JSON.stringify(vis) !== JSON.stringify(cur.columnVisibility)) updateDealsTablePrefs({ pageSize: size, columnVisibility: vis })
        }}
        toolbar={table => {
          tableRef.current = table
          return (
            <>
              <BulkBar table={table} onOpen={openDialog} />
            </>
          )
        }}
      />

      <StageChangeDialog
        open={dialog?.kind === "stage" || dialog?.kind === "dead"}
        deals={dialogDealsStaged}
        stages={STAGES.filter(st => st !== LOCKED_STAGE)}
        initialStage={dialogStage}
        lockedCount={lockedCount}
        onCancel={() => closeDialog()}
        onConfirm={applyStageChange}
      />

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
