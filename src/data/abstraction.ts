// Typed mock data layer for the Abstraction page (legacy parity model).
//
// MOCK DATA. Every tenant, building, person, id, date and amount below is invented for the prototype and does
// not claim to be real market data. Existing prototype records (doc sets DS-2040.., tasks 31..) are kept as is
// and extended; new records start at DS-2065 and task 100.
//
// Layout: enums and label maps, entity types, pure helpers (derivations, formatting, filter/sort/search,
// exports, validation), seed, then the in-memory store with subscribe/getSnapshot for useSyncExternalStore.
// Wire dates are ISO strings: "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm". They are parsed by slicing, never by the
// local time zone, so output is the same everywhere.

import { buildAbstractionData, PEOPLE, type AbstractionTask, type DocSetMeta } from "@/lib/abstraction-tasks-data"
import { docsForLease, type ViewerDoc } from "@/lib/abstract-data"
import { LEASES, type Lease } from "@/components/leases-page"

// ─── Enums and label maps ─────────────────────────────────────────────────────

/** Frontend task status (8). approval_requested is frontend only in legacy (approve and decline are stubs). */
export type TaskStatus =
  | "submitted"
  | "work_in_progress"
  | "question_to_client"
  | "response_to_abg"
  | "approval_requested"
  | "abstract_completed"
  | "do_not_process"
  | "invalid_documents"

/** Backend aliases that the wire collapses to "submitted". Labels exist for both in the locale. */
export type LegacyAddedStatus = "document_added_api" | "document_added_lms"
export type LabeledStatus = TaskStatus | LegacyAddedStatus

export const TASK_STATUSES: TaskStatus[] = [
  "submitted", "work_in_progress", "question_to_client", "response_to_abg",
  "approval_requested", "abstract_completed", "do_not_process", "invalid_documents",
]

/** Bars in the status chart, in order. approval_requested and invalid_documents are not charted. */
export const PIPELINE_CHART_STATUSES: TaskStatus[] = ["submitted", "work_in_progress", "question_to_client", "response_to_abg", "abstract_completed", "do_not_process"]

/** Options offered by the Status filter. approval_requested is not offered. */
export const STATUS_FILTER_OPTIONS: TaskStatus[] = ["submitted", "work_in_progress", "question_to_client", "response_to_abg", "abstract_completed", "do_not_process", "invalid_documents"]

export const STATUS_LABEL: Record<LabeledStatus, string> = {
  submitted: "Submitted",
  document_added_lms: "Submitted",
  document_added_api: "Submitted",
  work_in_progress: "Work in progress",
  question_to_client: "Open questions",
  response_to_abg: "Responded",
  approval_requested: "Approval requested",
  abstract_completed: "Completed",
  do_not_process: "Do not process",
  invalid_documents: "Invalid document",
}

export type StatusTone = "informational" | "attention" | "success" | "neutral"
/** document_added_* have no color mapping in legacy. */
export const STATUS_TONE: Record<TaskStatus, StatusTone> = {
  submitted: "informational",
  work_in_progress: "informational",
  response_to_abg: "informational",
  approval_requested: "informational",
  question_to_client: "attention",
  abstract_completed: "success",
  do_not_process: "neutral",
  invalid_documents: "neutral",
}

export const TASK_STATUS_TOOLTIP: Record<TaskStatus, string> = {
  submitted: "Task created but expert abstractor has not started abstraction yet",
  work_in_progress: "Expert abstractor is abstracting this document",
  question_to_client: "Document abstraction is blocked until a response to the expert abstractor question is provided",
  response_to_abg: "Expert abstractor is reviewing the response to the open question",
  approval_requested: "The abstract is ready for your review. Approve it to mark the task as completed, or decline with a comment to send it back.",
  abstract_completed: "Expert-verified document abstraction completed",
  do_not_process: "This document was flagged as out of scope and will not be abstracted.",
  invalid_documents: "This document was flagged as invalid and cannot be abstracted.",
}

/** No doc set tooltip for approval_requested, do_not_process, invalid_documents: fall back to the task text. */
export const DOC_SET_STATUS_TOOLTIP: Partial<Record<TaskStatus, string>> = {
  submitted: "Document received and queued for abstraction. No action needed.",
  work_in_progress: "There are ongoing abstraction tasks for this document set",
  question_to_client: "Document set abstraction is blocked by a question from expert abstractor",
  response_to_abg: "Expert abstractor is reviewing the response to the open questions",
  abstract_completed: "Expert-verified abstraction completed for the document set",
}
export const docSetStatusTooltip = (s: TaskStatus) => DOC_SET_STATUS_TOOLTIP[s] ?? TASK_STATUS_TOOLTIP[s]

export type PageView = "doc_sets" | "tasks"
export const DOC_SETS_TOOLTIP = "A Doc set refers to the set of documents pertaining to a single tenant lease"

export type DocumentType =
  | "original_lease" | "amendment" | "commencement_letter" | "construction_work_agreement" | "exhibit"
  | "security_deposit" | "sublease" | "commission_agreement" | "retail_sales" | "estoppel" | "snda"
  | "encumbrance_notice" | "license_agreement" | "telecom_antenna" | "loan_document" | "maintenance_agreement"
  | "service_agreement" | "marketing_document" | "building_specs" | "brokerage_agreement" | "floor_plan"
  | "insurance" | "financial_model" | "rent_roll" | "other"

export const DOCUMENT_TYPE_LABEL: Record<DocumentType, string> = {
  original_lease: "Master lease", amendment: "Amendment", commencement_letter: "Commencement letter",
  construction_work_agreement: "Construction work agreement", exhibit: "Exhibit", security_deposit: "Security deposit / LOC",
  sublease: "Sublease", commission_agreement: "Commission agreement", retail_sales: "Retail sales", estoppel: "Estoppel",
  snda: "SNDA", encumbrance_notice: "Encumbrance notice", license_agreement: "License agreement", telecom_antenna: "Telecom antenna",
  loan_document: "Loan document", maintenance_agreement: "Maintenance agreement", service_agreement: "Service agreement",
  marketing_document: "Marketing document", building_specs: "Building specs", brokerage_agreement: "Brokerage agreement",
  floor_plan: "Floor plan", insurance: "Insurance", financial_model: "Financial model", rent_roll: "Rent roll", other: "Other",
}
export const DOCUMENT_TYPES = Object.keys(DOCUMENT_TYPE_LABEL) as DocumentType[]

/** The 15 types offered by the upload modal prompt. */
export const UPLOAD_DOCUMENT_TYPES: DocumentType[] = [
  "original_lease", "construction_work_agreement", "security_deposit", "amendment", "exhibit", "retail_sales",
  "commencement_letter", "sublease", "encumbrance_notice", "commission_agreement", "snda", "other", "estoppel",
  "telecom_antenna", "license_agreement",
]

/** Display via the label map with the raw slug as fallback. Empty renders "". */
export function documentTypeLabel(slug: string | null | undefined): string {
  if (!slug) return ""
  return (DOCUMENT_TYPE_LABEL as Record<string, string>)[slug] ?? slug
}

// The prototype seed stores the translated category ("Master lease") as documentType. Map it back to the slug.
const SLUG_BY_LABEL = new Map<string, DocumentType>(DOCUMENT_TYPES.map(t => [DOCUMENT_TYPE_LABEL[t], t]))
export const documentTypeSlug = (labelOrSlug: string): string => SLUG_BY_LABEL.get(labelOrSlug) ?? labelOrSlug

export type CommentType = "auto" | "manual"
export type CommentUserType = "vts" | "ab"
export type ActivityType = "contact_assignment" | "contact_assigned" | "contact_unassigned" | "nudge" | "document_attached"

/** Vault document status (document-level, not task-level). */
export type VaultDocStatus = "processing" | "expert_verified" | "do_not_process" | "invalid"
export const VAULT_DOC_STATUS_LABEL: Record<VaultDocStatus, string> = {
  processing: "Processing", expert_verified: "Expert verified", do_not_process: "Out of scope", invalid: "Invalid",
}
export const VAULT_DOC_STATUS_TOOLTIP: Record<VaultDocStatus, string> = {
  processing: "The abstraction of this document is currently being processed.",
  expert_verified: "The abstraction of this document has been verified by an expert.",
  do_not_process: "This document type isn\u2019t currently supported for abstraction",
  invalid: "This document could not be processed for abstraction.",
}
export const VAULT_OUT_OF_SCOPE_TOOLTIP = "This document type is non-abstractable and has not been sent for review."
export const VAULT_DOC_SET_STATUS_TOOLTIP = {
  processing: "There are documents related to this tenancy with abstraction in progress. If any documents have been abstracted, you can see the current state of this lease abstract.",
  expert_verified: "All documents related to this tenancy are abstracted and verified.",
}
/** Categories that legacy treats as non-abstractable when the out-of-scope flag is on. */
export const NON_ABSTRACTABLE_CATEGORIES: string[] = ["sublease", "commission_agreement", "other"]

export type AbstractTab = "summary" | "documents" | "timeline" | "critical_dates"
export const ABSTRACT_TABS: { key: AbstractTab; label: string }[] = [
  { key: "summary", label: "Abstract" }, { key: "documents", label: "Documents" },
  { key: "timeline", label: "Timeline" }, { key: "critical_dates", label: "Critical dates" },
]
export const parseAbstractTab = (raw: string | null | undefined): AbstractTab =>
  ABSTRACT_TABS.some(t => t.key === raw) ? (raw as AbstractTab) : "summary"

export type DateRangePreset = "all_time" | "today" | "yesterday" | "last_7_days" | "last_30_days" | "last_3_months" | "last_12_months" | "custom"
export const DATE_RANGE_OPTIONS: { value: DateRangePreset; label: string }[] = [
  { value: "all_time", label: "All time" }, { value: "today", label: "Today" }, { value: "yesterday", label: "Yesterday" },
  { value: "last_7_days", label: "Last 7 days" }, { value: "last_30_days", label: "Last 30 days" },
  { value: "last_3_months", label: "Last 3 months" }, { value: "last_12_months", label: "Last 12 months" },
  { value: "custom", label: "Custom range" },
]

export type SortField = "status" | "asset" | "tenant_name" | "document_type" | "document_set_id" | "task_id" | "country" | "created_on" | "updated_on"
export type SortOrder = "asc" | "desc"
export interface SortState { sortBy: SortField | null; order: SortOrder }
export const SORTABLE_COLUMNS: Record<PageView, SortField[]> = {
  doc_sets: ["status", "tenant_name", "asset", "country", "updated_on"],
  tasks: ["status", "asset", "tenant_name", "document_type", "task_id", "country", "updated_on", "created_on"],
}
export const DEFAULT_SORT: SortState = { sortBy: "updated_on", order: "desc" }

export const PAGE_SIZES = [10, 25, 100] as const
export const DEFAULT_PAGE_SIZE = 25
export const MAX_PAGE_SIZE = 200

