import * as React from "react"
import { cn } from "@/lib/utils"
import { DocStatusLabel } from "@/components/doc-status-label"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { TenantAvatar } from "@/components/tenant-avatar"
import type { Lease } from "@/components/leases-page"
import {
  allFields, buildAbstract, docPages, fmtDate, isAbstracted,
  type AbstractField, type Citation, type ViewerDoc,
} from "@/lib/abstract-data"
import { ArrowUp, AudioLines, Eye, Mic, Plus, ChevronDown, Clock, Download, FileText, PanelRightClose, Search, Sparkle, X } from "lucide-react"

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
}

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
              <button key={sg} onClick={() => send(sg)}
                className="w-full rounded-md border border-primary bg-transparent px-3 py-2 text-left text-xs leading-snug text-primary transition-colors hover:bg-primary/10">
                {sg}
              </button>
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
            <button key={sg} onClick={() => send(sg)}
              className="w-full rounded-md border border-primary bg-transparent px-3 py-2 text-left text-xs leading-snug text-primary transition-colors hover:bg-primary/10">
              {sg}
            </button>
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

function NavPanel({ lease, doc, abstracted, pages, activeCitation, onCite, onViewAbstract }: {
  lease?: Lease; doc: ViewerDoc; abstracted: boolean; pages: ReturnType<typeof docPages>
  activeCitation: Citation | null; onCite: (c: Citation) => void; onViewAbstract?: (lease: Lease) => void
}) {
  const abstract = React.useMemo(() => (lease ? buildAbstract(lease) : null), [lease])
  const [search, setSearch] = React.useState("")
  const [hideSilent, setHideSilent] = React.useState(true)
  React.useEffect(() => { setSearch("") }, [doc.id])
  const q = search.trim().toLowerCase()

  const searchBox = (
    <InputGroup>
      <InputGroupAddon><Search /></InputGroupAddon>
      <InputGroupInput value={search} onChange={e => setSearch(e.target.value)} placeholder={abstracted ? "Search the abstract…" : "Search this document…"} aria-label={abstracted ? "Search the abstract" : "Search this document"} />
    </InputGroup>
  )

  if (!abstracted) {
    const matches = q ? pages.flatMap(p => p.paragraphs.filter(par => par.text.toLowerCase().includes(q)).map(par => ({ page: p.page, par }))) : []
    const description = doc.status === "processing"
      ? "Expert abstractors are reading this document. The abstract will appear here once it is verified."
      : doc.status === "invalid"
        ? "This document could not be processed for abstraction. You can still search it and ask the chat about it."
        : "VTS abstracts leases and amendments. You can still search this document and ask the chat about it."
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="shrink-0 border-b border-border p-3">{searchBox}</div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {q ? (
            matches.length ? (
              <ul className="flex flex-col gap-2">
                {matches.map(m => (
                  <li key={`${m.page}-${m.par.id}`}>
                    <button onClick={() => onCite({ category: doc.category, page: m.page, para: m.par.id })}
                      className="w-full rounded-lg border border-border p-2.5 text-left text-xs transition-colors hover:bg-muted/50">
                      <span className="text-muted-foreground">Page {m.page}</span>
                      <span className="mt-0.5 line-clamp-3 block text-foreground">{m.par.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No matches in this document.</p>
            )
          ) : (
            <Empty className="border border-dashed border-border">
              <EmptyHeader>
                <EmptyMedia variant="icon"><FileText /></EmptyMedia>
                <EmptyTitle>{doc.status === "processing" ? "Abstraction in progress" : doc.status === "invalid" ? "Could not be abstracted" : "Not abstracted"}</EmptyTitle>
                <EmptyDescription>{description}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </div>
      </div>
    )
  }

  const visible = (f: AbstractField) => (hideSilent ? !f.silent : true) && (!q || `${f.label} ${f.value}`.toLowerCase().includes(q))
  const categories = (abstract?.categories ?? [])
    .map(c => ({ ...c, sections: c.sections.map(s => ({ ...s, fields: s.fields.filter(visible) })).filter(s => s.fields.length > 0) }))
    .filter(c => c.sections.length > 0)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-col gap-3 border-b border-border p-3">
        {searchBox}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2"><Switch id="viewer-silent" size="sm" checked={hideSilent} onCheckedChange={c => setHideSilent(Boolean(c))} /><Label htmlFor="viewer-silent" className="font-normal">Hide silent fields</Label></div>
          {onViewAbstract && lease && <Button variant="outline" size="xs" onClick={() => onViewAbstract(lease)}><Eye />View abstract</Button>}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-1">
        {categories.length === 0 ? <p className="py-3 text-sm text-muted-foreground">No fields match your search.</p> : (
          <Accordion multiple defaultValue={["overview"]} key={q ? "search" : "browse"}>
            {categories.map(c => (
              <AccordionItem key={c.key} value={c.key}>
                <AccordionTrigger>{c.label}</AccordionTrigger>
                <AccordionContent>
                  <div className="flex flex-col gap-3">
                    {c.sections.map(s => (
                      <div key={s.key} className="flex flex-col gap-1">
                        <p className="text-xs font-semibold text-foreground">{s.label}</p>
                        {s.fields.map(f => {
                          const active = Boolean(f.citation && activeCitation && f.citation.category === activeCitation.category && f.citation.para === activeCitation.para && f.citation.page === activeCitation.page)
                          const content = (
                            <>
                              <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                                {f.label}
                                {f.history && f.history.length > 1 && <span className="inline-flex items-center gap-0.5 text-primary"><Clock className="h-3 w-3" />{f.history.length}</span>}
                              </span>
                              <span className={cn("text-sm", f.silent ? "text-muted-foreground" : "font-medium text-foreground")}>{f.value}</span>
                            </>
                          )
                          return f.citation ? (
                            <button key={f.path} onClick={() => onCite(f.citation!)}
                              className={cn("flex flex-col gap-0.5 rounded-lg border px-2.5 py-1.5 text-left transition-colors hover:bg-muted/50", active ? "border-primary bg-primary/5" : "border-transparent")}>
                              {content}
                            </button>
                          ) : (
                            <div key={f.path} className="flex flex-col gap-0.5 px-2.5 py-1.5">{content}</div>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}
      </div>
    </div>
  )
}

// ─── Document pane ────────────────────────────────────────────────────────────

function DocumentPane({ doc, pages, highlight, fieldsByPara }: {
  doc: ViewerDoc; pages: ReturnType<typeof docPages>; highlight: Citation | null; fieldsByPara: Map<string, AbstractField[]>
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-muted/40 p-4">
      {pages.map(p => (
        <section key={p.page} aria-label={`Page ${p.page}`} className="mx-auto w-full max-w-3xl rounded-lg border border-border bg-card p-8 shadow-sm">
          <div className="flex flex-col gap-4">
            {p.paragraphs.map(par => {
              const active = highlight?.category === doc.category && highlight.page === p.page && highlight.para === par.id
              const cited = fieldsByPara.get(`${p.page}:${par.id}`)
              return (
                <div key={par.id} id={paraDomId(doc.id, par.id)}
                  className={cn("rounded-md px-2 py-1.5 transition-colors", active && "bg-primary/10 ring-1 ring-primary/40")}>
                  {par.heading && <p className="mb-1 text-sm font-semibold text-foreground">{par.heading}</p>}
                  <p className="text-sm leading-relaxed text-foreground">{par.text}</p>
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
  )
}

// ─── Viewer ───────────────────────────────────────────────────────────────────

export function DocumentViewer({ open, onOpenChange, lease, assetName, docs, initialDocId, initialCitation, onViewAbstract }: DocumentViewerProps) {
  const [activeId, setActiveId] = React.useState(initialDocId ?? docs[0]?.id)
  const [highlight, setHighlight] = React.useState<Citation | null>(initialCitation ?? null)
  const [chatOpen, setChatOpen] = React.useState(true)

  // Reset to the requested document each time the viewer opens.
  React.useEffect(() => {
    if (!open) return
    setActiveId(initialDocId ?? docs[0]?.id)
    setHighlight(initialCitation ?? null)
    setChatOpen(true)
    // Callers rebuild `docs` on every render, so only an open or a new target document resets the viewer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDocId])

  const doc = docs.find(d => d.id === activeId) ?? docs[0]
  const abstracted = doc && lease ? isAbstracted(doc) && doc.status === "expert_verified" : false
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
  }, [docs, doc])

  // Scroll the cited paragraph into view once the right document is rendered.
  React.useEffect(() => {
    if (!open || !doc || !highlight) return
    const t = setTimeout(() => document.getElementById(paraDomId(doc.id, highlight.para))?.scrollIntoView({ behavior: "smooth", block: "center" }), 80)
    return () => clearTimeout(t)
  }, [open, doc, highlight])

  if (!doc) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-dvh w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0 ring-0 sm:max-w-none" showCloseButton={false}>
        <DialogHeader className="flex shrink-0 flex-row items-center gap-3 border-b border-border px-4 py-3">
          {lease && <TenantAvatar name={lease.tenant} />}
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-lg font-semibold">{lease?.tenant ?? assetName ?? "Building documents"}</DialogTitle>
            <DialogDescription className="truncate">{lease ? `${lease.asset}, Suite ${lease.suite}` : "Building document"}</DialogDescription>
          </div>
          <DocStatusLabel status={doc.status} />
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" className="max-w-64" />}>
              <FileText />
              <span className="truncate">{doc.category}</span>
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              {docs.map(d => (
                <DropdownMenuItem key={d.id} onClick={() => { setActiveId(d.id); setHighlight(null) }} className={cn("flex flex-col items-start gap-0.5", d.id === doc.id && "bg-muted")}>
                  <span className="text-sm font-medium">{d.category}</span>
                  <span className="text-xs text-muted-foreground">{d.filename} · {fmtDate(d.uploaded)}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger render={<Button variant="outline" size="icon" aria-label="Download" />}><Download /></TooltipTrigger>
              <TooltipContent>Download</TooltipContent>
            </Tooltip>
            {!chatOpen && (
              <Button variant="outline" onClick={() => setChatOpen(true)}><Sparkle data-icon="inline-start" />Ask VTS</Button>
            )}
          </TooltipProvider>
          <Button variant="ghost" size="icon" className="shrink-0" aria-label="Close and go back" onClick={() => onOpenChange(false)}><X /></Button>
        </DialogHeader>

        <div className="flex min-h-0 flex-1">
          <div className="hidden w-80 shrink-0 border-r border-border md:block">
            <NavPanel lease={lease} doc={doc} abstracted={abstracted} pages={pages} activeCitation={highlight} onCite={goTo} onViewAbstract={onViewAbstract} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <DocumentPane doc={doc} pages={pages} highlight={highlight} fieldsByPara={fieldsByPara} />
          </div>
          <div className={cn("hidden shrink-0 overflow-hidden transition-[width] duration-200 ease-linear lg:block", chatOpen ? "w-80" : "w-0")} inert={!chatOpen}>
            <div className="h-full w-80 border-l border-border">
              <ChatPanel lease={lease} doc={doc} abstracted={abstracted} fields={fields} pages={pages} onCite={goTo} onCollapse={() => setChatOpen(false)} />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
