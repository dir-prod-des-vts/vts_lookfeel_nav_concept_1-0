import * as React from "react"
import { Download, FileSpreadsheet, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PrintPortal } from "@/components/print-portal"
import { downloadCsv } from "@/lib/export-csv"
import {
  calculateCommission, setCommissionRules, tierIssues, useCommissionRules,
  type CommissionDeal, type CommissionTier,
} from "@/lib/commission-tiers"

const usd = (n: number) => `$${Math.round(n).toLocaleString()}`
const usd2 = (n: number) => `$${n.toFixed(2)}`
const num = (s: string) => (s.trim() === "" || Number.isNaN(Number(s)) ? 0 : Number(s))

type DealFields = Record<keyof CommissionDeal, string>
const toFields = (d: CommissionDeal): DealFields => ({
  sf: String(d.sf), termMonths: String(d.termMonths), rentPsf: String(d.rentPsf),
  escalationPct: String(d.escalationPct), tiPsf: String(d.tiPsf), freeRentMonths: String(d.freeRentMonths),
})

const DEAL_INPUTS: { key: keyof CommissionDeal; label: string }[] = [
  { key: "sf", label: "Area (sf)" },
  { key: "termMonths", label: "Term (months)" },
  { key: "rentPsf", label: "Year 1 base rent ($/sf/yr)" },
  { key: "escalationPct", label: "Annual escalation (%)" },
  { key: "tiPsf", label: "TI allowance ($/sf)" },
  { key: "freeRentMonths", label: "Free rent (months)" },
]

