import * as React from "react"
import { toast } from "sonner"
import type { ExpandedState } from "@tanstack/react-table"
import { cn, cardBase } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { DataTable, type ColumnDef } from "@/components/ui/data-table"
import { FilterBar, type FilterDef } from "@/components/filter-chip"
import { TenantAvatar } from "@/components/tenant-avatar"
import { DocumentViewer } from "@/components/document-viewer"
import { LEASES, type Lease } from "@/components/leases-page"
import { isLive } from "@/api/client"
import { CAPABILITIES } from "@/api/capabilities"
import { usePageChat, type ChatCommand } from "@/contexts/chat-pattern"
import { usePageAnswer } from "@/api/assistant"
import {
  canViewAbstract, useAbstractionAllDocSets, useAbstractionAllTasks, useAbstractionFilters, useAbstractionSession, useDocSetSubtable, useExportDocSets, useExportTasks, useEmailExport, useStatusCounts,
  type AbstractTarget, type AbstractionQuery, type TaskDetailView,
} from "@/api/abstraction"
import type { ViewerDoc } from "@/lib/abstract-data"
import {
  DEFAULT_PAGE_SIZE, DOC_SETS_TOOLTIP, EMPTY_FILTERS, EMPTY_FILTERED, FILTER_LABELS, PAGE_SIZES, STATUS_LABEL,
  clearAllFilters, clearFilter, documentTypeLabel, formatDateTime, formatShortDate, formatTaskId, taskCountLabel,
  toggleFilterValue as toggleValue, visibleFilterKeys,
  type DateRange, type DocSet, type FilterKey, type PageFilters, type PageView, type SortField, type SortState, type StatusCounts, type TaskRow, type TaskStatus,
} from "@/data/abstraction"
import { ChevronDown, Download, X, Eye, EyeOff, Layers, ListChecks, Plus, FilePlus, ListPlus } from "lucide-react"
import { CreatedDateFilter } from "@/components/abstraction/created-date-filter"
import { NewDocSetDialog, NewTaskDialog } from "@/components/abstraction/create-dialogs"
import { downloadFile } from "@/components/abstraction/download"
import { Assignees, TaskStatusLabel, head, muted, useKept } from "@/components/abstraction/shared"
import { StatusSummary } from "@/components/abstraction/status-summary"
import { TaskDrawer } from "@/components/abstraction/task-drawer"
import { readPageState, rememberPageState, writePageState } from "@/components/abstraction/url-state"

// Abstraction management. Doc sets group the documents of one tenant lease. Tasks are the abstraction work
// on a single document. Opening a task shows the task details pane, where an abstractor's question is
// answered or an abstract is approved. Data comes from the hooks in src/api/abstraction (mock or live, see the handoff docs).
//
// Filters, the created date range and the open task live in the URL (see abstraction/url-state.ts) and are
// remembered while the user visits other pages. Nothing is written to web storage.

const SEARCH_DEBOUNCE_MS = 500

const NO_TASKS: TaskRow[] = []
const NO_DOC_SETS: DocSet[] = []
const NO_COUNTS: StatusCounts = {}

const sortingOf = (s: SortState) => (s.sortBy ? [{ id: s.sortBy, desc: s.order === "desc" }] : [])

interface DocSetTasksProps {
  docSetId: string
  propertyIds: string[]
  assetNames?: string[]
  columns: ColumnDef<TaskRow, unknown>[]
  onOpenTask: (taskId: string) => void
}

/** The tasks of one expanded doc set row. They load when the row opens. */
function DocSetTasks({ docSetId, propertyIds, assetNames, columns, onOpenTask }: DocSetTasksProps) {
  const query = useDocSetSubtable(docSetId, { propertyIds, assetNames })
  const rows = useKept(query.data)
  if (!rows && query.isLoading) return <DataTable.Skeleton columns={columns.length} rows={3} />
  return (
    <DataTable
      data={{
        columns, rows: rows ?? NO_TASKS, getRowId: t => t.taskId, error: query.error?.message, refreshing: query.isFetching,
        emptyMessage: "No tasks match these filters. Try widening the date range or clearing the search.", initialSorting: [{ id: "created_on", desc: false }],
        features: { globalFilter: false, columnVisibility: false, columnFilters: false, pagination: false },
      }}
      onRowClick={t => onOpenTask(t.taskId)}
      getRowLabel={t => `Open task ${formatTaskId(t.taskId)}`}
    />
  )
}