export interface Country { id: number; name: string; abbr: string }
export const COUNTRIES: Country[] = [
  { id: 1, name: "United States", abbr: "US" },
  { id: 2, name: "Canada", abbr: "CA" },
  { id: 3, name: "United Kingdom", abbr: "GB" },
]
const countryByName = (name: string | null) => COUNTRIES.find(c => c.name === name)

export const UNASSIGNED_CONTACT_ID = "0"

/** Empty-state and in-flight copy that the checklist verifies. */
export const EMPTY_FILTERED = "No tasks match these filters. Try widening the date range or clearing the search."
export const EMPTY_NONE = "No abstraction tasks yet. Tasks will show up here once documents are submitted for abstraction."

// ─── Entities ─────────────────────────────────────────────────────────────────

export type UserRole = "editor" | "viewer"
export interface User { id: string; firstName: string; lastName: string; name: string; photo: string | null; role: UserRole }
export interface Assignee { id: string; name: string; photo: string | null }
export interface PropertyRef { id: string; name: string; country: string | null }

export interface TaskFile { id: string; docId: string; filename: string; category: string; uploaded: string }
export interface TaskComment {
  id: string
  commentType: CommentType
  userType: CommentUserType
  user: { id: string; firstName: string; lastName: string; photo: string | null } | null // null for the abstractor
  body: string
  createdAt: string
}
export interface ActivityEntry {
  id: string
  activityType: ActivityType
  assignees: { id: string; name: string }[]
  actor: string | null // null renders as "System"
  createdAt: string
  documents: { publicId: string; filename: string; documentType: string }[] | null
}

/** Stored task. updatedOn may be null (missing date). */
export interface Task {
  id: string // numeric string, "31"; shown as TSK-0031
  docSetId: string
  status: TaskStatus
  documentType: string // category slug, may be ""
  abstractId: string | null
  createdOn: string | null
  updatedOn: string | null
  files: TaskFile[]
  comments: TaskComment[]
  activity: ActivityEntry[]
  lastNudgedAt: string | null
}

/** Stored doc set. Status, task ids, updatedOn and abstractId are derived (see selectDocSets). */
export interface DocSetRecord {
  id: string
  leaseId: string | null
  tenantId: number | null
  tenantName: string | null
  property: PropertyRef
  assigneeIds: string[]
  createdOn: string
}

export interface DocSet {
  documentSetId: string
  status: TaskStatus | null // null when the set has no tasks
  tenantId: number | null
  tenantName: string | null
  property: PropertyRef
  updatedOn: string | null
  abstractId: string | null
  taskIds: string[] // by created_at asc
  assignees: Assignee[]
  leaseId: string | null
}

/** A task joined with its doc set, the shape the Tasks table and drawer read. */
export interface TaskRow {
  taskId: string
  documentSetId: string
  status: TaskStatus
  documentType: string
  abstractId: string | null
  tenantName: string | null
  tenantId: number | null
  property: PropertyRef
  assignees: Assignee[]
  createdOn: string | null
  updatedOn: string | null
}
export interface TaskDetail extends TaskRow {
  comments: TaskComment[]
  files: TaskFile[]
  lastNudgedAt: string | null
  activityEntries: ActivityEntry[]
}

export interface ProfileDocument {
  id: string
  filename: string
  category: string // slug
  status: VaultDocStatus | null
  publicId: string | null // rows without it get no action menu
  leaseDocumentDate: string | null // ISO or legacy "M/D/YYYY"; may be unparseable
  uploadedAt: string
}
export interface AbstractProfile {
  abstractId: string
  version: 1 | 2
  tenant: { id: number | null; name: string; logoUrl: string | null }
  property: { id: string; name: string }
  modifiedAt: string
  documents: ProfileDocument[]
  canUpload: boolean // asset doc_vault_can_upload
  totalRentableArea: { value: string | null; silent: boolean } | null
  criticalDates: CriticalDateRow[]
}
export interface CriticalDateRow { key: string; label: string; entity: string; field: string; value: string | null; cited: boolean }

export interface FeatureFlags { abstractionContact: boolean; silentFieldsToggle: boolean; outOfScopeStatus: boolean }

/** Which mutation the next call should fail, to exercise the failure toasts. */
export type FailureKind = "approve" | "decline" | "comment" | "nudge" | "reassign" | "upload" | "export" | "load_task" | "load_abstract"

export interface AbstractionState {
  users: User[]
  currentUserId: string
  flags: FeatureFlags
  docSets: DocSetRecord[]
  tasks: Task[]
  profiles: Record<string, AbstractProfile>
  nextTaskNo: number
  nextDocSetNo: number
  nextSeq: number // ids for comments, files, activity
  failNext: FailureKind | null
}

export type MutationResult<T = undefined> = { ok: true; value: T; message?: string } | { ok: false; error: string }

// ─── Pure helpers: ids, dates, formatting ─────────────────────────────────────

/** TSK- plus the id zero-padded to 4 digits. 12345 stays 12345. Empty stays "". */
export const formatTaskId = (id: string | null | undefined) => (id ? `TSK-${id.padStart(4, "0")}` : "")

/** Typing "TSK-0042" or "tsk-42" searches for 42. */
export const normalizeKeywords = (raw: string) => raw.replace(/\btsk-0*(\d+)/gi, "$1").trim()

export const TODAY = "2026-12-15" // mock "today", matches the prototype

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const ymdMatch = (iso: string | null | undefined) => (iso ? /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso) : null)
const utc = (ymd: string) => { const [y, m, d] = ymd.split("-").map(Number); return Date.UTC(y, m - 1, d) }
const toYmd = (ms: number) => new Date(ms).toISOString().slice(0, 10)
export const addDays = (ymd: string, n: number) => toYmd(utc(ymd) + n * 86_400_000)
export function addMonthsYmd(ymd: string, n: number) {
  const [y, m, d] = ymd.split("-").map(Number)
  const t = new Date(Date.UTC(y, m - 1 + n, 1))
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()
  return toYmd(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, last)))
}

