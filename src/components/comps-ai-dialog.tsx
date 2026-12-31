import * as React from "react"
import { AiAddDialog } from "@/components/ai-add-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { COMP_IMPORT_HEADER, readCompRows } from "@/components/comps-import-dialog"
import { downloadCsv } from "@/lib/export-csv"
import type { RecordValues } from "@/components/record-form-dialog"

// Comps AI: one place to add comps from documents, one or many at a time. Upload PDF, Word, Excel or CSV files, then review every draft before anything is added.
// CSV files are read for real, which covers bulk upload. PDF, Word and Excel files are not parsed in the prototype: each gets one draft row named from the file, to be completed by hand.

const ACCEPT = ".pdf,.doc,.docx,.xlsx,.xls,.csv"
const EXT_OK = /\.(pdf|docx?|xlsx|xls|csv)$/i

interface Draft { key: number; include: boolean; file: string; prototype: boolean; v: RecordValues }
let draftKey = 0

const titleCase = (s: string) => s.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().replace(/\b\w/g, c => c.toUpperCase())

const FIELDS: { key: string; label: string; type?: "number"; width: string }[] = [
  { key: "tenant", label: "Tenant", width: "min-w-40" },
  { key: "currentAddress", label: "Building", width: "min-w-40" },
  { key: "suite", label: "Suite", width: "w-20" },
  { key: "sf", label: "SF", type: "number", width: "w-24" },
  { key: "term", label: "Term (mo)", type: "number", width: "w-24" },
  { key: "rent", label: "Rent/SF/yr", type: "number", width: "w-24" },
  { key: "executedDate", label: "Executed", width: "w-28" },
]

const complete = (v: RecordValues) => Boolean(v.tenant?.trim()) && Number(v.sf) > 0 && Number(v.term) > 0 && Number(v.rent) > 0

export function CompsAiDialog({ open, onOpenChange, onConfirm, onManual }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (rows: RecordValues[]) => void
  onManual: () => void
}) {
  const [reading, setReading] = React.useState(false)
  const [drafts, setDrafts] = React.useState<Draft[]>([])
  const [problems, setProblems] = React.useState<string[]>([])
  const [reviewing, setReviewing] = React.useState(false)

  React.useEffect(() => { if (open) { setDrafts([]); setProblems([]); setReviewing(false) } }, [open])

  async function takeFiles(files: FileList | File[]) {
    const list = Array.from(files)
    if (!list.length) return
    setReading(true)
    const next: Draft[] = []
    const errs: string[] = []
    for (const f of list) {
      if (!EXT_OK.test(f.name)) { errs.push(`${f.name} is not a PDF, Word, Excel or CSV file`); continue }
      if (/\.csv$/i.test(f.name)) {
        const { rows, errors } = readCompRows(await f.text())
        errs.push(...errors.map(e => `${f.name}: ${e}`))
        rows.forEach(v => next.push({ key: ++draftKey, include: true, file: f.name, prototype: false, v }))
      } else {
        const stem = f.name.replace(/\.[^.]+$/, "")
        next.push({ key: ++draftKey, include: false, file: f.name, prototype: true, v: { tenant: titleCase(stem), currentAddress: "", suite: "", sf: "", term: "", rent: "", executedDate: "", industry: "", escaType: "", escaValue: "", note: `Drafted from ${f.name}`, leaseType: "Full service", dealType: "New deal" } })
      }
    }
    setReading(false)
    setDrafts(next)
    setProblems(errs)
    setReviewing(true)
  }

  const patch = (key: number, field: string, value: string) =>
    setDrafts(prev => prev.map(d => (d.key === key ? { ...d, v: { ...d.v, [field]: value }, include: complete({ ...d.v, [field]: value }) ? d.include || d.prototype : false } : d)))
  const ready = drafts.filter(d => d.include && complete(d.v))

  if (!reviewing) {
    return (
      <AiAddDialog open={open} onOpenChange={onOpenChange} plural="comps" singular="comp" accept={ACCEPT} typesLabel="PDF, Word or Excel documents, or a CSV with one comp per row"
        reading={reading} onFiles={takeFiles} onManual={onManual}
        template={{ label: "Download CSV template", onClick: () => downloadCsv("comps-template.csv", COMP_IMPORT_HEADER, []) }} />
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {(
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>Review draft comps</DialogTitle>
            <DialogDescription>Check each draft, fill in what is missing and choose which to add.</DialogDescription>
          </DialogHeader>
          {drafts.some(d => d.prototype) && (
            <Alert>
              <AlertTitle>Prototype parse</AlertTitle>
              <AlertDescription>PDF, Word and Excel files are not read yet. Their drafts only carry a tenant name taken from the file name. Enter the lease terms to include them.</AlertDescription>
            </Alert>
          )}
          {problems.length > 0 && (
            <Alert variant="destructive">
              <AlertTitle>{problems.length === 1 ? "1 problem found" : `${problems.length} problems found`}</AlertTitle>
              <AlertDescription>{problems.slice(0, 5).join(". ")}{problems.length > 5 ? `. And ${problems.length - 5} more` : ""}.</AlertDescription>
            </Alert>
          )}
          {drafts.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10"><span className="sr-only">Include</span></TableHead>
                  <TableHead>Source</TableHead>
                  {FIELDS.map(f => <TableHead key={f.key}>{f.label}</TableHead>)}
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {drafts.map(d => (
                  <TableRow key={d.key}>
                    <TableCell>
                      <Checkbox checked={d.include && complete(d.v)} disabled={!complete(d.v)} aria-label={`Include ${d.v.tenant || "draft"}`}
                        onCheckedChange={c => setDrafts(prev => prev.map(x => (x.key === d.key ? { ...x, include: Boolean(c) } : x)))} />
                    </TableCell>
                    <TableCell className="max-w-32 truncate text-muted-foreground">{d.file}</TableCell>
                    {FIELDS.map(f => (
                      <TableCell key={f.key}>
                        <Input className={f.width} inputMode={f.type === "number" ? "decimal" : undefined} aria-label={`${f.label} for ${d.file}`}
                          value={d.v[f.key] ?? ""} placeholder={f.key === "executedDate" ? "MM/DD/YYYY" : undefined} onChange={e => patch(d.key, f.key, e.target.value)} />
                      </TableCell>
                    ))}
                    <TableCell>
                      {d.prototype ? <Badge variant="warning">Prototype parse</Badge> : complete(d.v) ? <Badge variant="success">Ready</Badge> : <Badge variant="warning">Needs details</Badge>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <DialogFooter className="sm:justify-between">
            <Button variant="ghost" onClick={() => setReviewing(false)}>Back</Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button disabled={ready.length === 0} onClick={() => { onConfirm(ready.map(d => d.v)); onOpenChange(false) }}>
                Add {ready.length} {ready.length === 1 ? "comp" : "comps"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  )
}
