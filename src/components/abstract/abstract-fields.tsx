import * as React from "react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { fmtDate, type AbstractField, type AbstractTable, type Citation, type ViewerDoc } from "@/lib/abstract-data"
import { isLongValue } from "@/data/abstraction"
import { Clock, FileText, History } from "lucide-react"

// Field blocks for the abstract tab: a two column field grid, citation buttons, field history popovers
// and schedule tables with a document by document history.

export const SILENT_LABEL = "Silent"

const docFor = (docs: ViewerDoc[], c: Citation) => docs.find(d => d.category === c.category)

export interface ValueCellProps {
  field: AbstractField
  docs: ViewerDoc[]
  onOpen: (c: Citation) => void
  className?: string
}

/** One value: a citation button when the value was read from a document, muted italic when silent. */
export const ValueCell = React.forwardRef<HTMLDivElement, ValueCellProps>(function ValueCell({ field, docs, onOpen, className }, ref) {
  const history = field.history && field.history.length > 1 ? field.history : null
  return (
    <div ref={ref} className={cn("flex min-w-0 items-start gap-2", className)}>
      {field.silent ? (
        <span className="text-sm italic text-muted-foreground">{SILENT_LABEL}</span>
      ) : field.citation ? (
        <Button variant="link" size="sm" className="h-auto min-w-0 max-w-full shrink justify-start whitespace-normal break-words p-0 text-start font-medium" onClick={() => onOpen(field.citation!)} aria-label={`${field.value}, open source for ${field.label}`}>
          {field.value}
        </Button>
      ) : (
        <span className="text-sm font-medium text-foreground">{field.value}</span>
      )}
      {history && (
        <Popover>
          <PopoverTrigger render={<Button variant="ghost" size="xs" className="text-primary" aria-label={`${field.label} history, ${history.length} versions`} />}>
            <Clock />{history.length}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-96 max-w-[calc(100vw-1rem)] gap-2">
            <p className="text-sm font-semibold text-foreground">{field.label} history</p>
            <ul className="flex flex-col gap-1">
              {[...history].reverse().map((h, i) => (
                <li key={`${h.label}-${i}`}>
                  <Button variant="outline" className="h-auto w-full flex-col items-start gap-0.5 whitespace-normal px-2.5 py-1.5 text-start" onClick={() => onOpen(h.citation)}>
                    <span className="text-sm font-medium text-foreground">{h.value}</span>
                    <span className="text-xs font-normal text-muted-foreground">{h.label}{i === 0 ? ", current" : ""} · {docFor(docs, h.citation)?.filename ?? h.citation.category}</span>
                    <span className="text-xs font-normal text-muted-foreground">Execution date: {fmtDate(h.date)}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
})

export interface FieldGridProps {
  fields: AbstractField[]
  docs: ViewerDoc[]
  onOpen: (c: Citation) => void
  /** The scope a field applies to when it differs from the section, e.g. the building for parking. */
  appliesTo?: (f: AbstractField) => string | undefined
  className?: string
}

function FieldRow({ field, docs, onOpen }: { field: AbstractField; docs: ViewerDoc[]; onOpen: (c: Citation) => void }) {
  return (
    <div className={cn("grid grid-cols-1 gap-1 border-b border-border/60 py-2.5 sm:grid-cols-[12rem_1fr] sm:gap-4", isLongValue(field.value) && "lg:col-span-2")}>
      <dt className="text-sm text-muted-foreground">{field.label}</dt>
      <dd className="min-w-0"><ValueCell field={field} docs={docs} onOpen={onOpen} /></dd>
    </div>
  )
}

/** Two column definition grid. Values over 100 characters take the full row. Fields that apply to a different scope are grouped under it. */
export const FieldGrid = React.forwardRef<HTMLDivElement, FieldGridProps>(function FieldGrid({ fields, docs, onOpen, appliesTo, className }, ref) {
  const groups = new Map<string, AbstractField[]>()
  for (const f of fields) {
    const scope = appliesTo?.(f) ?? ""
    groups.set(scope, [...(groups.get(scope) ?? []), f])
  }
  return (
    <div ref={ref} className={cn("flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-1", className)}>
      {[...groups].map(([scope, list]) => (
        <div key={scope || "base"} className="flex flex-col">
          {scope && <Badge variant="neutral" className="mt-2 self-start">Applies to {scope}</Badge>}
          {/* The last row's divider is clipped so it never doubles up with the card border. */}
          <div className="overflow-hidden">
            <dl className="-mb-px grid grid-cols-1 gap-x-8 lg:grid-cols-2">
              {list.map(f => <FieldRow key={f.path} field={f} docs={docs} onOpen={onOpen} />)}
            </dl>
          </div>
        </div>
      ))}
    </div>
  )
})

// ─── Schedule tables ──────────────────────────────────────────────────────────

const parseMoney = (s: string) => Number(s.replace(/[^0-9.-]/g, ""))
const fmtMoney = (n: number, digits: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`

interface Milestone { id: string; label: string; filename: string; date: string; rows: Record<string, string>[] }

/** Mock snapshots: the master lease read at 2.5 percent below the current rent, the amendment as it stands. */
export function scheduleMilestones(table: AbstractTable, docs: ViewerDoc[]): Milestone[] {
  const abstracted = docs.filter(d => d.category === "Master lease" || d.category === "Amendment").sort((a, b) => a.uploaded.localeCompare(b.uploaded))
  return abstracted.map((d, i) => ({
    id: d.id,
    label: d.category,
    filename: d.filename,
    date: d.uploaded,
    rows: i === abstracted.length - 1 ? table.rows : table.rows.map(r => ({
      ...r,
      ...(r.rent ? { rent: fmtMoney(parseMoney(r.rent) / 1.025, 2) } : {}),
      ...(r.annual ? { annual: fmtMoney(parseMoney(r.annual) / 1.025, 0) } : {}),
    })),
  }))
}

const isSilentCell = (v: string | undefined) => !v || v.trim() === "" || v.trim() === "-"

/** A cell's versions across documents, oldest first, keeping only the documents where the value changed. */
function cellHistory(milestones: Milestone[], rowIndex: number, key: string): { value: string; milestone: Milestone }[] {
  const out: { value: string; milestone: Milestone }[] = []
  for (const m of milestones) {
    const v = m.rows[rowIndex]?.[key]
    if (isSilentCell(v)) continue
    if (out.length === 0 || out[out.length - 1].value !== v) out.push({ value: v, milestone: m })
  }
  return out
}

function ScheduleCell({ table, value, history, onOpen, onOpenDoc }: { table: AbstractTable; value: string | undefined; history: { value: string; milestone: Milestone }[]; onOpen: (c: Citation) => void; onOpenDoc: (m: Milestone) => void }) {
  if (isSilentCell(value)) return <span className="italic text-muted-foreground">{SILENT_LABEL}</span>
  return (
    <div className="flex items-center gap-1.5">
      {table.citation ? (
        <Button variant="link" size="sm" className="h-auto p-0 font-normal tabular-nums" onClick={() => onOpen(table.citation!)} aria-label={`${value}, open source for ${table.label}`}>{value}</Button>
      ) : (
        <span>{value}</span>
      )}
      {history.length > 1 && (
        <Popover>
          <PopoverTrigger render={<Button variant="ghost" size="xs" className="text-primary" aria-label={`${value} history, ${history.length} versions`} />}>
            <Clock />{history.length}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 gap-2">
            <p className="text-sm font-semibold text-foreground">Cell history</p>
            <ul className="flex flex-col gap-1">
              {[...history].reverse().map((h, i) => (
                <li key={h.milestone.id}>
                  <Button variant="outline" className="h-auto w-full flex-col items-start gap-0.5 whitespace-normal px-2.5 py-1.5 text-start" onClick={() => onOpenDoc(h.milestone)}>
                    <span className="text-sm font-medium text-foreground">{h.value}</span>
                    <span className="text-xs font-normal text-muted-foreground">{h.milestone.label}{i === 0 ? ", current" : ""} · {h.milestone.filename}</span>
                    <span className="text-xs font-normal text-muted-foreground">Execution date: {fmtDate(h.milestone.date)}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}

function TableGrid({ table, rows, rowIndexes, milestones, onOpen }: { table: AbstractTable; rows: Record<string, string>[]; rowIndexes?: number[]; milestones?: Milestone[]; onOpen: (c: Citation) => void }) {
  const openDoc = (m: Milestone) => onOpen({ category: m.label, page: table.citation?.page ?? 1, para: table.citation?.para ?? "" })
  return (
    <Table>
      <TableHeader>
        <TableRow>{table.columns.map(c => <TableHead key={c.key} className={c.align === "right" ? "text-right" : undefined}>{c.label}</TableHead>)}</TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r, ri) => {
          const i = rowIndexes?.[ri] ?? ri
          return (
          <TableRow key={i}>
            {table.columns.map(c => (
              <TableCell key={c.key} className={cn("text-sm", c.align === "right" && "text-right tabular-nums")}>
                <div className={cn("flex", c.align === "right" && "justify-end")}>
                  <ScheduleCell table={table} value={r[c.key]} history={milestones ? cellHistory(milestones, i, c.key) : []} onOpen={onOpen} onOpenDoc={openDoc} />
                </div>
              </TableCell>
            ))}
          </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

export interface ScheduleTableProps {
  table: AbstractTable
  /** Indexes of the rows to show (a search narrows the table to its matching rows). All rows when omitted. */
  rowIndexes?: number[]
  docs: ViewerDoc[]
  onOpen: (c: Citation) => void
  className?: string
}

/** A schedule table with a source button and, when more than one document touched it, a history button. */
export const ScheduleTable = React.forwardRef<HTMLDivElement, ScheduleTableProps>(function ScheduleTable({ table, rowIndexes, docs, onOpen, className }, ref) {
  const milestones = React.useMemo(() => scheduleMilestones(table, docs), [table, docs])
  const [historyOpen, setHistoryOpen] = React.useState(false)
  // Newest first; a document whose snapshot has no value in any cell is dropped.
  const snapshots = React.useMemo(() => [...milestones].reverse().filter(m => m.rows.some(r => table.columns.some(c => !isSilentCell(r[c.key])))), [milestones, table.columns])
  return (
    <div ref={ref} className={cn("flex flex-col gap-2 pt-2", className)}>
      <div className="flex items-center gap-2">
        <p className="text-sm font-semibold text-foreground">{table.label}</p>
        {table.citation && <Button variant="ghost" size="xs" className="text-primary" onClick={() => onOpen(table.citation!)}><FileText />Source</Button>}
        {milestones.length > 1 && (
          <Tooltip>
            <TooltipTrigger render={<Button variant="ghost" size="xs" className="text-primary" aria-label={`${table.label} history, ${milestones.length} documents`} onClick={() => setHistoryOpen(true)} />}>
              <History />{milestones.length}
            </TooltipTrigger>
            <TooltipContent>View how this table changed across documents</TooltipContent>
          </Tooltip>
        )}
      </div>
      <TableGrid table={table} rows={rowIndexes ? rowIndexes.map(i => table.rows[i]) : table.rows} rowIndexes={rowIndexes} milestones={milestones} onOpen={onOpen} />
      {milestones.length > 1 && (
        <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
          <DialogContent className="sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>{table.label} history</DialogTitle>
              <DialogDescription>Every document that changed this table, newest first.</DialogDescription>
            </DialogHeader>
            <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto">
              {snapshots.map((m, i) => (
                <section key={m.id} className="flex flex-col gap-1">
                  <h3 className="text-sm font-semibold text-foreground">{m.label}{i === 0 ? ", current" : ""}</h3>
                  <p className="text-sm text-muted-foreground">{m.filename} · Execution date: {fmtDate(m.date)}</p>
                  <TableGrid table={table} rows={m.rows} onOpen={onOpen} />
                </section>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
})
