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
import type { ViewerDoc } from "@/lib/abstract-data"
import {
  DEFAULT_PAGE_SIZE, DOC_SETS_TOOLTIP, EMPTY_FILTERS, EMPTY_FILTERED, FILTER_LABELS, PAGE_SIZES, STATUS_FILTER_OPTIONS, STATUS_LABEL,
  buildFilterOptions, clearAllFilters, clearFilter, docSetsCsv, documentTypeLabel, exportFileName, formatDateTime, formatShortDate, formatTaskId,
  getSnapshot, queryDocSets, querySubtable, queryTasks, selectDocSets, simulateFailure, statusCounts, tasksCsv, taskCountLabel,
  toggleFilterValue as toggleValue, visibleFilterKeys,
  type DateRange, type DocSet, type TaskDetail, type FilterKey, type PageFilters, type PageView, type SortField, type SortState, type TaskRow, type TaskStatus,
} from "@/data/abstraction"
import { ChevronDown, Download, X, Eye, EyeOff, Layers, ListChecks, Plus, FilePlus, ListPlus } from "lucide-react"
import { CreatedDateFilter } from "@/components/abstraction/created-date-filter"
import { NewDocSetDialog, NewTaskDialog } from "@/components/abstraction/create-dialogs"
import { downloadFile } from "@/components/abstraction/download"
import { Assignees, TaskStatusLabel, collectPages, head, muted, useAbstractionState } from "@/components/abstraction/shared"
import { StatusSummary } from "@/components/abstraction/status-summary"
import { TaskDrawer } from "@/components/abstraction/task-drawer"
import { readPageState, rememberPageState, writePageState } from "@/components/abstraction/url-state"

// Abstraction management. Doc sets group the documents of one tenant lease. Tasks are the abstraction work
// on a single document. Opening a task shows the task details pane, where an abstractor's question is
// answered or an abstract is approved. Data comes from the in-memory store in src/data/abstraction.ts.
//
// Filters, the created date range and the open task live in the URL (see abstraction/url-state.ts) and are
// remembered while the user visits other pages. Nothing is written to web storage.

const SEARCH_DEBOUNCE_MS = 500
const PAGE_CHUNK = 200

const sortingOf = (s: SortState) => (s.sortBy ? [{ id: s.sortBy, desc: s.order === "desc" }] : [])

interface AbstractionPageProps {
  className?: string
  assetName?: string
  allowedAssets?: string[]
  onViewAbstract?: (lease: Lease) => void
}

