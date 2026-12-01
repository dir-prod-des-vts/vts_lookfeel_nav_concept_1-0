import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { Download, FileText, Send } from "lucide-react"

// Encumbrance clearing, shared by the deal profile, the stacking plan popovers and the space flyout:
// rights that still need a response, a way to submit each response or generate a notice letter,
// and a history of cleared rights. State is kept per scope (a deal or a space).

export type ClearableEncumbrance = {
  optionType: string
  holder: string
  suite: string
  floor: string
  sf: number
  priority: number
  expiry?: string
  notes?: string
  /** Optional detail rows and legal text, used instead of the default space rows and note. */
  details?: { label: string; value: string }[]
  snippet?: string
}

type Response = "declined" | "waived" | "exercised" | "lapsed"

const RESPONSE_LABEL: Record<Response, string> = {
  declined: "Declined",
  waived: "Waived",
  exercised: "Exercised",
  lapsed: "Deadline passed with no response",
}
const RESPONSE_HELP: Record<Response, string> = {
  declined: "The holder chose not to exercise the right.",
  waived: "The holder gave up the right in writing.",
  exercised: "The holder will take the space. This blocks the deal.",
  lapsed: "The response window closed and the right was not exercised.",
}

interface HistoryRecord {
  id: string
  key: string // groups records by right and holder
  title: string
  holder: string
  date: string
  reference: string
  response: Response
  notes?: string
  document?: string
  clearedBy: string
}

interface TodoState { noticeSentOn?: string }

interface ClearingState { cleared: Record<string, HistoryRecord>; todo: Record<string, TodoState> }

const store: Record<string, ClearingState> = {}
const EMPTY: ClearingState = { cleared: {}, todo: {} }
let version = 0
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
function write(scope: string, next: ClearingState) { store[scope] = next; version++; listeners.forEach(l => l()) }

/** Re-renders the caller whenever any clearing state changes. */
export function useClearingVersion() { return React.useSyncExternalStore(subscribe, () => version) }
export const spaceScope = (floor: number, suite: string) => `space:${floor}:${suite}`
export const clearingState = (scope: string) => store[scope] ?? EMPTY
export const openItems = (scope: string, items: ClearableEncumbrance[]) => items.filter(e => !clearingState(scope).cleared[keyOf(e)])
export const historyFor = (scope: string, items: ClearableEncumbrance[]): HistoryRecord[] => [...Object.values(clearingState(scope).cleared), ...seedHistory(items)]

function recordResponse(scope: string, enc: ClearableEncumbrance, r: { response: Response; date: string; notes: string; document?: string }) {
  const rec: HistoryRecord = {
    id: `c-${scope}-${keyOf(enc)}`, key: `${enc.optionType}|${enc.holder}`, title: enc.optionType, holder: enc.holder,
    date: r.date, reference: scope.startsWith("space:") ? `${enc.suite} availability` : `${enc.suite} deal`,
    response: r.response, notes: r.notes || undefined, document: r.document, clearedBy: "You",
  }
  const cur = clearingState(scope)
  write(scope, { ...cur, cleared: { ...cur.cleared, [keyOf(enc)]: rec } })
}
function markNoticeSent(scope: string, enc: ClearableEncumbrance) {
  const cur = clearingState(scope)
  write(scope, { ...cur, todo: { ...cur.todo, [keyOf(enc)]: { noticeSentOn: TODAY } } })
}

type OptionInfo = { description: string; fields: { label: string; value: string }[]; legalSnippet: string }

/** The rights over a space that need clearing: the renewal held by the in-place tenant, then rights held by others. */
export function clearablesFor(
  space: { suite: string; sf: number; tenant?: string; leaseOptions?: string[]; encumbrances?: { tenant: string; optionType: string; details: { label: string; value: string }[] }[] },
  floor: number,
  optionDetails: Record<string, OptionInfo>,
): ClearableEncumbrance[] {
  const base = { suite: `Suite ${space.suite}`, floor: `Floor ${floor}`, sf: space.sf }
  const items: ClearableEncumbrance[] = []
  if (space.tenant && space.leaseOptions?.includes("Renewal Option")) {
    const d = optionDetails["Renewal Option"]
    items.push({ ...base, optionType: "Renewal Option", holder: space.tenant, priority: 1, expiry: d?.fields.find(f => f.label === "Notice Deadline")?.value, details: d?.fields, snippet: d?.legalSnippet })
  }
  for (const e of space.encumbrances ?? []) {
    items.push({ ...base, optionType: e.optionType, holder: e.tenant, priority: items.length + 1, details: e.details, snippet: optionDetails[e.optionType]?.legalSnippet })
  }
  return items
}

