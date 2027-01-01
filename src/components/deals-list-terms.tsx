import * as React from "react"
import { Lock, MoreHorizontal, Plus, Pencil, Trash2 } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { FieldGroup } from "@/components/ui/field"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { DateField } from "@/components/date-field"
import { Num, Row, GRID } from "@/components/deal-form"
import { dealTerms } from "@/lib/deals-meta"
import { saveDealTerms, useDealTerms, usePrivacyMode, type DealTerm } from "@/lib/deals-list-store"
import type { Deal } from "@/components/deals-page"

const TERMS_FEATURES = { globalFilter: false, columnVisibility: false, columnFilters: false, pagination: false }
const BASE_TO_NER = 4

const toDate = (iso: string) => (iso ? new Date(`${iso}T12:00:00`) : null)
const toIso = (d: Date | null) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : "")
const fmtDate = (iso: string) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "2-digit" }) : "")
const usd = (n: number) => `$${n.toFixed(2)}`

/** The terms a deal starts with, before anyone adds or edits any. */
function seedTerm(deal: Deal): DealTerm {
  const t = dealTerms(deal)
  return {
    id: `${deal.id}-t0`,
    entered: deal.lastUpdated,
    commencement: deal.commencement ?? "",
    sf: deal.sf,
    baseRent: t.baseRent,
    freeRentMonths: t.freeRentMonths,
    escalation: t.baseRent > 0 ? 3 : 0,
    termMonths: deal.term ?? 0,
    ti: 0,
  }
}

/** Variance of the NER these terms give, against the deal budget. Null when either side is not set. */
function variance(term: DealTerm, deal: Deal) {
  if (term.baseRent <= 0 || deal.budgetNer <= 0) return null
  const ner = term.baseRent - BASE_TO_NER
  return ((ner - deal.budgetNer) / deal.budgetNer) * 100
}

type FormState = { entered: Date | null; commencement: Date | null; sf: string; baseRent: string; free: string; escalation: string; term: string; ti: string }

const toForm = (t: DealTerm): FormState => ({
  entered: toDate(t.entered), commencement: toDate(t.commencement), sf: String(t.sf || ""), baseRent: t.baseRent ? String(t.baseRent) : "",
  free: String(t.freeRentMonths), escalation: String(t.escalation), term: t.termMonths ? String(t.termMonths) : "", ti: t.ti ? String(t.ti) : "",
})

