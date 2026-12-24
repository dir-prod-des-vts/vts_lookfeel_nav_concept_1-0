import * as React from "react"
import { toast } from "sonner"
import {
  canReviewDrafts, checkVaultFiles, isDraftSubmittable, useFileUploader, useUploadConfig, useUploadDocuments,
  type UploadDraftWithRefs, type UploadFileWithRef, type UploadResult, type UploadTenantModel,
} from "@/api/uploads"
import {
  NOTIFICATIONS, type UploadScope,
} from "@/data/doc-vault"
import { DroppedFilesNotice } from "./dropped-files-notice"

export type UploadStep = "scope" | "upload" | "review"
export const UPLOAD_STEPS: { id: UploadStep; label: string }[] = [
  { id: "scope", label: "Scope" }, { id: "upload", label: "Upload" }, { id: "review", label: "Review" },
]

const TOAST_MS = 8000
let draftCounter = 0
let fileCounter = 0
const newDraft = (scope: UploadScope): UploadDraftWithRefs => ({ id: `draft-${++draftCounter}`, scope, tenant: null, files: [], edit: false })
const hasContent = (d: UploadDraftWithRefs) => d.files.length > 0 || d.tenant != null

export interface SubmitOutcome { result: UploadResult; scope: UploadScope }
export interface UseUploadWizardOptions {
  assetId: string
  uploadedBy?: string
  /** Called after a successful submit, before the dialog closes. */
  onSubmitted?: (outcome: SubmitOutcome) => void
  /** Called to close the dialog (success or cancel). */
  onClose: () => void
}

/** State machine for the upload dialog: steps, drafts (one per tenant), per-file uploads and submit. Data comes from src/api/uploads. */
export function useUploadWizard({ assetId, uploadedBy, onSubmitted, onClose }: UseUploadWizardOptions) {
  const [step, setStep] = React.useState<UploadStep>("scope")
  const [scope, setScopeState] = React.useState<UploadScope | null>(null)
  const [drafts, setDrafts] = React.useState<UploadDraftWithRefs[]>([])
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const [submitting, setSubmitting] = React.useState(false)
  const config = useUploadConfig()
  const uploader = useFileUploader()
  const uploadDocuments = useUploadDocuments()
  const { stageIndex, stagePercent } = uploadDocuments
  const limits = config.vault
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const session = React.useRef(0)
  const removed = React.useRef(new Set<string>())
  const draftsRef = React.useRef(drafts)
  draftsRef.current = drafts

  const active = drafts.find(d => d.id === activeId) ?? null
  const categoryOptions = React.useMemo(() => (scope ? config.categoriesFor(scope) : config.categoriesFor("tenant_documents")), [config, scope])
  // The wizard works in display labels; the key conversion for the wire happens in the upload hook.
  const categories = React.useMemo(() => categoryOptions.map(o => o.label), [categoryOptions])
  const committed = drafts.filter(d => d.id !== activeId && !d.edit && isDraftSubmittable(d))
  const activeHasFiles = (active?.files.length ?? 0) > 0
  const tenantCount = committed.length + (activeHasFiles ? 1 : 0)
  const atTenantLimit = scope === "tenant_documents" && committed.length >= limits.maxTenants
  const canAddTenant = scope === "tenant_documents" && !!active && isDraftSubmittable(active) && committed.length + 1 < limits.maxTenants
  const reviewable = !!activeId && canReviewDrafts(drafts, activeId)
  const summaryDrafts = drafts.filter(d => !d.edit && isDraftSubmittable(d))

  const reset = React.useCallback(() => {
    session.current += 1
    removed.current.clear()
    setStep("scope"); setScopeState(null); setDrafts([]); setActiveId(null)
    setSubmitting(false); setSubmitError(null)
  }, [])

  const patchDraft = (id: string, fn: (d: UploadDraftWithRefs) => UploadDraftWithRefs) => setDrafts(prev => prev.map(d => (d.id === id ? fn(d) : d)))
  const patchFile = (draftId: string, fileId: string, patch: Partial<UploadFileWithRef>) =>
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

  const startUpload = (draftId: string, file: UploadFileWithRef, source: File) => {
    const token = session.current
    const alive = () => session.current === token && !removed.current.has(file.id)
    void uploader.upload({ id: file.id, name: file.name, file: source }, {
      alive,
      onUploading: percent => patchFile(draftId, file.id, { status: "uploading", progress: percent, error: undefined }),
      onPending: () => patchFile(draftId, file.id, { status: "pending", progress: 0, error: undefined }),
      onSuccess: ref => patchFile(draftId, file.id, { status: "success", progress: 100, error: undefined, cloudinary: ref }),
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
    const checked = await checkVaultFiles(list, existing)
    if (session.current !== token) return
    for (const message of checked.errors) toast.error(message, { duration: TOAST_MS, position: "top-center" })
    const { accepted, overflow } = checked
    if (overflow.length) toast.error(React.createElement(DroppedFilesNotice, { names: overflow.map(f => f.name) }), { duration: TOAST_MS, position: "top-center" })
    const good: { draft: UploadFileWithRef; source: File }[] = []
    for (const file of accepted) {
      good.push({ source: file, draft: { id: `file-${++fileCounter}`, name: file.name, size: file.size, category: categories[0] ?? null, status: "pending", progress: 0 } })
    }
    if (good.length === 0) return
    patchDraft(target, d => ({ ...d, files: [...d.files, ...good.map(g => g.draft)] }))
    good.forEach(g => startUpload(target, g.draft, g.source))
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
  const selectTenant = (tenant: UploadTenantModel) => { if (activeId) patchDraft(activeId, d => ({ ...d, tenant })) }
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
    const subs = draftsRef.current.filter(d => isDraftSubmittable(d))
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
    const result = await uploadDocuments.mutate({ propertyId: assetId, drafts: snapshot, uploadedBy })
    if (!result.ok) {
      const message = result.error.message
      if (alive()) { setSubmitting(false); setSubmitError(message) } else toast.error(message, { duration: TOAST_MS, position: "top-center" })
      return
    }
    if (result.value.message) toast(result.value.message)
    onSubmitted?.({ result: result.value, scope })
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
