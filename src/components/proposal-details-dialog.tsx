import * as React from "react"
import { toast } from "sonner"
import { ChevronDown, Download, Pencil, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { downloadCsv } from "@/lib/export-csv"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { calculateCashFlow } from "@/lib/budget-profile-data"
import { buildBudget, nerToTermination, nerWithDowntime } from "@/lib/proposal-form-build"
import {
  LEASE_INFO_KINDS, LEASE_TYPES, OBLIGATION_TYPES, OPTION_KINDS, RECOVERY_METHODS, RISK_KINDS, addMonths as addMo, currencySymbol, currentOf, fromIso, isObligationTerm,
  kindOf, labelOf, loadSnapshot, optionsSummary, pos, primaryIndex, removeSnapshot, termLabel as formTermLabel, type EntryRow, type EntryKind,
} from "@/lib/proposal-form-model"
import { computeFields, type FieldValue } from "@/lib/proposal-fields"
import { PrintablePage } from "@/components/proposal-form-print"
import { dealMeta } from "@/lib/deals-meta"
import { roundToInput } from "@/components/deal-cashflow-page"
import type { ApprovalRequest, ApprovalRight } from "@/components/deal-approval"
import type { Deal } from "@/components/deals-page"

// Proposal details modal. Sections and order follow the legacy proposal details
// (layouts/proposal-details: SingleTermProposalDetails and its sections).

export interface DetailsRound {
  label: string
  party: string
  date: string
  rent: number
  ti: number
  freeRent: number
  term: number
  escalation: string
  options: string
}

const PARTY_LABEL: Record<string, string> = {
  landlord: "Landlord", tenant: "Tenant", agreed: "Agreed", prior: "Budget", comp: "Market comp", "prior-lease": "Prior lease", appraisal: "Appraisal", lease: "Lease", requirement: "Requirement",
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const COMMENCEMENT = new Date(2027, 0, 1)
const DISCOUNT = 8

const usd = (n: number) => {
  const r = Math.round(n)
  return r < 0 ? `($${Math.abs(r).toLocaleString()})` : `$${(r === 0 ? 0 : r).toLocaleString()}`
}
const longDate = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
const addMonths = (d: Date, m: number) => new Date(d.getFullYear(), d.getMonth() + m, d.getDate())
const termLabel = (months: number) => `${Math.floor(months / 12)} yr${months % 12 ? ` ${months % 12} mo` : ""}`
function entered(d: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return d
  const [y, m, day] = d.split("-").map(Number)
  return `${MONTHS[m - 1]} ${day}, ${y}`
}

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-2", className)}>
      <h3 className="border-b border-border pb-2 text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  )
}

function Rows({ rows }: { rows: { label: string; value: React.ReactNode }[] }) {
  return (
    <dl className="flex flex-col divide-y divide-border/60">
      {rows.map(r => (
        <div key={r.label} className="flex items-baseline justify-between gap-4 py-2 first:pt-0 last:pb-0">
          <dt className="text-sm text-muted-foreground">{r.label}</dt>
          <dd className="text-right text-sm font-medium tabular-nums text-foreground">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-muted-foreground">{children}</p>

/** The entries of a list as rows: the kind, then its filled in fields. */
function entryRows(kinds: EntryKind[], items: EntryRow[], sym: string): { label: string; value: React.ReactNode }[] {
  return items.map(e => {
    const k = kindOf(kinds, e.kind)
    const parts = k.fields.map(f => {
      const raw = e.values[f.key]
      if (!raw) return null
      const shown = f.type === "date" && fromIso(raw) ? longDate(fromIso(raw)!) : f.type === "money" ? `${sym}${pos(raw).toLocaleString()}${f.unit ? ` ${f.unit}` : ""}` : `${raw}${f.unit ? ` ${f.unit}` : ""}`
      return `${f.label.toLowerCase()}: ${shown}`
    }).filter(Boolean)
    return { label: k.label, value: [...parts, e.description].filter(Boolean).join("; ") || "No details" }
  })
}

const fieldNum = (v: FieldValue | undefined) => (v && "num" in v ? v.num : null)

export function ProposalDetailsDialog({ open, onOpenChange, deal, round, approval, rights, tasks, onEdit, onDelete }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  deal: Deal
  round: DetailsRound
  approval: ApprovalRequest | null
  rights: ApprovalRight[]
  tasks: { label: string; done: boolean }[]
  onEdit?: () => void
  /** When given, the dialog offers to delete the proposal and calls this once it is confirmed. */
  onDelete?: () => void
}) {
  const meta = dealMeta(deal)
  const locked = approval?.status === "pending" || approval?.status === "approved"
  // The full form of this proposal, when it was saved from the proposal form.
  const snap = React.useMemo(() => loadSnapshot(deal.id, round.label), [deal.id, round.label])
  const [termIdx, setTermIdx] = React.useState(() => (snap ? primaryIndex(snap) : 0))
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  const [printing, setPrinting] = React.useState(false)
  const idx = snap ? Math.min(termIdx, snap.terms.length - 1) : 0
  const cv = snap ? currentOf(snap, idx) : null
  const area = cv && pos(cv.rentableArea) ? pos(cv.rentableArea) : deal.sf
  const termMonths = cv && pos(cv.term) ? Math.round(pos(cv.term)) : round.term
  const discount = snap && snap.discountRate.trim() && Number.isFinite(Number(snap.discountRate)) ? Number(snap.discountRate) : DISCOUNT
  const sym = cv ? currencySymbol(cv.currency) : "$"
  const au = cv?.areaUnit ?? "sf"
  const usdS = (n: number) => { const r = Math.round(n); return r < 0 ? `(${sym}${Math.abs(r).toLocaleString()})` : `${sym}${(r === 0 ? 0 : r).toLocaleString()}` }
  const usd2S = (n: number) => `${sym}${(Math.round(n * 100) / 100).toFixed(2)}`

  const built = React.useMemo(() => (cv && !isObligationTerm(cv) && pos(cv.baseRents[0]?.rent ?? "") && termMonths ? buildBudget(cv, area, termMonths, discount) : null), [cv, area, termMonths, discount])
  const result = React.useMemo(() => (built ? calculateCashFlow(built.cashFlow) : calculateCashFlow(roundToInput(round, deal.sf))), [built, round, deal.sf])
  const yrs = termMonths / 12
  const esc = parseFloat(round.escalation) || 0
  const commencement = cv?.commencementDate ?? COMMENCEMENT

  // Rent schedule: one row per lease year. From the saved form it follows every rent step and escalation. Otherwise rent steps up by the escalation.
  const schedule = React.useMemo(() => {
    const rows: { range: string; period: string; psf: number; monthly: number; annual: number }[] = []
    for (let y = 1; y <= Math.ceil(yrs); y++) {
      const startMo = (y - 1) * 12 + 1
      const endMo = Math.min(y * 12, termMonths)
      const months = endMo - startMo + 1
      const annual = built ? (result.years[y - 1]?.baseRent ?? 0) : (round.rent * Math.pow(1 + esc / 100, y - 1) * area * months) / 12
      const psf = area && months ? (annual / area) * (12 / months) : 0
      const s = addMo(commencement, startMo - 1)
      const e = addMo(commencement, endMo)
      e.setDate(e.getDate() - 1)
      rows.push({ range: `${startMo} to ${endMo}`, period: `${longDate(s)} to ${longDate(e)}`, psf, monthly: annual / months, annual })
    }
    return rows
  }, [yrs, termMonths, round.rent, esc, area, built, result, commencement])

  const totalBase = schedule.reduce((x, r) => x + r.annual, 0)
  const avgPsf = totalBase / area / yrs
  const concessions = result.totals.concessions
  const override = snap && snap.nerOverride.trim() && Number.isFinite(Number(snap.nerOverride)) ? Number(snap.nerOverride) : null
  const ner = override ?? result.ner
  const budget = deal.budgetNer
  const vsBudget = budget > 0 ? ((ner - budget) / budget) * 100 : null
  const capital = built ? Math.abs(result.totals.concessions) : round.ti * deal.sf
  const assetPct = Math.min(99, deal.sf / 12000)
  const fields = React.useMemo(() => computeFields({ ...round, term: termMonths }, { sf: area, dealType: deal.dealType, space: deal.space, budgetNer: deal.budgetNer }), [round, termMonths, area, deal])
  const breakOpt = snap?.options.find(o => o.kind === "break" && fromIso(o.values.breakOn))
  const breakMonth = breakOpt && cv?.commencementDate ? (fromIso(breakOpt.values.breakOn)!.getFullYear() - cv.commencementDate.getFullYear()) * 12 + (fromIso(breakOpt.values.breakOn)!.getMonth() - cv.commencementDate.getMonth()) : null
  const nerTerm = built && breakMonth ? nerToTermination(built.cashFlow, breakMonth) : null
  const nerDown = cv ? nerWithDowntime(result.ner, termMonths, pos(cv.downtime)) : null
  const dash = "—"

  const exportExcel = () => {
    downloadCsv(`proposal-details-${deal.id}.csv`, ["Months", "Period", "Rent per sf per year", "Monthly rent", "Annual rent"],
      schedule.map(r => [r.range, r.period, r.psf.toFixed(2), r.monthly.toFixed(2), r.annual.toFixed(2)]))
    toast.success("Proposal details downloaded", { description: "The rent schedule is in the Excel file." })
  }

  const expenseRows = cv && cv.expenses.length
    ? cv.expenses.map(e => ({ label: e.type || "Expense", value: `${labelOf(RECOVERY_METHODS, e.recoveryMethod)}${e.amount ? `, ${usd2S(pos(e.amount) * (e.period === "rsf/month" ? 12 : 1))}/${au}/yr` : ""}${e.description ? `. ${e.description}` : ""}` }))
    : snap ? [] : [
      { label: "Operating expenses", value: "Net, $14.00/sf recovered" },
      { label: "Real estate taxes", value: "Net, $6.00/sf recovered" },
      { label: "Expense growth rate", value: "3.0% per year" },
    ]
  const tiRows = cv ? cv.costs.filter(c => c.type === "tenant_improvement") : []
  const biRows = cv ? cv.costs.filter(c => c.type === "building_improvement") : []
  const landlordComm = cv?.commissions.find(c => c.repType === "landlord")
  const tenantComm = cv?.commissions.find(c => c.repType === "tenant_rep")
  const commText = (c: NonNullable<typeof landlordComm>) => (c.structure === "%" ? `${c.periods.map(p => `${p.amount || 0}%`).join(", ")} of ${c.netOrGross === "gross" ? "rent and recoveries" : "base rent"}` : `${c.amount} ${labelOf([{ value: "months", label: "base rent months" }, { value: "total", label: "total" }, { value: "rsf", label: `per ${au}` }, { value: "rsf/year", label: `per ${au} per year` }], c.structure as "months")}`)

  const body = (
    <>
      <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2">
        <Section title="Tenant">
          <Rows rows={[
            { label: "Tenant", value: deal.tenant },
            { label: "Parent company", value: "Not set" },
            { label: "Industry", value: meta.industry },
            { label: "Deal stage", value: deal.stage },
            { label: "Tenant rep", value: deal.contact ?? "Not set" },
            { label: "Current address", value: meta.city },
          ]} />
        </Section>
        <Section title="Properties">
          <Rows rows={[
            { label: "Asset", value: deal.asset },
            { label: "City", value: meta.city },
            { label: "Floor and space", value: cv && cv.spaces.length ? cv.spaces.join(", ") : [deal.floor, deal.space].filter(Boolean).join(", ") || "Not set" },
            { label: "Size", value: `${area.toLocaleString()} ${au}` },
          ]} />
        </Section>

        <Section title="Proposal info">
          <Rows rows={[
            { label: "Label", value: round.label },
            { label: "Proposal type", value: PARTY_LABEL[round.party] ?? round.party },
            { label: "Entered date", value: entered(round.date) },
            { label: "Execution date", value: snap?.executionDate ? longDate(snap.executionDate) : "Not set" },
            { label: "Lease type", value: snap ? labelOf(LEASE_TYPES, snap.leaseStructure) : "Full service" },
            { label: "Discount rate", value: `${discount}%` },
            ...(cv ? [{ label: "Currency", value: cv.currency }] : []),
          ]} />
        </Section>
        <Section title="Overview">
          <Rows rows={[
            { label: "Rentable area", value: `${area.toLocaleString()} ${au}` },
            { label: "Percent of total asset size", value: `${assetPct.toFixed(1)}%` },
            ...(cv ? [{ label: "Term type", value: cv.termType }] : []),
            { label: "Term", value: termLabel(termMonths) },
            { label: "Commencement date", value: longDate(commencement) },
            { label: "Rent commencement date", value: longDate(cv?.rentCommencementDate ?? addMonths(commencement, round.freeRent)) },
            { label: "Expiration date", value: longDate(addMonths(commencement, termMonths)) },
            ...(cv?.lockInEndDate ? [{ label: "Lock-in end", value: longDate(cv.lockInEndDate) }] : []),
            { label: "Downtime", value: cv && pos(cv.downtime) ? `${pos(cv.downtime)} mo` : "0 mo" },
            { label: "Renewal options", value: snap ? optionsSummary(snap) : round.options },
          ]} />
        </Section>

        <Section title="Income">
          <Rows rows={[
            { label: "Base rent", value: `${usd2S(round.rent)}/${au}/yr` },
            { label: "Escalations", value: round.escalation },
            { label: "Year one base rent", value: usdS(schedule[0]?.annual ?? 0) },
            { label: "Average base rent", value: `${usd2S(avgPsf)}/${au}/yr` },
            { label: "Percentage rent", value: cv && cv.percentageRents.length ? cv.percentageRents.map(p => `${p.rate}% over ${p.breakpoint === "natural" ? "natural" : "unnatural"} breakpoint${p.steps.length ? `, ${p.steps.length} rate steps` : ""}`).join("; ") : "None" },
            { label: "Other income", value: cv && cv.otherIncome.length ? cv.otherIncome.map(o => `${o.type.replace("_", " ")}: ${o.amount || dash}`).join("; ") : "None" },
            ...(cv && (pos(cv.zoneARent) || pos(cv.itza)) ? [{ label: "Zone A and ITZA", value: `${usd2S(pos(cv.zoneARent))}/${au}/yr over ${pos(cv.itza).toLocaleString()} ${au} ITZA` }] : []),
          ]} />
        </Section>
        <Section title="Expenses">
          {expenseRows.length ? <Rows rows={expenseRows} /> : <Empty>No expenses or recoveries on this proposal.</Empty>}
          {cv && <p className="text-xs text-muted-foreground">Expense growth {cv.expenseGrowth || 0}% per year unless a line sets its own.</p>}
        </Section>

        <Section title="Concessions">
          <Rows rows={[
            { label: "Tenant improvements", value: cv ? (tiRows.length ? tiRows.map(c => `${usd2S(pos(c.amount))}${c.unit === "rsf" ? `/${au}` : " total"}`).join(", ") : usd(0)) : `${usd(round.ti)}/sf (${usd(capital)})` },
            { label: "Building improvements", value: cv && biRows.length ? biRows.map(c => `${usd2S(pos(c.amount))}${c.unit === "rsf" ? `/${au}` : " total"}`).join(", ") : usd(0) },
            { label: "Free rent", value: `${round.freeRent} months` },
            { label: "Landlord commission", value: snap ? (landlordComm ? commText(landlordComm) : "Not set") : "4.0% of base rent" },
            { label: "Tenant rep commission", value: snap ? (tenantComm ? commText(tenantComm) : "Not set") : "Not set" },
          ]} />
        </Section>
        <Section title="Remaining lease obligations">
          {cv && (cv.obligations.length > 0 || cv.straightLines.length > 0)
            ? (
              <Rows rows={[
                ...cv.obligations.map(o => ({ label: labelOf(OBLIGATION_TYPES, o.type), value: `${sym}${pos(o.amount).toLocaleString()}${o.period === "total" ? "" : o.period === "month" ? " per month" : " per year"}${pos(o.monthsRemaining) ? `, ${pos(o.monthsRemaining)} mo left` : ""}` })),
                ...cv.straightLines.map(s => ({ label: "Straight-line balance", value: `${sym}${Number(s.amount || 0).toLocaleString()}${s.asOf ? ` as of ${longDate(s.asOf)}` : ""}` })),
              ]} />
            )
            : <Empty>None. This proposal has no obligations carried over from a prior lease.</Empty>}
        </Section>
      </div>

      <Section title="Rent schedule">
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead>Months</TableHead>
                <TableHead>Start to end</TableHead>
                <TableHead className="text-right">{sym}/{au}/yr</TableHead>
                <TableHead className="text-right">Monthly</TableHead>
                <TableHead className="text-right">Annual</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {schedule.map(r => (
                <TableRow key={r.range}>
                  <TableCell className="tabular-nums">{r.range}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{r.period}</TableCell>
                  <TableCell className="text-right tabular-nums">{usd2S(r.psf)}</TableCell>
                  <TableCell className="text-right tabular-nums">{usdS(r.monthly)}</TableCell>
                  <TableCell className="text-right tabular-nums">{usdS(r.annual)}</TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/30 font-semibold hover:bg-muted/30">
                <TableCell colSpan={2}>Total and weighted average</TableCell>
                <TableCell className="text-right tabular-nums">{usd2S(avgPsf)}</TableCell>
                <TableCell className="text-right tabular-nums">{usdS(totalBase / termMonths)}</TableCell>
                <TableCell className="text-right tabular-nums">{usdS(totalBase)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </Section>

      <Section title="Deal metrics">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
          {[
            { label: override === null ? "Net effective rent" : "Net effective rent (override)", value: `${usd2S(ner)}/${au}/yr` },
            { label: `NPV (${discount}%)`, value: usdS(result.npv) },
            { label: "Net cash flow", value: usdS(result.totals.net) },
            { label: "Total base rent", value: usdS(totalBase) },
            { label: "Total concessions", value: usdS(concessions) },
            { label: "Total capital", value: usdS(capital) },
            { label: "Term duration", value: termLabel(termMonths) },
            { label: "Versus budget", value: vsBudget === null ? "Not set" : `${vsBudget >= 0 ? "+" : ""}${vsBudget.toFixed(1)}%` },
            { label: "IRR", value: fieldNum(fields.irr) === null ? dash : `${fieldNum(fields.irr)!.toFixed(1)}%` },
            { label: "Payback", value: fieldNum(fields.payback) === null ? dash : `${fieldNum(fields.payback)} mo` },
            { label: "Leasing spread", value: fieldNum(fields.leasing_spread) === null ? dash : `${fieldNum(fields.leasing_spread)!.toFixed(1)}%` },
            { label: "Total net rent", value: fieldNum(fields.total_net_rent) === null ? dash : usdS(fieldNum(fields.total_net_rent)!) },
            { label: "Gross effective rent", value: fieldNum(fields.ger) === null ? dash : `${usd2S(fieldNum(fields.ger)! / (area * yrs))}/${au}/yr` },
            { label: "NER to termination", value: nerTerm === null ? dash : `${usd2S(nerTerm)}/${au}/yr` },
            { label: "NER with downtime", value: nerDown === null ? dash : `${usd2S(nerDown)}/${au}/yr` },
          ].map(m => (
            <div key={m.label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">{m.label}</dt>
              <dd className="text-sm font-medium tabular-nums text-foreground">{m.value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Rights">
        {(snap?.options.length ?? 0) > 0 && <Rows rows={entryRows(OPTION_KINDS, snap!.options, sym)} />}
        {rights.length === 0 && !snap?.options.length
          ? <Empty>No rights or encumbrances on this deal.</Empty>
          : (
            <ul className="flex flex-col divide-y divide-border/60">
              {rights.map((r, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
                  <div className="min-w-0"><p className="truncate text-sm font-medium text-foreground">{r.optionType}</p><p className="truncate text-xs text-muted-foreground">{r.holder}, {r.suite}</p></div>
                  {r.expiry && <span className="shrink-0 text-xs text-muted-foreground">Expires {r.expiry}</span>}
                </li>
              ))}
            </ul>
          )}
      </Section>

      <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2">
        <Section title="Lease info">
          {snap && snap.leaseInfo.length > 0
            ? <Rows rows={entryRows(LEASE_INFO_KINDS, snap.leaseInfo, sym)} />
            : (
              <p className="text-sm leading-relaxed text-foreground">
                {round.escalation} escalations on a {snap ? labelOf(LEASE_TYPES, snap.leaseStructure).toLowerCase() : "full service"} lease. {round.freeRent} months of free rent and a {usd(round.ti)}/sf tenant improvement allowance. Renewal rights: {round.options}.
              </p>
            )}
        </Section>
        <Section title="Tenant risks">
          {(snap && snap.risks.length > 0) || (approval && approval.tenantFinancials.length > 0)
            ? (
              <Rows rows={[
                ...(snap ? entryRows(RISK_KINDS, snap.risks, sym) : []),
                ...(approval ? approval.tenantFinancials.map(f => ({ label: f.securityType, value: usd(f.amount) })) : []),
              ]} />
            )
            : <Empty>No tenant financials on file.</Empty>}
        </Section>
      </div>

      <Section title="Notes">
        {snap?.notes || deal.note ? <p className="text-sm leading-relaxed text-foreground">{snap?.notes || deal.note}</p> : <Empty>No notes on this proposal.</Empty>}
      </Section>

      <Section title="Approval">
        {!approval
          ? <Empty>No approval has been requested for this proposal.</Empty>
          : (
            <div className="flex flex-col gap-3">
              <div className="overflow-x-auto rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead>Approver</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Comment</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {approval.steps.map(s => (
                      <TableRow key={s.id}>
                        <TableCell><div className="font-medium text-foreground">{s.approver.name}</div><div className="text-xs text-muted-foreground">{s.approver.title}</div></TableCell>
                        <TableCell className="capitalize">{s.status}</TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">{s.reviewedAt ?? "Not reviewed"}</TableCell>
                        <TableCell className="text-muted-foreground">{s.comment ?? "None"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {approval.recommendation && (
                <div className="flex flex-col gap-1">
                  <p className="text-xs font-medium text-muted-foreground">Recommendation</p>
                  <p className="text-sm leading-relaxed text-foreground">{approval.recommendation}</p>
                </div>
              )}
            </div>
          )}
      </Section>

      <Section title="Deal tasks">
        {tasks.length === 0
          ? <Empty>No tasks for this stage.</Empty>
          : (
            <ul className="flex flex-col divide-y divide-border/60">
              {tasks.map(t => (
                <li key={t.label} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0 text-sm">
                  <span className={cn(t.done ? "text-muted-foreground line-through" : "text-foreground")}>{t.label}</span>
                  <span className="text-xs text-muted-foreground">{t.done ? "Done" : "Open"}</span>
                </li>
              ))}
            </ul>
          )}
      </Section>
    </>
  )

  return (
    <>
      <Dialog open={open && !printing} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[92vh] flex-col gap-0 p-0 sm:max-w-5xl">
          <DialogHeader className="border-b border-border/60 p-5">
            <DialogTitle className="text-xl font-semibold">Proposal details</DialogTitle>
            <DialogDescription>{round.label} for {deal.tenant} at {deal.asset}. Generated Jul 16, 2026.</DialogDescription>
            {snap && snap.terms.length > 1 && (
              <Tabs value={String(idx)} onValueChange={x => setTermIdx(Number(x))} className="pt-2">
                <TabsList variant="line" aria-label="Terms">
                  {snap.terms.map((t, i) => <TabsTrigger key={i} value={String(i)}>{formTermLabel(t, i)}</TabsTrigger>)}
                </TabsList>
              </Tabs>
            )}
          </DialogHeader>

          <div className="flex flex-1 flex-col gap-8 overflow-y-auto p-5">{body}</div>

          <DialogFooter className="mx-0 mb-0 border-t border-border/60 p-4">
            {onDelete && (
              <Tooltip>
                <TooltipTrigger render={<span className="inline-flex sm:mr-auto" tabIndex={locked ? 0 : undefined} />}>
                  <Button variant="outline" className="text-destructive" disabled={locked} onClick={() => setConfirmDelete(true)}><Trash2 />Delete</Button>
                </TooltipTrigger>
                {locked && <TooltipContent className="max-w-64">This proposal is locked while the deal is in approval.</TooltipContent>}
              </Tooltip>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" />}><Download />Export<ChevronDown /></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setPrinting(true)}>Download as PDF</DropdownMenuItem>
                <DropdownMenuItem onClick={exportExcel}>Download as Excel</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Tooltip>
              <TooltipTrigger render={<span className="inline-flex" tabIndex={locked ? 0 : undefined} />}>
                <Button disabled={locked} onClick={() => { onOpenChange(false); onEdit?.() }}><Pencil />Edit</Button>
              </TooltipTrigger>
              {locked && <TooltipContent className="max-w-64">This proposal is locked while the deal is in approval.</TooltipContent>}
            </Tooltip>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this proposal?</AlertDialogTitle>
            <AlertDialogDescription>{round.label} for {deal.tenant} will be removed from the deal, along with its terms. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { removeSnapshot(deal.id, round.label); onOpenChange(false); onDelete?.(); toast.success("Proposal deleted", { description: round.label }) }}>Delete proposal</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {printing && (
        <PrintablePage title={`Proposal details, ${round.label}`} onClose={() => setPrinting(false)}>
          <div className="flex flex-col gap-8">
            <header className="flex flex-col gap-1 border-b border-border pb-4">
              <h1 className="text-2xl font-semibold text-foreground">Proposal details</h1>
              <p className="text-sm text-muted-foreground">{round.label} for {deal.tenant} at {deal.asset}. Generated Jul 16, 2026.</p>
            </header>
            {body}
          </div>
        </PrintablePage>
      )}
    </>
  )
}
