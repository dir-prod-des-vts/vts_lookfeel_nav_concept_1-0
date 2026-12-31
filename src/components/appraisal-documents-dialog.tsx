import * as React from "react"
import { FileText, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { addAppraisalDoc, appraisalDocFile, docsOf, fileSizeLabel, removeAppraisalDoc, useAppraisalDocs } from "@/lib/appraisal-extras"

// Attach, list and remove the PDF documents of one appraisal.

export function AppraisalDocumentsDialog({ appraisal, onClose }: { appraisal: { id: string; label: string; asset: string } | null; onClose: () => void }) {
  const all = useAppraisalDocs()
  const docs = appraisal ? docsOf(all, appraisal.id) : []
  const [error, setError] = React.useState<string | null>(null)
  React.useEffect(() => { setError(null) }, [appraisal])

  function pick(list: FileList | null) {
    if (!appraisal || !list) return
    const files = Array.from(list)
    const bad = files.filter(f => !/\.pdf$/i.test(f.name))
    setError(bad.length ? `${bad.map(f => f.name).join(", ")} ${bad.length === 1 ? "is" : "are"} not a PDF.` : null)
    const good = files.filter(f => /\.pdf$/i.test(f.name))
    good.forEach(f => addAppraisalDoc(appraisal.id, f))
    if (good.length) toast.success(`${good.length} ${good.length === 1 ? "document" : "documents"} attached`)
  }

  function open(docId: string) {
    const f = appraisalDocFile(docId)
    if (!f) { toast.info("This file was attached in an earlier session", { description: "Attach it again to open it. Its name is kept." }); return }
    const url = URL.createObjectURL(f)
    window.open(url, "_blank", "noopener")
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <Dialog open={appraisal !== null} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Appraisal documents</DialogTitle>
          <DialogDescription>{appraisal ? `${appraisal.label || "Unlabeled"} for ${appraisal.asset}. Attach the appraisal report as a PDF.` : ""}</DialogDescription>
        </DialogHeader>
        {docs.length === 0 ? <p className="text-sm text-muted-foreground">No documents attached.</p> : (
          <ul className="flex flex-col divide-y divide-border/60">
            {docs.map(d => (
              <li key={d.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <button type="button" className="block max-w-full truncate text-left text-sm font-medium text-foreground hover:underline" onClick={() => open(d.id)}>{d.name}</button>
                  <p className="text-xs text-muted-foreground">{fileSizeLabel(d.bytes)}, attached {d.addedOn}</p>
                </div>
                <Button variant="ghost" size="sm" aria-label={`Remove ${d.name}`} onClick={() => { if (appraisal) { removeAppraisalDoc(appraisal.id, d.id); toast.success("Document removed") } }}><Trash2 />Remove</Button>
              </li>
            ))}
          </ul>
        )}
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <DialogFooter className="sm:justify-between">
          <Button variant="outline" onClick={onClose}>Done</Button>
          <Button render={<label className="cursor-pointer" />} nativeButton={false}>
            <Upload />Attach PDF
            <input type="file" accept=".pdf,application/pdf" multiple className="sr-only" aria-label="Attach appraisal PDF" onChange={e => { pick(e.target.files); e.target.value = "" }} />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
