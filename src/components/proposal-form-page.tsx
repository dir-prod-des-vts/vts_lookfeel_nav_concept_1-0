import * as React from "react"
import { toast } from "sonner"
import { Copy, FileText, Plus, Sparkle, Trash2, X } from "lucide-react"
import { calculateCashFlow } from "@/lib/budget-profile-data"
import { cn, cardBase } from "@/lib/utils"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DateField as DatePick } from "@/components/date-field"
import type { Deal } from "@/components/deals-page"
import { BASE_SPACES } from "@/lib/spaces-data"
import {
  Choice, FormErrorsContext, FormSection, Row, SymbolContext, Unit,
} from "@/components/proposal-form-fields"
import { TermEditor, type SpaceOption } from "@/components/proposal-form-terms"
import { OptionsTab } from "@/components/proposal-form-options"
import { MetricsPanel, NetCashFlowCard } from "@/components/proposal-form-metrics"
import { LoiDialog, LoiPrintPage, UploadedLoiPanel, type LoiData } from "@/components/proposal-form-loi"
import { AiSummary, OverwriteDialog, extractScenarios, hasTerms, scenarioTerm, type AiField, type Scenario } from "@/components/proposal-form-ai"
import { buildBudget, nerToTermination, nerWithDowntime } from "@/lib/proposal-form-build"
import {
  LEASE_TYPES, MAX_TERMS, PROPOSAL_TYPES, RECOVERY_METHODS,
  blankProposal, blankTerm, currencySymbol, currentOf, fromIso, isObligationTerm, isoDate, labelOf, loadDefaults, loadSnapshot, num, optionsSummary, pos,
  primaryIndex, removeSnapshot, saveDefaults, saveSnapshot, termLabel, validateProposal, clearDefaults,
  type EntryListKey, type EntryRow, type FormValues, type Issue, type ListKey, type ProposalType, type ProposalValues, type TermValues,
  TERM_KEYS, newId, type CurrentValues,
} from "@/lib/proposal-form-model"
import type { LeaseStructure } from "@/lib/budget-profile-data"
import type { CompareTerms } from "@/lib/proposal-compare"
import type { RoundLike } from "@/lib/proposal-fields"

// Starts from the add budget form. Fields, labels and tabs follow the legacy proposal form
// (deals/forms/proposal-form: info, terms and options and more), plus the Proposal AI welcome step.
// The model, validation and the pieces of each tab live in proposal-form-*.

/** What the form hands back: the fields the proposal cards and details are built from. The first term that carries rent is the one reported. */
export interface ProposalFormResult {
  label: string
  party: string
  date: string
  rent: number
  ti: number
  freeRent: number
  term: number
  escalation: string
  options: string
  notes: string
  ner: number
}

/** A proposal to edit, in the shape the proposal cards use. */
export interface ProposalFormRound { label: string; party: string; date: string; rent: number; ti: number; freeRent: number; term: number; escalation: string; options: string }

export interface ProposalFormPageProps {
  deal: Deal
  /** When set, the form edits this proposal instead of adding a new one. */
  round?: ProposalFormRound
  /** A document to read into the form as soon as it opens, from Proposal AI. */
  initialFile?: File | null
  /** For example "File 2 of 5" while a bulk upload is reviewed one file at a time. */
  queueLabel?: string | null
  /** The appraised rent per area unit per year, for the variance against appraisal. */
  appraisalRent?: number
  /** The lease being replaced, for the leasing spread. */
  priorLease?: CompareTerms | null
  onClose: () => void
  onSave: (proposal: ProposalFormResult) => void
}

const TODAY = new Date(2026, 6, 16)
const COMMENCEMENT = new Date(2027, 0, 1)
const TYPE_FROM_PARTY: Record<string, ProposalType> = { landlord: "landlord", tenant: "tenant", agreed: "final", prior: "scenario" }
const PARTY_FROM_TYPE: Record<ProposalType, string> = { landlord: "landlord", tenant: "tenant", final: "agreed", scenario: "prior" }
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const longDate = (d: Date) => `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`

/** Assigns fresh ids to everything with one, so a copied term does not share rows with the original. */
function reid<T>(value: T): T {
  if (Array.isArray(value)) return value.map(reid) as T
  if (value instanceof Date || value === null || typeof value !== "object") return value
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, x]) => [k, k === "id" ? newId() : reid(x)])) as T
}

