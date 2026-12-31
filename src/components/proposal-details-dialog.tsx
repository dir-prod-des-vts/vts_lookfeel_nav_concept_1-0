import * as React from "react"
import { toast } from "sonner"
import { ChevronDown, Download, Pencil } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { downloadCsv } from "@/lib/export-csv"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { calculateCashFlow } from "@/lib/budget-profile-data"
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
  landlord: "Landlord", tenant: "Tenant", agreed: "Agreed", prior: "Budget", comp: "Market comp", "prior-lease": "Prior lease", appraisal: "Appraisal",
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const COMMENCEMENT = new Date(2027, 0, 1)
const DISCOUNT = 8

const usd = (n: number) => {
  const r = Math.round(n)
  return r < 0 ? `($${Math.abs(r).toLocaleString()})` : `$${(r === 0 ? 0 : r).toLocaleString()}`
}
const usd2 = (n: number) => `$${(Math.round(n * 100) / 100).toFixed(2)}`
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

export function ProposalDetailsDialog({ open, onOpenChange, deal, round, approval, rights, tasks, onEdit }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  deal: Deal
  round: DetailsRound
  approval: ApprovalRequest | null
  rights: ApprovalRight[]
  tasks: { label: string; done: boolean }[]
  onEdit?: () => void
}) {
  const meta = dealMeta(deal)
  const locked = approval?.status === "pending" || approval?.status === "approved"
  const result = React.useMemo(() => calculateCashFlow(roundToInput(round, deal.sf)), [round, deal.sf])
  const yrs = round.term / 12
  const esc = parseFloat(round.escalation) || 0

  // Rent schedule: one row per lease year, with rent stepping up by the escalation
  const schedule = React.useMemo(() => {
    const rows: { range: string; period: string; psf: number; monthly: number; annual: number }[] = []
    for (let y = 1; y <= Math.ceil(yrs); y++) {
      const startMo = (y - 1) * 12 + 1
      const endMo = Math.min(y * 12, round.term)
      const psf = round.rent * Math.pow(1 + esc / 100, y - 1)
      const months = endMo - startMo + 1
      const s = addMonths(COMMENCEMENT, startMo - 1)
      const e = addMonths(COMMENCEMENT, endMo)
      e.setDate(e.getDate() - 1)
      rows.push({ range: `${startMo} to ${endMo}`, period: `${longDate(s)} to ${longDate(e)}`, psf, monthly: (psf * deal.sf) / 12, annual: (psf * deal.sf * months) / 12 })
    }
    return rows
  }, [yrs, round.term, round.rent, esc, deal.sf])

  const totalBase = schedule.reduce((s, r) => s + r.annual, 0)
  const avgPsf = totalBase / deal.sf / yrs
  const concessions = result.totals.concessions
  const budget = deal.budgetNer
  const vsBudget = budget > 0 ? ((result.ner - budget) / budget) * 100 : null
  const capital = round.ti * deal.sf
  const assetPct = Math.min(99, deal.sf / 12000)

  const exportExcel = () => {
    downloadCsv(`proposal-details-${deal.id}.csv`, ["Months", "Period", "Rent per sf per year", "Monthly rent", "Annual rent"],
      schedule.map(r => [r.range, r.period, r.psf.toFixed(2), r.monthly.toFixed(2), r.annual.toFixed(2)]))
    toast.success("Proposal details downloaded", { description: "The rent schedule is in the Excel file." })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-0 p-0 sm:max-w-5xl">
        <DialogHeader className="border-b border-border/60 p-5">
          <DialogTitle className="text-xl font-semibold">Proposal details</DialogTitle>
          <DialogDescription>{round.label} for {deal.tenant} at {deal.asset}. Generated Jul 16, 2026.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-1 flex-col gap-8 overflow-y-auto p-5">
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
                { label: "Floor and space", value: [deal.floor, deal.space].filter(Boolean).join(", ") || "Not set" },
                { label: "Size", value: `${deal.sf.toLocaleString()} sf` },
              ]} />
            </Section>

            <Section title="Proposal info">
              <Rows rows={[
                { label: "Label", value: round.label },
                { label: "Proposal type", value: PARTY_LABEL[round.party] ?? round.party },
                { label: "Entered date", value: entered(round.date) },
                { label: "Execution date", value: "Not set" },
                { label: "Lease type", value: "Full service" },
                { label: "Discount rate", value: `${DISCOUNT}%` },
              ]} />
            </Section>
            <Section title="Overview">
              <Rows rows={[
                { label: "Rentable area", value: `${deal.sf.toLocaleString()} sf` },
                { label: "Percent of total asset size", value: `${assetPct.toFixed(1)}%` },
                { label: "Term", value: termLabel(round.term) },
                { label: "Commencement date", value: longDate(COMMENCEMENT) },
                { label: "Rent commencement date", value: longDate(addMonths(COMMENCEMENT, round.freeRent)) },
                { label: "Expiration date", value: longDate(addMonths(COMMENCEMENT, round.term)) },
                { label: "Downtime", value: "0 mo" },
                { label: "Renewal options", value: round.options },
              ]} />
            </Section>

            <Section title="Income">
              <Rows rows={[
                { label: "Base rent", value: `${usd2(round.rent)}/sf/yr` },
                { label: "Escalations", value: round.escalation },
                { label: "Year one base rent", value: usd(schedule[0]?.annual ?? 0) },
                { label: "Average base rent", value: `${usd2(avgPsf)}/sf/yr` },
                { label: "Percentage rent", value: "None" },
                { label: "Other income", value: "None" },
              ]} />
            </Section>
            <Section title="Expenses">
              <Rows rows={[
                { label: "Operating expenses", value: "Net, $14.00/sf recovered" },
                { label: "Real estate taxes", value: "Net, $6.00/sf recovered" },
                { label: "Expense growth rate", value: "3.0% per year" },
              ]} />
            </Section>

            <Section title="Concessions">
              <Rows rows={[
                { label: "Tenant improvements", value: `${usd(round.ti)}/sf (${usd(capital)})` },
                { label: "Building improvements", value: usd(0) },
                { label: "Free rent", value: `${round.freeRent} months` },
                { label: "Landlord commission", value: "4.0% of base rent" },
                { label: "Tenant rep commission", value: "Not set" },
              ]} />
            </Section>
            <Section title="Remaining lease obligations">
              <Empty>None. This proposal has no obligations carried over from a prior lease.</Empty>
            </Section>
          </div>

          <Section title="Rent schedule">
            <div className="overflow-x-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead>Months</TableHead>
                    <TableHead>Start to end</TableHead>
                    <TableHead className="text-right">$/sf/yr</TableHead>
                    <TableHead className="text-right">Monthly</TableHead>
                    <TableHead className="text-right">Annual</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schedule.map(r => (
                    <TableRow key={r.range}>
                      <TableCell className="tabular-nums">{r.range}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{r.period}</TableCell>
                      <TableCell className="text-right tabular-nums">{usd2(r.psf)}</TableCell>
                      <TableCell className="text-right tabular-nums">{usd(r.monthly)}</TableCell>
                      <TableCell className="text-right tabular-nums">{usd(r.annual)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/30 font-semibold hover:bg-muted/30">
                    <TableCell colSpan={2}>Total and weighted average</TableCell>
                    <TableCell className="text-right tabular-nums">{usd2(avgPsf)}</TableCell>
                    <TableCell className="text-right tabular-nums">{usd(totalBase / round.term)}</TableCell>
                    <TableCell className="text-right tabular-nums">{usd(totalBase)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </Section>

          <Section title="Deal metrics">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
              {[
                { label: "Net effective rent", value: `${usd2(result.ner)}/sf/yr` },
                { label: `NPV (${DISCOUNT}%)`, value: usd(result.npv) },
                { label: "Net cash flow", value: usd(result.totals.net) },
                { label: "Total base rent", value: usd(totalBase) },
                { label: "Total concessions", value: usd(concessions) },
                { label: "Total capital", value: usd(capital) },
                { label: "Term duration", value: termLabel(round.term) },
                { label: "Versus budget", value: vsBudget === null ? "Not set" : `${vsBudget >= 0 ? "+" : ""}${vsBudget.toFixed(1)}%` },
              ].map(m => (
                <div key={m.label} className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">{m.label}</dt>
                  <dd className="text-sm font-medium tabular-nums text-foreground">{m.value}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section title="Rights">
            {rights.length === 0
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
              <p className="text-sm leading-relaxed text-foreground">
                {round.escalation} escalations on a full service lease. {round.freeRent} months of free rent and a {usd(round.ti)}/sf tenant improvement allowance. Renewal rights: {round.options}.
              </p>
            </Section>
            <Section title="Tenant risks">
              {approval && approval.tenantFinancials.length > 0
                ? (
                  <Rows rows={approval.tenantFinancials.map(f => ({ label: f.securityType, value: usd(f.amount) }))} />
                )
                : <Empty>No tenant financials on file.</Empty>}
            </Section>
          </div>

          <Section title="Notes">
            {deal.note ? <p className="text-sm leading-relaxed text-foreground">{deal.note}</p> : <Empty>No notes on this proposal.</Empty>}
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
        </div>

        <DialogFooter className="mx-0 mb-0 border-t border-border/60 p-4">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}><Download />Export<ChevronDown /></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => window.print()}>Download as PDF</DropdownMenuItem>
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
  )
}
