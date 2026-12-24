// One function per real route. Mock mode answers from the in-memory store with WIRE shaped data; live mode calls
// /__ROUTE__. Pages never import this file: they use hooks.ts.
import { ApiError, endpoint, http, isLive } from "../client"
import {
  EMPTY_FILTERS, FLAGS_ALL_ON, MAX_PAGE_SIZE, STATUS_FILTER_OPTIONS, buildFilterOptions, docSetsCsv, exportFileName, getSnapshot, nudgeAssignees, openQuestionsCount,
  queryDocSets, querySubtable, queryTasks, reassignDocSet, selectCurrentUser, selectDocSets, selectTaskDetail, statusCounts, tasksCsv, uploadTaskDocuments, addComment, approveTask, declineTask,
  type AbstractionState, type Assignee, type DocSet, type FeatureFlags, type MutationResult, type PageFilters, type PageView, type TaskRow, type User,
} from "@/data/abstraction"
import { fromWireParams, toLiveQuery } from "./adapters"
import type {
  WireActivityEntry, WireAttachedFile, WireComment, WireContact, WireDocSet, WireDocSetsResponse, WireExportResponse, WireFiltersResponse, WireListParams,
  WireOpenQuestionsResponse, WireStatusCounts, WireTask, WireTaskDetail, WireTasksResponse,
} from "./wire"

const BASE = "/__ROUTE__"
const LA = `${BASE}/__ROUTE__`

// ─── Mock helpers ─────────────────────────────────────────────────────────────

/** A store mutator result becomes a value or a thrown ApiError, like a failed request. */
function unwrap<T>(r: MutationResult<T>): T {
  if (!r.ok) throw new ApiError(r.error, 422)
  return r.value
}
const notFound = (what: string) => new ApiError(`${what} not found.`, 404)

/** The page only shows the assets it is scoped to. */
function scoped(s: AbstractionState, assetNames?: string[]): AbstractionState {
  if (!assetNames) return s
  const docSets = s.docSets.filter(d => assetNames.includes(d.property.name))
  const ids = new Set(docSets.map(d => d.id))
  return { ...s, docSets, tasks: s.tasks.filter(t => ids.has(t.docSetId)) }
}

function collectAll<T>(query: (page: number) => { rows: T[]; totalPages: number }): T[] {
  const out: T[] = []
  for (let p = 0, total = 1; p < total; p++) { const r = query(p); total = r.totalPages; out.push(...r.rows) }
  return out
}
const ALL = MAX_PAGE_SIZE

const wireContact = (a: Assignee): WireContact => ({ id: a.id, name: a.name, photo: a.photo })
const wireProperty = (p: TaskRow["property"]) => ({ id: p.id, name: p.name, country: p.country })
const wireCounts = (c: Partial<Record<string, number>>): WireStatusCounts => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v ?? 0]))

function wireTask(r: TaskRow): WireTask {
  return {
    task_id: r.taskId, document_set_id: r.documentSetId, abstract_id: r.abstractId, upload_source: "manual", status: r.status, document_type: r.documentType,
    property: wireProperty(r.property), tenant_name: r.tenantName, tenant_id: r.tenantId, assignees: r.assignees.map(wireContact), created_on: r.createdOn, updated_on: r.updatedOn,
  }
}
function wireDocSet(d: DocSet): WireDocSet {
  return {
    document_set_id: d.documentSetId, status: d.status, tenant_id: d.tenantId, tenant_name: d.tenantName, property: wireProperty(d.property), updated_on: d.updatedOn,
    abstract_id: d.abstractId, upload_source: "manual", task_ids: d.taskIds, assignees: d.assignees.map(wireContact), lease_id: d.leaseId,
  }
}

// ─── Lists ────────────────────────────────────────────────────────────────────