const keyOf = (e: ClearableEncumbrance) => `${e.optionType}|${e.holder}|${e.suite}`
const NEEDS_NOTICE = new Set(["ROFO", "ROFR", "Expansion Option"])
const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
const TODAY = "2026-11-30"

const PAST: [string, string, Response][] = [
  ["2024-01-31", "Etsy lease", "declined"],
  ["2022-01-31", "Alloy lease", "declined"],
  ["2023-06-12", "Meridian renewal", "waived"],
]

/** Earlier clearing records for the same rights, from other leases and deals. */
function seedHistory(items: ClearableEncumbrance[]): HistoryRecord[] {
  return items.flatMap((e, i) =>
    PAST.slice(i % 2, (i % 2) + (i % 2 === 0 ? 2 : 1)).map(([date, reference, response], j) => ({
      id: `h-${keyOf(e)}-${j}`,
      key: `${e.optionType}|${e.holder}`,
      title: e.optionType,
      holder: e.holder,
      date, reference, response,
      notes: response === "waived" ? "Waiver letter received from the holder's counsel." : "Holder confirmed by email that it would not exercise.",
      document: `${reference} response.pdf`,
      clearedBy: "Jessica Lee",
    }))
  )
}

function letterFor(e: ClearableEncumbrance) {
  return `${fmt(TODAY)}

${e.holder}
Attention: Real estate department

Re: Notice of ${e.optionType} for ${e.suite}, ${e.floor}

Dear ${e.holder},

Under the ${e.optionType} in your lease, we are writing to tell you that ${e.suite} (${e.sf.toLocaleString()} rentable sf) is being offered to a third party.

Please confirm in writing whether you intend to exercise your right. ${(e.notes ?? "Your response is due within the period set out in your lease").replace(/\.?$/, ".")}${e.expiry ? ` This right expires on ${e.expiry}.` : ""}

If we do not hear from you within that period, we will treat the right as not exercised for this space.

Sincerely,
VTS Tower leasing team`
}

// ─── Dialogs ──────────────────────────────────────────────────────────────────

