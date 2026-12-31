import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { FilterMenu, type FilterMenuData, type FilterMenuValue } from "@/components/blocks/filter-menu"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { AgentBtn } from "@/components/agent-btn"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { DEALS } from "@/components/deals-page"
import { TenantAvatar } from "@/components/tenant-avatar"
import { stageDays } from "@/components/deals-table"

// ── Task definitions (mirroring deal-profile STAGE_TASKS) ────────────────────

type StageValue = "Inquiry" | "Touring" | "Proposal" | "LOI" | "Legal" | "Lease Out" | "Executed"

interface StageDef {
  label: string
  required?: boolean
  done: boolean
}

export const STAGE_TASKS: Record<StageValue, StageDef[]> = {
  "Inquiry":   [
    { label: "Qualify tenant requirements", required: true,  done: false },
    { label: "Schedule intro call",         required: true,  done: false },
    { label: "Add to deal pipeline",                         done: true  },
  ],
  "Touring":   [
    { label: "Prepare tour itinerary",      required: true,  done: true  },
    { label: "Collect tenant feedback",     required: true,  done: false },
    { label: "Shortlist top 2 suites",                       done: false },
    { label: "Schedule follow-up tour",                      done: false },
  ],
  "Proposal":  [
    { label: "Draft initial proposal",      required: true,  done: true  },
    { label: "Review proposal with landlord", required: true, done: false },
    { label: "Send proposal to tenant",     required: true,  done: false },
  ],
  "LOI":       [
    { label: "Counter lease terms",         required: true,  done: false },
    { label: "Align on TI allowance",       required: true,  done: false },
    { label: "Confirm free rent period",                     done: true  },
    { label: "Get legal review of redlines",                 done: false },
  ],
  "Legal":     [
    { label: "Review redlines with counsel",  required: true, done: false },
    { label: "Resolve subleasing rights flag",required: true, done: false },
    { label: "Confirm TI escalation clause",                  done: true  },
  ],
  "Lease Out": [
    { label: "Collect signatures from tenant",   required: true, done: false },
    { label: "Collect signatures from landlord", required: true, done: false },
    { label: "File executed lease",                              done: false },
  ],
  "Executed":  [
    { label: "Archive deal documents",  done: true  },
    { label: "Send close announcement", done: false },
    { label: "Log commission details",  done: false },
  ],
}

const ASSIGNEES: Record<StageValue, string> = {
  "Inquiry":   "Leasing Agent",
  "Touring":   "Leasing Agent",
  "Proposal":  "Asset Manager",
  "LOI":       "Asset Manager",
  "Legal":     "Legal",
  "Lease Out": "Property Manager",
  "Executed":  "Property Manager",
}

/** Who is signed in. Tasks are assigned to teams in the prototype, so the viewer belongs to one. */
const VIEWER = "Leasing Agent"

// ── Build flat rows ───────────────────────────────────────────────────────────

interface TaskRow {
  id: string
  dealId: string
  tenant: string
  dealType: string
  asset: string
  dealStage: StageValue
  /** Days the deal has been in its stage. */
  timeInStage: number
  taskLabel: string
  required: boolean
  assignee: string
  /** Who completed the task and when (MM/DD/YYYY), when it is complete. */
  completer: string | null
  completedAt: string | null
}

const STAGE_ORDER: StageValue[] = ["Inquiry", "Touring", "Proposal", "LOI", "Legal", "Lease Out", "Executed"]

/** Deal stage sorts by how far along the deal is, with executed deals last, as in VTS. */
const STAGE_WEIGHT = (s: StageValue) => (s === "Executed" ? -1 : STAGE_ORDER.indexOf(s))

const fmtIso = (iso: string) => {
  const [y, m, d] = iso.split("-")
  return `${m}/${d}/${y}`
}
const fmtToday = () => {
  const n = new Date()
  return `${String(n.getMonth() + 1).padStart(2, "0")}/${String(n.getDate()).padStart(2, "0")}/${n.getFullYear()}`
}

function buildRows(): TaskRow[] {
  const rows: TaskRow[] = []
  let seq = 0
  const activeDealStatuses = ["active", "stalled", "at-risk"]

  for (const deal of DEALS) {
    if (!activeDealStatuses.includes(deal.status)) continue
    const dealStage = deal.stage as StageValue
    const dealStageIdx = STAGE_ORDER.indexOf(dealStage)

    for (const [taskStage, tasks] of Object.entries(STAGE_TASKS) as [StageValue, StageDef[]][]) {
      // VTS only lists the tasks of the deal's current stage and the stages before it.
      if (STAGE_ORDER.indexOf(taskStage) > dealStageIdx) continue
      for (const task of tasks) {
        const assignee = ASSIGNEES[taskStage]
        rows.push({
          id: `task-${seq++}`,
          dealId: deal.id,
          tenant: deal.tenant,
          dealType: deal.dealType,
          asset: deal.asset,
          dealStage,
          timeInStage: stageDays(deal),
          taskLabel: task.label,
          required: task.required ?? false,
          assignee,
          completer: task.done ? assignee : null,
          completedAt: task.done ? fmtIso(deal.lastUpdated) : null,
        })
      }
    }
  }
  return rows
}

