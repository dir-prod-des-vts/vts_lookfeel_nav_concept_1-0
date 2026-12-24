import * as React from "react"
import { ArrowLeft, ArrowRight, FileText, Plus, RotateCw, Upload, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { checkAbstractionFiles, useFileUploader, useUploadConfig, type AbstractionUploadFile, type CloudinaryRef } from "@/api/uploads"
import { UPLOAD_FAILED_COPY, canReviewUpload, documentTypeLabel } from "@/data/abstraction"

// Two-step upload modal: choose PDFs and a document type for each, then review and send.
// Files go through the upload hooks in src/api/uploads. In mock mode nothing leaves the browser: progress is simulated,
// and a file whose name contains "fail" fails so the failure copy can be seen.

const MAX_RETRIES = 3
// A failed file stops at once (no waiting retries) and offers the Retry button.
const AUTO_RETRIES = 0

interface Pending { id: string; name: string; size: number; progress: number; state: "uploading" | "uploaded" | "failed"; category: string | null; file: File; cloudinary?: CloudinaryRef }

const fmtSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

/** What the dialog needs back from a submit. Hook results (`mutate`) and the older store results both fit. */
export type UploadSubmitResult = { ok: true } | { ok: false; error: string | { message: string } }

export interface UploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  assetName: string
  tenantName: string
  /** Called with the typed files (and their file host references) after the review step. */
  onSubmit: (files: AbstractionUploadFile[]) => UploadSubmitResult | Promise<UploadSubmitResult>
  /**
   * Stage reported by the submit hook (useAttachTaskDocuments, useUploadProfileDocuments). When given, the dialog shows it
   * and submits at once. When omitted, the dialog steps through the stages on a timer before calling onSubmit.
   */
  stageIndex?: number
  title?: string
}

