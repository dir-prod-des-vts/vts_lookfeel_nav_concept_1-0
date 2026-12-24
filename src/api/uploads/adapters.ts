// Wire <-> UI model conversion for uploads, plus the pure rules the uploaders share (limits, validation, categories).
// Everything here is pure and runs in both mock and live mode. UI models keep the existing store types
// (UploadTenant, UploadDraft, UploadFile) so the current components compile unchanged.
import {
  BUILDING_CATEGORY_KEYS, BUILDING_CATEGORY_LABEL, TENANT_CATEGORY_KEYS, TENANT_CATEGORY_LABEL, UPLOAD_LIMITS as VAULT_LIMITS, UPLOAD_STAGES,
  TENANT_SEARCH_DEBOUNCE_MS, canReviewUpload, draftSubmittable, overflowNotice, tenantKey, uploadSuccessMessage as vaultSuccessMessage, validateUploadFile as validateVaultFile,
  type CapIqTenantResult, type UploadDraft, type UploadFile, type UploadScope, type UploadTenant, type VaultTenantResult,
} from "@/data/doc-vault"
import {
  UPLOAD_DOCUMENT_TYPES, UPLOAD_LIMITS as ABSTRACTION_LIMITS, capUploadFiles, documentTypeLabel, taskUploadSuccessMessage,
  uploadSuccessMessage as profileSuccessMessage, validateUploadFile as validateAbstractionFile,
} from "@/data/abstraction"
import type {
  AttachTaskDocumentsRequestWire, CapIqTenantWire, CloudinaryFileWire, CreateUploadsRequestWire, TenantSearchResponseWire,
  UploadFilePayloadWire, UploadGroupWire, UploadTenantWire, VaultTenantWire,
} from "./wire"

// ─── Config: limits, stages and option lists ──────────────────────────────────

export interface UploadStageConfig { label: string; ms: number; percent: number }
export interface Option { value: string; label: string }

export const UPLOAD_CONFIG = {
  vault: {
    maxFiles: VAULT_LIMITS.maxFiles,
    maxTenants: VAULT_LIMITS.maxTenants,
    maxFileMb: VAULT_LIMITS.maxFileMb,
    maxRetries: VAULT_LIMITS.maxRetries,
    retryDelaysMs: VAULT_LIMITS.retryDelaysMs,
    tenantSearchDebounceMs: TENANT_SEARCH_DEBOUNCE_MS,
    stages: UPLOAD_STAGES as readonly UploadStageConfig[],
  },
  abstraction: {
    maxFiles: ABSTRACTION_LIMITS.maxFiles,
    maxFileMb: ABSTRACTION_LIMITS.maxBytes / 1024 / 1024,
    stages: [
      { label: "Uploading documents", ms: 450, percent: 33 },
      { label: "Starting document processing", ms: 450, percent: 66 },
      { label: "Finalizing upload", ms: 450, percent: 99 },
    ] as readonly UploadStageConfig[],
  },
} as const

/** Category options for the vault wizard. `value` is the enumerize key the API wants, `label` the display text. */
export function vaultCategoryOptions(scope: UploadScope): Option[] {
  return scope === "building_documents"
    ? BUILDING_CATEGORY_KEYS.map(k => ({ value: k, label: BUILDING_CATEGORY_LABEL[k] }))
    : TENANT_CATEGORY_KEYS.map(k => ({ value: k, label: TENANT_CATEGORY_LABEL[k] }))
}
/** Document type options for the abstraction uploaders. `value` is the slug. */
export const abstractionTypeOptions = (): Option[] => UPLOAD_DOCUMENT_TYPES.map(t => ({ value: t as string, label: documentTypeLabel(t) }))

const keyByLabel = (scope: UploadScope) => new Map(vaultCategoryOptions(scope).map(o => [o.label, o.value]))
/** The wizard stores display labels as the category. The wire needs the key. A value that is already a key passes through. */
export const categoryToKey = (scope: UploadScope, labelOrKey: string | null): string => (labelOrKey ? keyByLabel(scope).get(labelOrKey) ?? labelOrKey : "other")
export const categoryToLabel = (scope: UploadScope, keyOrLabel: string): string => vaultCategoryOptions(scope).find(o => o.value === keyOrLabel)?.label ?? keyOrLabel

// ─── Cloudinary reference ─────────────────────────────────────────────────────