export const listTasks = endpoint<[WireListParams], WireTasksResponse>({
  mock: params => {
    const q = fromWireParams(params)
    const s = scoped(getSnapshot(), params.asset_names)
    const counts = wireCounts(statusCounts(s, "tasks", q.filters))
    // The subtable is this same endpoint with filters.document_set_ids, created_on asc, no other filters.
    if (q.documentSetIds.length) {
      const rows = q.documentSetIds.flatMap(id => querySubtable(s, id, q.filters.propertyIds))
      return { data: { status_counts: counts }, tasks: rows.map(wireTask), page: 1, page_size: params.page_size, total: rows.length, total_pages: rows.length ? 1 : 0 }
    }
    const r = queryTasks(s, { filters: q.filters, sort: q.sort, page: q.page, pageSize: q.pageSize, includeInvalid: q.includeInvalid })
    return { data: { status_counts: counts }, tasks: r.rows.map(wireTask), page: r.page + 1, page_size: r.pageSize, total: r.totalCount, total_pages: r.totalPages }
  },
  live: params => http<WireTasksResponse>("GET", `${LA}/tasks`, { query: toLiveQuery(params) }),
})

export const listDocSets = endpoint<[WireListParams], WireDocSetsResponse>({
  mock: params => {
    const q = fromWireParams(params)
    const s = scoped(getSnapshot(), params.asset_names)
    const r = queryDocSets(s, { filters: q.filters, sort: q.sort, page: q.page, pageSize: q.pageSize, includeInvalid: q.includeInvalid })
    // Like the server: task ids, updated on and abstract id come from the tasks that survive the filters.
    const visible = new Map<string, TaskRow[]>()
    for (const t of collectAll(page => queryTasks(s, { filters: q.filters, page, pageSize: ALL, includeInvalid: q.includeInvalid }))) visible.set(t.documentSetId, [...(visible.get(t.documentSetId) ?? []), t])
    const rows = r.rows.map<DocSet>(d => {
      const tasks = visible.get(d.documentSetId) ?? []
      return {
        ...d, taskIds: tasks.map(t => t.taskId), abstractId: tasks.find(t => t.abstractId)?.abstractId ?? null,
        updatedOn: tasks.map(t => t.updatedOn).filter((x): x is string => !!x).sort().at(-1) ?? null,
      }
    })
    return { data: { status_counts: wireCounts(statusCounts(s, "doc_sets", q.filters)) }, document_sets: rows.map(wireDocSet), page: r.page + 1, page_size: r.pageSize, total_count: r.totalCount, total_pages: r.totalPages }
  },
  live: params => http<WireDocSetsResponse>("GET", `${LA}/document_sets`, { query: toLiveQuery(params) }),
})

/** Status counts alone. The real API returns them inside the list responses, so live asks for one row. */
export const getStatusCounts = endpoint<[PageView, WireListParams], WireStatusCounts>({
  mock: (view, params) => {
    const q = fromWireParams(params)
    return wireCounts(statusCounts(scoped(getSnapshot(), params.asset_names), view, q.filters))
  },
  live: async (view, params) => {
    const small = { ...params, page: 1, page_size: 1 }
    if (view === "tasks") return (await http<WireTasksResponse>("GET", `${LA}/tasks`, { query: toLiveQuery(small) })).data?.status_counts ?? {}
    return (await http<WireDocSetsResponse>("GET", `${LA}/document_sets`, { query: toLiveQuery(small) })).data?.status_counts ?? {}
  },
})

/** All time open questions, ignoring filters. */
export const getOpenQuestions = endpoint<[string[] | undefined], WireOpenQuestionsResponse>({
  mock: assetNames => {
    const s = scoped(getSnapshot(), assetNames)
    return { status_counts: { question_to_client: { tasks: openQuestionsCount(s, "tasks"), document_sets: openQuestionsCount(s, "doc_sets") } } }
  },
  live: () => http<WireOpenQuestionsResponse>("GET", `${LA}/status_counts`),
})

export const getFilters = endpoint<[string[] | undefined], WireFiltersResponse>({
  mock: assetNames => {
    const s = scoped(getSnapshot(), assetNames)
    const o = buildFilterOptions(s)
    return {
      statuses: [...STATUS_FILTER_OPTIONS, "approval_requested"],
      countries: o.country.map(c => ({ id: Number(c.value), name: c.label })),
      tenants: o.tenant_name.map(t => ({ id: Number(t.value), name: t.label })),
      document_types: o.document_type.map(d => String(d.value)),
      properties: o.properties.map(p => ({ id: p.value, name: p.label })),
      upload_sources: ["manual"],
      abstraction_contacts: o.abstraction_contact.filter(c => c.value !== "0").map(c => ({ id: c.value, name: c.label })),
    }
  },
  live: () => http<WireFiltersResponse>("GET", `${BASE}/__ROUTE__`),
})

