// Doc vault mock data layer: typed entities, legacy enums and label maps, seed records, an in-memory
// store and the pure helpers the page and the verification agents share.
// Source of truth for shapes and rules: the legacy Doc vault behavior (DOC-D-*, DOC-S-*, DOC-F-*).
// Every record, name, size and date here is MOCK data. Nothing is real market or tenant data.
// No React, no UI components. The store works with React.useSyncExternalStore(subscribe, getSnapshot).

import type { ViewerDocStatus } from "@/lib/abstract-data"
import { TENANT_LOGO } from "@/lib/tenant-data"

// ─── Enums and label maps (exact legacy values) ───────────────────────────────

export type DocumentStatus = ViewerDocStatus // "processing" | "expert_verified" | "do_not_process" | "invalid"
export const DOCUMENT_STATUSES: readonly DocumentStatus[] = ["processing", "expert_verified", "do_not_process", "invalid"]
export type StatusTone = "attention" | "success" | "neutral" | "critical"

export const DOCUMENT_STATUS_LABEL: Record<DocumentStatus, string> = {
  processing: "Processing",
  expert_verified: "Expert verified",
  do_not_process: "Out of scope",
  invalid: "Invalid",
}
export const DOCUMENT_STATUS_TONE: Record<DocumentStatus, StatusTone> = {
  processing: "attention", expert_verified: "success", do_not_process: "neutral", invalid: "critical",
}
export const DOCUMENT_STATUS_TIP: Record<DocumentStatus, string> = {
  processing: "The abstraction of this document is currently being processed.",
  expert_verified: "The abstraction of this document has been verified by an expert.",
  do_not_process: "This document type isn\u2019t currently supported for abstraction",
  invalid: "This document could not be processed for abstraction.",
}
/** Shown for a missing status. The legacy em dash is replaced by a hyphen. */
export const MISSING_VALUE = "-"
export const OUT_OF_SCOPE_OVERRIDE_TIP = "This document type is non-abstractable and has not been sent for review."
export const SET_STATUS_LABEL = { processing: "Processing", expert_verified: "Expert verified" } as const
export const SET_STATUS_TIP = {
  processing: "There are documents related to this tenancy with abstraction in progress. If any documents have been abstracted, you can see the current state of this lease abstract.",
  expert_verified: "All documents related to this tenancy are abstracted and verified.",
} as const

export const TENANT_CATEGORY_KEYS = [
  "original_lease", "construction_work_agreement", "security_deposit", "amendment", "exhibit", "retail_sales", "commencement_letter",
  "sublease", "encumbrance_notice", "commission_agreement", "snda", "other", "estoppel", "telecom_antenna", "license_agreement",
] as const
export type TenantCategoryKey = (typeof TENANT_CATEGORY_KEYS)[number]
export const TENANT_CATEGORY_LABEL: Record<TenantCategoryKey, string> = {
  original_lease: "Master lease", construction_work_agreement: "Construction work agreement", security_deposit: "Security deposit / LOC",
  amendment: "Amendment", exhibit: "Exhibit", retail_sales: "Retail sales", commencement_letter: "Commencement letter", sublease: "Sublease",
  encumbrance_notice: "Encumbrance notice", commission_agreement: "Commission agreement", snda: "SNDA", other: "Other", estoppel: "Estoppel",
  telecom_antenna: "Telecom antenna", license_agreement: "License agreement",
}
export const BUILDING_CATEGORY_KEYS = [
  "loan_document", "maintenance_agreement", "service_agreement", "marketing_document", "building_specs", "brokerage_agreement",
  "floor_plan", "insurance", "financial_model", "rent_roll", "other",
] as const
export type BuildingCategoryKey = (typeof BUILDING_CATEGORY_KEYS)[number]
export const BUILDING_CATEGORY_LABEL: Record<BuildingCategoryKey, string> = {
  loan_document: "Loan document", maintenance_agreement: "Maintenance agreement", service_agreement: "Service agreement",
  marketing_document: "Marketing document", building_specs: "Building specs", brokerage_agreement: "Brokerage agreement",
  floor_plan: "Floor plan", insurance: "Insurance", financial_model: "Financial model", rent_roll: "Rent roll", other: "Other",
}
/** Upload dropdown order (legacy key order). */
export const TENANT_CATEGORY_OPTIONS: readonly string[] = TENANT_CATEGORY_KEYS.map(k => TENANT_CATEGORY_LABEL[k])
export const BUILDING_CATEGORY_OPTIONS: readonly string[] = BUILDING_CATEGORY_KEYS.map(k => BUILDING_CATEGORY_LABEL[k])
/** Prototype filter and table order (A to Z, master lease first via categoryRank). Same labels as the page's lists. */
export const TENANT_CATEGORIES: readonly string[] = [...TENANT_CATEGORY_OPTIONS].sort((a, b) => a.localeCompare(b))
export const BUILDING_CATEGORIES: readonly string[] = [...BUILDING_CATEGORY_OPTIONS].sort((a, b) => a.localeCompare(b))
export const ALL_CATEGORIES: readonly string[] = Array.from(new Set([...TENANT_CATEGORIES, ...BUILDING_CATEGORIES]))

export type DocScope = "tenant" | "building"
export const SCOPE_LABEL: Record<DocScope, string> = { tenant: "Tenant documents", building: "Building documents" }
export type UploadScope = "tenant_documents" | "building_documents"
export const UPLOAD_SCOPE_TO_SCOPE: Record<UploadScope, DocScope> = { tenant_documents: "tenant", building_documents: "building" }
export type UploadFileStatus = "pending" | "uploading" | "success" | "error"
export type TenantUploadMode = "single" | "multiple"
export type VaultTab = "tenant_documents" | "building_documents"
export type InitialLoadState = "pending" | "has_documents" | "empty"
export type ProfileLoad = "ready" | "loading" | "error"

/** Abstracted categories: only leases and amendments get an abstract. */
export const ABSTRACT_CATEGORIES: readonly string[] = ["Master lease", "Amendment"]
/** Categories the out-of-scope flag (lme.out-of-scope-document-status) rewrites when status is missing or processing. */
export const OUT_OF_SCOPE_CATEGORIES: readonly string[] = ["Sublease", "Commission agreement", "Other"]

export const UPLOAD_LIMITS = { maxFiles: 5, maxTenants: 3, maxFileMb: 50, maxRetries: 3, retryDelaysMs: [1000, 2000, 3000] } as const
export const UPLOAD_STAGES = [
  { label: "Uploading documents", ms: 1000, percent: 20 },
  { label: "Starting document processing", ms: 1500, percent: 60 },
  { label: "Finalizing upload", ms: 0, percent: 99 },
] as const
export const PAGE_SIZE_OPTIONS = { assetList: [10, 25, 50], table: [10, 25, 100] } as const
export const SEARCH_DEBOUNCE_MS = 500
export const TENANT_SEARCH_DEBOUNCE_MS = 300
export const SPACE_NAMES_COLLAPSE_AT = 12
export const MOCK_TODAY = "2026-12-22"

// ─── Entities ─────────────────────────────────────────────────────────────────

export interface AssetPhoto { url?: string; medium?: { url?: string } }

/** List row (DOC-D-001) plus the profile flags (DOC-D-005) and mock-only scenario switches. */
export interface VaultAsset {
  id: string
  itemId: string
  labelOne: string | null // building name; null falls back to labelOneFallback
  labelOneFallback: string // street address
  labelTwo: string | null // "{city}, {state}" or null
  cityName: string
  collectionId: string // "" when the asset is not in an office park
  collectionLabel: string | null
  photo?: AssetPhoto
  selectedAssetPhoto?: { url?: string }
  docVaultEnabled: boolean
  docVaultCanUpload: boolean
  /** Mock only: drives the profile loading and error states (DOC-S-006, DOC-S-008). */
  profileLoad: ProfileLoad
  /** Mock only: pins the abstract count (null, 0, negative, huge). Undefined means derive it from the documents. */
  documentCountOverride?: number | null
}
export interface VaultAssetRow extends VaultAsset { documentCount: number | null }

/** A tenant document group (DOC-D-004). Several groups can share one tenantId (two document sets). */
export interface TenantGroupMeta {
  id: string // abstract uuid or "tenant-<tenantId>"
  assetId: string
  tenantId: number
  name: string
  logoUrl?: string
  spaceNames: string[]
  abstractId?: string
}

export interface VaultDoc {
  id: string
  assetId: string
  filename: string | null
  scope: DocScope
  groupId?: string // tenant documents only
  tenant?: string
  tenantId?: number
  spaces?: string // joined space names, kept for the existing table column
  category: string // display label; may fall outside the enums (edge case)
  status?: DocumentStatus
  abstractId?: string
  publicId: string | null // null disables view, download and the tenant menu (DOC-S-018)
  uploaded: string | null // ISO date
  modified: string | null
  uploadedBy: string
  size: string
  sizeBytes: number
}

