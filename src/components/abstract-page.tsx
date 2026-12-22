import * as React from "react"
import { toast } from "sonner"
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
import { DocumentViewer } from "@/components/document-viewer"
import { UploadDialog } from "@/components/abstraction/upload-dialog"
import type { Lease } from "@/components/leases-page"
import { AbstractSummaryTab } from "@/components/abstract/abstract-summary-tab"
import { downloadBlob } from "@/components/abstract/abstract-export"
import {
  buildAbstract, fmtDate,
  type Citation, type CriticalDate, type LeaseAbstract, type ViewerDoc,
} from "@/lib/abstract-data"
import { abstractStatusTag, documentTypeLabel, DOCUMENT_TYPE_LABEL, uploadSuccessMessage, type MutationResult, type UploadedFileInput, getSnapshot, resolveDocStatus, type FeatureFlags, parseAbstractTab, selectCurrentUser, selectProfile, simulateFailure, subscribe, TODAY, type AbstractTab } from "@/data/abstraction"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { CircleCheck, Download, Ellipsis, Eye, FileText, Search, Upload } from "lucide-react"

// Abstract page, modeled on the VTS app's document vault abstract profile. Four tabs: the abstract
// itself, the documents it was read from, a timeline of those documents and the critical dates.
// Every value links back to the page of the document it came from.

interface ViewerTarget { docId?: string; citation?: Citation }

// ─── Documents tab ────────────────────────────────────────────────────────────

const downloadDocument = (d: ViewerDoc) => {
  // Mocked: there is no stored file, so the download is a small text stand-in named like the document.
  downloadBlob(new Blob([`${d.filename}\nSample document for the prototype.\n`], { type: "text/plain" }), d.filename.replace(/\.pdf$/i, ".txt"))
  toast(`Downloaded ${d.filename}`)
}

const SLUG_BY_LABEL = Object.fromEntries(Object.entries(DOCUMENT_TYPE_LABEL).map(([slug, label]) => [label, slug]))

/** With the out of scope flag on, non-abstractable documents with an empty or processing status read Out of scope. */
function DocStatus({ doc, flags }: { doc: ViewerDoc; flags: FeatureFlags }) {
  const slug = SLUG_BY_LABEL[doc.category] ?? doc.category
  const resolved = resolveDocStatus({ category: slug, status: doc.status === "processing" ? "processing" : null }, flags)
  if (resolved?.label !== "Out of scope") return <DocStatusLabel status={doc.status} />
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}><Badge variant="neutral">{resolved.label}</Badge></TooltipTrigger>
      <TooltipContent className="max-w-64">{resolved.tooltip}</TooltipContent>
    </Tooltip>
  )
}

