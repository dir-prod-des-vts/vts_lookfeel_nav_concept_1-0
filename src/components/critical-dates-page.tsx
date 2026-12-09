import * as React from "react"
import { cn } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { FilterBar, toggleFilterValue, clearFilterKey } from "@/components/filter-chip"
import {
  Clock, Bell, CheckCircle2, FileText, History, MoreHorizontal, ExternalLink,
  Download, FileType2, FileSpreadsheet, ChevronDown,
} from "lucide-react"
import { TenantAvatar } from "@/components/tenant-avatar"
import { KpiBar } from "@/components/kpi-bar"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { ADDITIONAL_CRITICAL_DATES } from "@/lib/critical-dates-new"


// ── Types ──────────────────────────────────────────────────────────────────────

type DateCategory = "Expiring" | "Renewal" | "Option" | "Rent commencement" | "TI deadline" | "Inspection" | "Notice"
type DateUrgency  = "Critical" | "Upcoming" | "Monitoring" | "Completed"
type ActionStatus = "Pending" | "Notice sent" | "Awaiting response" | "Resolved"

interface ActivityEntry {
  id: string
  timestamp: string
  user: string
  action: string
  note?: string
}

interface CriticalDateRow {
  id: string
  asset: string
  tenant: string
  suite: string
  sf: number
  dateType: DateCategory
  urgency: DateUrgency
  date: string
  dateSortable: number
  monthsOut: number
  noticePeriod: string
  noticeDeadline?: string
  responsible: string
  notes: string
  leaseId?: string
  draftAction?: string
  status: ActionStatus
  activityLog: ActivityEntry[]
}


interface AssetRef { id: string; name: string }

// ── Data ──────────────────────────────────────────────────────────────────────