export interface TenantDocumentGroup extends TenantGroupMeta { documents: VaultDoc[] }

// Upload wizard
export interface UploadTenant {
  id: number | null
  globalTenantId: number | null
  capIqId: string | null
  name: string
  customTenantName?: string
  logoUrl?: string
  industry?: string
}
export interface UploadFile { id: string; name: string; size: number; category: string | null; status: UploadFileStatus; progress: number; error?: string }
export interface UploadDraft { id: string; scope: UploadScope; tenant: UploadTenant | null; files: UploadFile[]; edit: boolean }

export interface VaultTenantResult { id: number; name: string; globalTenantId: number; capIqId: string | null; logoUrl?: string; industryId: number; industry: string; source: "vault" }
export interface CapIqTenantResult { name: string; capIqId: string; alternateNames: string[]; city: string; state: string; ultimateParentName: string; score: number; rank: number; industry: string; source: "cap_iq" }
export interface TenantSearchResponse { vaultTenants: VaultTenantResult[]; capIqTenants: CapIqTenantResult[]; allowCreate: boolean }

// ─── Formatting rules ─────────────────────────────────────────────────────────

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
/** "MMM D, YYYY" from an ISO date without timezone drift; missing gives the hyphen placeholder. */
export function formatDocDate(iso: string | null | undefined): string {
  if (!iso) return MISSING_VALUE
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return MISSING_VALUE
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`
}
/** "4.2 MB" / "640 KB" from bytes. */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}
export function parseSizeString(size: string): number {
  const m = /^([\d.]+)\s*(KB|MB|GB)$/i.exec(size.trim())
  if (!m) return 0
  const mult = { KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 }[m[2].toUpperCase() as "KB" | "MB" | "GB"]
  return Math.round(parseFloat(m[1]) * mult)
}
/** Counts print raw, no thousands separators (DOC-S-020). */
export const abstractCountText = (count: number | null | undefined) => plural(count ?? 0, "abstract")
export const parkCountText = (n: number) => plural(n, "asset")
export const docCountText = (n: number) => (n === 0 ? "No documents" : n === 1 ? "1 Document" : `${n} Documents`)
export function spaceNamesText(names: string[]): string {
  if (names.length >= SPACE_NAMES_COLLAPSE_AT) return `${names.slice(0, 10).join(", ")}, and ${names.length - 10} more`
  return names.join(", ")
}
export const tenantSubtitle = (g: Pick<TenantDocumentGroup, "spaceNames" | "documents">) =>
  [spaceNamesText(g.spaceNames), docCountText(g.documents.length)].filter(Boolean).join(" \u00b7 ")
export const tenantInitial = (name: string) => name.charAt(0).toUpperCase()
export const assetTitle = (a: Pick<VaultAsset, "labelOne" | "labelOneFallback">) => a.labelOne || a.labelOneFallback
export function assetAddress(a: Pick<VaultAsset, "labelOne" | "labelOneFallback" | "labelTwo">): string {
  const street = a.labelOneFallback || a.labelOne || ""
  const city = a.labelTwo ?? ""
  return street && city ? `${street}, ${city}` : street || city
}
/** selected_asset_photo > photo.medium > photo; undefined means the office park icon tile. */
export const assetPhotoUrl = (a: Pick<VaultAsset, "photo" | "selectedAssetPhoto">) => a.selectedAssetPhoto?.url || a.photo?.medium?.url || a.photo?.url || undefined
export const docFilename = (d: Pick<VaultDoc, "filename">) => d.filename || MISSING_VALUE
export const categoryLabel = (d: Pick<VaultDoc, "category">) => d.category || MISSING_VALUE
/** "Whole building" for building docs and tenant docs without spaces. */
export const docSpaces = (d: Pick<VaultDoc, "spaces">) => d.spaces || "Whole building"

// ─── Status derivation (DOC-D-003, 008, 009, 010) ─────────────────────────────

export interface DisplayStatus { kind: DocumentStatus | "missing"; label: string; tone: StatusTone | null; tip: string | null }
export function displayStatus(doc: Pick<VaultDoc, "status" | "category">, opts: { outOfScopeFlag?: boolean } = {}): DisplayStatus {
  const { status } = doc
  if (opts.outOfScopeFlag && OUT_OF_SCOPE_CATEGORIES.includes(doc.category || "Other") && (!status || status === "processing"))
    return { kind: "do_not_process", label: DOCUMENT_STATUS_LABEL.do_not_process, tone: "neutral", tip: OUT_OF_SCOPE_OVERRIDE_TIP }
  if (!status) return { kind: "missing", label: MISSING_VALUE, tone: null, tip: null }
  return { kind: status, label: DOCUMENT_STATUS_LABEL[status], tone: DOCUMENT_STATUS_TONE[status], tip: DOCUMENT_STATUS_TIP[status] }
}
/** Document set status: out of scope ignored; any processing wins; all verified; otherwise none. */
export function docSetStatus(docs: Pick<VaultDoc, "status">[]): "processing" | "expert_verified" | null {
  if (docs.length === 0) return null
  const inScope = docs.filter(d => d.status !== "do_not_process")
  if (inScope.length === 0) return null
  if (inScope.some(d => d.status === "processing")) return "processing"
  if (inScope.every(d => d.status === "expert_verified")) return "expert_verified"
  return null
}
/** View abstract is enabled when some document has an abstract id; the target is the most recently uploaded one. */
export function mostRecentAbstractDoc(docs: VaultDoc[]): VaultDoc | undefined {
  return [...docs].sort((a, b) => (b.uploaded ?? "").localeCompare(a.uploaded ?? "")).find(d => d.abstractId)
}
/** Prototype rule: all documents share one tenant and at least one is a lease or amendment. */
export function abstractEligible(docs: Pick<VaultDoc, "tenant" | "category">[]): boolean {
  const tenant = docs[0]?.tenant
  return !!tenant && docs.every(d => d.tenant === tenant) && docs.some(d => ABSTRACT_CATEGORIES.includes(d.category))
}

// ─── Categories, grouping and sorting ─────────────────────────────────────────

const categoryRank = (c: string) => (c === "Master lease" ? "" : c)
/** Master lease first, then A to Z by label. */
export const compareCategory = (a: string, b: string) => categoryRank(a).localeCompare(categoryRank(b))
export function groupByCategory(docs: VaultDoc[]): { category: string; docs: VaultDoc[] }[] {
  const map = new Map<string, VaultDoc[]>()
  for (const d of docs) {
    const key = d.category || "Other" // missing category becomes other
    map.set(key, [...(map.get(key) ?? []), d])
  }
  return [...map.entries()].sort(([a], [b]) => compareCategory(a, b)).map(([category, list]) => ({ category, docs: list }))
}
export type DocSortKey = "tenant" | "category" | "filename" | "uploaded" | "modified" | "status" | "size"
export function sortDocs(docs: VaultDoc[], key: DocSortKey, desc = false): VaultDoc[] {
  const dir = desc ? -1 : 1
  const val = (d: VaultDoc): string | number =>
    key === "tenant" ? d.tenant ?? "" : key === "filename" ? (d.filename ?? "").toLowerCase() : key === "size" ? d.sizeBytes
      : key === "status" ? d.status ?? "" : key === "category" ? d.category : d[key] ?? ""
  return [...docs].sort((a, b) => {
    const [x, y] = [val(a), val(b)]
    const c = typeof x === "number" && typeof y === "number" ? x - y : key === "category" ? compareCategory(a.category, b.category) : String(x).localeCompare(String(y))
    return (c || (key === "tenant" ? compareCategory(a.category, b.category) : 0)) * dir
  })
}
/** Tenant groups sorted by lowercase display name then group id (server order). */
export const sortGroups = (groups: TenantDocumentGroup[]) =>
  [...groups].sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.id.localeCompare(b.id))
export function buildTenantGroups(metas: TenantGroupMeta[], docs: VaultDoc[]): TenantDocumentGroup[] {
  return sortGroups(metas.map(m => ({ ...m, documents: docs.filter(d => d.scope === "tenant" && d.groupId === m.id) })))
}

// ─── Search (DOC-D-044) ───────────────────────────────────────────────────────

const STRIP = /['?\\:&()!|<-]/g
const tokens = (s: string) => s.toLowerCase().replace(STRIP, " ").split(/[\s_.,/+-]+/).filter(Boolean)
/** Query terms: special characters stripped; optionally drop standalone "and", "&", "+" (regular-search-optimization flag). */
export function searchTerms(query: string, dropFillers = false): string[] {
  const raw = query.trim().toLowerCase().replace(/[+&]/g, m => (dropFillers ? " " : m)).replace(STRIP, " ").split(/\s+/).filter(Boolean)
  return dropFillers ? raw.filter(t => t !== "and") : raw
}
/** Index text per document: public id, category label, tenant name, filename and its tokens of 2 or more characters. */
function docIndex(d: VaultDoc): string[] {
  const name = d.filename ?? ""
  return [...tokens(d.publicId ?? ""), ...tokens(d.category), ...tokens(d.tenant ?? ""), ...tokens(name), ...name.toLowerCase().split(/[_\-.\s]+/).filter(t => t.length >= 2)]
}
/** Prefix terms AND-joined: every term must prefix some indexed word. */
export function docMatchesQuery(d: VaultDoc, query: string, dropFillers = false): boolean {
  const terms = searchTerms(query, dropFillers)
  if (terms.length === 0) return true
  const index = docIndex(d)
  return terms.every(t => index.some(w => w.startsWith(t)))
}
export const searchDocs = (docs: VaultDoc[], query: string, dropFillers = false) => docs.filter(d => docMatchesQuery(d, query, dropFillers))

// ─── Filters (DOC-P-012): AND across keys, OR within a key ────────────────────

export type FilterKey = "type" | "tenant" | "category" | "status"
export type DocFilters = Partial<Record<FilterKey, string[]>>
export function applyDocFilters(docs: VaultDoc[], filters: DocFilters): VaultDoc[] {
  const pass = (key: FilterKey, value: string) => {
    const sel = filters[key]
    return !sel || sel.length === 0 || sel.includes(value)
  }
  return docs.filter(d => pass("type", d.scope) && pass("tenant", d.tenant ?? "") && pass("category", d.category) && pass("status", d.status ?? ""))
}
export interface FilterOption { value: string; label: string }
export function filterOptions(docs: VaultDoc[]): Record<FilterKey, FilterOption[]> {
  const tenants = Array.from(new Set(docs.filter(d => d.scope === "tenant").map(d => d.tenant ?? ""))).filter(Boolean).sort((a, b) => a.localeCompare(b))
  const count = (s: DocScope) => docs.filter(d => d.scope === s).length
  return {
    type: [{ value: "tenant", label: `${SCOPE_LABEL.tenant} (${count("tenant")})` }, { value: "building", label: `${SCOPE_LABEL.building} (${count("building")})` }],
    tenant: tenants.map(t => ({ value: t, label: t })),
    category: ALL_CATEGORIES.map(c => ({ value: c, label: c })),
    status: DOCUMENT_STATUSES.map(s => ({ value: s, label: DOCUMENT_STATUS_LABEL[s] })),
  }
}

// ─── Profile gating and tabs (DOC-F-006, 007, 010, DOC-P-040) ─────────────────

export type ProfileGate = "assets_loading" | "not_enabled" | "pending" | "load_error" | "no_documents" | "working"
export function profileGate(i: { assetsLoaded: boolean; asset?: Pick<VaultAsset, "docVaultEnabled"> | null; initialLoadState: InitialLoadState; isLoading: boolean; hasError: boolean; totalCount: number; hasSearch: boolean }): ProfileGate {
  if (!i.assetsLoaded) return "assets_loading"
  if (!i.asset || !i.asset.docVaultEnabled) return "not_enabled"
  if (i.initialLoadState === "pending") return !i.isLoading && i.hasError ? "load_error" : "pending"
  if (i.initialLoadState === "empty" && i.totalCount === 0 && !i.hasSearch) return "no_documents"
  return "working"
}
/** has_documents is sticky once total > 0; an error keeps pending; a zero-result search never reverts to empty. */
export function nextInitialLoadState(prev: InitialLoadState, i: { isLoading: boolean; hasError: boolean; totalCount: number }): InitialLoadState {
  if (i.isLoading) return prev
  if (prev === "has_documents") return prev
  if (i.totalCount > 0) return "has_documents"
  if (prev === "pending" && !i.hasError) return "empty"
  return prev
}
export type TabContentState = "loading" | "no_results" | "empty_tenant" | "empty_building" | "content"
export function tabContentState(tab: VaultTab, i: { isLoading: boolean; count: number; hasSearch: boolean }): TabContentState {
  if (i.isLoading) return "loading"
  if (i.count > 0) return "content"
  if (i.hasSearch) return "no_results"
  return tab === "tenant_documents" ? "empty_tenant" : "empty_building"
}
/** Prototype table empty-state precedence (DOC-P-040). */
export function prototypeBody(i: { enabled: boolean; totalDocs: number; typeFilter?: string[]; searching: boolean; buildingDocs: number }): "not_enabled" | "no_documents" | "building_empty" | "table" {
  if (!i.enabled) return "not_enabled"
  if (i.totalDocs === 0) return "no_documents"
  const onlyBuilding = i.typeFilter?.length === 1 && i.typeFilter[0] === "building"
  return onlyBuilding && !i.searching && i.buildingDocs === 0 ? "building_empty" : "table"
}
export const tabCounts = (tenantGroups: TenantDocumentGroup[], buildingDocs: VaultDoc[]) => {
  const tenant = tenantGroups.reduce((n, g) => n + g.documents.length, 0)
  return { tenant, building: buildingDocs.length, total: tenant + buildingDocs.length }
}
export const tableEmptyMessage = (searching: boolean) => (searching ? "No documents match your search." : "No documents match these filters.")
/** Viewer document set: a tenant doc opens its group, a building doc opens all building docs. */
export const viewerDocsFor = (doc: VaultDoc, docs: VaultDoc[]) =>
  doc.scope === "building" ? docs.filter(d => d.scope === "building" && d.assetId === doc.assetId) : docs.filter(d => d.scope === "tenant" && d.groupId === doc.groupId)
/** Server count: building docs plus distinct abstract ids of tenant docs that are not out of scope or invalid. */
export function derivedDocumentCount(docs: VaultDoc[]): number {
  const building = docs.filter(d => d.scope === "building").length
  const abstracts = new Set(docs.filter(d => d.scope === "tenant" && d.abstractId && d.status !== "do_not_process" && d.status !== "invalid").map(d => d.abstractId))
  return building + abstracts.size
}

// ─── Asset list: search, sort, paginate, group into office parks (DOC-D-040 to 042, DOC-F-005) ───

export type AssetSortBy = "name" | "document_count"
export interface AssetListParams { keywords?: string; sortBy?: string; order?: string; page?: number; pageSize?: number; propertyIds?: string[]; officeParks?: string[] }
export interface AssetListResult { properties: VaultAssetRow[]; currentPage?: number; numPages?: number; totalCount?: number }
export const ASSET_SORT_OPTIONS = [
  { sortBy: "name", order: "asc", label: "A-Z", group: "Name" },
  { sortBy: "name", order: "desc", label: "Z-A", group: "Name" },
  { sortBy: "document_count", order: "asc", label: "Low to High", group: "Number of abstracts" },
  { sortBy: "document_count", order: "desc", label: "High to Low", group: "Number of abstracts" },
] as const
export const ASSET_LIST_DEFAULT_PAGE_SIZE = 10 // server default; the UI default is 25

const city = (a: VaultAsset) => a.labelTwo?.split(",")[1]?.trim() ?? ""
export function assetMatchesKeywords(a: VaultAssetRow, keywords: string): boolean {
  const term = keywords.trim().toLowerCase()
  if (!term) return true
  const hay = [a.labelOne, a.labelOneFallback, a.cityName, city(a)].map(s => (s ?? "").toLowerCase())
  return hay.some(h => h.includes(term)) || (/^\d+$/.test(term) && a.id === term)
}
const nameKey = (a: VaultAssetRow) => (assetTitle(a) || "").toLowerCase()
const parkKey = (a: VaultAssetRow) => (a.collectionId ? (a.collectionLabel ?? "") : assetTitle(a)).toLowerCase()
/** Name sort uses the park name for parks, children by own name in the same direction, id as tie-break. Invalid sort_by is name; order other than "desc" is asc. */
export function sortAssetRows(rows: VaultAssetRow[], sortBy?: string, order?: string): VaultAssetRow[] {
  const dir = order === "desc" ? -1 : 1
  if (sortBy === "document_count") {
    return [...rows].sort((a, b) => {
      if (a.documentCount == null || b.documentCount == null) {
        if (a.documentCount == null && b.documentCount == null) return nameKey(a).localeCompare(nameKey(b))
        return a.documentCount == null ? 1 : -1 // nulls last in both directions
      }
      return (a.documentCount - b.documentCount) * dir || nameKey(a).localeCompare(nameKey(b))
    })
  }
  return [...rows].sort((a, b) => (parkKey(a).localeCompare(parkKey(b)) || nameKey(a).localeCompare(nameKey(b)) || a.id.localeCompare(b.id)) * dir)
}
export function listAssets(rows: VaultAssetRow[], p: AssetListParams = {}): AssetListResult {
  let list = rows
  if (p.propertyIds?.length) list = list.filter(a => p.propertyIds!.includes(a.id))
  if (p.officeParks?.length) list = list.filter(a => p.officeParks!.includes(a.collectionId))
  if (p.keywords) list = list.filter(a => assetMatchesKeywords(a, p.keywords!))
  list = sortAssetRows(list, p.sortBy, p.order)
  if (p.page == null) return { properties: list }
  const size = p.pageSize ?? ASSET_LIST_DEFAULT_PAGE_SIZE
  const numPages = Math.max(1, Math.ceil(list.length / size))
  return { properties: list.slice((p.page - 1) * size, p.page * size), currentPage: p.page, numPages, totalCount: list.length }
}
export type AssetListItem = { type: "asset"; asset: VaultAssetRow } | { type: "office_park"; id: string; label: string; cityName: string | null; children: VaultAssetRow[] }
/** Folds shared collection ids into one park at the position of the first member; grouping is per page. */
export function groupIntoParks(properties: VaultAssetRow[]): AssetListItem[] {
  const items: AssetListItem[] = []
  const parks = new Map<string, Extract<AssetListItem, { type: "office_park" }>>()
  for (const a of properties) {
    if (!a.collectionId) { items.push({ type: "asset", asset: a }); continue }
    const existing = parks.get(a.collectionId)
    if (existing) { existing.children.push(a); continue }
    const park = { type: "office_park" as const, id: a.collectionId, label: a.collectionLabel ?? "", cityName: a.cityName || null, children: [a] }
    parks.set(a.collectionId, park)
    items.push(park)
  }
  return items
}
export type AssetListBody = "error" | "loading" | "empty" | "empty_search" | "list"
export function assetListBody(i: { hasError: boolean; isLoading: boolean; hasData: boolean; count: number; keywords: string }): AssetListBody {
  if (i.hasError) return "error"
  if (i.isLoading && !i.hasData) return "loading"
  if (i.count === 0) return i.keywords ? "empty_search" : "empty" // un-trimmed truthiness, whitespace-only counts as a search
  return "list"
}

// ─── Upload rules (DOC-F-024, 028, 031, DOC-D-012) ────────────────────────────

export interface IncomingFile { name: string; size: number; type?: string; headerValid?: boolean }
/** First failing rule wins: type, size, header. Null means accepted. The legacy size string has no space ("50MB"). */
export function validateUploadFile(f: IncomingFile): string | null {
  const isPdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name)
  if (!isPdf) return `${f.name} is not a supported file type.`
  if (f.size > UPLOAD_LIMITS.maxFileMb * 1024 * 1024) return `${f.name} is too large. Maximum size is ${UPLOAD_LIMITS.maxFileMb}MB.`
  if (f.headerValid === false) return `${f.name} appears to be corrupted or invalid.`
  return null
}
/** Splits incoming files into accepted and overflow given the files already in the draft. */
export function takeFiles<T>(existingCount: number, incoming: T[]): { accepted: T[]; overflow: T[] } {
  const room = Math.max(0, UPLOAD_LIMITS.maxFiles - existingCount)
  return { accepted: incoming.slice(0, room), overflow: incoming.slice(room) }
}
export const overflowNotice = (names: string[]) =>
  `You can upload up to ${UPLOAD_LIMITS.maxFiles} files only. The following ${plural(names.length, "file")} ${names.length === 1 ? "was" : "were"} not added: ${names.slice(0, 5).join(", ")}`
export const tenantKey = (t: UploadTenant) => (t.id != null ? `id:${t.id}` : `custom:${(t.customTenantName ?? t.name).trim().toLowerCase()}`)
export const draftSubmittable = (d: UploadDraft) =>
  d.files.length > 0 && d.files.every(f => f.status === "success" && !!f.category) && (d.scope === "building_documents" || !!d.tenant)
/** Review is enabled when the active draft is submittable, or committed uploads exist and the active draft is empty. */
export function canReviewUpload(drafts: UploadDraft[], activeId: string): boolean {
  const active = drafts.find(d => d.id === activeId)
  if (!active) return false
  const committed = drafts.filter(d => d.id !== activeId && !d.edit && draftSubmittable(d))
  return draftSubmittable(active) || (committed.length > 0 && active.files.length === 0 && !active.tenant)
}
export const uploadHeaderTitle = (scope: UploadScope | null) =>
  scope === "tenant_documents" ? "Upload tenant documents" : scope === "building_documents" ? "Upload building documents" : "Upload tenant or building documents"
export const uploadSummaryHeading = (scope: UploadScope, tenants: number, docs: number) =>
  scope === "tenant_documents" ? `Upload summary: ${plural(tenants, "tenant")}` : `Upload summary: ${plural(docs, "document")}`
export const tenantPill = (name: string, docs: number) => `${name} ${docs === 1 ? "1 doc" : `${docs} docs`}`
/** "You've successfully uploaded 2 documents for Acme, 1 document for Beta". */
export function uploadSuccessMessage(parts: { tenant?: string; count: number }[]): string {
  return `You've successfully uploaded ${parts.map(p => (p.tenant ? `${plural(p.count, "document")} for ${p.tenant}` : plural(p.count, "document"))).join(", ")}`
}
export const NOTIFICATIONS = {
  deleteSuccess: "Document deleted successfully.",
  deleteError: "Failed to delete document. Please try again.",
  downloadError: "Download failed. Please try again.",
  uploadError: "Upload failed. Please try again.",
  editWarning: "Finish or clear the current tenant before editing another tenant.",
  retryFailure: "Failed to upload the following file(s):",
  listError: "Error loading assets. Please try again.",
  profileError: "Failed to load documents. Please try again.",
} as const
export const deleteConfirmText = (filename: string | null) => `Are you sure you want to delete "${filename ?? ""}"?`