const ALL_ROWS = buildRows()

// ── Cells ─────────────────────────────────────────────────────────────────────

const Dash = () => <span className="text-muted-foreground/40">{"—"}</span>
const Muted = ({ children }: { children: React.ReactNode }) => <span className="text-muted-foreground">{children}</span>
const days = (n: number) => (n <= 0 ? "today" : `${n} ${n === 1 ? "day" : "days"}`)

const REQUIRED_TIP = "Task must be complete to move to the next deal stage."
const LOCKED_TIP = "Only the task completer or assignee can uncheck a deal task."

interface Completion { completer: string | null; completedAt: string | null }

/** A completed task can only be unchecked by whoever completed it or is assigned to it. */
const isLocked = (r: TaskRow, c: Completion) => Boolean(c.completedAt) && c.completer !== VIEWER && r.assignee !== VIEWER

const COLUMN_WIDTHS: Record<string, number> = {
  done: 48, task: 360, required: 112, assignee: 168, deal: 224, asset: 224, dealStage: 168, actions: 56,
}

function buildColumns(completion: Record<string, Completion>, toggle: (r: TaskRow) => void, addresses: Record<string, string>): ColumnDef<TaskRow>[] {
  const header = (title: string): ColumnDef<TaskRow>["header"] =>
    ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
  const stateOf = (r: TaskRow) => completion[r.id]

  const cols: ColumnDef<TaskRow>[] = [
    {
      id: "done", header: () => null, enableSorting: false, enableHiding: false,
      cell: ({ row }) => {
        const r = row.original
        const locked = isLocked(r, stateOf(r))
        const box = (
          <Checkbox
            checked={Boolean(stateOf(r).completedAt)}
            onCheckedChange={() => { if (!locked) toggle(r) }}
            aria-label={`Mark ${r.taskLabel} complete`}
            aria-disabled={locked}
            className="size-4 rounded-full"
          />
        )
        return (
          <div className="flex" onClick={e => e.stopPropagation()}>
            {locked
              ? <Tooltip><TooltipTrigger render={<span className="inline-flex" />}>{box}</TooltipTrigger><TooltipContent side="right">{LOCKED_TIP}</TooltipContent></Tooltip>
              : box}
          </div>
        )
      },
    },
    {
      id: "task", accessorFn: r => r.taskLabel, header: header("Task"), enableSorting: false, enableHiding: false,
      cell: ({ row }) => {
        const r = row.original
        const c = stateOf(r)
        if (!c.completer) return <span className="whitespace-normal">{r.taskLabel}</span>
        return (
          <div className="flex min-w-0 flex-col whitespace-normal">
            <span className="text-muted-foreground line-through">{r.taskLabel}</span>
            <span className="text-xs text-muted-foreground">{c.completer} | {c.completedAt}</span>
          </div>
        )
      },
      meta: { label: "Task" },
    },
    {
      id: "required", accessorFn: r => (r.required ? 0 : 1), header: header("Required"),
      cell: ({ row }) => row.original.required ? (
        <Tooltip>
          <TooltipTrigger render={<span className="inline-flex cursor-default" />}><Badge variant="warning">Required</Badge></TooltipTrigger>
          <TooltipContent side="top">{REQUIRED_TIP}</TooltipContent>
        </Tooltip>
      ) : <Dash />,
      meta: { label: "Required" },
    },
    {
      id: "assignee", accessorFn: r => r.assignee, header: header("Assigned to"), enableSorting: false,
      cell: ({ row }) => row.original.assignee ? <Muted>{row.original.assignee}</Muted> : <Dash />,
      meta: { label: "Assigned to" },
    },
    {
      id: "deal", accessorFn: r => `${r.tenant} ${r.asset}`.toLowerCase(), header: header("Deal"),
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5">
          <TenantAvatar name={row.original.tenant} />
          <div className="flex min-w-0 flex-col">
            <span className="text-sm font-medium text-foreground">{row.original.tenant}</span>
            <span className="text-xs text-muted-foreground">{row.original.dealType}</span>
          </div>
        </div>
      ),
      meta: { label: "Deal" },
    },
    {
      id: "asset", accessorFn: r => r.asset, header: header("Asset"), enableSorting: false,
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <span className="text-sm text-foreground">{row.original.asset}</span>
          <span className="text-xs text-muted-foreground">{addresses[row.original.asset] ?? ""}</span>
        </div>
      ),
      meta: { label: "Asset" },
    },
    {
      id: "dealStage", accessorFn: r => STAGE_WEIGHT(r.dealStage), header: header("Deal stage"),
      cell: ({ row }) => (
        <div className="flex min-w-0 flex-col">
          <span className="text-sm text-foreground">{row.original.dealStage}</span>
          <span className="text-xs text-muted-foreground">{days(row.original.timeInStage)}</span>
        </div>
      ),
      meta: { label: "Deal stage" },
    },
    {
      id: "actions", header: () => null, enableSorting: false, enableHiding: false,
      cell: ({ row }) => {
        const r = row.original
        return (
          <div className="flex items-center justify-end" onClick={e => e.stopPropagation()}>
            <AgentBtn entity="Task" label={`${r.tenant} · ${r.taskLabel} · ${r.dealStage} stage`} />
          </div>
        )
      },
    },
  ]
  return cols.map(c => ({ ...c, size: COLUMN_WIDTHS[c.id as string] }))
}