/** Short table date, en-US M/D/YYYY. Missing or unparseable renders "". */
export function formatShortDate(iso: string | null | undefined): string {
  const m = ymdMatch(iso)
  return m ? `${Number(m[2])}/${Number(m[3])}/${m[1]}` : ""
}
/** "Jan 5, 2025" style, used for last nudged (month and day) and timeline (full without time). */
export function formatMonthDay(iso: string | null | undefined): string {
  const m = ymdMatch(iso)
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}` : ""
}
export function formatFullDate(iso: string | null | undefined): string {
  const m = ymdMatch(iso)
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : ""
}
/** "Jan 5, 2025 3:04 PM". Date-only values read as midnight. The exact legacy patterns are unverified. */
export function formatDateTime(iso: string | null | undefined): string {
  const m = ymdMatch(iso)
  if (!m) return ""
  const h = Number(m[4] ?? 0)
  return `${formatFullDate(iso)} ${h % 12 || 12}:${m[5] ?? "00"} ${h < 12 ? "AM" : "PM"}`
}
/** CSV date, YYYY-MM-DD. Unparseable shown raw, blank is "". */
export const formatCsvDate = (iso: string | null | undefined) => (!iso ? "" : ymdMatch(iso) ? iso.slice(0, 10) : iso)

/** "{name} (N task|tasks)" count suffix: singular only for exactly 1, plural for 0. */
export const taskCountLabel = (n: number | undefined) => { const c = n ?? 0; return `${c} ${c === 1 ? "task" : "tasks"}` }

/** File row: stem truncates, extension stays visible. Leading dot or no dot means the whole name is the stem. */
export function splitFilename(name: string): { stem: string; ext: string } {
  const i = name.lastIndexOf(".")
  return i <= 0 ? { stem: name, ext: "" } : { stem: name.slice(0, i), ext: name.slice(i) }
}

export const assigneeNames = (a: Assignee[]) => [...a].map(x => x.name).sort((x, y) => x.localeCompare(y))
/** Cell content: up to 3 avatars sorted by name, "None" when empty. */
export const visibleAssignees = (a: Assignee[], max = 3) => [...a].sort((x, y) => x.name.localeCompare(y.name)).slice(0, max)
export const assigneesCsv = (a: Assignee[]) => (a.length ? assigneeNames(a).join(", ") : "None")

// ─── Pure helpers: derivation ─────────────────────────────────────────────────

/**
 * Doc set status priority, first match over ALL tasks of the set. Legacy never produces approval_requested;
 * the mock ranks it after response_to_abg so seeded approvals still show on the set. An all do_not_process set
 * reads Do not process (the earlier prototype read Completed).
 */
export const DOC_SET_STATUS_PRIORITY: TaskStatus[] = [
  "question_to_client", "response_to_abg", "approval_requested", "work_in_progress", "submitted",
  "abstract_completed", "invalid_documents", "do_not_process",
]
export function deriveDocSetStatus(tasks: Pick<Task, "status">[]): TaskStatus | null {
  return DOC_SET_STATUS_PRIORITY.find(s => tasks.some(t => t.status === s)) ?? null
}
/** Status sort for doc sets: lowest priority index across the set (open questions first ascending). */
export const docSetStatusRank = (s: TaskStatus | null) => (s ? DOC_SET_STATUS_PRIORITY.indexOf(s) : DOC_SET_STATUS_PRIORITY.length)

/** A set is completed for the reassign guard when every task is completed. */
export const isDocSetCompleted = (tasks: Pick<Task, "status">[]) => tasks.length > 0 && tasks.every(t => t.status === "abstract_completed")
export const canReassign = (docSetTasks: Pick<Task, "status">[], role: UserRole) => role === "editor" && !isDocSetCompleted(docSetTasks)

/** Nudge shows only for open questions with at least one assignee. */
export const canShowNudge = (status: TaskStatus, assignees: Assignee[]) => status === "question_to_client" && assignees.length > 0
/** Upload documents is offered only for open questions. */
export const canShowUpload = (status: TaskStatus) => status === "question_to_client"
/** The composer is replaced by the "This task is complete" helper for these statuses. */
export const COMMENTS_CLOSED_STATUSES: TaskStatus[] = ["abstract_completed", "do_not_process", "invalid_documents"]
export const canComment = (status: TaskStatus, role: UserRole) => role === "editor" && !COMMENTS_CLOSED_STATUSES.includes(status)
export const COMMENTS_CLOSED_COPY = "This task is complete. Comments can no longer be added."
export const canApprove = (status: TaskStatus, role: UserRole) => role === "editor" && status === "approval_requested"

/** Reassign roster search: trimmed, case-insensitive substring on name. */
export const searchRoster = (users: Pick<User, "name">[], q: string) => {
  const s = q.trim().toLowerCase()
  return s ? users.filter(u => u.name.toLowerCase().includes(s)) : users
}
export const rosterLabel = (u: Pick<User, "id" | "name">, currentUserId: string) => (u.id === currentUserId ? `${u.name} (Me)` : u.name)

/** Toast copy for a reassignment, by what changed. */
export function reassignMessage(added: string[], removed: string[]): string {
  const a = added.join(", "), r = removed.join(", ")
  if (added.length && removed.length) return `Assignees updated and email notifications sent to ${a}. ${r} ${removed.length === 1 ? "was" : "were"} removed from the assignees.`
  if (added.length) return `Assignees updated and email notifications sent to ${a}`
  if (removed.length) return `${r} ${removed.length === 1 ? "was" : "were"} removed from the assignees.`
  return "Assignees updated."
}

/** Activity row text. The actor falls back to the literal "System". */
export function activityText(e: ActivityEntry): string {
  const actor = e.actor ?? "System"
  const names = e.assignees.map(a => a.name).join(", ")
  switch (e.activityType) {
    case "contact_assigned":
    case "contact_assignment": return `${actor} assigned ${names}`
    case "contact_unassigned": return `${actor} unassigned ${names}`
    case "nudge": return `${actor} sent a nudge to ${names}`
    case "document_attached": {
      const docs = e.documents ?? []
      return `${actor} uploaded ${docs.length > 1 ? "replacement documents" : "a replacement document"} - ${docs.map(d => d.filename).join(", ")}`
    }
    default: return `System assigned ${names}`
  }
}
export const commentAuthorName = (c: TaskComment) => (c.userType === "ab" || !c.user ? "Abstractor" : [c.user.firstName, c.user.lastName].filter(Boolean).join(" "))

// ─── Pure helpers: date range ─────────────────────────────────────────────────

export interface DateRange { preset: DateRangePreset; start?: string; end?: string }
export const ALL_TIME: DateRange = { preset: "all_time" }

/** Resolve a preset to inclusive YYYY-MM-DD bounds relative to `today`. All time has none. */
export function resolveDateRange(r: DateRange, today = TODAY): { start?: string; end?: string } {
  switch (r.preset) {
    case "all_time": return {}
    case "today": return { start: today, end: today }
    case "yesterday": { const y = addDays(today, -1); return { start: y, end: y } }
    case "last_7_days": return { start: addDays(today, -7), end: today }
    case "last_30_days": return { start: addDays(today, -30), end: today }
    case "last_3_months": return { start: addMonthsYmd(today, -3), end: today }
    case "last_12_months": return { start: addMonthsYmd(today, -12), end: today }
    case "custom": return { start: r.start, end: r.end }
  }
}
/** Day-granular range test on a task created date. Unparseable bounds are ignored. */
export function inDateRange(iso: string | null, r: DateRange, today = TODAY): boolean {
  const { start, end } = resolveDateRange(r, today)
  const valid = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined)
  const s = valid(start), e = valid(end)
  if (!s && !e) return true
  const day = ymdMatch(iso) ? iso!.slice(0, 10) : null
  if (!day) return false
  return (!s || day >= s) && (!e || day <= e)
}
/** URL params: written only when not the default. */
export function dateRangeToParams(r: DateRange): Record<string, string> {
  if (r.preset === "all_time") return {}
  return { date_range: r.preset, ...(r.preset === "custom" ? { ...(r.start ? { date_start: r.start } : {}), ...(r.end ? { date_end: r.end } : {}) } : {}) }
}
export function dateRangeFromParams(p: Record<string, string | undefined>): DateRange {
  const preset = DATE_RANGE_OPTIONS.find(o => o.value === p.date_range)?.value ?? "all_time"
  return preset === "custom" ? { preset, start: p.date_start, end: p.date_end } : { preset }
}

// ─── Pure helpers: filters, search, sort, paging ──────────────────────────────

export interface PageFilters {
  keywords: string
  dateRange: DateRange
  propertyIds: string[]
  tenantIds: number[]
  documentTypes: string[]
  countryIds: number[]
  statuses: TaskStatus[]
  contactIds: string[] // user ids; "0" is unassigned
}
export const EMPTY_FILTERS: PageFilters = {
  keywords: "", dateRange: ALL_TIME, propertyIds: [], tenantIds: [], documentTypes: [], countryIds: [], statuses: [], contactIds: [],
}
export type FilterKey = "properties" | "tenant_name" | "document_type" | "country" | "status" | "abstraction_contact"
export const FILTER_LABELS: { key: FilterKey; label: string }[] = [
  { key: "properties", label: "Asset" }, { key: "tenant_name", label: "Tenant" }, { key: "document_type", label: "Document type" },
  { key: "country", label: "Country" }, { key: "status", label: "Status" }, { key: "abstraction_contact", label: "Abstraction contact" },
]
const FILTER_FIELD: Record<FilterKey, keyof PageFilters> = {
  properties: "propertyIds", tenant_name: "tenantIds", document_type: "documentTypes", country: "countryIds", status: "statuses", abstraction_contact: "contactIds",
}
export const filterValues = (f: PageFilters, key: FilterKey) => f[FILTER_FIELD[key]] as (string | number)[]
export const hasActiveFilters = (f: PageFilters) => FILTER_LABELS.some(({ key }) => filterValues(f, key).length > 0)
export const clearFilter = (f: PageFilters, key: FilterKey): PageFilters => ({ ...f, [FILTER_FIELD[key]]: [] })
/** Clear all clears category filters only: search and date range stay. */
export const clearAllFilters = (f: PageFilters): PageFilters => FILTER_LABELS.reduce((acc, { key }) => clearFilter(acc, key), f)
export function toggleFilterValue<T extends string | number>(list: T[], v: T): T[] { return list.includes(v) ? list.filter(x => x !== v) : [...list, v] }

/** Needs attention click: inactive resets everything then selects open questions; active clears the status filter only. */
export const isNeedsAttentionActive = (f: PageFilters) => f.statuses.length === 1 && f.statuses[0] === "question_to_client"
export function toggleNeedsAttention(f: PageFilters): PageFilters {
  return isNeedsAttentionActive(f) ? { ...f, statuses: [] } : { ...EMPTY_FILTERS, statuses: ["question_to_client"] }
}

export interface FilterOption { value: string | number; label: string }
export interface FilterOptions { properties: FilterOption[]; tenant_name: FilterOption[]; document_type: FilterOption[]; country: FilterOption[]; status: FilterOption[]; abstraction_contact: FilterOption[] }

/** Options come from the data. Sorted by label; "Unassigned" pinned first in contacts. Categories with no options are dropped by the UI. */
export function buildFilterOptions(s: AbstractionState): FilterOptions {
  const byLabel = (a: FilterOption, b: FilterOption) => a.label.localeCompare(b.label)
  const props = new Map<string, string>(), tenants = new Map<number, string>(), countries = new Map<number, string>(), types = new Set<string>()
  for (const d of s.docSets) {
    props.set(d.property.id, d.property.name)
    if (d.tenantId != null && d.tenantName) tenants.set(d.tenantId, d.tenantName)
    const c = countryByName(d.property.country); if (c) countries.set(c.id, c.name)
  }
  for (const t of s.tasks) if (t.documentType) types.add(t.documentType)
  return {
    properties: [...props].map(([value, label]) => ({ value, label })).sort(byLabel),
    tenant_name: [...tenants].map(([value, label]) => ({ value, label })).sort(byLabel),
    document_type: [...types].map(value => ({ value, label: documentTypeLabel(value) })).sort(byLabel),
    country: [...countries].map(([value, label]) => ({ value, label })).sort(byLabel),
    status: STATUS_FILTER_OPTIONS.map(value => ({ value, label: STATUS_LABEL[value] })).sort(byLabel),
    abstraction_contact: [
      { value: UNASSIGNED_CONTACT_ID, label: "Unassigned" },
      ...s.users.map(u => ({ value: u.id, label: u.name })).sort(byLabel),
    ],
  }
}

/** Filter pills: one per active category in FILTER_LABELS order. Document type is hidden in the Doc sets view. */
export function buildPills(f: PageFilters, view: PageView, opts: FilterOptions): { key: FilterKey; label: string }[] {
  const out: { key: FilterKey; label: string }[] = []
  for (const { key, label } of FILTER_LABELS) {
    if (key === "document_type" && view === "doc_sets") continue
    const vals = filterValues(f, key)
    if (!vals.length) continue
    const labelOf = (v: string | number) => opts[key].find(o => o.value === v)?.label ?? String(v)
    out.push({ key, label: vals.length === 1 ? `${label}: ${labelOf(vals[0])}` : `${label} (${vals.length})` })
  }
  return out
}
/** The multiselect omits Document type in the Doc sets view. */
export const visibleFilterKeys = (view: PageView, flags: FeatureFlags): FilterKey[] =>
  FILTER_LABELS.map(x => x.key).filter(k => !(k === "document_type" && view === "doc_sets") && !(k === "abstraction_contact" && !flags.abstractionContact))

// Joined view used by queries.
function joinRows(s: AbstractionState): TaskRow[] {
  const sets = new Map(s.docSets.map(d => [d.id, d]))
  const users = new Map(s.users.map(u => [u.id, u]))
  const rows: TaskRow[] = []
  for (const t of s.tasks) {
    const d = sets.get(t.docSetId)
    if (!d) continue
    rows.push({
      taskId: t.id, documentSetId: d.id, status: t.status, documentType: t.documentType, abstractId: t.abstractId,
      tenantName: d.tenantName, tenantId: d.tenantId, property: d.property,
      assignees: d.assigneeIds.map(id => users.get(id)).filter((u): u is User => !!u).map(u => ({ id: u.id, name: u.name, photo: u.photo })),
      createdOn: t.createdOn, updatedOn: t.updatedOn,
    })
  }
  return rows
}

/** Keyword index: property, tenant, document category, doc set id with "-" as space, task id. Not assignees. Tokens are ANDed. */
export function matchesKeywords(r: TaskRow, rawKeywords: string): boolean {
  const q = normalizeKeywords(rawKeywords).toLowerCase()
  if (!q) return true
  const hay = [r.property.name, r.tenantName ?? "", r.documentType, documentTypeLabel(r.documentType), r.documentSetId.replace(/-/g, " "), r.documentSetId, r.taskId].join(" ").toLowerCase()
  return q.split(/\s+/).every(tok => hay.includes(tok))
}

/** Contact filter at doc set level: only "0" = no contacts; ids = any in ids; both = union; negatives dropped. */
export function matchesContacts(assignees: Pick<Assignee, "id">[], contactIds: string[]): boolean {
  const ids = contactIds.filter(c => !c.startsWith("-"))
  if (!ids.length) return true
  const wantsNone = ids.includes(UNASSIGNED_CONTACT_ID)
  const real = ids.filter(i => i !== UNASSIGNED_CONTACT_ID)
  return (wantsNone && assignees.length === 0) || (real.length > 0 && assignees.some(a => real.includes(a.id)))
}

export interface QueryOptions { filters: PageFilters; sort?: SortState; page?: number; pageSize?: number; includeInvalid?: boolean; today?: string }

function rowMatches(r: TaskRow, f: PageFilters, includeInvalid: boolean, today: string, withStatus: boolean): boolean {
  if (!includeInvalid && r.status === "invalid_documents") return false
  if (f.propertyIds.length && !f.propertyIds.includes(r.property.id)) return false
  if (f.tenantIds.length && !(r.tenantId != null && f.tenantIds.includes(r.tenantId))) return false
  if (f.documentTypes.length && !f.documentTypes.includes(r.documentType)) return false
  if (f.countryIds.length && !f.countryIds.includes(countryByName(r.property.country)?.id ?? -1)) return false
  if (!matchesContacts(r.assignees, f.contactIds)) return false
  if (!inDateRange(r.createdOn, f.dateRange, today)) return false
  if (!matchesKeywords(r, f.keywords)) return false
  if (withStatus && f.statuses.length && !f.statuses.includes(r.status)) return false
  return true
}

const collator = (a: string, b: string) => a.toLowerCase().localeCompare(b.toLowerCase())
const rawCompare = (a: string | null, b: string | null) => (a === b ? 0 : a == null ? 1 : b == null ? -1 : a < b ? -1 : 1) // NULLS LAST

function sortTasks(rows: TaskRow[], sort: SortState): TaskRow[] {
  const dir = sort.order === "asc" ? 1 : -1
  const key = (r: TaskRow): string | null => {
    switch (sort.sortBy) {
      case "status": return r.status
      case "asset": return r.property.name.toLowerCase()
      case "tenant_name": return r.tenantName?.toLowerCase() ?? null
      case "document_type": return r.documentType.toLowerCase()
      case "document_set_id": return r.documentSetId
      case "task_id": return r.taskId // raw string order, so "100" sorts before "31" (legacy quirk, kept so the UI matches)
      case "country": return countryByName(r.property.country)?.abbr.toLowerCase() ?? null // abbreviation, not display name
      case "created_on": return r.createdOn
      case "updated_on": return r.updatedOn
      default: return null
    }
  }
  if (!sort.sortBy) return rows
  return [...rows].sort((a, b) => {
    const ka = key(a), kb = key(b)
    // NULLS LAST regardless of direction, then the id as tiebreaker.
    if ((ka == null) !== (kb == null)) return ka == null ? 1 : -1
    const c = rawCompare(ka, kb) * dir
    return c || Number(a.taskId) - Number(b.taskId)
  })
}

export interface Page<T> { rows: T[]; totalCount: number; totalPages: number; page: number; pageSize: number }
function paginate<T>(all: T[], page = 0, pageSize = DEFAULT_PAGE_SIZE): Page<T> {
  const size = Math.min(Math.max(1, pageSize), MAX_PAGE_SIZE)
  const totalPages = all.length ? Math.ceil(all.length / size) : 0
  const p = Math.min(Math.max(0, page), Math.max(0, totalPages - 1))
  return { rows: all.slice(p * size, p * size + size), totalCount: all.length, totalPages, page: p, pageSize: size }
}

export function queryTasks(s: AbstractionState, o: QueryOptions): Page<TaskRow> {
  const today = o.today ?? TODAY
  const rows = joinRows(s).filter(r => rowMatches(r, o.filters, !!o.includeInvalid, today, true))
  return paginate(sortTasks(rows, o.sort ?? DEFAULT_SORT), o.page, o.pageSize)
}

/** A doc set appears if ANY task matches. Its status is derived from ALL its tasks, so it can differ from the filter. */
export function queryDocSets(s: AbstractionState, o: QueryOptions): Page<DocSet> {
  const today = o.today ?? TODAY
  const matching = new Set(joinRows(s).filter(r => rowMatches(r, o.filters, !!o.includeInvalid, today, true)).map(r => r.documentSetId))
  const sets = selectDocSets(s).filter(d => matching.has(d.documentSetId))
  const sort = o.sort ?? DEFAULT_SORT
  const dir = sort.order === "asc" ? 1 : -1
  const sorted = [...sets].sort((a, b) => {
    let c = 0
    switch (sort.sortBy) {
      case "status": c = docSetStatusRank(a.status) - docSetStatusRank(b.status); break
      case "asset": c = collator(a.property.name, b.property.name); break
      case "tenant_name": c = collator(a.tenantName ?? "", b.tenantName ?? ""); break
      case "country": c = collator(countryByName(a.property.country)?.abbr ?? "", countryByName(b.property.country)?.abbr ?? ""); break
      case "updated_on": c = rawCompare(a.updatedOn, b.updatedOn); break
      default: return rawCompare(b.updatedOn, a.updatedOn) || a.documentSetId.localeCompare(b.documentSetId) // unknown sort: updated_on desc
    }
    return c * dir || a.documentSetId.localeCompare(b.documentSetId)
  })
  return paginate(sorted, o.page, o.pageSize)
}

/** Subtable: tasks of one set, created_on asc, no keyword, date or status filters; optional asset restriction. */
export function querySubtable(s: AbstractionState, documentSetId: string, propertyIds: string[] = []): TaskRow[] {
  return sortTasks(joinRows(s).filter(r => r.documentSetId === documentSetId && r.status !== "invalid_documents" && (!propertyIds.length || propertyIds.includes(r.property.id))), { sortBy: "created_on", order: "asc" })
}

export type StatusCounts = Partial<Record<TaskStatus, number>>
/** Over the full filter set except status. Tasks: per task status. Doc sets: distinct sets by derived status. Missing means 0. */
export function statusCounts(s: AbstractionState, view: PageView, filters: PageFilters, today = TODAY): StatusCounts {
  const rows = joinRows(s).filter(r => rowMatches(r, filters, false, today, false))
  const out: StatusCounts = {}
  if (view === "tasks") {
    for (const r of rows) out[r.status] = (out[r.status] ?? 0) + 1
    out.invalid_documents = out.invalid_documents ?? 0
    return out
  }
  const ids = new Set(rows.map(r => r.documentSetId))
  for (const d of selectDocSets(s)) if (ids.has(d.documentSetId) && d.status) out[d.status] = (out[d.status] ?? 0) + 1
  return out
}
/** All-time open questions: ignores filters, date and search. Doc sets count distinct sets. */
export function openQuestionsCount(s: AbstractionState, view: PageView): number {
  const q = s.tasks.filter(t => t.status === "question_to_client")
  return view === "tasks" ? q.length : new Set(q.map(t => t.docSetId)).size
}
/** Six bars, zero when counts are missing. */
export const chartStatusCounts = (c: StatusCounts | undefined) => PIPELINE_CHART_STATUSES.map(status => ({ status, count: c?.[status] ?? 0 }))
export const percentCompleted = (c: StatusCounts | undefined) => {
  const total = PIPELINE_CHART_STATUSES.reduce((n, k) => n + (c?.[k] ?? 0), 0)
  return total ? Math.round(((c?.abstract_completed ?? 0) / total) * 100) : 0
}
/** Y axis step: over 100 gives 50; 51 to 100 gives 25; 31 to 50 gives 10; 11 to 30 gives 5; otherwise 2. */
export const chartStepSize = (max: number) => (max > 100 ? 50 : max > 50 ? 25 : max > 30 ? 10 : max > 10 ? 5 : 2)
export const chartTooltipCount = (n: number, view: PageView) =>
  view === "tasks" ? `(${n} ${n === 1 ? "task" : "tasks"})` : `(${n} ${n === 1 ? "document set" : "document sets"})`

// ─── Pure helpers: exports ────────────────────────────────────────────────────

export const exportFileName = (view: PageView, today = TODAY) => `abstraction-management-${view === "tasks" ? "tasks" : "doc-sets"}-${today}.csv`
const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
const csv = (head: string[], rows: string[][]) => [head, ...rows].map(r => r.map(csvCell).join(",")).join("\n")

export const TASKS_CSV_COLUMNS = ["Status", "Asset", "Tenant", "Document type", "Assignees", "Document set ID", "Task ID", "Country", "Updated on", "Created on"]
export const DOC_SETS_CSV_COLUMNS = ["Status", "Asset", "Tenant", "Country", "Assignees", "Doc set ID", "Updated on"]

export function tasksCsv(rows: TaskRow[], flags: FeatureFlags): string {
  const head = flags.abstractionContact ? TASKS_CSV_COLUMNS : TASKS_CSV_COLUMNS.filter(c => c !== "Assignees")
  return csv(head, rows.map(r => {
    const cells: Record<string, string> = {
      "Status": STATUS_LABEL[r.status] ?? r.status, "Asset": r.property.name, "Tenant": r.tenantName ?? "", "Document type": documentTypeLabel(r.documentType),
      "Assignees": assigneesCsv(r.assignees), "Document set ID": r.documentSetId, "Task ID": r.taskId, "Country": r.property.country ?? "",
      "Updated on": formatCsvDate(r.updatedOn), "Created on": formatCsvDate(r.createdOn),
    }
    return head.map(h => cells[h])
  }))
}
export function docSetsCsv(rows: DocSet[], flags: FeatureFlags): string {
  const head = flags.abstractionContact ? DOC_SETS_CSV_COLUMNS : DOC_SETS_CSV_COLUMNS.filter(c => c !== "Assignees")
  return csv(head, rows.map(d => {
    const cells: Record<string, string> = {
      "Status": d.status ? STATUS_LABEL[d.status] : "", "Asset": d.property.name, "Tenant": d.tenantName ?? "", "Country": d.property.country ?? "",
      "Assignees": assigneesCsv(d.assignees), "Doc set ID": d.documentSetId, "Updated on": formatCsvDate(d.updatedOn),
    }
    return head.map(h => cells[h])
  }))
}
/** "All data" ignores filters and sort: tasks unsorted (by id), doc sets updated_on desc. */
export function exportRows(s: AbstractionState, view: PageView, scope: "current" | "all", o: Pick<QueryOptions, "filters" | "sort" | "today">): { fileName: string; content: string; rowCount: number } {
  const all = scope === "all"
  const filters = all ? EMPTY_FILTERS : o.filters
  if (view === "tasks") {
    const rows = queryTasks(s, { filters, sort: all ? { sortBy: null, order: "asc" } : o.sort, pageSize: MAX_PAGE_SIZE * 1000, today: o.today }).rows
    return { fileName: exportFileName("tasks", o.today), content: tasksCsv(rows, s.flags), rowCount: rows.length }
  }
  const rows = queryDocSets(s, { filters, sort: all ? DEFAULT_SORT : o.sort, pageSize: MAX_PAGE_SIZE * 1000, today: o.today }).rows
  return { fileName: exportFileName("doc_sets", o.today), content: docSetsCsv(rows, s.flags), rowCount: rows.length }
}

/** Excel filename, v2 rules. Fallbacks use underscores (the inventory conflicts on spaces; see U-031). */
export function sanitizeFilenamePartV2(raw: string): string {
  // eslint-disable-next-line no-control-regex
  return raw.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "").replace(/\s+/g, "_").replace(/^_+|_+$/g, "")
}
export function abstractExcelFilename(property: string | null, tenant: string | null, hideSilent: boolean, today = TODAY): string {
  const p = sanitizeFilenamePartV2(property ?? "") || "Unknown_Property"
  const t = sanitizeFilenamePartV2(tenant ?? "") || "Unknown_Tenant"
  return `${p}_${t}_Abstract_V2_${hideSilent ? "excluding" : "including"}_silent_fields_${today}`
}

// ─── Pure helpers: field value formatting (abstract profile) ──────────────────

export type FieldValueType = "text" | "currency" | "date" | "datetime" | "number" | "percentage" | "boolean" | "area"
const CURRENCY_ALIASES: Record<string, string> = { "$": "USD", "US DOLLARS": "USD", "C$": "CAD", "CANADIAN DOLLAR": "CAD", "\u20ac": "EUR", "EURO": "EUR", "EUROS": "EUR", "\u00a3": "GBP" }
export function resolveCurrency(raw: string | undefined): string {
  const k = (raw ?? "").trim().toUpperCase()
  if (!k) return "USD"
  if (CURRENCY_ALIASES[k]) return CURRENCY_ALIASES[k]
  try { new Intl.NumberFormat("en-US", { style: "currency", currency: k }); return k } catch { return "USD" }
}
/** null or "" is "Silent". NaN numbers fall back to the raw text. */
export function formatFieldValue(value: string | number | boolean | null | undefined, type?: FieldValueType | string, opts: { currency?: string; areaUnit?: "sf" | "sm" } = {}): string {
  if (value === null || value === undefined || value === "") return "Silent"
  const raw = String(value)
  const num = () => Number(raw.replace(/,/g, ""))
  switch (type) {
    case "currency": { const n = num(); return Number.isNaN(n) ? raw : new Intl.NumberFormat("en-US", { style: "currency", currency: resolveCurrency(opts.currency), currencyDisplay: "narrowSymbol" }).format(n) }
    case "percentage": return Number.isNaN(Number(raw)) ? raw : `${raw}%`
    case "boolean": return ["true", "1", "yes", "y"].includes(raw.toLowerCase()) ? "Yes" : "No"
    case "area": { const n = num(); return Number.isNaN(n) ? raw : `${n.toLocaleString("en-US")} ${opts.areaUnit ?? "sf"}` }
    default: return raw
  }
}
export const LONG_VALUE_THRESHOLD = 100
export const isLongValue = (v: string) => v.length > LONG_VALUE_THRESHOLD
/** Section label gets a count suffix only when repeated. */
export const sectionCountSuffix = (label: string, n: number) => (n > 1 ? `${label} (${n})` : label)
/** Citation coordinates: values over 1 are percent, clamped to 0..1, non-finite is 0. */
export const normalizeCitationCoord = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v > 1 ? v / 100 : v)) : 0)

/** Abstract header tag: any processing document makes it pending. Zero documents counts as verified. */
export function abstractStatusTag(docs: Pick<ProfileDocument, "status">[]): { label: string; tone: StatusTone; tooltip: string } {
  return docs.some(d => d.status === "processing")
    ? { label: "Pending expert review", tone: "neutral", tooltip: "This abstract has documents pending expert verification and will be updated once all documents are processed." }
    : { label: "Expert verified", tone: "success", tooltip: "All documents in this abstract have been verified by an expert." }
}
/** Vault document status pill. With the out-of-scope flag, non-abstractable categories with empty or processing status read Out of scope. */
export function resolveDocStatus(d: Pick<ProfileDocument, "status" | "category">, flags: FeatureFlags): { label: string; tooltip: string; tone: StatusTone } | null {
  if (flags.outOfScopeStatus && NON_ABSTRACTABLE_CATEGORIES.includes(d.category) && (!d.status || d.status === "processing"))
    return { label: "Out of scope", tooltip: VAULT_OUT_OF_SCOPE_TOOLTIP, tone: "neutral" }
  if (!d.status) return null
  const tone: Record<VaultDocStatus, StatusTone> = { processing: "attention", expert_verified: "success", do_not_process: "neutral", invalid: "neutral" }
  return { label: VAULT_DOC_STATUS_LABEL[d.status], tooltip: VAULT_DOC_STATUS_TOOLTIP[d.status], tone: tone[d.status] }
}

/** Timeline: strict MM/DD/YYYY, M/D/YYYY, YYYY-MM-DD. Returns ISO or null. */
export function parseTimelineDate(raw: string | null | undefined): string | null {
  if (!raw) return null
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw)
  const [y, m, d] = iso ? [+iso[1], +iso[2], +iso[3]] : us ? [+us[3], +us[1], +us[2]] : [0, 0, 0]
  if (!y) return null
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? toYmd(dt.getTime()) : null
}
/** Descending by lease document date; undated or unparseable last. Display: formatted if parseable, raw if not, "" if empty. */
export function timelineDocuments(docs: ProfileDocument[]): { doc: ProfileDocument; date: string; dateLabel: string }[] {
  const items = docs.map(doc => {
    const iso = parseTimelineDate(doc.leaseDocumentDate)
    return { doc, iso, date: iso ?? "", dateLabel: iso ? formatFullDate(iso) : doc.leaseDocumentDate ?? "" }
  })
  return items.sort((a, b) => (a.iso && b.iso ? b.iso.localeCompare(a.iso) : a.iso ? -1 : b.iso ? 1 : 0)).map(({ doc, date, dateLabel }) => ({ doc, date, dateLabel }))
}
/** Documents tab folders: Master lease first, then A to Z by translated label. */
export function groupDocumentsByCategory(docs: ProfileDocument[], query = ""): { category: string; label: string; docs: ProfileDocument[] }[] {
  const q = query.trim().toLowerCase()
  const match = (d: ProfileDocument) => !q || [d.filename, documentTypeLabel(d.category), d.category, d.leaseDocumentDate ? formatFullDate(parseTimelineDate(d.leaseDocumentDate)) : ""].some(x => x.toLowerCase().includes(q))
  const groups = new Map<string, ProfileDocument[]>()
  for (const d of docs.filter(match)) groups.set(d.category, [...(groups.get(d.category) ?? []), d])
  return [...groups].map(([category, ds]) => ({ category, label: documentTypeLabel(category), docs: ds }))
    .sort((a, b) => (a.category === "original_lease" ? -1 : b.category === "original_lease" ? 1 : a.label.localeCompare(b.label)))
}
export const documentsEmptyCopy = (query: string, hasDocs: boolean) => (!hasDocs ? "No documents" : `No documents found matching "${query}".`)

// ─── Pure helpers: upload validation ──────────────────────────────────────────

export const UPLOAD_LIMITS = { maxBytes: 50 * 1024 * 1024, maxFiles: 5, maxTenants: 3, mime: "application/pdf" }
export interface UploadCandidate { name: string; size: number; type: string; header?: string } // header: first bytes as text
/** Validation order: type, size, then corruption ("%PDF-" header). */
export function validateUploadFile(f: UploadCandidate): string | null {
  if (f.type !== UPLOAD_LIMITS.mime) return `${f.name} is not a supported file type.`
  if (f.size > UPLOAD_LIMITS.maxBytes) return `${f.name} is too large. Maximum size is 50MB.`
  if (f.header !== undefined && !f.header.startsWith("%PDF-")) return `${f.name} appears to be corrupted or invalid.`
  return null
}
/** Files over the cap are not added; the message lists at most 5 names. */
export function capUploadFiles<T extends { name: string }>(existing: number, incoming: T[]): { accepted: T[]; message: string | null } {
  const room = Math.max(0, UPLOAD_LIMITS.maxFiles - existing)
  const rejected = incoming.slice(room)
  return {
    accepted: incoming.slice(0, room),
    message: rejected.length ? `You can upload up to ${UPLOAD_LIMITS.maxFiles} files only. The following ${rejected.length} file(s) were not added:\n${rejected.slice(0, 5).map(f => f.name).join("\n")}` : null,
  }
}
/** Review is enabled when there is at least one file, every file uploaded and typed, and a tenant is set. */
export const canReviewUpload = (files: { uploaded: boolean; category: string | null }[], tenantSet: boolean) =>
  tenantSet && files.length > 0 && files.every(f => f.uploaded && !!f.category)
export const uploadSuccessMessage = (count: number, tenantName: string) =>
  `You've successfully uploaded ${count === 1 ? "1 document" : `${count} documents`} for ${tenantName}`