// Tenant directory (mock) for the upload tenant selector. Vault tenants match by prefix, limit 20, deduped by global tenant.
const IND = { 1: "Financial services", 2: "Legal", 3: "Technology", 4: "Media and entertainment", 5: "Consulting", 6: "Healthcare" } as const
export const VAULT_TENANTS: readonly VaultTenantResult[] = [
  ["Blackstone Group", 1], ["Vantage Point Capital", 1], ["Amazon MGM Studios", 4], ["Sullivan & Cromwell", 2], ["Arthur & Brennan LLP", 2],
  ["Northgate Capital Management Partners International Holdings Group LLC", 1], ["Halvorsen Biomedical", 6], ["Quillfeather Studios", 4],
  ["Ostrander Whitlock LLP", 2], ["Meridian Freight Brokers", 5], ["Keystone Staffing Group", 5], ["Stratus Analytics", 3], ["Brightwater Advisory", 5],
].map(([name, ind], i) => ({ id: 101 + i, name: name as string, globalTenantId: 9000 + i, capIqId: i % 3 === 0 ? `IQ${400000 + i}` : null, logoUrl: TENANT_LOGO[name as string], industryId: ind as number, industry: IND[ind as keyof typeof IND], source: "vault" as const }))
export const CAPIQ_TENANTS: readonly CapIqTenantResult[] = [
  { name: "Redwood Pension Trust", capIqId: "IQ500101", alternateNames: ["Redwood PT"], city: "San Francisco", state: "CA", ultimateParentName: "Redwood Holdings", score: 0.98, rank: 1, industry: "Financial services", source: "cap_iq" },
  { name: "Redfield Engineering Group", capIqId: "IQ500102", alternateNames: [], city: "Chicago", state: "IL", ultimateParentName: "Redfield Group", score: 0.91, rank: 2, industry: "Engineering", source: "cap_iq" },
  { name: "Tidewater Insurance Partners", capIqId: "IQ500103", alternateNames: ["Tidewater Ins."], city: "Boston", state: "MA", ultimateParentName: "Tidewater Mutual", score: 0.87, rank: 3, industry: "Insurance", source: "cap_iq" },
  { name: "Lumen Architecture Studio", capIqId: "IQ500104", alternateNames: [], city: "Atlanta", state: "GA", ultimateParentName: "Lumen Studio", score: 0.8, rank: 4, industry: "Architecture", source: "cap_iq" },
]
export function searchTenantDirectory(query: string, excludeKeys: string[] = []): TenantSearchResponse {
  const q = query.trim().toLowerCase()
  const vault = VAULT_TENANTS.filter(t => t.name.toLowerCase().startsWith(q) && !excludeKeys.includes(`id:${t.id}`)).slice(0, 20)
  if (vault.length > 0) return { vaultTenants: vault, capIqTenants: [], allowCreate: false }
  const capIq = CAPIQ_TENANTS.filter(t => `${t.name} ${t.alternateNames.join(" ")}`.toLowerCase().includes(q))
  return { vaultTenants: [], capIqTenants: q ? capIq : [], allowCreate: true }
}
export const customTenant = (name: string): UploadTenant => ({ id: null, globalTenantId: null, capIqId: null, name, customTenantName: name })
export const createTenantOptionLabel = (q: string) => `Cannot find tenant? Add custom tenant "${q}"`

