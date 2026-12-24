// One endpoint function per real route. The mock side reads and writes the in-memory stores and returns wire shapes;
// the live side calls the API routes. Mock only helpers (progress, stages, sizes) are kept here so the hooks and the
// components stay free of simulation code.
import { ApiError, endpoint, http } from "../client"
import { ROUTES } from "../routes"
import {
  NOTIFICATIONS, searchTenantDirectory, submitUploads,
  type CapIqTenantResult, type UploadDraft, type UploadFile, type UploadScope, type VaultTenantResult,
} from "@/data/doc-vault"
import { createDocSet as storeCreateDocSet, createTask as storeCreateTask, uploadProfileDocuments, uploadTaskDocuments } from "@/data/abstraction"
import {
  UPLOAD_CONFIG, capIqToInt, categoryToLabel, simulatedRef, uploadTenantToStore, type CloudinaryRef, type UploadStageConfig,
} from "./adapters"
import type {
  AttachTaskDocumentsRequestWire, AttachTaskDocumentsResponseWire, CapIqTenantWire, CreateDocSetRequestWire, CreateDocSetResponseWire,
  CreateTaskRequestWire, CreateTaskResponseWire, CreateUploadsRequestWire, CreateUploadsResponseWire, TenantSearchParamsWire,
  TenantSearchResponseWire, VaultTenantWire,
} from "./wire"

// ─── Mock helpers (never reached in live mode) ────────────────────────────────

const sleep = (ms: number) => new Promise<void>(resolve => { window.setTimeout(resolve, ms) })
const fail = (message: string, status = 422): never => { throw new ApiError(message, status) }
/** Store results are `{ ok, value } | { ok, error }`. Endpoints throw instead, like a failed request. */
function unwrap<T>(r: { ok: true; value: T } | { ok: false; error: string }): T { return r.ok ? r.value : fail(r.error) }

/** Reports stage after stage with the configured pauses. MOCK only: the real request has no staged progress. */
async function runMockStages(stages: readonly UploadStageConfig[], onStage?: StageReporter) {
  for (let i = 0; i < stages.length; i++) {
    onStage?.(i, stages[i].percent)
    if (stages[i].ms > 0) await sleep(stages[i].ms)
  }
}
/** Live: the request is one call, so only the first and last stage are reported. */
async function runLiveStages<T>(stages: readonly UploadStageConfig[], onStage: StageReporter | undefined, call: () => Promise<T>): Promise<T> {
  onStage?.(0, stages[0].percent)
  const out = await call()
  onStage?.(stages.length - 1, stages[stages.length - 1].percent)
  return out
}

export type StageReporter = (index: number, percent: number) => void
export interface SubmitOptions {
  onStage?: StageReporter
  /** MOCK only. The wire has no file size, so the table size column is filled from here. */
  mockFileSizes?: Record<string, number>
  /** MOCK only. Live uploads are attributed to the signed in user by the server. */
  mockUploadedBy?: string
}

import { getFileUploader } from "./file-uploader"
const LIVE_STORAGE_MESSAGE = "File storage is not connected yet, so documents cannot be uploaded in live mode."
const refuseSimulated = (publicIds: string[]) => { if (publicIds.some(id => id.startsWith("mock/"))) throw new ApiError(LIVE_STORAGE_MESSAGE) }

// ─── Tenant search ────────────────────────────────────────────────────────────

const vaultToWire = (t: VaultTenantResult): VaultTenantWire => ({
  id: t.id, name: t.name, global_tenant_id: String(t.globalTenantId), cap_iq_id: capIqToInt(t.capIqId), logo_url: t.logoUrl ?? null, tenant_industry_id: t.industryId, industry: t.industry,
})
const capIqToWire = (t: CapIqTenantResult): CapIqTenantWire => ({
  name: t.name, global_tenant_id: null, cap_iq_id: capIqToInt(t.capIqId), logo_url: null, tenant_industry_id: null, industry: t.industry,
  alternate_names: [...t.alternateNames], city: t.city, state: t.state, ultimate_parent_name: t.ultimateParentName, score: t.score, rank: t.rank,
})