export function AbstractionPage({ className, assetName, allowedAssets, onViewAbstract }: AbstractionPageProps) {
  const snap = useAbstractionState()
  const [init] = React.useState(readPageState)
  const [view, setView] = React.useState<PageView>(init.view)
  const [chartVisible, setChartVisible] = React.useState(init.chartVisible)
  const [filters, setFilters] = React.useState<PageFilters>(init.filters)
  const [search, setSearch] = React.useState(init.filters.keywords)
  const [sorts, setSorts] = React.useState(init.sorts)
  const [expanded, setExpanded] = React.useState<ExpandedState>({})
  const [taskId, setTaskId] = React.useState<string | null>(init.taskId)
  const [viewer, setViewer] = React.useState<{ leaseId: string | null; docId: string; docs: ViewerDoc[] } | null>(null)
  const [newTaskOpen, setNewTaskOpen] = React.useState(false)
  const [newDocSetOpen, setNewDocSetOpen] = React.useState(false)
  const [exporting, setExporting] = React.useState(false)
  const exportTimers = React.useRef<number[]>([])

  const isTasks = view === "tasks"
  const contactOn = snap.flags.abstractionContact
  const multiAsset = !assetName
  const readOnly = (snap.users.find(u => u.id === snap.currentUserId) ?? snap.users[0]).role === "viewer"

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

  // Only the assets this page is scoped to.
  const scoped = React.useMemo(() => {
    const keep = (asset: string) => (assetName ? asset === assetName : allowedAssets ? allowedAssets.includes(asset) : true)
    const docSets = snap.docSets.filter(d => keep(d.property.name))
    const ids = new Set(docSets.map(d => d.id))
    return { ...snap, docSets, tasks: snap.tasks.filter(t => ids.has(t.docSetId)) }
  }, [snap, assetName, allowedAssets])

  // Filters as the queries read them. A hidden Document type selection stays stored and still filters doc sets and counts, as in legacy.
  const effective = React.useMemo<PageFilters>(
    () => ({ ...filters, propertyIds: multiAsset ? filters.propertyIds : [] }),
    [filters, multiAsset],
  )
  const includeInvalid = filters.statuses.includes("invalid_documents")

  const taskRows = React.useMemo<TaskRow[]>(
    () => (isTasks ? collectPages(page => queryTasks(scoped, { filters: effective, sort: sorts.tasks, page, pageSize: PAGE_CHUNK, includeInvalid })) : []),
    [isTasks, scoped, effective, sorts.tasks, includeInvalid],
  )
  // Task ids, Updated on and abstract id come from the tasks that survive the filters (invalid ones excluded unless selected).
  // The table and the doc sets export both read this, so they agree.
  const withVisibleTasks = React.useCallback((sets: DocSet[], f: PageFilters, inc: boolean): DocSet[] => {
    const visible = new Map<string, TaskRow[]>()
    for (const r of collectPages(page => queryTasks(scoped, { filters: f, page, pageSize: PAGE_CHUNK, includeInvalid: inc }))) {
      visible.set(r.documentSetId, [...(visible.get(r.documentSetId) ?? []), r])
    }
    return sets.map(d => {
      const tasks = visible.get(d.documentSetId) ?? []
      return {
        ...d,
        taskIds: tasks.map(t => t.taskId),
        updatedOn: tasks.map(t => t.updatedOn).filter((x): x is string => !!x).sort().at(-1) ?? null,
        abstractId: tasks.find(t => t.abstractId)?.abstractId ?? null,
      }
    })
  }, [scoped])
  const docSetRows = React.useMemo<DocSet[]>(
    () => {
      if (isTasks) return []
      const sets = collectPages(page => queryDocSets(scoped, { filters: effective, sort: sorts.doc_sets, page, pageSize: PAGE_CHUNK, includeInvalid }))
      return withVisibleTasks(sets, effective, includeInvalid)
    },
    [isTasks, scoped, effective, sorts.doc_sets, includeInvalid, withVisibleTasks],
  )
  const counts = React.useMemo(() => statusCounts(scoped, view, effective), [scoped, view, effective])
  const allDocSets = React.useMemo(() => selectDocSets(snap), [snap])

  // ─── Filters ───
  const filterDefs = React.useMemo<FilterDef[]>(() => {
    const opts = buildFilterOptions(scoped)
    const statusOpts = [...STATUS_FILTER_OPTIONS, "approval_requested" as TaskStatus]
      .map(value => ({ value, label: STATUS_LABEL[value] }))
      .sort((a, b) => a.label.localeCompare(b.label))
    return visibleFilterKeys(view, scoped.flags)
      .filter(k => multiAsset || k !== "properties")
      .map(key => ({
        key,
        label: FILTER_LABELS.find(l => l.key === key)!.label,
        options: (key === "status" ? statusOpts : opts[key]).map(o => ({ label: o.label, value: String(o.value) })),
      }))
      .filter(d => d.options.length > 0)
  }, [scoped, view, multiAsset])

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

  // ─── Export ───
  const later = (ms: number, fn: () => void) => { exportTimers.current.push(window.setTimeout(fn, ms)) }
  const runExport = (scope: "current" | "all") => {
    const all = scope === "all"
    const f = all ? EMPTY_FILTERS : effective
    const fileName = exportFileName(view)
    let content: string
    let count: number
    if (isTasks) {
      const rows = collectPages(page => queryTasks(scoped, { filters: f, sort: all ? { sortBy: null, order: "asc" } : sorts.tasks, page, pageSize: PAGE_CHUNK, includeInvalid: !all && includeInvalid }))
      content = tasksCsv(rows, scoped.flags); count = rows.length
    } else {
      const rows = collectPages(page => queryDocSets(scoped, { filters: f, sort: all ? undefined : sorts.doc_sets, page, pageSize: PAGE_CHUNK, includeInvalid: !all && includeInvalid }))
      const shaped = withVisibleTasks(rows, f, !all && includeInvalid)
      content = docSetsCsv(shaped, scoped.flags); count = shaped.length
    }
    const id = toast.loading("Preparing your export...")
    setExporting(true)
    let handled = false
    const finish = () => {
      if (handled) return
      handled = true
      downloadFile(fileName, content)
      toast.success(`Exported ${count} ${count === 1 ? "row" : "rows"} to ${fileName}`, { id, description: "", duration: 4000 })
      setExporting(false)
    }
    const emailReport = () => {
      handled = true
      if (getSnapshot().failNext === "export") { simulateFailure(null); toast.error("There was a problem emailing the report.", { id, description: "", duration: 4000 }) }
      else toast.success("Export will be delivered to your email inbox.", { id, description: "", duration: 4000 })
      setExporting(false)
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
              <Button size="sm" onClick={emailReport}>Email report when it's ready</Button>
              <Button size="sm" variant="outline" onClick={() => toast.loading("Preparing your export...", { id, description: "", duration: Infinity })}>Ignore</Button>
            </div>
          </div>
        ),
      })
    })
    later(8000, finish)
  }

  // ─── Navigation ───
  const leaseFor = (leaseId: string | null) => (leaseId ? LEASES.find(l => l.id === leaseId) : undefined)
  // The approval banner link opens the abstract in a new tab so the page and the open task stay as they are.
  const abstractHref = (lease: Lease) => {
    const [path, query = ""] = window.location.hash.split("?")
    const params = new URLSearchParams(query)
    params.delete("taskId")
    params.set("abstract", lease.tenant)
    return `${window.location.pathname}${window.location.search}${path}?${params.toString()}`
  }
  // The page unmounts as the abstract opens, before its effects run, so the open task is dropped from the URL here.
  // Otherwise returning from the abstract would reopen the drawer.
  const viewAbstract = (lease: Lease) => { setTaskId(null); setViewer(null); writePageState({ taskId: null, filters }); onViewAbstract?.(lease) }
  // The drawer's abstract button works from the task's abstract, which a doc set can have without a lease.
  const openAbstract = (lease: Lease | undefined) => {
    if (lease) viewAbstract(lease)
    else toast("This prototype has no lease page for this doc set's abstract.") // MOCKED: no lease to open
  }
  const viewerLease = leaseFor(viewer?.leaseId ?? null)
  // Only the task's own files, with the status legacy gives them: verified once the task is complete.
  const viewTaskFile = (detail: TaskDetail, docId: string) => {
    const status: ViewerDoc["status"] = detail.status === "abstract_completed" ? "expert_verified" : "processing"
    const docs = detail.files.map<ViewerDoc>(f => ({ id: f.docId, filename: f.filename, category: f.category, status, uploaded: f.uploaded, scope: "tenant" }))
    setViewer({ leaseId: allDocSets.find(d => d.documentSetId === detail.documentSetId)?.leaseId ?? null, docId, docs })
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
      const lease = leaseFor(row.original.leaseId)
      return (
        <Button variant="outline" size="sm" disabled={!row.original.abstractId} onClick={e => { e.stopPropagation(); openAbstract(lease) }}><Eye />View abstract</Button>
      )
    } },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [multiAsset, contactOn, onViewAbstract])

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
    for (const d of scoped.docSets) if (!seen.has(d.property.name)) seen.set(d.property.name, d.property.country)
    return [...seen].map(([name, c]) => ({ name, country: c })).sort((a, b) => a.name.localeCompare(b.name))
  }, [scoped])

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
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" disabled={readOnly} aria-label="Create" />}>
              <Plus className="h-3.5 w-3.5" />New<ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => setNewTaskOpen(true)}><ListPlus />New task</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => setNewDocSetOpen(true)}><FilePlus />New doc set</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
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
        {isTasks ? (
          <DataTable
            key="tasks"
            data={{
              columns: taskColumns, rows: taskRows, getRowId: r => r.taskId, state: { sorting: sortingOf(sorts.tasks) }, manual: { sorting: true },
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
              <DataTable
                data={{
                  columns: subColumns, rows: querySubtable(scoped, row.original.documentSetId, effective.propertyIds), getRowId: t => t.taskId,
                  emptyMessage: "No tasks match these filters. Try widening the date range or clearing the search.", initialSorting: [{ id: "created_on", desc: false }],
                  features: { globalFilter: false, columnVisibility: false, columnFilters: false, pagination: false },
                }}
                onRowClick={t => setTaskId(t.taskId)}
                getRowLabel={t => `Open task ${formatTaskId(t.taskId)}`}
              />
            )}
          />
        )}
      </div>

      <TaskDrawer
        taskId={taskId} state={snap} docSets={allDocSets}
        onClose={() => setTaskId(null)}
        onViewAbstract={openAbstract}
        abstractHref={abstractHref}
        onViewFile={viewTaskFile}
      />

      <NewTaskDialog open={newTaskOpen} onOpenChange={setNewTaskOpen} docSets={allDocSets.filter(d => scoped.docSets.some(s => s.id === d.documentSetId))} onCreated={id => setTaskId(id)} />
      <NewDocSetDialog open={newDocSetOpen} onOpenChange={setNewDocSetOpen} assets={assetChoices} />

      {viewer && (
        <DocumentViewer
          open
          onOpenChange={open => { if (!open) setViewer(null) }}
          lease={viewerLease}
          docs={viewer.docs}
          initialDocId={viewer?.docId}
          onViewAbstract={viewAbstract}
        />
      )}
    </div>
  )
}