// ─── Seed data (MOCK) ─────────────────────────────────────────────────────────

const PHOTO = (id: string) => `https://images.unsplash.com/${id}?w=800&h=500&fit=crop&auto=format`
const asset = (id: string, labelOne: string | null, street: string, labelTwo: string | null, o: Partial<VaultAsset> = {}): VaultAsset => ({
  id, itemId: id, labelOne, labelOneFallback: street, labelTwo, cityName: labelTwo?.split(",")[0] ?? "", collectionId: "", collectionLabel: null,
  docVaultEnabled: true, docVaultCanUpload: true, profileLoad: "ready", ...o,
})
const photo = (id: string): Partial<VaultAsset> => ({ photo: { url: PHOTO(id), medium: { url: PHOTO(id) } } })
const inPark = (id: string, label: string): Partial<VaultAsset> => ({ collectionId: id, collectionLabel: label })

/** Office buildings only. Ids match the app's asset ids; the extra assets are invented. */
export const SEED_ASSETS: readonly VaultAsset[] = [
  asset("vts-tower", "VTS Tower Headquarters", "1 Vanderbilt Plaza", "New York, NY", photo("photo-1583009640887-eafd1a994d30")),
  asset("empire-state", "Empire State Building", "350 Fifth Avenue", "New York, NY", photo("photo-1499092346589-b9b6be3e94b2")),
  asset("one-financial", "One Financial Plaza", "1 Financial Plaza", "Providence, RI", { ...photo("photo-1554435493-93422e8220c8"), docVaultCanUpload: false }),
  asset("salesforce", "Salesforce Tower", "415 Mission Street", "San Francisco, CA", photo("photo-1464938050520-ef2270bb8ce8")),
  asset("willis", "Willis Tower", "233 South Wacker Drive", "Chicago, IL", photo("photo-1487958449943-2429e8be8625")),
  asset("hudson-yards", "30 Hudson Yards", "30 Hudson Yards", "New York, NY", photo("photo-1560179707-f14e90ef3623")),
  asset("one-wtc", "One World Trade Center", "285 Fulton Street", "New York, NY", { ...photo("photo-1518005020951-eccb494ad742"), docVaultCanUpload: false }),
  asset("transamerica", "Transamerica Pyramid", "600 Montgomery Street", "San Francisco, CA", { ...photo("photo-1449824913935-59a10b8d2000"), docVaultEnabled: false }),
  asset("peachtree", "Peachtree Center", "230 Peachtree Street NW", "Atlanta, GA", { ...photo("photo-1486406146926-c627a92ad1ab"), profileLoad: "error" }),
  asset("union-square", "Union Square Tower", "1 Union Square West", "New York, NY", { ...photo("photo-1545324418-cc1a3fa10c00"), profileLoad: "loading" }),
  asset("200-berkeley", "200 Berkeley Street", "200 Berkeley Street", "Boston, MA"),
  // Missing label_one (falls back to the address), no city or state, no photo.
  asset("addr-only", null, "4100 Commerce Boulevard", null),
  // Long name and address, count pinned to a large number (printed raw).
  asset("long-name", "The Meridian Corporate Centre at Riverside Commons, North and South Towers", "12500 Riverside Commons Parkway, Suites 100 through 4800", "Charlotte, NC", { documentCountOverride: 1250000 }),
  // Null count renders "0 abstracts"; a negative count prints raw.
  asset("null-count", "Brickell Financial Center", "1111 Brickell Avenue", "Miami, FL", { documentCountOverride: null }),
  asset("neg-count", "Lakeside Corporate Centre", "500 Lake Shore Drive", "Chicago, IL", { documentCountOverride: -3 }),
  // Single-child park.
  asset("riverfront-tower", "Riverfront Tower", "90 Riverfront Drive", "Portland, OR", inPark("park-riverfront", "Riverfront Office Collection")),
  // Park with many children (splits across pages at page size 10).
  ...["One", "Two", "Three", "Four", "Five", "Six", "Seven"].map((n, i) =>
    asset(`gateway-${i + 1}`, `Gateway ${n}`, `${2000 + i * 100} Gateway Parkway`, "Irving, TX", inPark("park-gateway", "Gateway Corporate Park"))),
  // Park whose children have mixed fallbacks.
  asset("stone-a", "Stonebridge Plaza I", "800 Stonebridge Road", "Raleigh, NC", inPark("park-stone", "Stonebridge Commons")),
  asset("stone-b", null, "810 Stonebridge Road", "Raleigh, NC", inPark("park-stone", "Stonebridge Commons")),
  asset("denver-ctr", "Larimer Square Center", "1600 Larimer Street", "Denver, CO"),
  asset("seattle-pl", "Fifth Avenue Place", "925 Fifth Avenue", "Seattle, WA"),
  asset("austin-tc", "Congress Avenue Tower", "301 Congress Avenue", "Austin, TX"),
  asset("phoenix-ct", "Camelback Executive Center", "2398 East Camelback Road", "Phoenix, AZ"),
  asset("dc-mall", "K Street Corporate Plaza", "1250 K Street NW", "Washington, DC"),
]

