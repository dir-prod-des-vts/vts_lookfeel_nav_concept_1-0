import * as React from "react"
import { ChevronDown, Sparkle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { cn } from "@/lib/utils"
import { newId, type TermValues } from "@/lib/proposal-form-model"
import type { Deal } from "@/components/deals-page"

// Proposal AI on the proposal form: what it reads from a document (one scenario or several), the field summary with
// where in the document each value came from, and the confirmation before it overwrites what is already filled in.
// The reading itself is a mock. The terms come from the deal, and the page numbers are placeholders for a real citation.

export interface Scenario { label: string; rent: number; ti: number; freeRent: number; term: number; escalation: string }

/** A document with "scenarios", "options" or "alternatives" in its name reads as several terms. Otherwise it is one. */
export function extractScenarios(deal: Deal, fileName: string): Scenario[] {
  const base: Scenario = { label: "Base case", rent: Math.round((deal.budgetNer || 50) * 1.03 * 100) / 100, ti: 60, freeRent: 4, term: deal.term ?? 60, escalation: "3.0% fixed" }
  if (!/scenario|option|alternative|multi/i.test(fileName)) return [base]
  return [
    base,
    { label: "Longer term", rent: Math.round(base.rent * 0.96 * 100) / 100, ti: 75, freeRent: 6, term: base.term + 24, escalation: "3.0% fixed" },
    { label: "Shorter term", rent: Math.round(base.rent * 1.05 * 100) / 100, ti: 45, freeRent: 2, term: Math.max(12, base.term - 24), escalation: "2.5% fixed" },
  ]
}

/** The form terms a scenario fills in. Starts from `base` so nothing that is not read gets reset. */
export function scenarioTerm(s: Scenario, base: TermValues, commencement: Date): TermValues {
  const esc = parseFloat(s.escalation) || 0
  return {
    ...base,
    commencementDate: commencement, term: String(s.term),
    baseRents: [{ id: newId(), beginIn: "1", rent: String(s.rent), period: "rsf/year", description: "" }],
    escalations: esc ? [{ id: newId(), beginIn: "13", escalation: String(esc), escalationType: "percentage", recurrence: "12", description: "" }] : [],
    freeRents: s.freeRent ? [{ id: newId(), beginIn: "1", duration: String(s.freeRent), percentage: "100", freeRentType: "net", description: "" }] : [],
    costs: s.ti ? [{ id: newId(), type: "tenant_improvement", occurs: "1", amount: String(s.ti), unit: "rsf", description: "" }] : [],
  }
}

/** True when a term already holds something Proposal AI would write over. */
export const hasTerms = (t: TermValues) => Boolean(t.term.trim() || t.baseRents.some(r => r.rent.trim()) || t.escalations.length || t.freeRents.length || t.costs.length)

export interface AiField { key: string; label: string; value: string; term: number }

/** Where in the document a value was found. A placeholder until the reader returns real citations. */
const pageOf = (i: number) => 1 + (i % 3)

export function AiSummary({ file, fields, scenarios, onReviewed }: { file: string; fields: AiField[]; scenarios: number; onReviewed: () => void }) {
  const [open, setOpen] = React.useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mb-4 flex flex-col gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5">
      <div className="flex items-center gap-3">
        <Sparkle className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm text-foreground">
          Proposal AI filled in {fields.length} {fields.length === 1 ? "field" : "fields"}{scenarios > 1 ? ` across ${scenarios} terms` : ""} from <span className="font-medium">{file}</span>. They are marked with a sparkle. Edit one to confirm it.
        </p>
        <Button variant="ghost" size="sm" className="shrink-0 text-primary" onClick={onReviewed}>Mark all as reviewed</Button>
      </div>
      <CollapsibleTrigger className="flex items-center gap-1 self-start text-xs font-medium text-primary">
        {open ? "Hide field summary" : "Show field summary and sources"}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="flex flex-col divide-y divide-primary/10">
          {fields.map((f, i) => (
            <li key={`${f.term}-${f.key}`} className="flex items-baseline gap-3 py-1.5 text-sm">
              <span className="w-2/5 shrink-0 text-muted-foreground">{scenarios > 1 && f.key !== "label" && f.key !== "notes" ? `Term ${f.term + 1}: ` : ""}{f.label}</span>
              <span className="min-w-0 flex-1 truncate font-medium tabular-nums text-foreground">{f.value}</span>
              <span className="shrink-0 text-xs text-muted-foreground">Page {pageOf(i)}</span>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  )
}

export function OverwriteDialog({ open, file, onReplace, onFillEmpty, onCancel }: { open: boolean; file: string; onReplace: () => void; onFillEmpty: () => void; onCancel: () => void }) {
  return (
    <AlertDialog open={open} onOpenChange={o => { if (!o) onCancel() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Replace the terms in this form?</AlertDialogTitle>
          <AlertDialogDescription>
            This proposal already has terms. Proposal AI can replace them with what it reads from {file}, or only fill in what is empty.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>Cancel</AlertDialogCancel>
          <AlertDialogCancel variant="outline" onClick={onFillEmpty}>Fill empty fields only</AlertDialogCancel>
          <AlertDialogAction onClick={onReplace}>Replace terms</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