function DocumentsTab({ docs, flags, canUpload, assetName, tenantName, onOpen, onUpload }: { docs: ViewerDoc[]; flags: FeatureFlags; canUpload: boolean; assetName: string; tenantName: string; onOpen: (t: ViewerTarget) => void; onUpload: (files: UploadedFileInput[]) => MutationResult<unknown> }) {
  const [search, setSearch] = React.useState("")
  const [uploadOpen, setUploadOpen] = React.useState(false)
  const q = search.trim().toLowerCase()
  const filtered = docs.filter(d => !q || `${d.filename} ${d.category} ${fmtDate(d.uploaded)} ${d.status ? DOC_STATUS_LABEL[d.status] : ""}`.toLowerCase().includes(q))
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
      {canUpload && <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} assetName={assetName} tenantName={tenantName} onSubmit={onUpload} />}
      {categories.length === 0 ? (
        <Empty><EmptyHeader>{docs.length > 0 && <EmptyMedia variant="icon"><FileText /></EmptyMedia>}<EmptyDescription>{docs.length === 0 ? "No documents" : `No documents found matching "${search.trim()}".`}</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <Accordion multiple value={openValue} onValueChange={v => { if (!q) setManualOpen(v as string[]) }}>
          {categories.map(cat => (
            <AccordionItem key={cat} value={cat}>
              <AccordionTrigger className="text-sm font-semibold">{cat}<span className="ml-auto mr-2 text-sm font-normal text-muted-foreground">{filtered.filter(d => d.category === cat).length}</span></AccordionTrigger>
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
                          <DocStatus doc={d} flags={flags} />
                          <Button variant="outline" size="sm" onClick={() => onOpen({ docId: d.id })}><Eye />View document</Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${d.filename}`} />}><Ellipsis /></DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => onOpen({ docId: d.id })}><Eye />View</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => downloadDocument(d)}><Download />Download</DropdownMenuItem>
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

function TimelineTab({ docs }: { docs: ViewerDoc[] }) {
  // Newest execution date first. The mock has no separate execution date, so it is the document date.
  const sorted = React.useMemo(() => [...docs].sort((a, b) => b.uploaded.localeCompare(a.uploaded)), [docs])
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base font-semibold text-foreground">Document timeline</h2>
      {sorted.length === 0 && <Empty><EmptyHeader><EmptyDescription>There are no verified documents for this building</EmptyDescription></EmptyHeader></Empty>}
      <ItemGroup>
        {sorted.map(d => (
          <Item key={d.id} size="sm">
            <ItemMedia variant="icon"><CircleCheck className="text-success" /></ItemMedia>
            <ItemContent>
              <ItemTitle>{d.filename}</ItemTitle>
              {d.category && <ItemDescription>{d.category}</ItemDescription>}
              <ItemDescription>Execution date: {fmtDate(d.uploaded)}</ItemDescription>
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
    </div>
  )
}

// ─── Critical dates tab ───────────────────────────────────────────────────────

const dayDiff = (isoDate: string) => Math.round((new Date(`${isoDate}T12:00:00`).getTime() - new Date(`${TODAY}T12:00:00`).getTime()) / 86_400_000)

/** Legacy critical dates the mock lease does not state. They show as Silent rather than disappearing. */
const LEGACY_EVENT_LABEL: Record<string, string> = { "cd-lcd": "Commencement date", "cd-rcd": "Rent commencement date", "cd-lxd": "Expiration date" }
const SILENT_EVENTS = ["Possession date", "Business opening date", "Co-tenancy expiration date", "Contraction latest notice date", "ROFO latest notice date", "Landlord relocation option latest notice date"]
interface CriticalRow extends Omit<CriticalDate, "date"> { date: string | null }

function CriticalDatesTab({ dates, onOpenSource }: { dates: CriticalDate[]; onOpenSource: (d: CriticalDate) => void }) {
  const rows = React.useMemo<CriticalRow[]>(() => {
    const legacy = dates.filter(d => d.id in LEGACY_EVENT_LABEL).map<CriticalRow>(d => ({ ...d, label: LEGACY_EVENT_LABEL[d.id] }))
    const silent = SILENT_EVENTS.map<CriticalRow>(label => ({ id: `cd-silent-${label}`, label, date: null, source: "", note: "" }))
    return [...legacy, ...silent]
  }, [dates])
  const columns = React.useMemo<ColumnDef<CriticalRow, unknown>[]>(() => [
    { accessorKey: "label", header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Event" />, cell: ({ row }) => <span className="text-sm font-medium text-foreground">{row.original.label}</span> },
    { id: "date", accessorFn: row => row.date ?? undefined, sortUndefined: "last", header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Date" />, cell: ({ row }) => row.original.date
      ? <span className="whitespace-nowrap text-sm">{fmtDate(row.original.date)}</span>
      : <span className="text-sm italic text-muted-foreground">Silent</span> },
    { id: "when", enableSorting: false, header: () => "Status", cell: ({ row }) => {
      if (!row.original.date) return null
      const d = dayDiff(row.original.date)
      return d < 0
        ? <Badge variant="neutral">Past</Badge>
        : <Badge variant={d <= 365 ? "warning" : "success"}>{d <= 365 ? `In ${d} days` : "Upcoming"}</Badge>
    } },
    { accessorKey: "note", header: () => "Note", cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.note}</span> },
    { id: "source", enableSorting: false, header: () => null, cell: ({ row }) => row.original.date
      ? <div className="flex justify-end"><Button variant="outline" size="sm" onClick={() => onOpenSource(row.original as CriticalDate)}><FileText />Source</Button></div>
      : null },
  ], [onOpenSource])
  return (
    <DataTable data={{ columns, rows, getRowId: d => d.id, initialSorting: [{ id: "date", desc: false }], emptyMessage: "No critical dates in this abstract.", features: { globalFilter: false, columnFilters: false, columnVisibility: false, pagination: false } }} />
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

const RENTABLE_AREA_PATH = "overview.leased_premise.total_rentable_area"
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join("")

function AbstractHeader({ abstract, logoUrl }: { abstract: LeaseAbstract; logoUrl: string | null }) {
  const tag = abstractStatusTag(abstract.docs.map(d => ({ status: d.status ?? null })))
  const sizeField = abstract.categories.flatMap(c => c.sections.flatMap(s => s.fields)).find(f => f.path === RENTABLE_AREA_PATH)
  const sizeText = sizeField && !sizeField.silent && sizeField.value ? String(sizeField.value) : null
  return (
    <header className="flex items-start gap-3 pb-4">
      <Avatar size="lg" className="rounded-lg after:rounded-lg">
        {logoUrl && <AvatarImage src={logoUrl} alt={abstract.tenant} className="rounded-lg" />}
        <AvatarFallback className="rounded-lg">{initials(abstract.tenant)}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="line-clamp-2 min-w-0 break-words text-lg font-semibold text-foreground" title={abstract.tenant}>{abstract.tenant}</h1>
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex shrink-0" />}>
              <Badge variant={tag.tone === "success" ? "success" : "neutral"}>{tag.label}</Badge>
            </TooltipTrigger>
            <TooltipContent className="max-w-64">{tag.tooltip}</TooltipContent>
          </Tooltip>
        </div>
        <p className="text-sm text-muted-foreground">
          {abstract.asset}{sizeText && ` · ${sizeText}`} · Modified {fmtDate(abstract.modified)}
        </p>
      </div>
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

export interface AbstractPageProps {
  lease: Lease
  className?: string
}

export const AbstractPage = React.forwardRef<HTMLDivElement, AbstractPageProps>(function AbstractPage({ lease, className }, ref) {
  const base = React.useMemo(() => buildAbstract(lease), [lease])
  const [uploaded, setUploaded] = React.useState<ViewerDoc[]>([])
  const [modifiedOverride, setModifiedOverride] = React.useState<string | null>(null)
  const abstract = React.useMemo<LeaseAbstract>(() => ({ ...base, docs: [...base.docs, ...uploaded], ...(modifiedOverride ? { modified: modifiedOverride } : {}) }), [base, uploaded, modifiedOverride])
  // Search and the silent fields switch live above the tabs so they survive tab changes.
  const [summarySearch, setSummarySearch] = React.useState("")
  const [summaryHideSilent, setSummaryHideSilent] = React.useState(false)
  // The asset's upload permission and the signed in role come from the store. A lease with no profile can upload.
  const snap = React.useSyncExternalStore(subscribe, getSnapshot)
  const profile = React.useMemo(() => {
    const set = snap.docSets.find(d => d.leaseId === lease.id)
    const abstractId = set ? snap.tasks.find(t => t.docSetId === set.id && t.abstractId)?.abstractId ?? null : null
    return selectProfile(snap, abstractId)
  }, [snap, lease.id])
  const canUpload = (profile?.canUpload ?? true) && selectCurrentUser(snap).role !== "viewer"
  const [tab, setTab] = React.useState<AbstractTab>(readTab)
  const [target, setTarget] = React.useState<ViewerTarget | null>(null)
  const [viewerOpen, setViewerOpen] = React.useState(false)
  const [phase, setPhase] = React.useState<"loading" | "ready" | "error">("loading")
  const [attempt, setAttempt] = React.useState(0)

  // Simulated load. The store can be told to fail the next abstract load to exercise the error state.
  React.useEffect(() => {
    setPhase("loading")
    const t = window.setTimeout(() => {
      if (getSnapshot().failNext === "load_abstract") { simulateFailure(null); setPhase("error") } else setPhase("ready")
    }, LOAD_DELAY_MS)
    return () => window.clearTimeout(t)
  }, [lease, attempt])

  // Keeps ?tab= in step with the active tab (also on deep link mount) and clears it on leave.
  React.useEffect(() => { writeTab(tab); return () => writeTab("summary") }, [tab])
  const changeTab = (v: AbstractTab) => setTab(v)

  const open = React.useCallback((t: ViewerTarget) => { setTarget(t); setViewerOpen(true) }, [])
  const openCitation = React.useCallback((c: Citation) => open({ citation: c, docId: abstract.docs.find(d => d.category === c.category)?.id }), [abstract, open])
  const openCriticalSource = React.useCallback((d: CriticalDate) => {
    const field = abstract.categories.flatMap(c => c.sections.flatMap(s => s.fields)).find(f => f.path === d.source)
    open({ docId: abstract.docs.find(x => x.category === field?.citation?.category)?.id, citation: field?.citation })
  }, [abstract, open])

  // Mocked upload: new documents join the lease as processing, so the header reads pending expert review.
  const addDocuments = React.useCallback((files: UploadedFileInput[]): MutationResult<{ count: number }> => {
    setUploaded(prev => [...prev, ...files.map((f, i) => ({ id: `${lease.id}-u${prev.length + i + 1}`, filename: f.filename, category: documentTypeLabel(f.category), status: "processing" as const, uploaded: TODAY, scope: "tenant" as const }))])
    setModifiedOverride(TODAY)
    const message = uploadSuccessMessage(files.length, base.tenant)
    toast.success(message)
    return { ok: true, value: { count: files.length }, message }
  }, [lease.id, base.tenant])

  return (
    <div ref={ref} className={cn("flex flex-col gap-4 pb-8", className)}>
      <div className={cardBase}>
        {phase === "loading" && <AbstractLoading />}
        {phase === "error" && (
          <div className="flex flex-col items-center gap-3">
            <ErrorState description="Unable to load abstract data." />
            <Button variant="outline" onClick={() => setAttempt(a => a + 1)}>Try again</Button>
          </div>
        )}
        {phase === "ready" && (
          <>
            <AbstractHeader abstract={abstract} logoUrl={profile?.tenant.logoUrl ?? null} />
            <Tabs value={tab} onValueChange={v => changeTab(parseAbstractTab(String(v)))} className="w-full">
              <TabsList variant="line" className="mb-4 max-w-full justify-start overflow-x-auto">
                {TAB_ORDER.map(t => <TabsTrigger key={t} value={t}>{TAB_LABEL[t]}</TabsTrigger>)}
              </TabsList>
              <TabsContent value="summary"><AbstractSummaryTab abstract={abstract} onOpen={openCitation} search={summarySearch} onSearchChange={setSummarySearch} hideSilent={summaryHideSilent} onHideSilentChange={setSummaryHideSilent} upload={canUpload ? { assetName: abstract.asset, tenantName: abstract.tenant, onSubmit: addDocuments } : undefined} /></TabsContent>
              <TabsContent value="documents"><DocumentsTab docs={abstract.docs} flags={snap.flags} canUpload={canUpload} assetName={abstract.asset} tenantName={abstract.tenant} onOpen={open} onUpload={addDocuments} /></TabsContent>
              <TabsContent value="timeline"><TimelineTab docs={abstract.docs} /></TabsContent>
              <TabsContent value="critical_dates"><CriticalDatesTab dates={abstract.criticalDates} onOpenSource={openCriticalSource} /></TabsContent>
            </Tabs>
          </>
        )}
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
})