type DocInit = {
  id: string; assetId: string; scope: DocScope; groupId?: string; category: string; filename: string | null; uploaded: string | null; by: string; size: string
  status?: DocumentStatus; abstractId?: string; publicId?: string | null; modified?: string | null; sizeBytes?: number
}
const GROUP_META = new Map<string, TenantGroupMeta>()
function group(id: string, assetId: string, tenantId: number, name: string, spaces: string[], abstractId?: string): TenantGroupMeta {
  const meta: TenantGroupMeta = { id, assetId, tenantId, name, logoUrl: TENANT_LOGO[name], spaceNames: spaces, abstractId }
  GROUP_META.set(id, meta)
  return meta
}
function mkDoc(i: DocInit): VaultDoc {
  const g = i.groupId ? GROUP_META.get(i.groupId) : undefined
  return {
    id: i.id, assetId: i.assetId, filename: i.filename, scope: i.scope, groupId: i.groupId, tenant: g?.name, tenantId: g?.tenantId,
    spaces: g && g.spaceNames.length ? spaceNamesText(g.spaceNames) : undefined, category: i.category, status: i.scope === "tenant" ? i.status : undefined,
    abstractId: i.abstractId, publicId: i.publicId === undefined ? `pub-${i.id}` : i.publicId, uploaded: i.uploaded, modified: i.modified === undefined ? i.uploaded : i.modified,
    uploadedBy: i.by, size: i.size, sizeBytes: i.sizeBytes ?? parseSizeString(i.size),
  }
}
const td = (id: string, assetId: string, groupId: string, category: string, filename: string | null, status: DocumentStatus | undefined, uploaded: string | null, by: string, size: string, o: Partial<DocInit> = {}) =>
  mkDoc({ id, assetId, scope: "tenant", groupId, category, filename, status, uploaded, by, size, ...o })
const bd = (id: string, assetId: string, category: string, filename: string | null, uploaded: string | null, by: string, size: string, o: Partial<DocInit> = {}) =>
  mkDoc({ id, assetId, scope: "building", category, filename, uploaded, by, size, ...o })

