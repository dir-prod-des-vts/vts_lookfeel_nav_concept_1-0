// Pure functions: wire -> UI models, UI input -> wire params. They run in both mock and live mode, so the mock
// cannot drift from the real contract. UI models are the ones in src/data/abstraction.ts.
import type { Page } from "../use-api"
import {
  COUNTRIES, STATUS_FILTER_OPTIONS, STATUS_LABEL, UNASSIGNED_CONTACT_ID, documentTypeLabel, normalizeKeywords, resolveDateRange,
  type ActivityEntry, type ActivityType, type Assignee, type DocSet, type FilterOptions, type PageFilters, type PropertyRef,
  type SortState, type StatusCounts, type TaskComment, type TaskDetail, type TaskFile, type TaskRow, type TaskStatus,
} from "@/data/abstraction"
import type {
  WireActivityEntry, WireComment, WireContact, WireDocSet, WireDocSetsResponse, WireFiltersResponse, WireListParams, WireProperty,
  WireStatusCounts, WireTask, WireTaskDetail, WireTaskFile, WireTasksResponse,
} from "./wire"

// ─── UI query ─────────────────────────────────────────────────────────────────

/** What pages hand to the list hooks. `page` is 0-based, like the page state. */
export interface AbstractionQuery {
  filters: PageFilters
  sort?: SortState
  page?: number
  pageSize?: number
  includeInvalid?: boolean
  /** Scope by asset name. Mock filters the store by name; live mode resolves the names to `property_ids` first (see scopeToProperties). */
  assetNames?: string[]
  /** Scope by property id. Live mode uses these directly (preferred: no name lookup request); mock mode ignores them and uses `assetNames`. */
  scopePropertyIds?: string[]
}

/** A page of rows plus the status counts the same response carries. */
export interface AbstractionList<T> extends Page<T> { statusCounts: StatusCounts }

// ─── Small helpers ────────────────────────────────────────────────────────────

const str = (v: string | number): string => String(v)

/** The real lists send the country name; the docs say abbreviation for tasks. Accept both, show the name. */
export function countryName(raw: string | null | undefined): string | null {
  if (!raw) return null
  return COUNTRIES.find(c => c.abbr === raw)?.name ?? raw
}

const KNOWN_STATUS = new Set<string>(Object.keys(STATUS_LABEL))
/** Unknown statuses from a newer backend are shown as submitted instead of breaking the badge. */
export const toStatus = (raw: string | null | undefined): TaskStatus => (raw && KNOWN_STATUS.has(raw) ? (raw as TaskStatus) : "submitted")

export const toAssignee = (c: WireContact): Assignee => ({ id: str(c.id), name: c.name, photo: c.photo ?? null })
const toProperty = (p: WireProperty): PropertyRef => ({ id: str(p.id), name: p.name, country: countryName(p.country) })

export function toStatusCounts(c: WireStatusCounts | undefined): StatusCounts {
  const out: StatusCounts = {}
  for (const [k, v] of Object.entries(c ?? {})) if (KNOWN_STATUS.has(k)) out[k as TaskStatus] = v
  return out
}

/** Wire pagination is 1-based; UI pages are 0-based. */
const uiPage = (p: number) => Math.max(0, p - 1)

// ─── Wire -> UI ───────────────────────────────────────────────────────────────

export function toTaskRow(t: WireTask): TaskRow {
  return {
    taskId: str(t.task_id), documentSetId: t.document_set_id, status: toStatus(t.status), documentType: t.document_type ?? "",
    abstractId: t.abstract_id ?? null, tenantName: t.tenant_name ?? null, tenantId: t.tenant_id ?? null, property: toProperty(t.property),
    assignees: (t.assignees ?? []).map(toAssignee), createdOn: t.created_on ?? null, updatedOn: t.updated_on ?? null,
  }
}

/** Tasks list: `total`. */
export function toTasksPage(r: WireTasksResponse): AbstractionList<TaskRow> {
  return { items: r.tasks.map(toTaskRow), page: uiPage(r.page), pageSize: r.page_size, total: r.total, totalPages: r.total_pages, statusCounts: toStatusCounts(r.data?.status_counts) }
}

