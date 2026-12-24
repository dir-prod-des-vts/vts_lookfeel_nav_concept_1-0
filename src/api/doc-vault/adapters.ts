// Doc vault adapters: pure functions, wire -> UI model and UI input -> wire query. They run in both modes.
// UI models are the existing types from src/data/doc-vault.ts, so components keep their props.
//
// Where the work happens today (the page receives final rows):
//   server side (the endpoints accept the params): asset keywords, sort, order, paging, property and park filters
//   client side, here: document keyword search, type, tenant, category and status filters, filter option lists
// MOVES SERVER SIDE LATER: document keyword search. Both document endpoints already accept `keywords`; pass it
// to the endpoint and drop `searchDocs` in `deriveProfile` when the backend search matches DOC-D-044.

import {
  ALL_CATEGORIES, BUILDING_CATEGORY_LABEL, DOCUMENT_STATUSES, DOCUMENT_STATUS_LABEL, SCOPE_LABEL, TENANT_CATEGORY_LABEL,
  docFilename, categoryLabel, groupIntoParks, mostRecentAbstractDoc, searchDocs, spaceNamesText, tabCounts, viewerDocsFor,
  type AssetListItem, type AssetListParams, type DocFilters, type DocScope, type DocumentStatus, type FilterKey, type FilterOption,
  type TenantDocumentGroup, type VaultAssetRow, type VaultDoc,
} from "@/data/doc-vault"
import { leaseForVaultTenant, type ViewerDoc } from "@/lib/abstract-data"
import type { Lease } from "@/components/leases-page"
import type { Page } from "../use-api"
import type { AssetListQueryWire, AssetListWire, BuildingDocumentWire, MockDocExtrasWire, TenantDocumentGroupWire, TenantDocumentWire, VaultAssetWire } from "./wire"

// ─── Assets ───────────────────────────────────────────────────────────────────

export function assetFromWire(w: VaultAssetWire): VaultAssetRow {
  return {
    id: String(w.id),
    itemId: String(w.item_id ?? w.id),
    labelOne: w.label_one,
    labelOneFallback: w.label_one_fallback,
    labelTwo: w.label_two,
    cityName: w.city_name ?? "",
    collectionId: w.collection_id ?? "",
    collectionLabel: w.collection_label,
    photo: w.photo ? { url: w.photo.url ?? undefined, medium: w.photo.medium ? { url: w.photo.medium.url ?? undefined } : undefined } : undefined,
    selectedAssetPhoto: w.selected_asset_photo ? { url: w.selected_asset_photo.url ?? undefined } : undefined,
    // The live list has no enablement or upload flags yet: every listed asset is enabled and uploadable.
    docVaultEnabled: w.doc_vault_enabled ?? true,
    docVaultCanUpload: w.doc_vault_can_upload ?? true,
    profileLoad: w.mock_profile_load ?? "ready",
    documentCount: w.document_count,
  }
}

/** The list API has three pagination spellings across routes; the UI always sees Page<T>. */
export interface AssetList {
  assets: VaultAssetRow[]
  /** Office parks folded in, per page (the grouping the real list does not do). */
  items: AssetListItem[]
  /** Only present when a page was requested. */
  page?: Page<VaultAssetRow>
}

export function assetListFromWire(w: AssetListWire, pageSize?: number): AssetList {
  const assets = w.properties.map(assetFromWire)
  const page = w.current_page != null
    ? { items: assets, page: w.current_page, pageSize: pageSize ?? assets.length, total: w.total_count ?? assets.length, totalPages: w.num_pages ?? 1 }
    : undefined
  return { assets, items: groupIntoParks(assets), page }
}

export function assetQueryToWire(p: AssetListParams = {}): AssetListQueryWire {
  return { keywords: p.keywords, sort_by: p.sortBy, order: p.order, page: p.page, page_size: p.pageSize, property_ids: p.propertyIds, office_parks: p.officeParks }
}

/** App asset names that differ from the vault labels, so the shell asset still finds its vault asset. */
export const SHELL_NAME_TO_VAULT_ID: Record<string, string> = { "One Peachtree Center": "peachtree", "Two Union Square": "union-square" }

/** Finds the vault asset for a shell asset name or id. Undefined means the asset is not in the vault. */
export function resolveVaultAsset(assets: readonly VaultAssetRow[], idOrName: string): VaultAssetRow | undefined {
  const key = SHELL_NAME_TO_VAULT_ID[idOrName] ?? idOrName
  return assets.find(a => a.id === key || a.labelOne === key)
}

