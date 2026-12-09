import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FilterBar, toggleFilterValue, clearFilterKey } from "@/components/filter-chip"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { AlertTriangle, CheckCircle2, Download, FileType2, FileSpreadsheet, ChevronDown } from "lucide-react"
import { AgentBtn } from "@/components/agent-btn"
import { Checkbox } from "@/components/ui/checkbox"
import { KpiBar } from "@/components/kpi-bar"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { DEALS, TenantAvatar } from "@/components/deals-page"

// ── Task definitions (mirroring deal-profile STAGE_TASKS) ────────────────────

type StageValue = "Inquiry" | "Touring" | "Proposal" | "LOI" | "Legal" | "Lease Out" | "Executed"
type TaskStatus = "Pending" | "Complete" | "Overdue"

interface StageDef {
  label: string
  required?: boolean
  done: boolean
}

const STAGE_TASKS: Record<StageValue, StageDef[]> = {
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

// ── Build flat rows ───────────────────────────────────────────────────────────

interface TaskRow {
  id: string
  dealId: string
  tenant: string
  asset: string
  space: string
  sf: number
  dealStage: StageValue
  dealStatus: string
  taskLabel: string
  taskStage: StageValue
  required: boolean
  status: TaskStatus
  assignee: string
  isCurrentStage: boolean
}

function buildRows(): TaskRow[] {
  const rows: TaskRow[] = []
  let seq = 0

  const activeDealStatuses = ["active", "stalled", "at-risk"]

  for (const deal of DEALS) {
    if (!activeDealStatuses.includes(deal.status)) continue
    const dealStage = deal.stage as StageValue
    const stageKeys = Object.keys(STAGE_TASKS) as StageValue[]
    const dealStageIdx = stageKeys.indexOf(dealStage)

    for (const [taskStage, tasks] of Object.entries(STAGE_TASKS) as [StageValue, StageDef[]][]) {
      const taskStageIdx = stageKeys.indexOf(taskStage)
      if (taskStageIdx > dealStageIdx) continue

      for (const task of tasks) {
        const isCurrentStage = taskStage === dealStage
        const status: TaskStatus = task.done
          ? "Complete"
          : (deal.status === "at-risk" || deal.status === "stalled") && isCurrentStage && task.required
            ? "Overdue"
            : "Pending"

        rows.push({
          id: `task-${seq++}`,
          dealId: deal.id,
          tenant: deal.tenant,
          asset: deal.asset,
          space: deal.space,
          sf: deal.sf,
          dealStage,
          dealStatus: deal.status,
          taskLabel: task.label,
          taskStage,
          required: task.required ?? false,
          status,
          assignee: ASSIGNEES[taskStage],
          isCurrentStage,
        })
      }
    }
  }
  return rows
}

const ALL_ROWS = buildRows()


// ── Badge styles ──────────────────────────────────────────────────────────────

const TASK_STATUS_CLS: Record<TaskStatus, string> = {
  "Pending":  "bg-muted text-muted-foreground",
  "Complete": "bg-success/10 text-success-text",
  "Overdue":  "bg-destructive/10 text-destructive-text",
}

const DEAL_STATUS_CLS: Record<string, string> = {
  "active":   "bg-success/10 text-success-text",
  "stalled":  "bg-warning/10 text-warning-text",
  "at-risk":  "bg-destructive/10 text-destructive-text",
}

const STAGE_ORDER: StageValue[] = ["Inquiry", "Touring", "Proposal", "LOI", "Legal", "Lease Out", "Executed"]

// ── KPI bar ───────────────────────────────────────────────────────────────────

function DealTasksKpi({ rows }: { rows: TaskRow[] }) {
  const overdue    = rows.filter(r => r.status === "Overdue").length
  const pending    = rows.filter(r => r.status === "Pending").length
  const complete   = rows.filter(r => r.status === "Complete").length
  const required   = rows.filter(r => r.required && r.status !== "Complete").length
  const atRiskDeals = new Set(rows.filter(r => r.dealStatus === "at-risk").map(r => r.dealId)).size
  const activeDeals = new Set(rows.map(r => r.dealId)).size

  return (
    <KpiBar kpis={[
      { label: "Total tasks",   value: String(rows.length), subtitle: `${activeDeals} active deals` },
      { label: "Overdue",       value: String(overdue),     subtitle: "require immediate action", trend: overdue > 0 ? "down" : undefined },
      { label: "Pending",       value: String(pending),     subtitle: "in progress" },
      { label: "Completed",     value: String(complete),    subtitle: `${Math.round((complete / Math.max(rows.length, 1)) * 100)}% completion rate` },
      { label: "Required open", value: String(required),    subtitle: "blocking stage advance", trend: required > 0 ? "down" : undefined },
      { label: "At-risk deals", value: String(atRiskDeals), subtitle: "with open tasks", trend: atRiskDeals > 0 ? "down" : undefined },
    ]} />
  )
}

// ── Columns ───────────────────────────────────────────────────────────────────

function Dash() {
  return <span className="text-muted-foreground/40">-</span>
}

function textHeader(title: string): ColumnDef<TaskRow>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}