export function toDocSet(d: WireDocSet): DocSet {
  return {
    documentSetId: d.document_set_id, status: d.status ? toStatus(d.status) : null, tenantId: d.tenant_id ?? null, tenantName: d.tenant_name ?? null,
    property: toProperty(d.property), updatedOn: d.updated_on ?? null, abstractId: d.abstract_id ?? null, taskIds: (d.task_ids ?? []).map(str),
    assignees: (d.assignees ?? []).map(toAssignee), leaseId: d.lease_id ?? null,
  }
}

/** Doc sets list: `total_count`. */
export function toDocSetsPage(r: WireDocSetsResponse): AbstractionList<DocSet> {
  return { items: r.document_sets.map(toDocSet), page: uiPage(r.page), pageSize: r.page_size, total: r.total_count, totalPages: r.total_pages, statusCounts: toStatusCounts(r.data?.status_counts) }
}

const toFile = (f: WireTaskFile): TaskFile => ({ id: f.id, docId: f.id, filename: f.filename, category: f.document_type, uploaded: f.uploaded_at })

export function toComment(c: WireComment, taskId: string, index: number): TaskComment {
  return {
    id: c.id ?? `c-${taskId}-${index}`, commentType: c.comment_type, userType: c.user_type, body: c.body, createdAt: c.created_at,
    user: c.user ? { id: str(c.user.id), firstName: c.user.first_name, lastName: c.user.last_name, photo: c.user.photo ?? null } : null,
  }
}

export function toActivity(a: WireActivityEntry, taskId: string, index: number): ActivityEntry {
  return {
    id: `a-${taskId}-${index}`, activityType: a.activity_type as ActivityType, assignees: (a.assignees ?? []).map(x => ({ id: str(x.id), name: x.name })),
    actor: a.actor?.name ?? null, createdAt: a.created_at,
    documents: a.payload ? a.payload.documents.map(d => ({ publicId: d.public_id, filename: d.filename, documentType: d.document_type })) : null,
  }
}

export function toTaskDetail(d: WireTaskDetail): TaskDetail {
  const id = str(d.task_id)
  return {
    ...toTaskRow(d),
    comments: (d.comments ?? []).map((c, i) => toComment(c, id, i)),
    files: (d.files ?? []).map(toFile),
    lastNudgedAt: d.last_nudged_at ?? null,
    activityEntries: (d.activity_entries ?? []).map((a, i) => toActivity(a, id, i)),
  }
}

/** The task detail plus the lease id, which exists only in the mock. */
export interface TaskDetailView extends TaskDetail { leaseId: string | null }
export const toTaskDetailView = (d: WireTaskDetail): TaskDetailView => ({ ...toTaskDetail(d), leaseId: d.lease_id ?? null })

/** What "View abstract" needs. Mock navigates by the prototype lease id, live by the abstract id. */
export interface AbstractTarget { abstractId: string | null; leaseId: string | null }

/** View abstract is enabled when the row has an abstract. The prototype also needs a lease to navigate to; the real app navigates by abstract id. */
export const canViewAbstract = (abstractId: string | null | undefined, leaseId: string | null | undefined, live: boolean) => Boolean(abstractId) && (live || Boolean(leaseId))

export function toFilterOptions(f: WireFiltersResponse): FilterOptions {
  const byLabel = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label)
  const known = new Set<string>(STATUS_FILTER_OPTIONS)
  const statuses = (f.statuses ?? []).filter(s => KNOWN_STATUS.has(s) && (known.has(s) || s === "approval_requested"))
  return {
    properties: (f.properties ?? []).map(p => ({ value: str(p.id), label: p.name })).sort(byLabel),
    tenant_name: (f.tenants ?? []).map(t => ({ value: t.id, label: t.name })).sort(byLabel),
    document_type: (f.document_types ?? []).map(value => ({ value, label: documentTypeLabel(value) })).sort(byLabel),
    country: (f.countries ?? []).map(c => ({ value: c.id, label: c.name })).sort(byLabel),
    status: statuses.map(value => ({ value, label: STATUS_LABEL[value as TaskStatus] })).sort(byLabel),
    abstraction_contact: [
      { value: UNASSIGNED_CONTACT_ID, label: "Unassigned" },
      ...(f.abstraction_contacts ?? []).map(u => ({ value: str(u.id), label: u.name })).sort(byLabel),
    ],
  }
}

// ─── Asset scope ──────────────────────────────────────────────────────────────