function ResponseDialog({ enc, onClose, onSubmit }: {
  enc: ClearableEncumbrance | null
  onClose: () => void
  onSubmit: (r: { response: Response; date: string; notes: string; document?: string }) => void
}) {
  const [response, setResponse] = React.useState<Response>("declined")
  const [date, setDate] = React.useState(TODAY)
  const [notes, setNotes] = React.useState("")
  const [file, setFile] = React.useState("")
  React.useEffect(() => { if (enc) { setResponse("declined"); setDate(TODAY); setNotes(""); setFile("") } }, [enc])

  return (
    <Dialog open={enc !== null} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Submit response</DialogTitle>
          <DialogDescription>{enc?.optionType}, {enc?.holder}, {enc?.suite}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <RadioGroup value={response} onValueChange={v => setResponse(v as Response)}>
            {(Object.keys(RESPONSE_LABEL) as Response[]).map(r => (
              <label key={r} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 has-[[aria-checked=true]]:border-primary has-[[aria-checked=true]]:bg-primary/5">
                <RadioGroupItem value={r} className="mt-0.5" />
                <span className="flex flex-col">
                  <span className="text-sm font-medium text-foreground">{RESPONSE_LABEL[r]}</span>
                  <span className="text-xs text-muted-foreground">{RESPONSE_HELP[r]}</span>
                </span>
              </label>
            ))}
          </RadioGroup>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="enc-date" className="text-xs font-medium text-muted-foreground">Date of response</label>
            <Input id="enc-date" type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="enc-file" className="text-xs font-medium text-muted-foreground">Supporting document</label>
            <Input id="enc-file" type="file" onChange={e => setFile(e.target.files?.[0]?.name ?? "")} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="enc-notes" className="text-xs font-medium text-muted-foreground">Notes</label>
            <Textarea id="enc-notes" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Add context for the record" className="min-h-[72px] text-sm" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!date} onClick={() => onSubmit({ response, date, notes, document: file || undefined })}>Submit response</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function LetterDialog({ enc, onClose, onSent }: { enc: ClearableEncumbrance | null; onClose: () => void; onSent: () => void }) {
  const [text, setText] = React.useState("")
  React.useEffect(() => { if (enc) setText(letterFor(enc)) }, [enc])
  return (
    <Dialog open={enc !== null} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Notice letter</DialogTitle>
          <DialogDescription>Drafted from the right and space. Edit it before you send.</DialogDescription>
        </DialogHeader>
        <Textarea value={text} onChange={e => setText(e.target.value)} className="min-h-[320px] font-mono text-xs leading-relaxed" aria-label="Notice letter" />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="outline"><Download className="h-3.5 w-3.5" />Download</Button>
          <Button onClick={onSent}><Send className="h-3.5 w-3.5" />Mark as sent</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RecordDialog({ rec, onClose }: { rec: HistoryRecord | null; onClose: () => void }) {
  const [shown, setShown] = React.useState<HistoryRecord | null>(null)
  React.useEffect(() => { if (rec) setShown(rec) }, [rec])
  if (!shown) return null
  const rows = [
    { label: "Right", value: `${shown.title}, ${shown.holder}` },
    { label: "Response", value: RESPONSE_LABEL[shown.response] },
    { label: "Date", value: fmt(shown.date) },
    { label: "Cleared for", value: shown.reference },
    { label: "Recorded by", value: shown.clearedBy },
    { label: "Document", value: shown.document },
    { label: "Notes", value: shown.notes },
  ].filter(r => r.value)
  return (
    <Dialog open={rec !== null} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Clearing record</DialogTitle>
          <DialogDescription>{shown.title}, {shown.holder}</DialogDescription>
        </DialogHeader>
        <dl className="flex flex-col divide-y divide-border/60">
          {rows.map(r => (
            <div key={r.label} className="flex items-baseline justify-between gap-4 py-2 first:pt-0 last:pb-0">
              <dt className="shrink-0 text-sm text-muted-foreground">{r.label}</dt>
              <dd className="text-right text-sm font-medium text-foreground">{r.value}</dd>
            </div>
          ))}
        </dl>
        <DialogFooter><Button variant="outline" onClick={onClose}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── To do ────────────────────────────────────────────────────────────────────

function TodoCard({ enc, first, state, compact = false, onRespond, onLetter }: {
  enc: ClearableEncumbrance
  first: boolean
  state: TodoState
  compact?: boolean
  onRespond: () => void
  onLetter: () => void
}) {
  const rows = enc.details ?? [
    { label: "Space", value: `${enc.suite} · ${enc.sf.toLocaleString()} sf` },
    { label: "Floor", value: enc.floor },
    ...(enc.expiry ? [{ label: "Expires", value: enc.expiry }] : []),
    { label: "Priority", value: `${enc.priority}${enc.priority === 1 ? "st" : enc.priority === 2 ? "nd" : "rd"} right` },
  ]
  const text = enc.snippet ?? enc.notes
  const sm = compact
  return (
    <div className={cn(sm ? "py-3" : "py-4", first && "pt-0")}>
      <div className={cn("flex items-start", sm ? "mb-2 gap-2" : "mb-3 gap-3")}>
        <span className={cn("mt-0.5 flex shrink-0 items-center justify-center rounded-full font-bold text-primary-foreground", sm ? "size-4 bg-primary text-[10px]" : "size-6 bg-destructive text-xs")}>{enc.priority}</span>
        <div className="min-w-0 flex-1">
          <p className={cn("font-semibold leading-tight text-foreground", sm ? "text-sm" : "text-base")}>{enc.optionType}</p>
          <p className={cn("mt-0.5 text-muted-foreground", sm ? "text-xs leading-tight" : "text-sm")}>{enc.holder} · {enc.suite}</p>
        </div>
      </div>
      <div className={cn("flex flex-col", sm ? "ml-6 gap-2" : "ml-9 gap-3")}>
        <div className={cn("flex items-center", sm ? "gap-3" : "gap-4")}>
          <Button variant="link" size="sm" className={cn("h-auto px-0 text-primary", sm ? "text-xs" : "text-sm")}>View in abstract</Button>
          <Button variant="link" size="sm" className={cn("h-auto px-0 text-primary", sm ? "text-xs" : "text-sm")}>View in lease</Button>
        </div>
        <div className="overflow-hidden rounded-md border border-border">
          {rows.map(({ label, value }, fi) => (
            <div key={label} className={cn("flex items-baseline", sm ? "gap-2 px-2.5 py-1.5" : "gap-3 px-3 py-2", fi % 2 === 0 ? "bg-muted/50" : "bg-background")}>
              <span className={cn("shrink-0 whitespace-nowrap font-semibold uppercase tracking-wide text-muted-foreground", sm ? "w-28 text-[10px]" : "w-20 text-xs")}>{label}</span>
              <span className={cn("font-medium text-foreground", sm ? "text-xs" : "text-sm")}>{value}</span>
            </div>
          ))}
        </div>
        {text && (
          <div className={cn("rounded-md border border-border bg-muted/50", sm ? "px-2.5 py-2" : "px-3 py-2.5")}>
            <p className={cn("italic leading-relaxed text-foreground", sm ? "text-xs" : "text-sm")}>&ldquo;{text}&rdquo;</p>
          </div>
        )}
        {state.noticeSentOn && (
          <div className={cn("flex items-center gap-2 rounded-md border border-border bg-muted/50", sm ? "px-2.5 py-2" : "px-3 py-2.5")}>
            <Send className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <p className={cn("text-foreground", sm ? "text-xs" : "text-sm")}>Notice sent {fmt(state.noticeSentOn)}</p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button size={sm ? "sm" : "default"} className={sm ? "h-7 text-xs" : undefined} onClick={onRespond}>Submit response</Button>
          {NEEDS_NOTICE.has(enc.optionType) && (
            <Button variant="ghost" size={sm ? "sm" : "default"} className={cn("gap-1.5", sm && "h-7 text-xs")} onClick={onLetter}>
              <FileText className={sm ? "h-3.5 w-3.5" : "h-4 w-4"} />{state.noticeSentOn ? "View notice letter" : "Generate notice letter"}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── History ──────────────────────────────────────────────────────────────────

function History({ records, onView, compact = false }: { records: HistoryRecord[]; onView: (r: HistoryRecord) => void; compact?: boolean }) {
  const groups = React.useMemo(() => {
    const map = new Map<string, HistoryRecord[]>()
    for (const r of [...records].sort((a, b) => b.date.localeCompare(a.date))) map.set(r.key, [...(map.get(r.key) ?? []), r])
    return Array.from(map.values())
  }, [records])

  if (groups.length === 0) return <p className={cn("py-2 text-muted-foreground", compact ? "text-xs" : "text-sm")}>No cleared encumbrances yet.</p>
  return (
    <div className="flex flex-col divide-y divide-border">
      {groups.map((g, gi) => (
        <section key={g[0].key} className={cn(compact ? "py-3" : "py-4", gi === 0 && "pt-0")}>
          <h4 className={cn("text-foreground", compact ? "text-sm" : "text-base")}><span className="font-semibold">{g[0].title}</span>, {g[0].holder}</h4>
          <ul className={cn("flex flex-col", compact ? "mt-2 gap-2" : "mt-3 gap-3")}>
            {g.map(r => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className={cn("text-foreground", compact ? "text-xs" : "text-sm")}><span className="font-semibold">{fmt(r.date)}:</span> {r.reference}</p>
                  <p className={cn("mt-0.5 text-muted-foreground", compact ? "text-xs" : "text-sm")}>{RESPONSE_LABEL[r.response]}</p>
                </div>
                <Button variant="outline" size="sm" className={compact ? "h-7 text-xs" : undefined} onClick={() => onView(r)}>View record</Button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

// ─── Shared actions and panel ─────────────────────────────────────────────────

/** Owns the response, letter and record dialogs. Call it once high in the tree so the dialogs outlive popovers. */
export function useClearing() {
  useClearingVersion()
  const [responding, setResponding] = React.useState<{ scope: string; enc: ClearableEncumbrance } | null>(null)
  const [lettering, setLettering] = React.useState<{ scope: string; enc: ClearableEncumbrance } | null>(null)
  const [record, setRecord] = React.useState<HistoryRecord | null>(null)
  const dialogs = (
    <>
      <ResponseDialog
        enc={responding?.enc ?? null}
        onClose={() => setResponding(null)}
        onSubmit={r => { if (responding) recordResponse(responding.scope, responding.enc, r); setResponding(null) }}
      />
      <LetterDialog
        enc={lettering?.enc ?? null}
        onClose={() => setLettering(null)}
        onSent={() => { if (lettering) markNoticeSent(lettering.scope, lettering.enc); setLettering(null) }}
      />
      <RecordDialog rec={record} onClose={() => setRecord(null)} />
    </>
  )
  return {
    requestResponse: (scope: string, enc: ClearableEncumbrance) => setResponding({ scope, enc }),
    requestLetter: (scope: string, enc: ClearableEncumbrance) => setLettering({ scope, enc }),
    viewRecord: (r: HistoryRecord) => setRecord(r),
    dialogs,
  }
}
export type Clearing = ReturnType<typeof useClearing>

/** Open rights with their actions, then the history of cleared rights. */
export function ClearingPanel({ scope, items, clearing, compact = false, inset = false, emptyMessage }: {
  scope: string
  items: ClearableEncumbrance[]
  clearing: Clearing
  compact?: boolean
  inset?: boolean
  emptyMessage?: string
}) {
  useClearingVersion()
  const sorted = React.useMemo(() => [...items].sort((a, b) => a.priority - b.priority), [items])
  const state = clearingState(scope)
  const open = openItems(scope, sorted)
  const history = historyFor(scope, sorted)
  const [historyOpen, setHistoryOpen] = React.useState(false)
  const pad = inset ? "px-3" : ""

  const list = open.length === 0 ? (
    <p className={cn("py-2 text-muted-foreground", compact ? "text-xs" : "text-sm", pad)}>
      {emptyMessage ?? (sorted.length === 0 ? "No encumbrances on file." : "All encumbrances are cleared.")}
    </p>
  ) : (
    <div className={cn("flex flex-col divide-y divide-border", pad)}>
      {open.map((enc, i) => (
        <TodoCard
          key={keyOf(enc)}
          enc={enc}
          first={i === 0}
          compact={compact}
          state={state.todo[keyOf(enc)] ?? {}}
          onRespond={() => clearing.requestResponse(scope, enc)}
          onLetter={() => clearing.requestLetter(scope, enc)}
        />
      ))}
    </div>
  )

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Open encumbrances">{list}</section>
      {sorted.length > 0 && (compact ? (
        <section aria-label="History" className={cn("border-t border-border pt-3", pad, inset && "pb-3")}>
          <Button variant="ghost" size="sm" className="h-7 px-0 text-xs text-primary hover:bg-transparent" onClick={() => setHistoryOpen(v => !v)}>
            {historyOpen ? "Hide history" : `Show history (${history.length})`}
          </Button>
          <Collapsible open={historyOpen}>
            <CollapsibleContent><div className="pt-2"><History records={history} onView={clearing.viewRecord} compact /></div></CollapsibleContent>
          </Collapsible>
        </section>
      ) : (
        <section aria-labelledby={`hist-${scope}`} className="flex flex-col gap-3 border-t border-border pt-4">
          <h3 id={`hist-${scope}`} className="text-sm font-semibold text-foreground">History</h3>
          <History records={history} onView={clearing.viewRecord} />
        </section>
      ))}
    </div>
  )
}

// ─── Deal profile tab ─────────────────────────────────────────────────────────

export function EncumbranceClearing({ dealId, items }: { dealId: string; items: ClearableEncumbrance[] }) {
  const clearing = useClearing()
  return (
    <>
      <ClearingPanel scope={dealId} items={items} clearing={clearing} emptyMessage={items.length === 0 ? "No encumbrances on file for this deal." : "All encumbrances are cleared."} />
      {clearing.dialogs}
    </>
  )
}
