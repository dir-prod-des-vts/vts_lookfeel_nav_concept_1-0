// Wire shapes for the Abstract page and the document viewer: exactly what the real /__ROUTE__ routes return
// (snake_case, real id types). Sources: the handoff docs sections 2.2, 2.4, 3.4 and 8, and the
//
// Things that are NOT confirmed against a real response are marked UNKNOWN. Things only the mock sends are marked MOCK ONLY.
// The mock endpoint in mock.ts builds these same shapes, so one adapter (adapters.ts) serves both modes.

/** A bare value in the entity graph. Identity (`*_id`) and `spatial_scope` entries are bare and are not citable. */
export type WireScalar = string | number | boolean | null

export interface WireBoundingBox {
  left: number
  top: number
  width: number
  height: number
  /** Zero based. */
  pageIndex: number
}

export interface WireCitation {
  /** TS type and JSON schema key. */
  bounding_box?: WireBoundingBox[]
  /** UNKNOWN (API verification 6.9): the Ruby `Source` struct serializes `bounding_boxes` plus `page_dimension`. The adapter reads either key. */
  bounding_boxes?: WireBoundingBox[]
  page_dimension?: { width: number; height: number } | null
  /** UNKNOWN: integer in the TS type, String in the Ruby struct, `doc_6dcf7600` in the mock JSON. The adapter stringifies it and joins on `documents[].id`. */
  document_id?: number | string | null
  /** MOCK ONLY: the paragraph the value was read from. The real API only has boxes (CAPABILITIES.citationParagraphs). */
  paragraph_id?: string
  /** MOCK ONLY: the text of that paragraph. */
  text?: string
}

export interface WireHistoryEntry {
  value: WireScalar | WireScalar[]
  created_at: string
  /** UNKNOWN: the Ruby struct types it String, the TS type number. */
  document_id?: number | string | null
  citation?: WireCitation | null
}

/** The v1 field envelope, reused by v2: `{ value, value_type?, history }`. The last history entry is the current value (UNKNOWN: order is not confirmed, the adapter sorts by document date). */
export interface WireField {
  value: WireScalar | WireScalar[]
  value_type?: string | null
  history: WireHistoryEntry[]
}

/** An entity holds fields, child entities and schedule arrays. A field envelope also satisfies this index signature, `isWireField` tells them apart. */
export interface WireEntity { [key: string]: WireNode }
export type WireNode = WireScalar | WireScalar[] | WireField | WireEntity | WireEntity[]

export interface WireVisibilityNode { key: string; children?: WireVisibilityNode[] }

/** Documents in the abstract: the tenant document serializer plus `lease_document_date` for v2. */
export interface WireTenantDocument {
  id: number
  public_id: string
  filename: string
  /** A category slug such as `original_lease`, `amendment`, `snda`. */
  category: string
  /** Never null for tenant documents. UNKNOWN whether `out_of_scope` can appear here. */
  status: string | null
  uploaded_date: string
  abstract_id: string | null
  /** v2 only, the execution date of the document. May be unparseable ("M/D/YYYY" appears in legacy data). */
  lease_document_date?: string | null
}

/** GET /__ROUTE__ 404 when all documents are invalidated, there are none, or no abstract exists. */
export interface WireAbstract {
  abstract_id: string
  version: number
  tenant: { id: number | null; name: string; logo_url?: string | null; industry?: string | null }
  property: { id: number | null; name: string }
  modified_at: string
  /** v1 payload, `{}` for v2. The v1 shape is not mapped here: only v2 abstracts render (see adapters.ts). */
  abstract_data: Record<string, unknown>
  /** v2 entity graph: category -> group -> fields, child entities and schedules. Null for v1. */
  lease_abstract: WireEntity | null
  field_visibility_config?: unknown
  /** Order and visibility of the tree. UNKNOWN: whether keys missing from the tree are hidden. The adapter hides them when a tree is sent. */
  field_visibility_config_v2?: { tree: WireVisibilityNode[] } | null
  /** Three hardcoded stub events. The adapter ignores it and builds the timeline from `documents`, as the legacy v2 UI does. */
  timeline: { id: number; event: string; description: string; created_at: string; status: string; metadata?: Record<string, string> }[]
  /** Always `[]` from the server. The adapter derives the critical dates grid from field values, as the legacy v2 UI does. */
  critical_dates: { type: string; date: string }[]
  documents: WireTenantDocument[]

  // MOCK ONLY. The real payload has no labels (the front end humanizes keys), no notes and no access info.
  /** Labels keyed by `category`, `category.group` or `category.group.field`. */
  ui_labels?: Record<string, string>
  /** Critical date notes keyed by the grid row key, for example `term.lease_commencement_date`. */
  ui_notes?: Record<string, string>
  /** Upload permission and feature flags for the signed in user. */
  ui_context?: { can_upload: boolean; flags: { silent_fields_toggle: boolean; out_of_scope_status: boolean } }
}

/** GET /__ROUTE__ and /download. Signed URL, expires in 90 seconds. 404 `{ error: 'Document not found' }`. */
export interface WireDocumentUrl { url: string }

/** MOCK ONLY: the text of a document. UNKNOWN: the real API has no text endpoint, the viewer renders the PDF from the signed URL. */
export interface WireDocumentText {
  document_id: number
  pages: { page: number; paragraphs: { id: string; heading?: string; text: string }[] }[]
}

// ─── Exports ──────────────────────────────────────────────────────────────────

/** POST /__ROUTE__ 200 with an empty body. The file arrives over a websocket (`url_to_pdf`, event `finished`). */
export interface WirePdfExportRequest { abstract_id: string; original_request_id: string; hide_silent_fields: boolean }

/** One resolved cell. UNKNOWN: the exact accepted row keys beyond abstract-export-v2.ts. */
export interface WireExportCell { value: string | number | null; format: "text" | "currency" | "number" | "percentage" | "date"; per_area: boolean; silent: boolean }
export interface WireExportRow extends WireExportCell {
  section: string
  field_group: string
  subfield: string
  instance: number
  parent_field_group: string | null
  parent_instance: number | null
}
export interface WireExportClause {
  instance: number
  applies_to: string | null
  property: string | null
  floor: string | null
  space: string | null
  periods: { label: string; cell: WireExportCell }[][]
}

/**
 * POST /__ROUTE__ (version 2). 200 `{ id }`, 422 `{ error }` over the caps
 * (10000 rows, 1000 field selections for v1). The file arrives later over the report channel.
 */
export interface WireExcelExportRequest {
  abstract_id: string
  original_request_id: string
  version: 2
  filename: string
  currency?: string
  tenant_name: string
  hide_silent: boolean
  area_unit?: string
  abstract_rows: WireExportRow[]
  schedules: Record<string, WireExportClause[]>
  schedule_columns: Record<string, string[]>
}
export interface WireExcelExportResponse { id: number }
