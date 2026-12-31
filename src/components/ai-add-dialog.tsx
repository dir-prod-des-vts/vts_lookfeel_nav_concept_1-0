import * as React from "react"
import { Sparkle, Upload } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

// The first step of every "add with VTS AI" flow: a standalone dialog, with no form behind it.
// Upload one file or many. The caller reads the files and opens its own form or review table.

export function AiAddDialog({ open, onOpenChange, plural, singular, accept, typesLabel, onFiles, onManual, reading = false, template, children }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Lower case, for example "budgets". */
  plural: string
  singular: string
  accept: string
  /** What the drop zone accepts, shown under the prompt. */
  typesLabel: string
  onFiles: (files: File[]) => void
  onManual: () => void
  reading?: boolean
  /** Optional link under the drop zone, for example a CSV template. */
  template?: { label: string; onClick: () => void }
  /** Extra options between the steps and the drop zone. */
  children?: React.ReactNode
}) {
  const [over, setOver] = React.useState(false)
  React.useEffect(() => { if (open) setOver(false) }, [open])
  const take = (list: FileList | null) => { const files = list ? Array.from(list) : []; if (files.length) onFiles(files) }

  return (
    <Dialog open={open} onOpenChange={o => { if (!reading) onOpenChange(o) }}>
      <DialogContent className="sm:max-w-xl" showCloseButton={false}>
        <DialogHeader>
          <div className="flex items-center gap-3">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground" aria-hidden="true">
              <span className="pointer-events-none absolute inset-[-5px] rounded-full bg-gradient-to-br from-primary/80 via-primary to-primary/70 opacity-40 blur-[8px]" />
              <Sparkle className="relative z-10 h-4 w-4" />
            </span>
            <DialogTitle className="text-2xl font-semibold">Add {plural} with VTS AI</DialogTitle>
          </div>
          <DialogDescription>Upload one {singular} or many at once. VTS AI drafts each one for you.</DialogDescription>
        </DialogHeader>
        <ol className="flex flex-col gap-3">
          {[
            { title: "Upload your files", sub: `${typesLabel}. Select as many as you like.` },
            { title: "Review each draft", sub: `Check what VTS AI filled in before you add it.` },
          ].map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{i + 1}</span>
              <div><p className="text-sm font-medium text-foreground">{step.title}</p><p className="text-sm text-muted-foreground">{step.sub}</p></div>
            </li>
          ))}
        </ol>
        {children}
        <label
          onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
          onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files) }}
          className={cn("flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-6 py-8 text-center transition-colors hover:bg-muted/50", over && "border-primary bg-primary/5", reading && "pointer-events-none opacity-70")}
        >
          <Upload className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
          <span className="text-sm font-medium text-foreground">{reading ? "Reading your files" : `Upload ${singular} files`}</span>
          <span className="text-xs text-muted-foreground">{reading ? "This takes a moment." : "Drop files here or browse. Bulk uploads are fine."}</span>
          <input type="file" multiple accept={accept} className="sr-only" aria-label={`Upload ${singular} files`} disabled={reading}
            onChange={e => { take(e.target.files); e.target.value = "" }} />
        </label>
        {template && <Button type="button" variant="link" size="sm" className="justify-self-start px-0" onClick={template.onClick}>{template.label}</Button>}
        <DialogFooter className="sm:justify-between">
          <Button variant="ghost" disabled={reading} onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="outline" disabled={reading} onClick={() => { onOpenChange(false); onManual() }}>Enter manually</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Files waiting to be reviewed one at a time. Each saved record moves to the next file. */
export function useFileQueue() {
  const [files, setFiles] = React.useState<File[]>([])
  const [index, setIndex] = React.useState(0)
  const current = files[index] ?? null
  return {
    current,
    index,
    total: files.length,
    /** For example "File 2 of 5", or null for a single file or none. */
    label: files.length > 1 && current ? `File ${index + 1} of ${files.length}` : null,
    start: (list: File[]) => { setFiles(list); setIndex(0) },
    clear: () => { setFiles([]); setIndex(0) },
    /** Moves on and returns true while files remain. */
    advance: () => {
      if (index + 1 < files.length) { setIndex(index + 1); return true }
      setFiles([]); setIndex(0); return false
    },
  }
}

export type FileQueue = ReturnType<typeof useFileQueue>
