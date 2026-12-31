import * as React from "react"
import { Plus, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { type Budget } from "@/components/budgets-page"
import { BUDGET_IMPORT_ACCEPT, BUDGET_IMPORT_TYPES_LABEL, importKindOf, readBudgetFile, termsFound } from "@/lib/budget-import"
import { addBudgetVersion, removeBudgetVersion, useBudgetVersions, type BudgetVersion, type BudgetVersionKind } from "@/lib/budget-versions"

// Versions of one budget: the original and any reforecasts, each added from an uploaded file.

const AS_ENTERED = "as-entered"

const KINDS: { value: BudgetVersionKind; label: string }[] = [
  { value: "Original", label: "Original" },
  { value: "Reforecast", label: "Reforecast" },
]

export function BudgetVersionsPanel({ budget }: { budget: Budget }) {
  const stored = useBudgetVersions(budget.id)
  const [selected, setSelected] = React.useState<string>(AS_ENTERED)
  const [adding, setAdding] = React.useState(false)

  const hasStoredOriginal = stored.some(v => v.kind === "Original")
  const list = [
    ...(hasStoredOriginal ? [] : [{ id: AS_ENTERED, label: `Original, as entered (${budget.dateEntered})` }]),
    ...stored.map(v => ({ id: v.id, label: `${v.name}, ${v.addedOn}` })),
  ]
  const activeId = list.some(i => i.id === selected) ? selected : list[0].id
  const version = stored.find(v => v.id === activeId)

  const rows: { label: string; current: string; version: string }[] = version?.terms ? [
    { label: "Rentable size (sf)", current: budget.size.toLocaleString(), version: version.terms.rentableArea || "Not in file" },
    { label: "Term (months)", current: String(budget.term), version: version.terms.term || "Not in file" },
    { label: "Base rent ($/sf/yr)", current: budget.baseRent.toFixed(2), version: version.terms.rent || "Not in file" },
    { label: "Escalation (%)", current: budget.esca ?? "None", version: version.terms.escalation || "Not in file" },
    { label: "Free rent (months)", current: String(budget.freeRent), version: version.terms.freeRent || "Not in file" },
    { label: "TI allowance ($/sf)", current: budget.ti.toFixed(2), version: version.terms.ti || "Not in file" },
  ] : []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="text-xs text-muted-foreground">Version</p>
          <Select items={list.map(i => ({ value: i.id, label: i.label }))} value={activeId} onValueChange={x => x && setSelected(x as string)}>
            <SelectTrigger className="w-full" aria-label="Choose a version"><SelectValue /></SelectTrigger>
            <SelectContent>{list.map(i => <SelectItem key={i.id} value={i.id}>{i.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <Button variant="outline" onClick={() => setAdding(true)}><Plus />Add version</Button>
      </div>

      {!version ? (
        <p className="text-sm text-muted-foreground">This is the budget as it was entered. Add a version from an upload to keep the original and a reforecast side by side.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">{version.kind}</Badge>
                <p className="truncate text-sm font-medium text-foreground">{version.name}</p>
              </div>
              <p className="mt-1 truncate text-xs text-muted-foreground">{version.fileName} ({version.fileType}), added {version.addedOn}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => { removeBudgetVersion(budget.id, version.id); setSelected(AS_ENTERED); toast.success("Version removed") }}><Trash2 />Remove</Button>
          </div>
          {version.terms?.source === "placeholder" && (
            <p className="text-xs text-muted-foreground">Prototype read: this file type is not parsed yet, so the terms below are placeholder values to review.</p>
          )}
          {rows.length > 0 && (
            <Table>
              <TableHeader><TableRow><TableHead>Term</TableHead><TableHead className="text-right">Budget now</TableHead><TableHead className="text-right">This version</TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.map(r => (
                  <TableRow key={r.label}>
                    <TableCell className="text-muted-foreground">{r.label}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.current}</TableCell>
                    <TableCell className={cn("text-right tabular-nums font-medium", r.current !== r.version && r.version !== "Not in file" && "text-primary")}>{r.version}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      )}

      <AddVersionDialog open={adding} onOpenChange={setAdding} budget={budget} existing={stored}
        onAdded={v => { setSelected(v.id) }} />
    </div>
  )
}

function AddVersionDialog({ open, onOpenChange, budget, existing, onAdded }: {
  open: boolean; onOpenChange: (o: boolean) => void; budget: Budget; existing: BudgetVersion[]; onAdded: (v: BudgetVersion) => void
}) {
  const [kind, setKind] = React.useState<BudgetVersionKind>("Reforecast")
  const [name, setName] = React.useState("")
  const [reading, setReading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open) return
    setKind("Reforecast"); setName(""); setError(null); setReading(false)
  }, [open])

  async function pick(file: File) {
    const type = importKindOf(file.name)
    if (!type) { setError("Choose a PDF, Word, Excel, CSV or AEF file."); return }
    setReading(true)
    const found = await readBudgetFile(file)
    const count = existing.filter(v => v.kind === kind).length
    const finalName = name.trim() || (kind === "Original" ? "Original" : `Reforecast ${count + 1}`)
    const v = addBudgetVersion(budget.id, { kind, name: finalName, fileName: file.name, fileType: type, terms: termsFound(found) })
    setReading(false)
    onOpenChange(false)
    onAdded(v)
    toast.success(`${finalName} added`, { description: found.source === "parsed" ? "Terms were read from the file." : "This file type uses a placeholder read in the prototype." })
  }

  return (
    <Dialog open={open} onOpenChange={o => { if (!reading) onOpenChange(o) }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a budget version</DialogTitle>
          <DialogDescription>Upload a file to keep as the original or as a reforecast of this budget.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <p className="text-sm text-muted-foreground">Version type</p>
            <Select items={KINDS} value={kind} onValueChange={x => x && setKind(x as BudgetVersionKind)}>
              <SelectTrigger className="w-full" aria-label="Version type"><SelectValue /></SelectTrigger>
              <SelectContent>{KINDS.map(k => <SelectItem key={k.value} value={k.value}>{k.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="budget-version-name" className="font-normal text-muted-foreground">Name (optional)</Label>
            <Input id="budget-version-name" value={name} onChange={e => setName(e.target.value)} placeholder={kind === "Original" ? "Original" : "Reforecast 1"} />
          </div>
          <label className={cn("flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-6 py-8 text-center transition-colors hover:bg-muted/50", reading && "pointer-events-none opacity-70")}>
            <Upload className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <span className="text-sm font-medium text-foreground">{reading ? "Reading the file" : "Upload a file"}</span>
            <span className="text-xs text-muted-foreground">{BUDGET_IMPORT_TYPES_LABEL}</span>
            <input type="file" accept={BUDGET_IMPORT_ACCEPT} className="sr-only" aria-label="Upload a budget version" disabled={reading}
              onChange={e => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = "" }} />
          </label>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        </div>
        <DialogFooter><Button variant="outline" disabled={reading} onClick={() => onOpenChange(false)}>Cancel</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