function buildSeedGroupsAndDocs(): { groups: TenantGroupMeta[]; docs: VaultDoc[] } {
  GROUP_META.clear()
  const V = "vts-tower"
  const groups: TenantGroupMeta[] = [
    group("tenant-101", V, 101, "Blackstone Group", ["Suites 1300, 1400"], "abs-blackstone"),
    group("tenant-104", V, 104, "Vantage Point Capital", ["Suite 1200"], "abs-vantage"),
    group("tenant-103", V, 103, "Amazon MGM Studios", ["Suites 1000, 1100"], "abs-amazon"),
    group("tenant-105", V, 105, "Sullivan & Cromwell", ["Suite 0700"], "abs-sullivan"),
    group("tenant-102", V, 102, "Arthur & Brennan LLP", ["Suite 0400"], "abs-arthur"),
    // Second document set for one tenant: two rows, same tenantId.
    group("set-sc-2", V, 105, "Sullivan & Cromwell", ["Suite 0700"], "abs-sullivan-2"),
    // Long name, 14 spaces (subtitle collapses), long filename.
    group("tenant-106", V, 106, "Northgate Capital Management Partners International Holdings Group LLC", Array.from({ length: 14 }, (_, i) => `Suite ${2100 + i * 10}`), "abs-northgate"),
    group("tenant-107", V, 107, "Halvorsen Biomedical", []), // zero documents, zero spaces
    group("tenant-108", V, 108, "Quillfeather Studios", ["Suite 0300"]), // only out of scope
    group("tenant-109", V, 109, "Ostrander Whitlock LLP", ["Suites 3100, 3200"], "abs-ostrander"), // invalid plus verified
    group("tenant-110", V, 110, "Meridian Freight Brokers", ["Suite 0900"], "abs-meridian"), // verified plus processing, many docs
    group("tenant-111", V, 111, "Keystone Staffing Group", ["Suite 0500"]), // out-of-scope flag candidates
    group("tenant-112", V, 112, "Stratus Analytics", ["Suite 1700"]), // all processing, missing status, null public id
    group("tenant-esb-1", "empire-state", 201, "Brightwater Advisory", ["Suites 4000, 4100"], "abs-brightwater"),
    group("tenant-esb-2", "empire-state", 202, "Stratus Analytics", ["Suite 5200"], "abs-stratus"),
    group("tenant-of-1", "one-financial", 301, "Blackstone Group", ["Suite 1500"], "abs-of-bx"),
    group("tenant-sf-1", "salesforce", 401, "Vantage Point Capital", ["Floors 40 to 44"], "abs-sf-vp"),
    group("tenant-tr-1", "transamerica", 501, "Arthur & Brennan LLP", ["Suite 2200"], "abs-tr-ab"),
    group("tenant-pt-1", "peachtree", 601, "Keystone Staffing Group", ["Suite 800"]),
    group("tenant-bk-1", "200-berkeley", 701, "Ostrander Whitlock LLP", ["Suite 1100"]),
    group("tenant-bk-2", "200-berkeley", 702, "Halvorsen Biomedical", ["Suite 1300"]),
  ]
  const docs: VaultDoc[] = [
    // Existing prototype records, ids unchanged.
    td("t1", V, "tenant-101", "Master lease", "Blackstone Lease 2020.pdf", "expert_verified", "2026-09-14", "Ryan Chen", "4.2 MB", { abstractId: "abs-blackstone" }),
    td("t2", V, "tenant-101", "Amendment", "Blackstone First Amendment.pdf", "expert_verified", "2026-09-14", "Ryan Chen", "1.1 MB", { abstractId: "abs-blackstone" }),
    td("t3", V, "tenant-101", "Estoppel", "Blackstone Estoppel Certificate.pdf", "processing", "2026-11-21", "Jessica Lee", "640 KB", { modified: "2026-12-02" }),
    td("t4", V, "tenant-104", "Master lease", "Vantage Point Lease.pdf", "expert_verified", "2026-08-02", "Derek Chan", "3.8 MB", { abstractId: "abs-vantage" }),
    td("t5", V, "tenant-104", "Commencement letter", "Vantage Point Commencement Letter.pdf", "expert_verified", "2026-08-02", "Derek Chan", "210 KB"),
    td("t6", V, "tenant-103", "Master lease", "Amazon MGM Lease.pdf", "expert_verified", "2026-07-19", "Sandra Li", "5.4 MB", { abstractId: "abs-amazon" }),
    td("t7", V, "tenant-103", "Amendment", "Amazon MGM Second Amendment.pdf", "expert_verified", "2026-10-03", "Sandra Li", "1.6 MB", { abstractId: "abs-amazon", modified: "2026-10-21" }),
    td("t8", V, "tenant-103", "Other", "Amazon MGM COI 2026.pdf", "do_not_process", "2026-11-04", "Mark Torres", "380 KB"),
    td("t9", V, "tenant-105", "Master lease", "Sullivan Cromwell Lease.pdf", "expert_verified", "2026-06-11", "Luis Garcia", "6.0 MB", { abstractId: "abs-sullivan" }),
    td("t10", V, "tenant-105", "SNDA", "Sullivan Cromwell SNDA.pdf", "processing", "2026-11-25", "Luis Garcia", "520 KB", { modified: "2026-12-04" }),
    td("t11", V, "tenant-102", "Master lease", "Arthur Brennan Lease.pdf", "expert_verified", "2026-05-27", "Adam Chen", "3.1 MB", { abstractId: "abs-arthur" }),
    td("t12", V, "tenant-102", "Other", "Renewal discussion emails.pdf", "do_not_process", "2026-10-30", "Adam Chen", "910 KB"),
    td("t13", V, "tenant-105", "Exhibit", "Sullivan Cromwell Exhibit B scan.pdf", "invalid", "2026-10-02", "Dana Fox", "2.2 MB", { modified: "2026-10-04" }),
    bd("b1", V, "Floor plan", "Typical floor plan 9 to 15.pdf", "2026-04-18", "Marcus Lee", "2.3 MB"),
    bd("b2", V, "Building specs", "Rules and regulations 2026.pdf", "2026-03-02", "Dana Fox", "780 KB", { modified: "2026-09-15" }),
    bd("b3", V, "Other", "Certificate of occupancy.pdf", "2025-12-12", "Dana Fox", "420 KB"),
    bd("b4", V, "Rent roll", "Rent roll November 2026.xlsx", "2026-11-28", "Sarah Chen", "96 KB", { modified: "2026-12-01" }),
    bd("b5", V, "Marketing document", "Leasing brochure.pdf", "2026-08-09", "Sarah Chen", "8.7 MB"),

    // Second set for Sullivan & Cromwell.
    td("x1", V, "set-sc-2", "Master lease", "Sullivan Cromwell Expansion Lease Floors 8 and 9.pdf", "expert_verified", "2026-02-10", "Luis Garcia", "7.4 MB", { abstractId: "abs-sullivan-2" }),
    td("x2", V, "set-sc-2", "Amendment", "Sullivan Cromwell Expansion Amendment 1.pdf", "processing", "2026-12-10", "Luis Garcia", "1.9 MB", { abstractId: "abs-sullivan-2" }),
    // Long name tenant: long filename, long text, near-limit size, category outside the enums.
    td("n1", V, "tenant-106", "Master lease", "Northgate Capital Management Partners International Holdings Group Master Office Lease Agreement Executed Counterpart With All Exhibits And Riders Final Version 12.pdf", "expert_verified", "2026-01-15", "Priya Patel", "49.9 MB", { abstractId: "abs-northgate", sizeBytes: 52_320_000 }),
    td("n2", V, "tenant-106", "Amendment", "Northgate Amendment 1.pdf", "expert_verified", "2026-03-30", "Priya Patel", "2.0 MB", { abstractId: "abs-northgate" }),
    td("n3", V, "tenant-106", "Rider (legacy import)", "Northgate legacy rider scan.pdf", "invalid", "2025-11-02", "Import job", "11.2 MB"),
    td("n4", V, "tenant-106", "Telecom antenna", "Northgate rooftop antenna license.pdf", "processing", "2026-12-15", "Priya Patel", "1.4 MB"),
    // Only out of scope: no status tag on the set row.
    td("q1", V, "tenant-108", "Other", "Quillfeather certificate of insurance.pdf", "do_not_process", "2026-09-01", "Mark Torres", "300 KB"),
    td("q2", V, "tenant-108", "Other", "Quillfeather vendor list.pdf", "do_not_process", "2026-09-02", "Mark Torres", "150 KB"),
    // Mixed invalid and verified: no set tag.
    td("o1", V, "tenant-109", "Master lease", "Ostrander Whitlock Lease.pdf", "expert_verified", "2026-04-04", "Adam Chen", "5.1 MB", { abstractId: "abs-ostrander" }),
    td("o2", V, "tenant-109", "Amendment", "Ostrander Whitlock Amendment 1 (unreadable).pdf", "invalid", "2026-10-12", "Adam Chen", "1.2 MB", { abstractId: "abs-ostrander" }),
    td("o3", V, "tenant-109", "Exhibit", "Ostrander Exhibit A.pdf", "invalid", "2026-10-12", "Adam Chen", "410 KB"),
    // Keystone: flag candidates (sublease, commission agreement, other with missing or processing status).
    td("k1", V, "tenant-111", "Sublease", "Keystone sublease to Delmar Logistics.pdf", "processing", "2026-11-11", "Sandra Li", "2.8 MB"),
    td("k2", V, "tenant-111", "Commission agreement", "Keystone broker commission agreement.pdf", undefined, "2026-11-12", "Sandra Li", "700 KB"),
    td("k3", V, "tenant-111", "Other", "Keystone parking addendum.pdf", "processing", "2026-11-13", "Sandra Li", "260 KB"),
    // Stratus: all processing, missing status, null public id, null filename, null date.
    td("s1", V, "tenant-112", "Master lease", "Stratus Analytics Lease.pdf", "processing", "2026-12-18", "Jessica Lee", "4.4 MB", { abstractId: "abs-stratus-v" }),
    td("s2", V, "tenant-112", "Amendment", "Stratus Amendment 1.pdf", undefined, "2026-12-19", "Jessica Lee", "1.0 MB"),
    td("s3", V, "tenant-112", "Estoppel", "Stratus estoppel no public id.pdf", "processing", "2026-12-20", "Jessica Lee", "500 KB", { publicId: null }),
    td("s4", V, "tenant-112", "Other", null, "do_not_process", null, "Jessica Lee", "0 KB", { publicId: null, sizeBytes: 0 }),
    // Building edge cases.
    bd("b6", V, "Loan document", "Mortgage and security agreement, Hudson Valley Savings, executed copy, all schedules and exhibits attached.pdf", "2026-12-03", "Dana Fox", "18.6 MB"),
    bd("b7", V, "Insurance", "Property insurance binder 2026.pdf", "2026-12-03", "Sarah Chen", "1.3 MB", { publicId: null }),
    bd("b8", V, "Survey", "ALTA survey 2019.pdf", "2019-06-20", "Marcus Lee", "9.8 MB"), // category outside the building enum
    bd("b9", V, "", "Untitled scan.pdf", "2024-02-02", "Marcus Lee", "3.0 MB"), // empty category
    bd("b10", V, "Maintenance agreement", null, null, "Marcus Lee", "0 KB", { publicId: null, sizeBytes: 0 }), // null filename and date
    bd("b11", V, "Financial model", "Operating budget 2027.xlsx", "2026-12-20", "Sarah Chen", "2.5 MB"),
    bd("b12", V, "Service agreement", "Elevator service agreement.pdf", "2026-12-20", "Dana Fox", "1.1 MB"), // same date as b11
    bd("b13", V, "Brokerage agreement", "Exclusive leasing agreement CBRE.pdf", "2026-01-09", "Dana Fox", "2.7 MB"),

    // Other assets.
    td("e1", "empire-state", "tenant-esb-1", "Master lease", "Brightwater Advisory Lease.pdf", "expert_verified", "2026-05-05", "Hannah Voss", "3.6 MB", { abstractId: "abs-brightwater" }),
    td("e2", "empire-state", "tenant-esb-1", "SNDA", "Brightwater SNDA.pdf", "expert_verified", "2026-05-06", "Hannah Voss", "480 KB"),
    td("e3", "empire-state", "tenant-esb-2", "Master lease", "Stratus Analytics Lease ESB.pdf", "processing", "2026-12-01", "Hannah Voss", "4.0 MB", { abstractId: "abs-stratus" }),
    bd("eb1", "empire-state", "Insurance", "Property insurance 2026.pdf", "2026-07-01", "Marcus Lee", "1.0 MB"),
    bd("eb2", "empire-state", "Floor plan", "Observatory level plan.pdf", "2026-02-14", "Marcus Lee", "2.1 MB"),
    td("o_1", "one-financial", "tenant-of-1", "Master lease", "Blackstone Providence Lease.pdf", "expert_verified", "2026-03-03", "Ricardo Salas", "3.9 MB", { abstractId: "abs-of-bx" }),
    bd("ob1", "one-financial", "Rent roll", "Rent roll Q3 2026.xlsx", "2026-10-05", "Ricardo Salas", "88 KB"),
    // Salesforce: tenant documents only, so the building tab is empty.
    td("sf1", "salesforce", "tenant-sf-1", "Master lease", "Vantage Point SF Lease.pdf", "expert_verified", "2026-06-06", "Camille Ortiz", "5.0 MB", { abstractId: "abs-sf-vp" }),
    // Willis: building documents only, so the tenant tab is empty.
    bd("w1", "willis", "Building specs", "Skydeck structural specs.pdf", "2026-04-04", "Derek Pruitt", "6.2 MB"),
    bd("w2", "willis", "Maintenance agreement", "Facade maintenance agreement.pdf", "2026-08-20", "Derek Pruitt", "1.4 MB"),
    // Transamerica: vault not enabled, documents exist but stay hidden.
    td("tr1", "transamerica", "tenant-tr-1", "Master lease", "Arthur Brennan SF Lease.pdf", "expert_verified", "2026-02-02", "Priya Patel", "3.0 MB", { abstractId: "abs-tr-ab" }),
    // Peachtree: profile load error scenario still has docs.
    td("pt1", "peachtree", "tenant-pt-1", "Master lease", "Keystone Atlanta Lease.pdf", "processing", "2026-12-05", "Tom Reilly", "2.4 MB"),
    // 200 Berkeley: invalid heavy, zero-abstract count.
    td("bk1", "200-berkeley", "tenant-bk-1", "Master lease", "Ostrander Boston Lease.pdf", "invalid", "2026-09-09", "Alicia Ramos", "4.8 MB"),
    td("bk2", "200-berkeley", "tenant-bk-1", "Amendment", "Ostrander Boston Amendment.pdf", "invalid", "2026-09-10", "Alicia Ramos", "1.2 MB"),
    bd("bkb1", "200-berkeley", "Loan document", "Term loan agreement.pdf", "2026-01-22", "Alicia Ramos", "9.1 MB"),
    // Park assets with a document or two so counts vary (0, 1, many).
    bd("gw1", "gateway-1", "Insurance", "Gateway One insurance.pdf", "2026-05-01", "Tom Reilly", "900 KB"),
    bd("gw2", "gateway-2", "Floor plan", "Gateway Two floor plans.pdf", "2026-05-01", "Tom Reilly", "2.2 MB"),
    bd("gw3", "gateway-2", "Rent roll", "Gateway Two rent roll.xlsx", "2026-11-01", "Tom Reilly", "70 KB"),
    bd("rf1", "riverfront-tower", "Building specs", "Riverfront Tower specs.pdf", "2026-03-09", "Hannah Voss", "3.3 MB"),
    bd("dn1", "denver-ctr", "Loan document", "Larimer loan modification.pdf", "2026-09-30", "Camille Ortiz", "2.0 MB"),
  ]
  // Meridian: 27 documents to exercise table paging and the verified plus processing mix.
  for (let i = 1; i <= 27; i++) {
    const lease = i === 1
    docs.push(td(`m${i}`, V, "tenant-110", lease ? "Master lease" : i % 3 === 0 ? "Exhibit" : "Amendment", lease ? "Meridian Freight Master Lease.pdf" : `Meridian Freight document ${String(i).padStart(2, "0")}.pdf`,
      i === 27 ? "processing" : "expert_verified", `2026-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 27)).padStart(2, "0")}`, "Luis Garcia", `${(i * 137) % 900 + 100} KB`, { abstractId: "abs-meridian" }))
  }
  return { groups, docs }
}