// ─── Task detail and thread ───────────────────────────────────────────────────

function wireDetail(taskId: string): WireTaskDetail {
  const d = selectTaskDetail(getSnapshot(), taskId)
  if (!d) throw notFound("Task")
  const lease = selectDocSets(getSnapshot()).find(x => x.documentSetId === d.documentSetId)?.leaseId ?? null
  const comments: WireComment[] = d.comments.map(c => ({
    id: c.id, comment_type: c.commentType, body: c.body, user_type: c.userType, created_at: c.createdAt,
    user: c.user ? { id: c.user.id, first_name: c.user.firstName, last_name: c.user.lastName, photo: c.user.photo } : null,
  }))
  const activity: WireActivityEntry[] = d.activityEntries.map(a => ({
    activity_type: a.activityType, assignees: a.assignees, actor: a.actor ? { id: a.actor, name: a.actor } : null, created_at: a.createdAt,
    payload: a.documents ? { documents: a.documents.map(x => ({ public_id: x.publicId, filename: x.filename, document_type: x.documentType })) } : null,
  }))
  return {
    ...wireTask(d), tenant_id: d.tenantId, last_nudged_at: d.lastNudgedAt, lease_id: lease,
    files: d.files.map(f => ({ id: f.docId, filename: f.filename, document_type: f.category, uploaded_at: f.uploaded })),
    comments, activity_entries: activity,
  }
}

export const getTaskDetail = endpoint<[string], WireTaskDetail>({
  mock: id => wireDetail(id),
  live: id => http<WireTaskDetail>("GET", `${LA}/tasks/${encodeURIComponent(id)}`),
})

/** Comment posting. The real API answers 201 with the full task detail. */
export const postComment = endpoint<[string, string], WireTaskDetail>({
  mock: (id, body) => { unwrap(addComment(id, body)); return wireDetail(id) },
  live: (id, body) => http<WireTaskDetail>("POST", `${LA}/tasks/${encodeURIComponent(id)}/comments`, { body: { body } }),
})

export const getAssignableContacts = endpoint<[string], WireContact[]>({
  mock: () => getSnapshot().users.map(u => ({ id: u.id, name: u.name, photo: u.photo })),
  live: docSetId => http<WireContact[]>("GET", `${LA}/document_sets/${encodeURIComponent(docSetId)}/assignable_contacts`),
})

/** Answers with the doc set's contacts after the change. */
export const putContacts = endpoint<[string, string[]], WireContact[]>({
  mock: (docSetId, userIds) => {
    unwrap(reassignDocSet(docSetId, userIds))
    const d = selectDocSets(getSnapshot()).find(x => x.documentSetId === docSetId)
    if (!d) throw notFound("Doc set")
    return d.assignees.map(wireContact)
  },
  live: (docSetId, userIds) => http<WireContact[]>("PUT", `${LA}/document_sets/${encodeURIComponent(docSetId)}/contacts`, { body: { user_ids: userIds } }),
})

/** 200 with an empty body. 422 when no task in the set has an open question. */
export const postNudge = endpoint<[string, string], void>({
  mock: (_docSetId, taskId) => { unwrap(nudgeAssignees(taskId)) },
  live: async (docSetId, taskId) => { await http<void>("POST", `${LA}/document_sets/${encodeURIComponent(docSetId)}/nudge`, { body: { task_id: taskId } }) },
})

// MOCKED: approve and decline are backend stubs (204, no effect) and `approval_requested` does not exist there.
// Live mode keeps the mock behavior. The UI hides both behind CAPABILITIES.taskApproval.
export const postApprove = endpoint<[string], void>({
  mock: id => { unwrap(approveTask(id)) },
  live: async id => { unwrap(approveTask(id)) },
})
export const postDecline = endpoint<[string, string], void>({
  mock: (id, reason) => { unwrap(declineTask(id, reason)) },
  live: async (id, reason) => { unwrap(declineTask(id, reason)) },
})

