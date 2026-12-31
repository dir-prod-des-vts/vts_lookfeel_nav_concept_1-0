import * as React from "react"
import { toast } from "sonner"
import { Mail } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Pick, Row } from "@/components/deal-form"
import { DEALS, type Deal } from "@/components/deals-page"
import { useAddedDeals } from "@/lib/add-deal"
import {
  EMAIL_FIELD_LABEL, applyEmailUpdate, latestEmailValues, useDealEmailUpdates, type EmailField,
} from "@/lib/deal-email-updates"

// Prototype rule based parser. Plain regular expressions over the pasted text, not AI and not a trained model.
export interface Proposal { field: EmailField; value: number; evidence: string }

const num = (s: string) => Number(s.replace(/,/g, ""))
const snippet = (text: string, i: number, len: number) => text.slice(Math.max(0, i - 15), i + len + 15).replace(/\s+/g, " ").trim()

export function parseForwardedEmail(raw: string): { subject: string; proposals: Proposal[] } {
  const text = raw.replace(/\r/g, "")
  const subject = text.match(/^\s*subject:\s*(.+)$/im)?.[1]?.trim() ?? ""
  const out: Proposal[] = []

  // TI per sf: "$60 per sf in TI", "TI allowance of $60/sf", "$60 psf tenant improvement"
  const tiPatterns = [
    /\$\s?(\d+(?:\.\d+)?)\s*(?:\/\s*(?:r?sf)|psf|per\s*(?:r?sf|square\s*foot))?\s*(?:in\s+|of\s+)?(?:TI\b|tenant\s+improvement)/i,
    /(?:\bTI\b|tenant\s+improvement)(?:\s+allowance)?[^.\n$]{0,30}\$\s?(\d+(?:\.\d+)?)/i,
  ]
  let tiRange: [number, number] | null = null
  for (const p of tiPatterns) {
    const m = p.exec(text)
    if (m) { tiRange = [m.index, m.index + m[0].length]; out.push({ field: "ti", value: Number(m[1]), evidence: snippet(text, m.index, m[0].length) }); break }
  }

  // Rent: first "$X/sf", "$X psf" or "$X per sf" that is not the TI figure.
  const rentRe = /\$\s?(\d+(?:\.\d+)?)\s*(?:\/\s*(?:r?sf)\b|psf\b|per\s*(?:r?sf|square\s*foot))/gi
  for (let m = rentRe.exec(text); m; m = rentRe.exec(text)) {
    const overlapsTi = tiRange && m.index < tiRange[1] && m.index + m[0].length > tiRange[0]
    const nearTi = /\b(TI|allowance|improvement)/i.test(text.slice(Math.max(0, m.index - 25), m.index + m[0].length + 25))
    if (overlapsTi || nearTi) continue
    out.push({ field: "rent", value: Number(m[1]), evidence: snippet(text, m.index, m[0].length) })
    break
  }

  const sf = /(\d{1,3}(?:,\d{3})+|\d{4,6})\s*(?:rsf|rentable\s+(?:sf|square\s+feet)|sf\b|square\s+feet)/i.exec(text)
  if (sf) out.push({ field: "sf", value: num(sf[1]), evidence: snippet(text, sf.index, sf[0].length) })

  const unitMonths = (n: string, unit: string) => (/^y/i.test(unit) ? Number(n) * 12 : Number(n))
  const termA = /(\d+)[\s-]*(years?|yrs?|months?|mos?)\b[\s-]*(?:lease\s+)?term/i.exec(text)
  const termB = /term\s*(?:of|:)?\s*(\d+)[\s-]*(years?|yrs?|months?|mos?)\b/i.exec(text)
  const term = termA ?? termB
  if (term) out.push({ field: "term", value: unitMonths(term[1], term[2]), evidence: snippet(text, term.index, term[0].length) })

  const freeA = /(\d+)\s*(?:months?|mos?)\s*(?:of\s+)?(?:free\s+rent|free|abated|abatement|rent\s+abatement)/i.exec(text)
  const freeB = /(?:free\s+rent|abatement)[^.\n\d]{0,20}(\d+)\s*(?:months?|mos?)/i.exec(text)
  const free = freeA ?? freeB
  if (free) out.push({ field: "freeRent", value: Number(free[1]), evidence: snippet(text, free.index, free[0].length) })

  return { subject, proposals: out }
}

function currentValue(deal: Deal | undefined, field: EmailField, applied: Partial<Record<EmailField, number>>): string {
  if (applied[field] !== undefined) return String(applied[field])
  if (!deal) return "Not set"
  if (field === "sf") return deal.sf.toLocaleString()
  if (field === "term") return deal.term ? String(deal.term) : "Not set"
  return "Not set"
}

const SAMPLE = `Subject: RE: Counter proposal, Suite 800

Hi team,

Tenant countered at $54.50/sf on a 7 year term for 28,500 SF. They are asking for 6 months of free rent and a $65 per sf TI allowance.

Thanks`