type AbstractionChatCommand = { kind: "status"; value: TaskStatus } | { kind: "view"; value: PageView } | { kind: "clear" }
const ABSTRACTION_SUGGESTIONS = [
  { label: "How many tasks are waiting on the client?", prompt: "How many tasks are waiting on the client?" },
  { label: "Which status has the most tasks?", prompt: "Which status has the most tasks?" },
  { label: "How many document sets are there?", prompt: "How many document sets are there?" },
]
const ABSTRACTION_COMMANDS: ChatCommand[] = [
  { label: "How many tasks are waiting on the client?", reply: "", ask: "How many tasks are waiting on the client?" },
  { label: "Which status has the most tasks?", reply: "", ask: "Which status has the most tasks?" },
  { label: "How many document sets are there?", reply: "", ask: "How many document sets are there?" },
  { label: "Show questions to the client", reply: "The list now shows tasks waiting on the client.", cmd: { kind: "status", value: "question_to_client" } satisfies AbstractionChatCommand },
  { label: "Show work in progress", reply: "The list now shows tasks in progress.", cmd: { kind: "status", value: "work_in_progress" } satisfies AbstractionChatCommand },
  { label: "Show completed abstracts", reply: "The list now shows completed abstracts.", cmd: { kind: "status", value: "abstract_completed" } satisfies AbstractionChatCommand },
  { label: "Switch to the tasks view", reply: "You are now looking at tasks.", cmd: { kind: "view", value: "tasks" } satisfies AbstractionChatCommand },
  { label: "Switch to the document sets view", reply: "You are now looking at document sets.", cmd: { kind: "view", value: "doc_sets" } satisfies AbstractionChatCommand },
  { label: "Clear all filters", reply: "All filters are cleared.", cmd: { kind: "clear" } satisfies AbstractionChatCommand },
]

interface AbstractionPageProps {
  className?: string
  assetName?: string
  allowedAssets?: string[]
  /** Property ids of the assets in scope. Live mode filters the lists by these; mock mode uses the asset names. Pass both from the shell. */
  propertyIds?: string[]
  onViewAbstract?: (lease: Lease) => void
  /** Live mode: open an abstract that has no prototype lease, by its id. Without it, View abstract stays off for such rows. */
  onViewAbstractById?: (abstractId: string) => void
}