export const taskUploadSuccessMessage = (taskId: string) => `Document was uploaded to task ${taskId}`
export const UPLOAD_FAILED_COPY = "Upload failed. Please try again."

// ─── Selectors over state ─────────────────────────────────────────────────────

export const FLAGS_ALL_ON: FeatureFlags = { abstractionContact: true, silentFieldsToggle: true, outOfScopeStatus: true }

export function selectDocSets(s: AbstractionState): DocSet[] {
  const users = new Map(s.users.map(u => [u.id, u]))
  return s.docSets.map(d => {
    const tasks = s.tasks.filter(t => t.docSetId === d.id).sort((a, b) => (a.createdOn ?? "").localeCompare(b.createdOn ?? "") || Number(a.id) - Number(b.id))
    const updated = tasks.map(t => t.updatedOn).filter((x): x is string => !!x).sort().at(-1) ?? null
    return {
      documentSetId: d.id, status: deriveDocSetStatus(tasks), tenantId: d.tenantId, tenantName: d.tenantName, property: d.property,
      updatedOn: updated, abstractId: tasks.find(t => t.abstractId)?.abstractId ?? null, taskIds: tasks.map(t => t.id), leaseId: d.leaseId,
      assignees: d.assigneeIds.map(id => users.get(id)).filter((u): u is User => !!u).map(u => ({ id: u.id, name: u.name, photo: u.photo })),
    }
  })
}
export const selectCurrentUser = (s: AbstractionState) => s.users.find(u => u.id === s.currentUserId) ?? s.users[0]

