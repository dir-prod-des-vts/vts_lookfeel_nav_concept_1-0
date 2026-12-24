// Hooks for the Abstraction pipeline page and its task drawer. Pages and components use these, never the store.
//   reads   -> { data, isLoading, isFetching, error, refetch }
//   writes  -> { mutate, isPending, error, reset }   mutate never throws: it resolves { ok, value } or { ok, error }
// Pages are 0-based here (like the page state); the adapters convert to the 1-based wire.
import * as React from "react"
import { isLive } from "../client"
import { useHostSession } from "../session"
import { useApiMutation, useApiQuery, type QueryResult } from "../use-api"
import { subscribe as subscribeStore, getSnapshot, selectCurrentUser, EMPTY_FILTERS, MAX_PAGE_SIZE, canComment, reassignMessage, taskUploadSuccessMessage } from "@/data/abstraction"
import type { Assignee, DocSet, FeatureFlags, FilterOptions, PageFilters, PageView, StatusCounts, TaskComment, ActivityEntry, TaskRow, User, UserRole } from "@/data/abstraction"
import {
  toDocSetsPage, toFilterOptions, toStatusCounts, toTaskDetailView, toTasksPage, toWireParams, toAssignee, scopeToProperties,
  type AbstractionList, type AbstractionQuery, type TaskDetailView,
} from "./adapters"
import type { WireFiltersResponse } from "./wire"
import {
  getAssignableContacts, getFilters, getOpenQuestions, getSession, getStatusCounts, getTaskDetail, listDocSets, listTasks, postApprove, postComment, postDecline,
  postExport, postNudge, putExportDelivery, postTaskDocuments, putContacts, type ExportOutcome,
} from "./endpoints"

const ROOT = "abstraction"
const ALL_ABSTRACTION = [[ROOT]] as const
/** The in-memory store notifies on change in mock mode, so lists refresh after a mutation like a refetch would. Live mode has none. */
const store = isLive ? undefined : subscribeStore

interface ReadOpts { enabled?: boolean }

// ─── Session ──────────────────────────────────────────────────────────────────

export interface AbstractionSession { currentUser: User; role: UserRole; flags: FeatureFlags }

const useMockSession = (): AbstractionSession => {
  const s = React.useSyncExternalStore(subscribeStore, getSnapshot, getSnapshot)
  return { currentUser: selectCurrentUser(s), role: selectCurrentUser(s).role, flags: s.flags }
}
// No session endpoint exists. Live mode reads the host's SessionProvider (src/api/session.tsx); without one it gets a stub editor with every flag on.
const useLiveSession = (): AbstractionSession => {
  const host = useHostSession()
  const stub = React.useMemo(() => getSession(), [])
  const { user, flags } = host ?? stub
  return { currentUser: user, role: user.role, flags }
}
/** Who is looking, whether they can edit, and which features are on. Synchronous: no loading state. */
export const useAbstractionSession: () => AbstractionSession = isLive ? useLiveSession : useMockSession

// ─── Asset scope ──────────────────────────────────────────────────────────────

// Live mode only. A page scoped to assets passes names; the real API wants property ids. The names are resolved against the
// properties of the filters response (cached for a minute so every list on the page shares one request).
const SCOPE_TTL_MS = 60_000
let scopeCache: { at: number; properties: Promise<WireFiltersResponse["properties"]> } | null = null
function liveProperties(): Promise<WireFiltersResponse["properties"]> {
  if (!scopeCache || Date.now() - scopeCache.at > SCOPE_TTL_MS) {
    const properties = getFilters(undefined).then(f => f.properties)
    const entry = { at: Date.now(), properties }
    scopeCache = entry
    properties.catch(() => { if (scopeCache === entry) scopeCache = null })
  }
  return scopeCache.properties
}
/** Mock: unchanged, the store filters by asset name. Live: asset names become `property_ids`. */
const scoped = (q: AbstractionQuery): Promise<AbstractionQuery> => (!isLive || (!q.assetNames && !q.scopePropertyIds) ? Promise.resolve(q) : q.scopePropertyIds ? Promise.resolve(scopeToProperties(q, [])) : liveProperties().then(p => scopeToProperties(q, p)))

// ─── Lists ────────────────────────────────────────────────────────────────────

/** One page. Pages are 0-based. Prefer useAbstractionAllTasks when the table pages on the client. */
export function useAbstractionTasks(query: AbstractionQuery, { enabled = true }: ReadOpts = {}): QueryResult<AbstractionList<TaskRow>> {
  return useApiQuery([ROOT, "tasks", query], () => scoped(query).then(q => listTasks(toWireParams(q))).then(toTasksPage), { enabled, subscribe: store })
}

/** One page. Pages are 0-based. Prefer useAbstractionAllDocSets when the table pages on the client. */
export function useAbstractionDocSets(query: AbstractionQuery, { enabled = true }: ReadOpts = {}): QueryResult<AbstractionList<DocSet>> {
  return useApiQuery([ROOT, "doc-sets", query], () => scoped(query).then(q => listDocSets(toWireParams(q))).then(toDocSetsPage), { enabled, subscribe: store })
}