/** Attach already uploaded documents to a task. 1 to 5 files. The real call answers 201 `{ task_id }`. */
export const postTaskDocuments = endpoint<[string, WireAttachedFile[]], { task_id: string }>({
  mock: (id, files) => { unwrap(uploadTaskDocuments(id, files.map(f => ({ filename: f.filename, category: f.document_type })))); return { task_id: id } },
  live: (id, files) => {
    // MOCKED upload: the dialog simulates the file transfer, so it has no public_id yet. Wire the real presigned
    // upload (see the doc vault uploader) and pass each file's public_id; until then live mode refuses the call.
    if (files.some(f => !f.public_id)) return Promise.reject(new ApiError("These files must finish uploading before they can be attached.", 422))
    return http<{ task_id: string }>("POST", `${LA}/tasks/${encodeURIComponent(id)}/documents`, { body: { files } })
  },
})

// ─── Session ──────────────────────────────────────────────────────────────────

/** Current user and feature flags. MOCKED in live mode: there is no endpoint yet, so the live session is a stub editor with every flag on. */
export const getSession = (): { user: User; flags: FeatureFlags } => {
  if (!isLive) { const s = getSnapshot(); return { user: selectCurrentUser(s), flags: s.flags } }
  return { user: { id: "me", firstName: "You", lastName: "", name: "You", photo: null, role: "editor" }, flags: FLAGS_ALL_ON }
}

/**
 * "Email report when it's ready": PUT /__ROUTE__ with { export_download: { deliver_in_email: true } }
 * (legacy the export controller, not under /__ROUTE__). Mock: succeeds and sends nothing.
 */
export const putExportDelivery = endpoint<[string], void>({
  mock: () => undefined,
  live: async id => { await http<void>("PUT", `/__ROUTE__${encodeURIComponent(id)}`, { body: { export_download: { deliver_in_email: true } } }) },
})

// ─── CSV export ───────────────────────────────────────────────────────────────

/** Mock: the file content, ready to download. Live: the report is built by a worker and delivered by email or push, so only an id comes back. */
export type ExportOutcome = { kind: "file"; fileName: string; content: string; rowCount: number } | { kind: "queued"; id: string }

export const postExport = endpoint<[PageView, WireListParams | null], ExportOutcome>({
  mock: (view, params) => {
    // `null` params is "Export all data": no filters, tasks unsorted, doc sets by updated_on desc.
    const all = params === null
    const q = params ? fromWireParams(params) : null
    const s = scoped(getSnapshot(), params?.asset_names)
    const filters: PageFilters = q?.filters ?? EMPTY_FILTERS
    const include = !all && !!q?.includeInvalid
    if (view === "tasks") {
      const rows = collectAll(page => queryTasks(s, { filters, sort: all ? { sortBy: null, order: "asc" } : q?.sort, page, pageSize: ALL, includeInvalid: include }))
      return { kind: "file", fileName: exportFileName("tasks"), content: tasksCsv(rows, s.flags), rowCount: rows.length }
    }
    const sets = collectAll(page => queryDocSets(s, { filters, sort: all ? undefined : q?.sort, page, pageSize: ALL, includeInvalid: include }))
    const visible = new Map<string, TaskRow[]>()
    for (const t of collectAll(page => queryTasks(s, { filters, page, pageSize: ALL, includeInvalid: include }))) visible.set(t.documentSetId, [...(visible.get(t.documentSetId) ?? []), t])
    const shaped = sets.map<DocSet>(d => {
      const tasks = visible.get(d.documentSetId) ?? []
      return { ...d, taskIds: tasks.map(t => t.taskId), abstractId: tasks.find(t => t.abstractId)?.abstractId ?? null, updatedOn: tasks.map(t => t.updatedOn).filter((x): x is string => !!x).sort().at(-1) ?? null }
    })
    return { kind: "file", fileName: exportFileName("doc_sets"), content: docSetsCsv(shaped, s.flags), rowCount: shaped.length }
  },
  live: async (view, params) => {
    const path = view === "tasks" ? "tasks_reports" : "doc_sets_reports"
    const body: Record<string, unknown> = { original_request_id: crypto.randomUUID() }
    if (params) {
      // The reports endpoint takes the filters and sort only: no paging, no include_invalid, no document_set_ids.
      const { document_set_ids: _ids, ...filters } = params.filters ?? {}
      void _ids
      Object.assign(body, {
        keywords: params.keywords, sort_by: params.sort_by, order: params.order, property_ids: params.property_ids,
        ...(Object.keys(filters).length ? { filters } : {}),
      })
    }
    const res = await http<WireExportResponse>("POST", `${LA}/csv/${path}`, { body })
    return { kind: "queued", id: String(res.id) }
  },
})