function TermDialog({ deal, editing, open, onClose, onSave }: {
  deal: Deal
  /** The term being edited, or null for new terms. */
  editing: DealTerm | null
  open: boolean
  onClose: () => void
  onSave: (term: DealTerm) => void
}) {
  const [f, setF] = React.useState<FormState>(() => toForm(seedTerm(deal)))
  const [error, setError] = React.useState("")
  React.useEffect(() => {
    if (!open) return
    setError("")
    setF(editing ? toForm(editing) : { ...toForm({ ...seedTerm(deal), baseRent: 0, termMonths: 0, commencement: "", ti: 0, freeRentMonths: 0, escalation: 0 }), entered: new Date(2026, 6, 16) })
  }, [open, editing, deal])
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF(prev => ({ ...prev, [k]: v }))

  function submit() {
    if (!f.baseRent || Number(f.baseRent) <= 0) { setError("Enter a base rent above zero."); return }
    if (!f.term || Number(f.term) <= 0) { setError("Enter a term in months."); return }
    onSave({
      id: editing?.id ?? `${deal.id}-t${Date.now()}`,
      entered: toIso(f.entered) || deal.lastUpdated,
      commencement: toIso(f.commencement),
      sf: Number(f.sf) || deal.sf,
      baseRent: Number(f.baseRent),
      freeRentMonths: Number(f.free) || 0,
      escalation: Number(f.escalation) || 0,
      termMonths: Number(f.term),
      ti: Number(f.ti) || 0,
    })
  }

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit terms" : "New terms"}</DialogTitle>
          <DialogDescription>{deal.tenant} at {deal.asset}</DialogDescription>
        </DialogHeader>
        <FieldGroup className={GRID}>
          <Row id="term-entered" label="Entered">
            <DateField id="term-entered" label="Entered" value={f.entered} onChange={d => set("entered", d ?? null)} />
          </Row>
          <Row id="term-commencement" label="Commencement">
            <DateField id="term-commencement" label="Commencement" value={f.commencement} onChange={d => set("commencement", d ?? null)} />
          </Row>
          <Row id="term-sf" label="Size">
            <Num id="term-sf" value={f.sf} onChange={v => set("sf", v)} suffix="sf" />
          </Row>
          <Row id="term-base" label="Base rent" required error={error.includes("rent") ? error : undefined}>
            <Num id="term-base" value={f.baseRent} onChange={v => set("baseRent", v)} suffix="$/sf/yr" invalid={error.includes("rent")} />
          </Row>
          <Row id="term-free" label="Free rent">
            <Num id="term-free" value={f.free} onChange={v => set("free", v)} suffix="months" />
          </Row>
          <Row id="term-escalation" label="Escalation">
            <Num id="term-escalation" value={f.escalation} onChange={v => set("escalation", v)} suffix="% annual" />
          </Row>
          <Row id="term-length" label="Term" required error={error.includes("term") ? error : undefined}>
            <Num id="term-length" value={f.term} onChange={v => set("term", v)} suffix="months" invalid={error.includes("term")} />
          </Row>
          <Row id="term-ti" label="TI allowance">
            <Num id="term-ti" value={f.ti} onChange={v => set("ti", v)} suffix="$/sf" />
          </Row>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit}>{editing ? "Save terms" : "Add terms"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const hdr = (title: string, right?: boolean): ColumnDef<DealTerm, unknown>["header"] =>
  ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className={right ? "justify-end" : undefined} />
const num = (children: React.ReactNode) => <span className="block text-right tabular-nums">{children}</span>

/** What opens under a deal: its terms, one row for each version, with working New terms, Edit and Delete. */
export function DealTermsRow({ deal }: { deal: Deal }) {
  const stored = useDealTerms()[deal.id]
  const privacy = usePrivacyMode()
  const locked = deal.stage === "Executed"
  const terms = React.useMemo(() => stored ?? [seedTerm(deal)], [stored, deal])
  const [dialog, setDialog] = React.useState<{ editing: DealTerm | null } | null>(null)
  const [deleting, setDeleting] = React.useState<DealTerm | null>(null)

  function commit(next: DealTerm[]) { saveDealTerms(deal.id, next) }

  // Columns and order follow the legacy deal terms table: entered, start, term, size, base rent, escalation, TI,
  // free rent, NER, then the variance against the last offer and against budget.
  const ner = (t: DealTerm) => (t.baseRent > 0 ? t.baseRent - BASE_TO_NER : 0)
  const vsLast = (t: DealTerm) => {
    const prev = terms[terms.findIndex(x => x.id === t.id) + 1]
    return prev && ner(prev) > 0 && ner(t) > 0 ? ((ner(t) - ner(prev)) / ner(prev)) * 100 : null
  }
  const none = <span className="text-muted-foreground">—</span>
  const pct = (v: number | null) => (v === null || v === 0 ? num(none) : num(<span className={cn("text-sm font-medium", v > 0 ? "text-success" : "text-destructive")}>{v > 0 ? "+" : ""}{v.toFixed(1)}%</span>))
  const columns = React.useMemo<ColumnDef<DealTerm, unknown>[]>(() => [
    { id: "entered", accessorFn: t => t.entered, header: hdr("Entered date"), cell: ({ row }) => <span className="whitespace-nowrap">{fmtDate(row.original.entered)}</span> },
    { id: "commencement", accessorFn: t => t.commencement, header: hdr("Start date"), cell: ({ row }) => (row.original.commencement ? <span className="whitespace-nowrap">{fmtDate(row.original.commencement)}</span> : none) },
    { id: "term", accessorFn: t => t.termMonths, header: hdr("Term (mo.)", true), cell: ({ row }) => num(row.original.termMonths ? row.original.termMonths : none) },
    { id: "sf", accessorFn: t => t.sf, header: hdr("Size", true), cell: ({ row }) => num(privacy ? "•••" : `${row.original.sf.toLocaleString("en-US")} sf`) },
    { id: "baseRent", accessorFn: t => t.baseRent, header: hdr("Base rent", true), cell: ({ row }) => num(row.original.baseRent > 0 ? usd(row.original.baseRent) : none) },
    {
      id: "escalation", accessorFn: t => t.escalation, header: hdr("Esca", true),
      cell: ({ row }) => {
        const t = row.original
        if (t.escalation <= 0 || !t.termMonths) return num(none)
        return num(<>{t.termMonths > 12 ? `13 - ${t.termMonths}: ` : "13: "}{t.escalation % 1 ? t.escalation.toFixed(2).replace(/0$/, "") : t.escalation}%/yr</>)
      },
    },
    { id: "ti", accessorFn: t => t.ti * t.sf, header: hdr("TI", true), cell: ({ row }) => num(row.original.ti > 0 ? `$${Math.round(row.original.ti * row.original.sf).toLocaleString("en-US")}` : none) },
    { id: "freeRent", accessorFn: t => t.freeRentMonths, header: hdr("Free rent (mo.)", true), cell: ({ row }) => num(row.original.freeRentMonths > 0 ? `1 - ${row.original.freeRentMonths}: 100%` : none) },
    { id: "ner", accessorFn: t => ner(t), header: hdr("NER/sf/yr", true), cell: ({ row }) => num(ner(row.original) > 0 ? usd(ner(row.original)) : none) },
    { id: "vsLast", accessorFn: t => vsLast(t) ?? 0, header: hdr("Vs last", true), cell: ({ row }) => pct(vsLast(row.original)) },
    { id: "variance", accessorFn: t => variance(t, deal) ?? 0, header: hdr("Vs budget", true), cell: ({ row }) => pct(variance(row.original, deal)) },
    {
      id: "actions",
      header: () => null,
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1">
          {locked && (
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex size-7 items-center justify-center text-muted-foreground" />}>
                <Lock className="h-3.5 w-3.5" aria-label="Locked" />
              </TooltipTrigger>
              <TooltipContent>Locked during approval process</TooltipContent>
            </Tooltip>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="More actions for these terms" />}>
              <MoreHorizontal />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem disabled={locked} onClick={() => setDialog({ editing: null })}><Plus className="h-3.5 w-3.5 mr-2" />Add</DropdownMenuItem>
              <DropdownMenuItem disabled={locked} onClick={() => setDialog({ editing: row.original })}><Pencil className="h-3.5 w-3.5 mr-2" />Edit</DropdownMenuItem>
              <DropdownMenuItem variant="destructive" disabled={locked} onClick={() => setDeleting(row.original)}><Trash2 className="h-3.5 w-3.5 mr-2" />Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ], [locked, deal, privacy, terms])

  return (
    <div className="flex flex-col gap-2">
      <DataTable data={{ columns, rows: terms, getRowId: t => t.id, emptyMessage: "No terms.", features: TERMS_FEATURES }} />
      <TermDialog
        deal={deal}
        editing={dialog?.editing ?? null}
        open={dialog !== null}
        onClose={() => setDialog(null)}
        onSave={t => {
          commit(dialog?.editing ? terms.map(x => (x.id === t.id ? t : x)) : [t, ...terms])
          setDialog(null)
        }}
      />
      <AlertDialog open={deleting !== null} onOpenChange={o => { if (!o) setDeleting(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete deal term?</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to delete this deal term?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleting) commit(terms.filter(x => x.id !== deleting.id)); setDeleting(null) }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