// ─── Store ────────────────────────────────────────────────────────────────────

export interface FailureModes { upload: boolean; delete: boolean; download: boolean }
export interface VaultSnapshot {
  readonly assets: readonly VaultAsset[]
  readonly groups: readonly TenantGroupMeta[]
  readonly docs: readonly VaultDoc[]
  readonly failure: FailureModes
  readonly listLoad: ProfileLoad // mock only: asset list loading and error states
  readonly version: number
}
export type StoreResult<T = undefined> = { ok: true; value: T } | { ok: false; error: string }

function initialSnapshot(): VaultSnapshot {
  const { groups, docs } = buildSeedGroupsAndDocs()
  return { assets: SEED_ASSETS, groups, docs, failure: { upload: false, delete: false, download: false }, listLoad: "ready", version: 0 }
}
let snapshot: VaultSnapshot = initialSnapshot()
let counter = 1000
const listeners = new Set<() => void>()
const commit = (next: Omit<VaultSnapshot, "version">) => { snapshot = { ...next, version: snapshot.version + 1 }; listeners.forEach(l => l()) }
export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
export const getSnapshot = () => snapshot
/** Restores the seed. */
export function resetVault() { counter = 1000; snapshot = { ...initialSnapshot(), version: snapshot.version + 1 }; listeners.forEach(l => l()) }
const nextId = (p: string) => `${p}${++counter}`