function numHeader(title: string): ColumnDef<TaskRow>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className="justify-end" />
}

function effectiveStatusOf(r: TaskRow, isDone: boolean): TaskStatus {
  return isDone ? "Complete" : r.status === "Complete" ? "Pending" : r.status
}

function buildColumns(doneSet: Set<string>, toggleDone: (id: string) => void): ColumnDef<TaskRow>[] {
  return [
    {
      id: "done", header: () => null, enableSorting: false, enableHiding: false, size: 40,
      cell: ({ row }) => (
        <Checkbox
          checked={doneSet.has(row.original.id)}
          onCheckedChange={() => toggleDone(row.original.id)}
          aria-label={`Mark ${row.original.taskLabel} done`}
          className="size-4"
        />
      ),
    },
    {
      id: "tenant", accessorFn: r => r.tenant, header: textHeader("Tenant"),
      cell: ({ row }) => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          <TenantAvatar name={row.original.tenant} />
          <span className="font-medium text-foreground">{row.original.tenant}</span>
        </div>
      ),
      meta: { label: "Tenant" },
    },
    {
      id: "asset", accessorFn: r => r.asset, header: textHeader("Asset"),
      cell: ({ row }) => <span className="text-muted-foreground whitespace-nowrap">{row.original.asset}</span>,
      meta: { label: "Asset" },
    },
    {
      id: "space", accessorFn: r => r.space, header: textHeader("Space"), enableSorting: false,
      cell: ({ row }) => <span className="text-muted-foreground whitespace-nowrap">{row.original.space}</span>,
      meta: { label: "Space" },
    },
    {
      id: "sf", accessorFn: r => r.sf, header: numHeader("SF"),
      cell: ({ row }) => <span className="block text-right tabular-nums whitespace-nowrap">{row.original.sf.toLocaleString()} sf</span>,
      meta: { label: "SF" },
    },
    {
      id: "dealStage", accessorFn: r => STAGE_ORDER.indexOf(r.dealStage), header: textHeader("Deal stage"),
      cell: ({ row }) => <span className="whitespace-nowrap">{row.original.dealStage}</span>,
      meta: { label: "Deal stage" },
    },
    {
      id: "dealStatus", accessorFn: r => r.dealStatus, header: textHeader("Deal status"),
      cell: ({ row }) => (
        <Badge variant="secondary" className={cn("capitalize", DEAL_STATUS_CLS[row.original.dealStatus] ?? "bg-muted text-muted-foreground")}>
          {row.original.dealStatus === "at-risk" && <AlertTriangle />}
          {row.original.dealStatus}
        </Badge>
      ),
      meta: { label: "Deal status" },
    },
    {
      id: "taskStage", accessorFn: r => STAGE_ORDER.indexOf(r.taskStage), header: textHeader("Task stage"),
      cell: ({ row }) => <span className="text-muted-foreground whitespace-nowrap">{row.original.taskStage}</span>,
      meta: { label: "Task stage" },
    },
    {
      id: "taskLabel", accessorFn: r => r.taskLabel, header: textHeader("Task"),
      cell: ({ row }) => (
        <span className={cn(doneSet.has(row.original.id) && "line-through text-muted-foreground")}>{row.original.taskLabel}</span>
      ),
      meta: { label: "Task" },
    },
    {
      id: "required", accessorFn: r => (r.required ? 0 : 1), header: textHeader("Required"),
      cell: ({ row }) => row.original.required
        ? <span className="text-xs font-semibold text-warning">* Required</span>
        : <Dash />,
      meta: { label: "Required" },
    },
    {
      id: "status", accessorFn: r => r.status, header: textHeader("Status"),
      cell: ({ row }) => {
        const status = effectiveStatusOf(row.original, doneSet.has(row.original.id))
        return (
          <Badge variant="secondary" className={TASK_STATUS_CLS[status]}>
            {status === "Complete" && <CheckCircle2 />}
            {status === "Overdue" && <AlertTriangle />}
            {status}
          </Badge>
        )
      },
      meta: { label: "Status" },
    },
    {
      id: "assignee", accessorFn: r => r.assignee, header: textHeader("Assignee"),
      cell: ({ row }) => <span className="text-muted-foreground whitespace-nowrap">{row.original.assignee}</span>,
      meta: { label: "Assignee" },
    },
    {
      id: "actions", header: () => null, enableSorting: false, enableHiding: false, size: 48,
      cell: ({ row }) => {
        const r = row.original
        return (
          <div className="flex items-center justify-end">
            <AgentBtn entity="Task" label={`${r.tenant} · ${r.taskLabel} · ${r.dealStage} stage · ${r.status}`} />
          </div>
        )
      },
    },
  ]
}