export function CommissionCalculatorDialog({ open, onOpenChange, deal, title }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Starting values from the deal. Every value can be edited in the dialog. */
  deal: CommissionDeal
  /** Shown in the printed report, for example tenant and asset. */
  title: string
}) {
  const rules = useCommissionRules()
  const [fields, setFields] = React.useState<DealFields>(() => toFields(deal))
  const [printing, setPrinting] = React.useState(false)
  React.useEffect(() => { if (open) setFields(toFields(deal)) }, [open, deal])

  const input: CommissionDeal = React.useMemo(() => ({
    sf: num(fields.sf), termMonths: num(fields.termMonths), rentPsf: num(fields.rentPsf),
    escalationPct: num(fields.escalationPct), tiPsf: num(fields.tiPsf), freeRentMonths: num(fields.freeRentMonths),
  }), [fields])
  const issues = tierIssues(rules.tiers)
  const ready = input.sf > 0 && input.termMonths > 0 && issues.length === 0
  const result = React.useMemo(() => calculateCommission(input, rules), [input, rules])

  const setTiers = (tiers: CommissionTier[]) => setCommissionRules({ ...rules, tiers })
  const patchTier = (id: string, p: Partial<CommissionTier>) => setTiers(rules.tiers.map(t => (t.id === id ? { ...t, ...p } : t)))
  const addTier = () => {
    const last = rules.tiers.reduce((m, t) => Math.max(m, t.toYear ?? t.fromYear), 0)
    setTiers([...rules.tiers, { id: `t${Date.now()}`, fromYear: last + 1, toYear: null, rate: 0 }])
  }

  function exportCsv() {
    const header = ["Year", "Base rent before free rent", "Free rent", "Base rent payable", "Rate (%)", "Commission"]
    const rows: (string | number)[][] = result.years.map(y => [y.year, Math.round(y.grossRent), Math.round(y.freeRent), Math.round(y.rentPayable), y.rate, Math.round(y.commission)])
    rows.push(["Total", Math.round(result.totalRent), Math.round(result.totalFreeRent), "", "", Math.round(result.totalCommission)])
    rows.push([], ["Landlord rep commission", "", "", "", rules.landlordRepShare, Math.round(result.landlordRep)])
    rows.push(["Tenant rep commission", "", "", "", 100 - rules.landlordRepShare, Math.round(result.tenantRep)])
    rows.push(["NER before commission ($/sf/yr)", result.nerBefore.toFixed(2)], ["NER after commission ($/sf/yr)", result.nerAfter.toFixed(2)])
    downloadCsv("commission-calculation.csv", header, rows)
  }

  const ner = [
    { label: "Average base rent", value: result.avgRentPsf },
    { label: "Less free rent", value: -result.freeRentPsfYr },
    { label: "Less amortized TI", value: -result.tiPsfYr },
    { label: "NER before commission", value: result.nerBefore, bold: true },
    { label: "Less amortized commission", value: -result.commissionPsfYr },
    { label: "NER after commission", value: result.nerAfter, bold: true },
  ]
  const fmtPsf = (n: number) => (n < 0 ? `(${usd2(-n)})` : usd2(n))

  const breakdown = (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Year</TableHead>
          <TableHead className="text-right">Base rent payable</TableHead>
          <TableHead className="text-right">Rate</TableHead>
          <TableHead className="text-right">Commission</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {result.years.map(y => (
          <TableRow key={y.year}>
            <TableCell>Year {y.year}</TableCell>
            <TableCell className="text-right tabular-nums">{usd(y.rentPayable)}</TableCell>
            <TableCell className="text-right tabular-nums">{y.rate}%</TableCell>
            <TableCell className="text-right tabular-nums">{usd(y.commission)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell className="font-semibold">Total</TableCell>
          <TableCell className="text-right font-semibold tabular-nums">{usd(result.years.reduce((s, y) => s + y.rentPayable, 0))}</TableCell>
          <TableCell />
          <TableCell className="text-right font-semibold tabular-nums">{usd(result.totalCommission)}</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  )

  return (
    <>
      <Dialog open={open && !printing} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[90vh] flex-col overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Commission calculator</DialogTitle>
            <DialogDescription>Set tier rules by lease year. Commission is a percentage of base rent payable, after free rent. Tier rules are saved in this browser.</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <h3 className="text-sm font-semibold text-foreground">Deal inputs</h3>
              <div className="grid grid-cols-2 gap-3">
                {DEAL_INPUTS.map(f => (
                  <div key={f.key} className="flex flex-col gap-1.5">
                    <Label htmlFor={`cc-${f.key}`}>{f.label}</Label>
                    <Input id={`cc-${f.key}`} inputMode="decimal" value={fields[f.key]} onChange={e => setFields(p => ({ ...p, [f.key]: e.target.value }))} />
                  </div>
                ))}
              </div>

              <h3 className="mt-2 text-sm font-semibold text-foreground">Commission tiers</h3>
              <div className="flex flex-col gap-2">
                {rules.tiers.map((t, i) => (
                  <div key={t.id} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`tier-from-${t.id}`}>{i === 0 ? "From year" : "From"}</Label>
                      <Input id={`tier-from-${t.id}`} inputMode="numeric" value={t.fromYear} onChange={e => patchTier(t.id, { fromYear: Math.max(1, Math.round(num(e.target.value))) })} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`tier-to-${t.id}`}>{i === 0 ? "To year" : "To"}</Label>
                      <Input id={`tier-to-${t.id}`} inputMode="numeric" placeholder="End of term" value={t.toYear ?? ""} onChange={e => patchTier(t.id, { toYear: e.target.value.trim() === "" ? null : Math.round(num(e.target.value)) })} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`tier-rate-${t.id}`}>{i === 0 ? "Rate (% of base rent)" : "Rate (%)"}</Label>
                      <Input id={`tier-rate-${t.id}`} inputMode="decimal" value={t.rate} onChange={e => patchTier(t.id, { rate: num(e.target.value) })} />
                    </div>
                    <Button variant="ghost" size="icon" aria-label={`Remove tier ${i + 1}`} onClick={() => setTiers(rules.tiers.filter(x => x.id !== t.id))}><Trash2 /></Button>
                  </div>
                ))}
                <Button variant="outline" size="sm" className="w-fit" onClick={addTier}><Plus />Add tier</Button>
                {issues.map(m => <p key={m} role="alert" className="text-xs text-destructive">{m}</p>)}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cc-split">Landlord rep share of commission (%)</Label>
                <Input id="cc-split" inputMode="decimal" className="w-40" value={rules.landlordRepShare} onChange={e => setCommissionRules({ ...rules, landlordRepShare: Math.min(100, Math.max(0, num(e.target.value))) })} />
                <p className="text-xs text-muted-foreground">Tenant rep receives the remaining {100 - rules.landlordRepShare}%.</p>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {ready ? (
                <>
                  <dl className="grid grid-cols-3 gap-3">
                    {[
                      { label: "Total commission", value: usd(result.totalCommission) },
                      { label: "Landlord rep", value: usd(result.landlordRep) },
                      { label: "Tenant rep", value: usd(result.tenantRep) },
                    ].map(k => (
                      <div key={k.label} className="flex flex-col gap-0.5 rounded-lg border border-border p-3">
                        <dt className="text-xs text-muted-foreground">{k.label}</dt>
                        <dd className="text-lg font-medium tabular-nums text-foreground">{k.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-foreground">Net effective rent ($/sf/yr)</h3>
                    <dl className="flex flex-col divide-y divide-border/60">
                      {ner.map(r => (
                        <div key={r.label} className="flex items-center justify-between py-1.5">
                          <dt className={r.bold ? "text-sm font-semibold text-foreground" : "text-sm text-muted-foreground"}>{r.label}</dt>
                          <dd className={r.bold ? "text-sm font-semibold tabular-nums text-foreground" : "text-sm tabular-nums text-foreground"}>{fmtPsf(r.value)}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-foreground">Per-year breakdown</h3>
                    <div className="max-h-64 overflow-y-auto rounded-lg border border-border">{breakdown}</div>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Enter an area and term, and fix any tier problems, to see the calculation.</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={!ready} onClick={exportCsv}><FileSpreadsheet />Export to Excel</Button>
            <Button disabled={!ready} onClick={() => setPrinting(true)}><Download />Download PDF</Button>
          </div>
        </DialogContent>
      </Dialog>

      {printing && (
        <PrintPortal onDone={() => setPrinting(false)}>
          <h1 className="text-2xl font-semibold">Commission calculation</h1>
          <p className="mb-4 text-sm">{title}</p>
          <p className="mb-4 text-sm">
            {input.sf.toLocaleString()} sf, {input.termMonths} month term, {usd2(input.rentPsf)}/sf/yr with {input.escalationPct}% annual escalation, {usd2(input.tiPsf)}/sf TI, {input.freeRentMonths} months free rent.
          </p>
          <div className="mb-4 flex gap-8 text-sm">
            <p>Total commission: <span className="font-semibold">{usd(result.totalCommission)}</span></p>
            <p>Landlord rep ({rules.landlordRepShare}%): <span className="font-semibold">{usd(result.landlordRep)}</span></p>
            <p>Tenant rep ({100 - rules.landlordRepShare}%): <span className="font-semibold">{usd(result.tenantRep)}</span></p>
          </div>
          <h2 className="mb-2 text-base font-semibold">Tiers</h2>
          <ul className="mb-4 list-disc pl-5 text-sm">
            {rules.tiers.map(t => <li key={t.id}>Years {t.fromYear} to {t.toYear ?? "end of term"}: {t.rate}% of base rent payable</li>)}
          </ul>
          <h2 className="mb-2 text-base font-semibold">Per-year breakdown</h2>
          <div className="mb-4">{breakdown}</div>
          <h2 className="mb-2 text-base font-semibold">Net effective rent ($/sf/yr)</h2>
          <dl className="max-w-md text-sm">
            {ner.map(r => (
              <div key={r.label} className="flex justify-between border-b border-black/10 py-1">
                <dt>{r.label}</dt><dd className="tabular-nums">{fmtPsf(r.value)}</dd>
              </div>
            ))}
          </dl>
        </PrintPortal>
      )}
    </>
  )
}
