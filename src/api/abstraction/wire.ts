// Wire shapes for Abstraction, exactly as /__ROUTE__ returns them (snake_case, real id types).
// Source: the live API check.
// Anything marked "mock only" is an extension the real API does not send;
// the adapters treat it as optional.

/** Ids are strings for tasks and doc sets, numbers for tenants, properties and users. Adapters turn them into strings. */
export type WireId = string | number

export interface WireProperty { id: WireId; name: string; country: string | null } // country is a name on both lists
export interface WireContact { id: WireId; name: string; photo: string | null }

/** `{ [status]: count }`. Statuses the user cannot see are absent. Missing means 0. */
export type WireStatusCounts = Record<string, number>

export interface WireTask {
  task_id: string
  document_set_id: string
  abstract_id: string | null
  upload_source?: string | null
  status: string
  document_type: string
  property: WireProperty
  tenant_name: string | null
  /** Not on the live list. Present on the detail. */
  tenant_id?: number | null
  assignees: WireContact[]
  created_on: string | null
  updated_on: string | null
}
/** Tasks use `total`. */
export interface WireTasksResponse {
  data: { status_counts: WireStatusCounts }
  tasks: WireTask[]
  page: number // 1-based
  page_size: number
  total: number
  total_pages: number
}

export interface WireDocSet {
  document_set_id: string
  status: string | null
  tenant_id: number | null
  tenant_name: string | null
  property: WireProperty
  updated_on: string | null
  abstract_id: string | null
  upload_source?: string | null
  task_ids: string[]
  assignees: WireContact[]
  /** Mock only. The real API has no lease id on a doc set; View abstract uses `abstract_id`. */
  lease_id?: string | null
}
/** Doc sets use `total_count`. */
export interface WireDocSetsResponse {
  data: { status_counts: WireStatusCounts }
  document_sets: WireDocSet[]
  page: number // 1-based
  page_size: number
  total_count: number
  total_pages: number
}

export interface WireOpenQuestionsResponse { status_counts: Record<string, { tasks: number; document_sets: number }> }

export interface WireFiltersResponse {
  statuses: string[]
  countries: { id: number; name: string }[]
  tenants: { id: number; name: string }[]
  document_types: string[]
  properties: { id: WireId; name: string }[]
  upload_sources?: string[]
  abstraction_contacts?: { id: WireId; name: string }[]
}

export interface WireTaskFile { id: string /* public id */; filename: string; document_type: string; uploaded_at: string }
export interface WireComment {
  /** Mock only. The real API sends no comment id. */
  id?: string
  comment_type: "auto" | "manual"
  body: string
  user_type: "vts" | "ab"
  user: { id: WireId; first_name: string; last_name: string; photo: string | null } | null
  created_at: string
}
export interface WireActivityEntry {
  activity_type: string
  assignees: { id: WireId; name: string }[]
  actor: { id: WireId; name: string } | null
  created_at: string
  payload: { documents: { public_id: string; filename: string; document_type: string }[] } | null
}
export interface WireTaskDetail extends Omit<WireTask, "created_on" | "updated_on"> {
  tenant_id: number | null
  created_on: string | null
  updated_on: string | null
  last_nudged_at: string | null
  files: WireTaskFile[]
  comments: WireComment[]
  activity_entries: WireActivityEntry[]
  /** Mock only. */
  lease_id?: string | null
}

/** Query params for both lists. `page` is 1-based on the wire. */
export interface WireListParams {
  page: number
  page_size: number
  sort_by?: string
  order?: "asc" | "desc"
  keywords?: string
  include_invalid?: boolean
  property_ids?: string[]
  filters?: {
    start_date?: string
    end_date?: string
    statuses?: string[]
    document_types?: string[]
    document_set_ids?: string[]
    country_ids?: number[]
    tenant_ids?: number[]
    upload_sources?: string[]
    abstraction_contact_ids?: string[]
  }
  /** Mock only: scopes the in-memory store to these asset names, like the page does. Never sent to the real API: the hooks turn asset names into `property_ids` in live mode. */
  asset_names?: string[]
}

export interface WireAttachedFile { public_id: string; filename: string; document_type: string }
export interface WireExportResponse { id: number | string }