/** Stand-in for an asset that is not in the vault: it shows the not enabled placeholder, never another asset's documents. */
export const missingVaultAsset = (id: string): VaultAssetRow => ({
  id, itemId: "", labelOne: null, labelOneFallback: "Asset profile", labelTwo: null, cityName: "", collectionId: "", collectionLabel: null,
  docVaultEnabled: false, docVaultCanUpload: false, profileLoad: "ready", documentCount: null,
})

// ─── Documents ────────────────────────────────────────────────────────────────

/** UI ids are prefixed because tenant and building documents come from two tables whose numeric ids overlap. */
export const tenantDocId = (id: number | string) => `t-${id}`
export const buildingDocId = (id: number | string) => `b-${id}`
/** The numeric id and kind behind a UI document id. Null when the id is not an adapter id. */
export function parseDocId(uiId: string): { scope: DocScope; id: number } | null {
  const m = /^([tb])-(\d+)$/.exec(uiId)
  return m ? { scope: m[1] === "t" ? "tenant" : "building", id: Number(m[2]) } : null
}

/** Category keys become the label the UI shows; anything else (already a label, or unknown) passes through. */
export function categoryFromWire(c: string | null | undefined, scope: DocScope): string {
  if (!c) return scope === "tenant" ? "Other" : "" // a tenant document without a category belongs to the Other folder
  const key = c as keyof typeof TENANT_CATEGORY_LABEL & keyof typeof BUILDING_CATEGORY_LABEL
  return (scope === "tenant" ? TENANT_CATEGORY_LABEL[key] : BUILDING_CATEGORY_LABEL[key]) ?? c
}

const statusFromWire = (s: string | null | undefined): DocumentStatus | undefined => (DOCUMENT_STATUSES as readonly string[]).includes(s ?? "") ? (s as DocumentStatus) : undefined

// The real list serializers carry none of these (CAPABILITIES.documentModified, documentUploader, documentSize).
// Neutral values in live mode; pages hide the columns through CAPABILITIES.
const extras = (e: MockDocExtrasWire | undefined, uploaded: string | null) => ({
  modified: e?.modified === undefined ? uploaded : e.modified,
  uploadedBy: e?.uploaded_by ?? "",
  size: e?.size ?? "",
  sizeBytes: e?.size_bytes ?? 0,
})

export function tenantDocFromWire(d: TenantDocumentWire, g: Pick<TenantDocumentGroupWire, "id" | "name" | "tenant_id" | "space_names">, propertyId: string): VaultDoc {
  return {
    id: tenantDocId(d.id),
    assetId: propertyId,
    filename: d.filename,
    scope: "tenant",
    groupId: g.id,
    tenant: g.name,
    tenantId: g.tenant_id,
    // Spaces exist per group on the API; every row shows its group's spaces (CAPABILITIES.documentSpaces is for per document spaces).
    spaces: g.space_names.length ? spaceNamesText(g.space_names) : undefined,
    category: categoryFromWire(d.category, "tenant"),
    status: statusFromWire(d.status),
    abstractId: d.abstract_id ?? undefined,
    publicId: d.public_id,
    uploaded: d.uploaded_date,
    ...extras(d.mock_extras, d.uploaded_date),
  }
}

export function buildingDocFromWire(d: BuildingDocumentWire, propertyId: string): VaultDoc {
  return {
    id: buildingDocId(d.id),
    assetId: propertyId,
    filename: d.filename,
    scope: "building",
    category: categoryFromWire(d.category, "building"),
    publicId: d.public_id,
    uploaded: d.uploaded_date,
    ...extras(d.mock_extras, d.uploaded_date),
  }
}

export function groupFromWire(g: TenantDocumentGroupWire, propertyId: string): TenantDocumentGroup {
  const documents = g.documents.map(d => tenantDocFromWire(d, g, propertyId))
  return {
    id: g.id,
    assetId: propertyId,
    tenantId: g.tenant_id,
    name: g.name,
    logoUrl: g.logo_url ?? undefined,
    spaceNames: g.space_names,
    abstractId: mostRecentAbstractDoc(documents)?.abstractId,
    documents,
  }
}

// ─── Profile model (what the page renders) ────────────────────────────────────

export interface DocVaultFilters extends DocFilters {
  /** Free text search over documents and tenants. Client side today, see the note at the top of this file. */
  keywords?: string
  /** The out of scope flag is a display rule and stays in the page. */
}

export interface RawProfile {
  /** Tenant groups with their documents, across every requested property. */
  groups: TenantDocumentGroup[]
  /** Building documents, newest first within each property. */
  buildingDocs: VaultDoc[]
}

