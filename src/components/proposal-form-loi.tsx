import * as React from "react"
import { FileText, Trash2, Upload } from "lucide-react"
import { cardBase, cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PrintablePage } from "@/components/proposal-form-print"

// Letter of intent: templates, a preview, a printable page, and a preview of an LOI file the person uploaded.

export interface LoiData {
  proposal: string
  tenant: string
  asset: string
  spaces: string
  size: string
  date: string
  leaseType: string
  commencement: string
  term: string
  rentRows: { range: string; rent: string }[]
  escalations: string
  freeRent: string
  allowance: string
  expenses: string
  options: string
  deposit: string
  commissions: string
  notes: string
}

interface Section { heading: string; body: string[] }
export interface LoiTemplate { id: string; label: string; description: string; sections: (d: LoiData) => Section[] }

const dash = "—"
const premises = (d: LoiData): Section => ({ heading: "Premises", body: [`${d.spaces || dash} at ${d.asset}, ${d.size}.`] })
const termSection = (d: LoiData): Section => ({ heading: "Term", body: [`${d.term}, starting ${d.commencement}.`] })
const rentSection = (d: LoiData): Section => ({
  heading: "Base rent",
  body: [...(d.rentRows.length ? d.rentRows.map(r => `${r.range}: ${r.rent}`) : [dash]), ...(d.escalations ? [`Escalations: ${d.escalations}.`] : [])],
})
const concessions = (d: LoiData): Section => ({ heading: "Concessions", body: [`Free rent: ${d.freeRent}.`, `Improvement allowance: ${d.allowance}.`] })
const expenses = (d: LoiData): Section => ({ heading: "Operating expenses and taxes", body: [`${d.expenses}.`] })
const options = (d: LoiData): Section => ({ heading: "Options and rights", body: [`${d.options}.`] })
const security = (d: LoiData): Section => ({ heading: "Security", body: [`${d.deposit}.`] })
const brokers = (d: LoiData): Section => ({ heading: "Brokerage", body: [`${d.commissions}.`] })
const closing: Section = { heading: "Non-binding", body: ["This letter is a statement of intent only. It creates no binding obligation until both parties sign a lease."] }

export const LOI_TEMPLATES: LoiTemplate[] = [
  { id: "standard", label: "Standard office", description: "Every business term, in the order of a lease.",
    sections: d => [premises(d), termSection(d), rentSection(d), concessions(d), expenses(d), options(d), security(d), brokers(d), ...(d.notes ? [{ heading: "Other terms", body: [d.notes] }] : []), closing] },
  { id: "short", label: "Short form", description: "Premises, term, rent and concessions on one page.",
    sections: d => [premises(d), termSection(d), rentSection(d), concessions(d), closing] },
  { id: "retail", label: "Retail", description: "Adds expenses, options and security for a shop lease.",
    sections: d => [premises(d), termSection(d), rentSection(d), expenses(d), concessions(d), options(d), security(d), closing] },
]

export function LoiDocument({ data, template }: { data: LoiData; template: LoiTemplate }) {
  return (
    <div className="flex flex-col gap-5 text-sm leading-relaxed">
      <header className="flex flex-col gap-1 border-b border-border pb-4">
        <h1 className="text-2xl font-semibold text-foreground">Letter of intent</h1>
        <p className="text-muted-foreground">{data.date}. Proposal {data.proposal || dash}. {data.leaseType}.</p>
      </header>
      <p>This letter sets out the proposed terms for {data.tenant} to lease space at {data.asset}.</p>
      {template.sections(data).map(s => (
        <section key={s.heading} className="flex flex-col gap-1">
          <h2 className="text-sm font-semibold text-foreground">{s.heading}</h2>
          {s.body.map(line => <p key={line} className="text-foreground">{line}</p>)}
        </section>
      ))}
    </div>
  )
}

/** Pick a template, read the preview, and generate the printable LOI. */
export function LoiDialog({ open, onOpenChange, data, templateId, onTemplate, canGenerate, onGenerate }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  data: LoiData
  templateId: string
  onTemplate: (id: string) => void
  /** False while the form still has errors, since saving comes first. */
  canGenerate: boolean
  onGenerate: () => void
}) {
  const template = LOI_TEMPLATES.find(t => t.id === templateId) ?? LOI_TEMPLATES[0]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-4 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Letter of intent</DialogTitle>
          <DialogDescription>Preview the letter from this proposal. Terms you change in the form show up here.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="loi-template" className="text-sm font-medium">Template</Label>
          <Select items={LOI_TEMPLATES.map(t => ({ value: t.id, label: t.label }))} value={template.id} onValueChange={x => x && onTemplate(x as string)}>
            <SelectTrigger id="loi-template" className="w-full" aria-label="LOI template"><SelectValue /></SelectTrigger>
            <SelectContent>{LOI_TEMPLATES.map(t => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}</SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">{template.description}</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-background p-6">
          <LoiDocument data={data} template={template} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button onClick={onGenerate} disabled={!canGenerate}>Save and generate LOI</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function LoiPrintPage({ data, templateId, onClose }: { data: LoiData; templateId: string; onClose: () => void }) {
  const template = LOI_TEMPLATES.find(t => t.id === templateId) ?? LOI_TEMPLATES[0]
  return <PrintablePage title={`Letter of intent, ${data.proposal || data.tenant}`} onClose={onClose}><LoiDocument data={data} template={template} /></PrintablePage>
}

const size = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`)

/** An LOI file the person uploaded, shown beside the form. PDFs and images preview in place. Other files show their details. */
export function UploadedLoiPanel({ file, onFile }: { file: File | null; onFile: (f: File | null) => void }) {
  const [url, setUrl] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (!file) { setUrl(null); return }
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  const isPdf = file?.type === "application/pdf" || file?.name.toLowerCase().endsWith(".pdf")
  const isImage = file?.type.startsWith("image/")
  return (
    <section className={cn(cardBase, "flex flex-col gap-4 lg:flex-1")}>
      <div className="flex items-center gap-3">
        <h2 className="mr-auto text-base font-semibold text-foreground">Uploaded LOI</h2>
        {file && <Button variant="ghost" size="sm" onClick={() => onFile(null)}><Trash2 />Remove</Button>}
        <Label htmlFor="loi-file" className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-sm font-medium hover:bg-muted"><Upload className="h-4 w-4" />{file ? "Replace" : "Upload"}</Label>
        <Input id="loi-file" type="file" className="hidden" accept=".pdf,.doc,.docx,image/*" onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = "" }} />
      </div>
      {!file
        ? <Empty><EmptyHeader><EmptyDescription>Upload the LOI or proposal document to read it next to the form.</EmptyDescription></EmptyHeader></Empty>
        : (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="flex items-center gap-2 text-sm">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="truncate font-medium text-foreground">{file.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{size(file.size)}</span>
            </div>
            {url && isPdf && <iframe src={url} title={`Preview of ${file.name}`} className="h-[32rem] w-full rounded-lg border border-border bg-background lg:h-full lg:min-h-[32rem]" />}
            {url && isImage && <img src={url} alt={`Preview of ${file.name}`} className="max-h-[32rem] w-full rounded-lg border border-border object-contain" />}
            {!isPdf && !isImage && <Empty><EmptyHeader><EmptyDescription>This file type cannot be previewed here. It stays with the proposal for this visit.</EmptyDescription></EmptyHeader></Empty>}
          </div>
        )}
    </section>
  )
}
