import * as React from "react"
import { Download, FileSpreadsheet } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PrintPortal } from "@/components/print-portal"
import { downloadCsv } from "@/lib/export-csv"
import type { Lease } from "@/components/leases-page"

const toIso = (us: string) => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(us)
  return m ? `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : ""
}
const usd = (n: number) => `$${Math.round(n).toLocaleString()}`
const EXECUTED: Lease["leaseStatus"][] = ["In Place", "Committed", "Subleased"]

// Leases that have been signed (in place, committed or subleased) and have an execution date, filtered by that date.
export function ExecutedLeaseReport({ open, onOpenChange, leases }: { open: boolean; onOpenChange: (open: boolean) => void; leases: Lease[] }) {
  const [from, setFrom] = React.useState("")
  const [to, setTo] = React.useState("")
  const [printing, setPrinting] = React.useState(false)

  const rows = React.useMemo(() => leases
    .filter(l => EXECUTED.includes(l.leaseStatus) && toIso(l.executionDate))
    .filter(l => { const d = toIso(l.executionDate); return (!from || d >= from) && (!to || d <= to) })
    .sort((a, b) => toIso(b.executionDate).localeCompare(toIso(a.executionDate))), [leases, from, to])
  const totalSf = rows.reduce((s, l) => s + l.sf, 0)
  const totalRent = rows.reduce((s, l) => s + l.annualRent, 0)
  const rangeText = from || to ? `Execution date ${from || "any"} to ${to || "any"}` : "All execution dates"

  function exportCsv() {
    downloadCsv("executed-lease-report.csv",
      ["Tenant", "Asset", "Suite", "SF", "Lease commencement", "Lease expiration", "Execution date", "Base rent/sf/yr", "Annual rent"],
      rows.map(l => [l.tenant, l.asset, l.suite, l.sf, l.lcd, l.lxd, l.executionDate, l.baseRent, l.annualRent]))
  }

  const table = (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Tenant</TableHead>
          <TableHead>Asset</TableHead>
          <TableHead>Suite</TableHead>
          <TableHead className="text-right">SF</TableHead>
          <TableHead>LCD</TableHead>
          <TableHead>LXD</TableHead>
          <TableHead>Execution date</TableHead>
          <TableHead className="text-right">Base rent/sf/yr</TableHead>
          <TableHead className="text-right">Annual rent</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 && <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground">No executed leases in this date range.</TableCell></TableRow>}
        {rows.map(l => (
          <TableRow key={l.id}>
            <TableCell className="font-medium">{l.tenant}</TableCell>
            <TableCell>{l.asset}</TableCell>
            <TableCell>{l.suite}</TableCell>
            <TableCell className="text-right tabular-nums">{l.sf.toLocaleString()}</TableCell>
            <TableCell className="tabular-nums">{l.lcd}</TableCell>
            <TableCell className="tabular-nums">{l.lxd}</TableCell>
            <TableCell className="tabular-nums">{l.executionDate}</TableCell>
            <TableCell className="text-right tabular-nums">${l.baseRent.toFixed(2)}</TableCell>
            <TableCell className="text-right tabular-nums">{usd(l.annualRent)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={3} className="font-semibold">{rows.length} leases</TableCell>
          <TableCell className="text-right font-semibold tabular-nums">{totalSf.toLocaleString()}</TableCell>
          <TableCell colSpan={4} />
          <TableCell className="text-right font-semibold tabular-nums">{usd(totalRent)}</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  )

  return (
    <>
      <Dialog open={open && !printing} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-6xl">
          <DialogHeader>
            <DialogTitle>Executed lease report</DialogTitle>
            <DialogDescription>Leases in place, committed or subleased, by execution date. Dates in exports are YYYY-MM-DD.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="exec-from">Executed from</Label>
              <Input id="exec-from" type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} className="w-44" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="exec-to">Executed to</Label>
              <Input id="exec-to" type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} className="w-44" />
            </div>
            {(from || to) && <Button variant="ghost" onClick={() => { setFrom(""); setTo("") }}>Clear dates</Button>}
            <div className="ml-auto flex gap-2">
              <Button variant="outline" disabled={rows.length === 0} onClick={exportCsv}><FileSpreadsheet />Export CSV</Button>
              <Button disabled={rows.length === 0} onClick={() => setPrinting(true)}><Download />Download PDF</Button>
            </div>
          </div>
          <div className="min-h-0 overflow-auto rounded-lg border border-border">{table}</div>
        </DialogContent>
      </Dialog>
      {printing && (
        <PrintPortal onDone={() => setPrinting(false)}>
          <h1 className="text-2xl font-semibold">Executed lease report</h1>
          <p className="mb-4 text-sm">{rangeText}</p>
          {table}
        </PrintPortal>
      )}
    </>
  )
}
