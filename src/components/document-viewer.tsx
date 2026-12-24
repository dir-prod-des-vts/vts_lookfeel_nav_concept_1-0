import * as React from "react"
import { cn } from "@/lib/utils"
import { DocStatusLabel } from "@/components/doc-status-label"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Spinner } from "@/components/ui/spinner"
import { ErrorState } from "@/components/ui/error-state"
import { toast } from "sonner"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { TenantAvatar } from "@/components/tenant-avatar"
import type { Lease } from "@/components/leases-page"
import { isAbstracted } from "@/lib/abstract-data"
import { isLive } from "@/api/client"
import { CAPABILITIES } from "@/api/capabilities"
import {
  allFields, formatIsoDate, saveExportFile, useAbstract, useAskChat, useDocumentSearch, useDownloadDocument, useViewerDocument, sameCitation,
  type AbstractDocument, type AbstractField, type AbstractRef, type AbstractView, type Citation, type DocumentStatus, type ViewerDocRef, type ViewerPage,
} from "@/api/abstract"
import { useMinDelay, waitAtLeast } from "@/components/abstract/use-min-delay"
import { FieldHistory, FieldHistoryToggle } from "@/components/document-viewer/field-history"
import { fieldDisplayValue, findFieldMatches, HighlightedText, matchCitation, ViewerSearchResults, type PdfMatch } from "@/components/document-viewer/viewer-search"
import { ArrowUp, AudioLines, Eye, Mic, Plus, ChevronDown, ChevronLeft, ChevronRight, RotateCcw, RotateCw, ZoomIn, ZoomOut, Download, FileText, PanelRightClose, Search, Sparkle, X } from "lucide-react"

// Document viewer, modeled on the VTS app's document viewer modal: a navigation panel on the left
// (the abstract for abstracted documents, text search for the rest), the document in the middle and
// the AI chat on the right. The chat is scoped to the open document.

/** A document the viewer can open. Built from an abstract document or from a doc vault row. */
export interface ViewerDocInput {
  id: string
  filename: string
  /** Label such as "Master lease" (a slug is accepted too). */
  category: string
  status?: DocumentStatus | null
  /** ISO date the file was uploaded. */
  uploaded?: string | null
  scope?: "tenant" | "building"
  /** Needed to view and download in live mode. */
  publicId?: string | null
  /** A document that carries the id of its abstract shows that abstract next to it. */
  abstractId?: string | null
}

/** The viewer's document for an abstract document. */
export const abstractDocToViewerDoc = (d: AbstractDocument): ViewerDocInput => ({
  id: d.id, filename: d.filename, category: d.category, status: d.status, uploaded: d.uploadedAt, scope: d.scope, publicId: d.publicId, abstractId: d.abstractId,
})

export interface DocumentViewerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Lookup key for the abstract in mock mode, and the tenant and asset names. Building documents belong to no lease. */
  lease?: Lease
  /** The abstract of the documents when none of them carries an `abstractId`. Live mode loads the abstract by this id. */
  abstractId?: string | null
  assetName?: string
  docs: ViewerDocInput[]
  initialDocId?: string
  initialCitation?: Citation
  onViewAbstract?: (lease: Lease) => void
  /** Tenant the documents belong to, for tenants without a lease record. Falls back to the lease tenant. */
  tenantName?: string
  /** Show the chat sidebar. Defaults to on; the legacy app gates it on a feature flag. */
  chatEnabled?: boolean
  /** Show the silent fields switch. Defaults to on; the legacy app gates it on lme.enable-silent-fields-toggle. */
  silentFieldsToggleEnabled?: boolean
}

interface ActiveMatch { docId: string; page: number; para: string; occurrence: number }
const activeMatchDomId = (docId: string) => `viewer-${docId}-active-match`
const paraDomId = (docId: string, para: string) => `viewer-${docId}-${para}`

// ─── Chat ─────────────────────────────────────────────────────────────────────

interface ChatMessage { id: string; role: "user" | "assistant"; content: string; cites?: Citation[] }

// Document categories read as sentence case in copy, except acronyms like SNDA.
const catLabel = (c: string) => (c === c.toUpperCase() ? c : c.toLowerCase())
/** How long the Thinking message shows in mock mode. */
const CHAT_THINK_MS = 800
const CHAT_FAILED_COPY = "I could not answer that right now. Try again in a moment."

function renderBold(line: string) {
  return line.split(/\*\*(.+?)\*\*/g).map((p, j) => (j % 2 === 1 ? <strong key={j}>{p}</strong> : p))
}