export function AbstractionPage({ className, assetName, allowedAssets, propertyIds, onViewAbstract, onViewAbstractById }: AbstractionPageProps) {
  const session = useAbstractionSession()
  const [init] = React.useState(readPageState)
  const [view, setView] = React.useState<PageView>(init.view)
  const [chartVisible, setChartVisible] = React.useState(init.chartVisible)
  const [filters, setFilters] = React.useState<PageFilters>(init.filters)
  const [search, setSearch] = React.useState(init.filters.keywords)
  const [sorts, setSorts] = React.useState(init.sorts)
  const [expanded, setExpanded] = React.useState<ExpandedState>({})
  const [taskId, setTaskId] = React.useState<string | null>(init.taskId)
  const [viewer, setViewer] = React.useState<{ leaseId: string | null; abstractId: string | null; docId: string; docs: ViewerDoc[] } | null>(null)
  const [newTaskOpen, setNewTaskOpen] = React.useState(false)
  const [newDocSetOpen, setNewDocSetOpen] = React.useState(false)
  const [exporting, setExporting] = React.useState(false)
  const exportTimers = React.useRef<number[]>([])

  const isTasks = view === "tasks"
  const contactOn = session.flags.abstractionContact
  const multiAsset = !assetName
  const readOnly = session.role === "viewer"
  // Only the assets this page is scoped to.
  const assetNames = React.useMemo(() => (assetName ? [assetName] : allowedAssets), [assetName, allowedAssets])
  const exportTasks = useExportTasks()
  const exportDocSets = useExportDocSets()
  const emailExport = useEmailExport()

  // The filter bar's "Clear all" empties the search and the category filters in one pass. Legacy clears the categories only,
  // so a category clear that arrives right after a search reset puts the search text back.
  const searchRef = React.useRef(search)
  searchRef.current = search
  const resetFrom = React.useRef<string | null>(null)
  const changeSearch = (value: string) => {
    if (value === "" && searchRef.current !== "") {
      resetFrom.current = searchRef.current
      queueMicrotask(() => { resetFrom.current = null })
    }
    setSearch(value)
    // Emptying the field (the field's own clear button, or select all and delete) drops the keyword filter at once.
    if (value === "") setFilters(f => (f.keywords === "" ? f : { ...f, keywords: "" }))
  }
  const keepSearchOnClearAll = () => { if (resetFrom.current !== null) { setSearch(resetFrom.current); resetFrom.current = null } }

  // Clear search drops the keyword filter at once (legacy cancels the pending debounce); the effect below then has nothing to apply.
  const clearSearch = () => { setSearch(""); setFilters(f => (f.keywords === "" ? f : { ...f, keywords: "" })) }

  // Search text shows at once and applies after a pause.
  React.useEffect(() => {
    const t = window.setTimeout(() => setFilters(f => (f.keywords === search ? f : { ...f, keywords: search })), SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(t)
  }, [search])

  // URL and in-app memory follow the state.
  React.useEffect(() => {
    rememberPageState({ view, chartVisible, filters, sorts, taskId: null })
    writePageState({ taskId, filters })
  }, [view, chartVisible, filters, sorts, taskId])

  // The shell rewrites the hash from its own state when it mounts, after this page has written its params.
  // Write them again once it has settled so a shared link keeps its filters, date range and open task.
  const latest = React.useRef({ taskId, filters })
  React.useEffect(() => { latest.current = { taskId, filters } }, [taskId, filters])
  React.useEffect(() => {
    const t = window.setTimeout(() => writePageState(latest.current), 100)
    return () => window.clearTimeout(t)
  }, [])

  React.useEffect(() => () => { exportTimers.current.forEach(t => window.clearTimeout(t)) }, [])

  // Filters as the queries read them. A hidden Document type selection stays stored and still filters doc sets and counts, as in legacy.
  const effective = React.useMemo<PageFilters>(
    () => ({ ...filters, propertyIds: multiAsset ? filters.propertyIds : [] }),
    [filters, multiAsset],
  )
  const includeInvalid = filters.statuses.includes("invalid_documents")

  // The hooks merge every server page (200 rows each) and the table pages them on the client. Rows stay on screen while a new query loads.
  const tasksQuery = useAbstractionAllTasks({ filters: effective, sort: sorts.tasks, includeInvalid, assetNames, scopePropertyIds: propertyIds }, { enabled: isTasks })
  const docSetsQuery = useAbstractionAllDocSets({ filters: effective, sort: sorts.doc_sets, includeInvalid, assetNames, scopePropertyIds: propertyIds }, { enabled: !isTasks })
  const listQuery = isTasks ? tasksQuery : docSetsQuery
  const keptTasks = useKept(tasksQuery.data)
  const keptDocSets = useKept(docSetsQuery.data)
  const taskRows = keptTasks?.items ?? NO_TASKS
  const docSetRows = keptDocSets?.items ?? NO_DOC_SETS
  const firstLoad = listQuery.isLoading && !(isTasks ? keptTasks : keptDocSets)
  const countsQuery = useStatusCounts(view, { filters: effective, assetNames, scopePropertyIds: propertyIds })
  const counts: StatusCounts = useKept(countsQuery.data) ?? NO_COUNTS
  // Every doc set in scope, for the New task and New doc set dialogs.
  const allDocSetsQuery = useAbstractionAllDocSets({ filters: EMPTY_FILTERS, includeInvalid: true, assetNames, scopePropertyIds: propertyIds }, { enabled: !readOnly })
  const allDocSets = allDocSetsQuery.data?.items ?? NO_DOC_SETS
  const filterOptions = useAbstractionFilters(assetNames, { propertyIds }).data

  // ─── Filters ───
  const filterDefs = React.useMemo<FilterDef[]>(() => {
    if (!filterOptions) return []
    return visibleFilterKeys(view, session.flags)
      .filter(k => multiAsset || k !== "properties")
      .map(key => ({
        key,
        label: FILTER_LABELS.find(l => l.key === key)!.label,
        options: filterOptions[key].map(o => ({ label: o.label, value: String(o.value) })),
      }))
      .filter(d => d.options.length > 0)
  }, [filterOptions, view, multiAsset, session.flags])

  const active = React.useMemo<Record<string, string[]>>(() => ({
    properties: filters.propertyIds,
    tenant_name: filters.tenantIds.map(String),
    document_type: filters.documentTypes,
    country: filters.countryIds.map(String),
    status: filters.statuses,
    abstraction_contact: filters.contactIds,
  }), [filters])

  const toggleFilter = (key: string, value: string) => setFilters(f => {
    switch (key as FilterKey) {
      case "properties": return { ...f, propertyIds: toggleValue(f.propertyIds, value) }
      case "tenant_name": return { ...f, tenantIds: toggleValue(f.tenantIds, Number(value)) }
      case "document_type": return { ...f, documentTypes: toggleValue(f.documentTypes, value) }
      case "country": return { ...f, countryIds: toggleValue(f.countryIds, Number(value)) }
      case "status": return { ...f, statuses: toggleValue(f.statuses, value as TaskStatus) }
      case "abstraction_contact": return { ...f, contactIds: toggleValue(f.contactIds, value) }
      default: return f
    }
  })
  const setDateRange = (dateRange: DateRange) => setFilters(f => ({ ...f, dateRange }))

  // The header chat knows this page: quick actions that change the list, and answers from the same data.
  const scopeNames = assetName ? [assetName] : allowedAssets
  const answer = usePageAnswer({ page: "abstraction", assetNames: scopeNames })
  usePageChat({
    label: "Abstraction",
    suggestions: ABSTRACTION_SUGGESTIONS,
    commandSuggestions: ABSTRACTION_COMMANDS,
    onCommand: cmd => {
      const c = cmd as AbstractionChatCommand
      if (c.kind === "status") setFilters(f => ({ ...f, statuses: [c.value] }))
      else if (c.kind === "view") setView(c.value)
      else { keepSearchOnClearAll(); setFilters(f => clearAllFilters(f)) }
    },
    answer,
  })

  // ─── Export ───
  const later = (ms: number, fn: () => void) => { exportTimers.current.push(window.setTimeout(fn, ms)) }
  const runExport = (scope: "current" | "all") => {
    // "All data" ignores the filters and the sort. Live mode sends no query at all when the page is not scoped to assets.
    const query: AbstractionQuery | null = scope === "all"
      ? (assetNames || propertyIds ? { filters: EMPTY_FILTERS, assetNames, scopePropertyIds: propertyIds } : null)
      : { filters: effective, sort: isTasks ? sorts.tasks : sorts.doc_sets, includeInvalid, assetNames, scopePropertyIds: propertyIds }
    const request = (isTasks ? exportTasks : exportDocSets).mutate(query)
    const id = toast.loading("Preparing your export...")
    setExporting(true)
    let handled = false
    const finish = async () => {
      if (handled) return
      handled = true
      const r = await request
      if (!r.ok) toast.error(r.error.message, { id, description: "", duration: 4000 })
      else if (r.value.kind === "file") toast.success(`Exported ${r.value.rowCount} ${r.value.rowCount === 1 ? "row" : "rows"} to ${r.value.fileName}`, { id, description: "", duration: 4000 })
      else toast.success("Export will be delivered to your email inbox.", { id, description: "", duration: 4000 })
      if (r.ok && r.value.kind === "file") downloadFile(r.value.fileName, r.value.content)
      setExporting(false)
    }
    // Mock: the export is "ready" after a delay. Live: the server queues the report and answers with its id; the page offers email delivery.
    const emailReport = async (exportId?: string) => {
      handled = true
      const r = exportId ? await emailExport.mutate(exportId) : { ok: true as const }
      if (r.ok) toast.success("Export will be delivered to your email inbox.", { id, description: "", duration: 4000 })
      else toast.error(r.error.message, { id, description: "", duration: 4000 })
      setExporting(false)
    }
    if (isLive) {
      handled = true
      void request.then(r => {
        if (!r.ok) { toast.error(r.error.message, { id, description: "", duration: 4000 }); setExporting(false); return }
        const exportId = r.value.kind === "queued" ? r.value.id : undefined
        toast("Exporting", {
          id, duration: Infinity,
          description: (
            <div className="flex flex-col gap-2">
              <p>Your report will download when it's ready or we can email it to you instead.</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => void emailReport(exportId)}>Email report when it's ready</Button>
                <Button size="sm" variant="outline" onClick={() => { toast.dismiss(id); setExporting(false) }}>Ignore</Button>
              </div>
            </div>
          ),
        })
      })
      return
    }
    // MOCKED: any export is treated as slow so the email prompt can be reached; legacy shows it after a delay for either item.
    later(1200, () => {
      if (handled) return
      toast("Exporting", {
        id, duration: Infinity,
        description: (
          <div className="flex flex-col gap-2">
            <p>Your report will download when it's ready or we can email it to you instead.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void emailReport()}>Email report when it's ready</Button>
              <Button size="sm" variant="outline" onClick={() => toast.loading("Preparing your export...", { id, description: "", duration: Infinity })}>Ignore</Button>
            </div>
          </div>
        ),
      })
    })
    later(8000, () => { void finish() })
  }

  // ─── Navigation ───
  const leaseFor = (leaseId: string | null) => (leaseId ? LEASES.find(l => l.id === leaseId) : undefined)
  // The approval banner link opens the abstract in a new tab so the page and the open task stay as they are.
  // MOCKED: the link is keyed by the prototype lease's tenant; a live row without a lease has no link until the shell can route by abstract id.
  const abstractHref = (target: AbstractTarget) => {
    const lease = leaseFor(target.leaseId)
    if (!lease) return undefined
    const [path, query = ""] = window.location.hash.split("?")
    const params = new URLSearchParams(query)
    params.delete("taskId")
    params.set("abstract", lease.tenant)
    return `${window.location.pathname}${window.location.search}${path}?${params.toString()}`
  }
  // The page unmounts as the abstract opens, before its effects run, so the open task is dropped from the URL here.
  // Otherwise returning from the abstract would reopen the drawer.
  const viewAbstract = (lease: Lease) => { setTaskId(null); setViewer(null); writePageState({ taskId: null, filters }); onViewAbstract?.(lease) }
  // Mock needs a prototype lease to navigate to. Live needs only the abstract id, opened through onViewAbstractById when the shell gives one.
  const canOpenAbstract = (t: AbstractTarget) => canViewAbstract(t.abstractId, t.leaseId, isLive) && (Boolean(leaseFor(t.leaseId)) || (isLive && Boolean(onViewAbstractById)))
  const openAbstract = (t: AbstractTarget) => {
    const lease = leaseFor(t.leaseId)
    if (lease) viewAbstract(lease)
    else if (isLive && t.abstractId && onViewAbstractById) { setTaskId(null); setViewer(null); writePageState({ taskId: null, filters }); onViewAbstractById(t.abstractId) }
  }
  const viewerLease = leaseFor(viewer?.leaseId ?? null)
  // Only the task's own files, with the status legacy gives them: verified once the task is complete.
  const viewTaskFile = (detail: TaskDetailView, docId: string) => {
    const status: ViewerDoc["status"] = detail.status === "abstract_completed" ? "expert_verified" : "processing"
    const docs = detail.files.map<ViewerDoc>(f => ({ id: f.docId, filename: f.filename, category: f.category, status, uploaded: f.uploaded, scope: "tenant" }))
    setViewer({ leaseId: detail.leaseId, abstractId: detail.abstractId, docId, docs })
  }

  const onSortChange = (v: PageView) => (state: { sorting: { id: string; desc: boolean }[] }) => {
    const first = state.sorting[0]
    const next: SortState = first ? { sortBy: first.id as SortField, order: first.desc ? "desc" : "asc" } : { sortBy: null, order: "asc" }
    setSorts(prev => (prev[v].sortBy === next.sortBy && prev[v].order === next.order ? prev : { ...prev, [v]: next }))
  }

  // ─── Columns. Column ids are the sort fields the store understands. ───
  const country = (c: string | null) => <span className="whitespace-nowrap text-sm">{c ?? ""}</span>
  const tenantCell = (name: string | null) => (
    <div className="flex items-center gap-2.5">
      <TenantAvatar name={name ?? ""} />
      <span className="text-sm">{name ?? ""}</span>
    </div>
  )

  const docSetColumns = React.useMemo<ColumnDef<DocSet, unknown>[]>(() => [
    { id: "status", accessorFn: r => (r.status ? STATUS_LABEL[r.status] : ""), header: head("Status"), cell: ({ row }) => <TaskStatusLabel status={row.original.status} docSet /> },
    { id: "tenant_name", accessorFn: r => r.tenantName ?? "", header: head("Tenant"), cell: ({ row }) => tenantCell(row.original.tenantName) },
    { id: "tasks", accessorFn: r => r.taskIds.length, header: head("Tasks"), enableSorting: false, cell: ({ row }) => <span className="whitespace-nowrap text-sm tabular-nums">{taskCountLabel(row.original.taskIds.length)}</span> },
    ...(multiAsset ? [{ id: "asset", accessorFn: (r: DocSet) => r.property.name, header: head("Asset"), cell: ({ row }) => <span className="text-sm">{row.original.property.name}</span> } as ColumnDef<DocSet, unknown>] : []),
    ...(contactOn ? [{ id: "assignees", accessorFn: (r: DocSet) => r.assignees.map(a => a.name).join(", "), header: head("Assignees"), enableSorting: false, cell: ({ row }) => <Assignees people={row.original.assignees} /> } as ColumnDef<DocSet, unknown>] : []),
    { id: "country", accessorFn: r => r.property.country ?? "", header: head("Country"), cell: ({ row }) => country(row.original.property.country) },
    { id: "updated_on", accessorFn: r => r.updatedOn ?? "", header: head("Updated on"), cell: ({ row }) => muted(formatShortDate(row.original.updatedOn)) },
    { id: "actions", header: () => <span className="sr-only">Actions</span>, enableSorting: false, enableHiding: false, cell: ({ row }) => {
      const target: AbstractTarget = { abstractId: row.original.abstractId, leaseId: row.original.leaseId }
      return (
        <Button variant="outline" size="sm" disabled={!canOpenAbstract(target)} onClick={e => { e.stopPropagation(); openAbstract(target) }}><Eye />View abstract</Button>
      )
    } },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [multiAsset, contactOn, onViewAbstract, onViewAbstractById])

  const taskColumns = React.useMemo<ColumnDef<TaskRow, unknown>[]>(() => [
    { id: "status", accessorFn: r => STATUS_LABEL[r.status], header: head("Status"), cell: ({ row }) => <TaskStatusLabel status={row.original.status} /> },
    ...(multiAsset ? [{ id: "asset", accessorFn: (r: TaskRow) => r.property.name, header: head("Asset"), cell: ({ row }) => <span className="text-sm">{row.original.property.name}</span> } as ColumnDef<TaskRow, unknown>] : []),
    { id: "tenant_name", accessorFn: r => r.tenantName ?? "", header: head("Tenant"), cell: ({ row }) => tenantCell(row.original.tenantName) },
    ...(contactOn ? [{ id: "assignees", accessorFn: (r: TaskRow) => r.assignees.map(a => a.name).join(", "), header: head("Assignees"), enableSorting: false, cell: ({ row }) => <Assignees people={row.original.assignees} /> } as ColumnDef<TaskRow, unknown>] : []),
    { id: "document_type", accessorFn: r => documentTypeLabel(r.documentType), header: head("Document type"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{documentTypeLabel(row.original.documentType)}</span> },
    { id: "task_id", accessorFn: r => r.taskId, header: head("Task ID"), cell: ({ row }) => muted(formatTaskId(row.original.taskId)) },
    { id: "country", accessorFn: r => r.property.country ?? "", header: head("Country"), cell: ({ row }) => country(row.original.property.country) },
    { id: "updated_on", accessorFn: r => r.updatedOn ?? "", header: head("Updated on"), cell: ({ row }) => muted(formatShortDate(row.original.updatedOn)) },
    { id: "created_on", accessorFn: r => r.createdOn ?? "", header: head("Created on"), cell: ({ row }) => muted(formatShortDate(row.original.createdOn)) },
    { id: "actions", header: () => <span className="sr-only">Actions</span>, enableSorting: false, enableHiding: false, cell: ({ row }) => (
      <Button variant="outline" size="sm" onClick={e => { e.stopPropagation(); setTaskId(row.original.taskId) }}><ListChecks />View task</Button>
    ) },
  ], [multiAsset, contactOn])

  const subColumns = React.useMemo<ColumnDef<TaskRow, unknown>[]>(() => [
    { id: "status", accessorFn: r => STATUS_LABEL[r.status], header: head("Status"), cell: ({ row }) => <TaskStatusLabel status={row.original.status} /> },
    { id: "document_type", accessorFn: r => documentTypeLabel(r.documentType), header: head("Document type"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{documentTypeLabel(row.original.documentType)}</span> },
    { id: "task_id", accessorFn: r => r.taskId, header: head("Task ID"), cell: ({ row }) => muted(row.original.taskId) },
    { id: "created_on", accessorFn: r => r.createdOn ?? "", header: head("Created on"), cell: ({ row }) => muted(formatDateTime(row.original.createdOn)) },
    { id: "updated_on", accessorFn: r => r.updatedOn ?? "", header: head("Updated on"), cell: ({ row }) => muted(formatDateTime(row.original.updatedOn)) },
    { id: "actions", header: () => <span className="sr-only">Actions</span>, enableSorting: false, cell: ({ row }) => (
      <Button variant="outline" size="sm" onClick={e => { e.stopPropagation(); setTaskId(row.original.taskId) }}><ListChecks />View task</Button>
    ) },
  ], [])

  const assetChoices = React.useMemo(() => {
    const seen = new Map<string, string | null>()
    for (const d of allDocSets) if (!seen.has(d.property.name)) seen.set(d.property.name, d.property.country)
    return [...seen].map(([name, c]) => ({ name, country: c })).sort((a, b) => a.name.localeCompare(b.name))
  }, [allDocSets])

  const pageSize = PAGE_SIZES.includes(DEFAULT_PAGE_SIZE as (typeof PAGE_SIZES)[number]) ? DEFAULT_PAGE_SIZE : PAGE_SIZES[0]

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <FilterBar
          search={search} onSearchChange={changeSearch} searchPlaceholder="Search tasks..."
          filters={filterDefs} active={active}
          onToggle={toggleFilter}
          onClear={k => { keepSearchOnClearAll(); setFilters(f => clearFilter(f, k as FilterKey)) }}
          onClearAll={() => { keepSearchOnClearAll(); setFilters(f => clearAllFilters(f)) }}
          visibleCount={3}
          className="lg:min-w-3xl"
        />
        {search && (
          <Button variant="ghost" size="sm" aria-label="Clear search" onClick={clearSearch}>
            <X />Clear search
          </Button>
        )}
        <CreatedDateFilter value={filters.dateRange} onChange={setDateRange} />
        <div className="ml-auto flex min-w-0 flex-wrap items-center gap-2">
          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" aria-pressed={!isTasks} className={cn(!isTasks && "bg-accent")} onClick={() => setView(isTasks ? "doc_sets" : "tasks")} />}>
              <Layers />Group by doc set
            </TooltipTrigger>
            <TooltipContent className="max-w-64">{DOC_SETS_TOOLTIP}</TooltipContent>
          </Tooltip>
          <Button variant="outline" aria-pressed={chartVisible} onClick={() => setChartVisible(v => !v)}>
            {chartVisible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {chartVisible ? "Hide summary" : "Show summary"}
          </Button>
          {CAPABILITIES.createTaskAndDocSet && <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" disabled={readOnly} aria-label="Create" />}>
              <Plus className="h-3.5 w-3.5" />New<ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => setNewTaskOpen(true)}><ListPlus />New task</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => setNewDocSetOpen(true)}><FilePlus />New doc set</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>}
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" disabled={exporting} />}>
              {exporting ? <Spinner data-icon="inline-start" /> : <Download className="h-3.5 w-3.5" />}Export<ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => runExport("current")}>Export to CSV, current view</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => runExport("all")}>Export to CSV, all data</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Collapsible open={chartVisible}>
        <CollapsibleContent>
          <StatusSummary counts={counts} view={view} selected={filters.statuses} onSelect={st => toggleFilter("status", st)} />
        </CollapsibleContent>
      </Collapsible>

      <div className={cn(cardBase, "min-w-0")}>
        {firstLoad ? (
          <DataTable.Skeleton columns={isTasks ? 8 : 6} rows={8} />
        ) : isTasks ? (
          <DataTable
            key="tasks"
            data={{
              columns: taskColumns, rows: taskRows, getRowId: r => r.taskId, state: { sorting: sortingOf(sorts.tasks) }, manual: { sorting: true },
              error: tasksQuery.error?.message, refreshing: tasksQuery.isFetching,
              pageSize, pageSizeOptions: [...PAGE_SIZES],
              emptyMessage: EMPTY_FILTERED,
              features: { globalFilter: false, columnFilters: false },
            }}
            onStateChange={onSortChange("tasks")}
            onRowClick={r => setTaskId(r.taskId)}
            getRowLabel={r => `Open task ${formatTaskId(r.taskId)}`}
          />
        ) : (
          <DataTable
            key="doc_sets"
            data={{
              columns: docSetColumns, rows: docSetRows, getRowId: r => r.documentSetId, state: { sorting: sortingOf(sorts.doc_sets), expanded }, manual: { sorting: true },
              error: docSetsQuery.error?.message, refreshing: docSetsQuery.isFetching,
              pageSize, pageSizeOptions: [...PAGE_SIZES],
              emptyMessage: EMPTY_FILTERED,
              features: { globalFilter: false, columnFilters: false, expanding: true },
            }}
            onStateChange={s => { onSortChange("doc_sets")(s); setExpanded(s.expanded) }}
            getRowCanExpand={() => true}
            onRowClick={r => setExpanded(prev => {
              const cur = prev === true ? {} : prev
              return { ...cur, [r.documentSetId]: !cur[r.documentSetId] }
            })}
            getRowLabel={r => `Toggle tasks for ${r.tenantName ?? r.documentSetId}`}
            renderSubComponent={({ row }) => (
              <DocSetTasks docSetId={row.original.documentSetId} propertyIds={effective.propertyIds} assetNames={assetNames} columns={subColumns} onOpenTask={setTaskId} />
            )}
          />
        )}
      </div>

      <TaskDrawer
        taskId={taskId}
        onClose={() => setTaskId(null)}
        canViewAbstract={canOpenAbstract}
        onViewAbstract={openAbstract}
        abstractHref={abstractHref}
        onViewFile={viewTaskFile}
      />

      <NewTaskDialog open={newTaskOpen} onOpenChange={setNewTaskOpen} docSets={allDocSets} onCreated={id => setTaskId(id)} />
      <NewDocSetDialog open={newDocSetOpen} onOpenChange={setNewDocSetOpen} assets={assetChoices} />

      {viewer && (
        <DocumentViewer
          open
          onOpenChange={open => { if (!open) setViewer(null) }}
          lease={viewerLease}
          abstractId={isLive ? (viewer.abstractId ?? undefined) : undefined}
          docs={viewer.docs}
          initialDocId={viewer?.docId}
          onViewAbstract={viewAbstract}
        />
      )}
    </div>
  )
}

