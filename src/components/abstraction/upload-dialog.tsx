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
import {
  UPLOAD_DOCUMENT_TYPES, UPLOAD_FAILED_COPY, UPLOAD_LIMITS, canReviewUpload, capUploadFiles, documentTypeLabel, validateUploadFile,
  type MutationResult, type UploadedFileInput,
} from "@/data/abstraction"

// Two-step upload modal: choose PDFs and a document type for each, then review and send.
// MOCKED: nothing leaves the browser. Progress is simulated, and a file whose name contains "fail" fails
// every retry so the failure copy can be seen.

const MAX_RETRIES = 3
const STAGES = ["Uploading documents", "Starting document processing", "Finalizing upload"]
const TYPE_ITEMS = UPLOAD_DOCUMENT_TYPES.map(t => ({ label: documentTypeLabel(t), value: t as string }))

interface Pending { id: string; name: string; size: number; progress: number; state: "uploading" | "uploaded" | "failed"; category: string | null }

const fmtSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

export interface UploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  assetName: string
  tenantName: string
  /** Called with the typed files after the review step. Return the mutation result. */
  onSubmit: (files: UploadedFileInput[]) => MutationResult<unknown>
  title?: string
}

export function UploadDialog({ open, onOpenChange, assetName, tenantName, onSubmit, title = "Upload documents for lease abstraction" }: UploadDialogProps) {
  const [step, setStep] = React.useState<"upload" | "review">("upload")
  const [files, setFiles] = React.useState<Pending[]>([])
  const [problems, setProblems] = React.useState<string[]>([])
  const [dragging, setDragging] = React.useState(false)
  const [stage, setStage] = React.useState<number | null>(null)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const seq = React.useRef(0)
  const timers = React.useRef<number[]>([])

  const submitting = stage !== null
  const anyUploading = files.some(f => f.state === "uploading")
  const failed = files.filter(f => f.state === "failed")

  React.useEffect(() => {
    if (open) return
    setStep("upload"); setFiles([]); setProblems([]); setStage(null); setSubmitError(null)
    timers.current.forEach(t => window.clearTimeout(t)); timers.current = []
  }, [open])

  // Simulated progress: every file that is still uploading advances each tick.
  React.useEffect(() => {
    if (!anyUploading) return
    const id = window.setInterval(() => {
      setFiles(prev => prev.map(f => {
        if (f.state !== "uploading") return f
        const progress = Math.min(100, f.progress + 25)
        if (progress < 100) return { ...f, progress }
        return { ...f, progress, state: f.name.toLowerCase().includes("fail") ? "failed" : "uploaded" }
      }))
    }, 140)
    return () => window.clearInterval(id)
  }, [anyUploading])

  const add = async (list: File[]) => {
    const { accepted, message } = capUploadFiles(files.length, list)
    const next: string[] = message ? [message] : []
    const ok: Pending[] = []
    for (const f of accepted) {
      const header = await f.slice(0, 5).text().catch(() => undefined)
      const error = validateUploadFile({ name: f.name, size: f.size, type: f.type, header })
      if (error) next.push(error)
      else ok.push({ id: `u${seq.current++}`, name: f.name, size: f.size, progress: 0, state: "uploading", category: null })
    }
    setProblems(next)
    if (ok.length) setFiles(prev => [...prev, ...ok])
  }

  const retry = (id: string) => setFiles(prev => prev.map(f => (f.id === id ? { ...f, progress: 0, state: "uploading" } : f)))
  const setCategory = (id: string, category: string) => setFiles(prev => prev.map(f => (f.id === id ? { ...f, category } : f)))
  const remove = (id: string) => setFiles(prev => prev.filter(f => f.id !== id))

  const send = () => {
    setSubmitError(null)
    setStage(0)
    const after = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)) }
    after(450, () => setStage(1))
    after(900, () => setStage(2))
    after(1350, () => {
      const result = onSubmit(files.map(f => ({ filename: f.name, category: f.category ?? "other" })))
      if (result.ok) { setStage(null); onOpenChange(false) }
      else { setStage(null); setSubmitError(result.error || UPLOAD_FAILED_COPY) }
    })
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
                <EmptyDescription>PDF · Max {UPLOAD_LIMITS.maxBytes / 1024 / 1024} MB · Up to {UPLOAD_LIMITS.maxFiles} files</EmptyDescription>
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
                      <Select items={TYPE_ITEMS} value={f.category} disabled={f.state !== "uploaded"} onValueChange={v => { if (v) setCategory(f.id, v as string) }}>
                        <SelectTrigger className="w-48" aria-label={`Document type for ${f.name}`}><SelectValue placeholder="Select a type" /></SelectTrigger>
                        <SelectContent>{TYPE_ITEMS.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
                      </Select>
                    )}
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${f.name}`} onClick={() => remove(f.id)}><X /></Button>
                  </ItemActions>
                </Item>
              ))}
              <div className="flex items-center justify-between">
                <Button variant="outline" size="sm" disabled={files.length >= UPLOAD_LIMITS.maxFiles} onClick={() => inputRef.current?.click()}><Plus />Add more files</Button>
                <Button variant="ghost" size="sm" onClick={() => { setFiles([]); setProblems([]) }}>Remove all files</Button>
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
                <Progress value={((stage ?? 0) + 1) * 33} aria-label="Upload progress" />
                <span className="text-xs text-muted-foreground">{STAGES[stage ?? 0]}</span>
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