/** Drawer payload. Returns undefined for an unknown id (drawer error state) and when load_task failure is armed. */
export function selectTaskDetail(s: AbstractionState, taskId: string): TaskDetail | undefined {
  if (s.failNext === "load_task") return undefined
  const row = joinRows(s).find(r => r.taskId === taskId)
  const t = s.tasks.find(x => x.id === taskId)
  if (!row || !t) return undefined
  return { ...row, comments: t.comments, files: t.files, lastNudgedAt: t.lastNudgedAt, activityEntries: t.activity }
}
export const selectProfile = (s: AbstractionState, abstractId: string | null): AbstractProfile | undefined =>
  abstractId && s.failNext !== "load_abstract" ? s.profiles[abstractId] : undefined

// ─── Seed ─────────────────────────────────────────────────────────────────────

const USERS: User[] = [
  ...PEOPLE.map(p => { const [firstName, ...rest] = p.name.split(" "); return { id: p.id, firstName, lastName: rest.join(" "), name: p.name, photo: null, role: "editor" as UserRole } }),
  // A long name for overflow and wrapping, and a view-only user for the permissioned variant.
  { id: "p6", firstName: "Tomasz", lastName: "Wierzbicki-Fernandez", name: "Tomasz Wierzbicki-Fernandez", photo: null, role: "editor" },
  { id: "p7", firstName: "Ava", lastName: "Chen", name: "Ava Chen", photo: null, role: "viewer" },
]
const userById = (id: string) => USERS.find(u => u.id === id)!

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
const propRef = (name: string, country: string | null): PropertyRef => ({ id: `prop-${slug(name)}`, name, country })
const TENANT_IDS = new Map<string, number>()
const tenantIdFor = (name: string | null) => (name == null ? null : (TENANT_IDS.get(name) ?? (TENANT_IDS.set(name, 1000 + TENANT_IDS.size), TENANT_IDS.get(name)!)))