function ChatPanel({ abstractRef, docRef, category, abstracted, onCite, onCollapse }: {
  abstractRef: AbstractRef; docRef: ViewerDocRef; category: string; abstracted: boolean
  onCite: (c: Citation) => void; onCollapse: () => void
}) {
  const ask = useAskChat(abstractRef, docRef, abstracted)
  const [messages, setMessages] = React.useState<ChatMessage[]>([])
  const [input, setInput] = React.useState("")
  const bottomRef = React.useRef<HTMLDivElement>(null)

  // The chat follows the open document, so a new document starts a fresh conversation.
  React.useEffect(() => { setMessages([]); setInput("") }, [docRef.id])
  React.useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }) }, [messages.length])

  const suggestions = abstracted
    ? ["Summarize the key terms", "When does the lease expire?", "What is the base rent?", "Are there any options or rights?"]
    : ["Summarize this document", "What does this document confirm?"]

  const send = async (text: string) => {
    const t = text.trim()
    if (!t) return
    const thinkId = `t${Date.now()}`
    setMessages(prev => [...prev, { id: `u${Date.now()}`, role: "user", content: t }, { id: thinkId, role: "assistant", content: "Thinking…" }])
    setInput("")
    const [res] = await Promise.all([ask.mutate(t), waitAtLeast(CHAT_THINK_MS)])
    const answer: ChatMessage = res.ok
      ? { id: `r${Date.now()}`, role: "assistant", content: res.value.content, cites: res.value.citations }
      : { id: `r${Date.now()}`, role: "assistant", content: CHAT_FAILED_COPY }
    setMessages(prev => [...prev.filter(m => m.id !== thinkId), answer])
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-card/70">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3.5">
        <div className="flex items-center gap-2">
          <Sparkle className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">Ask VTS</span>
        </div>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label="Collapse chat" onClick={onCollapse}>
          <PanelRightClose className="h-4 w-4" />
        </Button>
      </div>

      {messages.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-5 pb-4">
          <p className="text-center text-lg font-semibold text-foreground">Ask about {catLabel(category)}</p>
          <div className="flex w-full flex-col gap-2">
            {suggestions.map(sg => (
              <Button key={sg} variant="outline" className="h-auto w-full justify-start border-primary px-3 py-2 text-left text-xs leading-snug whitespace-normal text-primary hover:bg-primary/10" onClick={() => send(sg)}>
                {sg}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
          {messages.map(msg => {
            const isUser = msg.role === "user"
            return (
              <div key={msg.id} className={cn("flex", isUser && "justify-end")}>
                <div className={cn("max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed", isUser ? "bg-primary/10 text-foreground" : "bg-muted/50 text-foreground")}>
                  {msg.content.split("\n").map((line, i) => <p key={i} className={i > 0 ? "mt-1" : ""}>{renderBold(line)}</p>)}
                  {msg.cites && msg.cites.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {msg.cites.map((c, i) => (
                        <Button key={i} variant="outline" size="xs" onClick={() => onCite(c)}><FileText />Page {c.page}</Button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
          <div ref={bottomRef} />
        </div>
      )}

      {messages.length > 0 && messages[messages.length - 1].role === "assistant" && messages[messages.length - 1].content !== "Thinking…" && (
        <div className="flex shrink-0 flex-col gap-1.5 px-4 pb-3">
          {suggestions.filter(sg => !messages.some(m => m.role === "user" && m.content === sg)).slice(0, 3).map(sg => (
            <Button key={sg} variant="outline" className="h-auto w-full justify-start border-primary px-3 py-2 text-left text-xs leading-snug whitespace-normal text-primary hover:bg-primary/10" onClick={() => send(sg)}>
              {sg}
            </Button>
          ))}
        </div>
      )}

      <div className="shrink-0 border-t border-border px-4 py-3">
        <Textarea
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input) } }}
          placeholder={messages.length === 0 ? "Ask about this document…" : "Ask a follow-up…"}
          className="min-h-0 w-full resize-none border-none bg-transparent p-0 text-sm shadow-none focus-visible:ring-0"
          rows={1}
        />
        <div className="mt-2 flex items-center justify-between">
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-muted-foreground">
            <Plus className="h-3.5 w-3.5" />
            Add
          </Button>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" aria-label="Dictate">
              <Mic className="h-3.5 w-3.5" />
            </Button>
            {input.trim() ? (
              <Button size="icon" className="h-7 w-7" onClick={() => send(input)} aria-label="Send">
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button size="icon" className="h-7 w-7" aria-label="Voice">
                <AudioLines className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Navigation panel ─────────────────────────────────────────────────────────

function NavPanel({ lease, docId, view, searchDocs, abstracted, status, loading, error, activeCitation, sameSource, onCite, onOpenMatch, onViewAbstract, onClearCitation, onQueryChange, silentToggle = true }: {
  silentToggle?: boolean
  lease?: Lease; docId: string; view: AbstractView | undefined; searchDocs: ViewerDocRef[]; abstracted: boolean; status?: DocumentStatus | null; loading: boolean; error: boolean
  activeCitation: Citation | null; sameSource: (a: Citation, b: Citation) => boolean
  onCite: (c: Citation) => void; onOpenMatch: (m: PdfMatch) => void; onViewAbstract?: (lease: Lease) => void; onClearCitation: () => void; onQueryChange?: (q: string) => void
}) {
  const abstract = view ?? null
  const [search, setSearch] = React.useState("")
  const [hideSilent, setHideSilent] = React.useState(false)
  const [openCats, setOpenCats] = React.useState<string[]>(["overview"])
  const [openHistory, setOpenHistory] = React.useState<string[]>([])
  const [closedSections, setClosedSections] = React.useState<string[]>([])
  const inputRef = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => { setOpenHistory([]) }, [docId])
  const q = search.trim().toLowerCase()
  // The document pane marks the searched text, so it needs to know the query.
  React.useEffect(() => { onQueryChange?.(search.trim()) }, [search, onQueryChange])

  const isActive = (f: AbstractField) => Boolean(f.citation && activeCitation && sameSource(f.citation, activeCitation))

  // A highlighted field opens its category and scrolls into view.
  React.useEffect(() => {
    if (!abstract || !activeCitation) return
    const cat = abstract.categories.find(c => c.sections.some(s => s.fields.some(isActive)))
    if (!cat) return
    setOpenCats(prev => (prev.includes(cat.key) ? prev : [...prev, cat.key]))
    const first = cat.sections.flatMap(s => s.fields).find(isActive)
    const t = setTimeout(() => document.getElementById(`viewer-field-${first?.path}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 150)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCitation, abstract])

  const label = CAPABILITIES.documentTextSearch ? "Search fields and documents" : "Search fields"
  const searchBox = (
    <InputGroup>
      <InputGroupAddon><Search /></InputGroupAddon>
      <InputGroupInput ref={inputRef} value={search} onChange={e => setSearch(e.target.value)} placeholder={`${label}...`} aria-label={label} />
      {search && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => { setSearch(""); inputRef.current?.focus() }}><X /></InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  )

  const search$ = useDocumentSearch(searchDocs, q)
  // Keep the previous matches on screen while a new query is in flight, so the empty state does not flash per keystroke.
  const lastMatches = React.useRef<typeof search$.data>(undefined)
  if (search$.data) lastMatches.current = search$.data
  if (!q) lastMatches.current = undefined
  const pdfMatches = search$.data ?? lastMatches.current ?? []
  const searching = !!q && search$.isLoading && !lastMatches.current
  const fieldMatches = React.useMemo(() => (abstracted && abstract ? findFieldMatches(q, allFields(abstract), hideSilent) : []), [q, abstracted, abstract, hideSilent])
  const viewAbstractFooter = onViewAbstract && lease ? (
    <div className="shrink-0 border-t border-border p-3">
      <Button variant="outline" className="w-full" onClick={() => { onClearCitation(); onViewAbstract(lease) }}><Eye />View full lease abstract</Button>
    </div>
  ) : null
  const results = q && searching ? <p className="mt-3 text-sm text-muted-foreground">Searching...</p> : q ? (
    <ViewerSearchResults
      query={search.trim()}
      fieldMatches={[]}
      extraCount={abstracted ? fieldMatches.length : 0}
      pdfMatches={pdfMatches}
      onOpenField={f => { if (f.citation) { setSearch(""); onCite(f.citation) } }}
      onOpenMatch={onOpenMatch}
    />
  ) : null

  if (!abstracted) {
    const processingText = "The document is being abstracted by experts. Once complete, verified abstracted fields will appear here. You can still interact and search within the document while the abstraction is being processed."
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="shrink-0 border-b border-border p-3">{searchBox}</div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3">
          {results ?? (status === "processing" ? <p className="mt-3 text-sm text-muted-foreground">{processingText}</p> : null)}
        </div>
        {viewAbstractFooter}
      </div>
    )
  }

  const categories = (abstract?.categories ?? [])
    .map(c => ({ ...c, sections: c.sections.map(s => ({ ...s, fields: s.fields.filter(f => (hideSilent ? !f.silent : true)) })).filter(s => s.fields.length > 0) }))
    .filter(c => c.sections.length > 0)

  const toggleHistory = (path: string) => setOpenHistory(prev => (prev.includes(path) ? prev.filter(x => x !== path) : [...prev, path]))

  const matchPaths = new Set(fieldMatches.map(f => f.path))
  const shown = q
    ? categories
        .map(c => ({ ...c, sections: c.sections.map(s => ({ ...s, fields: s.fields.filter(f => matchPaths.has(f.path)) })).filter(s => s.fields.length > 0) }))
        .filter(c => c.sections.length > 0)
    : categories
  // While searching, every header that holds a match is forced open.
  const accordionValue = q ? shown.map(c => c.key) : openCats
  const toggleSection = (key: string) => setClosedSections(prev => (prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]))
  const showDocResults = Boolean(q)
  const docResults = showDocResults ? results : null

  const tree = shown.length === 0 ? (q ? null : <p className="py-3 text-sm text-muted-foreground">No fields to show.</p>) : (
    <Accordion multiple value={accordionValue} onValueChange={v => { if (!q) setOpenCats(v as string[]) }}>
      {shown.map(c => (
        <AccordionItem key={c.key} value={c.key}>
          <AccordionTrigger><HighlightedText text={c.label} query={q ? search : ""} /></AccordionTrigger>
          <AccordionContent>
            <div className="flex flex-col gap-3">
              {c.sections.map(s => {
                const sectionKey = `${c.key}:${s.key}${s.instance ? `.${s.instance}` : ""}`
                const sectionOpen = q ? true : !closedSections.includes(sectionKey)
                return (
                  <Collapsible key={sectionKey} open={sectionOpen} onOpenChange={() => { if (!q) toggleSection(sectionKey) }} className="flex flex-col gap-1">
                    <CollapsibleTrigger render={<Button variant="ghost" size="xs" className="w-full justify-between px-2.5 text-xs font-semibold text-foreground" />}>
                      <HighlightedText text={s.label} query={q ? search : ""} />
                      <ChevronDown data-icon="inline-end" className={cn(sectionOpen && "rotate-180")} />
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="flex flex-col gap-1">
                        {s.fields.map(f => {
                          const active = isActive(f)
                          const citable = Boolean(f.citation) && !f.silent
                          const hasHistory = f.history.length > 1
                          const historyOpen = openHistory.includes(f.path)
                          const hl = q ? search : ""
                          const content = (
                            <>
                              <span className="text-xs font-normal text-muted-foreground"><HighlightedText text={f.label} query={hl} /></span>
                              <span className={cn("text-sm", f.silent ? "font-normal text-muted-foreground" : "font-medium text-foreground")}><HighlightedText text={fieldDisplayValue(f)} query={hl} /></span>
                            </>
                          )
                          return (
                            <div key={f.path} id={`viewer-field-${f.path}`} className="flex flex-col gap-1">
                              <div className="flex items-start gap-1">
                                {citable ? (
                                  <Button variant="ghost" aria-current={active ? "true" : undefined} onClick={() => { if (q) setSearch(""); onCite(f.citation!) }}
                                    className={cn("h-auto min-w-0 flex-1 flex-col items-start gap-0.5 border px-2.5 py-1.5 text-left whitespace-normal", active ? "border-primary bg-primary/5" : "border-transparent")}>
                                    {content}
                                  </Button>
                                ) : (
                                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 px-2.5 py-1.5">{content}</div>
                                )}
                                {hasHistory && <FieldHistoryToggle field={f} expanded={historyOpen} onToggle={() => toggleHistory(f.path)} className="mt-1.5 shrink-0" />}
                              </div>
                              {hasHistory && historyOpen && <FieldHistory field={f} docs={abstract?.documents} onCite={onCite} />}
                            </div>
                          )
                        })}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                )
              })}
            </div>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-col gap-3 border-b border-border p-3">
        {searchBox}
        {silentToggle && (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><Switch id="viewer-silent" size="sm" checked={!hideSilent} onCheckedChange={c => setHideSilent(!c)} /><Label htmlFor="viewer-silent" className="font-normal">Silent fields</Label></div>
          </div>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-1">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground" aria-live="polite"><Spinner />Loading abstract</div>
        ) : error ? (
          <ErrorState description="Unable to load abstract data." />
        ) : (
          <>
            {tree}
            {docResults}
          </>
        )}
      </div>
      {viewAbstractFooter}
    </div>
  )
}

// ─── Document pane ────────────────────────────────────────────────────────────

const MIN_ZOOM = 60
const MAX_ZOOM = 200
const ZOOM_STEP = 20
/** How long the abstract and a document show their loading state in mock mode. */
const ABSTRACT_LOAD_MS = 400
const DOC_LOAD_MS = 250
const DOWNLOAD_FAILED_COPY = "Unable to download the document. Please try again."
// Static class lookups so the zoom and rotation stay on theme classes (no inline styles).
const ZOOM_WIDTH: Record<number, string> = { 60: "max-w-[29rem]", 80: "max-w-[38rem]", 100: "max-w-3xl", 120: "max-w-[58rem]", 140: "max-w-[67rem]", 160: "max-w-[77rem]", 180: "max-w-[86rem]", 200: "max-w-[96rem]" }
const ZOOM_TEXT: Record<number, string> = { 60: "text-xs", 80: "text-xs", 100: "text-sm", 120: "text-base", 140: "text-lg", 160: "text-lg", 180: "text-xl", 200: "text-xl" }
const ROTATE_CLASS: Record<number, string> = { 0: "", 90: "rotate-90 my-24", 180: "rotate-180", 270: "-rotate-90 my-24" }
const pageDomId = (docId: string, page: number) => `viewer-${docId}-page-${page}`

// Citation navigation: the active field, and a step through the several places it is cited.
interface CitationSources { label: string; citations: Citation[]; index: number }

function PaneControls({ zoom, onZoom, onRotate, currentPage, numPages, onPage, sources, onSource, onFocusSource, sourcesOnly = false }: {
  zoom: number; onZoom: (delta: number) => void; onRotate: (delta: number) => void
  currentPage: number; numPages: number; onPage: (page: number) => void
  sources: CitationSources | null; onSource: (delta: number) => void; onFocusSource: () => void
  /** The PDF frame has its own zoom, rotation and paging, so only the source stepper shows. */
  sourcesOnly?: boolean
}) {
  const single = !sources || sources.citations.length <= 1
  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border bg-background px-4 py-2">
      <div className="flex min-w-0 items-center gap-2">
        {sources && (
          <>
            <Button variant="ghost" size="sm" className="max-w-48 truncate" onClick={onFocusSource}>{sources.label}</Button>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon-sm" aria-label="Previous source" disabled={single} onClick={() => onSource(-1)}><ChevronLeft /></Button>
              <span className="min-w-24 text-center text-sm text-foreground" aria-live="polite">{sources.index + 1} / {sources.citations.length} source(s)</span>
              <Button variant="ghost" size="icon-sm" aria-label="Next source" disabled={single} onClick={() => onSource(1)}><ChevronRight /></Button>
            </div>
          </>
        )}
      </div>
      {!sourcesOnly && <div className="flex items-center gap-2">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Zoom out" disabled={zoom <= MIN_ZOOM} onClick={() => onZoom(-ZOOM_STEP)}><ZoomOut /></Button>
          <span className="min-w-12 text-center text-sm text-foreground">{zoom}%</span>
          <Button variant="ghost" size="icon-sm" aria-label="Zoom in" disabled={zoom >= MAX_ZOOM} onClick={() => onZoom(ZOOM_STEP)}><ZoomIn /></Button>
        </div>
        <Separator orientation="vertical" className="h-5" />
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Rotate left" onClick={() => onRotate(-90)}><RotateCcw /></Button>
          <Button variant="ghost" size="icon-sm" aria-label="Rotate right" onClick={() => onRotate(90)}><RotateCw /></Button>
        </div>
        <Separator orientation="vertical" className="h-5" />
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => onPage(currentPage - 1)}><ChevronLeft /></Button>
          <span className="min-w-20 text-center text-sm text-foreground">{currentPage} / {numPages} {numPages === 1 ? "page" : "pages"}</span>
          <Button variant="ghost" size="icon-sm" aria-label="Next page" disabled={!numPages || currentPage >= numPages} onClick={() => onPage(currentPage + 1)}><ChevronRight /></Button>
        </div>
      </div>}
    </header>
  )
}

function DocumentPane({ doc, pages, url, highlight, fieldsByPara, loading, query, activeMatch, sources, onSource, onFocusSource }: {
  doc: ViewerDocInput; pages: ViewerPage[]; url: string | null; highlight: Citation | null; fieldsByPara: Map<string, AbstractField[]>; loading: boolean
  query: string; activeMatch: ActiveMatch | null
  sources: CitationSources | null; onSource: (delta: number) => void; onFocusSource: () => void
}) {
  const [zoom, setZoom] = React.useState(100)
  const [rotation, setRotation] = React.useState(0)
  const [currentPage, setCurrentPage] = React.useState(1)
  const scrollRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => { setCurrentPage(1) }, [doc.id])

  // The current page is the last one whose top has scrolled to the top of the pane.
  const onScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const top = el.getBoundingClientRect().top
    let cur = 1
    el.querySelectorAll<HTMLElement>("section[data-page]").forEach(s => {
      if (s.getBoundingClientRect().top - top <= el.clientHeight / 3) cur = Number(s.dataset.page)
    })
    setCurrentPage(cur)
  }
  const goToPage = (page: number) => {
    setCurrentPage(page)
    document.getElementById(pageDomId(doc.id, page))?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const controls = (
    <PaneControls zoom={zoom} onZoom={d => setZoom(z => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z + d)))} onRotate={d => setRotation(r => (r + d + 360) % 360)}
      currentPage={currentPage} numPages={pages.length} onPage={goToPage} sources={sources} onSource={onSource} onFocusSource={onFocusSource} />
  )

  if (loading) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center gap-2 bg-muted/40 text-sm text-muted-foreground" aria-live="polite"><Spinner />Loading document</div>
    )
  }
  // Without paragraph text (live mode) the file itself is shown by the browser's PDF viewer, opened on the cited page.
  if (!CAPABILITIES.citationParagraphs && url) {
    const frameUrl = highlight && highlight.boxes.length > 0 ? `${url}#page=${highlight.page}` : url
    return (
      <>
        <PaneControls zoom={zoom} onZoom={() => undefined} onRotate={() => undefined} currentPage={1} numPages={0} onPage={() => undefined} sources={sources} onSource={onSource} onFocusSource={onFocusSource} sourcesOnly />
        <iframe key={frameUrl} src={frameUrl} title={doc.filename} className="min-h-0 w-full flex-1 border-0 bg-muted/40" />
      </>
    )
  }
  if (pages.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center bg-muted/40 p-4">
        <ErrorState title="Could not load the document" description={`${doc.filename} could not be displayed. Download it to read it.`} />
      </div>
    )
  }
  return (
    <>
      {controls}
      <div ref={scrollRef} onScroll={onScroll} className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto bg-muted/40 p-4">
        {pages.map(p => (
          <section key={p.page} id={pageDomId(doc.id, p.page)} data-page={p.page} aria-label={`Page ${p.page}`} className={cn("mx-auto w-full shrink-0 rounded-lg border border-border bg-card p-8 shadow-sm transition-transform", ZOOM_WIDTH[zoom], ZOOM_TEXT[zoom], ROTATE_CLASS[rotation])}>
            <div className="flex flex-col gap-4">
              {p.paragraphs.map(par => {
                const active = Boolean(highlight?.paragraphId) && highlight?.page === p.page && highlight?.paragraphId === par.id
                const cited = fieldsByPara.get(`${p.page}:${par.id}`)
                const activeOcc = activeMatch && activeMatch.docId === doc.id && activeMatch.page === p.page && activeMatch.para === par.id ? activeMatch.occurrence : undefined
                return (
                  <div key={par.id} id={paraDomId(doc.id, par.id)}
                    className={cn("rounded-md px-2 py-1.5 transition-colors", active && "bg-primary/10 ring-1 ring-primary/40")}>
                    {par.heading && <p className="mb-1 font-semibold text-foreground">{par.heading}</p>}
                    <p className="leading-relaxed text-foreground"><HighlightedText text={par.text} query={query} activeOccurrence={activeOcc} activeId={activeMatchDomId(doc.id)} /></p>
                    {cited && cited.length > 0 && (
                      <p className="mt-1 text-xs text-muted-foreground">Abstracted as {cited.map(f => f.label).join(", ")}</p>
                    )}
                  </div>
                )
              })}
            </div>
            <p className="mt-6 text-center text-xs text-muted-foreground">Page {p.page} of {pages.length}</p>
          </section>
        ))}
      </div>
    </>
  )
}

type NarrowPane = "fields" | "document" | "chat"

// ─── Viewer ───────────────────────────────────────────────────────────────────

export function DocumentViewer({ open, onOpenChange, lease, abstractId: abstractIdProp, assetName, docs, initialDocId, initialCitation, onViewAbstract, tenantName, chatEnabled = true, silentFieldsToggleEnabled = true }: DocumentViewerProps) {
  const [activeId, setActiveId] = React.useState(initialDocId ?? docs[0]?.id)
  const [highlight, setHighlight] = React.useState<Citation | null>(initialCitation ?? null)
  const [chatOpen, setChatOpen] = React.useState(true)
  // Below lg the three panes cannot sit side by side, so one is shown at a time.
  const [narrowPane, setNarrowPane] = React.useState<NarrowPane>("document")
  // The search text, and the occurrence a result opened, are marked in the document.
  const [docQuery, setDocQuery] = React.useState("")
  const [activeMatch, setActiveMatch] = React.useState<ActiveMatch | null>(null)

  // Reset to the requested document each time the viewer opens.
  React.useEffect(() => {
    if (!open) return
    setActiveId(initialDocId ?? docs[0]?.id)
    setHighlight(initialCitation ?? null)
    setActiveMatch(null)
    setChatOpen(true)
    setNarrowPane("document")
    // Callers rebuild `docs` on every render, so only an open or a new target document resets the viewer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDocId])

  const doc = docs.find(d => d.id === activeId) ?? docs[0]
  const docKey = doc?.id
  const titleName = tenantName ?? lease?.tenant

  // The abstract: found by the lease in mock mode, by the abstract id in live mode. A document can carry the id of its abstract.
  const abstractId = doc?.abstractId ?? docs.find(d => d.abstractId)?.abstractId ?? abstractIdProp ?? null
  const hasAbstractSource = Boolean(lease) || (isLive && Boolean(abstractId))
  const abstractRef = React.useMemo<AbstractRef>(() => ({ abstractId, leaseId: lease?.id ?? null, tenantName: lease?.tenant ?? null, assetName: lease?.asset ?? assetName ?? null }), [abstractId, lease?.id, lease?.tenant, lease?.asset, assetName])
  const abstractQuery = useAbstract(open && hasAbstractSource ? abstractRef : null)
  const view = abstractQuery.data
  const abstractWaiting = useMinDelay(ABSTRACT_LOAD_MS, `abstract:${lease?.id ?? abstractId ?? ""}`, open)
  const abstractLoading = abstractWaiting || (hasAbstractSource && abstractQuery.isLoading)

  // Legacy: the abstract shows whenever the document has an abstract id, whatever its status. Without ids, fall back to category and verified status.
  const docAbstractId = doc?.abstractId
  const abstracted = doc && hasAbstractSource ? (docAbstractId !== undefined ? Boolean(docAbstractId) : isAbstracted(doc) && doc.status === "expert_verified") : false
  const fields = React.useMemo(() => (view ? allFields(view) : []), [view])

  // What the data layer needs to find a document. The lease is only a lookup key for the mock text.
  const refFor = React.useCallback((d: ViewerDocInput): ViewerDocRef => ({
    id: d.id, filename: d.filename, category: d.category, publicId: d.publicId ?? null, scope: d.scope, abstractId: d.abstractId ?? abstractId,
    leaseId: lease?.id ?? null, tenantName: lease ? lease.tenant : null, assetName: assetName ?? null,
  }), [lease, assetName, abstractId])
  const docRef = React.useMemo(() => (doc ? refFor(doc) : null), [doc, refFor])
  const searchDocs = React.useMemo(() => docs.map(refFor), [docs, refFor])

  // The document: paragraph text in mock mode, the file URL in live mode. Each document loads when it is shown.
  const docQ = useViewerDocument(open ? docRef : null)
  const docWaiting = useMinDelay(DOC_LOAD_MS, `doc:${docKey ?? ""}`, open)
  const docLoading = docWaiting || docQ.isLoading
  const pages = React.useMemo(() => (CAPABILITIES.citationParagraphs ? docQ.data?.pages ?? [] : []), [docQ.data])

  // A citation names its document by the abstract's id. The viewer's own id, the file reference or the category finds it in the list.
  const viewerDocFor = React.useCallback((c: Citation): ViewerDocInput | undefined => {
    if (!c.documentId) return undefined
    const own = docs.find(d => d.id === c.documentId)
    if (own) return own
    const source = view?.documents.find(d => d.id === c.documentId)
    if (!source) return undefined
    return docs.find(d => d.publicId && d.publicId === source.publicId) ?? docs.find(d => d.category === source.category)
  }, [docs, view])
  const sameSource = React.useCallback((a: Citation, b: Citation) => {
    const da = viewerDocFor(a)?.id ?? a.documentId
    const db = viewerDocFor(b)?.id ?? b.documentId
    if (da !== db) return false
    if (a.paragraphId || b.paragraphId) return a.paragraphId === b.paragraphId && a.page === b.page
    return sameCitation({ ...a, documentId: da ?? null }, { ...b, documentId: db ?? null })
  }, [viewerDocFor])

  // Which abstract fields were read from each paragraph of the open document.
  const fieldsByPara = React.useMemo(() => {
    const m = new Map<string, AbstractField[]>()
    if (!doc || !abstracted) return m
    for (const f of fields) {
      const c = f.citation
      if (c?.paragraphId && viewerDocFor(c)?.id === doc.id) {
        const k = `${c.page}:${c.paragraphId}`
        m.set(k, [...(m.get(k) ?? []), f])
      }
    }
    return m
  }, [doc, abstracted, fields, viewerDocFor])

  const goTo = React.useCallback((c: Citation) => {
    const target = viewerDocFor(c) ?? doc
    if (target) setActiveId(target.id)
    setHighlight(c)
    setActiveMatch(null)
    setNarrowPane("document")
  }, [viewerDocFor, doc])

  // The active field is the one whose citation (or an earlier version's) is open. All its distinct citations are its sources.
  const sources = React.useMemo<CitationSources | null>(() => {
    if (!highlight || !abstracted || activeMatch) return null
    const f = fields.find(x => x.citation && sameSource(x.citation, highlight))
      ?? fields.find(x => x.history.some(h => h.citation && sameSource(h.citation, highlight)))
    if (!f || !f.citation) return null
    const citations: Citation[] = []
    for (const c of [f.citation, ...f.history.map(h => h.citation)]) if (c && !citations.some(x => sameSource(x, c))) citations.push(c)
    const index = citations.findIndex(c => sameSource(c, highlight))
    return { label: f.label, citations, index: Math.max(0, index) }
  }, [highlight, abstracted, activeMatch, fields, sameSource])
  const stepSource = (delta: number) => {
    if (!sources) return
    const n = sources.citations.length
    goTo(sources.citations[(sources.index + delta + n) % n])
  }
  const focusSource = () => { if (doc && highlight?.paragraphId) document.getElementById(paraDomId(doc.id, highlight.paragraphId))?.scrollIntoView({ behavior: "smooth", block: "center" }) }

  // A search match names its own document, which can share a category with another one.
  const openMatch = React.useCallback((m: PdfMatch) => {
    setActiveId(m.docId)
    setHighlight(matchCitation(m))
    setActiveMatch({ docId: m.docId, page: m.page, para: m.para, occurrence: m.occurrence })
    setNarrowPane("document")
  }, [])

  const downloader = useDownloadDocument()
  const download = async () => {
    if (!doc || !docRef) return
    const res = await downloader.mutate(docRef)
    if (!res.ok) { toast.error(DOWNLOAD_FAILED_COPY); return }
    saveExportFile(res.value)
    toast(`Downloaded ${res.value.fileName}`)
  }

  // Scroll the cited paragraph into view once the right document is rendered.
  React.useEffect(() => {
    if (!open || !doc || !highlight?.paragraphId || docLoading) return
    const para = highlight.paragraphId
    const t = setTimeout(() => (document.getElementById(activeMatchDomId(doc.id)) ?? document.getElementById(paraDomId(doc.id, para)))?.scrollIntoView({ behavior: "smooth", block: "center" }), 80)
    return () => clearTimeout(t)
  }, [open, doc, highlight, docLoading, activeMatch])

  if (!doc) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-dvh w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0 ring-0 sm:max-w-none" showCloseButton={false}>
        <DialogHeader className="flex shrink-0 flex-row items-center gap-2 border-b border-border px-4 py-3 sm:gap-3">
          {titleName && <span className="hidden shrink-0 sm:block"><TenantAvatar name={titleName} /></span>}
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-base font-semibold sm:text-lg">{titleName ?? (doc.scope === "building" ? "Review building document" : "Review lease document")}</DialogTitle>
            <DialogDescription className="truncate">{lease?.asset ?? assetName ?? view?.property.name ?? "Building document"}</DialogDescription>
          </div>
          <div className="hidden shrink-0 md:block"><DocStatusLabel status={doc.status ?? undefined} /></div>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" className="max-w-28 sm:max-w-64" />}>
              <FileText />
              <span className="truncate">{doc.category}</span>
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              {docs.map(d => (
                <DropdownMenuItem key={d.id} onClick={() => { setActiveId(d.id); setHighlight(null); setActiveMatch(null) }} className={cn("flex flex-col items-start gap-0.5", d.id === doc.id && "bg-muted")}>
                  <span className="text-sm font-medium">{d.category}</span>
                  <span className="text-xs text-muted-foreground">{d.filename} · {formatIsoDate(d.uploaded)}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger render={<Button variant="outline" size="icon" aria-label="Download" onClick={download} />}><Download /></TooltipTrigger>
              <TooltipContent>Download</TooltipContent>
            </Tooltip>
            {chatEnabled && !chatOpen && (
              <Button variant="outline" className="hidden lg:inline-flex" onClick={() => setChatOpen(true)}><Sparkle data-icon="inline-start" />Ask VTS</Button>
            )}
          </TooltipProvider>
          <Button variant="ghost" size="icon" className="shrink-0" aria-label="Close" onClick={() => onOpenChange(false)}><X /></Button>
        </DialogHeader>

        <Tabs value={narrowPane} onValueChange={v => { setNarrowPane(v as NarrowPane); if (v === "chat") setChatOpen(true) }} className="shrink-0 border-b border-border px-4 py-2 lg:hidden">
          <TabsList className="w-full" aria-label="Viewer panes">
            <TabsTrigger value="fields" className="md:hidden">Fields</TabsTrigger>
            <TabsTrigger value="document">Document</TabsTrigger>
            {chatEnabled && <TabsTrigger value="chat">Ask VTS</TabsTrigger>}
          </TabsList>
        </Tabs>

        <div className="flex min-h-0 flex-1">
          <div className={cn("shrink-0 border-r border-border md:block md:w-80", narrowPane === "fields" ? "block w-full" : "hidden")}>
            <NavPanel lease={lease} docId={doc.id} view={view} searchDocs={searchDocs} abstracted={abstracted} status={doc.status} loading={abstractLoading} error={Boolean(abstractQuery.error)} activeCitation={highlight} sameSource={sameSource} onCite={goTo} onOpenMatch={openMatch} onViewAbstract={onViewAbstract} onClearCitation={() => { setHighlight(null); setActiveMatch(null) }} onQueryChange={setDocQuery} silentToggle={silentFieldsToggleEnabled} />
          </div>
          <div className={cn("min-w-0 flex-1 flex-col", narrowPane === "document" ? "flex" : narrowPane === "fields" ? "hidden md:flex" : "hidden lg:flex")}>
            <DocumentPane doc={doc} pages={pages} url={docQ.data?.url ?? null} highlight={highlight} fieldsByPara={fieldsByPara} loading={docLoading} query={docQuery} activeMatch={activeMatch} sources={sources} onSource={stepSource} onFocusSource={focusSource} />
          </div>
          {chatEnabled && (
            <div className={cn("shrink-0 overflow-hidden transition-[width] duration-200 ease-linear", narrowPane === "chat" ? "block min-w-0 flex-1 lg:flex-none" : "hidden lg:block", chatOpen ? "lg:w-80" : "lg:w-0")} inert={!chatOpen && narrowPane !== "chat"}>
              <div className="h-full w-full border-l border-border lg:w-80">
                <ChatPanel abstractRef={abstractRef} docRef={refFor(doc)} category={doc.category} abstracted={abstracted} onCite={goTo} onCollapse={() => { setChatOpen(false); setNarrowPane("document") }} />
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
