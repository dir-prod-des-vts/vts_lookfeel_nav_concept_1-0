import * as React from "react"
import { toast } from "sonner"
import {
  BUILDING_CATEGORY_OPTIONS, NOTIFICATIONS, TENANT_CATEGORY_OPTIONS, UPLOAD_LIMITS, UPLOAD_STAGES,
  canReviewUpload, draftSubmittable, submitUploads, takeFiles, uploadSuccessMessage, validateUploadFile,
  type UploadDraft, type UploadFile, type UploadScope, type UploadTenant, type VaultDoc,
} from "@/data/doc-vault"
import { DroppedFilesNotice } from "./dropped-files-notice"
import { hasPdfHeader, runFileUpload } from "./mock-upload"

export type UploadStep = "scope" | "upload" | "review"
export const UPLOAD_STEPS: { id: UploadStep; label: string }[] = [
  { id: "scope", label: "Scope" }, { id: "upload", label: "Upload" }, { id: "review", label: "Review" },
]

const TOAST_MS = 8000
let draftCounter = 0
let fileCounter = 0
const newDraft = (scope: UploadScope): UploadDraft => ({ id: `draft-${++draftCounter}`, scope, tenant: null, files: [], edit: false })
const hasContent = (d: UploadDraft) => d.files.length > 0 || d.tenant != null

export interface SubmitOutcome { created: VaultDoc[]; scope: UploadScope }
export interface UseUploadWizardOptions {
  assetId: string
  uploadedBy?: string
  /** Called after a successful submit, before the dialog closes. */
  onSubmitted?: (outcome: SubmitOutcome) => void
  /** Called to close the dialog (success or cancel). */
  onClose: () => void
}

