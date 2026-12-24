// Hooks for the two uploaders. Components use these and nothing from src/data/*. Reads return `{ data, isLoading, ... }`,
// writes return `{ mutate, isPending, error, reset }` and never throw.
import * as React from "react"
import { isLive } from "../client"
import { useApiMutation, useApiQuery, type MutationResult, type QueryResult } from "../use-api"
import {
  UPLOAD_CONFIG, abstractionTypeOptions, buildAttachTaskDocumentsRequest, buildCreateUploadsRequest, buildProfileUploadsRequest, excludeTenants,
  fileSizesByPublicId, profileUploadResult, summarizeUploads, taskUploadResult, tenantSearchFromWire, vaultCategoryOptions, readyDrafts,
  type AbstractionUploadFile, type CloudinaryRef, type Option, type TenantSearchResult, type UploadDraftWithRefs, type UploadOrigin, type UploadResult,
} from "./adapters"
import { attachTaskDocuments, createDocSet, createProfileUploads, createTask, createUploads, searchTenants, uploadFileAttempt } from "./endpoints"
import type { UploadScope } from "@/data/doc-vault"

// Lists that change when documents or tasks are added. Both areas refetch: a tenant upload also starts abstraction tasks.
const AFTER_UPLOAD = [["doc-vault"], ["abstraction"]] as const

// ─── Config ───────────────────────────────────────────────────────────────────

export interface UploadConfigModel {
  vault: typeof UPLOAD_CONFIG.vault
  abstraction: typeof UPLOAD_CONFIG.abstraction
  /** Category options for a vault upload scope: `value` is the API key, `label` the text shown. */
  categoriesFor: (scope: UploadScope) => Option[]
  /** The 15 document types offered by the abstraction uploaders. */
  documentTypes: Option[]
}
const CONFIG: UploadConfigModel = { ...UPLOAD_CONFIG, categoriesFor: vaultCategoryOptions, documentTypes: abstractionTypeOptions() }

/** Limits, stage copy and option lists. Synchronous: these are rules of the app, not server data. */
export const useUploadConfig = (): UploadConfigModel => CONFIG

// ─── Tenant search ────────────────────────────────────────────────────────────

export interface TenantSearchInput {
  propertyId: string | number | null | undefined
  /** Already debounced by the caller (see config.vault.tenantSearchDebounceMs). */
  term: string
  /** Vault tenants already added, in the `id:{n}` form. Applied here, because the server does not exclude. */
  excludeKeys?: string[]
}

/** Vault tenants, external tenants and whether a custom tenant may be created. Idle (data undefined) while the term is empty. */
export function useTenantSearch({ propertyId, term, excludeKeys = [] }: TenantSearchInput): QueryResult<TenantSearchResult> {
  const q = term.trim()
  const exclude = excludeKeys.join("|")
  // The mock needs the exclusions to decide between vault and external results, so they join its key. Live does not.
  const q2 = useApiQuery<TenantSearchResult>(
    ["uploads", "tenant-search", String(propertyId ?? ""), q, isLive ? "" : exclude],
    async () => tenantSearchFromWire(await searchTenants({ property_id: propertyId ?? "", term: q }, excludeKeys)),
    { enabled: q !== "" && propertyId != null && propertyId !== "" },
  )
  const data = React.useMemo(() => (q2.data ? excludeTenants(q2.data, excludeKeys) : undefined), [q2.data, exclude]) // eslint-disable-line react-hooks/exhaustive-deps
  return { ...q2, data }
}

// ─── One file to the file host ────────────────────────────────────────────────

export interface FileUploadHooks {
  /** False once the file was removed or the dialog reset: the run stops quietly. */
  alive: () => boolean
  onUploading: (percent: number) => void
  /** Between attempts. */
  onPending: () => void
  onSuccess: (ref: CloudinaryRef) => void
  /** After the last attempt failed. */
  onFailed: () => void
}
export interface FileToUpload { id: string; name: string; file?: File }

const sleep = (ms: number) => new Promise<void>(resolve => { window.setTimeout(resolve, ms) })

/** One initial attempt plus `retries` retries, waiting 1, 2 and 3 seconds in between (the legacy schedule). Pass retries 0 to fail at once. */
export async function runFileUpload(f: FileToUpload, hooks: FileUploadHooks, retries: number = UPLOAD_CONFIG.vault.maxRetries): Promise<void> {
  const { retryDelaysMs } = UPLOAD_CONFIG.vault
  for (let attempt = 0; attempt <= retries; attempt++) {
    hooks.onUploading(0)
    try {
      const ref = await uploadFileAttempt({ ...f, attempt, onProgress: hooks.onUploading, alive: hooks.alive })
      if (!hooks.alive()) return
      hooks.onSuccess(ref)
      return
    } catch {
      if (!hooks.alive()) return
      if (attempt < retries) {
        hooks.onPending()
        await sleep(retryDelaysMs[attempt] ?? retryDelaysMs[retryDelaysMs.length - 1])
        if (!hooks.alive()) return
      }
    }
  }
  hooks.onFailed()
}

