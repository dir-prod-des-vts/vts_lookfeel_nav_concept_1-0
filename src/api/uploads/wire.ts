// Exact wire shapes for uploads. Sources: the handoff docs section 2.1 and 2.4, and the legacy controllers

/** GET /__ROUTE__?property_id&term */
export interface TenantSearchParamsWire { property_id: string | number; term: string }

export interface VaultTenantWire {
  id: number
  name: string
  /** A String on the wire. */
  global_tenant_id: string | null
  /** An Integer on the wire. */
  cap_iq_id: number | null
  logo_url: string | null
  tenant_industry_id: number | null
  industry: string | null
}

export interface CapIqTenantWire {
  name: string
  global_tenant_id: string | null
  cap_iq_id: number | null
  logo_url: string | null
  tenant_industry_id: number | null
  industry: string | null
  alternate_names: string[]
  city: string | null
  state: string | null
  ultimate_parent_name: string | null
  score: number | null
  rank: number | null
}

export interface TenantSearchResponseWire {
  vault_tenants: VaultTenantWire[]
  cap_iq_tenants: CapIqTenantWire[]
  allow_create: boolean
}

/** What Cloudinary returns after the browser uploads the bytes (tag `document_vault`). Only this metadata is posted to the API. */
export interface CloudinaryFileWire {
  public_id: string
  filename: string
  resource_type: string
  version: string
  format: string
}

/** One file inside an upload group. `category` is an enumerize key (original_lease), never the display label. */
export interface UploadFilePayloadWire extends CloudinaryFileWire { category: string }

export interface UploadTenantWire {
  id?: number | null
  name?: string | null
  global_tenant_id?: string | null
  cap_iq_id?: number | null
  tenant_industry_id?: number | null
  custom_tenant_name?: string | null
}

export interface UploadGroupWire {
  document_type: "tenant" | "building"
  /** Present for tenant groups. At most 3 groups per request, 5 files per group. */
  tenant?: UploadTenantWire
  files: UploadFilePayloadWire[]
}

/** POST /__ROUTE__ Response 200 `{}` (created documents are not returned). Errors: 400, 404, 422 `{ errors: string[] }`. */
export interface CreateUploadsRequestWire {
  property_id: string | number
  /** deal_id and source are sent together or not at all. */
  deal_id?: number
  source?: string
  uploads: UploadGroupWire[]
}
export type CreateUploadsResponseWire = Record<string, never>

/** POST /__ROUTE__ 1 to 5 files. */
export interface AttachTaskDocumentsRequestWire {
  files: { public_id: string; filename: string; document_type: string }[]
}
/** 201. 422 and 404 return `{ errors: string[] }`. 403 is an empty head. */
export interface AttachTaskDocumentsResponseWire { task_id: string }

/**
 * Create a task or a doc set from the prototype's create dialogs. There is no real route: tasks and doc sets are created
 * server side by POST /__ROUTE__ (batch_create_lease_abstraction_tasks). These shapes belong to the mock.
 */
export interface CreateTaskRequestWire { document_set_id: string; document_type: string }
export interface CreateTaskResponseWire { task_id: string }
export interface CreateDocSetRequestWire { tenant_name: string | null; property_name: string; country: string | null; document_type?: string }
export interface CreateDocSetResponseWire { document_set_id: string; task_id: string | null }