/** GET tenantSearch. `excludeKeys` is MOCK only: the real search does not exclude. */
export const searchTenants = endpoint({
  mock: (p: TenantSearchParamsWire, excludeKeys: string[] = []): TenantSearchResponseWire => {
    const r = searchTenantDirectory(p.term, excludeKeys)
    return { vault_tenants: r.vaultTenants.map(vaultToWire), cap_iq_tenants: r.capIqTenants.map(capIqToWire), allow_create: r.allowCreate }
  },
  live: (p: TenantSearchParamsWire, _excludeKeys?: string[]) => http<TenantSearchResponseWire>("GET", ROUTES.tenantSearch, { query: { property_id: p.property_id, term: p.term } }),
})

// ─── File upload (browser to Cloudinary) ──────────────────────────────────────

export interface FileAttemptInput {
  id: string
  name: string
  file?: File
  /** 0 for the first try, then 1 to maxRetries. */
  attempt: number
  onProgress: (percent: number) => void
  /** Turns false when the file was removed or the dialog reset. */
  alive: () => boolean
}

// MOCK simulation of one request. A file whose name contains "fail" fails every attempt; "flaky" fails its first two.
const TICKS = 8
const TICK_MS = 80
const attemptShouldFail = (name: string, attempt: number) => /fail/i.test(name) || (/flaky/i.test(name) && attempt < 2)
async function simulateAttempt(i: FileAttemptInput): Promise<boolean> {
  const failAt = attemptShouldFail(i.name, i.attempt) ? Math.floor(TICKS / 2) : -1
  for (let tick = 1; tick <= TICKS; tick++) {
    await sleep(TICK_MS)
    if (!i.alive()) return true
    if (tick === failAt) return false
    i.onProgress(Math.round((tick / TICKS) * 100))
  }
  return true
}

/** One upload attempt. Resolves with the Cloudinary metadata; rejects when the attempt failed (the hook retries). */
export const uploadFileAttempt = endpoint({
  mock: async (i: FileAttemptInput): Promise<CloudinaryRef> => {
    if (!(await simulateAttempt(i))) throw new ApiError("Upload failed")
    return simulatedRef(i.id, i.name)
  },
  // Live: the host's uploader (configureFileUploader) sends the bytes to storage. Without one, refuse instead of pretending.
  live: async (i: FileAttemptInput): Promise<CloudinaryRef> => {
    const uploader = getFileUploader()
    if (!uploader || !i.file) throw new ApiError(LIVE_STORAGE_MESSAGE)
    const meta = await uploader.upload({ file: i.file, onProgress: i.onProgress })
    return { ...meta, filename: meta.filename || i.name }
  },
})

// ─── Doc vault upload submit ──────────────────────────────────────────────────

function draftsFromWire(req: CreateUploadsRequestWire, sizes: Record<string, number>): UploadDraft[] {
  return req.uploads.map((u, n) => {
    const scope: UploadScope = u.document_type === "tenant" ? "tenant_documents" : "building_documents"
    const files: UploadFile[] = u.files.map(f => ({
      id: f.public_id, name: f.filename, size: sizes[f.public_id] ?? 0, category: categoryToLabel(scope, f.category), status: "success", progress: 100,
    }))
    return { id: `wire-${n}`, scope, tenant: uploadTenantToStore(u.tenant), files, edit: false }
  })
}

/** POST uploads. The real response is `{}`; the caller refetches the lists. */
export const createUploads = endpoint({
  mock: async (req: CreateUploadsRequestWire, opts: SubmitOptions = {}): Promise<CreateUploadsResponseWire> => {
    await runMockStages(UPLOAD_CONFIG.vault.stages, opts.onStage)
    // A file whose name contains "submit-error" makes the final submit fail, so the failure alert can be exercised.
    if (req.uploads.some(u => u.files.some(f => /submit-error/i.test(f.filename)))) fail(NOTIFICATIONS.uploadError)
    unwrap(submitUploads(String(req.property_id), draftsFromWire(req, opts.mockFileSizes ?? {}), opts.mockUploadedBy))
    return {}
  },
  live: (req: CreateUploadsRequestWire, opts: SubmitOptions = {}) => {
    refuseSimulated(req.uploads.flatMap(u => u.files.map(f => f.public_id)))
    return runLiveStages(UPLOAD_CONFIG.vault.stages, opts.onStage, () => http<CreateUploadsResponseWire>("POST", ROUTES.uploads, { body: req }))
  },
})

