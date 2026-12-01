import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Download, FileText, Send } from "lucide-react"

// Encumbrance clearing for the deal profile: a to do list of rights that still need a response,
// a way to submit each response or generate a notice letter, and a history of cleared rights.

export type ClearableEncumbrance = {
  optionType: string
  holder: string
  suite: string
  floor: string
  sf: number
  priority: number
  expiry?: string
  notes?: string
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

function TodoCard({ enc, index, state, onRespond, onLetter }: {
  enc: ClearableEncumbrance
  index: number
  state: TodoState
  onRespond: () => void
  onLetter: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const details = [
    { label: "Space", value: `${enc.suite}, ${enc.sf.toLocaleString()} sf` },
    { label: "Floor", value: enc.floor },
    { label: "Expires", value: enc.expiry },
    { label: "Priority", value: `${enc.priority}${enc.priority === 1 ? "st" : enc.priority === 2 ? "nd" : "rd"} right` },
  ].filter(d => d.value)
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base text-foreground"><span className="font-semibold">{index + 1}. {enc.optionType}</span>, {enc.holder}</p>
          <p className="mt-1 text-sm text-foreground"><span className="font-semibold">Latest notice date:</span> {enc.expiry ?? "Not set"}</p>
        </div>
        {state.noticeSentOn && <Badge variant="outline" className="shrink-0">Notice sent {fmt(state.noticeSentOn)}</Badge>}
      </div>

      <p className="text-sm text-foreground">
        {enc.notes ?? `${enc.holder} holds a ${enc.optionType} on ${enc.suite}.`}{" "}
        <Button variant="link" className="h-auto p-0 text-sm text-foreground underline" onClick={() => setOpen(v => !v)}>
          {open ? "Hide details" : "View details"}
        </Button>
      </p>

      <Collapsible open={open}>
        <CollapsibleContent>
          <dl className="flex flex-col divide-y divide-border/60 rounded-lg border border-border px-3">
            {details.map(d => (
              <div key={d.label} className="flex items-baseline justify-between gap-4 py-2">
                <dt className="text-sm text-muted-foreground">{d.label}</dt>
                <dd className="text-right text-sm font-medium text-foreground">{d.value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-2 flex items-center gap-4">
            <Button variant="link" size="sm" className="h-auto px-0 text-sm">View in abstract</Button>
            <Button variant="link" size="sm" className="h-auto px-0 text-sm">View in lease</Button>
          </div>
        </CollapsibleContent>
      </Collapsible>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={onRespond}>Submit response</Button>
        {NEEDS_NOTICE.has(enc.optionType) && (
          <Button variant="ghost" className="gap-1.5" onClick={onLetter}>
            <FileText className="h-4 w-4" />{state.noticeSentOn ? "View notice letter" : "Generate notice letter"}
          </Button>
        )}
      </div>
    </div>
  )
}

// ─── History ──────────────────────────────────────────────────────────────────

function History({ records, onView }: { records: HistoryRecord[]; onView: (r: HistoryRecord) => void }) {
  const groups = React.useMemo(() => {
    const map = new Map<string, HistoryRecord[]>()
    for (const r of [...records].sort((a, b) => b.date.localeCompare(a.date))) map.set(r.key, [...(map.get(r.key) ?? []), r])
    return Array.from(map.values())
  }, [records])

  if (groups.length === 0) return <p className="py-8 text-center text-sm text-muted-foreground">No cleared encumbrances yet.</p>
  return (
    <div className="flex flex-col gap-6">
      {groups.map(g => (
        <section key={g[0].key} className="flex flex-col gap-3">
          <h3 className="text-base text-foreground"><span className="font-semibold">{g[0].title}</span>, {g[0].holder}</h3>
          <ul className="flex flex-col divide-y divide-border/60 rounded-xl border border-border bg-card">
            {g.map(r => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-sm text-foreground"><span className="font-semibold">{fmt(r.date)}:</span> {r.reference}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{RESPONSE_LABEL[r.response]}</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => onView(r)}>View record</Button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

// ─── Tab ──────────────────────────────────────────────────────────────────────

export function EncumbranceClearing({ dealId, items }: { dealId: string; items: ClearableEncumbrance[] }) {
  const sorted = React.useMemo(() => [...items].sort((a, b) => a.priority - b.priority), [items])
  const initial = React.useMemo<ClearingState>(() => store[dealId] ?? { cleared: {}, todo: {} }, [dealId])
  const [state, setState] = React.useState<ClearingState>(initial)
  const [view, setView] = React.useState("todo")
  const [responding, setResponding] = React.useState<ClearableEncumbrance | null>(null)
  const [letterFor_, setLetterFor] = React.useState<ClearableEncumbrance | null>(null)
  const [record, setRecord] = React.useState<HistoryRecord | null>(null)

  const update = (next: ClearingState) => { store[dealId] = next; setState(next) }
  const history = React.useMemo(() => [...Object.values(state.cleared), ...seedHistory(sorted)], [state.cleared, sorted])
  const open = sorted.filter(e => !state.cleared[keyOf(e)])

  const submit = (enc: ClearableEncumbrance, r: { response: Response; date: string; notes: string; document?: string }) => {
    const rec: HistoryRecord = {
      id: `c-${keyOf(enc)}`, key: `${enc.optionType}|${enc.holder}`, title: enc.optionType, holder: enc.holder,
      date: r.date, reference: `${enc.suite} deal`, response: r.response, notes: r.notes || undefined, document: r.document, clearedBy: "You",
    }
    update({ ...state, cleared: { ...state.cleared, [keyOf(enc)]: rec } })
    setResponding(null)
    setView("history")
  }

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={view} onValueChange={v => setView(v as string)}>
        <TabsList variant="line" className="mb-4 justify-start">
          <TabsTrigger value="todo">To do</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="todo">
          {open.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {sorted.length === 0 ? "No encumbrances on file for this deal." : "All encumbrances are cleared. See the history for the records."}
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">{open.length} {open.length === 1 ? "right needs" : "rights need"} a response before this deal can close. Clear them in priority order.</p>
              {open.map((enc, i) => (
                <TodoCard
                  key={keyOf(enc)}
                  enc={enc}
                  index={i}
                  state={state.todo[keyOf(enc)] ?? {}}
                  onRespond={() => setResponding(enc)}
                  onLetter={() => setLetterFor(enc)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history"><History records={history} onView={setRecord} /></TabsContent>
      </Tabs>

      <ResponseDialog enc={responding} onClose={() => setResponding(null)} onSubmit={r => responding && submit(responding, r)} />
      <LetterDialog
        enc={letterFor_}
        onClose={() => setLetterFor(null)}
        onSent={() => { if (letterFor_) update({ ...state, todo: { ...state.todo, [keyOf(letterFor_)]: { noticeSentOn: TODAY } } }); setLetterFor(null) }}
      />
      <RecordDialog rec={record} onClose={() => setRecord(null)} />
    </div>
  )
}

