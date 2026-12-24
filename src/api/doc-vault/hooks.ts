// Doc vault hooks: the only data API pages and components use. Reads return the QueryResult shape
// { data, isLoading, isFetching, error, refetch }; writes return { mutate, isPending, error } and never throw.
// Query keys all start with "doc-vault", so invalidate(["doc-vault"]) refreshes everything.

import * as React from "react"
import { useHostSession } from "../session"
import { NOTIFICATIONS, docFilename, type AssetListParams, type VaultAsset, type VaultAssetRow, type VaultDoc } from "@/data/doc-vault"
import { leaseForVaultTenant } from "@/lib/abstract-data"
import type { Lease } from "@/components/leases-page"
import { ApiError, isLive } from "../client"
import { useApiMutation, useApiQuery, type QueryResult } from "../use-api"
import {
  assetListFromWire, assetQueryToWire, buildingDocFromWire, deriveProfile, groupFromWire, missingVaultAsset, parseDocId,
  resolveVaultAsset, resolveViewAbstract, type AssetList, type DocVaultFilters, type DocVaultProfile, type RawProfile, type ViewAbstractTarget,
} from "./adapters"
import {
  deleteBuildingDocument, getBuildingDocuments, getDocumentDownloadUrl, getDocumentViewUrl, getPortfolioCounts, getTenantCounts,
  getTenantDocumentGroups, getVaultAssets, mockSubscribe,
} from "./endpoints"

const KEY = "doc-vault"

/** Maps a query result's data without losing loading and error state. */
const withData = <A, B>(q: QueryResult<A>, data: B | undefined): QueryResult<B> => ({ ...q, data })

// ─── Assets ───────────────────────────────────────────────────────────────────

/**
 * The asset list. Pass params to let the server search, sort and page (real API); without a page the list is complete.
 * `items` folds office parks per page. `assets[i].docVaultEnabled` and `docVaultCanUpload` are the property flags.
 */
export function useDocVaultAssets(params: AssetListParams = {}, opts: { enabled?: boolean } = {}): QueryResult<AssetList> {
  const wire = assetQueryToWire(params)
  const q = useApiQuery([KEY, "assets", wire], () => getVaultAssets(wire), { enabled: opts.enabled, subscribe: mockSubscribe })
  const access = useHostSession()?.assetAccess
  // The list has no enablement or upload flags; the host's asset access fills them in when the wire leaves them out.
  const data = React.useMemo(() => {
    if (!q.data) return undefined
    const withAccess = access ? { ...q.data, properties: q.data.properties.map(p => { const a = access(String(p.id)); return a ? { ...p, doc_vault_enabled: p.doc_vault_enabled ?? a.docVaultEnabled, doc_vault_can_upload: p.doc_vault_can_upload ?? a.docVaultCanUpload } : p }) } : q.data
    return assetListFromWire(withAccess, params.pageSize)
  }, [q.data, params.pageSize, access])
  return withData(q, data)
}

export interface DocVaultScope {
  /** Assets in scope: the property filter applied to the vault list. */
  assets: VaultAssetRow[]
  /** True once the asset list has loaded. */
  assetsLoaded: boolean
  error: QueryResult<unknown>["error"]
  /** More than one asset: the table spans every asset in scope. */
  aggregate: boolean
  /** The asset the page shows. A placeholder (vault off) when the shell asset is not in the vault. */
  asset: VaultAsset
  /** False when the shell asset is not in the vault list. */
  found: boolean
  /** Property ids to fetch documents for. Empty while the list loads or when the vault is off for the single asset. */
  propertyIds: string[]
  /** Asset titles by id, for the Asset column in the aggregated table. */
  assetTitles: Record<string, string>
}

/**
 * Resolves which assets the Doc vault page covers. `view: "list"` means zero or several assets are selected, so the table
 * covers every asset in `propertyIds` (or all assets when it is not given). Otherwise it covers the shell asset `assetName`.
 */
export function useDocVaultScope({ assetName, view = "profile", propertyIds, enabled = true }: { assetName: string; view?: "list" | "profile"; propertyIds?: string[]; enabled?: boolean }): DocVaultScope {
  const q = useDocVaultAssets()
  return React.useMemo<DocVaultScope>(() => {
    const all = q.data?.assets ?? []
    const aggregate = view === "list"
    const assets = all.filter(a => !propertyIds || propertyIds.includes(a.id))
    const hit = resolveVaultAsset(all, assetName)
    const single = hit ?? missingVaultAsset(assetName)
    const asset: VaultAsset = aggregate ? { ...single, id: "all-assets", docVaultEnabled: true, docVaultCanUpload: false, profileLoad: "ready" } : single
    const fetchable = aggregate ? enabled : enabled && single.docVaultEnabled && !!hit
    const ids = !q.data || !fetchable ? [] : aggregate ? assets.map(a => a.id) : [single.id]
    return {
      assets, assetsLoaded: !q.isLoading, error: q.error, aggregate, asset, found: !!hit, propertyIds: ids,
      assetTitles: Object.fromEntries(assets.map(a => [a.id, a.labelOne || a.labelOneFallback])),
    }
  }, [q.data, q.isLoading, q.error, assetName, view, propertyIds, enabled])
}

// ─── Profile: tenant groups and building documents ────────────────────────────

/**
 * Documents for one or several properties, with search and filters applied. The page gets final rows.
 *
 * Fetched per property: tenant document groups and building documents (the real API needs one property per call).
 * Applied here after the fetch (see adapters.deriveProfile): keyword search, type, tenant, category and status
 * filters, and the filter option lists. Keyword search is the only part that will move server side.
 * The fetch does not depend on the filters, so typing and toggling chips never reloads.
 *
 * `aggregate` is for the all-assets table; without it a single property can simulate its mock loading and error scenarios.
 */