/** Safety stop for the all-pages hooks: 50 pages of 200 rows. */
const MAX_PAGES = 50

/** Fetches page 0, then every other page in parallel, and merges the rows. The server caps a page at 200 rows. */
async function allPages<W, T>(fetchPage: (page: number) => Promise<W>, toPage: (w: W) => AbstractionList<T>): Promise<AbstractionList<T>> {
  const first = toPage(await fetchPage(0))
  const last = Math.min(first.totalPages, MAX_PAGES)
  if (last <= 1) return first
  const rest = await Promise.all(Array.from({ length: last - 1 }, (_, i) => fetchPage(i + 1).then(toPage)))
  return { ...first, items: [...first.items, ...rest.flatMap(r => r.items)] }
}

type AllQuery = Omit<AbstractionQuery, "page" | "pageSize">

/** Every row of the filtered Tasks list (all pages merged), for tables that page on the client. `total` is the server count. */
export function useAbstractionAllTasks(query: AllQuery, { enabled = true }: ReadOpts = {}): QueryResult<AbstractionList<TaskRow>> {
  return useApiQuery([ROOT, "tasks-all", query], async () => {
    const q = await scoped(query)
    return allPages(page => listTasks(toWireParams({ ...q, page, pageSize: MAX_PAGE_SIZE })), toTasksPage)
  }, { enabled, subscribe: store })
}

/** Every row of the filtered Doc sets list (all pages merged), for tables that page on the client. */
export function useAbstractionAllDocSets(query: AllQuery, { enabled = true }: ReadOpts = {}): QueryResult<AbstractionList<DocSet>> {
  return useApiQuery([ROOT, "doc-sets-all", query], async () => {
    const q = await scoped(query)
    return allPages(page => listDocSets(toWireParams({ ...q, page, pageSize: MAX_PAGE_SIZE })), toDocSetsPage)
  }, { enabled, subscribe: store })
}

/** The tasks of one doc set, created on ascending, no search, date or status filters. Pass `enabled` false until the row is expanded. */
export function useDocSetSubtable(docSetId: string | null, opts: ReadOpts & { propertyIds?: string[]; assetNames?: string[] } = {}): QueryResult<TaskRow[]> {
  const { enabled = true, propertyIds = [], assetNames } = opts
  return useApiQuery(
    [ROOT, "subtable", docSetId, propertyIds, assetNames ?? null],
    () => listTasks(toWireParams({ filters: { ...EMPTY_FILTERS, propertyIds }, sort: { sortBy: "created_on", order: "asc" }, pageSize: 200, assetNames }, { documentSetIds: [docSetId!] })).then(r => toTasksPage(r).items),
    { enabled: enabled && !!docSetId, subscribe: store },
  )
}

/** Counts for the pipeline chart and status chips: every filter applies except status. */
export function useStatusCounts(view: PageView, query: { filters: PageFilters; assetNames?: string[]; scopePropertyIds?: string[] }, { enabled = true }: ReadOpts = {}): QueryResult<StatusCounts> {
  return useApiQuery(
    [ROOT, "status-counts", view, query],
    () => scoped({ filters: query.filters, assetNames: query.assetNames, scopePropertyIds: query.scopePropertyIds, pageSize: 1 }).then(q => getStatusCounts(view, toWireParams(q, { omitStatuses: true }))).then(toStatusCounts),
    { enabled, subscribe: store },
  )
}

/** The Needs attention number: all time open questions, ignoring filters, date and search.
 *  Live: the real status_counts route takes no params, so this count is for every asset the user can see, not just the scoped ones. */
export function useOpenQuestionsCount(view: PageView, assetNames?: string[], { enabled = true }: ReadOpts = {}): QueryResult<number> {
  return useApiQuery(
    [ROOT, "open-questions", view, assetNames ?? null],
    () => getOpenQuestions(assetNames).then(r => (view === "tasks" ? r.status_counts.question_to_client?.tasks : r.status_counts.question_to_client?.document_sets) ?? 0),
    { enabled, subscribe: store },
  )
}

/** Options for the filter menus: assets, tenants, document types, countries, statuses, abstraction contacts.
 *  Live: the properties menu is narrowed to the scoped assets; the other menus list everything the user can see (the route takes no scope). */
export function useAbstractionFilters(assetNames?: string[], { enabled = true, propertyIds }: ReadOpts & { propertyIds?: string[] } = {}): QueryResult<FilterOptions> {
  return useApiQuery([ROOT, "filters", assetNames ?? null, propertyIds ?? null], async () => {
    const f = await getFilters(assetNames)
    const narrowed = !isLive ? f : propertyIds ? { ...f, properties: f.properties.filter(p => propertyIds.includes(String(p.id))) } : assetNames ? { ...f, properties: f.properties.filter(p => assetNames.includes(p.name)) } : f
    return toFilterOptions(narrowed)
  }, { enabled, subscribe: store })
}

// ─── Task drawer ──────────────────────────────────────────────────────────────

