// Doc vault endpoints: one function per real route. Each is `endpoint({ mock, live })`.
//   mock: reads the in-memory store (src/data/doc-vault.ts) and returns WIRE shapes, synchronously.
//   live: http() to the routes in src/api/routes.ts with the wire types from ./wire.ts.
// Hooks call these; pages never do. Rules the real API does not follow are noted `// MOCKED:`.

import * as store from "@/data/doc-vault"
import { ApiError, endpoint, http, isLive } from "../client"
import { ROUTES } from "../routes"
import type {
  AssetListQueryWire, AssetListWire, BuildingDocumentWire, DocumentUrlWire, MockDocExtrasWire, PortfolioCountsWire, TenantCountsWire,
  TenantDocumentGroupWire, TenantDocumentWire, VaultAssetWire,
} from "./wire"

/** Mock stores notify on change so lists refetch after a mutation. Live mode has no store to follow. */
export const mockSubscribe = isLive ? undefined : store.subscribe

/** A mock request that never settles: the loading scenario. The store notifying again refetches it. */
const pending = <T,>() => new Promise<T>(() => {})
const encodePath = (p: string) => p.split("/").map(encodeURIComponent).join("/") // public ids can contain slashes

// ─── Mock helpers: store model -> wire ────────────────────────────────────────

// The store ids are strings ("t1", "b3"); the wire ids are numbers. A stable registry bridges the two.
const toNumeric = new Map<string, number>()
const toStore = new Map<number, string>()
function wireId(storeId: string): number {
  let n = toNumeric.get(storeId)
  if (n === undefined) { n = toNumeric.size + 1; toNumeric.set(storeId, n); toStore.set(n, storeId) }
  return n
}

const extrasOf = (d: store.VaultDoc): MockDocExtrasWire => ({ modified: d.modified, uploaded_by: d.uploadedBy, size: d.size, size_bytes: d.sizeBytes })

const assetToWire = (a: store.VaultAssetRow): VaultAssetWire => ({
  id: a.id, item_id: a.itemId, label_one: a.labelOne, label_one_fallback: a.labelOneFallback, label_two: a.labelTwo, city_name: a.cityName,
  collection_id: a.collectionId || null, collection_label: a.collectionLabel,
  photo: a.photo ?? null, selected_asset_photo: a.selectedAssetPhoto ?? null,
  document_count: a.documentCount,
  doc_vault_enabled: a.docVaultEnabled, doc_vault_can_upload: a.docVaultCanUpload, mock_profile_load: a.profileLoad,
})
const tenantDocToWire = (d: store.VaultDoc): TenantDocumentWire => ({
  id: wireId(d.id), public_id: d.publicId, filename: d.filename, category: d.category, status: d.status ?? null,
  uploaded_date: d.uploaded, abstract_id: d.abstractId ?? null, mock_extras: extrasOf(d),
})
const buildingDocToWire = (d: store.VaultDoc): BuildingDocumentWire => ({
  id: wireId(d.id), public_id: d.publicId, filename: d.filename, category: d.category, uploaded_date: d.uploaded, mock_extras: extrasOf(d),
})
const groupToWire = (g: store.TenantDocumentGroup): TenantDocumentGroupWire => ({
  id: g.id, name: g.name, tenant_id: g.tenantId, logo_url: g.logoUrl ?? null, space_names: g.spaceNames, documents: g.documents.map(tenantDocToWire),
})

/** Distinct abstracts of tenant documents that are not out of scope or invalid, the server rule for abstract counts. */
const abstractsIn = (docs: readonly store.VaultDoc[]) =>
  new Set(docs.filter(d => d.scope === "tenant" && d.abstractId && d.status !== "do_not_process" && d.status !== "invalid").map(d => d.abstractId)).size

// ─── Asset list ───────────────────────────────────────────────────────────────

/** GET assetList. Server side: keywords, sort, order, paging, property and park filters. */
export const getVaultAssets = endpoint<[AssetListQueryWire?], AssetListWire>({
  mock: (q = {}) => {
    const s = store.getSnapshot()
    if (s.listLoad === "loading") return pending<AssetListWire>()
    if (s.listLoad === "error") throw new ApiError(store.NOTIFICATIONS.listError, 500)
    let list = store.selectAssetRows(s)
    if (q.property_ids?.length) list = list.filter(a => q.property_ids!.includes(a.id))
    if (q.office_parks?.length) list = list.filter(a => q.office_parks!.includes(a.collectionId))
    if (q.keywords) list = list.filter(a => store.assetMatchesKeywords(a, q.keywords!))
    if (q.sort_by) list = store.sortAssetRows(list, q.sort_by, q.order) // MOCKED: without sort_by the mock keeps store order
    if (q.page == null) return { properties: list.map(assetToWire) }
    const size = q.page_size ?? store.ASSET_LIST_DEFAULT_PAGE_SIZE
    return {
      properties: list.slice((q.page - 1) * size, q.page * size).map(assetToWire),
      current_page: q.page, num_pages: Math.max(1, Math.ceil(list.length / size)), total_count: list.length,
    }
  },
  live: (q = {}) => http<AssetListWire>("GET", ROUTES.assetList, { query: { ...q } }),
})

