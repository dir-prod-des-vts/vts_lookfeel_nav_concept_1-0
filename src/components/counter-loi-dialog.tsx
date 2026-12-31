import * as React from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { CompareTerms } from "@/lib/proposal-compare"

// Drafts a counter to the tenant's latest proposal from the landlord's fallback positions. A rule based draft, not AI:
// each term moves to the landlord's fallback only where the tenant's ask is worse for the landlord.
type Fallbacks = { rent: string; ti: string; freeRent: string; term: string }

export function CounterLoiDialog({ open, onOpenChange, dealKey, tenant, tenantAsk, start }: {
  open: boolean
  onOpenChange: (o: boolean) => void
  dealKey: string
  tenant: string
  tenantAsk: CompareTerms | null
  /** Starting fallbacks, usually the budget terms. */
  start: CompareTerms
}) {
  const storeKey = `vts-counter-fallbacks-${dealKey}`
  const [fb, setFb] = React.useState<Fallbacks>(() => {
    try { const s = localStorage.getItem(storeKey); if (s) return JSON.parse(s) } catch { /* ignore */ }
    return { rent: String(start.rent), ti: String(start.ti), freeRent: String(start.freeRent), term: String(start.term) }
  })
  const set = (k: keyof Fallbacks, v: string) => setFb(prev => { const next = { ...prev, [k]: v }; try { localStorage.setItem(storeKey, JSON.stringify(next)) } catch { /* ignore */ } return next })

  const n = (v: string, d: number) => (v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : d)
  const ask = tenantAsk
  const counter = ask && {
    rent: Math.max(ask.rent, n(fb.rent, ask.rent)),
    ti: Math.min(ask.ti, n(fb.ti, ask.ti)),
    freeRent: Math.min(ask.freeRent, n(fb.freeRent, ask.freeRent)),
    term: Math.max(ask.term, n(fb.term, ask.term)),
  }
  const rows = ask && counter ? [
    { label: "Base rent ($/sf/yr)", ask: ask.rent.toFixed(2), counter: counter.rent.toFixed(2) },
    { label: "TI ($/sf)", ask: ask.ti.toFixed(2), counter: counter.ti.toFixed(2) },
    { label: "Free rent (months)", ask: String(ask.freeRent), counter: String(counter.freeRent) },
    { label: "Term (months)", ask: String(ask.term), counter: String(counter.term) },
  ] : []
  const letter = counter ? `Thank you for the proposal from ${tenant}. We can move forward on these terms: base rent of $${counter.rent.toFixed(2)} per square foot per year, a tenant improvement allowance of $${counter.ti.toFixed(2)} per square foot, ${counter.freeRent} months of free rent and a term of ${counter.term} months. We are open to discussing the remaining terms.` : ""

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Draft a counter</DialogTitle>
          <DialogDescription>Set your fallback positions. The draft moves a term only where the tenant's ask is worse for you.</DialogDescription>
        </DialogHeader>
        {!ask ? <p className="text-sm text-muted-foreground">There is no tenant proposal to counter yet.</p> : (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([["rent", "Minimum rent ($/sf/yr)"], ["ti", "Maximum TI ($/sf)"], ["freeRent", "Maximum free rent (mo)"], ["term", "Minimum term (mo)"]] as const).map(([k, label]) => (
                <div key={k} className="flex flex-col gap-1">
                  <Label htmlFor={`cf-${k}`} className="text-xs text-muted-foreground">{label}</Label>
                  <Input id={`cf-${k}`} type="number" value={fb[k]} onChange={e => set(k, e.target.value)} />
                </div>
              ))}
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Term</TableHead><TableHead className="text-right">Tenant ask</TableHead><TableHead className="text-right">Your counter</TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.map(r => (
                  <TableRow key={r.label}><TableCell>{r.label}</TableCell><TableCell className="text-right tabular-nums">{r.ask}</TableCell><TableCell className="text-right font-medium tabular-nums">{r.counter}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex flex-col gap-1">
              <Label htmlFor="counter-letter" className="text-xs text-muted-foreground">Draft message</Label>
              <Textarea id="counter-letter" readOnly value={letter} rows={4} />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          {ask && <Button onClick={() => { navigator.clipboard?.writeText(letter).then(() => toast.success("Draft copied"), () => toast.error("Copy failed")) }}>Copy draft</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