/** Everything the drawer shows. Pass null while it is closed. A 404 or 403 arrives as `error`. */
export function useTaskDetail(taskId: string | null, { enabled = true }: ReadOpts = {}): QueryResult<TaskDetailView> {
  return useApiQuery([ROOT, "task", taskId], () => getTaskDetail(taskId!).then(toTaskDetailView), { enabled: enabled && !!taskId, subscribe: store })
}

export interface TaskThread { comments: TaskComment[]; activity: ActivityEntry[]; /** False when the task is complete or the user has view-only access. */ canComment: boolean }
/** The chat style thread of the drawer. It reads the same detail, so it shares the cache key prefix and refreshes with every mutation. */
export function useTaskComments(taskId: string | null, opts: ReadOpts = {}): QueryResult<TaskThread> {
  const { role } = useAbstractionSession()
  const q = useTaskDetail(taskId, opts)
  const data = React.useMemo<TaskThread | undefined>(() => (q.data ? { comments: q.data.comments, activity: q.data.activityEntries, canComment: canComment(q.data.status, role) } : undefined), [q.data, role])
  return { ...q, data }
}

/** People who can be assigned to the doc set. Search stays client side. */
export function useAssignableContacts(docSetId: string | null, { enabled = true }: ReadOpts = {}): QueryResult<Assignee[]> {
  return useApiQuery([ROOT, "contacts", docSetId], () => getAssignableContacts(docSetId!).then(c => c.map(toAssignee)), { enabled: enabled && !!docSetId, subscribe: store })
}

// ─── Mutations ────────────────────────────────────────────────────────────────

/** Success copy for a toast. The real API sends none, so the adapters write it. */
export interface ActionOutcome { message?: string }

/** Post a comment. Moves an open question to "response to abstractor" on the server. Closed tasks are refused. */
export function usePostComment() {
  return useApiMutation((taskId: string, body: string): Promise<ActionOutcome> => postComment(taskId, body).then(() => ({})), { invalidates: ALL_ABSTRACTION })
}

export interface ReassignOutcome extends ActionOutcome { added: string[]; removed: string[] }
/** Reassign every task of a doc set. `current` is the assignee list before the change, to word the toast. Needs at least one user. */
export function useReassign() {
  return useApiMutation(async (docSetId: string, userIds: string[], current: Assignee[]): Promise<ReassignOutcome> => {
    const after = (await putContacts(docSetId, userIds)).map(toAssignee)
    const added = after.filter(a => !current.some(c => c.id === a.id)).map(a => a.name)
    const removed = current.filter(c => !after.some(a => a.id === c.id)).map(c => c.name)
    return { added, removed, message: reassignMessage(added, removed) }
  }, { invalidates: ALL_ABSTRACTION })
}

/** Nudge the doc set's assignees about a task with an open question. */
export function useNudge() {
  return useApiMutation((taskId: string, docSetId: string): Promise<ActionOutcome> => postNudge(docSetId, taskId).then(() => ({ message: "Assignees nudged." })), { invalidates: ALL_ABSTRACTION })
}

/** Mock only (CAPABILITIES.taskApproval). Hide the buttons when it is false. */
export function useApproveTask() {
  return useApiMutation((taskId: string): Promise<ActionOutcome> => postApprove(taskId).then(() => ({ message: "Task approved and marked as completed." })), { invalidates: ALL_ABSTRACTION })
}
/** Mock only (CAPABILITIES.taskApproval). A reason is required. */
export function useDeclineTask() {
  return useApiMutation((taskId: string, reason: string): Promise<ActionOutcome> => postDecline(taskId, reason).then(() => ({ message: "Task sent back to the abstractor." })), { invalidates: ALL_ABSTRACTION })
}

/** `publicId` comes from the upload service and is required in live mode. */
export interface TaskUploadFile { filename: string; category: string; publicId?: string }
/** Attach 1 to 5 uploaded documents to a task. Moves it to "response to abstractor". */
export function useUploadTaskDocuments() {
  return useApiMutation(
    (taskId: string, files: TaskUploadFile[]): Promise<ActionOutcome> =>
      postTaskDocuments(taskId, files.map(f => ({ public_id: f.publicId ?? "", filename: f.filename, document_type: f.category }))).then(() => ({ message: taskUploadSuccessMessage(taskId) })),
    { invalidates: ALL_ABSTRACTION },
  )
}

/** Switches a queued export to email delivery. Pass the id from `{ kind: "queued" }`. */
export function useEmailExport() {
  return useApiMutation((exportId: string): Promise<ActionOutcome> => putExportDelivery(exportId).then(() => ({ message: "Export will be delivered to your email inbox." })))
}

export type { ExportOutcome }
function useExport(view: PageView) {
  // Pass a query for "Export current view" or null for "Export all data".
  return useApiMutation(async (query: AbstractionQuery | null): Promise<ExportOutcome> => postExport(view, query ? toWireParams(await scoped(query)) : null))
}
/** CSV of the Tasks table. Mock: `{ kind: "file" }` to download. Live: `{ kind: "queued" }`, the file arrives by email. */
export const useExportTasks = () => useExport("tasks")
/** CSV of the Doc sets table. Same result as useExportTasks. */
export const useExportDocSets = () => useExport("doc_sets")