/** Sent as the only property id when a scoped page matches no property, so the server returns nothing instead of everything. */
export const NO_MATCH_PROPERTY_ID = "0"

/**
 * Live mode: the real API has no asset names, only `property_ids`. Turns the page's asset names into property ids using the
 * properties of the filters response, and narrows them by any property the user picked in the filter bar.
 */
export function scopeToProperties(q: AbstractionQuery, properties: { id: string | number; name: string }[]): AbstractionQuery {
  if (!q.assetNames && !q.scopePropertyIds) return q
  const inScope = q.scopePropertyIds ? q.scopePropertyIds.map(str) : properties.filter(p => q.assetNames!.includes(p.name)).map(p => str(p.id))
  const picked = q.filters.propertyIds
  const ids = picked.length ? picked.filter(id => inScope.includes(id)) : inScope
  return { ...q, assetNames: undefined, scopePropertyIds: undefined, filters: { ...q.filters, propertyIds: ids.length ? ids : [NO_MATCH_PROPERTY_ID] } }
}

// ─── UI -> wire ───────────────────────────────────────────────────────────────

/** Filters, sort and paging to wire params. Status is dropped for the status counts call (counts ignore it). */
export function toWireParams(q: AbstractionQuery, opts: { omitStatuses?: boolean; documentSetIds?: string[] } = {}): WireListParams {
  const f = q.filters
  const { start, end } = resolveDateRange(f.dateRange)
  const keywords = normalizeKeywords(f.keywords)
  const filters: NonNullable<WireListParams["filters"]> = {}
  if (start) filters.start_date = start
  if (end) filters.end_date = end
  if (f.statuses.length && !opts.omitStatuses) filters.statuses = f.statuses
  if (f.documentTypes.length) filters.document_types = f.documentTypes
  if (f.countryIds.length) filters.country_ids = f.countryIds
  if (f.tenantIds.length) filters.tenant_ids = f.tenantIds
  if (f.contactIds.length) filters.abstraction_contact_ids = f.contactIds
  if (opts.documentSetIds?.length) filters.document_set_ids = opts.documentSetIds
  return {
    page: (q.page ?? 0) + 1,
    page_size: q.pageSize ?? 25,
    ...(q.sort?.sortBy ? { sort_by: q.sort.sortBy, order: q.sort.order } : {}),
    ...(keywords ? { keywords } : {}),
    ...(q.includeInvalid ? { include_invalid: true } : {}),
    ...(f.propertyIds.length ? { property_ids: f.propertyIds } : {}),
    ...(Object.keys(filters).length ? { filters } : {}),
    ...(q.assetNames ? { asset_names: q.assetNames } : {}),
  }
}

/** The real API takes nested `filters[...]` keys. toQuery turns arrays into `key[]=`. Mock only fields are left out. */
export function toLiveQuery(p: WireListParams): Record<string, string | number | boolean | string[] | number[] | undefined> {
  const out: Record<string, string | number | boolean | string[] | number[] | undefined> = {
    page: p.page, page_size: p.page_size, sort_by: p.sort_by, order: p.order, keywords: p.keywords, include_invalid: p.include_invalid, property_ids: p.property_ids,
  }
  for (const [k, v] of Object.entries(p.filters ?? {})) out[`filters[${k}]`] = v as string | string[] | number[]
  return out
}

/** Mock side: the inverse of toWireParams, so the in-memory store can answer a wire request. */
export function fromWireParams(p: WireListParams) {
  const f = p.filters ?? {}
  const filters: PageFilters = {
    keywords: p.keywords ?? "",
    dateRange: f.start_date || f.end_date ? { preset: "custom", start: f.start_date, end: f.end_date } : { preset: "all_time" },
    propertyIds: p.property_ids ?? [], tenantIds: f.tenant_ids ?? [], documentTypes: f.document_types ?? [], countryIds: f.country_ids ?? [],
    statuses: (f.statuses ?? []) as TaskStatus[], contactIds: f.abstraction_contact_ids ?? [],
  }
  const sort: SortState | undefined = p.sort_by ? { sortBy: p.sort_by as SortState["sortBy"], order: p.order ?? "desc" } : undefined
  return { filters, sort, page: Math.max(0, p.page - 1), pageSize: p.page_size, includeInvalid: !!p.include_invalid, documentSetIds: f.document_set_ids ?? [] }
}