const fileCategory = (c: string) => documentTypeSlug(c)


function convertSeedTask(t: AbstractionTask, ds: DocSetMeta, names: Map<string, User>): Task {
  const completed = t.status === "abstract_completed" || t.status === "approval_requested"
  return {
    id: t.id, docSetId: t.docSetId, status: t.status, documentType: fileCategory(t.documentType),
    abstractId: completed ? `AB-${ds.leaseId}` : null,
    createdOn: t.createdOn, updatedOn: t.updatedOn,
    files: t.files.map(f => ({ ...f, category: fileCategory(f.category) })),
    comments: t.comments.map(c => {
      const u = names.get(c.author)
      return {
        id: c.id, commentType: "manual" as CommentType, userType: (c.role === "Abstractor" ? "ab" : "vts") as CommentUserType,
        user: c.role === "Abstractor" || !u ? null : { id: u.id, firstName: u.firstName, lastName: u.lastName, photo: null },
        body: c.body, createdAt: c.time,
      }
    }),
    activity: t.activity.map(a => {
      const nudge = / sent a nudge to /.test(a.text)
      const who = a.text.split(nudge ? " sent a nudge to " : " assigned ")
      const assignees = (who[1] ?? "").split(", ").filter(Boolean).map(n => ({ id: names.get(n)?.id ?? n, name: n }))
      return { id: a.id, activityType: (nudge ? "nudge" : "contact_assigned") as ActivityType, assignees, actor: nudge ? who[0] : null, createdAt: a.time, documents: null }
    }),
    lastNudgedAt: t.lastNudged ?? null,
  }
}

function vaultStatus(s: ViewerDoc["status"]): VaultDocStatus | null { return s ?? null }

function profileDocsForLease(lease: Lease): ProfileDocument[] {
  return docsForLease(lease).map(d => ({
    id: d.id, filename: d.filename, category: fileCategory(d.category), status: vaultStatus(d.status), publicId: `pub-${d.id}`,
    leaseDocumentDate: d.uploaded, uploadedAt: d.uploaded,
  }))
}

function criticalDatesFor(lease: Lease | undefined): CriticalDateRow[] {
  const us = (v: string) => { const [m, d, y] = v.split("/"); return y ? `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}` : null }
  const row = (key: string, label: string, entity: string, field: string, value: string | null | undefined, cited = true): CriticalDateRow =>
    ({ key, label, entity, field, value: value ?? null, cited: cited && !!value })
  return [
    row("commencement", "Commencement date", "term", "lease_commencement_date", lease ? us(lease.lcd) : null),
    row("expiration", "Expiration date", "term", "expiration_date", lease ? us(lease.lxd) : null),
    row("possession", "Possession date", "term", "possession_date", lease ? us(lease.executionDate) : null, false),
    row("rent_commencement", "Rent commencement date", "term", "rent_commencement_date", lease ? addMonthsYmd(us(lease.lcd)!, 4) : null),
    row("business_opening", "Business opening date", "term", "business_opening_date", null), // silent: never stated
    row("co_tenancy", "Co-tenancy expiration date", "co_tenancy", "expiration_date", null),
    row("contraction", "Contraction latest notice date", "contraction_option", "latest_notice_date", null),
    row("rofo", "ROFO latest notice date", "right_of_first_offer", "latest_notice_date", lease?.options.includes("ROFO") && lease ? addMonthsYmd(us(lease.lxd)!, -9) : null),
    row("relocation", "Landlord relocation option latest notice date", "landlord_relocation_option", "latest_notice_date", null),
  ]
}

function profileFor(abstractId: string, d: DocSetRecord, lease: Lease | undefined, docs: ProfileDocument[], modifiedAt: string, canUpload: boolean): AbstractProfile {
  return {
    abstractId, version: 2,
    tenant: { id: d.tenantId, name: d.tenantName ?? "", logoUrl: null },
    property: { id: d.property.id, name: d.property.name },
    modifiedAt, documents: docs, canUpload,
    totalRentableArea: lease ? { value: `${lease.sf.toLocaleString("en-US")} sf`, silent: false } : null,
    criticalDates: criticalDatesFor(lease),
  }
}

// Extra records. MOCK. Office buildings and real-sounding tenants only. Tasks are
// [id, status, documentType slug, createdOn, updatedOn | null, extra].
type ExtraTask = {
  id: string; status: TaskStatus; type: string; created: string | null; updated: string | null
  files?: TaskFile[]; comments?: TaskComment[]; activity?: ActivityEntry[]; nudged?: string | null; abstractId?: string | null
}
interface ExtraDocSet { id: string; tenant: string | null; asset: string; country: string | null; assignees: string[]; created: string; tasks: ExtraTask[]; abstractId?: string; canUpload?: boolean; docs?: ProfileDocument[] }

const LONG_TENANT = "Wilmer Cutler Pickering Hale and Dorr Professional Limited Liability Partnership, New York Office"
const LONG_ASSET = "Two Hundred Fifty West Fifty-Fifth Street Office Tower and Conference Center at Columbus Circle"
const LONG_BODY = "Section 4.2(b) states the operating expense base year as the calendar year in which the commencement date occurs, but Exhibit F defines it as the first full calendar year after the commencement date. Because the commencement date falls on October 1, these two readings differ by a full year of expenses, which changes the tenant's proportionate share for the first lease year. The amendment does not mention the base year at all. Please confirm which reading applies, and whether the landlord's estimate in Exhibit F was meant to be restated when the term was extended. If a side letter exists, please upload it so the abstract can cite it directly."
const fileOf = (id: string, name: string, category: string, uploaded: string): TaskFile => ({ id: `${id}-f`, docId: id, filename: name, category, uploaded })
const abComment = (id: string, body: string, at: string): TaskComment => ({ id, commentType: "manual", userType: "ab", user: null, body, createdAt: at })
const vtsComment = (id: string, uid: string, body: string, at: string, type: CommentType = "manual"): TaskComment => { const u = userById(uid); return { id, commentType: type, userType: "vts", user: { id: u.id, firstName: u.firstName, lastName: u.lastName, photo: null }, body, createdAt: at } }
const act = (id: string, type: ActivityType, actor: string | null, who: string[], at: string, documents: ActivityEntry["documents"] = null): ActivityEntry =>
  ({ id, activityType: type, actor, assignees: who.map(w => ({ id: w, name: userById(w)?.name ?? w })), createdAt: at, documents })