export type NewDocInput = Omit<VaultDoc, "id" | "publicId" | "sizeBytes" | "modified" | "uploaded"> & { id?: string; publicId?: string | null; sizeBytes?: number; uploaded?: string | null; modified?: string | null }
function materialize(i: NewDocInput): VaultDoc {
  const id = i.id ?? nextId("d")
  const uploaded = i.uploaded === undefined ? MOCK_TODAY : i.uploaded
  return { ...i, id, publicId: i.publicId === undefined ? `pub-${id}` : i.publicId, uploaded, modified: i.modified === undefined ? uploaded : i.modified, sizeBytes: i.sizeBytes ?? parseSizeString(i.size) }
}
/** New tenant documents start processing; building documents have no status. */
export function createDocument(input: NewDocInput): StoreResult<VaultDoc> {
  if (snapshot.failure.upload) return { ok: false, error: NOTIFICATIONS.uploadError }
  const doc = materialize({ ...input, status: input.scope === "tenant" ? input.status ?? "processing" : undefined })
  commit({ ...snapshot, docs: [doc, ...snapshot.docs] })
  return { ok: true, value: doc }
}
export function createDocuments(inputs: NewDocInput[]): StoreResult<VaultDoc[]> {
  if (snapshot.failure.upload) return { ok: false, error: NOTIFICATIONS.uploadError }
  const made = inputs.map(i => materialize({ ...i, status: i.scope === "tenant" ? i.status ?? "processing" : undefined }))
  commit({ ...snapshot, docs: [...made, ...snapshot.docs] })
  return { ok: true, value: made }
}
export function updateDocument(id: string, patch: Partial<Omit<VaultDoc, "id">>): StoreResult<VaultDoc> {
  const cur = snapshot.docs.find(d => d.id === id)
  if (!cur) return { ok: false, error: "Document not found." }
  const next = { ...cur, ...patch, modified: patch.modified ?? MOCK_TODAY }
  commit({ ...snapshot, docs: snapshot.docs.map(d => (d.id === id ? next : d)) })
  return { ok: true, value: next }
}
export function updateDocuments(ids: string[], patch: Partial<Omit<VaultDoc, "id">>): StoreResult<number> {
  const set = new Set(ids)
  commit({ ...snapshot, docs: snapshot.docs.map(d => (set.has(d.id) ? { ...d, ...patch, modified: patch.modified ?? MOCK_TODAY } : d)) })
  return { ok: true, value: snapshot.docs.filter(d => set.has(d.id)).length }
}
/** Only building documents can be deleted (DOC-S-023); tenant documents are refused. */
export function deleteDocument(id: string): StoreResult {
  const cur = snapshot.docs.find(d => d.id === id)
  if (!cur) return { ok: false, error: NOTIFICATIONS.deleteError }
  if (cur.scope === "tenant" || snapshot.failure.delete) return { ok: false, error: NOTIFICATIONS.deleteError }
  commit({ ...snapshot, docs: snapshot.docs.filter(d => d.id !== id) })
  return { ok: true, value: undefined }
}
export function deleteDocuments(ids: string[]): StoreResult<number> {
  const set = new Set(ids)
  const removable = snapshot.docs.filter(d => set.has(d.id) && d.scope === "building")
  if (snapshot.failure.delete) return { ok: false, error: NOTIFICATIONS.deleteError }
  commit({ ...snapshot, docs: snapshot.docs.filter(d => !removable.includes(d)) })
  return { ok: true, value: removable.length }
}
/** Download needs a public id; a failure switch simulates the error toast. */
export function requestDownload(id: string): StoreResult<{ filename: string }> {
  const d = snapshot.docs.find(x => x.id === id)
  if (!d || !d.publicId || snapshot.failure.download) return { ok: false, error: NOTIFICATIONS.downloadError }
  return { ok: true, value: { filename: docFilename(d) } }
}
export function createTenantGroup(input: Omit<TenantGroupMeta, "id"> & { id?: string }): TenantGroupMeta {
  const g: TenantGroupMeta = { ...input, id: input.id ?? `tenant-${input.tenantId}` }
  commit({ ...snapshot, groups: [...snapshot.groups, g] })
  return g
}
export function updateTenantGroup(id: string, patch: Partial<Omit<TenantGroupMeta, "id">>) {
  commit({
    ...snapshot,
    groups: snapshot.groups.map(g => (g.id === id ? { ...g, ...patch } : g)),
    docs: patch.name !== undefined ? snapshot.docs.map(d => (d.groupId === id ? { ...d, tenant: patch.name } : d)) : snapshot.docs,
  })
}
/** Removes the group and its documents. */
export function deleteTenantGroup(id: string) {
  commit({ ...snapshot, groups: snapshot.groups.filter(g => g.id !== id), docs: snapshot.docs.filter(d => d.groupId !== id) })
}
export function updateAsset(id: string, patch: Partial<Omit<VaultAsset, "id">>) {
  commit({ ...snapshot, assets: snapshot.assets.map(a => (a.id === id ? { ...a, ...patch } : a)) })
}
/** Mock switches for error paths and loading scenarios. */
export function setFailureModes(patch: Partial<FailureModes>) { commit({ ...snapshot, failure: { ...snapshot.failure, ...patch } }) }
export function setListLoad(state: ProfileLoad) { commit({ ...snapshot, listLoad: state }) }

/**
 * Commits the review step of the upload wizard: creates documents (and a tenant group for a new tenant).
 * No committed drafts counts as success. Failure mode leaves the store untouched.
 */
export function submitUploads(assetId: string, drafts: UploadDraft[], uploadedBy = "Dana Fox"): StoreResult<{ created: VaultDoc[]; summary: { tenant?: string; count: number }[] }> {
  const ready = drafts.filter(d => !d.edit && draftSubmittable(d))
  if (ready.length === 0) return { ok: true, value: { created: [], summary: [] } }
  if (snapshot.failure.upload) return { ok: false, error: NOTIFICATIONS.uploadError }
  const newGroups: TenantGroupMeta[] = []
  const inputs: NewDocInput[] = []
  for (const d of ready) {
    let g: TenantGroupMeta | undefined
    if (d.scope === "tenant_documents" && d.tenant) {
      const tenantId = d.tenant.id ?? 800000 + ++counter
      g = [...snapshot.groups, ...newGroups].find(x => x.assetId === assetId && x.tenantId === tenantId)
      if (!g) { g = { id: `tenant-${tenantId}`, assetId, tenantId, name: d.tenant.name, logoUrl: d.tenant.logoUrl ?? TENANT_LOGO[d.tenant.name], spaceNames: [] }; newGroups.push(g) }
    }
    for (const f of d.files) {
      inputs.push({
        assetId, filename: f.name, scope: g ? "tenant" : "building", groupId: g?.id, tenant: g?.name, tenantId: g?.tenantId, category: f.category ?? "Other",
        uploadedBy, size: formatBytes(f.size), sizeBytes: f.size,
      })
    }
  }
  const created = inputs.map(i => materialize({ ...i, status: i.scope === "tenant" ? "processing" : undefined }))
  commit({ ...snapshot, groups: [...snapshot.groups, ...newGroups], docs: [...created, ...snapshot.docs] })
  const summary = ready.map(d => ({ tenant: d.scope === "tenant_documents" ? d.tenant?.name : undefined, count: d.files.length }))
  return { ok: true, value: { created, summary } }
}

// ─── Selectors over a snapshot ────────────────────────────────────────────────

export const selectAssetRows = (s: VaultSnapshot): VaultAssetRow[] =>
  s.assets.map(a => ({ ...a, documentCount: a.documentCountOverride !== undefined ? a.documentCountOverride : derivedDocumentCount(s.docs.filter(d => d.assetId === a.id)) }))
export const selectAsset = (s: VaultSnapshot, idOrName: string) => s.assets.find(a => a.id === idOrName || a.labelOne === idOrName)
export const selectAssetDocs = (s: VaultSnapshot, assetId: string) => s.docs.filter(d => d.assetId === assetId)
export const selectTenantGroups = (s: VaultSnapshot, assetId: string, docs: readonly VaultDoc[] = selectAssetDocs(s, assetId)) =>
  buildTenantGroups(s.groups.filter(g => g.assetId === assetId) as TenantGroupMeta[], docs as VaultDoc[])
/** Profile data for one asset and search: tenant groups that still match (rows without matches disappear) plus building docs. */
export function selectProfile(s: VaultSnapshot, assetId: string, keywords = "") {
  const docs = selectAssetDocs(s, assetId)
  const matched = searchDocs(docs, keywords)
  const tenantGroups = selectTenantGroups(s, assetId, matched).filter(g => !keywords.trim() || g.documents.length > 0)
  const buildingDocs = sortDocs(matched.filter(d => d.scope === "building"), "uploaded", true) // newest first
  return { tenantGroups, buildingDocs, counts: tabCounts(tenantGroups, buildingDocs) }
}
/** Documents the existing prototype table shows for an asset: every document, tenant and building. */
export const selectTableDocs = (s: VaultSnapshot, assetId: string) => selectAssetDocs(s, assetId)
/** The 18 prototype seed documents, ids t1..t13 and b1..b5, unchanged. */
export const PROTOTYPE_DOC_IDS: readonly string[] = ["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8", "t9", "t10", "t11", "t12", "t13", "b1", "b2", "b3", "b4", "b5"]