const ROWS: CriticalDateRow[] = [
  {
    id: "1", asset: "VTS Tower Headquarters", tenant: "Pfizer", suite: "Suite 1200",
    sf: 117000, dateType: "Expiring", urgency: "Critical", date: "Sep 15, 2026",
    dateSortable: 20260915, monthsOut: 0, noticePeriod: "12 months",
    noticeDeadline: "Sep 15, 2025", responsible: "Asset Manager", leaseId: "l1",
    notes: "Tenant evaluating renewal vs relocation",
    draftAction: undefined,
    status: "Notice sent",
    activityLog: [
      { id: "a1", timestamp: "Sep 1, 2026 · 9:14 AM", user: "Enrique Sacasa", action: "Notice sent", note: "Sent formal notice to Pfizer counsel via email. Awaiting written response." },
      { id: "a2", timestamp: "Aug 15, 2026 · 2:00 PM", user: "Enrique Sacasa", action: "Note added", note: "Pfizer touring alternative spaces on Park Ave." },
    ],
  },
  {
    id: "2", asset: "VTS Tower Headquarters", tenant: "Morgan Stanley", suite: "Floors 8-11",
    sf: 116000, dateType: "Expiring", urgency: "Critical", date: "Nov 1, 2026",
    dateSortable: 20261101, monthsOut: 2, noticePeriod: "12 months",
    noticeDeadline: "Nov 1, 2025", responsible: "Asset Manager", leaseId: "l2",
    notes: "LOI in negotiation",
    draftAction: undefined,
    status: "Awaiting response",
    activityLog: [
      { id: "b1", timestamp: "Aug 20, 2026 · 11:30 AM", user: "Enrique Sacasa", action: "Notice sent", note: "Termination notice delivered per lease terms." },
    ],
  },
  {
    id: "3", asset: "VTS Tower Headquarters", tenant: "Deloitte LLP", suite: "Suite 500",
    sf: 43000, dateType: "Rent commencement", urgency: "Upcoming", date: "Dec 1, 2026",
    dateSortable: 20261201, monthsOut: 3, noticePeriod: "N/A",
    noticeDeadline: undefined, responsible: "Property Manager", leaseId: "l3",
    notes: "Confirm TI completion before rent start",
    draftAction: "Draft commencement letter",
    status: "Pending",
    activityLog: [],
  },
  {
    id: "4", asset: "VTS Tower Headquarters", tenant: "KPMG", suite: "Suite 3400",
    sf: 117000, dateType: "Renewal", urgency: "Upcoming", date: "Jan 31, 2027",
    dateSortable: 20270131, monthsOut: 5, noticePeriod: "9 months",
    noticeDeadline: "Apr 30, 2026", responsible: "Leasing Agent", leaseId: "l4",
    notes: "Renewal window opens",
    draftAction: "Draft renewal proposal",
    status: "Pending",
    activityLog: [],
  },
  {
    id: "5", asset: "VTS Tower Headquarters", tenant: "Ernst & Young", suite: "Suite 2200",
    sf: 80100, dateType: "Option", urgency: "Upcoming", date: "Mar 1, 2027",
    dateSortable: 20270301, monthsOut: 6, noticePeriod: "90 days",
    noticeDeadline: "Dec 1, 2026", responsible: "Asset Manager", leaseId: "l5",
    notes: "Contraction option -- reduces by 20,000 sf",
    draftAction: undefined,
    status: "Pending",
    activityLog: [],
  },
  {
    id: "6", asset: "VTS Tower Headquarters", tenant: "HSBC Holdings", suite: "Suite 900",
    sf: 69300, dateType: "Notice", urgency: "Upcoming", date: "Apr 15, 2027",
    dateSortable: 20270415, monthsOut: 7, noticePeriod: "10 business days",
    noticeDeadline: "Apr 1, 2027", responsible: "Legal", leaseId: "l6",
    notes: "ROFO latest notice date on FL9",
    draftAction: "Draft ROFO notice",
    status: "Pending",
    activityLog: [],
  },
  {
    id: "7", asset: "VTS Tower Headquarters", tenant: "Latham & Watkins", suite: "Floors 14-15",
    sf: 119000, dateType: "Renewal", urgency: "Monitoring", date: "May 1, 2027",
    dateSortable: 20270501, monthsOut: 8, noticePeriod: "9 months",
    noticeDeadline: "Aug 1, 2026", responsible: "Leasing Agent", leaseId: "l7",
    notes: "Renewal window opens -- strong retention candidate",
    draftAction: "Draft renewal proposal",
    status: "Pending",
    activityLog: [],
  },
  {
    id: "8", asset: "VTS Tower Headquarters", tenant: "JPMorgan Chase", suite: "Floor 6",
    sf: 55800, dateType: "Option", urgency: "Monitoring", date: "Jun 30, 2027",
    dateSortable: 20270630, monthsOut: 10, noticePeriod: "60 days",
    noticeDeadline: "May 1, 2027", responsible: "Asset Manager", leaseId: "l8",
    notes: "Expansion option deadline -- adjacent floor available",
    draftAction: undefined,
    status: "Pending",
    activityLog: [],
  },
  {
    id: "9", asset: "VTS Tower Headquarters", tenant: "Skadden Arps", suite: "Suite 1800",
    sf: 91200, dateType: "TI deadline", urgency: "Critical", date: "Oct 1, 2026",
    dateSortable: 20261001, monthsOut: 1, noticePeriod: "N/A",
    noticeDeadline: undefined, responsible: "Property Manager", leaseId: "l9",
    notes: "TI work must be complete by this date per lease",
    draftAction: undefined,
    status: "Pending",
    activityLog: [],
  },
  {
    id: "10", asset: "VTS Tower Headquarters", tenant: "Citigroup", suite: "Floors 20-22",
    sf: 134000, dateType: "Expiring", urgency: "Monitoring", date: "Mar 31, 2028",
    dateSortable: 20280331, monthsOut: 19, noticePeriod: "12 months",
    noticeDeadline: "Mar 31, 2027", responsible: "Asset Manager", leaseId: "l10",
    notes: "Early renewal discussions underway",
    draftAction: undefined,
    status: "Pending",
    activityLog: [],
  },
  {
    id: "11", asset: "VTS Tower Headquarters", tenant: "McKinsey & Co.", suite: "Suite 2900",
    sf: 48600, dateType: "Inspection", urgency: "Upcoming", date: "Nov 15, 2026",
    dateSortable: 20261115, monthsOut: 2, noticePeriod: "30 days",
    noticeDeadline: "Oct 15, 2026", responsible: "Property Manager", leaseId: "l11",
    notes: "Annual HVAC and systems inspection",
    draftAction: undefined,
    status: "Pending",
    activityLog: [],
  },
  {
    id: "12", asset: "VTS Tower Headquarters", tenant: "Blackrock", suite: "Floors 30-32",
    sf: 156000, dateType: "Renewal", urgency: "Monitoring", date: "Sep 1, 2028",
    dateSortable: 20280901, monthsOut: 24, noticePeriod: "12 months",
    noticeDeadline: "Sep 1, 2027", responsible: "Asset Manager", leaseId: "l12",
    notes: "Anchor tenant -- begin retention strategy Q1 2027",
    draftAction: "Draft renewal proposal",
    status: "Pending",
    activityLog: [],
  },
  {
    id: "13", asset: "VTS Tower Headquarters", tenant: "Goldman Sachs", suite: "Floor 25",
    sf: 52000, dateType: "Notice", urgency: "Upcoming", date: "Feb 28, 2027",
    dateSortable: 20270228, monthsOut: 6, noticePeriod: "5 business days",
    noticeDeadline: "Feb 21, 2027", responsible: "Legal", leaseId: "l13",
    notes: "ROFR notice window on adjacent suite 2600",
    draftAction: "Draft ROFR notice",
    status: "Pending",
    activityLog: [],
  },
  {
    id: "14", asset: "VTS Tower Headquarters", tenant: "Verizon Media", suite: "Suite 1500",
    sf: 38400, dateType: "Expiring", urgency: "Upcoming", date: "Jun 1, 2027",
    dateSortable: 20270601, monthsOut: 9, noticePeriod: "9 months",
    noticeDeadline: "Sep 1, 2026", responsible: "Leasing Agent", leaseId: "l14",
    notes: "Tenant on sublease market -- watch",
    draftAction: undefined,
    status: "Pending",
    activityLog: [],
  },
  {
    id: "15", asset: "VTS Tower Headquarters", tenant: "Pfizer", suite: "Suite 1200",
    sf: 117000, dateType: "Inspection", urgency: "Monitoring", date: "Jan 15, 2027",
    dateSortable: 20270115, monthsOut: 4, noticePeriod: "30 days",
    noticeDeadline: "Dec 15, 2026", responsible: "Property Manager", leaseId: "l15",
    notes: "Structural and MEP inspection per lease",
    draftAction: undefined,
    status: "Pending",
    activityLog: [],
  },
  ...ADDITIONAL_CRITICAL_DATES,
]

