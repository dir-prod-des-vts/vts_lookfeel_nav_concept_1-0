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
import {
  allFields, buildAbstract, docPages, fmtDate, isAbstracted,
  type AbstractField, type Citation, type ViewerDoc,
} from "@/lib/abstract-data"
import { FieldHistory, FieldHistoryToggle } from "@/components/document-viewer/field-history"
import { downloadDocument } from "@/components/document-viewer/download"
import { findDocumentMatches, fieldDisplayValue, findFieldMatches, HighlightedText, matchCitation, ViewerSearchResults, type PdfMatch } from "@/components/document-viewer/viewer-search"
import { ArrowUp, AudioLines, Eye, Mic, Plus, ChevronDown, ChevronLeft, ChevronRight, RotateCcw, RotateCw, ZoomIn, ZoomOut, Download, FileText, PanelRightClose, Search, Sparkle, X } from "lucide-react"

// Document viewer, modeled on the VTS app's document viewer modal: a navigation panel on the left
// (the abstract for abstracted documents, text search for the rest), the document in the middle and
// the AI chat on the right. The chat is scoped to the open document.

export interface DocumentViewerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  lease?: Lease // building documents belong to no lease
  assetName?: string
  docs: ViewerDoc[]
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

// A document can carry the id of its abstract. When any document in the list carries one, that id decides whether an abstract is shown.
type AbstractRef = { abstractId?: string | null }

interface ActiveMatch { docId: string; page: number; para: string; occurrence: number }
const activeMatchDomId = (docId: string) => `viewer-${docId}-active-match`
const paraDomId = (docId: string, para: string) => `viewer-${docId}-${para}`

// ─── Chat ─────────────────────────────────────────────────────────────────────

interface ChatMessage { id: string; role: "user" | "assistant"; content: string; cites?: Citation[] }

const STOPWORDS = new Set(["the", "does", "what", "when", "are", "any", "how", "much", "for", "this", "that", "there", "with", "and", "our", "lease", "tenant", "have", "has", "and", "from", "about", "tell", "give"])
// Compare words by their first five letters, so "expire" finds "expiration" and "options" finds "option".
// Document categories read as sentence case in copy, except acronyms like SNDA.
const catLabel = (c: string) => (c === c.toUpperCase() ? c : c.toLowerCase())

const tokens = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 && !STOPWORDS.has(w)).map(w => w.slice(0, 5))

function answerQuestion(q: string, ctx: { lease?: Lease; doc: ViewerDoc; abstracted: boolean; fields: AbstractField[]; pages: ReturnType<typeof docPages> }): ChatMessage {
  const { lease, doc, abstracted, fields, pages } = ctx
  const id = `r${Date.now()}`
  const qt = tokens(q)
  if (/summar|overview|key terms/i.test(q)) {
    if (abstracted) {
      const pick = ["overview.leased_premise.suite", "overview.dates.commencement", "overview.dates.expiration", "economics.base_rent.psf", "rights.renewal"]
        .map(p => fields.find(f => f.path === p)).filter((f): f is AbstractField => Boolean(f))
      return { id, role: "assistant", content: `Here is the short version for **${lease?.tenant ?? "this tenant"}**:\n${pick.map(f => `**${f.label}:** ${f.value}`).join("\n")}`, cites: pick.flatMap(f => (f.citation ? [f.citation] : [])).slice(0, 3) }
    }
    const body = pages[0]?.paragraphs.find(p => p.id === "body")?.text ?? pages[0]?.paragraphs[0]?.text ?? ""
    return { id, role: "assistant", content: `This ${catLabel(doc.category)} is stored but not abstracted. In short: ${body}`, cites: [{ category: doc.category, page: 1, para: "body" }] }
  }
  if (abstracted) {
    const scored = fields
      .filter(f => !f.silent)
      .map(f => ({ f, score: tokens(f.label).filter(w => qt.includes(w)).length * 2 + tokens(f.value).filter(w => qt.includes(w)).length }))
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
    if (scored.length) {
      return { id, role: "assistant", content: scored.map(x => `**${x.f.label}:** ${x.f.value}${x.f.history && x.f.history.length > 1 ? ` This value changed in the amendment. It was ${x.f.history[0].value}.` : ""}`).join("\n"), cites: scored.flatMap(x => (x.f.citation ? [x.f.citation] : [])) }
    }
    return { id, role: "assistant", content: "I could not find that in the abstract for this lease. Try asking about rent, term, options, termination or assignment." }
  }
  const hit = pages.flatMap(p => p.paragraphs.map(par => ({ p: p.page, par, score: tokens(par.text).filter(w => qt.includes(w)).length })))
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score)[0]
  if (hit) return { id, role: "assistant", content: `From this document: ${hit.par.text}`, cites: [{ category: doc.category, page: hit.p, para: hit.par.id }] }
  return { id, role: "assistant", content: "I could not find that in this document. This one is not abstracted, so I can only read its text." }
}