export function ForwardedEmailDialog() {
  const [open, setOpen] = React.useState(false)
  const added = useAddedDeals()
  const updates = useDealEmailUpdates()
  const deals = React.useMemo(() => [...added, ...DEALS], [added])
  const labelOf = (d: Deal) => `${d.tenant}, ${d.asset} (${d.id})`
  const [dealLabel, setDealLabel] = React.useState("")
  const [text, setText] = React.useState("")
  const [parsed, setParsed] = React.useState<ReturnType<typeof parseForwardedEmail> | null>(null)
  const [accepted, setAccepted] = React.useState<Set<EmailField>>(new Set())
  const [error, setError] = React.useState("")

  const deal = deals.find(d => labelOf(d) === dealLabel)
  const applied = deal ? latestEmailValues(updates, deal.id) : {}
  const history = deal ? updates.filter(u => u.dealId === deal.id) : []

  function reset() { setDealLabel(""); setText(""); setParsed(null); setAccepted(new Set()); setError("") }

  function parse() {
    if (!deal) return setError("Choose the deal to update")
    if (!text.trim()) return setError("Paste an email to read")
    const result = parseForwardedEmail(text)
    setParsed(result)
    setAccepted(new Set(result.proposals.map(p => p.field)))
    setError(result.proposals.length === 0 ? "No rent, size, term, free rent or TI figures were found in this email" : "")
  }

  function apply() {
    if (!deal || !parsed) return
    const chosen = parsed.proposals.filter(p => accepted.has(p.field))
    if (chosen.length === 0) return setError("Accept at least one change")
    applyEmailUpdate({
      dealId: deal.id, subject: parsed.subject || "Forwarded email",
      changes: chosen.map(p => ({ field: p.field, from: currentValue(deal, p.field, applied), to: p.value })),
    })
    toast.success("Deal updated from email", { description: `${chosen.length} ${chosen.length === 1 ? "change" : "changes"} saved to ${deal.tenant}` })
    setOpen(false); reset()
  }

  return (
    <>
    <Button variant="outline" className="gap-1.5" onClick={() => setOpen(true)}><Mail className="h-3.5 w-3.5" />Forward an email</Button>
    <Dialog open={open} onOpenChange={o => { setOpen(o); if (!o) reset() }}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Update a deal from a forwarded email</DialogTitle>
          <DialogDescription>Paste the email, review the proposed changes, then apply the ones you accept.</DialogDescription>
        </DialogHeader>
        <Alert>
          <AlertTitle>Prototype parser</AlertTitle>
          <AlertDescription>This uses simple text matching rules for rent, size, term, free rent and TI. It is not AI and can miss or misread figures, so check each change.</AlertDescription>
        </Alert>
        {error && <Alert variant="destructive"><AlertDescription>{error}.</AlertDescription></Alert>}
        <FieldGroup>
          <Row id="fe-deal" label="Deal" required>
            <Pick id="fe-deal" items={deals.map(labelOf)} value={dealLabel} onChange={v => { setDealLabel(v); setParsed(null); setError("") }} placeholder="Choose a deal" />
          </Row>
          <Row id="fe-body" label="Email text" required>
            <Textarea id="fe-body" rows={7} value={text} onChange={e => { setText(e.target.value); setParsed(null) }} placeholder="Paste the forwarded email here" />
          </Row>
        </FieldGroup>
        <div><Button type="button" variant="ghost" size="sm" onClick={() => { setText(SAMPLE); setParsed(null) }}>Use a sample email</Button></div>

        {parsed && parsed.proposals.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-foreground">Proposed changes{parsed.subject ? ` from "${parsed.subject}"` : ""}</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10"><span className="sr-only">Accept</span></TableHead>
                  <TableHead>Field</TableHead>
                  <TableHead>Current</TableHead>
                  <TableHead>Proposed</TableHead>
                  <TableHead>Found in email</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {parsed.proposals.map(p => (
                  <TableRow key={p.field}>
                    <TableCell>
                      <Checkbox aria-label={`Accept ${EMAIL_FIELD_LABEL[p.field]}`} checked={accepted.has(p.field)}
                        onCheckedChange={c => setAccepted(prev => { const n = new Set(prev); if (c) n.add(p.field); else n.delete(p.field); return n })} />
                    </TableCell>
                    <TableCell className="font-medium">{EMAIL_FIELD_LABEL[p.field]}</TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">{currentValue(deal, p.field, applied)}</TableCell>
                    <TableCell className="tabular-nums">{p.value.toLocaleString()}</TableCell>
                    <TableCell className="whitespace-normal text-xs text-muted-foreground">{p.evidence}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {history.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-foreground">Earlier email updates to this deal</p>
            <ul className="flex flex-col gap-1">
              {history.slice(0, 3).map(u => (
                <li key={u.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Badge size="sm" variant="secondary">{u.changes.length}</Badge>
                  <span>{u.subject}, {new Date(u.appliedAt).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          {parsed && parsed.proposals.length > 0
            ? <Button type="button" onClick={apply} disabled={accepted.size === 0}>Apply {accepted.size} {accepted.size === 1 ? "change" : "changes"}</Button>
            : <Button type="button" onClick={parse}>Review changes</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  )
}