// ── Column definitions ─────────────────────────────────────────────────────────

const COLUMN_LABELS: Record<string, string> = {
  asset: "Asset", tenant: "Tenant", suite: "Space", sf: "SF", dateType: "Date type", status: "Status",
  date: "Date", monthsOut: "Months out", noticeDeadline: "Notice deadline", noticePeriod: "Notice period",
  responsible: "Responsible", notes: "Notes",
}

const header = (title: string, right = false): ColumnDef<CriticalDateRow>["header"] =>
  ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className={right ? "justify-end" : undefined} />

const Dash = () => <span className="text-muted-foreground/50">-</span>

// ── Badge styles ──────────────────────────────────────────────────────────────

const TYPE_CLS: Record<DateCategory, string> = {
  "Expiring":          "bg-destructive/10 text-destructive-text",
  "Renewal":           "bg-primary/10 text-primary",
  "Option":            "bg-declined/10 text-declined-text",
  "Rent commencement": "bg-success/10 text-success-text",
  "TI deadline":       "bg-warning/10 text-warning-text",
  "Inspection":        "bg-muted text-muted-foreground",
  "Notice":            "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400",
}

const STATUS_CLS: Record<ActionStatus, string> = {
  "Pending":           "bg-muted text-muted-foreground",
  "Notice sent":       "bg-primary/10 text-primary",
  "Awaiting response": "bg-warning/10 text-warning-text",
  "Resolved":          "bg-success/10 text-success-text",
}

