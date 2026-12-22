import * as React from "react"
import { toast } from "sonner"
import { FileText, Plus, Upload, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

// Upload dialog for the Docs tab on a deal or lease: drop files, pick a type for each, then add them to the record.

export const DOC_TYPES = ["Correspondence", "Floor plan", "Proposal", "LOI", "Market data", "Due diligence", "Legal", "Executed", "Other"]
const MAX_FILES = 10
const MAX_FILE_MB = 50

interface Pending { id: string; name: string; size: number; type: string }

const fmtSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)
const guessType = (name: string) => {
  const n = name.toLowerCase()
  if (/lease|amend|redline|draft/.test(n)) return "Legal"
  if (/loi|letter of intent/.test(n)) return "LOI"
  if (/proposal/.test(n)) return "Proposal"
  if (/plan|floor/.test(n)) return "Floor plan"
  if (/email|inquiry|tour/.test(n)) return "Correspondence"
  if (/comp|market/.test(n)) return "Market data"
  if (/credit|diligence/.test(n)) return "Due diligence"
  return "Other"
}

export function DocUploadDialog({ open, onOpenChange, initialFiles, onUpload }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Files dropped on the tab before the dialog opened. */
  initialFiles?: File[]
  onUpload: (docs: { name: string; type: string }[]) => void
}) {
  const [files, setFiles] = React.useState<Pending[]>([])
  const [dragging, setDragging] = React.useState(false)
  const [progress, setProgress] = React.useState<number | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const items = DOC_TYPES.map(t => ({ label: t, value: t }))

  const add = React.useCallback((list: File[]) => {
    const ok = list.filter(f => f.size <= MAX_FILE_MB * 1024 * 1024)
    if (ok.length < list.length) toast.error(`Files over ${MAX_FILE_MB} MB were not added.`)
    setFiles(prev => [...prev, ...ok.map((f, i) => ({ id: `${Date.now()}-${prev.length + i}`, name: f.name, size: f.size, type: guessType(f.name) }))].slice(0, MAX_FILES))
  }, [])

  React.useEffect(() => {
    if (!open) { setFiles([]); setProgress(null); return }
    if (initialFiles?.length) add(initialFiles)
  }, [open, initialFiles, add])

  const upload = () => {
    setProgress(0)
    const timer = setInterval(() => {
      setProgress(p => {
        const next = (p ?? 0) + 25
        if (next >= 100) {
          clearInterval(timer)
          setTimeout(() => {
            onUpload(files.map(f => ({ name: f.name, type: f.type })))
            toast(`${files.length === 1 ? "1 document was" : `${files.length} documents were`} added.`)
            onOpenChange(false)
          }, 250)
          return 100
        }
        return next
      })
    }, 220)
  }

  const uploading = progress !== null

  return (
    <Dialog open={open} onOpenChange={v => { if (!uploading) onOpenChange(v) }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Upload documents</DialogTitle>
          <DialogDescription>Add files to this record. Choose a type for each so they are grouped correctly.</DialogDescription>
        </DialogHeader>

        <input ref={inputRef} type="file" multiple className="hidden" onChange={e => { add(Array.from(e.target.files ?? [])); e.target.value = "" }} />

        {files.length === 0 ? (
          <Empty
            className={cn("border border-dashed border-border", dragging && "border-primary bg-primary/5")}
            onDragOver={e => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => { e.preventDefault(); setDragging(false); add(Array.from(e.dataTransfer.files)) }}
          >
            <EmptyHeader>
              <EmptyMedia variant="icon"><Upload /></EmptyMedia>
              <EmptyTitle>Drag and drop documents here, or</EmptyTitle>
              <EmptyDescription>PDF, Word or Excel · Max {MAX_FILE_MB} MB · Up to {MAX_FILES} files</EmptyDescription>
            </EmptyHeader>
            <EmptyContent><Button variant="outline" onClick={() => inputRef.current?.click()}>Browse files</Button></EmptyContent>
          </Empty>
        ) : (
          <div
            className="flex flex-col gap-2"
            onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); add(Array.from(e.dataTransfer.files)) }}
          >
            {files.map(f => (
              <Item key={f.id} variant="outline" size="sm">
                <ItemMedia variant="icon"><FileText /></ItemMedia>
                <ItemContent>
                  <ItemTitle className="break-all">{f.name}</ItemTitle>
                  <ItemDescription>{fmtSize(f.size)}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Select items={items} value={f.type} disabled={uploading} onValueChange={v => { if (v) setFiles(prev => prev.map(x => (x.id === f.id ? { ...x, type: v as string } : x))) }}>
                    <SelectTrigger className="w-44" aria-label={`Document type for ${f.name}`}><SelectValue /></SelectTrigger>
                    <SelectContent>{items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
                  </Select>
                  <Button variant="ghost" size="icon-sm" disabled={uploading} aria-label={`Remove ${f.name}`} onClick={() => setFiles(prev => prev.filter(x => x.id !== f.id))}><X /></Button>
                </ItemActions>
              </Item>
            ))}
            <div className="flex items-center justify-between">
              <Button variant="outline" size="sm" disabled={uploading || files.length >= MAX_FILES} onClick={() => inputRef.current?.click()}><Plus />Add more files</Button>
              <Button variant="ghost" size="sm" disabled={uploading} onClick={() => setFiles([])}>Remove all</Button>
            </div>
          </div>
        )}

        {uploading && <Progress value={progress} />}

        <DialogFooter>
          <Button variant="outline" disabled={uploading} onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={files.length === 0 || uploading} onClick={upload}>
            {uploading ? "Uploading" : files.length > 1 ? `Upload ${files.length} files` : "Upload"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// The Doc vault upload wizard lives in ./doc-upload; re-exported here so callers can import either dialog from one place.
export { DocVaultUploadDialog } from "@/components/doc-upload/doc-vault-upload-dialog"
export type { DocVaultUploadDialogProps } from "@/components/doc-upload/doc-vault-upload-dialog"