const EXTRA: ExtraDocSet[] = [
  { // long names, long text, a five digit task id, an invalid document, today and yesterday dates
    id: "DS-2065", tenant: LONG_TENANT, asset: LONG_ASSET, country: "United States", assignees: ["p6", "p1", "p2", "p3", "p4", "p5"], created: "2026-12-14", abstractId: "AB-X2065", canUpload: true,
    tasks: [
      { id: "12345", status: "question_to_client", type: "original_lease", created: "2026-12-15", updated: "2026-12-15", nudged: "2026-12-15", abstractId: "AB-X2065",
        files: [fileOf("x2065-d1", "Wilmer Cutler Pickering Hale and Dorr Professional Limited Liability Partnership New York Office master lease agreement and all exhibits executed copy.pdf", "original_lease", "2026-11-30"), fileOf("x2065-d2", ".hidden-scan", "other", "2026-11-30"), fileOf("x2065-d3", "scan-without-extension", "exhibit", "2026-11-30")],
        comments: [abComment("c1", LONG_BODY, "2026-12-15T09:10"), vtsComment("c2", "p6", "Looking into it with the landlord's counsel.", "2026-12-15T11:40")],
        activity: [act("a1", "contact_assignment", null, ["p6", "p1"], "2026-12-14T09:00"), act("a2", "contact_unassigned", "Dana Fox", ["p3"], "2026-12-14T10:00"), act("a3", "nudge", "Dana Fox", ["p6"], "2026-12-15T11:30"), act("a4", "document_attached", "Dana Fox", [], "2026-12-15T12:00", [{ publicId: "x1", filename: "Exhibit F restated.pdf", documentType: "exhibit" }, { publicId: "x2", filename: "Side letter.pdf", documentType: "other" }])] },
      { id: "100", status: "submitted", type: "amendment", created: "2026-12-14", updated: null }, // missing updated date
      { id: "101", status: "invalid_documents", type: "other", created: "2026-12-14", updated: "2026-12-14" }, // excluded from lists unless include_invalid
      { id: "102", status: "do_not_process", type: "", created: "2026-12-14", updated: "2026-12-14" }, // missing document type
    ],
  },
  { // unassigned, missing country, submitted only
    id: "DS-2066", tenant: "Harborline Logistics Group", asset: "Bayfront Tower", country: null, assignees: [], created: "2026-12-10",
    tasks: [{ id: "103", status: "submitted", type: "original_lease", created: "2026-12-10", updated: "2026-12-10" }],
  },
  { // empty doc set: zero tasks
    id: "DS-2067", tenant: "Kestrel Biologics Inc.", asset: "Meridian Center", country: "United States", assignees: ["p3"], created: "2026-12-01", tasks: [],
  },
  { // every task out of scope
    id: "DS-2068", tenant: "Northgate Insurance Brokers", asset: "Meridian Center", country: "United States", assignees: ["p2"], created: "2026-10-20",
    tasks: [
      { id: "104", status: "do_not_process", type: "insurance", created: "2026-10-20", updated: "2026-10-22" },
      { id: "105", status: "do_not_process", type: "marketing_document", created: "2026-10-20", updated: "2026-10-22" },
    ],
  },
  { // every task invalid: the whole set disappears from lists and counts by default
    id: "DS-2069", tenant: "Quillfeather Studios LLC", asset: "Bayfront Tower", country: "United States", assignees: ["p5"], created: "2026-09-02",
    tasks: [{ id: "106", status: "invalid_documents", type: "floor_plan", created: "2026-09-02", updated: "2026-09-03" }],
  },
  { // missing tenant name and id, large rentable area, no abstract
    id: "DS-2070", tenant: null, asset: "Bayfront Tower", country: "United Kingdom", assignees: ["p4"], created: "2026-07-14",
    tasks: [{ id: "107", status: "work_in_progress", type: "building_specs", created: "2026-07-14", updated: "2026-07-30" }],
  },
  { // completed with several documents, a processing one and an invalid one, older than 12 months
    id: "DS-2071", tenant: "Aldervale Capital Partners", asset: "Meridian Center", country: "United States", assignees: ["p1"], created: "2025-11-03", abstractId: "AB-X2071", canUpload: false,
    tasks: [
      { id: "108", status: "abstract_completed", type: "original_lease", created: "2025-11-03", updated: "2025-12-18", abstractId: "AB-X2071", files: [fileOf("x2071-d1", "Aldervale Capital Partners master lease.pdf", "original_lease", "2025-10-30")] },
      { id: "109", status: "abstract_completed", type: "amendment", created: "2025-11-04", updated: "2025-12-19", abstractId: "AB-X2071" },
      { id: "110", status: "abstract_completed", type: "sublease", created: "2025-11-05", updated: "2025-12-20", abstractId: "AB-X2071" },
    ],
    docs: [
      { id: "x2071-d1", filename: "Aldervale Capital Partners master lease.pdf", category: "original_lease", status: "expert_verified", publicId: "pub-x2071-d1", leaseDocumentDate: "10/30/2025", uploadedAt: "2025-10-30" },
      { id: "x2071-d2", filename: "Aldervale first amendment.pdf", category: "amendment", status: "processing", publicId: "pub-x2071-d2", leaseDocumentDate: "2025-12-01", uploadedAt: "2025-12-01" },
      { id: "x2071-d3", filename: "Aldervale sublease consent.pdf", category: "sublease", status: null, publicId: "pub-x2071-d3", leaseDocumentDate: null, uploadedAt: "2025-12-02" }, // undated, no status
      { id: "x2071-d4", filename: "Aldervale estoppel.pdf", category: "estoppel", status: "invalid", publicId: null, leaseDocumentDate: "13/45/2025", uploadedAt: "2025-12-03" }, // unparseable date, no action menu
      { id: "x2071-d5", filename: "Aldervale commencement letter.pdf", category: "commencement_letter", status: "do_not_process", publicId: "pub-x2071-d5", leaseDocumentDate: "2/9/2026", uploadedAt: "2026-02-09" },
    ],
  },
  { // approval requested with a prior decline, Canada
    id: "DS-2072", tenant: "Lakehead Energy Services Ltd.", asset: "Two Union Square", country: "Canada", assignees: ["p2", "p3"], created: "2026-11-02", abstractId: "AB-X2072", canUpload: true,
    tasks: [
      { id: "111", status: "approval_requested", type: "original_lease", created: "2026-11-02", updated: "2026-12-12", abstractId: "AB-X2072", files: [fileOf("x2072-d1", "Lakehead Energy Services master lease.pdf", "original_lease", "2026-10-28")],
        comments: [abComment("c1", "The master lease abstract is ready for your review.", "2026-11-20T16:40"), vtsComment("c2", "p1", "Declined: the escalation rate on page 2 reads 3.0 percent in the lease.", "2026-11-21T09:10"), abComment("c3", "Corrected the escalation to 3.0 percent. Ready for your review.", "2026-12-12T15:05")],
        activity: [act("a1", "contact_assigned", "Dana Fox", ["p2", "p3"], "2026-11-02T09:00")] },
      { id: "112", status: "response_to_abg", type: "amendment", created: "2026-11-03", updated: "2026-12-05", nudged: "2026-12-01", abstractId: "AB-X2072", comments: [abComment("c1", QUESTION_SHORT(), "2026-11-10T10:15"), vtsComment("c2", "p2", "Uploaded the signed copy.", "2026-12-05T14:00")] },
    ],
  },
  { // view-only style set: completed, nothing left to change
    id: "DS-2073", tenant: "Fairbanks & Whitlock LLP", asset: "Salesforce Tower", country: "United States", assignees: ["p6", "p7"], created: "2026-08-12", abstractId: "AB-X2073",
    tasks: [
      { id: "113", status: "abstract_completed", type: "original_lease", created: "2026-08-12", updated: "2026-09-01", abstractId: "AB-X2073" },
      { id: "114", status: "abstract_completed", type: "snda", created: "2026-08-13", updated: "2026-09-02", abstractId: "AB-X2073" },
    ],
  },
  { // open question, no files, abstractor note only, no activity
    id: "DS-2074", tenant: "Brightwater Analytics", asset: "30 Hudson Yards", country: "United States", assignees: ["p4", "p5"], created: "2026-12-12",
    tasks: [{ id: "115", status: "question_to_client", type: "estoppel", created: "2026-12-12", updated: "2026-12-12", comments: [abComment("c1", "The estoppel names a different suite than the lease. Please confirm Suite 2210 is correct.", "2026-12-12T10:00")], activity: [] }],
  },
]
function QUESTION_SHORT() { return "The rent schedule lists two different step dates. Which one is correct?" }

function buildSeed(): AbstractionState {
  const base = buildAbstractionData()
  const names = new Map(USERS.map(u => [u.name, u]))
  const docSets: DocSetRecord[] = []
  const tasks: Task[] = []
  const profiles: Record<string, AbstractProfile> = {}

  for (const m of base.docSets) {
    const lease = LEASES.find(l => l.id === m.leaseId)
    const rec: DocSetRecord = { id: m.id, leaseId: m.leaseId, tenantId: tenantIdFor(m.tenant), tenantName: m.tenant, property: propRef(m.asset, m.country), assigneeIds: m.assigneeIds, createdOn: m.createdOn }
    docSets.push(rec)
    const own = base.tasks.filter(t => t.docSetId === m.id).map(t => convertSeedTask(t, m, names))
    tasks.push(...own)
    const abstractId = own.find(t => t.abstractId)?.abstractId
    if (abstractId && lease) profiles[abstractId] = profileFor(abstractId, rec, lease, profileDocsForLease(lease), `${lease.lastUpdate.slice(6)}-${lease.lastUpdate.slice(0, 2)}-${lease.lastUpdate.slice(3, 5)}`, true)
  }

  for (const e of EXTRA) {
    const rec: DocSetRecord = { id: e.id, leaseId: null, tenantId: tenantIdFor(e.tenant), tenantName: e.tenant, property: propRef(e.asset, e.country), assigneeIds: e.assignees, createdOn: e.created }
    docSets.push(rec)
    for (const t of e.tasks) {
      tasks.push({
        id: t.id, docSetId: e.id, status: t.status, documentType: t.type, abstractId: t.abstractId ?? null, createdOn: t.created, updatedOn: t.updated,
        files: t.files ?? [], comments: t.comments ?? [], activity: t.activity ?? [], lastNudgedAt: t.nudged ?? null,
      })
    }
    if (e.abstractId) {
      const docs = e.docs ?? e.tasks.flatMap(t => (t.files ?? []).map((f): ProfileDocument => ({ id: f.docId, filename: f.filename, category: f.category, status: "expert_verified", publicId: `pub-${f.docId}`, leaseDocumentDate: f.uploaded, uploadedAt: f.uploaded })))
      profiles[e.abstractId] = profileFor(e.abstractId, rec, undefined, docs, e.created, e.canUpload ?? true)
    }
  }

  const maxTask = Math.max(...tasks.map(t => Number(t.id)).filter(n => n < 10000))
  return {
    users: USERS, currentUserId: "p1", flags: { ...FLAGS_ALL_ON }, docSets, tasks, profiles,
    nextTaskNo: maxTask + 1, nextDocSetNo: 2075, nextSeq: 1000, failNext: null,
  }
}

/** Retail or non-office assets that the earlier prototype seed already used. Kept for id stability; UI may hide them. */
export const NON_OFFICE_ASSETS = ["Lakeshore Village", "Cedar Grove Power Center", "Harbor Square Mall", "Sunset Plaza"]

// ─── Store ────────────────────────────────────────────────────────────────────

let state: AbstractionState = buildSeed()
const listeners = new Set<() => void>()

/** Snapshot is replaced on every mutation, never mutated in place. */
export const getSnapshot = (): AbstractionState => state
export function subscribe(listener: () => void): () => void { listeners.add(listener); return () => { listeners.delete(listener) } }
function setState(next: AbstractionState) { state = next; listeners.forEach(l => l()) }
const update = (fn: (s: AbstractionState) => AbstractionState) => setState(fn(state))

/** Restore the seed (also clears an armed failure). */
export function resetStore() { setState(buildSeed()) }

/** Arm a one-shot failure for the next matching mutation or load. Pass null to disarm. */
export function simulateFailure(kind: FailureKind | null) { update(s => ({ ...s, failNext: kind })) }
export const setCurrentUser = (userId: string) => update(s => (s.users.some(u => u.id === userId) ? { ...s, currentUserId: userId } : s))
export const setFlags = (flags: Partial<FeatureFlags>) => update(s => ({ ...s, flags: { ...s.flags, ...flags } }))

const fail = (error: string): MutationResult<never> => ({ ok: false, error })
const FAIL_COPY: Record<string, string> = {
  approve: "We couldn't approve this task. Try again in a moment.",
  decline: "We couldn't decline this task. Try again in a moment.",
  comment: "We couldn't post your comment. Try again in a moment.",
  nudge: "We couldn't nudge assignees. Try again in a moment.",
  reassign: "We couldn't update assignees. Try again in a moment.",
  upload: UPLOAD_FAILED_COPY,
  export: "There was a problem emailing the report.",
}
const READ_ONLY = "You have view-only access."

/** Common guard: view-only users cannot change anything; an armed failure fires once and disarms. */
function guard(kind: FailureKind | null): MutationResult<never> | null {
  if (selectCurrentUser(state).role === "viewer") return fail(READ_ONLY)
  if (kind && state.failNext === kind) { setState({ ...state, failNext: null }); return fail(FAIL_COPY[kind] ?? "Something went wrong.") }
  return null
}
const nowIso = () => `${TODAY}T09:30` // mock clock, same as the prototype
const patchTask = (id: string, fn: (t: Task) => Task) => update(s => ({ ...s, tasks: s.tasks.map(t => (t.id === id ? fn(t) : t)) }))
const findTask = (id: string) => state.tasks.find(t => t.id === id)
const nextSeqId = (prefix: string) => { const n = state.nextSeq; state = { ...state, nextSeq: n + 1 }; return `${prefix}-n${n}` }
const touch = (t: Task): Task => ({ ...t, updatedOn: TODAY })

