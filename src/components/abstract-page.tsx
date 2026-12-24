import * as React from "react"
import { toast } from "sonner"
import { usePageChat, type ChatCommand } from "@/contexts/chat-pattern"
import { usePageAnswer } from "@/api/assistant"
import { cn, cardBase } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { DocStatusLabel, DOC_STATUS_LABEL } from "@/components/doc-status-label"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty"
import { ErrorState } from "@/components/ui/error-state"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from "@/components/ui/item"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { abstractDocToViewerDoc, DocumentViewer } from "@/components/document-viewer"
import { UploadDialog, type UploadDialogProps } from "@/components/abstraction/upload-dialog"
import type { Lease } from "@/components/leases-page"
import { AbstractSummaryTab } from "@/components/abstract/abstract-summary-tab"
import { useAbstractUpload } from "@/components/abstract/use-abstract-upload"
import { useMinDelay } from "@/components/abstract/use-min-delay"
import {
  formatIsoDate, saveExportFile, useAbstract, useDownloadDocument,
  type AbstractDocument, type AbstractRef, type AbstractFlags, type AbstractView, type Citation, type CriticalDate, type TimelineEvent, type ViewerDocRef,
} from "@/api/abstract"
import { abstractStatusTag, resolveDocStatus, type FeatureFlags, parseAbstractTab, TODAY, type AbstractTab } from "@/data/abstraction"
import { CircleCheck, Download, Ellipsis, Eye, FileText, Search, Upload } from "lucide-react"

// Abstract page, modeled on the VTS app's document vault abstract profile. Four tabs: the abstract
// itself, the documents it was read from, a timeline of those documents and the critical dates.
// Every value links back to the page of the document it came from.

interface ViewerTarget { docId?: string; citation?: Citation }

// ─── Documents tab ────────────────────────────────────────────────────────────

/** With the out of scope flag on, non-abstractable documents with an empty or processing status read Out of scope. */
function DocStatus({ doc, flags }: { doc: AbstractDocument; flags: AbstractFlags }) {
  const featureFlags: FeatureFlags = { abstractionContact: false, ...flags }
  const resolved = resolveDocStatus({ category: doc.categorySlug, status: doc.status === "processing" ? "processing" : null }, featureFlags)
  if (resolved?.label !== "Out of scope") return <DocStatusLabel status={doc.status ?? undefined} />
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}><Badge variant="neutral">{resolved.label}</Badge></TooltipTrigger>
      <TooltipContent className="max-w-64">{resolved.tooltip}</TooltipContent>
    </Tooltip>
  )
}