function initialValues(deal: Deal, round?: ProposalFormRound): FormValues {
  const saved = round ? loadSnapshot(deal.id, round.label) : null
  if (saved) return saved
  const defaults = round ? null : loadDefaults(deal.asset)
  const base = {
    ...blankTerm(),
    spaces: deal.space ? [deal.space] : [], rentableArea: String(deal.sf), termType: (deal.dealType === "New Deal" ? "New deal" : deal.dealType) as TermValues["termType"],
    ...(defaults ? { currency: defaults.currency, areaUnit: defaults.areaUnit, expenseGrowth: defaults.expenseGrowth } : {}),
  }
  const proposal: ProposalValues = {
    ...blankProposal(), enteredDate: TODAY, asset: deal.asset,
    ...(defaults ? { leaseStructure: defaults.leaseStructure, discountRate: defaults.discountRate } : {}),
  }
  if (!round) return { ...proposal, terms: [base] }
  const s: Scenario = { label: round.label, rent: round.rent, ti: round.ti, freeRent: round.freeRent, term: round.term, escalation: round.escalation }
  return { ...proposal, enteredDate: fromIso(round.date) ?? proposal.enteredDate, label: round.label, proposalType: TYPE_FROM_PARTY[round.party] ?? "landlord", renewalOption: round.options, terms: [scenarioTerm(s, base, COMMENCEMENT)] }
}

/** What Proposal AI can fill in, as text by field, so the form can tell when a person edits one. Keys for a term start with its number. */
function aiSnapshot(v: FormValues): Record<string, string> {
  const out: Record<string, string> = { label: v.label, notes: v.notes }
  v.terms.forEach((t, i) => {
    out[`${i}:commencementDate`] = t.commencementDate ? t.commencementDate.toDateString() : ""
    out[`${i}:term`] = t.term
    out[`${i}:baseRent`] = t.baseRents[0]?.rent ?? ""
    out[`${i}:escalation`] = t.escalations[0]?.escalation ?? ""
    out[`${i}:freeRent`] = t.freeRents[0]?.duration ?? ""
    out[`${i}:ti`] = t.costs[0]?.amount ?? ""
  })
  return out
}
const AI_LABELS: Record<string, string> = { label: "Proposal name", notes: "Notes", commencementDate: "Commencement date", term: "Term duration", baseRent: "Base rent", escalation: "Escalation", freeRent: "Free rent", ti: "Tenant improvements" }

/** Keeps what is there and fills in only what is empty. */
function mergeEmpty(existing: TermValues, filled: TermValues): TermValues {
  return {
    ...existing,
    commencementDate: existing.commencementDate ?? filled.commencementDate,
    term: existing.term.trim() ? existing.term : filled.term,
    baseRents: existing.baseRents.some(r => r.rent.trim()) ? existing.baseRents : filled.baseRents,
    escalations: existing.escalations.length ? existing.escalations : filled.escalations,
    freeRents: existing.freeRents.length ? existing.freeRents : filled.freeRents,
    costs: existing.costs.length ? existing.costs : filled.costs,
  }
}