export interface NewTaskInput { docSetId: string; documentType: string; status?: TaskStatus; createdOn?: string }
export function createTask(input: NewTaskInput): MutationResult<string> {
  const g = guard(null); if (g) return g
  if (!state.docSets.some(d => d.id === input.docSetId)) return fail("Doc set not found.")
  const id = String(state.nextTaskNo)
  const task: Task = { id, docSetId: input.docSetId, status: input.status ?? "submitted", documentType: input.documentType, abstractId: null, createdOn: input.createdOn ?? TODAY, updatedOn: TODAY, files: [], comments: [], activity: [], lastNudgedAt: null }
  update(s => ({ ...s, tasks: [...s.tasks, task], nextTaskNo: s.nextTaskNo + 1 }))
  return { ok: true, value: id }
}
export type TaskPatch = Partial<Pick<Task, "status" | "documentType" | "createdOn" | "updatedOn" | "abstractId">>
export function updateTask(id: string, patch: TaskPatch): MutationResult {
  const g = guard(null); if (g) return g
  if (!findTask(id)) return fail("Task not found.")
  patchTask(id, t => ({ ...t, updatedOn: TODAY, ...patch }))
  return { ok: true, value: undefined }
}
export function deleteTask(id: string): MutationResult {
  const g = guard(null); if (g) return g
  if (!findTask(id)) return fail("Task not found.")
  update(s => ({ ...s, tasks: s.tasks.filter(t => t.id !== id) }))
  return { ok: true, value: undefined }
}
/** Bulk: ids that do not exist are skipped and reported. */
export function bulkUpdateTaskStatus(ids: string[], status: TaskStatus): MutationResult<{ updated: number; skipped: string[] }> {
  const g = guard(null); if (g) return g
  const known = new Set(state.tasks.map(t => t.id))
  const skipped = ids.filter(i => !known.has(i))
  const hit = new Set(ids.filter(i => known.has(i)))
  update(s => ({ ...s, tasks: s.tasks.map(t => (hit.has(t.id) ? { ...touch(t), status } : t)) }))
  return { ok: true, value: { updated: hit.size, skipped } }
}
export function bulkDeleteTasks(ids: string[]): MutationResult<{ deleted: number }> {
  const g = guard(null); if (g) return g
  const hit = new Set(ids)
  const deleted = state.tasks.filter(t => hit.has(t.id)).length
  update(s => ({ ...s, tasks: s.tasks.filter(t => !hit.has(t.id)) }))
  return { ok: true, value: { deleted } }
}

export interface NewDocSetInput { tenantName: string | null; propertyName: string; country: string | null; assigneeIds?: string[] }
export function createDocSet(input: NewDocSetInput): MutationResult<string> {
  const g = guard(null); if (g) return g
  const id = `DS-${state.nextDocSetNo}`
  const rec: DocSetRecord = { id, leaseId: null, tenantId: tenantIdFor(input.tenantName), tenantName: input.tenantName, property: propRef(input.propertyName, input.country), assigneeIds: input.assigneeIds ?? [], createdOn: TODAY }
  update(s => ({ ...s, docSets: [...s.docSets, rec], nextDocSetNo: s.nextDocSetNo + 1 }))
  return { ok: true, value: id }
}
export function updateDocSet(id: string, patch: Partial<Pick<DocSetRecord, "tenantName" | "assigneeIds" | "property">>): MutationResult {
  const g = guard(null); if (g) return g
  if (!state.docSets.some(d => d.id === id)) return fail("Doc set not found.")
  update(s => ({ ...s, docSets: s.docSets.map(d => (d.id === id ? { ...d, ...patch, tenantId: patch.tenantName !== undefined ? tenantIdFor(patch.tenantName) : d.tenantId } : d)) }))
  return { ok: true, value: undefined }
}
/** Deleting a doc set deletes its tasks. */
export function deleteDocSet(id: string): MutationResult<{ tasksDeleted: number }> {
  const g = guard(null); if (g) return g
  if (!state.docSets.some(d => d.id === id)) return fail("Doc set not found.")
  const tasksDeleted = state.tasks.filter(t => t.docSetId === id).length
  update(s => ({ ...s, docSets: s.docSets.filter(d => d.id !== id), tasks: s.tasks.filter(t => t.docSetId !== id) }))
  return { ok: true, value: { tasksDeleted } }
}

export function approveTask(id: string): MutationResult {
  const g = guard("approve"); if (g) return g
  const t = findTask(id)
  if (!t || !canApprove(t.status, "editor")) return fail("This task is not waiting for approval.")
  patchTask(id, x => ({ ...touch(x), status: "abstract_completed" })) // legacy has no activity type for approval
  return { ok: true, value: undefined, message: "Task approved and marked as completed." }
}
/** Decline needs a non-empty trimmed reason. The reason is stored as a VTS comment and the task goes back to work in progress. */
export function declineTask(id: string, reason: string): MutationResult {
  const g = guard("decline"); if (g) return g
  const body = reason.trim()
  if (!body) return fail("Enter a reason for declining.")
  const t = findTask(id)
  if (!t || t.status !== "approval_requested") return fail("This task is not waiting for approval.")
  const me = selectCurrentUser(state)
  patchTask(id, x => ({ ...touch(x), status: "work_in_progress", comments: [...x.comments, vtsComment(nextSeqId("c"), me.id, body, nowIso())] }))
  return { ok: true, value: undefined, message: "Task sent back to the abstractor." }
}
export function addComment(id: string, rawBody: string): MutationResult {
  const g = guard("comment"); if (g) return g
  const body = rawBody.trim()
  const t = findTask(id)
  if (!t) return fail("Task not found.")
  if (!body) return fail("Comment is empty.")
  if (!canComment(t.status, "editor")) return fail(COMMENTS_CLOSED_COPY)
  const me = selectCurrentUser(state)
  patchTask(id, x => ({ ...touch(x), comments: [...x.comments, vtsComment(nextSeqId("c"), me.id, body, nowIso())] }))
  return { ok: true, value: undefined } // no toast
}
export function nudgeAssignees(id: string): MutationResult {
  const g = guard("nudge"); if (g) return g
  const t = findTask(id)
  const d = t && state.docSets.find(x => x.id === t.docSetId)
  if (!t || !d) return fail("Task not found.")
  const assignees = d.assigneeIds.map(userById)
  if (!canShowNudge(t.status, assignees.map(u => ({ id: u.id, name: u.name, photo: null })))) return fail("Nothing to nudge.")
  const me = selectCurrentUser(state)
  patchTask(id, x => ({ ...touch(x), lastNudgedAt: TODAY, activity: [...x.activity, act(nextSeqId("a"), "nudge", me.name, d.assigneeIds, nowIso())] }))
  return { ok: true, value: undefined, message: "Assignees nudged." }
}
/** Reassign applies to every task in the doc set and needs at least one assignee. Completed sets are guarded. */
export function reassignDocSet(docSetId: string, userIds: string[]): MutationResult<{ added: string[]; removed: string[] }> {
  const g = guard("reassign"); if (g) return g
  const d = state.docSets.find(x => x.id === docSetId)
  if (!d) return fail("Doc set not found.")
  if (!userIds.length) return fail("Select at least one assignee to continue")
  const own = state.tasks.filter(t => t.docSetId === docSetId)
  if (isDocSetCompleted(own)) return fail("Assignees can't be changed on a completed task.")
  const added = userIds.filter(u => !d.assigneeIds.includes(u)).map(u => userById(u)?.name ?? u)
  const removed = d.assigneeIds.filter(u => !userIds.includes(u)).map(u => userById(u)?.name ?? u)
  const me = selectCurrentUser(state)
  update(s => ({
    ...s,
    docSets: s.docSets.map(x => (x.id === docSetId ? { ...x, assigneeIds: userIds } : x)),
    tasks: s.tasks.map(t => (t.docSetId === docSetId ? { ...touch(t), activity: [...t.activity, act(nextSeqId("a"), "contact_assigned", me.name, userIds, nowIso())] } : t)),
  }))
  return { ok: true, value: { added, removed }, message: reassignMessage(added, removed) }
}

export interface UploadedFileInput { filename: string; category: string }
/** Drawer upload: attaches files to the task, moves it to responded, records an activity entry. */
export function uploadTaskDocuments(taskId: string, files: UploadedFileInput[]): MutationResult {
  const g = guard("upload"); if (g) return g
  const t = findTask(taskId)
  if (!t) return fail("Task not found.")
  if (!files.length) return fail(UPLOAD_FAILED_COPY)
  const me = selectCurrentUser(state)
  const added: TaskFile[] = files.map(f => ({ id: nextSeqId("f"), docId: nextSeqId("doc"), filename: f.filename, category: f.category, uploaded: TODAY }))
  patchTask(taskId, x => ({
    ...touch(x), status: "response_to_abg", files: [...x.files, ...added],
    activity: [...x.activity, act(nextSeqId("a"), "document_attached", me.name, [], nowIso(), added.map(a => ({ publicId: a.docId, filename: a.filename, documentType: a.category })))],
  }))
  return { ok: true, value: undefined, message: taskUploadSuccessMessage(taskId) }
}
/** Documents tab upload: adds vault documents to the abstract profile and bumps modified date. Needs canUpload. */
export function uploadProfileDocuments(abstractId: string, files: UploadedFileInput[]): MutationResult<{ count: number }> {
  const g = guard("upload"); if (g) return g
  const p = state.profiles[abstractId]
  if (!p) return fail("Unable to load abstract data.")
  if (!p.canUpload) return fail(READ_ONLY)
  if (!files.length) return fail(UPLOAD_FAILED_COPY)
  const docs: ProfileDocument[] = files.map(f => { const id = nextSeqId("doc"); return { id, filename: f.filename, category: f.category, status: "processing", publicId: `pub-${id}`, leaseDocumentDate: null, uploadedAt: TODAY } })
  update(s => ({ ...s, profiles: { ...s.profiles, [abstractId]: { ...p, documents: [...p.documents, ...docs], modifiedAt: TODAY } } }))
  return { ok: true, value: { count: docs.length }, message: uploadSuccessMessage(docs.length, p.tenant.name || "this tenant") }
}

/** Sample values that exercise every branch of formatFieldValue. */
export const FORMAT_FIELD_SAMPLES: { value: string | number | boolean | null; type: FieldValueType; currency?: string; areaUnit?: "sf" | "sm" }[] = [
  { value: "Willow Street", type: "text" },
  { value: "1,250,000.5", type: "currency" },
  { value: "980000", type: "currency", currency: "C$" },
  { value: "12", type: "currency", currency: "Canadian dollar" },
  { value: "n/a", type: "currency" }, // NaN: raw
  { value: -4500, type: "currency", currency: "\u20ac" }, // negative
  { value: "2.5", type: "percentage" },
  { value: "TBD", type: "percentage" },
  { value: "Y", type: "boolean" },
  { value: "no", type: "boolean" },
  { value: "117,000", type: "area" },
  { value: 10868, type: "area", areaUnit: "sm" },
  { value: "2030-06-30", type: "date" },
  { value: "2030-06-30T14:00:00Z", type: "datetime" },
  { value: 42, type: "number" },
  { value: null, type: "text" },
  { value: "", type: "currency" },
]