export function UploadDialog({ open, onOpenChange, assetName, tenantName, onSubmit, stageIndex, title = "Upload documents for lease abstraction" }: UploadDialogProps) {
  const config = useUploadConfig()
  const uploader = useFileUploader()
  const limits = config.abstraction
  const typeItems = config.documentTypes
  const stages = limits.stages
  const [step, setStep] = React.useState<"upload" | "review">("upload")
  const [files, setFiles] = React.useState<Pending[]>([])
  const [problems, setProblems] = React.useState<string[]>([])
  const [dragging, setDragging] = React.useState(false)
  const [localStage, setLocalStage] = React.useState<number | null>(null)
  const [submitting, setSubmitting] = React.useState(false)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const seq = React.useRef(0)
  const session = React.useRef(0)
  const removed = React.useRef(new Set<string>())
  const timers = React.useRef<number[]>([])

  const stage = stageIndex ?? localStage ?? 0
  const anyUploading = files.some(f => f.state === "uploading")
  const failed = files.filter(f => f.state === "failed")

  React.useEffect(() => {
    if (open) return
    session.current += 1
    removed.current.clear()
    setStep("upload"); setFiles([]); setProblems([]); setLocalStage(null); setSubmitting(false); setSubmitError(null)
    timers.current.forEach(t => window.clearTimeout(t)); timers.current = []
  }, [open])

  const patch = (id: string, change: Partial<Pending>) => setFiles(prev => prev.map(f => (f.id === id ? { ...f, ...change } : f)))

  const startUpload = (f: Pending) => {
    const token = session.current
    void uploader.upload({ id: f.id, name: f.name, file: f.file }, {
      alive: () => session.current === token && !removed.current.has(f.id),
      onUploading: percent => patch(f.id, { state: "uploading", progress: percent }),
      onPending: () => patch(f.id, { state: "uploading", progress: 0 }),
      onSuccess: ref => patch(f.id, { state: "uploaded", progress: 100, cloudinary: ref }),
      onFailed: () => patch(f.id, { state: "failed" }),
    }, AUTO_RETRIES)
  }

  const add = async (list: File[]) => {
    const checked = await checkAbstractionFiles(list, files.length)
    const next: string[] = checked.overflowMessage ? [checked.overflowMessage] : []
    next.push(...checked.errors)
    const ok: Pending[] = checked.accepted.map(file => ({ id: `u${seq.current++}`, name: file.name, size: file.size, progress: 0, state: "uploading", category: null, file }))
    setProblems(next)
    if (ok.length) { setFiles(prev => [...prev, ...ok]); ok.forEach(startUpload) }
  }

  const retry = (id: string) => {
    const f = files.find(x => x.id === id)
    if (!f) return
    patch(id, { progress: 0, state: "uploading" })
    startUpload({ ...f, progress: 0, state: "uploading" })
  }
  const setCategory = (id: string, category: string) => patch(id, { category })
  const remove = (id: string) => { removed.current.add(id); setFiles(prev => prev.filter(f => f.id !== id)) }
  const removeAll = () => { files.forEach(f => removed.current.add(f.id)); setFiles([]); setProblems([]) }

  const finish = (result: UploadSubmitResult) => {
    setSubmitting(false); setLocalStage(null)
    if (result.ok) { onOpenChange(false); return }
    const message = typeof result.error === "string" ? result.error : result.error.message
    setSubmitError(message || UPLOAD_FAILED_COPY)
  }

  const send = () => {
    setSubmitError(null)
    setSubmitting(true)
    const payload: AbstractionUploadFile[] = files.map(f => ({ id: f.id, filename: f.name, category: f.category ?? "other", cloudinary: f.cloudinary }))
    if (stageIndex !== undefined) { void Promise.resolve(onSubmit(payload)).then(finish); return }
    // Prototype fallback: no stage from the caller, so step through the stages on a timer first.
    setLocalStage(0)
    const after = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)) }
    const gap = stages[0]?.ms ?? 450
    after(gap, () => setLocalStage(1))
    after(gap * 2, () => setLocalStage(2))
    after(gap * 3, () => { void Promise.resolve(onSubmit(payload)).then(finish) })
  }

  const canReview = canReviewUpload(files.map(f => ({ uploaded: f.state === "uploaded", category: f.category })), tenantName.trim() !== "")

  return (
    <Dialog open={open} onOpenChange={v => { if (!submitting) onOpenChange(v) }} disablePointerDismissal>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{step === "upload" ? "Add the lease documents to send to the abstractor." : "Check the details, then send the documents."}</DialogDescription>
        </DialogHeader>

        <Input
          ref={inputRef} type="file" accept="application/pdf" multiple className="sr-only" tabIndex={-1} aria-label="Choose PDF files"
          onChange={e => { void add(Array.from(e.target.files ?? [])); e.target.value = "" }}
        />

        {step === "upload" && problems.length > 0 && (
          <Alert variant="destructive">
            <AlertTitle>Some files were not added</AlertTitle>
            <AlertDescription className="whitespace-pre-line">{problems.join("\n")}</AlertDescription>
          </Alert>
        )}
        {failed.length > 0 && (
          <Alert variant="destructive">
            <AlertTitle>Failed to upload the following file(s):</AlertTitle>
            <AlertDescription>{failed.map(f => f.name).join(", ")}</AlertDescription>
          </Alert>
        )}

        {step === "upload" ? (
          files.length === 0 ? (
            <Empty
              className={cn("border border-dashed border-border", dragging && "border-primary bg-primary/5")}
              onDragOver={e => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={e => { e.preventDefault(); setDragging(false); void add(Array.from(e.dataTransfer.files)) }}
            >
              <EmptyHeader>
                <EmptyMedia variant="icon"><Upload /></EmptyMedia>
                <EmptyTitle>Drag and drop documents here, or</EmptyTitle>
                <EmptyDescription>PDF · Max {limits.maxFileMb} MB · Up to {limits.maxFiles} files</EmptyDescription>
              </EmptyHeader>
              <EmptyContent><Button variant="outline" onClick={() => inputRef.current?.click()}>Browse files</Button></EmptyContent>
            </Empty>
          ) : (
            <div className="flex flex-col gap-2" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void add(Array.from(e.dataTransfer.files)) }}>
              <p className="text-sm font-medium text-foreground">Select the relevant document type:</p>
              {files.map(f => (
                <Item key={f.id} variant="outline" size="sm">
                  <ItemMedia variant="icon">{f.state === "uploading" ? <Spinner /> : <FileText />}</ItemMedia>
                  <ItemContent>
                    <ItemTitle className="break-all">{f.name}</ItemTitle>
                    <ItemDescription>
                      {f.state === "uploading" ? `Uploading, ${f.progress}%` : f.state === "failed" ? `Upload failed after ${MAX_RETRIES} attempts` : fmtSize(f.size)}
                    </ItemDescription>
                    {f.state === "uploading" && <Progress value={f.progress} aria-label={`Upload progress for ${f.name}`} />}
                  </ItemContent>
                  <ItemActions>
                    {f.state === "failed" ? (
                      <Button variant="outline" size="sm" onClick={() => retry(f.id)}><RotateCw />Retry</Button>
                    ) : (
                      <Select items={typeItems} value={f.category} disabled={f.state !== "uploaded"} onValueChange={v => { if (v) setCategory(f.id, v as string) }}>
                        <SelectTrigger className="w-48" aria-label={`Document type for ${f.name}`}><SelectValue placeholder="Select a type" /></SelectTrigger>
                        <SelectContent>{typeItems.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
                      </Select>
                    )}
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${f.name}`} onClick={() => remove(f.id)}><X /></Button>
                  </ItemActions>
                </Item>
              ))}
              <div className="flex items-center justify-between">
                <Button variant="outline" size="sm" disabled={files.length >= limits.maxFiles} onClick={() => inputRef.current?.click()}><Plus />Add more files</Button>
                <Button variant="ghost" size="sm" onClick={removeAll}>Remove all files</Button>
              </div>
            </div>
          )
        ) : (
          <div className="flex flex-col gap-3">
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-card p-4">
              <div className="flex flex-col gap-0.5"><dt className="text-sm text-muted-foreground">Asset</dt><dd className="text-sm font-semibold text-foreground">{assetName}</dd></div>
              <div className="flex flex-col gap-0.5"><dt className="text-sm text-muted-foreground">Tenant</dt><dd className="text-sm font-semibold text-foreground">{tenantName}</dd></div>
            </dl>
            <ul className="flex flex-col gap-1">
              {files.map(f => (
                <li key={f.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="break-all text-foreground">{f.name}</span>
                  <span className="shrink-0 text-muted-foreground">{documentTypeLabel(f.category)}</span>
                </li>
              ))}
            </ul>
            <Alert>
              <AlertDescription>VTS experts will extract details from tenant documents to create a verified abstraction. These documents will be available for the AI chat experience once uploaded.</AlertDescription>
            </Alert>
            {submitting && (
              <div className="flex flex-col gap-1" role="status">
                <Progress value={stages[stage]?.percent ?? 0} aria-label="Upload progress" />
                <span className="text-xs text-muted-foreground">{stages[stage]?.label}</span>
              </div>
            )}
            {submitError && <Alert variant="destructive" role="alert"><AlertDescription>{submitError}</AlertDescription></Alert>}
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" disabled={submitting} onClick={() => onOpenChange(false)}>Cancel</Button>
          {step === "upload" ? (
            <Button disabled={!canReview || anyUploading} onClick={() => setStep("review")}>Review<ArrowRight data-icon="inline-end" /></Button>
          ) : (
            <>
              <Button variant="outline" disabled={submitting} onClick={() => { setStep("upload"); setSubmitError(null) }}><ArrowLeft data-icon="inline-start" />Back</Button>
              <Button disabled={submitting} onClick={send}>{submitting ? "Uploading…" : "Upload to abstract"}</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