// ─── Counts ───────────────────────────────────────────────────────────────────

export const getPortfolioCounts = endpoint<[], PortfolioCountsWire>({
  mock: () => ({ abstracts_count: abstractsIn(store.getSnapshot().docs) }),
  live: () => http<PortfolioCountsWire>("GET", ROUTES.portfolioCounts),
})

export const getTenantCounts = endpoint<[{ property_id: string; tenant_id?: number }], TenantCountsWire>({
  mock: ({ property_id, tenant_id }) => {
    const docs = store.selectAssetDocs(store.getSnapshot(), property_id).filter(d => d.scope === "tenant" && (tenant_id == null || d.tenantId === tenant_id))
    return { documents_count: docs.length, abstracts_count: abstractsIn(docs) }
  },
  live: q => http<TenantCountsWire>("GET", ROUTES.tenantCounts, { query: q }),
})

// ─── Documents ────────────────────────────────────────────────────────────────

/** Mock only: simulate the profile loading and error scenarios of an asset. Off for the aggregated table. */
export interface ProfileScenarioOpts { mockScenarios?: boolean }

function scenario(propertyId: string, opts?: ProfileScenarioOpts) {
  if (!opts?.mockScenarios) return
  const load = store.getSnapshot().assets.find(a => a.id === propertyId)?.profileLoad
  if (load === "loading") return pending<never>()
  if (load === "error") throw new ApiError(store.NOTIFICATIONS.profileError, 500)
}

/** GET tenantGroups. A bare array, one group per document set. Keyword search is server side on the real API. */
export const getTenantDocumentGroups = endpoint<[{ property_id: string; keywords?: string }, ProfileScenarioOpts?], TenantDocumentGroupWire[]>({
  mock: ({ property_id, keywords = "" }, opts) => {
    const held = scenario(property_id, opts)
    if (held) return held as Promise<TenantDocumentGroupWire[]>
    const s = store.getSnapshot()
    const matched = store.searchDocs(store.selectAssetDocs(s, property_id) as store.VaultDoc[], keywords)
    // MOCKED: store group order, not the server's name then id order, so ties in the table sort like before.
    return s.groups
      .filter(g => g.assetId === property_id)
      .map(g => ({ ...g, documents: matched.filter(d => d.scope === "tenant" && d.groupId === g.id) }))
      .filter(g => !keywords.trim() || g.documents.length > 0)
      .map(groupToWire)
  },
  live: q => http<TenantDocumentGroupWire[]>("GET", ROUTES.tenantGroups, { query: q }),
})

/** GET buildingDocuments. A bare array. */
export const getBuildingDocuments = endpoint<[{ property_id: string; keywords?: string }, ProfileScenarioOpts?], BuildingDocumentWire[]>({
  mock: ({ property_id, keywords = "" }, opts) => {
    const held = scenario(property_id, opts)
    if (held) return held as Promise<BuildingDocumentWire[]>
    const s = store.getSnapshot()
    const matched = store.searchDocs(store.selectAssetDocs(s, property_id) as store.VaultDoc[], keywords)
    return store.sortDocs(matched.filter(d => d.scope === "building"), "uploaded", true).map(buildingDocToWire) // newest first
  },
  live: q => http<BuildingDocumentWire[]>("GET", ROUTES.buildingDocuments, { query: q }),
})

/** DELETE buildingDocument?property_id. 204. Building documents only. */
export const deleteBuildingDocument = endpoint<[{ id: number; property_id: string }], void>({
  mock: ({ id, property_id }) => {
    const storeId = toStore.get(id)
    const doc = storeId ? store.getSnapshot().docs.find(d => d.id === storeId && d.assetId === property_id) : undefined
    if (!doc) throw new ApiError("Document not found", 404)
    const res = store.deleteDocument(doc.id)
    if (!res.ok) throw new ApiError(res.error, 422)
  },
  live: async ({ id, property_id }) => { await http<void>("DELETE", ROUTES.buildingDocument(String(id)), { query: { property_id } }) },
})

// ─── View and download (keyed by public_id) ───────────────────────────────────

const docByPublicId = (publicId: string) => store.getSnapshot().docs.find(d => d.publicId === publicId)

/** GET documentView. The signed url expires in 90 seconds, so fetch it when the viewer opens. */
export const getDocumentViewUrl = endpoint<[string], DocumentUrlWire>({
  mock: publicId => {
    if (!docByPublicId(publicId)) throw new ApiError("Document not found", 404)
    return { url: `mock-view://${publicId}` } // MOCKED: no real files exist
  },
  live: publicId => http<DocumentUrlWire>("GET", ROUTES.documentView(encodePath(publicId))),
})

/** GET documentDownload. */
export const getDocumentDownloadUrl = endpoint<[string], DocumentUrlWire>({
  mock: publicId => {
    const d = docByPublicId(publicId)
    if (!d) throw new ApiError("Document not found", 404)
    const res = store.requestDownload(d.id)
    if (!res.ok) throw new ApiError(res.error, 500)
    return { url: `mock-download://${publicId}` } // MOCKED: the hook builds a text file instead of following this url
  },
  live: publicId => http<DocumentUrlWire>("GET", ROUTES.documentDownload(encodePath(publicId))),
})