/** Uploads one picked file with progress and retries. Stable across renders. */
export function useFileUploader() {
  return React.useMemo(() => ({ upload: runFileUpload }), [])
}

// ─── Stage progress for the submit step ───────────────────────────────────────

function useStages() {
  const [stage, setStage] = React.useState({ index: 0, percent: 0 })
  const onStage = React.useCallback((index: number, percent: number) => setStage({ index, percent }), [])
  const clear = React.useCallback(() => setStage({ index: 0, percent: 0 }), [])
  return { stageIndex: stage.index, stagePercent: stage.percent, onStage, clear }
}
type WithStages<M> = M & { stageIndex: number; stagePercent: number }

function withStages<A extends unknown[], R>(m: MutationResult<A, R>, s: ReturnType<typeof useStages>): WithStages<MutationResult<A, R>> {
  return { ...m, mutate: async (...a: A) => { s.clear(); return m.mutate(...a) }, reset: () => { s.clear(); m.reset() }, stageIndex: s.stageIndex, stagePercent: s.stagePercent }
}

// ─── Doc vault upload ─────────────────────────────────────────────────────────

export interface UploadDocumentsInput {
  /** The asset the documents belong to. */
  propertyId: string | number
  /** The wizard drafts. Only submittable ones (not being edited, every file uploaded and typed) are sent. */
  drafts: UploadDraftWithRefs[]
  /** Mock only: who the new rows say uploaded them. Live uses the signed in user. */
  uploadedBy?: string
  /** Deal context; sent only when given. */
  origin?: UploadOrigin
}

/** Submits the review step. Resolves with the per tenant summary and the success message; the lists refetch afterwards. */
export function useUploadDocuments(): WithStages<MutationResult<[UploadDocumentsInput], UploadResult>> {
  const stages = useStages()
  const m = useApiMutation(async ({ propertyId, drafts, uploadedBy, origin }: UploadDocumentsInput): Promise<UploadResult> => {
    await createUploads(buildCreateUploadsRequest(propertyId, drafts, origin), { onStage: stages.onStage, mockFileSizes: fileSizesByPublicId(drafts), mockUploadedBy: uploadedBy })
    return summarizeUploads(readyDrafts(drafts))
  }, { invalidates: AFTER_UPLOAD })
  return withStages(m, stages)
}

// ─── Abstraction uploads ──────────────────────────────────────────────────────

/** Task drawer upload: attaches 1 to 5 files to a task. Resolves with `{ taskId, message }`. */
export function useAttachTaskDocuments(): WithStages<MutationResult<[string, AbstractionUploadFile[]], { taskId: string; message: string }>> {
  const stages = useStages()
  const m = useApiMutation(async (taskId: string, files: AbstractionUploadFile[]) => {
    const res = await attachTaskDocuments(taskId, buildAttachTaskDocumentsRequest(files), { onStage: stages.onStage })
    return taskUploadResult(res.task_id)
  }, { invalidates: AFTER_UPLOAD })
  return withStages(m, stages)
}

export interface UploadProfileDocumentsInput {
  abstractId: string
  /** The lease asset id. */
  propertyId: string | number
  tenant: { id?: number | null; name: string }
  files: AbstractionUploadFile[]
}

/** Abstract page, documents tab upload. Resolves with `{ count, message }`. */
export function useUploadProfileDocuments(): WithStages<MutationResult<[UploadProfileDocumentsInput], { count: number; message: string }>> {
  const stages = useStages()
  const m = useApiMutation(async ({ abstractId, propertyId, tenant, files }: UploadProfileDocumentsInput) => {
    await createProfileUploads(buildProfileUploadsRequest(propertyId, tenant, files), { onStage: stages.onStage, abstractId })
    return profileUploadResult(files.length, tenant.name)
  }, { invalidates: [...AFTER_UPLOAD, ["abstract"]] })
  return withStages(m, stages)
}

// ─── Create a task or a doc set ───────────────────────────────────────────────

export interface CreateTaskInput { docSetId: string; documentType: string }
/** Resolves with the new task id. MOCKED in live mode: there is no real create route. */
export function useCreateTask(): MutationResult<[CreateTaskInput], { taskId: string }> {
  return useApiMutation(async (i: CreateTaskInput) => ({ taskId: (await createTask({ document_set_id: i.docSetId, document_type: i.documentType })).task_id }), { invalidates: [["abstraction"]] })
}

export interface CreateDocSetInput { tenantName: string | null; propertyName: string; country: string | null; /** Also creates a first task of this type. */ firstDocumentType?: string }
/** Resolves with the new doc set id and the first task id, when one was asked for. MOCKED in live mode. */
export function useCreateDocSet(): MutationResult<[CreateDocSetInput], { docSetId: string; taskId: string | null }> {
  return useApiMutation(async (i: CreateDocSetInput) => {
    const r = await createDocSet({ tenant_name: i.tenantName, property_name: i.propertyName, country: i.country, document_type: i.firstDocumentType })
    return { docSetId: r.document_set_id, taskId: r.task_id }
  }, { invalidates: [["abstraction"]] })
}