// ── Activity log dialog ───────────────────────────────────────────────────────

function ActivityLogDialog({
  row, extraEntries, onClose, onAddEntry,
}: {
  row: CriticalDateRow
  extraEntries: ActivityEntry[]
  onClose: () => void
  onAddEntry: (note: string) => void
}) {
  const [noteText, setNoteText] = React.useState("")
  const allEntries = [...row.activityLog, ...extraEntries]

  function submit() {
    if (!noteText.trim()) return
    onAddEntry(noteText.trim())
    setNoteText("")
  }

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent side="right" className="w-[440px] flex flex-col">
        <SheetHeader>
          <SheetTitle>Activity log</SheetTitle>
          <p className="text-sm text-muted-foreground">{row.tenant} · {row.dateType} · {row.date}</p>
        </SheetHeader>
        <div className="flex flex-col gap-3 flex-1 overflow-y-auto pr-1 py-4">
          {allEntries.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">No activity recorded yet.</p>
          )}
          {allEntries.map(e => (
            <div key={e.id} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                </div>
                <div className="w-px flex-1 bg-border/60 mt-1" />
              </div>
              <div className="pb-4 min-w-0">
                <p className="text-sm font-medium text-foreground">{e.action}</p>
                {e.note && <p className="text-sm text-muted-foreground mt-0.5">{e.note}</p>}
                <p className="text-xs text-muted-foreground/70 mt-1">{e.timestamp} · {e.user}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-border/60 pt-3 space-y-2">
          <Textarea
            value={noteText}
            onChange={e => setNoteText(e.target.value)}
            placeholder="Add a note..."
            className="text-sm resize-none"
            rows={2}
          />
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={onClose}>Close</Button>
            <Button onClick={submit} disabled={!noteText.trim()}>Add note</Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

// ── Reminder dialog ───────────────────────────────────────────────────────────

function ReminderDialog({ row, onClose }: { row: CriticalDateRow; onClose: () => void }) {
  const [days, setDays] = React.useState("14")
  const [email, setEmail] = React.useState("enrique.sacasa@vts.com")
  const [saved, setSaved] = React.useState(false)

  function save() {
    setSaved(true)
    setTimeout(onClose, 1200)
  }

  return (
    <Sheet open onOpenChange={onClose}>
      <SheetContent side="right" className="w-[360px]">
        <SheetHeader>
          <SheetTitle>Set reminder</SheetTitle>
          <p className="text-sm text-muted-foreground">{row.tenant} · {row.dateType} · {row.date}</p>
        </SheetHeader>
        <div className="flex flex-col gap-4 py-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-widest mb-1.5 block">Days before date</label>
            <Input
              type="number"
              value={days}
              onChange={e => setDays(e.target.value)}
              min="1"
              className="h-8 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-widest mb-1.5 block">Notify</label>
            <Input
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="h-8 text-sm"
            />
          </div>
        </div>
        <SheetFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saved}>
            {saved ? <><CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />Saved</> : "Save reminder"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

// ── Filter defs ───────────────────────────────────────────────────────────────

const DATE_TYPES: DateCategory[] = ["Expiring", "Renewal", "Option", "Rent commencement", "TI deadline", "Inspection", "Notice"]
const ACTION_STATUSES: ActionStatus[] = ["Pending", "Notice sent", "Awaiting response", "Resolved"]
const RESPONSIBLES = [...new Set(ROWS.map(r => r.responsible))].sort()
const ALL_TENANTS  = [...new Set(ROWS.map(r => r.tenant))].sort()

const BASE_FILTER_DEFS = [
  { key: "timeframe",   label: "Timeframe",     options: [{ label: "Next 6 months", value: "6" }, { label: "Next 12 months", value: "12" }] },
  { key: "dateType",    label: "Date type",     options: DATE_TYPES.map(v => ({ label: v, value: v })) },
  { key: "status",      label: "Status",        options: ACTION_STATUSES.map(v => ({ label: v, value: v })) },
  { key: "tenant",      label: "Tenant",        options: ALL_TENANTS.map(v => ({ label: v, value: v })) },
  { key: "responsible", label: "Responsible",   options: RESPONSIBLES.map(v => ({ label: v, value: v })) },
]

// ── Main page ─────────────────────────────────────────────────────────────────

export function CriticalDatesPage({ assets, onRowClick }: { assets?: AssetRef[]; onRowClick?: (tenant: string) => void }) {
  const isMultiAsset = (assets?.length ?? 0) > 1
  const [search, setSearch] = React.useState("")
  const [activeFilters, setActiveFilters] = React.useState<Record<string, string[]>>({})

  // Per-row overrideable state (status + extra activity entries)
  const [rowStatus, setRowStatus]       = React.useState<Record<string, ActionStatus>>({})
  const [rowActivity, setRowActivity]   = React.useState<Record<string, ActivityEntry[]>>({})

  // Dialog state
  const [activityRow, setActivityRow] = React.useState<CriticalDateRow | null>(null)
  const [reminderRow, setReminderRow] = React.useState<CriticalDateRow | null>(null)

  React.useEffect(() => {
    if (!isMultiAsset) setActiveFilters(prev => { const n = {...prev}; delete n.asset; return n })
  }, [isMultiAsset])

  const FILTER_DEFS = React.useMemo(() => {
    if (!isMultiAsset || !assets?.length) return BASE_FILTER_DEFS
    return [{ key: "asset", label: "Asset", options: assets.map(a => ({ label: a.name, value: a.name })) }, ...BASE_FILTER_DEFS]
  }, [isMultiAsset, assets])

  function onToggle(key: string, value: string) { setActiveFilters(prev => toggleFilterValue(prev, key, value)) }
  function onClear(key: string) { setActiveFilters(prev => clearFilterKey(prev, key)) }
  function onClearAll() { setActiveFilters({}) }


  function markNoticeSent(r: CriticalDateRow) {
    setRowStatus(prev => ({ ...prev, [r.id]: "Notice sent" }))
    const entry: ActivityEntry = {
      id: `auto-${Date.now()}`,
      timestamp: new Date().toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }),
      user: "Enrique Sacasa",
      action: "Notice sent",
    }
    setRowActivity(prev => ({ ...prev, [r.id]: [...(prev[r.id] ?? []), entry] }))
  }

  function markAwaiting(r: CriticalDateRow) {
    setRowStatus(prev => ({ ...prev, [r.id]: "Awaiting response" }))
  }

  function markResolved(r: CriticalDateRow) {
    setRowStatus(prev => ({ ...prev, [r.id]: "Resolved" }))
    const entry: ActivityEntry = {
      id: `res-${Date.now()}`,
      timestamp: new Date().toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }),
      user: "Enrique Sacasa",
      action: "Marked resolved",
    }
    setRowActivity(prev => ({ ...prev, [r.id]: [...(prev[r.id] ?? []), entry] }))
  }

  function addActivityNote(r: CriticalDateRow, note: string) {
    const entry: ActivityEntry = {
      id: `note-${Date.now()}`,
      timestamp: new Date().toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }),
      user: "Enrique Sacasa",
      action: "Note added",
      note,
    }
    setRowActivity(prev => ({ ...prev, [r.id]: [...(prev[r.id] ?? []), entry] }))
  }
  const assetNames = React.useMemo(() => assets?.map(a => a.name), [assets])

  const filtered = React.useMemo(() => {
    let r = ROWS.map(row => ({ ...row, status: rowStatus[row.id] ?? row.status }))
    if (assetNames?.length) r = r.filter(row => assetNames.includes(row.asset))
    for (const [key, values] of Object.entries(activeFilters)) {
      if (!values.length) continue
      if (key === "timeframe") {
        // Take the most permissive selected timeframe
        const maxMo = Math.max(...values.map(v => Number(v)))
        r = r.filter(s => s.monthsOut <= maxMo)
      } else {
        r = r.filter(s => values.includes(String(s[key as keyof CriticalDateRow])))
      }
    }
    if (search.trim()) r = r.filter(x => matchesSearch(x, search))
    return r
  }, [activeFilters, rowStatus, assetNames, search])

  const actionRequired = filtered.filter(r => r.status === "Pending").length
  const next90         = filtered.filter(r => r.monthsOut <= 3).length
  const expiringSf     = filtered.filter(r => r.dateType === "Expiring").reduce((s, r) => s + r.sf, 0)
  const awaiting       = filtered.filter(r => r.status === "Awaiting response").length

  const columns = React.useMemo<ColumnDef<CriticalDateRow>[]>(() => {
    const defs: ColumnDef<CriticalDateRow>[] = [
      ...(isMultiAsset ? [{
        id: "asset",
        accessorFn: (r: CriticalDateRow) => r.asset.toLowerCase(),
        header: header("Asset"),
        cell: ({ row }: { row: { original: CriticalDateRow } }) => <span className="text-sm font-medium text-foreground">{row.original.asset}</span>,
      }] : []),
      {
        id: "tenant",
        accessorFn: r => r.tenant.toLowerCase(),
        header: header("Tenant"),
        enableHiding: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5">
            <TenantAvatar name={row.original.tenant} />
            <span className="text-sm font-medium text-foreground">{row.original.tenant}</span>
            {row.original.leaseId && <ExternalLink className="h-3 w-3 text-muted-foreground/50" />}
          </div>
        ),
      },
      {
        id: "suite",
        accessorFn: r => r.suite.toLowerCase(),
        header: header("Space"),
        cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.suite}</span>,
      },
      {
        id: "sf",
        accessorFn: r => r.sf,
        header: header("SF", true),
        cell: ({ row }) => <span className="block text-right text-sm tabular-nums text-foreground">{row.original.sf.toLocaleString()} sf</span>,
      },
      {
        id: "dateType",
        accessorFn: r => r.dateType.toLowerCase(),
        header: header("Date type"),
        cell: ({ row }) => (
          <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", TYPE_CLS[row.original.dateType])}>
            {row.original.dateType}
          </span>
        ),
      },
      {
        id: "status",
        accessorFn: r => r.status.toLowerCase(),
        header: header("Status"),
        cell: ({ row }) => (
          <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", STATUS_CLS[row.original.status])}>
            {row.original.status}
          </span>
        ),
      },
      {
        id: "date",
        accessorFn: r => r.dateSortable,
        header: header("Date"),
        cell: ({ row }) => <span className="text-sm tabular-nums text-foreground">{row.original.date}</span>,
      },
      {
        id: "monthsOut",
        accessorFn: r => r.monthsOut,
        header: header("Months out", true),
        cell: ({ row }) => (
          <span className={cn("block text-right text-sm font-medium tabular-nums",
            row.original.monthsOut <= 3 ? "text-destructive" : row.original.monthsOut <= 6 ? "text-warning" : "text-muted-foreground"
          )}>
            {row.original.monthsOut} mo
          </span>
        ),
      },
      {
        id: "noticeDeadline",
        accessorFn: r => r.noticeDeadline ?? "",
        header: header("Notice deadline"),
        enableSorting: false,
        cell: ({ row }) => {
          const r = row.original
          return (
            <span className="text-sm text-muted-foreground">
              {r.noticeDeadline
                ? <span className={cn(r.noticePeriod !== "N/A" && r.monthsOut <= 3 && "font-medium text-destructive")}>{r.noticeDeadline}</span>
                : <span className="text-muted-foreground/50">N/A</span>}
            </span>
          )
        },
      },
      {
        id: "noticePeriod",
        accessorFn: r => r.noticePeriod,
        header: header("Notice period"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.noticePeriod}</span>,
      },
      {
        id: "responsible",
        accessorFn: r => r.responsible.toLowerCase(),
        header: header("Responsible"),
        cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.responsible}</span>,
      },
      {
        id: "notes",
        accessorFn: r => r.notes,
        header: header("Notes"),
        enableSorting: false,
        cell: ({ row }) => <span className="block max-w-60 truncate text-xs text-muted-foreground">{row.original.notes || <Dash />}</span>,
      },
      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        size: 48,
        cell: ({ row }) => {
          const r = row.original
          const status = r.status
          return (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-7 text-muted-foreground" aria-label={`Actions for ${r.tenant}`} />}>
                <MoreHorizontal className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onClick={() => markNoticeSent(r)} disabled={status === "Notice sent" || status === "Resolved"}>
                  <CheckCircle2 className="h-3.5 w-3.5 mr-2" />
                  Mark notice sent
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => markAwaiting(r)} disabled={status !== "Notice sent"}>
                  <Clock className="h-3.5 w-3.5 mr-2" />
                  Move to awaiting response
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => markResolved(r)} disabled={status === "Resolved"}>
                  <CheckCircle2 className="h-3.5 w-3.5 mr-2 text-success" />
                  Mark resolved
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setReminderRow(r)}>
                  <Bell className="h-3.5 w-3.5 mr-2" />
                  Set reminder
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setActivityRow(r)}>
                  <History className="h-3.5 w-3.5 mr-2" />
                  View activity log
                </DropdownMenuItem>
                {r.draftAction && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem>
                      <FileText className="h-3.5 w-3.5 mr-2" />
                      {r.draftAction}
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
      },
    ]
    return defs.map(c => ({ ...c, meta: { label: COLUMN_LABELS[c.id ?? ""] ?? "Actions" } }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMultiAsset])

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
          visibleCount={4}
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

      <KpiBar kpis={[
        { label: "Action required",    value: String(actionRequired), subtitle: "Pending dates",         trend: actionRequired > 0 ? "down" : undefined },
        { label: "Due within 90 days", value: String(next90),         subtitle: "Immediate attention",   trend: next90 > 0 ? "down" : undefined },
        { label: "Awaiting response",  value: String(awaiting),       subtitle: "Notice sent, no reply", trend: awaiting > 0 ? "down" : undefined },
        { label: "Expiring lease SF",  value: `${(expiringSf / 1000).toFixed(0)}K sf`, subtitle: "Across expiring dates" },
      ]} />

      <DataTable
        data={{
          columns,
          rows: filtered,
          getRowId: r => r.id,
          initialSorting: [{ id: "date", desc: false }],
          initialState: { columnVisibility: { noticePeriod: false, notes: false } },
          pageSize: 15,
          pageSizeOptions: [15, 30, 50],
          emptyMessage: "No critical dates match your filters.",
            features: { globalFilter: false, columnFilters: false, columnOrdering: true },
        }}
        onRowClick={onRowClick ? r => onRowClick(r.tenant) : undefined}
        getRowLabel={r => `Open ${r.tenant}`}
      />

      {activityRow && (
        <ActivityLogDialog
          row={activityRow}
          extraEntries={rowActivity[activityRow.id] ?? []}
          onClose={() => setActivityRow(null)}
          onAddEntry={note => addActivityNote(activityRow, note)}
        />
      )}
      {reminderRow && (
        <ReminderDialog row={reminderRow} onClose={() => setReminderRow(null)} />
      )}
    </div>
  )
}