/** Cloudinary metadata of one uploaded file. `simulated` is true when the bytes never left the browser (mock mode). */
export interface CloudinaryRef extends CloudinaryFileWire { simulated?: boolean }
export const simulatedRef = (id: string, filename: string): CloudinaryRef => ({ public_id: `mock/${id}`, filename, resource_type: "image", version: "1", format: "pdf", simulated: true })
const toFileWire = (r: CloudinaryRef): CloudinaryFileWire => ({ public_id: r.public_id, filename: r.filename, resource_type: r.resource_type, version: r.version, format: r.format })

/** A vault wizard file plus the Cloudinary metadata returned when its upload finished. */
export type UploadFileWithRef = UploadFile & { cloudinary?: CloudinaryRef }

// ─── Tenant models ────────────────────────────────────────────────────────────
// The wire carries `global_tenant_id` as an opaque UUID string and `tenant_industry_id` as an integer. The store types in
// src/data/doc-vault.ts still say number for the global id and have no industry id on external tenants, so the UI models
// are widened here. They are structurally a superset of the store types, except the global id (string), so the few store
// helpers that take a tenant are reached through the wrappers below.

/** A tenant picked for an upload group. `globalTenantId` is an opaque string, never parsed. */
export type UploadTenantModel = Omit<UploadTenant, "globalTenantId"> & { globalTenantId: string | null; industryId?: number | null }
/** A tenant already in the vault. */
export type VaultTenantModel = Omit<VaultTenantResult, "globalTenantId" | "industryId"> & { globalTenantId: string | null; industryId: number | null }
/** An external (Cap IQ) tenant. Carries the ids the server needs to link it globally when it is picked. */
export type CapIqTenantModel = CapIqTenantResult & { globalTenantId: string | null; industryId: number | null; logoUrl?: string }

export type UploadDraftWithRefs = Omit<UploadDraft, "files" | "tenant"> & { files: UploadFileWithRef[]; tenant: UploadTenantModel | null }

// The store helpers only read the fields that do not differ, so the cast is safe. It lives here and nowhere else.
const asStoreDraft = (d: Pick<UploadDraftWithRefs, "id" | "scope" | "tenant" | "files" | "edit">) => d as unknown as UploadDraft
/** Store rule: every file uploaded and typed, and a tenant chosen for tenant scope. */
export const isDraftSubmittable = (d: Pick<UploadDraftWithRefs, "id" | "scope" | "tenant" | "files" | "edit">): boolean => draftSubmittable(asStoreDraft(d))
/** Store rule: review is enabled when the active draft is submittable, or committed ones exist and the active one is empty. */
export const canReviewDrafts = (drafts: UploadDraftWithRefs[], activeId: string): boolean => canReviewUpload(drafts.map(asStoreDraft), activeId)
/** `id:{n}` for a vault tenant, `custom:{name}` otherwise. */
export const uploadTenantKey = (t: Pick<UploadTenantModel, "id" | "name" | "customTenantName">): string => tenantKey(t as UploadTenant)
const toStoreTenant = (t: UploadTenantModel | null): UploadTenant | null => (t ? { ...t, globalTenantId: toNumber(t.globalTenantId) } : null)

// ─── Tenant search ────────────────────────────────────────────────────────────

export interface TenantSearchResult { vaultTenants: VaultTenantModel[]; capIqTenants: CapIqTenantModel[]; allowCreate: boolean }

const toNumber = (s: string | null | undefined): number | null => { const n = s == null || s === "" ? NaN : Number(s); return Number.isFinite(n) ? n : null }
/** "IQ500101" and "500101" both give 500101. Null when there are no digits. */
export const capIqToInt = (s: string | null | undefined): number | null => { const d = (s ?? "").replace(/\D/g, ""); return d ? Number(d) : null }

