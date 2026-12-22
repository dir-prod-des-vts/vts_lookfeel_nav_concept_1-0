import {
  DEFAULT_SORT, EMPTY_FILTERS, TASK_STATUSES, dateRangeFromParams, dateRangeToParams,
  type PageFilters, type PageView, type SortState, type TaskStatus,
} from "@/data/abstraction"

// The page keeps its state in the hash query (`#/abstraction/<asset>?status=...`) with replaceState, so the
// router never sees a change. Other params, such as `nav`, are left alone. Nothing is stored in web storage:
// state that must survive in-app navigation lives in a module variable instead.

const FILTER_PARAMS = ["properties", "tenant_name", "document_type", "country", "status", "abstraction_contact"] as const
const OWN_PARAMS = ["taskId", "date_range", "date_start", "date_end", ...FILTER_PARAMS]

export interface PageState {
  view: PageView
  chartVisible: boolean
  filters: PageFilters
  sorts: Record<PageView, SortState>
  taskId: string | null
}

export const DEFAULT_PAGE_STATE: PageState = {
  view: "doc_sets",
  chartVisible: true,
  filters: EMPTY_FILTERS,
  sorts: { doc_sets: DEFAULT_SORT, tasks: DEFAULT_SORT },
  taskId: null,
}

// Survives unmounting when the user moves to another page and back.
let remembered: PageState | null = null
export const rememberPageState = (s: PageState) => { remembered = s }

function splitHash() {
  const hash = window.location.hash
  const i = hash.indexOf("?")
  return { path: i < 0 ? hash : hash.slice(0, i), query: new URLSearchParams(i < 0 ? "" : hash.slice(i + 1)) }
}

const nums = (xs: string[]) => xs.map(Number).filter(n => Number.isFinite(n))

/** URL values win over the remembered state, which wins over the defaults. */
export function readPageState(): PageState {
  const base = remembered ?? DEFAULT_PAGE_STATE
  const { query } = splitHash()
  const has = OWN_PARAMS.some(k => query.has(k))
  const taskId = query.get("taskId")
  if (!has) return { ...base, taskId: taskId ?? base.taskId }
  const all = (k: string) => query.getAll(k)
  const statuses = all("status").filter((s): s is TaskStatus => (TASK_STATUSES as string[]).includes(s))
  const range = dateRangeFromParams({ date_range: query.get("date_range") ?? undefined, date_start: query.get("date_start") ?? undefined, date_end: query.get("date_end") ?? undefined })
  return {
    ...base,
    taskId,
    filters: {
      ...base.filters,
      dateRange: query.has("date_range") ? range : base.filters.dateRange,
      propertyIds: all("properties"),
      tenantIds: nums(all("tenant_name")),
      documentTypes: all("document_type"),
      countryIds: nums(all("country")),
      statuses,
      contactIds: all("abstraction_contact"),
    },
  }
}

/** Writes this page's params with replaceState. Defaults are left out of the URL. */
export function writePageState(s: Pick<PageState, "taskId" | "filters">) {
  const { path, query } = splitHash()
  for (const k of OWN_PARAMS) query.delete(k)
  const f = s.filters
  for (const [k, v] of Object.entries(dateRangeToParams(f.dateRange))) query.set(k, v)
  const lists: Record<(typeof FILTER_PARAMS)[number], (string | number)[]> = {
    properties: f.propertyIds, tenant_name: f.tenantIds, document_type: f.documentTypes, country: f.countryIds, status: f.statuses, abstraction_contact: f.contactIds,
  }
  for (const k of FILTER_PARAMS) for (const v of lists[k]) query.append(k, String(v))
  if (s.taskId) query.set("taskId", s.taskId)
  const qs = query.toString()
  const next = `${path}${qs ? `?${qs}` : ""}`
  if (next !== window.location.hash) window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}${next || "#"}`)
}

