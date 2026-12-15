import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from "@/components/ui/item"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { DocumentViewer } from "@/components/document-viewer"
import type { Lease } from "@/components/leases-page"
import {
  buildAbstract, fmtDate,
  type AbstractField, type AbstractTable, type Citation, type CriticalDate, type ViewerDoc, type ViewerDocStatus,
} from "@/lib/abstract-data"
import { Clock, Download, Eye, FileSpreadsheet, FileText, FileType2, Search } from "lucide-react"

// Abstract page, modeled on the VTS app's document vault abstract profile. Four tabs: the abstract
// itself, the documents it was read from, a timeline of those documents and the critical dates.
// Every value links back to the page of the document it came from.

const STATUS_LABEL: Record<ViewerDocStatus, string> = { expert_verified: "Expert verified", processing: "Processing", not_processed: "Not abstracted" }
const STATUS_CLS: Record<ViewerDocStatus, string> = {
  expert_verified: "border-success/20 bg-success/10 text-success-text",
  processing: "border-warning/20 bg-warning/10 text-warning-text",
  not_processed: "border-border bg-muted text-muted-foreground",
}

interface ViewerTarget { docId?: string; citation?: Citation }

// ─── Abstract tab ─────────────────────────────────────────────────────────────

function ValueCell({ field, onOpen }: { field: AbstractField; onOpen: (c: Citation) => void }) {
  const history = field.history && field.history.length > 1 ? field.history : null
  return (
    <div className="flex items-start gap-2">
      {field.citation && !field.silent ? (
        <button onClick={() => onOpen(field.citation!)} className="text-start text-sm font-medium text-foreground underline-offset-2 hover:text-primary hover:underline">
          {field.value}
        </button>
      ) : (
        <span className={cn("text-sm", field.silent ? "text-muted-foreground" : "font-medium text-foreground")}>{field.value}</span>
      )}
      {history && (
        <Popover>
          <PopoverTrigger render={<Button variant="ghost" size="xs" className="text-primary" aria-label={`${field.label} history, ${history.length} versions`} />}>
            <Clock />{history.length}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 gap-2">
            <p className="text-sm font-semibold text-foreground">{field.label} history</p>
            <ul className="flex flex-col gap-1">
              {[...history].reverse().map((h, i) => (
                <li key={i}>
                  <button onClick={() => onOpen(h.citation)} className="flex w-full flex-col rounded-lg border border-border px-2.5 py-1.5 text-start transition-colors hover:bg-muted/50">
                    <span className="text-sm font-medium text-foreground">{h.value}</span>
                    <span className="text-xs text-muted-foreground">{h.label}{i === 0 ? ", current" : ""} · {fmtDate(h.date)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}

function ScheduleTable({ table, onOpen }: { table: AbstractTable; onOpen: (c: Citation) => void }) {
  return (
    <div className="flex flex-col gap-2 pt-2">
      <div className="flex items-center gap-2">
        <p className="text-sm font-semibold text-foreground">{table.label}</p>
        {table.citation && <Button variant="ghost" size="xs" className="text-primary" onClick={() => onOpen(table.citation!)}><FileText />Source</Button>}
      </div>
      <Table>
        <TableHeader>
          <TableRow>{table.columns.map(c => <TableHead key={c.key} className={c.align === "right" ? "text-right" : undefined}>{c.label}</TableHead>)}</TableRow>
        </TableHeader>
        <TableBody>
          {table.rows.map((r, i) => (
            <TableRow key={i}>{table.columns.map(c => <TableCell key={c.key} className={cn("text-sm", c.align === "right" && "text-right tabular-nums")}>{r[c.key]}</TableCell>)}</TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function AbstractTab({ lease, onOpen }: { lease: Lease; onOpen: (t: ViewerTarget) => void }) {
  const abstract = React.useMemo(() => buildAbstract(lease), [lease])
  const [search, setSearch] = React.useState("")
  const [hideSilent, setHideSilent] = React.useState(true)
  const q = search.trim().toLowerCase()

  const visible = (f: AbstractField) => (hideSilent ? !f.silent : true) && (!q || `${f.label} ${f.value}`.toLowerCase().includes(q))
  const categories = abstract.categories
    .map(c => ({
      ...c,
      sections: c.sections
        .map(s => ({ ...s, fields: s.fields.filter(visible), tables: (s.tables ?? []).filter(t => !q || t.label.toLowerCase().includes(q) || s.fields.some(visible)) }))
        .filter(s => s.fields.length > 0 || (s.tables?.length ?? 0) > 0),
    }))
    .filter(c => c.sections.length > 0)

  const open = (c: Citation) => onOpen({ citation: c, docId: abstract.docs.find(d => d.category === c.category)?.id })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <InputGroup className="max-w-sm">
          <InputGroupAddon><Search /></InputGroupAddon>
          <InputGroupInput value={search} onChange={e => setSearch(e.target.value)} placeholder="Search the abstract…" aria-label="Search the abstract" />
        </InputGroup>
        <div className="flex items-center gap-2"><Switch id="abstract-silent" size="sm" checked={hideSilent} onCheckedChange={c => setHideSilent(Boolean(c))} /><Label htmlFor="abstract-silent" className="font-normal">Hide silent fields</Label></div>
        <div className="ml-auto">
          <ExportMenu />
        </div>
      </div>

      {categories.length === 0 ? (
        <Empty><EmptyHeader><EmptyDescription>No fields match your search.</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <Accordion multiple defaultValue={["overview", "economics"]} key={q ? "search" : "browse"}>
          {categories.map(c => (
            <AccordionItem key={c.key} value={c.key}>
              <AccordionTrigger className="text-base font-semibold">{c.label}</AccordionTrigger>
              <AccordionContent>
                <div className="flex flex-col gap-5">
                  {c.sections.map(s => (
                    <section key={s.key} aria-label={s.label} className="flex flex-col gap-1">
                      <h3 className="text-sm font-semibold text-foreground">{s.label}</h3>
                      <dl className="flex flex-col divide-y divide-border/60 rounded-xl border border-border bg-card px-4">
                        {s.fields.map(f => (
                          <div key={f.path} className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[14rem_1fr] sm:gap-4">
                            <dt className="text-sm text-muted-foreground">{f.label}</dt>
                            <dd><ValueCell field={f} onOpen={open} /></dd>
                          </div>
                        ))}
                      </dl>
                      {s.tables?.map(t => <ScheduleTable key={t.path} table={t} onOpen={open} />)}
                    </section>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </div>
  )
}

function ExportMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        <Download />Export
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem className="gap-2 text-sm"><FileType2 className="h-3.5 w-3.5" />Download as PDF</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Download as Excel</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ─── Documents tab ────────────────────────────────────────────────────────────

function DocumentsTab({ docs, onOpen }: { docs: ViewerDoc[]; onOpen: (t: ViewerTarget) => void }) {
  const [search, setSearch] = React.useState("")
  const q = search.trim().toLowerCase()
  const filtered = docs.filter(d => !q || `${d.filename} ${d.category} ${fmtDate(d.uploaded)}`.toLowerCase().includes(q))
  const categories = Array.from(new Set(filtered.map(d => d.category)))
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">Lease documents</h2>
        <p className="text-sm text-muted-foreground">Every document stored for this lease. Leases and amendments are abstracted by VTS experts.</p>
      </div>
      <InputGroup className="max-w-sm">
        <InputGroupAddon><Search /></InputGroupAddon>
        <InputGroupInput value={search} onChange={e => setSearch(e.target.value)} placeholder="Search documents…" aria-label="Search documents" />
      </InputGroup>
      {categories.length === 0 ? (
        <Empty><EmptyHeader><EmptyDescription>No documents match your search.</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <Accordion multiple defaultValue={categories} key={q ? "search" : "browse"}>
          {categories.map(cat => (
            <AccordionItem key={cat} value={cat}>
              <AccordionTrigger className="text-sm font-semibold">{cat}</AccordionTrigger>
              <AccordionContent>
                <ItemGroup>
                  {filtered.filter(d => d.category === cat).map((d, i, arr) => (
                    <React.Fragment key={d.id}>
                      <Item size="sm">
                        <ItemMedia variant="icon"><FileText /></ItemMedia>
                        <ItemContent>
                          <ItemTitle>{d.filename}</ItemTitle>
                          <ItemDescription>Uploaded {fmtDate(d.uploaded)}</ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <Badge variant="outline" className={cn("font-medium", STATUS_CLS[d.status ?? "not_processed"])}>{STATUS_LABEL[d.status ?? "not_processed"]}</Badge>
                          <Button variant="outline" size="sm" onClick={() => onOpen({ docId: d.id })}><Eye />View</Button>
                        </ItemActions>
                      </Item>
                      {i < arr.length - 1 && <ItemSeparator />}
                    </React.Fragment>
                  ))}
                </ItemGroup>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </div>
  )
}

// ─── Timeline tab ─────────────────────────────────────────────────────────────

function TimelineTab({ entries, docs, onOpen }: { entries: ReturnType<typeof buildAbstract>["timeline"]; docs: ViewerDoc[]; onOpen: (t: ViewerTarget) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">Lease timeline</h2>
        <p className="text-sm text-muted-foreground">Documents in this lease, newest first, and what each one changed.</p>
      </div>
      <ItemGroup>
        {entries.map((e, i) => {
          const doc = docs.find(d => d.category === e.category)
          return (
            <React.Fragment key={e.id}>
              <Item size="sm">
                <ItemMedia variant="icon"><FileText /></ItemMedia>
                <ItemContent>
                  <ItemTitle>{e.title}</ItemTitle>
                  <ItemDescription>{fmtDate(e.date)} · {e.summary}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Badge variant="secondary">{e.category}</Badge>
                  {doc && <Button variant="outline" size="sm" onClick={() => onOpen({ docId: doc.id })}><Eye />View</Button>}
                </ItemActions>
              </Item>
              {i < entries.length - 1 && <ItemSeparator />}
            </React.Fragment>
          )
        })}
      </ItemGroup>
    </div>
  )
}

// ─── Critical dates tab ───────────────────────────────────────────────────────

const dayDiff = (isoDate: string) => Math.round((new Date(`${isoDate}T12:00:00`).getTime() - Date.now()) / 86_400_000)

function CriticalDatesTab({ dates, onOpenSource }: { dates: CriticalDate[]; onOpenSource: (d: CriticalDate) => void }) {
  const columns = React.useMemo<ColumnDef<CriticalDate, unknown>[]>(() => [
    { accessorKey: "label", header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Event" />, cell: ({ row }) => <span className="text-sm font-medium text-foreground">{row.original.label}</span> },
    { accessorKey: "date", header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Date" />, cell: ({ row }) => <span className="whitespace-nowrap text-sm">{fmtDate(row.original.date)}</span> },
    { id: "when", enableSorting: false, header: () => "Status", cell: ({ row }) => {
      const d = dayDiff(row.original.date)
      return d < 0
        ? <Badge variant="outline" className="border-border bg-muted font-medium text-muted-foreground">Past</Badge>
        : <Badge variant="outline" className={cn("font-medium", d <= 365 ? "border-warning/20 bg-warning/10 text-warning-text" : "border-success/20 bg-success/10 text-success-text")}>{d <= 365 ? `In ${d} days` : "Upcoming"}</Badge>
    } },
    { accessorKey: "note", header: () => "Note", cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.note}</span> },
    { id: "source", enableSorting: false, header: () => null, cell: ({ row }) => <div className="flex justify-end"><Button variant="outline" size="sm" onClick={() => onOpenSource(row.original)}><FileText />Source</Button></div> },
  ], [onOpenSource])
  return (
    <DataTable data={{ columns, rows: dates, getRowId: d => d.id, initialSorting: [{ id: "date", desc: false }], emptyMessage: "No critical dates in this abstract.", features: { globalFilter: false, columnFilters: false, columnVisibility: false, pagination: false } }} />
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function AbstractPage({ lease, className }: { lease: Lease; className?: string }) {
  const abstract = React.useMemo(() => buildAbstract(lease), [lease])
  const [tab, setTab] = React.useState("summary")
  const [target, setTarget] = React.useState<ViewerTarget | null>(null)
  const [viewerOpen, setViewerOpen] = React.useState(false)

  const open = React.useCallback((t: ViewerTarget) => { setTarget(t); setViewerOpen(true) }, [])
  const openCriticalSource = React.useCallback((d: CriticalDate) => {
    const field = abstract.categories.flatMap(c => c.sections.flatMap(s => s.fields)).find(f => f.path === d.source)
    open({ docId: abstract.docs.find(x => x.category === field?.citation?.category)?.id, citation: field?.citation })
  }, [abstract, open])

  const tabs = [
    { value: "summary", label: "Abstract" },
    { value: "documents", label: "Documents" },
    { value: "timeline", label: "Timeline" },
    { value: "critical_dates", label: "Critical dates" },
  ]

  return (
    <div className={cn("flex flex-col gap-4 pb-8", className)}>
      <div className={cardBase}>
        <Tabs value={tab} onValueChange={v => setTab(v)} className="w-full">
          <TabsList variant="line" className="mb-4 max-w-full justify-start overflow-x-auto">
            {tabs.map(t => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
          </TabsList>
          <TabsContent value="summary"><AbstractTab lease={lease} onOpen={open} /></TabsContent>
          <TabsContent value="documents"><DocumentsTab docs={abstract.docs} onOpen={open} /></TabsContent>
          <TabsContent value="timeline"><TimelineTab entries={abstract.timeline} docs={abstract.docs} onOpen={open} /></TabsContent>
          <TabsContent value="critical_dates"><CriticalDatesTab dates={abstract.criticalDates} onOpenSource={openCriticalSource} /></TabsContent>
        </Tabs>
      </div>
      <DocumentViewer
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        lease={lease}
        docs={abstract.docs}
        initialDocId={target?.docId}
        initialCitation={target?.citation}
      />
    </div>
  )
}