export function ProposalFormPage({ deal, round, initialFile = null, queueLabel = null, appraisalRent, priorLease = null, onClose, onSave }: ProposalFormPageProps) {
  const editing = Boolean(round)
  const [tab, setTab] = React.useState("info")
  const [active, setActive] = React.useState(0)
  const [rightTab, setRightTab] = React.useState("analysis")
  const [reading, setReading] = React.useState<string | null>(null)
  const [attempted, setAttempted] = React.useState(false)
  // What Proposal AI filled in, by field, with the value it wrote. A field leaves the list the moment its value changes.
  const [aiFilled, setAiFilled] = React.useState<{ file: string; values: Record<string, string>; fields: AiField[]; scenarios: number } | null>(null)
  const [pendingFile, setPendingFile] = React.useState<File | null>(null)
  const [v, setV] = React.useState<FormValues>(() => initialValues(deal, round))
  const vRef = React.useRef(v)
  vRef.current = v
  const [loiOpen, setLoiOpen] = React.useState(false)
  const [loiTemplate, setLoiTemplate] = React.useState("standard")
  const [loiFile, setLoiFile] = React.useState<File | null>(null)
  const [loiPage, setLoiPage] = React.useState<{ data: LoiData; finish: () => void } | null>(null)
  const fileInput = React.useRef<HTMLInputElement>(null)

  const ti = Math.min(active, v.terms.length - 1)
  const cur = React.useMemo(() => currentOf(v, ti), [v, ti])

  const setField = <K extends keyof ProposalValues>(key: K, value: ProposalValues[K]) => setV(prev => ({ ...prev, [key]: value }))
  const set = <K extends keyof CurrentValues>(key: K, value: CurrentValues[K]) =>
    setV(prev => (TERM_KEYS.has(key as string)
      ? { ...prev, terms: prev.terms.map((t, i) => (i === ti ? { ...t, [key]: value } : t)) }
      : { ...prev, [key]: value }))
  const editTerm = (fn: (t: TermValues) => TermValues) => setV(prev => ({ ...prev, terms: prev.terms.map((t, i) => (i === ti ? fn(t) : t)) }))
  const patch = <K extends ListKey>(key: K, id: number, change: Partial<CurrentValues[K][number]>) =>
    editTerm(t => ({ ...t, [key]: (t[key] as unknown as { id: number }[]).map(r => (r.id === id ? { ...r, ...change } : r)) }))
  const add = <K extends ListKey>(key: K, row: CurrentValues[K][number]) => editTerm(t => ({ ...t, [key]: [...(t[key] as unknown[]), row] }))
  const remove = (key: ListKey, id: number) => editTerm(t => ({ ...t, [key]: (t[key] as unknown as { id: number }[]).filter(r => r.id !== id) }))
  const addEntry = (list: EntryListKey, row: EntryRow) => setV(prev => ({ ...prev, [list]: [...prev[list], row] }))
  const patchEntry = (list: EntryListKey, id: number, change: Partial<EntryRow>) => setV(prev => ({ ...prev, [list]: prev[list].map(r => (r.id === id ? { ...r, ...change } : r)) }))
  const removeEntry = (list: EntryListKey, id: number) => setV(prev => ({ ...prev, [list]: prev[list].filter(r => r.id !== id) }))

  const addTerm = (copy: boolean) => {
    if (v.terms.length >= MAX_TERMS) return
    const from = v.terms[ti]
    const next: TermValues = copy
      ? reid(structuredClone(from))
      : { ...blankTerm(), currency: from.currency, areaUnit: from.areaUnit, spaces: from.spaces, rentableArea: from.rentableArea, commencementDate: from.commencementDate, expenseGrowth: from.expenseGrowth }
    setV(prev => ({ ...prev, terms: [...prev.terms, next] }))
    setActive(v.terms.length)
    setTab("terms")
  }
  const removeTerm = () => {
    if (v.terms.length <= 1) return
    setV(prev => ({ ...prev, terms: prev.terms.filter((_, i) => i !== ti) }))
    setActive(Math.max(0, ti - 1))
    toast.success(`Term ${ti + 1} removed`)
  }

  // Proposal AI marks.
  const aiNow = React.useMemo(() => aiSnapshot(v), [v])
  const isAi = (key: string) => aiFilled !== null && (key === "label" || key === "notes" ? key : `${ti}:${key}`) in aiFilled.values
  React.useEffect(() => {
    if (!aiFilled) return
    const remaining = Object.fromEntries(Object.entries(aiFilled.values).filter(([k, val]) => aiNow[k] === val))
    if (Object.keys(remaining).length !== Object.keys(aiFilled.values).length) {
      setAiFilled(Object.keys(remaining).length ? { ...aiFilled, values: remaining, fields: aiFilled.fields.filter(f => `${f.key === "label" || f.key === "notes" ? "" : `${f.term}:`}${f.key}` in remaining) } : null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiNow])

  // Checks and numbers.
  const validation = React.useMemo(() => validateProposal(v), [v])
  const visible = React.useMemo(() => validation.issues.filter(i => i.kind === "invalid" || attempted), [validation, attempted])
  const countBy = (pred: (i: Issue) => boolean) => visible.filter(pred).length
  const errorMap = React.useMemo(() => {
    const m: Record<string, string[]> = {}
    for (const i of visible) {
      if (i.tab === "terms" && i.term !== ti) continue
      ;(m[i.key] ??= []).push(i.message)
    }
    return m
  }, [visible, ti])

  const areas = v.terms.map(t => pos(t.rentableArea))
  const terms = v.terms.map(t => Math.round(pos(t.term)))
  const discountRate = Number.isFinite(num(v.discountRate)) ? num(v.discountRate) : 7
  const builtAll = React.useMemo(() => v.terms.map((t, i) => {
    const area = pos(t.rentableArea), term = Math.round(pos(t.term))
    return !isObligationTerm(t) && area && term && pos(t.baseRents[0]?.rent ?? "") ? buildBudget(currentOf(v, i), area, term, discountRate) : null
  }), [v, discountRate])
  const resultsAll = React.useMemo(() => builtAll.map(b => (b ? calculateCashFlow(b.cashFlow) : null)), [builtAll])
  const built = builtAll[ti] ?? null
  const result = resultsAll[ti] ?? null
  const area = areas[ti] ?? 0
  const term = terms[ti] ?? 0
  const sym = currencySymbol(cur.currency)
  const au = cur.areaUnit

  // The headline terms of the selected term, for the KPIs that come from the shared field helper.
  const roundLike = React.useMemo<RoundLike | null>(() => {
    if (!built) return null
    const esc = built.lineItems.rentEscalations[0]
    const ti$ = built.lineItems.tenantImprovements.reduce((s, t) => s + (t.allowanceUnit === "rsf" ? t.allowance : area ? t.allowance / area : 0), 0)
    return {
      label: v.label, date: isoDate(v.enteredDate), rent: built.lineItems.baseRents[0].rent, ti: ti$, freeRent: built.lineItems.freeRents.reduce((s, f) => s + f.duration, 0), term,
      escalation: esc ? (esc.escalationType === "percentage" ? `${esc.escalation}% ${esc.recurrenceInterval ? "fixed" : "one time"}` : `$${esc.escalation} bump`) : "None", options: optionsSummary(v),
    }
  }, [built, v, term, area])
  const breakMonth = React.useMemo(() => {
    const brk = v.options.find(o => o.kind === "break" && fromIso(o.values.breakOn))
    const start = cur.commencementDate
    const d = brk ? fromIso(brk.values.breakOn) : null
    if (!d || !start) return null
    return (d.getFullYear() - start.getFullYear()) * 12 + (d.getMonth() - start.getMonth())
  }, [v.options, cur.commencementDate])
  const ner = React.useMemo(() => (built && result ? { toTermination: breakMonth ? nerToTermination(built.cashFlow, breakMonth) : null, withDowntime: nerWithDowntime(result.ner, term, pos(cur.downtime)) } : { toTermination: null, withDowntime: null }), [built, result, breakMonth, term, cur.downtime])

  /* ------------------------------ Proposal AI ------------------------------ */

  function applyExtraction(file: File, mode: "replace" | "fill") {
    const prev = vRef.current
    const scenarios = extractScenarios(deal, file.name)
    const label = prev.label || file.name.replace(/\.[^.]+$/, "")
    const notes = prev.notes || `Terms read from ${file.name}. Review each field before saving.`
    const read = scenarios.map((s, i) => {
      const base = prev.terms[i] ?? { ...blankTerm(), currency: prev.terms[0].currency, areaUnit: prev.terms[0].areaUnit, spaces: prev.terms[0].spaces, rentableArea: prev.terms[0].rentableArea }
      const filled = scenarioTerm(s, base, COMMENCEMENT)
      return mode === "fill" && prev.terms[i] ? mergeEmpty(prev.terms[i], filled) : filled
    })
    const next: FormValues = { ...prev, label, notes, terms: [...read, ...prev.terms.slice(read.length)] }
    const before = aiSnapshot(prev)
    const after = aiSnapshot(next)
    const values = Object.fromEntries(Object.entries(after).filter(([k, val]) => val && val !== before[k] && (k === "label" || k === "notes" || Number(k.split(":")[0]) < read.length)))
    const fields: AiField[] = Object.entries(values).map(([k, val]) => {
      const [a, b] = k.includes(":") ? k.split(":") : [null, k]
      return { key: b, label: AI_LABELS[b] ?? b, value: b === "baseRent" ? `${currencySymbol(next.terms[Number(a)].currency)}${val}` : b === "ti" ? `${val}/${next.terms[Number(a)].areaUnit}` : b === "term" || b === "freeRent" ? `${val} mo` : b === "escalation" ? `${val}%` : b === "commencementDate" ? longDate(new Date(val)) : val, term: a === null ? 0 : Number(a) }
    })
    setV(next)
    setAiFilled({ file: file.name, values, fields, scenarios: read.length })
    setLoiFile(file)
    setActive(0)
    setReading(null)
    setTab("terms")
    toast.success(read.length > 1 ? `Proposal AI found ${read.length} scenarios` : "Proposal AI filled in the terms it found", { description: "Review each field before you save." })
  }

  function readDocument(file: File) {
    if (vRef.current.terms.some(hasTerms)) { setPendingFile(file); return }
    startReading(file, "replace")
  }
  function startReading(file: File, mode: "replace" | "fill") {
    setPendingFile(null)
    setReading(file.name)
    window.setTimeout(() => applyExtraction(file, mode), 1400)
  }

  const readStarted = React.useRef(false)
  React.useEffect(() => {
    if (initialFile && !editing && !readStarted.current) { readStarted.current = true; readDocument(initialFile) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* -------------------------------- Defaults -------------------------------- */

  const defaults = loadDefaults(v.asset)
  const [defaultsTick, setDefaultsTick] = React.useState(0)
  void defaultsTick
  function saveAsDefaults() {
    saveDefaults(v.asset, { leaseStructure: v.leaseStructure, discountRate: v.discountRate, expenseGrowth: v.terms[0].expenseGrowth, currency: v.terms[0].currency, areaUnit: v.terms[0].areaUnit })
    setDefaultsTick(x => x + 1)
    toast.success("Defaults saved", { description: `New proposals for ${v.asset} start from these settings.` })
  }
  function applyDefaults() {
    if (!defaults) return
    setV(prev => ({ ...prev, leaseStructure: defaults.leaseStructure, discountRate: defaults.discountRate, terms: prev.terms.map(t => ({ ...t, currency: defaults.currency, areaUnit: defaults.areaUnit, expenseGrowth: defaults.expenseGrowth })) }))
    toast.success("Defaults applied")
  }

  /* --------------------------------- Saving --------------------------------- */

  function jumpTo(issue: Issue) {
    setTab(issue.tab)
    if (issue.term !== undefined) setActive(issue.term)
  }

  /** The proposal as the rest of the app sees it, or null when something still needs fixing. */
  function prepare(): ProposalFormResult | null {
    if (validation.issues.length) {
      setAttempted(true)
      jumpTo(validation.issues[0])
      toast.error(`Fix ${validation.issues.length} ${validation.issues.length === 1 ? "issue" : "issues"} before saving`)
      return null
    }
    const p = primaryIndex(v)
    const b = builtAll[p], r = resultsAll[p]
    if (!b || !r) { setAttempted(true); toast.error("Add the base rent for the first term"); return null }
    const first = b.lineItems.baseRents[0]
    const esc = b.lineItems.rentEscalations[0]
    const a = areas[p]
    const tiTotal = b.lineItems.tenantImprovements.reduce((sum, t) => sum + (t.allowanceUnit === "rsf" ? t.allowance : a ? t.allowance / a : 0), 0)
    const override = num(v.nerOverride)
    return {
      label: v.label.trim(),
      party: PARTY_FROM_TYPE[v.proposalType],
      date: isoDate(v.enteredDate),
      rent: first.rent,
      ti: Math.round(tiTotal * 100) / 100,
      freeRent: b.lineItems.freeRents.reduce((sum, f) => sum + f.duration, 0),
      term: terms[p],
      escalation: esc ? (esc.escalationType === "percentage" ? `${esc.escalation}% ${esc.recurrenceInterval ? "fixed" : "one time"}` : `$${esc.escalation} bump`) : "None",
      options: optionsSummary(v),
      notes: v.notes.trim(),
      ner: Math.round((Number.isFinite(override) && v.nerOverride.trim() ? override : r.ner) * 100) / 100,
    }
  }
  function commit(res: ProposalFormResult) {
    if (round && round.label !== res.label) removeSnapshot(deal.id, round.label)
    saveSnapshot(deal.id, res.label, v)
    onSave(res)
  }
  const save = () => { const res = prepare(); if (res) commit(res) }

  const loiData = React.useMemo<LoiData>(() => {
    const p = primaryIndex(v)
    const t = v.terms[p]
    const b = builtAll[p]
    const s = currencySymbol(t.currency)
    const units = t.areaUnit
    const deposit = v.risks.find(r => r.kind === "security_deposit")
    const months = Math.round(pos(t.term))
    return {
      proposal: v.label, tenant: deal.tenant, asset: v.asset || deal.asset,
      spaces: t.spaces.join(", "), size: `${pos(t.rentableArea).toLocaleString()} ${units}`,
      date: longDate(v.enteredDate), leaseType: labelOf(LEASE_TYPES, v.leaseStructure),
      commencement: t.commencementDate ? longDate(t.commencementDate) : "—",
      term: months ? `${months} months` : "—",
      rentRows: (b?.lineItems.baseRents ?? []).map(r => ({ range: `Months ${r.beginIn} to ${r.beginIn + r.duration - 1}`, rent: `${s}${r.rent.toFixed(2)}/${units}/yr` })),
      escalations: (b?.lineItems.rentEscalations ?? []).map(e => e.note).join("; "),
      freeRent: (b?.lineItems.freeRents ?? []).reduce((x, f) => x + f.duration, 0) ? `${(b?.lineItems.freeRents ?? []).reduce((x, f) => x + f.duration, 0)} months` : "None",
      allowance: (b?.lineItems.tenantImprovements ?? []).length ? (b?.lineItems.tenantImprovements ?? []).map(x => (x.allowanceUnit === "rsf" ? `${s}${x.allowance}/${units}` : `${s}${x.allowance.toLocaleString()}`)).join(", ") : "None",
      expenses: t.expenses.filter(e => e.type).map(e => `${e.type}: ${labelOf(RECOVERY_METHODS, e.recoveryMethod).toLowerCase()}`).join("; ") || labelOf(LEASE_TYPES, v.leaseStructure),
      options: optionsSummary(v),
      deposit: deposit ? `Security deposit of ${s}${pos(deposit.values.amount ?? "").toLocaleString()}` : "No security deposit proposed",
      commissions: t.commissions.length ? t.commissions.map(c => `${c.repType === "landlord" ? "Landlord" : "Tenant"} broker${c.broker ? ` ${c.broker}` : ""}`).join("; ") : "Not specified",
      notes: v.notes.trim(),
    }
  }, [v, builtAll, deal])

  function generateLoi() {
    const res = prepare()
    if (!res) { setLoiOpen(false); return }
    // The page this form sits on closes once the proposal is saved, so the proposal is kept now and handed over when the letter is closed.
    saveSnapshot(deal.id, res.label, v)
    setLoiOpen(false)
    setLoiPage({ data: loiData, finish: () => commit(res) })
  }

  /* --------------------------------- Layout --------------------------------- */

  const spaceOptions = React.useMemo<SpaceOption[]>(() => {
    const list = BASE_SPACES.filter(s => s.asset === deal.asset && s.status !== "Archived").map(s => ({ value: s.space, label: s.space, sf: s.sf }))
    return deal.space && !list.some(s => s.value === deal.space) ? [{ value: deal.space, label: deal.space, sf: deal.sf }, ...list] : list
  }, [deal])
  const termTabs = v.terms.map((t, i) => ({ key: String(i), label: termLabel(t, i), errors: countBy(x => x.tab === "terms" && x.term === i) }))
  const tabCount = (t: Issue["tab"]) => countBy(x => x.tab === t)
  const countBadge = (n: number) => (n > 0 ? <Badge variant="destructive" size="sm" className="ml-1 min-w-4 font-bold">{n}</Badge> : null)

  return (
    <SymbolContext.Provider value={sym}>
      <FormErrorsContext.Provider value={errorMap}>
        <div className="flex flex-1 flex-col gap-4">
          <div className="flex items-center gap-4 py-3">
            <div className="flex shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary w-12 h-12 sm:w-16 sm:h-16" aria-hidden="true">
              <FileText className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="eyebrow text-xs text-muted-foreground">{deal.tenant}</p>
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-medium text-foreground leading-tight">{editing ? `Edit ${round!.label}` : "Add proposal"}</h1>
              {(reading || queueLabel) && <p className="text-sm text-muted-foreground">{reading ? `Reading ${reading}${queueLabel ? `. ${queueLabel}` : ""}` : queueLabel}</p>}
            </div>
            <Button variant="outline" className="shrink-0" disabled={Boolean(reading)} onClick={() => fileInput.current?.click()}><Sparkle />Read a document</Button>
            <Input ref={fileInput} type="file" className="hidden" accept=".pdf,.doc,.docx,image/*" aria-label="Document for Proposal AI" onChange={e => { const f = e.target.files?.[0]; if (f) readDocument(f); e.target.value = "" }} />
            <Button variant="ghost" size="icon" className="shrink-0" aria-label="Close and go back" onClick={onClose}><X /></Button>
          </div>

          <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:flex-1">
            <div className={cn(cardBase, "@container lg:grow-4 lg:basis-0 min-w-0 w-full")}>
              {visible.length > 0 && (
                <Alert variant="destructive" className="mb-4">
                  <AlertTitle>{visible.length} {visible.length === 1 ? "issue needs" : "issues need"} fixing before you can save</AlertTitle>
                  <AlertDescription>
                    <ul className="mt-1 flex flex-col gap-0.5">
                      {visible.slice(0, 8).map(i => (
                        <li key={i.id}><button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => jumpTo(i)}>{i.message}</button></li>
                      ))}
                      {visible.length > 8 && <li>and {visible.length - 8} more</li>}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
              {validation.warnings.length > 0 && (
                <Alert className="mb-4">
                  <AlertTitle>Check the lease type</AlertTitle>
                  <AlertDescription><ul className="mt-1 flex flex-col gap-0.5">{validation.warnings.map(w => <li key={w.id}>{w.message}</li>)}</ul></AlertDescription>
                </Alert>
              )}
              <Tabs value={tab} onValueChange={t => setTab(t as string)} className="w-full">
                <TabsList variant="line" className="mb-4 max-w-full overflow-x-auto justify-start">
                  <TabsTrigger value="info">Info{countBadge(tabCount("info"))}</TabsTrigger>
                  <TabsTrigger value="terms">Terms{countBadge(tabCount("terms"))}</TabsTrigger>
                  <TabsTrigger value="options">Options and more{countBadge(tabCount("options"))}</TabsTrigger>
                </TabsList>
                <p className="mb-4 text-xs text-muted-foreground"><span className="text-destructive">*</span> Required information</p>
                {aiFilled && <AiSummary file={aiFilled.file} fields={aiFilled.fields} scenarios={aiFilled.scenarios} onReviewed={() => setAiFilled(null)} />}

                <TabsContent value="info" className="flex flex-col gap-4">
                  <FormSection title="Proposal info">
                    <Row label="Proposal name" required htmlFor="b-label" ai={isAi("label")} errorKey="label"><Input id="b-label" value={v.label} onChange={e => setField("label", e.target.value)} /></Row>
                    <Row label="Proposal type"><Choice label="Proposal type" items={PROPOSAL_TYPES} value={v.proposalType} onChange={x => setField("proposalType", x as ProposalType)} /></Row>
                    <Row label="Proposal date" required><DatePick label="Proposal date" value={v.enteredDate} onChange={d => d && setField("enteredDate", d)} /></Row>
                    <Row label="Lease type"><Choice label="Lease type" items={LEASE_TYPES} value={v.leaseStructure} onChange={x => setField("leaseStructure", x as LeaseStructure)} /></Row>
                    <Row label="Discount rate" htmlFor="b-discount" hint="NPV uses 7% when empty." errorKey="discountRate"><Unit id="b-discount" unit="%" value={v.discountRate} onChange={x => setField("discountRate", x)} /></Row>
                    <Row label="Execution date" hint="Can be estimated"><DatePick label="Execution date" value={v.executionDate} onChange={d => setField("executionDate", d ?? null)} /></Row>
                  </FormSection>
                  <FormSection title="Property defaults" defaultOpen={false}>
                    <p className="text-sm text-muted-foreground">
                      {defaults
                        ? `New proposals for ${v.asset} start with a ${labelOf(LEASE_TYPES, defaults.leaseStructure).toLowerCase()} lease, a ${defaults.discountRate || "7"}% discount rate, ${defaults.expenseGrowth || "0"}% expense growth, ${currencySymbol(defaults.currency)} and ${defaults.areaUnit}.`
                        : `No defaults are saved for ${v.asset}. Save the lease type, discount rate, expense growth, currency and area unit from this proposal to start new ones from them.`}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={saveAsDefaults}>Save as property defaults</Button>
                      {defaults && <Button variant="outline" size="sm" onClick={applyDefaults}>Apply defaults to this proposal</Button>}
                      {defaults && <Button variant="ghost" size="sm" onClick={() => { clearDefaults(v.asset); setDefaultsTick(x => x + 1) }}>Clear defaults</Button>}
                    </div>
                  </FormSection>
                  <div className="flex justify-end"><Button variant="outline" onClick={() => setTab("terms")}>Next: terms</Button></div>
                </TabsContent>

                <TabsContent value="terms" className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tabs value={String(ti)} onValueChange={x => setActive(Number(x))} className="min-w-0 flex-1">
                      <TabsList variant="line" className="max-w-full overflow-x-auto justify-start" aria-label="Terms">
                        {termTabs.map(t => <TabsTrigger key={t.key} value={t.key}>{t.label}{countBadge(t.errors)}</TabsTrigger>)}
                      </TabsList>
                    </Tabs>
                    <Button variant="outline" size="sm" disabled={v.terms.length >= MAX_TERMS} onClick={() => addTerm(false)}><Plus />Add term</Button>
                    <Button variant="outline" size="sm" disabled={v.terms.length >= MAX_TERMS} onClick={() => addTerm(true)}><Copy />Duplicate</Button>
                    <Button variant="ghost" size="sm" disabled={v.terms.length <= 1} onClick={removeTerm}><Trash2 />Delete term</Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {v.terms.length} of {MAX_TERMS} terms. {v.terms.length > 1 ? `The proposal cards and the deal use term ${primaryIndex(v) + 1}.` : "Add a term to compare another lease length or rent in the same proposal."}
                  </p>
                  <TermEditor key={ti} v={cur} term={term} assets={[deal.asset]} spaceOptions={spaceOptions} set={set} patch={patch} add={add} remove={remove} isAi={isAi} />
                  <div className="flex justify-end"><Button variant="outline" onClick={() => setTab("options")}>Next: options and more</Button></div>
                </TabsContent>

                <TabsContent value="options">
                  <OptionsTab v={v} setField={setField} addEntry={addEntry} patchEntry={patchEntry} removeEntry={removeEntry} notesAi={isAi("notes")} />
                </TabsContent>
              </Tabs>
            </div>

            <div className="@container lg:grow-5 lg:basis-0 min-w-0 w-full flex flex-col gap-4">
              <Tabs value={rightTab} onValueChange={x => setRightTab(x as string)} className="flex flex-1 flex-col gap-4">
                <TabsList variant="line" className="justify-start">
                  <TabsTrigger value="analysis">Metrics and cash flow</TabsTrigger>
                  <TabsTrigger value="loi">Uploaded LOI{loiFile && <Badge variant="secondary" size="sm" className="ml-1">1</Badge>}</TabsTrigger>
                </TabsList>
                <TabsContent value="analysis" className="flex flex-col gap-4 lg:flex-1">
                  <MetricsPanel
                    result={result} deal={deal} term={term} area={area} discountRate={discountRate} sym={sym} au={au} round={roundLike} prior={priorLease}
                    appraisalRent={appraisalRent} nerOverride={v.nerOverride} onNerOverride={x => setField("nerOverride", x)}
                    nerToTermination={ner.toTermination} nerWithDowntime={ner.withDowntime} termLabel={v.terms.length > 1 ? termLabel(v.terms[ti], ti) : "One term"}
                  />
                  <NetCashFlowCard result={result} area={area} sym={sym} />
                </TabsContent>
                <TabsContent value="loi" className="flex flex-col lg:flex-1">
                  <UploadedLoiPanel file={loiFile} onFile={setLoiFile} />
                </TabsContent>
              </Tabs>
            </div>
          </div>

          {/* Always-visible actions. Spans the page edge to edge, flush with the bottom of the scroll area. */}
          <div className="sticky -bottom-4 z-10 -mx-4 -mb-4 md:-mx-6 flex items-center gap-3 border-t border-border bg-card px-4 py-3 md:px-6">
            {visible.length > 0 && <p className="text-sm text-destructive">{visible.length} {visible.length === 1 ? "issue" : "issues"} to fix</p>}
            <div className="flex-1" />
            <Button variant="outline" size="lg" className="shrink-0" onClick={onClose}>Cancel</Button>
            <Button variant="outline" size="lg" className="shrink-0" onClick={() => setLoiOpen(true)}>Preview LOI</Button>
            <Button variant="outline" size="lg" className="shrink-0" onClick={generateLoi}>Save and generate LOI</Button>
            <Button size="lg" className="shrink-0" onClick={save}>Save</Button>
          </div>

          <LoiDialog open={loiOpen} onOpenChange={setLoiOpen} data={loiData} templateId={loiTemplate} onTemplate={setLoiTemplate} canGenerate onGenerate={generateLoi} />
          {loiPage && <LoiPrintPage data={loiPage.data} templateId={loiTemplate} onClose={() => { const done = loiPage.finish; setLoiPage(null); done() }} />}
          <OverwriteDialog
            open={pendingFile !== null} file={pendingFile?.name ?? ""}
            onReplace={() => pendingFile && startReading(pendingFile, "replace")} onFillEmpty={() => pendingFile && startReading(pendingFile, "fill")} onCancel={() => setPendingFile(null)}
          />
        </div>
      </FormErrorsContext.Provider>
    </SymbolContext.Provider>
  )
}