export const vaultTenantFromWire = (w: VaultTenantWire): VaultTenantModel => ({
  id: w.id, name: w.name, globalTenantId: w.global_tenant_id ?? null, capIqId: w.cap_iq_id == null ? null : String(w.cap_iq_id),
  logoUrl: w.logo_url ?? undefined, industryId: w.tenant_industry_id ?? null, industry: w.industry ?? "", source: "vault",
})
export const capIqTenantFromWire = (w: CapIqTenantWire): CapIqTenantModel => ({
  name: w.name, capIqId: w.cap_iq_id == null ? "" : String(w.cap_iq_id), alternateNames: w.alternate_names ?? [], city: w.city ?? "", state: w.state ?? "",
  ultimateParentName: w.ultimate_parent_name ?? "", score: w.score ?? 0, rank: w.rank ?? 0, industry: w.industry ?? "", source: "cap_iq",
  globalTenantId: w.global_tenant_id ?? null, industryId: w.tenant_industry_id ?? null, logoUrl: w.logo_url ?? undefined,
})
export const tenantSearchFromWire = (w: TenantSearchResponseWire): TenantSearchResult => ({
  vaultTenants: (w.vault_tenants ?? []).map(vaultTenantFromWire), capIqTenants: (w.cap_iq_tenants ?? []).map(capIqTenantFromWire), allowCreate: !!w.allow_create,
})
/** Drops vault tenants already added (keys in the `id:{n}` form of tenantKey). The backend does not filter. */
export const excludeTenants = (r: TenantSearchResult, excludeKeys: readonly string[]): TenantSearchResult =>
  excludeKeys.length === 0 ? r : { ...r, vaultTenants: r.vaultTenants.filter(t => !excludeKeys.includes(`id:${t.id}`)) }

export function uploadTenantToWire(t: UploadTenantModel): UploadTenantWire {
  return {
    id: t.id, name: t.name, global_tenant_id: t.globalTenantId ?? null, cap_iq_id: capIqToInt(t.capIqId),
    tenant_industry_id: t.industryId ?? null, custom_tenant_name: t.customTenantName ?? null,
  }
}
export function uploadTenantFromWire(w: UploadTenantWire | undefined): UploadTenantModel | null {
  if (!w) return null
  const name = w.custom_tenant_name ?? w.name ?? ""
  return {
    id: w.id ?? null, globalTenantId: w.global_tenant_id ?? null, capIqId: w.cap_iq_id == null ? null : String(w.cap_iq_id), name,
    customTenantName: w.custom_tenant_name ?? undefined, industryId: w.tenant_industry_id ?? null,
  }
}
/** The in-memory store still types the global id as a number. Used only by the mock endpoint. */
export const uploadTenantToStore = (w: UploadTenantWire | undefined): UploadTenant | null => toStoreTenant(uploadTenantFromWire(w))

// ─── Vault upload request and result ──────────────────────────────────────────

export interface UploadOrigin { dealId: number; source: string }
export interface UploadResult {
  /** Per tenant (or building) counts, in submit order. Empty when nothing was ready to submit. */
  summary: { tenant?: string; count: number }[]
  /** "You've successfully uploaded ...", or null when nothing was submitted. */
  message: string | null
  documentCount: number
}

export const readyDrafts = <D extends Pick<UploadDraftWithRefs, "id" | "edit" | "files" | "scope" | "tenant">>(drafts: D[]): D[] => drafts.filter(d => !d.edit && isDraftSubmittable(d))

export function summarizeUploads(drafts: Pick<UploadDraftWithRefs, "scope" | "tenant" | "files">[]): UploadResult {
  const summary = drafts.map(d => ({ tenant: d.scope === "tenant_documents" ? d.tenant?.name : undefined, count: d.files.length }))
  return { summary, message: summary.length > 0 ? vaultSuccessMessage(summary) : null, documentCount: summary.reduce((n, s) => n + s.count, 0) }
}

/** Builds the POST body. A file with no Cloudinary metadata gets a simulated reference, which the live endpoint refuses. */
export function buildCreateUploadsRequest(propertyId: string | number, drafts: UploadDraftWithRefs[], origin?: UploadOrigin): CreateUploadsRequestWire {
  const uploads: UploadGroupWire[] = readyDrafts(drafts).map(d => ({
    document_type: d.scope === "tenant_documents" ? "tenant" : "building",
    ...(d.scope === "tenant_documents" && d.tenant ? { tenant: uploadTenantToWire(d.tenant) } : {}),
    files: d.files.map((f): UploadFilePayloadWire => ({ ...toFileWire(f.cloudinary ?? simulatedRef(f.id, f.name)), category: categoryToKey(d.scope, f.category) })),
  }))
  return { property_id: propertyId, ...(origin ? { deal_id: origin.dealId, source: origin.source } : {}), uploads }
}