export function useDocVaultProfile(propertyIds: string[], filters: DocVaultFilters = {}, opts: { aggregate?: boolean; enabled?: boolean } = {}): QueryResult<DocVaultProfile> {
  const { aggregate = false, enabled = true } = opts
  const active = enabled && propertyIds.length > 0
  const q = useApiQuery<RawProfile>([KEY, "profile", propertyIds, aggregate], async () => {
    const scenarios = { mockScenarios: !aggregate && propertyIds.length === 1 }
    const perProperty = await Promise.all(propertyIds.map(async id => {
      const [groups, building] = await Promise.all([getTenantDocumentGroups({ property_id: id }, scenarios), getBuildingDocuments({ property_id: id }, scenarios)])
      return { groups: groups.map(g => groupFromWire(g, id)), buildingDocs: building.map(b => buildingDocFromWire(b, id)) }
    }))
    return { groups: perProperty.flatMap(p => p.groups), buildingDocs: perProperty.flatMap(p => p.buildingDocs) }
  }, { enabled: active, subscribe: mockSubscribe })
  const f = JSON.stringify(filters)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const data = React.useMemo(() => (q.data ? deriveProfile(q.data, filters) : undefined), [q.data, f])
  return withData(q, data)
}

// ─── Counts ───────────────────────────────────────────────────────────────────

/** Portfolio abstract count. */
export function useDocVaultPortfolioCounts(): QueryResult<{ abstractsCount: number }> {
  const q = useApiQuery([KEY, "portfolio-counts"], getPortfolioCounts, { subscribe: mockSubscribe })
  return withData(q, q.data ? { abstractsCount: q.data.abstracts_count } : undefined)
}

/** Document and abstract counts for one property, optionally one tenant. */
export function useDocVaultTenantCounts(propertyId: string | undefined, tenantId?: number): QueryResult<{ documentsCount: number; abstractsCount: number }> {
  const q = useApiQuery([KEY, "tenant-counts", propertyId, tenantId], () => getTenantCounts({ property_id: propertyId!, tenant_id: tenantId }), { enabled: !!propertyId, subscribe: mockSubscribe })
  return withData(q, q.data ? { documentsCount: q.data.documents_count, abstractsCount: q.data.abstracts_count } : undefined)
}

// ─── Document actions ─────────────────────────────────────────────────────────

/** Deletes a building document. Tenant documents cannot be deleted. On success the profile queries refetch. */
export function useDeleteDocument() {
  return useApiMutation(async (doc: Pick<VaultDoc, "id" | "assetId">) => {
    const parsed = parseDocId(doc.id)
    if (!parsed || parsed.scope !== "building") throw new ApiError(NOTIFICATIONS.deleteError, 422)
    try { await deleteBuildingDocument({ id: parsed.id, property_id: doc.assetId }) }
    catch (e) { throw new ApiError(NOTIFICATIONS.deleteError, e instanceof ApiError ? e.status : 0) }
  }, { invalidates: [[KEY]] })
}

/** Starts the browser download of a document. Failure messages are the legacy toast copy. */
export function useDownloadDocument() {
  return useApiMutation(async (doc: Pick<VaultDoc, "publicId" | "filename">) => {
    if (!doc.publicId) throw new ApiError(NOTIFICATIONS.downloadError, 404)
    let url: string
    try { url = (await getDocumentDownloadUrl(doc.publicId)).url }
    catch (e) { throw new ApiError(NOTIFICATIONS.downloadError, e instanceof ApiError ? e.status : 0) }
    triggerDownload(url, docFilename({ filename: doc.filename }))
  })
}

function triggerDownload(url: string, filename: string) {
  // MOCKED: no real files exist, so mock mode downloads a small text file built in the browser.
  const href = isLive ? url : URL.createObjectURL(new Blob([`Mock copy of ${filename}`], { type: "text/plain" }))
  const a = document.createElement("a")
  a.href = href
  a.download = filename
  a.rel = "noopener noreferrer"
  a.click()
  if (!isLive) URL.revokeObjectURL(href)
}

/**
 * The signed url to view a document. Enabled while a public id is given, so pass `open ? doc.publicId : null`.
 * The url expires in 90 seconds, so it is fetched each time the viewer opens, never cached.
 */
export function useDocumentViewUrl(publicId: string | null | undefined): QueryResult<{ url: string }> {
  return useApiQuery([KEY, "view-url", publicId], () => getDocumentViewUrl(publicId!), { enabled: !!publicId })
}

// ─── View abstract ────────────────────────────────────────────────────────────

/**
 * Returns a resolver for the View abstract button of a row or group: the tenant, the abstract id and the lease,
 * or undefined when the button must be disabled. Stable between renders, safe to call inside table cells.
 */
export function useViewAbstractResolver(): (docs: VaultDoc[], assetTitle?: string) => ViewAbstractTarget | undefined {
  return React.useCallback((docs, assetTitle) => resolveViewAbstract(docs, { assetTitle, live: isLive }), [])
}

/**
 * The lease behind a tenant, for the document viewer's chat and the View full lease abstract footer.
 * MOCKED: a lookup in the mock leases; live mode has no tenant to lease endpoint yet, so it returns undefined there.
 */
export function useVaultTenantLease(tenant: string | null | undefined, assetTitle?: string): Lease | undefined {
  return React.useMemo(() => (tenant && !isLive ? leaseForVaultTenant(tenant, assetTitle) : undefined), [tenant, assetTitle])
}
