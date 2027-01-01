import * as React from "react"
import { Bot, Building2, Calendar, Ellipsis, Frown, Mail, MapPin, Meh, Paperclip, Send, Smile, SmilePlus, Zap } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge, type BadgeTone } from "@/components/ui/badge"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AGENT_ICON_MAP } from "@/components/agents-page"
import { TEAM, useDealState } from "@/lib/deal-profile-store"

export type FeedSentiment = "positive" | "neutral" | "negative"

export interface FeedMeta {
  type: string
  date: string
  sentiment?: FeedSentiment
  asset?: string
}

export interface FeedEntry {
  initials: string
  name: string
  timestamp: string
  message: string
  kind: "update" | "comment" | "agent" | "email"
  meta?: FeedMeta
  date?: string
  email?: { direction: "sent" | "received"; subject: string; counterpart: string }
  /** The proposal iteration this comment was written against, for example "Landlord counter 2". */
  iteration?: string
}

const entryKey = (e: FeedEntry) => `${e.kind}-${e.name}-${e.timestamp}-${e.message.slice(0, 40)}`

/** Message text with @mentions of team members picked out. */
function MessageText({ text }: { text: string }) {
  const pattern = new RegExp(`(@(?:${TEAM.join("|")}))`, "g")
  return <>{text.split(pattern).map((part, i) => (part.startsWith("@") && TEAM.includes(part.slice(1)) ? <span key={i} className="font-medium text-primary">{part}</span> : <React.Fragment key={i}>{part}</React.Fragment>))}</>
}

/** Suggestions for the @mention being typed at the end of the text, or null. */
function mentionQuery(text: string): string | null {
  const m = /(?:^|\s)@([A-Za-z]*)$/.exec(text)
  return m ? m[1] : null
}

const REACTIONS = ["👍", "👏", "🎉", "❤️"]

const SENTIMENT_TAG: Record<FeedSentiment, string> = {
  positive: "bg-success/10 text-success-text",
  neutral: "bg-warning/15 text-warning-text",
  negative: "bg-destructive/10 text-destructive-text",
}

const SENTIMENT_TONE: Record<FeedSentiment, BadgeTone> = {
  positive: "success",
  neutral: "warning",
  negative: "destructive",
}

const SENTIMENT_TEXT: Record<FeedSentiment, string> = {
  positive: "text-success",
  neutral: "text-warning",
  negative: "text-destructive",
}

const SENTIMENT_ICON: Record<FeedSentiment, React.ElementType> = {
  positive: Smile,
  neutral: Meh,
  negative: Frown,
}

const SENTIMENT_LABEL: Record<FeedSentiment, string> = {
  positive: "Positive",
  neutral: "Neutral",
  negative: "Negative",
}

function FeedSubline({ timestamp, meta }: { timestamp: string; meta?: FeedMeta }) {
  return (
    <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      {meta && <span className="font-medium text-foreground/70">{meta.type}</span>}
      <span>{timestamp}</span>
    </p>
  )
}

function FeedFooterMeta({ meta }: { meta: FeedMeta }) {
  if (!meta.asset && !meta.sentiment) return null
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {meta.sentiment && (
        <Badge size="sm" variant={SENTIMENT_TONE[meta.sentiment]} className="font-normal">{SENTIMENT_LABEL[meta.sentiment]}</Badge>
      )}
      {meta.asset && (
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Building2 className="h-3 w-3" />{meta.asset}</span>
      )}
    </div>
  )
}