const INITIAL_VISIBILITY = { space: false, sf: false, taskStage: false }

// ── Filter defs ───────────────────────────────────────────────────────────────

const TASK_STATUSES: TaskStatus[] = ["Pending", "Overdue", "Complete"]
const ALL_TENANTS   = [...new Set(ALL_ROWS.map(r => r.tenant))].sort()
const ALL_ASSIGNEES = [...new Set(ALL_ROWS.map(r => r.assignee))].sort()

const FILTER_DEFS = [
  { key: "status",      label: "Status",       options: TASK_STATUSES.map(v => ({ label: v, value: v })) },
  { key: "required",    label: "Required",     options: [{ label: "Required", value: "true" }, { label: "Optional", value: "false" }] },
  { key: "dealStage",   label: "Deal stage",   options: STAGE_ORDER.map(v => ({ label: v, value: v })) },
  { key: "dealStatus",  label: "Deal status",  options: [{ label: "Active", value: "active" }, { label: "Stalled", value: "stalled" }, { label: "At risk", value: "at-risk" }] },
  { key: "assignee",    label: "Assignee",     options: ALL_ASSIGNEES.map(v => ({ label: v, value: v })) },
  { key: "tenant",      label: "Tenant",       options: ALL_TENANTS.map(v => ({ label: v, value: v })) },
]

// ── Main page ─────────────────────────────────────────────────────────────────

export function DealTasksPage({ onTaskClick, assetContext }: { onTaskClick?: (dealId: string) => void; assetContext?: string }) {
  const [doneSet, setDoneSet] = React.useState<Set<string>>(
    () => new Set(ALL_ROWS.filter(r => r.status === "Complete").map(r => r.id))
  )
  const [search, setSearch] = React.useState("")
  const [activeFilters, setActiveFilters] = React.useState<Record<string, string[]>>({
    status: ["Pending", "Overdue"],
  })

  function onToggle(key: string, value: string) { setActiveFilters(prev => toggleFilterValue(prev, key, value)) }
  function onClear(key: string) { setActiveFilters(prev => clearFilterKey(prev, key)) }
  function onClearAll() { setActiveFilters({}) }

  const columns = React.useMemo(
    () => buildColumns(doneSet, id => setDoneSet(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })),
    [doneSet]
  )

  const filtered = React.useMemo(() => {
    let r = assetContext ? ALL_ROWS.filter(row => row.asset === assetContext) : [...ALL_ROWS]
    for (const [key, values] of Object.entries(activeFilters)) {
      if (!values.length) continue
      r = r.filter(s => values.includes(String(s[key as keyof TaskRow])))
    }
    if (search.trim()) r = r.filter(x => matchesSearch(x, search))
    return r
  }, [activeFilters, assetContext, search])

  return (
    <div className="space-y-4">
      {/* Toolbar above KPIs */}
      <div className="flex flex-wrap items-center gap-2">
        <FilterBar search={search} onSearchChange={setSearch}
          filters={FILTER_DEFS}
          active={activeFilters}
          onToggle={onToggle}
          onClear={onClear}
          onClearAll={onClearAll}
          visibleCount={4}
        />
        <div className="ml-auto flex items-center gap-2 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download className="h-3.5 w-3.5" />Export<ChevronDown className="h-3 w-3 opacity-60" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem><FileType2 className="h-3.5 w-3.5 mr-2" />Export as PDF</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem><FileSpreadsheet className="h-3.5 w-3.5 mr-2" />Export as Excel</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <DealTasksKpi rows={filtered} />

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          data={{
            columns,
            rows: filtered,
            getRowId: r => r.id,
            initialSorting: [{ id: "status", desc: false }],
            pageSize: 15,
            pageSizeOptions: [15, 30, 50],
            emptyMessage: "No tasks match your filters.",
            features: { globalFilter: false, columnFilters: false, columnOrdering: true },
            initialState: { columnVisibility: INITIAL_VISIBILITY },
          }}
          onRowClick={onTaskClick ? r => onTaskClick(r.dealId) : undefined}
          getRowLabel={r => `Open ${r.tenant} deal`}
        />
      </div>
    </div>
  )
}
