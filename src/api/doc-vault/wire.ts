// Doc vault wire types: the exact JSON the real /__ROUTE__ routes return and accept (snake_case, real id types,
// real pagination keys). Source of truth: the handoff docs section 8 (live check) and section 2.1,
// Mock endpoints return these same shapes, so the adapters run unchanged in both modes.
//
// Fields marked "mock only" are not provided by the real API. They are optional, the adapters tolerate their
// absence, and they disappear together with the in-memory store.

// ─── Asset list: GET /__ROUTE__ ─────────────────────────

export interface AssetPhotoWire { url?: string | null; medium?: { url?: string | null } | null }

export interface VaultAssetWire {
  /** Asset ids are strings on this route. */
  id: string
  item_id: string
  label_one: string | null
  label_one_fallback: string
  label_two: string | null
  city_name: string
  /** Office park id; null or empty when the asset is not in a park. */
  collection_id: string | null
  collection_label: string | null
  photo?: AssetPhotoWire | null
  selected_asset_photo?: { url?: string | null } | null
  /** Distinct abstracts plus building documents. Can be null, zero or odd in edge cases. */
  document_count: number | null
  /** Property enablement. Not on the live list yet (see adapters: defaults to true). */
  doc_vault_enabled?: boolean
  /** Upload permission. Not on the live list yet (see adapters: defaults to true). */
  doc_vault_can_upload?: boolean
  /** Mock only: drives the profile loading and error scenarios. */
  mock_profile_load?: "ready" | "loading" | "error"
}

export interface AssetListQueryWire {
  keywords?: string
  /** "name" or "document_count". Anything else sorts by name. */
  sort_by?: string
  /** "desc", anything else is asc. */
  order?: string
  /** 1-based. Pagination keys are only returned when this is sent. */
  page?: number
  page_size?: number
  property_ids?: string[]
  office_parks?: string[]
}

export interface AssetListWire {
  properties: VaultAssetWire[]
  current_page?: number
  num_pages?: number
  total_count?: number
}

// ─── Counts ───────────────────────────────────────────────────────────────────

/** GET /__ROUTE__ */
export interface PortfolioCountsWire { abstracts_count: number }
/** GET /__ROUTE__?property_id&tenant_id */
export interface TenantCountsWire { documents_count: number; abstracts_count: number }

// ─── Documents ────────────────────────────────────────────────────────────────

/** Mock only. The real list serializers have no modified date, uploader or size (API verification section 8). */
export interface MockDocExtrasWire {
  modified?: string | null
  uploaded_by?: string
  /** Display size such as "4.2 MB". */
  size?: string
  size_bytes?: number
}

export interface TenantDocumentWire {
  id: number
  /** Null disables view, download and the row menu. Real values are Cloudinary public ids and may contain slashes. */
  public_id: string | null
  filename: string | null
  /** A category key or label. The adapter maps known keys to labels and passes anything else through. */
  category: string | null
  /** processing, expert_verified, do_not_process, invalid. Null or unknown means no status. */
  status: string | null
  /** ISO date. */
  uploaded_date: string | null
  abstract_id: string | null
  mock_extras?: MockDocExtrasWire
}

/** GET /__ROUTE__?property_id&keywords. A bare array. */
export interface TenantDocumentGroupWire {
  /** The document set id, or "tenant-<tenantId>". Several groups can share one tenant_id. */
  id: string
  name: string
  tenant_id: number
  logo_url: string | null
  space_names: string[]
  documents: TenantDocumentWire[]
}

/** GET /__ROUTE__?property_id&keywords. A bare array. */
export interface BuildingDocumentWire {
  id: number
  public_id: string | null
  filename: string | null
  category: string | null
  uploaded_date: string | null
  mock_extras?: MockDocExtrasWire
}

// ─── View and download ────────────────────────────────────────────────────────

/** GET /__ROUTE__ and /download. The view url is signed and expires in 90 seconds. */
export interface DocumentUrlWire { url: string }