/**
 * Abstract page, documents tab. Live posts the same vault uploads route as one tenant upload.
 * `abstractId` is MOCK only: the mock store keeps documents per abstract profile.
 */
export const createProfileUploads = endpoint({
  mock: async (req: CreateUploadsRequestWire, opts: SubmitOptions & { abstractId: string }): Promise<CreateUploadsResponseWire> => {
    await runMockStages(UPLOAD_CONFIG.abstraction.stages, opts.onStage)
    const files = req.uploads.flatMap(u => u.files.map(f => ({ filename: f.filename, category: f.category })))
    unwrap(uploadProfileDocuments(opts.abstractId, files))
    return {}
  },
  // MOCKED: the legacy documents tab route is assumed to be the vault uploads route; confirm with the backend team.
  live: (req: CreateUploadsRequestWire, opts: SubmitOptions & { abstractId: string }) => {
    refuseSimulated(req.uploads.flatMap(u => u.files.map(f => f.public_id)))
    return runLiveStages(UPLOAD_CONFIG.abstraction.stages, opts.onStage, () => http<CreateUploadsResponseWire>("POST", ROUTES.uploads, { body: req }))
  },
})

// ─── Attach documents to a task (task drawer) ─────────────────────────────────

/** POST taskDocuments. 201 `{ task_id }`. */
export const attachTaskDocuments = endpoint({
  mock: async (taskId: string, req: AttachTaskDocumentsRequestWire, opts: SubmitOptions = {}): Promise<AttachTaskDocumentsResponseWire> => {
    await runMockStages(UPLOAD_CONFIG.abstraction.stages, opts.onStage)
    unwrap(uploadTaskDocuments(taskId, req.files.map(f => ({ filename: f.filename, category: f.document_type }))))
    return { task_id: taskId }
  },
  live: (taskId: string, req: AttachTaskDocumentsRequestWire, opts: SubmitOptions = {}) => {
    refuseSimulated(req.files.map(f => f.public_id))
    return runLiveStages(UPLOAD_CONFIG.abstraction.stages, opts.onStage, () => http<AttachTaskDocumentsResponseWire>("POST", ROUTES.taskDocuments(encodeURIComponent(taskId)), { body: req }))
  },
})

// ─── Create a task or a doc set (prototype create dialogs) ────────────────────

/** MOCKED in live mode: the legacy page has no create controls. Tasks are created server side by the vault upload POST. */
export const createTask = endpoint({
  mock: (req: CreateTaskRequestWire): CreateTaskResponseWire => ({ task_id: unwrap(storeCreateTask({ docSetId: req.document_set_id, documentType: req.document_type })) }),
  // MOCKED: no real route; the in-memory store is used so the dialog keeps working.
  live: async (req: CreateTaskRequestWire): Promise<CreateTaskResponseWire> => ({ task_id: unwrap(storeCreateTask({ docSetId: req.document_set_id, documentType: req.document_type })) }),
})

export const createDocSet = endpoint({
  mock: (req: CreateDocSetRequestWire): CreateDocSetResponseWire => {
    const id = unwrap(storeCreateDocSet({ tenantName: req.tenant_name, propertyName: req.property_name, country: req.country }))
    const taskId = req.document_type ? unwrap(storeCreateTask({ docSetId: id, documentType: req.document_type })) : null
    return { document_set_id: id, task_id: taskId }
  },
  // MOCKED: no real route; the in-memory store is used so the dialog keeps working.
  live: async (req: CreateDocSetRequestWire): Promise<CreateDocSetResponseWire> => {
    const id = unwrap(storeCreateDocSet({ tenantName: req.tenant_name, propertyName: req.property_name, country: req.country }))
    const taskId = req.document_type ? unwrap(storeCreateTask({ docSetId: id, documentType: req.document_type })) : null
    return { document_set_id: id, task_id: taskId }
  },
})