function DocumentsTab({ docs, flags, canUpload, assetName, tenantName, onOpen, onDownload, onUpload, uploadStage }: { docs: AbstractDocument[]; flags: AbstractFlags; canUpload: boolean; assetName: string; tenantName: string; onOpen: (t: ViewerTarget) => void; onDownload: (d: AbstractDocument) => void; onUpload: UploadDialogProps["onSubmit"]; uploadStage?: number }) {
  const [search, setSearch] = React.useState("")
  const [uploadOpen, setUploadOpen] = React.useState(false)
  const q = search.trim().toLowerCase()
  const filtered = docs.filter(d => !q || `${d.filename} ${d.category} ${formatIsoDate(d.uploadedAt)} ${d.status ? DOC_STATUS_LABEL[d.status] : ""}`.toLowerCase().includes(q))
  // Folders: Master lease first, then A to Z.
  const sortFolders = (list: string[]) => [...list].sort((a, b) => (a === "Master lease" ? -1 : b === "Master lease" ? 1 : a.localeCompare(b)))
  const categories = sortFolders(Array.from(new Set(filtered.map(d => d.category))))
  // Folders start collapsed; while searching every matching folder is open, clearing restores the manual state.
  const [manualOpen, setManualOpen] = React.useState<string[]>([])
  const openValue = q ? categories : manualOpen
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">Lease documents</h2>
        <p className="text-sm text-muted-foreground">All documents related to this lease agreement</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <InputGroup className="max-w-sm">
          <InputGroupAddon><Search /></InputGroupAddon>
          <InputGroupInput value={search} onChange={e => setSearch(e.target.value)} placeholder="Search documents by name, type or content..." aria-label="Search documents" />
        </InputGroup>
        {canUpload && <Button variant="outline" className="ml-auto" onClick={() => setUploadOpen(true)}><Upload />Upload document(s)</Button>}
      </div>
      {canUpload && <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} assetName={assetName} tenantName={tenantName} onSubmit={onUpload} stageIndex={uploadStage} />}
      {categories.length === 0 ? (
        <Empty><EmptyHeader>{docs.length > 0 && <EmptyMedia variant="icon"><FileText /></EmptyMedia>}<EmptyDescription>{docs.length === 0 ? "No documents" : `No documents found matching "${search.trim()}".`}</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <Accordion multiple value={openValue} onValueChange={v => { if (!q) setManualOpen(v as string[]) }}>
          {categories.map(cat => (
            <AccordionItem key={cat} value={cat}>
              <AccordionTrigger className="text-sm font-semibold"><span className="flex-1 text-left">{cat}</span><span className="mr-2 text-sm font-normal tabular-nums text-muted-foreground">{filtered.filter(d => d.category === cat).length}</span></AccordionTrigger>
              <AccordionContent>
                <ItemGroup>
                  {filtered.filter(d => d.category === cat).map((d, i, arr) => (
                    <React.Fragment key={d.id}>
                      <Item size="sm">
                        <ItemMedia variant="icon"><FileText /></ItemMedia>
                        <ItemContent>
                          <ItemTitle>{d.filename}</ItemTitle>
                          <ItemDescription>Uploaded {formatIsoDate(d.uploadedAt)}</ItemDescription>
                        </ItemContent>
                        <ItemActions>
                          <DocStatus doc={d} flags={flags} />
                          <Button variant="outline" size="sm" onClick={() => onOpen({ docId: d.id })}><Eye />View document</Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${d.filename}`} />}><Ellipsis /></DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => onOpen({ docId: d.id })}><Eye />View</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => onDownload(d)}><Download />Download</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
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

function TimelineTab({ events }: { events: TimelineEvent[] }) {
  // Newest execution date first. The data layer builds the timeline from the documents' dates.
  const sorted = React.useMemo(() => [...events].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")), [events])
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base font-semibold text-foreground">Document timeline</h2>
      {sorted.length === 0 && <Empty><EmptyHeader><EmptyDescription>There are no verified documents for this building</EmptyDescription></EmptyHeader></Empty>}
      <ItemGroup>
        {sorted.map(e => (
          <Item key={e.id} size="sm">
            <ItemMedia variant="icon"><CircleCheck className="text-success" /></ItemMedia>
            <ItemContent>
              <ItemTitle>{e.title}</ItemTitle>
              {e.category && <ItemDescription>{e.category}</ItemDescription>}
              <ItemDescription>Execution date: {formatIsoDate(e.date)}</ItemDescription>
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
    </div>
  )
}

// ─── Critical dates tab ───────────────────────────────────────────────────────

const dayDiff = (isoDate: string) => Math.round((new Date(`${isoDate}T12:00:00`).getTime() - new Date(`${TODAY}T12:00:00`).getTime()) / 86_400_000)

function CriticalDatesTab({ dates, onOpenSource }: { dates: CriticalDate[]; onOpenSource: (d: CriticalDate) => void }) {
  // The note column shows only when the data has notes. The real API has none.
  const hasNotes = dates.some(d => d.note)
  const columns = React.useMemo<ColumnDef<CriticalDate, unknown>[]>(() => [
    { accessorKey: "label", header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Event" />, cell: ({ row }) => <span className="text-sm font-medium text-foreground">{row.original.label}</span> },
    { id: "date", accessorFn: row => row.date ?? undefined, sortUndefined: "last", header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Date" />, cell: ({ row }) => row.original.date
      ? <span className="whitespace-nowrap text-sm">{formatIsoDate(row.original.date)}</span>
      : <span className="text-sm italic text-muted-foreground">Silent</span> },
    { id: "when", enableSorting: false, header: () => "Status", cell: ({ row }) => {
      if (!row.original.date) return null
      const d = dayDiff(row.original.date)
      return d < 0
        ? <Badge variant="neutral">Past</Badge>
        : <Badge variant={d <= 365 ? "warning" : "success"}>{d <= 365 ? `In ${d} days` : "Upcoming"}</Badge>
    } },
    ...(hasNotes ? [{ accessorKey: "note", header: () => "Note", cell: ({ row }: { row: { original: CriticalDate } }) => <span className="text-sm text-muted-foreground">{row.original.note}</span> } as ColumnDef<CriticalDate, unknown>] : []),
    { id: "source", enableSorting: false, header: () => null, cell: ({ row }) => row.original.date
      ? <div className="flex justify-end"><Button variant="outline" size="sm" onClick={() => onOpenSource(row.original)}><FileText />Source</Button></div>
      : null },
  ], [onOpenSource, hasNotes])
  return (
    <DataTable data={{ columns, rows: dates, getRowId: d => d.key, initialSorting: [{ id: "date", desc: false }], emptyMessage: "No critical dates in this abstract.", features: { globalFilter: false, columnFilters: false, columnVisibility: false, pagination: false } }} />
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const TAB_PARAM = "tab"
const readTab = (): AbstractTab => parseAbstractTab(new URLSearchParams(window.location.search).get(TAB_PARAM))
/** The active tab lives in ?tab= and is removed from the URL for the default tab. */
function writeTab(tab: AbstractTab) {
  const url = new URL(window.location.href)
  if (tab === "summary") url.searchParams.delete(TAB_PARAM)
  else url.searchParams.set(TAB_PARAM, tab)
  window.history.replaceState(window.history.state, "", url)
}

const TAB_LABEL: Record<AbstractTab, string> = { summary: "Abstract", documents: "Documents", timeline: "Timeline", critical_dates: "Critical dates" }
const TAB_ORDER: AbstractTab[] = ["summary", "documents", "timeline", "critical_dates"]
const LOAD_DELAY_MS = 450


/** The page header already names the tenant, suite and size, so this strip carries only what is specific to the abstract: its review status and last edit. */
function AbstractHeader({ abstract }: { abstract: AbstractView }) {
  const tag = abstractStatusTag(abstract.documents.map(d => ({ status: d.status ?? null })))
  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-4">
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex shrink-0" />}>
          <Badge variant={tag.tone === "success" ? "success" : "neutral"}>{tag.label}</Badge>
        </TooltipTrigger>
        <TooltipContent className="max-w-64">{tag.tooltip}</TooltipContent>
      </Tooltip>
      <p className="text-sm text-muted-foreground">
        Modified {formatIsoDate(abstract.modifiedAt)}
      </p>
    </header>
  )
}

function AbstractLoading() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Loading abstract">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

type AbstractChatCommand = { kind: "tab"; value: AbstractTab } | { kind: "hide-silent" } | { kind: "show-silent" }
const ABSTRACT_SUGGESTIONS = [
  { label: "Summarize this lease", prompt: "Summarize this lease" },
  { label: "When does the lease expire?", prompt: "When does the lease expire?" },
  { label: "What are the renewal options?", prompt: "What are the renewal options?" },
]
const ABSTRACT_COMMANDS: ChatCommand[] = [
  { label: "Summarize this lease", reply: "", ask: "Summarize this lease" },
  { label: "When does the lease expire?", reply: "", ask: "When does the lease expire?" },
  { label: "What are the renewal options?", reply: "", ask: "What are the renewal options?" },
  { label: "Show the abstract", reply: "You are on the abstract.", cmd: { kind: "tab", value: "summary" } satisfies AbstractChatCommand },
  { label: "Show the documents", reply: "You are on the documents.", cmd: { kind: "tab", value: "documents" } satisfies AbstractChatCommand },
  { label: "Show the timeline", reply: "You are on the timeline.", cmd: { kind: "tab", value: "timeline" } satisfies AbstractChatCommand },
  { label: "Show the critical dates", reply: "You are on the critical dates.", cmd: { kind: "tab", value: "critical_dates" } satisfies AbstractChatCommand },
  { label: "Hide silent fields", reply: "Silent fields are hidden.", cmd: { kind: "hide-silent" } satisfies AbstractChatCommand },
  { label: "Show silent fields", reply: "Silent fields are shown.", cmd: { kind: "show-silent" } satisfies AbstractChatCommand },
]

export interface AbstractPageProps {
  /** Lookup key for the abstract in mock mode, and the names the viewer shows. Not used for the abstract's content. */
  lease?: Lease
  /** The abstract to load. Live mode needs it (doc vault documents carry it as `abstract_id`). Mock mode finds the abstract by the lease. */
  abstractId?: string | null
  className?: string
}

export const AbstractPage = React.forwardRef<HTMLDivElement, AbstractPageProps>(function AbstractPage({ lease, abstractId = null, className }, ref) {
  const abstractRef = React.useMemo<AbstractRef>(() => ({ abstractId, leaseId: lease?.id ?? null, tenantName: lease?.tenant ?? null, assetName: lease?.asset ?? null }), [abstractId, lease?.id, lease?.tenant, lease?.asset])
  const [attempt, setAttempt] = React.useState(0)
  const query = useAbstract(abstractRef)
  const abstract = query.data
  const upload = useAbstractUpload(abstractRef, abstract)
  const downloader = useDownloadDocument()
  // Search and the silent fields switch live above the tabs so they survive tab changes.
  const [summarySearch, setSummarySearch] = React.useState("")
  const [summaryHideSilent, setSummaryHideSilent] = React.useState(false)
  const [tab, setTab] = React.useState<AbstractTab>(readTab)
  const [target, setTarget] = React.useState<ViewerTarget | null>(null)
  const [viewerOpen, setViewerOpen] = React.useState(false)

  // The load shows its skeleton for a short time in mock mode (the mock answers at once).
  const waiting = useMinDelay(LOAD_DELAY_MS, `${lease?.id ?? abstractId ?? ""}:${attempt}`)
  const phase: "loading" | "ready" | "error" = waiting || query.isLoading || (query.isFetching && !abstract) ? "loading" : query.error || !abstract ? "error" : "ready"
  const retry = () => { setAttempt(a => a + 1); query.refetch() }

  // Keeps ?tab= in step with the active tab (also on deep link mount) and clears it on leave.
  React.useEffect(() => { writeTab(tab); return () => writeTab("summary") }, [tab])
  const changeTab = (v: AbstractTab) => setTab(v)

  // The header chat knows this abstract: quick actions that move around the page, and answers from the abstract's fields.
  const answer = usePageAnswer({ page: "abstract", ref: abstractRef })
  usePageChat({
    label: abstract ? `the ${abstract.tenant.name} abstract` : "this abstract",
    suggestions: ABSTRACT_SUGGESTIONS,
    commandSuggestions: ABSTRACT_COMMANDS,
    onCommand: cmd => {
      const c = cmd as AbstractChatCommand
      if (c.kind === "tab") setTab(c.value)
      else { setTab("summary"); setSummaryHideSilent(c.kind === "hide-silent") }
    },
    answer,
  })

  const open = React.useCallback((t: ViewerTarget) => { setTarget(t); setViewerOpen(true) }, [])
  const openCitation = React.useCallback((c: Citation) => open({ citation: c, docId: c.documentId ?? undefined }), [open])
  const openCriticalSource = React.useCallback((d: CriticalDate) => open({ citation: d.citation ?? undefined, docId: d.citation?.documentId ?? undefined }), [open])

  const viewerDocs = React.useMemo(() => (abstract?.documents ?? []).map(abstractDocToViewerDoc), [abstract])
  const download = React.useCallback(async (d: AbstractDocument) => {
    const docRef: ViewerDocRef = { id: d.id, filename: d.filename, category: d.category, publicId: d.publicId, scope: d.scope, abstractId: d.abstractId, leaseId: lease?.id ?? null, tenantName: lease?.tenant ?? null, assetName: lease?.asset ?? null }
    const res = await downloader.mutate(docRef)
    if (!res.ok) { toast.error("Unable to download the document. Please try again."); return }
    saveExportFile(res.value)
    toast(`Downloaded ${res.value.fileName}`)
  }, [downloader, lease])

  return (
    <div ref={ref} className={cn("flex flex-col gap-4 pb-8", className)}>
      <div className={cardBase}>
        {phase === "loading" && <AbstractLoading />}
        {phase === "error" && (
          <div className="flex flex-col items-center gap-3">
            <ErrorState description="Unable to load abstract data." />
            <Button variant="outline" onClick={retry}>Try again</Button>
          </div>
        )}
        {phase === "ready" && abstract && (
          <>
            <AbstractHeader abstract={abstract} />
            <Tabs value={tab} onValueChange={v => changeTab(parseAbstractTab(String(v)))} className="w-full">
              <TabsList variant="line" className="mb-4 max-w-full justify-start overflow-x-auto">
                {TAB_ORDER.map(t => <TabsTrigger key={t} value={t}>{TAB_LABEL[t]}</TabsTrigger>)}
              </TabsList>
              <TabsContent value="summary"><AbstractSummaryTab abstract={abstract} onOpen={openCitation} search={summarySearch} onSearchChange={setSummarySearch} hideSilent={summaryHideSilent} onHideSilentChange={setSummaryHideSilent} upload={abstract.canUpload ? { assetName: abstract.property.name, tenantName: abstract.tenant.name, onSubmit: upload.submit, stageIndex: upload.stageIndex } : undefined} /></TabsContent>
              <TabsContent value="documents"><DocumentsTab docs={abstract.documents} flags={abstract.flags} canUpload={abstract.canUpload} assetName={abstract.property.name} tenantName={abstract.tenant.name} onOpen={open} onDownload={download} onUpload={upload.submit} uploadStage={upload.stageIndex} /></TabsContent>
              <TabsContent value="timeline"><TimelineTab events={abstract.timeline} /></TabsContent>
              <TabsContent value="critical_dates"><CriticalDatesTab dates={abstract.criticalDates} onOpenSource={openCriticalSource} /></TabsContent>
            </Tabs>
          </>
        )}
      </div>
      <DocumentViewer
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        lease={lease}
        abstractId={abstract?.abstractId ?? abstractId}
        docs={viewerDocs}
        initialDocId={target?.docId}
        initialCitation={target?.citation}
      />
    </div>
  )
})