export function UpdateCard({ entry, onEdit, onDelete }: { entry: FeedEntry; onEdit?: (message: string) => void; onDelete?: () => void }) {
  const [reactions, setReactions] = React.useState<Record<string, number>>({})
  const [editing, setEditing] = React.useState(false)
  const [editText, setEditText] = React.useState(entry.message)
  const toggle = (r: string) => setReactions(prev => ({ ...prev, [r]: (prev[r] ?? 0) === 1 ? 0 : 1 }))

  if (entry.kind === "email" && entry.email) {
    const sent = entry.email.direction === "sent"
    return (
      <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-2">
        <div className="flex items-center gap-2.5">
          <Avatar>
            <AvatarFallback className="bg-muted text-muted-foreground">{sent ? <Send className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-foreground leading-tight truncate">
              <span className="font-semibold">{entry.name}</span>
              <span className="text-muted-foreground"> {sent ? "emailed" : "emailed you"}{sent ? ` ${entry.email.counterpart}` : ""}</span>
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">{entry.timestamp}</p>
          </div>
        </div>
        <div className="pl-10.5 flex flex-col gap-0.5">
          <p className="text-sm font-semibold text-foreground">{entry.email.subject}</p>
          <p className="text-sm text-muted-foreground line-clamp-2">{entry.message}</p>
        </div>
      </div>
    )
  }

  if (entry.kind === "agent") {
    const AgentIcon = AGENT_ICON_MAP[entry.name] ?? Bot
    return (
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 flex flex-col gap-2.5">
        <div className="flex items-center gap-2.5">
          <Avatar>
            <AvatarFallback className="bg-primary/15 text-primary"><AgentIcon className="h-4 w-4" /></AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground leading-none">{entry.name}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{entry.timestamp}</p>
          </div>
        </div>
        <p className="text-sm text-foreground/80 leading-relaxed pl-10.5">{entry.message}</p>
      </div>
    )
  }

  const isSystem = entry.kind === "update"
  const meta = entry.meta ?? (isSystem ? { type: "System update", date: entry.timestamp } : undefined)

  return (
    <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Avatar>
            <AvatarFallback className={cn("text-xs font-semibold", isSystem ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary")}>{entry.initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground leading-none">{entry.name}</p>
            <FeedSubline timestamp={entry.timestamp} meta={meta} />
          </div>
        </div>
      </div>
      {editing ? (
        <div className="flex flex-col gap-2">
          <Textarea aria-label="Edit update" rows={3} value={editText} onChange={e => setEditText(e.target.value)} className="text-sm" />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => { setEditing(false); setEditText(entry.message) }}>Cancel</Button>
            <Button size="sm" disabled={!editText.trim()} onClick={() => { onEdit?.(editText.trim()); setEditing(false) }}>Save</Button>
          </div>
        </div>
      ) : <p className="text-sm text-foreground leading-relaxed"><MessageText text={entry.message} /></p>}
      {entry.iteration && <div><Badge variant="neutral">On {entry.iteration}</Badge></div>}
      {meta && <FeedFooterMeta meta={meta} />}
      <div className="flex items-center gap-1.5 pt-1 border-t border-border/50">
        {REACTIONS.filter(r => reactions[r]).map(r => (
          <Button key={r} variant="ghost" size="xs" onClick={() => toggle(r)} aria-pressed aria-label={`Remove ${r} reaction`}
            className="h-7 rounded-md bg-primary/10 text-primary">
            {r}<span className="text-xs font-medium">{reactions[r]}</span>
          </Button>
        ))}
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Add a reaction" className="text-muted-foreground" />}>
            <SmilePlus className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="flex w-auto min-w-0 gap-0.5 p-1">
            {REACTIONS.map(r => (
              <DropdownMenuItem key={r} onClick={() => toggle(r)} aria-label={`React ${r}`} className="justify-center px-2 text-base">{r}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="More actions" className="ml-auto text-muted-foreground" />}>
            <Ellipsis className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36">
            <DropdownMenuItem>Share</DropdownMenuItem>
            {!isSystem && <DropdownMenuItem onClick={() => { setEditText(entry.message); setEditing(true) }}>Edit</DropdownMenuItem>}
            {!isSystem && <DropdownMenuItem variant="destructive" onClick={() => onDelete?.()}>Delete</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex items-center gap-2">
        <Avatar size="sm">
          <AvatarFallback className="text-xs font-semibold bg-muted text-muted-foreground">ES</AvatarFallback>
        </Avatar>
        <Input aria-label="Add a comment" placeholder="Add a comment…" className="h-8 flex-1 text-xs bg-muted/50" />
      </div>
    </div>
  )
}

/** Legacy tenant update types. */
export const TENANT_UPDATE_TYPES = ["Email", "Phone call", "Meeting", "Event or entertainment", "Rent relief", "Renewal discussion", "Sustainability conversation", "Other"]

const NO_ENTRIES: FeedEntry[] = []
const NO_KEYS: string[] = []
const NO_EDITS: Record<string, string> = {}

export function ActivityFeed({ entries, draftPrompt, showLogTour = true, updateTypes, dealId, lockReason, iteration, tourSpaces, onLogTour }: {
  entries: FeedEntry[]
  draftPrompt: string
  showLogTour?: boolean
  /** When set, the composer lets the author pick what kind of update it is. */
  updateTypes?: string[]
  /** With a deal id, posted updates, edits and deletes are saved for that deal. */
  dealId?: string
  /** When set, the composer is disabled and shows this reason. */
  lockReason?: string | null
  /** The latest proposal iteration, shown as a chip on new comments. */
  iteration?: string
  /** Spaces that can be picked when logging a tour. */
  tourSpaces?: string[]
  onLogTour?: (spaces: string[], message: string) => void
}) {
  const [updateType, setUpdateType] = React.useState("")
  const [draft, setDraft] = React.useState("")
  const storeId = dealId ?? "feed-local"
  const [posted, setPosted] = useDealState<FeedEntry[]>(storeId, "posted-comments", NO_ENTRIES)
  const [deletedKeys, setDeletedKeys] = useDealState<string[]>(storeId, "deleted-feed", NO_KEYS)
  const [edits, setEdits] = useDealState<Record<string, string>>(storeId, "edited-feed", NO_EDITS)
  const [toured, setToured] = React.useState<Set<string>>(new Set())
  const [logAsTour, setLogAsTour] = React.useState(false)
  const today = new Date().toISOString().slice(0, 10)
  const [updateDate, setUpdateDate] = React.useState(today)
  const fileRef = React.useRef<HTMLInputElement>(null)
  const dateRef = React.useRef<HTMLInputElement>(null)
  const [sentiment, setSentiment] = React.useState<FeedSentiment | undefined>()
  const SentimentIcon = sentiment ? SENTIMENT_ICON[sentiment] : SmilePlus
  const feed = [...posted, ...entries].filter(e => !deletedKeys.includes(entryKey(e))).map(e => ({ key: entryKey(e), entry: edits[entryKey(e)] ? { ...e, message: edits[entryKey(e)] } : e }))
  const mention = mentionQuery(draft)
  const suggestions = mention === null ? [] : TEAM.filter(n => n.toLowerCase().startsWith(mention.toLowerCase())).slice(0, 5)
  const pickMention = (name: string) => setDraft(prev => prev.replace(/@[A-Za-z]*$/, `@${name} `))
  const locked = Boolean(lockReason)

  function post() {
    const message = draft.trim()
    if (!message) return
    const meta: FeedMeta | undefined = sentiment || logAsTour || updateType
      ? { type: logAsTour ? "Tour" : updateType || "Update", date: "Just now", sentiment }
      : undefined
    if (logAsTour) onLogTour?.([...toured], message)
    setPosted(prev => [{ initials: "ES", name: "You", timestamp: "Just now", message, kind: "comment", meta, iteration: logAsTour ? undefined : iteration }, ...prev])
    setDraft("")
    setLogAsTour(false)
    setToured(new Set())
    setSentiment(undefined)
    setUpdateType("")
  }

  return (
    <div className="flex flex-col gap-0">
      <div className="flex flex-col gap-3">
        <div className="rounded-xl border border-primary/30 bg-card p-3 flex flex-col gap-2">
          {locked && <Alert><AlertDescription>{lockReason}</AlertDescription></Alert>}
          <Textarea value={draft} onChange={e => setDraft(e.target.value)} disabled={locked} aria-label="Post an update"
            placeholder={logAsTour ? "Describe the tour…" : "Post an update, @ to mention a teammate…"}
            className="resize-none text-sm min-h-24 border-0 bg-transparent p-0 focus-visible:ring-0 shadow-none"
            rows={3}
          />
          {suggestions.length > 0 && (
            <div role="listbox" aria-label="Mention a teammate" className="flex flex-col rounded-lg border border-border bg-popover p-1">
              {suggestions.map(n => (
                <Button key={n} role="option" variant="ghost" size="sm" className="justify-start" onClick={() => pickMention(n)}>@{n}</Button>
              ))}
            </div>
          )}
          {logAsTour && tourSpaces && tourSpaces.length > 0 && (
            <div className="flex flex-col gap-1.5 rounded-lg border border-border p-2.5">
              <p className="text-xs font-medium text-muted-foreground">Spaces toured</p>
              {tourSpaces.map(sp => (
                <div key={sp} className="flex items-center gap-2">
                  <Checkbox id={`tour-${sp}`} checked={toured.has(sp)} onCheckedChange={() => setToured(prev => { const n = new Set(prev); if (n.has(sp)) n.delete(sp); else n.add(sp); return n })} />
                  <Label htmlFor={`tour-${sp}`}>{sp}</Label>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="outline" disabled={locked} className="gap-1.5 text-primary border-primary/30 hover:bg-primary/5"
              onClick={() => setDraft(draftPrompt)}>
              <Zap className="h-3.5 w-3.5" />
              Draft
            </Button>
            <Button variant="outline" aria-label="Attach a file" className="text-primary border-primary/30 hover:bg-primary/5 w-8 p-0 rounded-full"
              onClick={() => fileRef.current?.click()}>
              <Paperclip className="h-3.5 w-3.5" />
            </Button>
            <Input ref={fileRef} type="file" tabIndex={-1} aria-hidden className="sr-only" />
            <Button variant="outline" aria-label="Set update date" className="text-primary border-primary/30 hover:bg-primary/5 w-8 p-0 rounded-full"
              onClick={() => (dateRef.current as HTMLInputElement & { showPicker?: () => void } | null)?.showPicker?.()}>
              <Calendar className="h-3.5 w-3.5" />
            </Button>
            <Input ref={dateRef} type="date" tabIndex={-1} aria-hidden value={updateDate} onChange={e => setUpdateDate(e.target.value)} className="sr-only" />
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button variant="outline"
                    aria-label={sentiment ? `Sentiment: ${SENTIMENT_LABEL[sentiment]}` : "Add sentiment"}
                    className={cn(
"w-8 p-0 rounded-full border-primary/30 hover:bg-primary/5",
 sentiment ? SENTIMENT_TAG[sentiment] :"text-primary",
 )}
                  />
                }
              >
                <SentimentIcon className="h-3.5 w-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-44">
                <DropdownMenuRadioGroup value={sentiment ?? "none"} onValueChange={v => setSentiment(v === "none" ? undefined : v as FeedSentiment)}>
                  {(["positive", "neutral", "negative"] as FeedSentiment[]).map(s => {
                    const Icon = SENTIMENT_ICON[s]
                    return (
                      <DropdownMenuRadioItem key={s} value={s}>
                        <Icon className={cn("h-4 w-4", SENTIMENT_TEXT[s])} />{SENTIMENT_LABEL[s]}
                      </DropdownMenuRadioItem>
                    )
                  })}
                  <DropdownMenuSeparator />
                  <DropdownMenuRadioItem value="none">
                    <SmilePlus className="h-4 w-4 text-muted-foreground" />No sentiment
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            {updateTypes && (
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button size="sm" variant="outline" className="gap-1.5 text-primary border-primary/30 hover:bg-primary/5" />}>
                  {updateType || "Update type"}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  <DropdownMenuRadioGroup value={updateType} onValueChange={setUpdateType}>
                    {updateTypes.map(t => <DropdownMenuRadioItem key={t} value={t}>{t}</DropdownMenuRadioItem>)}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {showLogTour && (
              <Button size="sm" variant="outline"
                onClick={() => setLogAsTour(v => !v)}
                className={cn("gap-1.5 text-primary border-primary/30 hover:bg-primary/5", logAsTour && "bg-primary/10")}>
                <MapPin className="h-3.5 w-3.5" />
                Log tour
              </Button>
            )}
            <Button size="sm" disabled={locked || !draft.trim()} className="gap-1.5 ml-auto" onClick={post}>
              <Send className="h-3.5 w-3.5" />
              Post
            </Button>
          </div>
        </div>

        {feed.length === 0
          ? <p className="text-sm text-muted-foreground py-4 text-center">No updates yet.</p>
          : feed.map(({ key, entry }) => (
            <UpdateCard key={key} entry={entry}
              onEdit={message => { if (posted.some(p => entryKey(p) === key)) setPosted(prev => prev.map(p => (entryKey(p) === key ? { ...p, message } : p))); else setEdits(prev => ({ ...prev, [key]: message })) }}
              onDelete={() => { if (posted.some(p => entryKey(p) === key)) setPosted(prev => prev.filter(p => entryKey(p) !== key)); else setDeletedKeys(prev => [...prev, key]) }} />
          ))
        }
      </div>
    </div>
  )
}