function renderBold(line: string) {
  return line.split(/\*\*(.+?)\*\*/g).map((p, j) => (j % 2 === 1 ? <strong key={j}>{p}</strong> : p))
}

function ChatPanel({ lease, doc, abstracted, fields, pages, onCite, onCollapse }: {
  lease?: Lease; doc: ViewerDoc; abstracted: boolean; fields: AbstractField[]; pages: ReturnType<typeof docPages>
  onCite: (c: Citation) => void; onCollapse: () => void
}) {
  const [messages, setMessages] = React.useState<ChatMessage[]>([])
  const [input, setInput] = React.useState("")
  const bottomRef = React.useRef<HTMLDivElement>(null)

  // The chat follows the open document, so a new document starts a fresh conversation.
  React.useEffect(() => { setMessages([]); setInput("") }, [doc.id])
  React.useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }) }, [messages.length])

  const suggestions = abstracted
    ? ["Summarize the key terms", "When does the lease expire?", "What is the base rent?", "Are there any options or rights?"]
    : ["Summarize this document", "What does this document confirm?"]

  const send = (text: string) => {
    const t = text.trim()
    if (!t) return
    const thinkId = `t${Date.now()}`
    setMessages(prev => [...prev, { id: `u${Date.now()}`, role: "user", content: t }, { id: thinkId, role: "assistant", content: "Thinking…" }])
    setInput("")
    setTimeout(() => {
      setMessages(prev => [...prev.filter(m => m.id !== thinkId), answerQuestion(t, { lease, doc, abstracted, fields, pages })])
    }, 800)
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
          <p className="text-center text-lg font-semibold text-foreground">Ask about {catLabel(doc.category)}</p>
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

function NavPanel({ lease, doc, docs, assetName, abstracted, loading, activeCitation, onCite, onOpenMatch, onViewAbstract, onClearCitation, onQueryChange, silentToggle = true }: {
  silentToggle?: boolean
  lease?: Lease; doc: ViewerDoc; docs: ViewerDoc[]; assetName?: string; abstracted: boolean; loading: boolean
  activeCitation: Citation | null; onCite: (c: Citation) => void; onOpenMatch: (m: PdfMatch) => void; onViewAbstract?: (lease: Lease) => void; onClearCitation: () => void; onQueryChange?: (q: string) => void
}) {
  const abstract = React.useMemo(() => (lease ? buildAbstract(lease) : null), [lease])
  const [search, setSearch] = React.useState("")
  const [hideSilent, setHideSilent] = React.useState(false)
  const [openCats, setOpenCats] = React.useState<string[]>(["overview"])
  const [openHistory, setOpenHistory] = React.useState<string[]>([])
  const [closedSections, setClosedSections] = React.useState<string[]>([])
  const inputRef = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => { setOpenHistory([]) }, [doc.id])
  const q = search.trim().toLowerCase()
  // The document pane marks the searched text, so it needs to know the query.
  React.useEffect(() => { onQueryChange?.(search.trim()) }, [search, onQueryChange])

  const isActive = (f: AbstractField) => Boolean(f.citation && activeCitation && f.citation.category === activeCitation.category && f.citation.para === activeCitation.para && f.citation.page === activeCitation.page)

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

  const label = "Search fields and documents"
  const searchBox = (
    <InputGroup>
      <InputGroupAddon><Search /></InputGroupAddon>
      <InputGroupInput ref={inputRef} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search fields and documents..." aria-label={label} />
      {search && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => { setSearch(""); inputRef.current?.focus() }}><X /></InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  )

  const pdfMatches = React.useMemo(() => findDocumentMatches(q, docs, lease, assetName), [q, docs, lease, assetName])
  const fieldMatches = React.useMemo(() => (abstracted && abstract ? findFieldMatches(q, allFields(abstract), hideSilent) : []), [q, abstracted, abstract, hideSilent])
  const viewAbstractFooter = onViewAbstract && lease ? (
    <div className="shrink-0 border-t border-border p-3">
      <Button variant="outline" className="w-full" onClick={() => { onClearCitation(); onViewAbstract(lease) }}><Eye />View full lease abstract</Button>
    </div>
  ) : null
  const results = q ? (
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
          {results ?? (doc.status === "processing" ? <p className="mt-3 text-sm text-muted-foreground">{processingText}</p> : null)}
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
                const sectionKey = `${c.key}:${s.key}`
                const sectionOpen = q ? true : !closedSections.includes(sectionKey)
                return (
                  <Collapsible key={s.key} open={sectionOpen} onOpenChange={() => { if (!q) toggleSection(sectionKey) }} className="flex flex-col gap-1">
                    <CollapsibleTrigger render={<Button variant="ghost" size="xs" className="w-full justify-between px-2.5 text-xs font-semibold text-foreground" />}>
                      <HighlightedText text={s.label} query={q ? search : ""} />
                      <ChevronDown data-icon="inline-end" className={cn(sectionOpen && "rotate-180")} />
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="flex flex-col gap-1">
                        {s.fields.map(f => {
                          const active = isActive(f)
                          const citable = Boolean(f.citation) && !f.silent
                          const hasHistory = Boolean(f.history && f.history.length > 1)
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
                              {hasHistory && historyOpen && <FieldHistory field={f} docs={docs} onCite={onCite} />}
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
// Static class lookups so the zoom and rotation stay on theme classes (no inline styles).
const ZOOM_WIDTH: Record<number, string> = { 60: "max-w-[29rem]", 80: "max-w-[38rem]", 100: "max-w-3xl", 120: "max-w-[58rem]", 140: "max-w-[67rem]", 160: "max-w-[77rem]", 180: "max-w-[86rem]", 200: "max-w-[96rem]" }
const ZOOM_TEXT: Record<number, string> = { 60: "text-xs", 80: "text-xs", 100: "text-sm", 120: "text-base", 140: "text-lg", 160: "text-lg", 180: "text-xl", 200: "text-xl" }
const ROTATE_CLASS: Record<number, string> = { 0: "", 90: "rotate-90 my-24", 180: "rotate-180", 270: "-rotate-90 my-24" }
const pageDomId = (docId: string, page: number) => `viewer-${docId}-page-${page}`

// Citation navigation: the active field, and a step through the several places it is cited.
interface CitationSources { label: string; citations: Citation[]; index: number }

const sameCitation = (a: Citation, b: Citation) => a.category === b.category && a.page === b.page && a.para === b.para

function PaneControls({ zoom, onZoom, onRotate, currentPage, numPages, onPage, sources, onSource, onFocusSource }: {
  zoom: number; onZoom: (delta: number) => void; onRotate: (delta: number) => void
  currentPage: number; numPages: number; onPage: (page: number) => void
  sources: CitationSources | null; onSource: (delta: number) => void; onFocusSource: () => void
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
      <div className="flex items-center gap-2">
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
      </div>
    </header>
  )
}

function DocumentPane({ doc, pages, highlight, fieldsByPara, loading, query, activeMatch, sources, onSource, onFocusSource }: {
  doc: ViewerDoc; pages: ReturnType<typeof docPages>; highlight: Citation | null; fieldsByPara: Map<string, AbstractField[]>; loading: boolean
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
                const active = highlight?.category === doc.category && highlight.page === p.page && highlight.para === par.id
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

export function DocumentViewer({ open, onOpenChange, lease, assetName, docs, initialDocId, initialCitation, onViewAbstract, tenantName, chatEnabled = true, silentFieldsToggleEnabled = true }: DocumentViewerProps) {
  const [activeId, setActiveId] = React.useState(initialDocId ?? docs[0]?.id)
  const [highlight, setHighlight] = React.useState<Citation | null>(initialCitation ?? null)
  const [chatOpen, setChatOpen] = React.useState(true)
  // Below lg the three panes cannot sit side by side, so one is shown at a time.
  const [narrowPane, setNarrowPane] = React.useState<NarrowPane>("document")
  const [abstractLoading, setAbstractLoading] = React.useState(true)
  const [docLoading, setDocLoading] = React.useState(true)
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

  // Mock loading: the abstract loads once per open, each document loads when it is shown.
  React.useEffect(() => {
    if (!open) return
    setAbstractLoading(true)
    const t = setTimeout(() => setAbstractLoading(false), 400)
    return () => clearTimeout(t)
  }, [open, lease])
  React.useEffect(() => {
    if (!open) return
    setDocLoading(true)
    const t = setTimeout(() => setDocLoading(false), 250)
    return () => clearTimeout(t)
  }, [open, docKey])
  // Legacy: the abstract shows whenever the document has an abstract id, whatever its status. Without ids, fall back to category and verified status.
  const abstractId = doc ? (doc as ViewerDoc & AbstractRef).abstractId : undefined
  const abstracted = doc && lease ? (abstractId !== undefined ? Boolean(abstractId) : isAbstracted(doc) && doc.status === "expert_verified") : false
  const titleName = tenantName ?? lease?.tenant
  const pages = React.useMemo(() => (doc ? docPages(doc, lease, assetName) : []), [doc, lease, assetName])
  const fields = React.useMemo(() => (lease ? allFields(buildAbstract(lease)) : []), [lease])

  // Which abstract fields were read from each paragraph of the open document.
  const fieldsByPara = React.useMemo(() => {
    const m = new Map<string, AbstractField[]>()
    if (!doc || !abstracted) return m
    for (const f of fields) {
      const c = f.citation
      if (c && c.category === doc.category) {
        const k = `${c.page}:${c.para}`
        m.set(k, [...(m.get(k) ?? []), f])
      }
    }
    return m
  }, [doc, abstracted, fields])

  const goTo = React.useCallback((c: Citation) => {
    const target = docs.find(d => d.category === c.category) ?? doc
    if (target) setActiveId(target.id)
    setHighlight(c)
    setActiveMatch(null)
    setNarrowPane("document")
  }, [docs, doc])

  // The active field is the one whose citation (or an earlier version's) is open. All its distinct citations are its sources.
  const sources = React.useMemo<CitationSources | null>(() => {
    if (!highlight || !abstracted || activeMatch) return null
    const f = fields.find(x => x.citation && sameCitation(x.citation, highlight))
      ?? fields.find(x => x.history?.some(h => sameCitation(h.citation, highlight)))
    if (!f || !f.citation) return null
    const citations: Citation[] = []
    for (const c of [f.citation, ...(f.history ?? []).map(h => h.citation)]) if (!citations.some(x => sameCitation(x, c))) citations.push(c)
    const index = citations.findIndex(c => sameCitation(c, highlight))
    return { label: f.label, citations, index: Math.max(0, index) }
  }, [highlight, abstracted, activeMatch, fields])
  const stepSource = (delta: number) => {
    if (!sources) return
    const n = sources.citations.length
    goTo(sources.citations[(sources.index + delta + n) % n])
  }
  const focusSource = () => { if (doc && highlight) document.getElementById(paraDomId(doc.id, highlight.para))?.scrollIntoView({ behavior: "smooth", block: "center" }) }

  // A search match names its own document, which can share a category with another one.
  const openMatch = React.useCallback((m: PdfMatch) => {
    setActiveId(m.docId)
    setHighlight(matchCitation(m))
    setActiveMatch({ docId: m.docId, page: m.page, para: m.para, occurrence: m.occurrence })
    setNarrowPane("document")
  }, [])

  const download = () => {
    if (!doc) return
    const name = downloadDocument(doc, lease, assetName)
    toast(`Downloaded ${name}`)
  }

  // Scroll the cited paragraph into view once the right document is rendered.
  React.useEffect(() => {
    if (!open || !doc || !highlight || docLoading) return
    const t = setTimeout(() => (document.getElementById(activeMatchDomId(doc.id)) ?? document.getElementById(paraDomId(doc.id, highlight.para)))?.scrollIntoView({ behavior: "smooth", block: "center" }), 80)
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
            <DialogDescription className="truncate">{lease?.asset ?? assetName ?? "Building document"}</DialogDescription>
          </div>
          <div className="hidden shrink-0 md:block"><DocStatusLabel status={doc.status} /></div>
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
                  <span className="text-xs text-muted-foreground">{d.filename} · {fmtDate(d.uploaded)}</span>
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
            <NavPanel lease={lease} doc={doc} docs={docs} assetName={assetName} abstracted={abstracted} loading={abstractLoading} activeCitation={highlight} onCite={goTo} onOpenMatch={openMatch} onViewAbstract={onViewAbstract} onClearCitation={() => { setHighlight(null); setActiveMatch(null) }} onQueryChange={setDocQuery} silentToggle={silentFieldsToggleEnabled} />
          </div>
          <div className={cn("min-w-0 flex-1 flex-col", narrowPane === "document" ? "flex" : narrowPane === "fields" ? "hidden md:flex" : "hidden lg:flex")}>
            <DocumentPane doc={doc} pages={pages} highlight={highlight} fieldsByPara={fieldsByPara} loading={docLoading} query={docQuery} activeMatch={activeMatch} sources={sources} onSource={stepSource} onFocusSource={focusSource} />
          </div>
          {chatEnabled && (
            <div className={cn("shrink-0 overflow-hidden transition-[width] duration-200 ease-linear", narrowPane === "chat" ? "block min-w-0 flex-1 lg:flex-none" : "hidden lg:block", chatOpen ? "lg:w-80" : "lg:w-0")} inert={!chatOpen && narrowPane !== "chat"}>
              <div className="h-full w-full border-l border-border lg:w-80">
                <ChatPanel lease={lease} doc={doc} abstracted={abstracted} fields={fields} pages={pages} onCite={goTo} onCollapse={() => { setChatOpen(false); setNarrowPane("document") }} />
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