/** Size of each file by public_id. The wire has no size, so the mock endpoint needs this to fill the table. Live ignores it. */
export const fileSizesByPublicId = (drafts: UploadDraftWithRefs[]): Record<string, number> => {
  const out: Record<string, number> = {}
  for (const d of readyDrafts(drafts)) for (const f of d.files) out[(f.cloudinary ?? simulatedRef(f.id, f.name)).public_id] = f.size
  return out
}

export const tenantKeyOf = uploadTenantKey

// ─── Abstraction uploads ──────────────────────────────────────────────────────

/** A file picked in an abstraction uploader: its document type slug and, once uploaded, the Cloudinary metadata. */
export interface AbstractionUploadFile { id?: string; filename: string; category: string; cloudinary?: CloudinaryRef }

export function buildAttachTaskDocumentsRequest(files: AbstractionUploadFile[]): AttachTaskDocumentsRequestWire {
  return { files: files.map((f, i) => ({ public_id: (f.cloudinary ?? simulatedRef(f.id ?? String(i), f.filename)).public_id, filename: f.filename, document_type: f.category })) }
}
export const taskUploadResult = (taskId: string) => ({ taskId, message: taskUploadSuccessMessage(taskId) })
export const profileUploadResult = (count: number, tenantName: string) => ({ count, message: profileSuccessMessage(count, tenantName || "this tenant") })

// ─── File validation ──────────────────────────────────────────────────────────

export interface FileCheck {
  accepted: File[]
  /** One message per rejected file, in selection order. */
  errors: string[]
  /** Files that did not fit under the file cap. */
  overflow: File[]
  /** Ready made copy for the overflow, or null when nothing overflowed. */
  overflowMessage: string | null
}

/** Reads the first bytes: a real PDF starts with "%PDF-". A read error counts as invalid. */
export async function hasPdfHeader(file: Blob): Promise<boolean> {
  try { return (await file.slice(0, 5).text()) === "%PDF-" } catch { return false }
}

/** Doc vault order: validate every selected file (type, size, header), then cap the valid ones to the free slots. */
export async function checkVaultFiles(list: File[], existingCount: number): Promise<FileCheck> {
  const checked = await Promise.all(list.map(async f => {
    const mime = f.type.toLowerCase()
    if (mime !== "application/pdf") return { file: f, error: `${f.name} is not a supported file type.` }
    const headerValid = await hasPdfHeader(f)
    return { file: f, error: validateVaultFile({ name: f.name, size: f.size, type: mime, headerValid }) }
  }))
  const errors = checked.flatMap(c => (c.error ? [c.error] : []))
  const valid = checked.filter(c => !c.error).map(c => c.file)
  const room = Math.max(0, VAULT_LIMITS.maxFiles - existingCount)
  const overflow = valid.slice(room)
  return { accepted: valid.slice(0, room), errors, overflow, overflowMessage: overflow.length ? overflowNotice(overflow.map(f => f.name)) : null }
}

/** Abstraction order: cap the selection first, then validate what fits (type, size, header). */
export async function checkAbstractionFiles(list: File[], existingCount: number): Promise<FileCheck> {
  const { accepted, message } = capUploadFiles(existingCount, list)
  const errors: string[] = []
  const ok: File[] = []
  for (const f of accepted) {
    const header = await f.slice(0, 5).text().catch(() => undefined)
    const error = validateAbstractionFile({ name: f.name, size: f.size, type: f.type, header })
    if (error) errors.push(error)
    else ok.push(f)
  }
  return { accepted: ok, errors, overflow: list.filter(f => !accepted.includes(f)), overflowMessage: message }
}

// ─── Abstract page documents tab upload ───────────────────────────────────────

/**
 * The abstract page adds documents to a lease. The legacy documents tab posts them through the vault uploads route as
 * tenant documents of the lease tenant, so the body is the same as a one tenant vault upload.
 */
export function buildProfileUploadsRequest(propertyId: string | number, tenant: { id?: number | null; name: string }, files: AbstractionUploadFile[]): CreateUploadsRequestWire {
  return {
    property_id: propertyId,
    uploads: [{
      document_type: "tenant",
      tenant: { id: tenant.id ?? null, name: tenant.name },
      files: files.map((f, i): UploadFilePayloadWire => ({ ...toFileWire(f.cloudinary ?? simulatedRef(f.id ?? String(i), f.filename)), category: f.category })),
    }],
  }
}