const INITIAL_PINNING = { left: ["done", "task"], right: [] }

// ── Filters ───────────────────────────────────────────────────────────────────

const SEARCH_ID = "_search"
const choice = (id: string, label: string) => ({ id, label })
const options = (id: string, label: string, values: { id: string; label: string }[]) =>
  ({ type: "options" as const, id, label, options: values, pinned: true })
const plain = (values: string[]) => values.map(v => choice(v, v))

const FILTER_DATA: FilterMenuData = {
  savedViews: [],
  groups: [
    {
      label: "Tasks",
      fields: [
        { type: "keyword", id: SEARCH_ID, label: "Keyword", placeholder: "Keyword filter" },
        options("assignee", "Assigned to", plain([...new Set(ALL_ROWS.map(r => r.assignee))].sort())),
        options("dealStage", "Deal stage", plain(STAGE_ORDER)),
        options("hideCompleted", "Hide completed", [choice("hidden", "Hide completed")]),
      ],
    },
  ],
}
const PINNED_FIELDS = FILTER_DATA.groups.flatMap(g => g.fields).map(f => f.id)

/** Like VTS: tasks assigned to you, completed tasks hidden. */
const DEFAULT_FILTERS: FilterMenuValue = { assignee: [VIEWER], hideCompleted: ["hidden"] }

// ── Main page ─────────────────────────────────────────────────────────────────

/** Street addresses by asset name, from the page that knows the assets. */
const NO_ADDRESSES: Record<string, string> = {}

export function DealTasksPage({ onTaskClick, assetContext, addresses = NO_ADDRESSES }: { onTaskClick?: (dealId: string) => void; assetContext?: string; addresses?: Record<string, string> }) {
  const [completion, setCompletion] = React.useState<Record<string, Completion>>(
    () => Object.fromEntries(ALL_ROWS.map(r => [r.id, { completer: r.completer, completedAt: r.completedAt }])),
  )
  const [filterValue, setFilterValue] = React.useState<FilterMenuValue>(DEFAULT_FILTERS)
  const search = typeof filterValue[SEARCH_ID] === "string" ? (filterValue[SEARCH_ID] as string) : ""

  // Checking a task updates it in place. It leaves the list the next time the filters change, as in VTS.
  const completionRef = React.useRef(completion)
  completionRef.current = completion

  const toggle = React.useCallback((r: TaskRow) => {
    setCompletion(prev => {
      const c = prev[r.id]
      return { ...prev, [r.id]: c.completedAt ? { completer: null, completedAt: null } : { completer: VIEWER, completedAt: fmtToday() } }
    })
  }, [])
  const columns = React.useMemo(() => buildColumns(completion, toggle, addresses), [completion, toggle, addresses])

  const filtered = React.useMemo(() => {
    let r = assetContext ? ALL_ROWS.filter(row => row.asset === assetContext) : [...ALL_ROWS]
    for (const [key, v] of Object.entries(filterValue)) {
      if (key === SEARCH_ID || !Array.isArray(v) || !v.length) continue
      if (key === "hideCompleted") r = r.filter(x => !completionRef.current[x.id].completedAt)
      else r = r.filter(x => v.includes(String(x[key as keyof TaskRow])))
    }
    if (search.trim()) {
      r = r.filter(x => matchesSearch({
        task: x.taskLabel, stage: x.dealStage, tenant: x.tenant, dealType: x.dealType, asset: x.asset,
        address: addresses[x.asset] ?? "", assignee: x.assignee, completer: completionRef.current[x.id].completer ?? "",
      }, search))
    }
    return r
  }, [filterValue, assetContext, search, addresses])

  return (
    <div className="space-y-4">
      <div className="@container min-w-full flex-1 *:min-w-0 *:flex-1 md:min-w-0">
        <FilterMenu data={FILTER_DATA} value={filterValue} onValueChange={setFilterValue} pinnedFields={PINNED_FIELDS} />
      </div>

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          data={{
            columns,
            rows: filtered,
            getRowId: r => r.id,
            initialSorting: [{ id: "dealStage", desc: true }],
            initialState: { columnPinning: INITIAL_PINNING },
            pageSize: 10,
            pageSizeOptions: [10, 25, 50],
            emptyMessage: search.trim() ? `No results for ${search.trim()}` : "There are no tasks to display",
            features: { columnResizing: true, globalFilter: false, columnOrdering: true, columnFilters: false },
          }}
          onRowClick={onTaskClick ? r => onTaskClick(r.dealId) : undefined}
          isRowClickable={() => Boolean(onTaskClick)}
          getRowLabel={r => `Open ${r.tenant} deal tasks`}
        />
      </div>
    </div>
  )
}