export interface DocVaultProfile {
  /** Every document in scope, unsearched and unfiltered. Use for empty state gates. */
  docs: VaultDoc[]
  /** Tenant groups with their documents, unsearched. Subtitles, deep links. */
  groups: TenantDocumentGroup[]
  buildingDocs: VaultDoc[]
  /** Documents after search. The filter chips count from these. */
  searched: VaultDoc[]
  /** Final rows for the table: searched, then filtered. */
  rows: VaultDoc[]
  filterOptions: Record<FilterKey, FilterOption[]>
  /** Counts of the searched documents. */
  counts: { tenant: number; building: number; total: number }
  searching: boolean
}

export function buildFilterOptions(docs: VaultDoc[], searched: VaultDoc[]): Record<FilterKey, FilterOption[]> {
  const tenants = Array.from(new Set(docs.filter(d => d.scope === "tenant").map(d => d.tenant!))).sort((a, b) => a.localeCompare(b))
  const categories = Array.from(new Set<string>([...ALL_CATEGORIES, ...docs.map(d => d.category).filter(Boolean)]))
  return {
    type: (Object.keys(SCOPE_LABEL) as DocScope[]).map(k => ({ label: `${SCOPE_LABEL[k]} (${searched.filter(d => d.scope === k).length})`, value: k })),
    tenant: tenants.map(t => ({ label: t, value: t })),
    category: categories.map(c => ({ label: c, value: c })),
    status: DOCUMENT_STATUSES.map(s => ({ label: DOCUMENT_STATUS_LABEL[s], value: s })),
  }
}

/** AND across keys, OR within a key. Client side: the API has no such filters. */
export function applyFilters(docs: VaultDoc[], f: DocFilters): VaultDoc[] {
  const pass = (key: FilterKey, value: string) => !f[key]?.length || f[key]!.includes(value)
  return docs.filter(d => pass("type", d.scope) && pass("tenant", d.tenant ?? "") && pass("category", d.category) && pass("status", d.status ?? ""))
}

/** The one place that turns fetched documents plus the user's search and filters into the final rows. */
export function deriveProfile(raw: RawProfile, filters: DocVaultFilters = {}): DocVaultProfile {
  const docs = [...raw.groups.flatMap(g => g.documents), ...raw.buildingDocs]
  const query = filters.keywords ?? ""
  const searched = searchDocs(docs, query)
  const { keywords: _keywords, ...chips } = filters
  const tenantCount = searched.filter(d => d.scope === "tenant").length
  return {
    docs,
    groups: raw.groups,
    buildingDocs: raw.buildingDocs,
    searched,
    rows: applyFilters(searched, chips),
    filterOptions: buildFilterOptions(docs, searched),
    counts: { tenant: tenantCount, building: searched.length - tenantCount, total: searched.length },
    searching: query.trim().length > 0,
  }
}

/** Tab counts of unsearched data, same rule as the store helper. */
export const profileTabCounts = tabCounts

// ─── Viewer and View abstract ─────────────────────────────────────────────────

/** The viewer's document selector: a tenant document opens its group, a building document opens all building documents. */
export const toViewerDocs = (source: VaultDoc, docs: VaultDoc[]): ViewerDoc[] =>
  viewerDocsFor(source, docs).map(d => ({ id: d.id, filename: docFilename(d), category: categoryLabel(d), status: d.status, uploaded: d.uploaded ?? "", scope: d.scope }))

export interface ViewAbstractTarget {
  tenant: string
  /** The abstract id of the most recently uploaded document that has one (GET abstractById). */
  abstractId: string
  /** The lease behind the tenant. MOCKED in live mode: there is no lease lookup by abstract id yet. */
  lease?: Lease
}

/**
 * Whether View abstract is enabled for a set of documents. Needs one tenant across the documents and an abstract id.
 * In mock mode the lease must also exist (leaseForVaultTenant); in live mode the abstract id is enough.
 */
export function resolveViewAbstract(docs: VaultDoc[], opts: { assetTitle?: string; live?: boolean } = {}): ViewAbstractTarget | undefined {
  const tenant = docs[0]?.tenant
  if (!tenant || !docs.every(d => d.tenant === tenant)) return undefined
  const abstractId = mostRecentAbstractDoc(docs)?.abstractId
  if (!abstractId) return undefined
  const lease = leaseForVaultTenant(tenant, opts.assetTitle)
  if (!lease && !opts.live) return undefined
  return { tenant, abstractId, lease }
}