/** State machine for the upload dialog: steps, drafts (one per tenant), mocked per-file uploads and submit. */
export function useUploadWizard({ assetId, uploadedBy, onSubmitted, onClose }: UseUploadWizardOptions) {
  const [step, setStep] = React.useState<UploadStep>("scope")
  const [scope, setScopeState] = React.useState<UploadScope | null>(null)
  const [drafts, setDrafts] = React.useState<UploadDraft[]>([])
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)
  const [stageIndex, setStageIndex] = React.useState(0)
  const [stagePercent, setStagePercent] = React.useState(0)
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const session = React.useRef(0)
  const removed = React.useRef(new Set<string>())
  const draftsRef = React.useRef(drafts)
  draftsRef.current = drafts

  const active = drafts.find(d => d.id === activeId) ?? null
  const categories = scope === "building_documents" ? BUILDING_CATEGORY_OPTIONS : TENANT_CATEGORY_OPTIONS
  const committed = drafts.filter(d => d.id !== activeId && !d.edit && draftSubmittable(d))
  const activeHasFiles = (active?.files.length ?? 0) > 0
  const tenantCount = committed.length + (activeHasFiles ? 1 : 0)
  const atTenantLimit = scope === "tenant_documents" && committed.length >= UPLOAD_LIMITS.maxTenants
  const canAddTenant = scope === "tenant_documents" && !!active && draftSubmittable(active) && committed.length + 1 < UPLOAD_LIMITS.maxTenants
  const reviewable = !!activeId && canReviewUpload(drafts, activeId)
  const summaryDrafts = drafts.filter(d => !d.edit && draftSubmittable(d))

  const reset = React.useCallback(() => {
    session.current += 1
    removed.current.clear()
    setStep("scope"); setScopeState(null); setDrafts([]); setActiveId(null)
    setSubmitting(false); setStageIndex(0); setStagePercent(0); setSubmitError(null)
  }, [])

  const patchDraft = (id: string, fn: (d: UploadDraft) => UploadDraft) => setDrafts(prev => prev.map(d => (d.id === id ? fn(d) : d)))
  const patchFile = (draftId: string, fileId: string, patch: Partial<UploadFile>) =>
    patchDraft(draftId, d => ({ ...d, files: d.files.map(f => (f.id === fileId ? { ...f, ...patch } : f)) }))

  const chooseScope = (next: UploadScope) => {
    if (next === scope) return
    session.current += 1
    removed.current.clear()
    const d = newDraft(next)
    setScopeState(next); setDrafts([d]); setActiveId(d.id)
  }
  const goToScope = () => setStep("scope")
  const goToUpload = () => setStep("upload")

  const startUpload = (draftId: string, file: UploadFile) => {
    const token = session.current
    const alive = () => session.current === token && !removed.current.has(file.id)
    void runFileUpload(file.name, {
      alive,
      onUploading: percent => patchFile(draftId, file.id, { status: "uploading", progress: percent, error: undefined }),
      onPending: () => patchFile(draftId, file.id, { status: "pending", progress: 0, error: undefined }),
      onSuccess: () => patchFile(draftId, file.id, { status: "success", progress: 100, error: undefined }),
      onFailed: () => {
        patchDraft(draftId, d => ({ ...d, files: d.files.filter(f => f.id !== file.id) }))
        toast.error(NOTIFICATIONS.retryFailure, { description: file.name, duration: TOAST_MS, position: "top-center" })
      },
    })
  }

  const addFiles = async (list: File[]) => {
    const target = activeId
    if (!target || list.length === 0) return
    const token = session.current
    const existing = draftsRef.current.find(d => d.id === target)?.files.length ?? 0
    // Legacy order: validate every selected file first (type, size, header), then slice the valid ones to the free slots.
    const checked = await Promise.all(list.map(async f => {
      const mime = f.type.toLowerCase()
      if (mime !== "application/pdf") return { file: f, error: `${f.name} is not a supported file type.` }
      const headerValid = await hasPdfHeader(f)
      return { file: f, error: validateUploadFile({ name: f.name, size: f.size, type: mime, headerValid }) }
    }))
    if (session.current !== token) return
    const valid: File[] = []
    for (const c of checked) {
      if (c.error) toast.error(c.error, { duration: TOAST_MS, position: "top-center" })
      else valid.push(c.file)
    }
    const { accepted, overflow } = takeFiles(existing, valid)
    if (overflow.length) toast.error(React.createElement(DroppedFilesNotice, { names: overflow.map(f => f.name) }), { duration: TOAST_MS, position: "top-center" })
    const good: UploadFile[] = []
    for (const file of accepted) {
      good.push({ id: `file-${++fileCounter}`, name: file.name, size: file.size, category: categories[0] ?? null, status: "pending", progress: 0 })
    }
    if (good.length === 0) return
    patchDraft(target, d => ({ ...d, files: [...d.files, ...good] }))
    good.forEach(f => startUpload(target, f))
  }

  const setCategory = (fileId: string, category: string) => { if (activeId) patchFile(activeId, fileId, { category }) }
  const removeFile = (fileId: string) => {
    if (!activeId) return
    removed.current.add(fileId)
    patchDraft(activeId, d => ({ ...d, files: d.files.filter(f => f.id !== fileId) }))
  }
  const removeAllFiles = () => {
    if (!activeId) return
    const d = draftsRef.current.find(x => x.id === activeId)
    d?.files.forEach(f => removed.current.add(f.id))
    patchDraft(activeId, x => ({ ...x, files: [] }))
  }
  const selectTenant = (tenant: UploadTenant) => { if (activeId) patchDraft(activeId, d => ({ ...d, tenant })) }
  /** Chip X: clears the tenant and its files. */
  const clearTenant = () => { removeAllFiles(); if (activeId) patchDraft(activeId, d => ({ ...d, tenant: null, files: [] })) }

  const addAnotherTenant = () => {
    if (!active || !scope || !canAddTenant) return
    const d = newDraft(scope)
    setDrafts(prev => [...prev.map(x => (x.id === active.id ? { ...x, edit: false } : x)), d])
    setActiveId(d.id)
  }

  const editUpload = (id: string) => {
    if (activeHasFiles && activeId !== id) { toast.warning(NOTIFICATIONS.editWarning); return }
    setDrafts(prev => prev.filter(d => d.id === id || d.id !== activeId || hasContent(d)).map(d => (d.id === id ? { ...d, edit: true } : d)))
    setActiveId(id)
    setStep("upload")
  }

  /** Commits the active draft (when it has files) or drops it when empty, then moves to review. */
  const goToReview = () => {
    if (!reviewable) return
    setDrafts(prev => prev.filter(d => d.id !== activeId || hasContent(d)).map(d => (d.id === activeId ? { ...d, edit: false } : d)))
    setActiveId(null)
    setStep("review")
  }
  /** Back from review: legacy reopens an upload for edit only for building scope; tenant scope keeps every tenant in Added tenants with an empty active upload. */
  const backFromReview = () => {
    if (!scope) return
    const subs = draftsRef.current.filter(d => draftSubmittable(d))
    if (scope === "building_documents") {
      const last = subs[subs.length - 1]
      if (last) { setDrafts(prev => prev.map(d => (d.id === last.id ? { ...d, edit: true } : d))); setActiveId(last.id) }
    } else {
      const d = newDraft(scope)
      setDrafts(prev => [...prev, d]); setActiveId(d.id)
    }
    setStep("upload")
  }

  const submit = async () => {
    if (!scope || submitting) return
    const token = session.current
    // Legacy: the dialog can be closed mid-upload and the submit still completes, so the run is not abandoned on reset.
    const alive = () => session.current === token
    const snapshot = draftsRef.current
    setSubmitting(true); setSubmitError(null)
    const wait = (ms: number) => new Promise<void>(r => { window.setTimeout(r, ms) })
    for (let i = 0; i < UPLOAD_STAGES.length - 1; i++) {
      if (alive()) { setStageIndex(i); setStagePercent(UPLOAD_STAGES[i].percent) }
      await wait(UPLOAD_STAGES[i].ms)
    }
    const last = UPLOAD_STAGES.length - 1
    if (alive()) { setStageIndex(last); setStagePercent(UPLOAD_STAGES[last].percent) }
    // Mock: a file whose name contains "submit-error" makes the final submit fail, so the failure alert can be exercised.
    const forcedFailure = snapshot.some(d => d.files.some(f => /submit-error/i.test(f.name)))
    const result = forcedFailure ? { ok: false as const, error: NOTIFICATIONS.uploadError } : submitUploads(assetId, snapshot, uploadedBy)
    if (!result.ok) {
      if (alive()) { setSubmitting(false); setSubmitError(result.error) } else toast.error(result.error, { duration: TOAST_MS, position: "top-center" })
      return
    }
    if (result.value.summary.length > 0) toast(uploadSuccessMessage(result.value.summary))
    onSubmitted?.({ created: result.value.created, scope })
    if (!alive()) return
    reset()
    onClose()
  }

  return {
    step, scope, drafts, active, activeId, categories, committed, tenantCount, atTenantLimit, canAddTenant, reviewable, summaryDrafts,
    submitting, stageIndex, stagePercent, submitError,
    reset, chooseScope, goToScope, goToUpload, addFiles, setCategory, removeFile, removeAllFiles, selectTenant, clearTenant,
    addAnotherTenant, editUpload, goToReview, backFromReview, submit,
  }
}
