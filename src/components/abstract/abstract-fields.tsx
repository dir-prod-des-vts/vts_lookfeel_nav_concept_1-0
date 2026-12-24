import * as React from "react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { formatIsoDate, SILENT_LABEL, tableMilestones, type AbstractDocument, type AbstractField, type AbstractTable, type Citation, type FieldVersion, type TableCell as TableCellModel, type TableMilestone } from "@/api/abstract"
import { isLongValue } from "@/data/abstraction"
import { Clock, FileText, History } from "lucide-react"

// Field blocks for the abstract tab: a two column field grid, citation buttons, field history popovers
// and schedule tables with a document by document history.

export { SILENT_LABEL }

const docFor = (docs: AbstractDocument[], v: FieldVersion) => docs.find(d => d.id === v.documentId)

export interface ValueCellProps {
  field: AbstractField
  docs: AbstractDocument[]
  onOpen: (c: Citation) => void
  className?: string
}

/** One value: a citation button when the value was read from a document, muted italic when silent. */
export const ValueCell = React.forwardRef<HTMLDivElement, ValueCellProps>(function ValueCell({ field, docs, onOpen, className }, ref) {
  const history = field.history.length > 1 ? field.history : null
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
                  <Button variant="outline" className="h-auto w-full flex-col items-start gap-0.5 whitespace-normal px-2.5 py-1.5 text-start" disabled={!h.citation} onClick={() => { if (h.citation) onOpen(h.citation) }}>
                    <span className="text-sm font-medium text-foreground">{h.value}</span>
                    <span className="text-xs font-normal text-muted-foreground">{h.label}{i === 0 ? ", current" : ""} · {docFor(docs, h)?.filename ?? h.label}</span>
                    <span className="text-xs font-normal text-muted-foreground">Execution date: {formatIsoDate(h.date)}</span>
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
  docs: AbstractDocument[]
  onOpen: (c: Citation) => void
  /** The scope a field applies to when it differs from the section, e.g. the building for parking. */
  appliesTo?: (f: AbstractField) => string | undefined
  className?: string
}

function FieldRow({ field, docs, onOpen }: { field: AbstractField; docs: AbstractDocument[]; onOpen: (c: Citation) => void }) {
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

type Row = Record<string, TableCellModel>

/** A cell's versions, oldest first. Shown as a history button when more than one document set the value. */
function ScheduleCell({ table, cell, showHistory, docs, onOpen }: { table: AbstractTable; cell: TableCellModel | undefined; showHistory: boolean; docs: AbstractDocument[]; onOpen: (c: Citation) => void }) {
  if (!cell || cell.silent) return <span className="italic text-muted-foreground">{SILENT_LABEL}</span>
  const source = cell.citation ?? table.citation
  const history = showHistory ? cell.history : []
  return (
    <div className="flex items-center gap-1.5">
      {source ? (
        <Button variant="link" size="sm" className="h-auto p-0 font-normal tabular-nums" onClick={() => onOpen(source)} aria-label={`${cell.value}, open source for ${table.label}`}>{cell.value}</Button>
      ) : (
        <span>{cell.value}</span>
      )}
      {history.length > 1 && (
        <Popover>
          <PopoverTrigger render={<Button variant="ghost" size="xs" className="text-primary" aria-label={`${cell.value} history, ${history.length} versions`} />}>
            <Clock />{history.length}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 gap-2">
            <p className="text-sm font-semibold text-foreground">Cell history</p>
            <ul className="flex flex-col gap-1">
              {[...history].reverse().map((h, i) => (
                <li key={`${h.documentId}-${i}`}>
                  <Button variant="outline" className="h-auto w-full flex-col items-start gap-0.5 whitespace-normal px-2.5 py-1.5 text-start" disabled={!(h.citation ?? table.citation)} onClick={() => { const c = h.citation ?? table.citation; if (c) onOpen(c) }}>
                    <span className="text-sm font-medium text-foreground">{h.value}</span>
                    <span className="text-xs font-normal text-muted-foreground">{h.label}{i === 0 ? ", current" : ""} · {docFor(docs, h)?.filename ?? h.label}</span>
                    <span className="text-xs font-normal text-muted-foreground">Execution date: {formatIsoDate(h.date)}</span>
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

function TableGrid({ table, rows, rowIndexes, showHistory, docs, onOpen }: { table: AbstractTable; rows: Row[]; rowIndexes?: number[]; showHistory: boolean; docs: AbstractDocument[]; onOpen: (c: Citation) => void }) {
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
                  <ScheduleCell table={table} cell={r[c.key]} showHistory={showHistory} docs={docs} onOpen={onOpen} />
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
  docs: AbstractDocument[]
  onOpen: (c: Citation) => void
  className?: string
}

/** A schedule table with a source button and, when more than one document touched it, a history button. */
export const ScheduleTable = React.forwardRef<HTMLDivElement, ScheduleTableProps>(function ScheduleTable({ table, rowIndexes, docs, onOpen, className }, ref) {
  const milestones = React.useMemo<TableMilestone[]>(() => tableMilestones(table, docs), [table, docs])
  const [historyOpen, setHistoryOpen] = React.useState(false)
  // Newest first; a document whose snapshot has no value in any cell is dropped.
  const snapshots = React.useMemo(() => [...milestones].reverse().filter(m => m.rows.some(r => table.columns.some(c => r[c.key] && !r[c.key].silent))), [milestones, table.columns])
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
      <TableGrid table={table} rows={rowIndexes ? rowIndexes.map(i => table.rows[i]) : table.rows} rowIndexes={rowIndexes} showHistory docs={docs} onOpen={onOpen} />
      {milestones.length > 1 && (
        <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
          <DialogContent className="sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>{table.label} history</DialogTitle>
              <DialogDescription>Every document that changed this table, newest first.</DialogDescription>
            </DialogHeader>
            <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto">
              {snapshots.map((m, i) => (
                <section key={m.documentId} className="flex flex-col gap-1">
                  <h3 className="text-sm font-semibold text-foreground">{m.label}{i === 0 ? ", current" : ""}</h3>
                  <p className="text-sm text-muted-foreground">{m.filename} · Execution date: {formatIsoDate(m.date)}</p>
                  <TableGrid table={table} rows={m.rows} showHistory={false} docs={docs} onOpen={onOpen} />
                </section>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
})
