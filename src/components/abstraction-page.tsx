import * as React from "react"
import { toast } from "sonner"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar"
import { Textarea } from "@/components/ui/textarea"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { FilterBar, toggleFilterValue, clearFilterKey, type FilterDef } from "@/components/filter-chip"
import { TenantAvatar } from "@/components/tenant-avatar"
import { DocumentViewer } from "@/components/document-viewer"
import { LEASES, type Lease } from "@/components/leases-page"
import { docsForLease, fmtDate } from "@/lib/abstract-data"
import {
  ALL_STATUSES, COUNTRIES, CURRENT_USER, DOC_SET_STATUS_TOOLTIP, PEOPLE, STATUS_LABEL, TASK_STATUS_TOOLTIP,
  buildAbstractionData, docSetStatus, formatTaskId,
  type AbstractionData, type AbstractionTask, type DocSetMeta, type Person, type TaskStatus,
} from "@/lib/abstraction-tasks-data"
import { PieChart, Pie, Cell } from "recharts"
import { Progress } from "@/components/ui/progress"
import { ChevronDown, Settings, CircleCheck, HelpCircle, Hourglass, Inbox, MessageSquare, PenLine, Download, Eye, EyeOff, FileText, Layers, ListChecks, Pencil, Send, Upload, Clock, Bell, User } from "lucide-react"

// Abstraction management, modeled on the VTS app's abstraction management page. Doc sets group the
// documents of one tenant lease. Tasks are the abstraction work on a single document. Opening a task
// shows the task details pane, where an abstractor's question is answered or an abstract is approved.

type View = "doc_sets" | "tasks"

const TODAY = "2026-12-15"
const OPEN_QUESTIONS: TaskStatus = "question_to_client"

const STATUS_CLS: Record<TaskStatus, string> = {
  submitted: "border-primary/20 bg-primary/10 text-primary",
  work_in_progress: "border-primary/20 bg-primary/10 text-primary",
  response_to_abg: "border-primary/20 bg-primary/10 text-primary",
  approval_requested: "border-primary/20 bg-primary/10 text-primary",
  question_to_client: "border-warning/20 bg-warning/10 text-warning-text",
  abstract_completed: "border-success/20 bg-success/10 text-success-text",
  do_not_process: "border-border bg-muted text-muted-foreground",
}

const initials = (name: string) => name.split(" ").map(w => w[0]).join("").slice(0, 2)
const day = (iso: string) => iso.slice(0, 10)
const stamp = (iso: string) => `${fmtDate(day(iso))}${iso.length > 10 ? `, ${iso.slice(11, 16)}` : ""}`

// ─── Rows ─────────────────────────────────────────────────────────────────────

interface TaskRow {
  id: string
  task: AbstractionTask
  meta: DocSetMeta
  taskId: string
  status: TaskStatus
  statusLabel: string
  tenant: string
  asset: string
  country: string
  documentType: string
  assignees: Person[]
  assigneeNames: string
  updatedOn: string
  createdOn: string
}

interface DocSetRow {
  id: string
  meta: DocSetMeta
  tasks: AbstractionTask[]
  status: TaskStatus
  statusLabel: string
  tenant: string
  asset: string
  country: string
  assignees: Person[]
  assigneeNames: string
  hasAbstract: boolean
  updatedOn: string
}

const peopleFor = (ids: string[]) => ids.map(id => PEOPLE.find(p => p.id === id)).filter((p): p is Person => Boolean(p))

// ─── Small pieces ─────────────────────────────────────────────────────────────

function StatusBadge({ status, docSet = false }: { status: TaskStatus; docSet?: boolean }) {
  const tip = (docSet ? DOC_SET_STATUS_TOOLTIP[status] : undefined) ?? TASK_STATUS_TOOLTIP[status]
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <Badge variant="outline" className={cn("font-medium", STATUS_CLS[status])}>{STATUS_LABEL[status]}</Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{tip}</TooltipContent>
    </Tooltip>
  )
}

function Assignees({ people, size = "sm" }: { people: Person[]; size?: "sm" | "default" }) {
  if (!people.length) return <span className="text-sm text-muted-foreground">None</span>
  const sorted = [...people].sort((a, b) => a.name.localeCompare(b.name))
  const shown = sorted.slice(0, 3)
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <AvatarGroup>
          {shown.map(p => <Avatar key={p.id} size={size}><AvatarFallback>{initials(p.name)}</AvatarFallback></Avatar>)}
          {sorted.length > shown.length && <AvatarGroupCount>+{sorted.length - shown.length}</AvatarGroupCount>}
        </AvatarGroup>
      </TooltipTrigger>
      <TooltipContent>{sorted.map(p => p.name).join(", ")}</TooltipContent>
    </Tooltip>
  )
}

const head = <T,>(title: string): ColumnDef<T, unknown>["header"] =>
  ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />

const muted = (text: string) => <span className="whitespace-nowrap text-sm text-muted-foreground">{text}</span>

// ─── Status summary ───────────────────────────────────────────────────────

// The pipeline in the order a document set moves through it. Laid out like the Deals summary: one card of
// cells, each with an icon, a label and a count. Click one to filter the table, click again to clear.
const PIPELINE: { status: TaskStatus; icon: React.ElementType; tone: string; ring: string; bar: string; fill: string }[] = [
  { status: "submitted", icon: Inbox, tone: "bg-muted-foreground/10 text-muted-foreground", ring: "fill-muted-foreground/40", bar: "**:data-[slot=progress-indicator]:bg-muted-foreground/40", fill: "bg-muted-foreground/40" },
  { status: "work_in_progress", icon: PenLine, tone: "bg-chart-1/10 text-chart-1", ring: "fill-chart-1", bar: "**:data-[slot=progress-indicator]:bg-chart-1", fill: "bg-chart-1" },
  { status: OPEN_QUESTIONS, icon: HelpCircle, tone: "bg-warning/10 text-warning-text", ring: "fill-warning", bar: "**:data-[slot=progress-indicator]:bg-warning", fill: "bg-warning" },
  { status: "response_to_abg", icon: MessageSquare, tone: "bg-chart-2/10 text-chart-2", ring: "fill-chart-2", bar: "**:data-[slot=progress-indicator]:bg-chart-2", fill: "bg-chart-2" },
  { status: "approval_requested", icon: Hourglass, tone: "bg-chart-3/10 text-chart-3", ring: "fill-chart-3", bar: "**:data-[slot=progress-indicator]:bg-chart-3", fill: "bg-chart-3" },
  { status: "abstract_completed", icon: CircleCheck, tone: "bg-success/10 text-success-text", ring: "fill-success", bar: "**:data-[slot=progress-indicator]:bg-success", fill: "bg-success" },
]

// Vertical bar: the fill height follows the share, in 1/20ths. Tailwind needs whole class names, so the
// sizes are looked up here instead of being set with an inline style.
const GROW = [
  "grow-0", "grow-1", "grow-2", "grow-3", "grow-4", "grow-5", "grow-6", "grow-7", "grow-8", "grow-9", "grow-10",
  "grow-11", "grow-12", "grow-13", "grow-14", "grow-15", "grow-16", "grow-17", "grow-18", "grow-19", "grow-20",
]

function StatusColumn({ share, fill }: { share: number; fill: string }) {
  const n = Math.min(20, Math.max(share > 0 ? 1 : 0, Math.round(share * 20)))
  return (
    <span className="flex h-9 w-2 shrink-0 flex-col justify-end overflow-hidden rounded-full bg-muted" aria-hidden="true">
      <span className={cn("basis-0", GROW[20 - n])} />
      <span className={cn("basis-0 rounded-full", GROW[n], fill)} />
    </span>
  )
}

// A ring per cell: the share of all document sets that sit in that status.
function StatusRing({ share, ring, children }: { share: number; ring: string; children: React.ReactNode }) {
  const data = [{ name: "share", value: share }, { name: "rest", value: Math.max(0, 1 - share) }]
  return (
    <span className="relative flex size-11 shrink-0 items-center justify-center" aria-hidden="true">
      <PieChart width={44} height={44}>
        <Pie data={data} dataKey="value" innerRadius={17} outerRadius={21} startAngle={90} endAngle={-270} stroke="none" isAnimationActive={false}>
          <Cell className={share > 0 ? ring : "fill-muted"} />
          <Cell className="fill-muted" />
        </Pie>
      </PieChart>
      <span className="absolute inset-0 flex items-center justify-center">{children}</span>
    </span>
  )
}

function PipelineSummary({ counts, selected, onSelect }: { counts: Record<TaskStatus, number>; selected: TaskStatus | null; onSelect: (s: TaskStatus | null) => void }) {
  const total = PIPELINE.reduce((sum, p) => sum + (counts[p.status] ?? 0), 0)
  // Hovering a segment lights its cell, and hovering a cell lights its segment. The others fade.
  const [hovered, setHovered] = React.useState<TaskStatus | null>(null)
  const [chart, setChart] = React.useState<"ring" | "bar" | "vbar">("ring")
  return (
    <div className={cn(cardBase, "flex flex-col overflow-hidden !p-0")}>
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <h2 className="text-xl font-semibold text-foreground">Abstraction status</h2>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">{total ? Math.round(((counts.abstract_completed ?? 0) / total) * 100) : 0}% completed</span>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="Summary display" />}>
              <Settings />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuRadioGroup value={chart} onValueChange={v => setChart(v as "ring" | "bar" | "vbar")}>
                <DropdownMenuRadioItem value="ring">Ring charts</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="bar">Horizontal bars</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="vbar">Vertical bars</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="mt-4 border-t border-border/60" />
      <div className="grid grid-cols-2 divide-border/60 sm:grid-cols-3 lg:grid-cols-6 lg:divide-x [&>button]:border-b [&>button]:border-border/60 lg:[&>button]:border-b-0">
      {PIPELINE.map(p => {
        const count = counts[p.status] ?? 0
        const on = selected === p.status
        const Icon = p.icon
        return (
          <button
            key={p.status}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(on ? null : p.status)}
            onMouseEnter={() => setHovered(p.status)}
            onMouseLeave={() => setHovered(null)}
            className={cn("@container flex flex-col gap-3 px-4 py-4 text-left transition-colors", (on || hovered === p.status) && "bg-muted/60")}
          >
            <span className="flex w-full flex-wrap items-center gap-x-3 gap-y-3">
              <span className="order-1 flex items-center gap-3">
                {chart === "vbar" && <StatusColumn share={total ? count / total : 0} fill={p.fill} />}
                {chart === "ring" ? (
                  <StatusRing share={total ? count / total : 0} ring={p.ring}>
                    <Icon className={cn("h-4 w-4", count > 0 ? "text-foreground" : "text-muted-foreground")} />
                  </StatusRing>
                ) : (
                  <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", count > 0 ? p.tone : "bg-muted text-muted-foreground")}>
                    <Icon className="h-4 w-4" />
                  </span>
                )}
              </span>
              <span className="order-3 w-full text-sm font-medium text-foreground @[11rem]:order-2 @[11rem]:w-auto @[11rem]:min-w-0 @[11rem]:flex-1">{STATUS_LABEL[p.status]}</span>
              <span className="order-2 ms-auto min-w-6 text-right text-2xl font-semibold leading-none tabular-nums text-foreground @[11rem]:order-3 @[11rem]:ms-0">{count}</span>
            </span>
            {chart === "bar" && <Progress value={total ? (count / total) * 100 : 0} className={cn("gap-0 **:data-[slot=progress-track]:h-2", p.bar)} aria-label={`${STATUS_LABEL[p.status]} share`} />}
          </button>
        )
      })}
      </div>
    </div>
  )
}

// ─── Task details pane ────────────────────────────────────────────────────────

function Attribute({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-semibold text-foreground">{value}</dd>
    </div>
  )
}

function ReassignPopover({ selected, disabled, onApply }: { selected: string[]; disabled: boolean; onApply: (ids: string[]) => void }) {
  const [open, setOpen] = React.useState(false)
  const [draft, setDraft] = React.useState(selected)
  React.useEffect(() => { if (open) setDraft(selected) }, [open, selected])
  const toggle = (id: string) => setDraft(d => (d.includes(id) ? d.filter(x => x !== id) : [...d, id]))
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="ghost" size="icon-sm" disabled={disabled} aria-label="Edit assignees" className="text-muted-foreground" />}>
        <Pencil />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 gap-3">
        <div className="flex flex-col gap-2">
          <Button variant="ghost" size="sm" className="justify-start" onClick={() => setDraft(draft.length === PEOPLE.length ? [] : PEOPLE.map(p => p.id))}>
            {draft.length === PEOPLE.length ? "Unselect all" : "Select all"}
          </Button>
          {PEOPLE.map(p => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <Checkbox checked={draft.includes(p.id)} onCheckedChange={() => toggle(p.id)} />
              {p.name}{p.name === CURRENT_USER ? " (Me)" : ""}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">This change will apply to all tasks in this doc set.</p>
        {!draft.length && <p className="text-xs text-destructive">Select at least one assignee to continue</p>}
        <Button size="sm" disabled={!draft.length} onClick={() => { onApply(draft); setOpen(false) }}>Apply</Button>
      </PopoverContent>
    </Popover>
  )
}

interface TaskPaneProps {
  row: TaskRow | null
  hasAbstract: boolean
  onClose: () => void
  onViewAbstract: (leaseId: string) => void
  onViewFile: (leaseId: string, docId: string) => void
  onApprove: (id: string) => void
  onDecline: (id: string, reason: string) => void
  onComment: (id: string, body: string) => void
  onNudge: (id: string) => void
  onReassign: (docSetId: string, ids: string[]) => void
  onUpload: (id: string) => void
}

function TaskPane({ row, hasAbstract, onClose, onViewAbstract, onViewFile, onApprove, onDecline, onComment, onNudge, onReassign, onUpload }: TaskPaneProps) {
  const [shown, setShown] = React.useState<TaskRow | null>(null)
  const [declining, setDeclining] = React.useState(false)
  const [reason, setReason] = React.useState("")
  const [comment, setComment] = React.useState("")
  React.useEffect(() => { if (row) setShown(row) }, [row])
  React.useEffect(() => { setDeclining(false); setReason(""); setComment("") }, [row?.id])
  if (!shown) return null
  const live = row ?? shown
  const { task, meta } = live
  const completed = task.status === "abstract_completed"
  const trimmed = reason.trim()

  return (
    <Sheet open={row !== null} onOpenChange={open => { if (!open) onClose() }}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="gap-1 border-b border-border/60 p-5 pr-12">
          <p className="eyebrow text-xs text-muted-foreground">Task details</p>
          <SheetTitle className="text-xl font-semibold">{live.taskId}</SheetTitle>
          <SheetDescription className="sr-only">Details for task {live.taskId}</SheetDescription>
          <div className="mt-2"><StatusBadge status={task.status} /></div>
        </SheetHeader>

        {task.status === "approval_requested" && (
          <div className="flex flex-col gap-3 border-b border-border/60 bg-warning/10 px-5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-foreground">
                Abstraction is done,{" "}
                <Button variant="link" className="h-auto p-0" disabled={!hasAbstract} onClick={() => onViewAbstract(meta.leaseId)}>review the lease abstract.</Button>
              </p>
              <div className="flex shrink-0 gap-2">
                <Button size="sm" onClick={() => onApprove(task.id)}>Approve</Button>
                <Button size="sm" variant="outline" onClick={() => setDeclining(true)}>Decline</Button>
              </div>
            </div>
            {declining && (
              <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
                <Textarea aria-label="Reason for declining" placeholder="Reason for declining (required)..." rows={2} value={reason} onChange={e => setReason(e.target.value)} />
                <div className="flex gap-2">
                  <Button size="sm" disabled={!trimmed} onClick={() => { onDecline(task.id, trimmed); setDeclining(false); setReason("") }}>Confirm decline</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setDeclining(false); setReason("") }}>Cancel</Button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          <Button variant="outline" className="self-center" disabled={!hasAbstract} onClick={() => onViewAbstract(meta.leaseId)}>
            <Eye />View abstract
          </Button>

          <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3 border-b border-border/60 pb-3">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1">
                  <span className="text-sm text-muted-foreground">Assignees</span>
                  <ReassignPopover selected={meta.assigneeIds} disabled={completed} onApply={ids => onReassign(meta.id, ids)} />
                </div>
                <Assignees people={live.assignees} size="default" />
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Button variant="outline" size="sm" disabled={completed} onClick={() => onNudge(task.id)}><Bell />Nudge assignee(s)</Button>
                {task.lastNudged && <span className="text-xs text-muted-foreground">Last nudged {fmtDate(day(task.lastNudged)).replace(/, \d{4}$/, "")}</span>}
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <Attribute label="Asset" value={meta.asset} />
              <Attribute label="Tenant" value={meta.tenant} />
              <Attribute label="Document set ID" value={meta.id} />
              <Attribute label="Country" value={meta.country} />
              <Attribute label="Document type" value={task.documentType} />
            </dl>
          </section>

          <section className="flex flex-col rounded-xl border border-border bg-card p-4">
            <h3 className="mb-2 text-sm font-semibold text-foreground">Files</h3>
            {task.files.length === 0 ? (
              <p className="text-sm text-muted-foreground">No files attached to this task.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border/60">
                {task.files.map(f => (
                  <li key={f.id} className="flex items-center gap-2.5 py-2 first:pt-0 last:pb-0">
                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                    <div className="flex min-w-0 flex-col">
                      <span className="break-words text-sm text-foreground">{f.filename}</span>
                      <span className="text-xs text-muted-foreground">{fmtDate(day(f.uploaded))}</span>
                    </div>
                    <div className="ml-auto flex shrink-0 items-center">
                      <Button variant="ghost" size="icon-sm" aria-label={`View document ${f.filename}`} onClick={() => onViewFile(meta.leaseId, f.docId)}><Eye /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Download ${f.filename}`} onClick={() => toast(`Downloading ${f.filename}`)}><Download /></Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {task.status === "question_to_client" && (
            <Button variant="outline" className="self-center" onClick={() => onUpload(task.id)}><Upload />Upload documents</Button>
          )}

          <Tabs defaultValue="comments" className="w-full">
            <TabsList variant="line" className="mb-3 justify-start">
              <TabsTrigger value="comments">Comments</TabsTrigger>
              <TabsTrigger value="activity">Activity</TabsTrigger>
            </TabsList>
            <TabsContent value="comments" className="flex flex-col gap-3">
              {task.comments.length === 0 ? (
                <Empty><EmptyHeader><EmptyDescription>No comments yet.</EmptyDescription></EmptyHeader></Empty>
              ) : task.comments.map(c => (
                <div key={c.id} className="flex flex-col gap-1 rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{c.author}</span>
                    <Badge variant="outline" className="font-medium">{c.role === "VTS" ? "VTS" : "Abstractor"}</Badge>
                    <span className="ml-auto text-xs text-muted-foreground">{stamp(c.time)}</span>
                  </div>
                  <p className="text-sm text-foreground">{c.body}</p>
                </div>
              ))}
              <div className="flex flex-col gap-2">
                <Textarea aria-label="Add a comment" placeholder="Add a comment..." rows={2} value={comment} disabled={completed} onChange={e => setComment(e.target.value)} />
                {completed && <p className="text-xs text-muted-foreground">This task is complete. Comments can no longer be added.</p>}
                <Button size="sm" className="self-end" disabled={completed || !comment.trim()} onClick={() => { onComment(task.id, comment.trim()); setComment("") }}><Send />Post</Button>
              </div>
            </TabsContent>
            <TabsContent value="activity" className="flex flex-col">
              {task.activity.length === 0 ? (
                <Empty><EmptyHeader><EmptyDescription>No activity yet.</EmptyDescription></EmptyHeader></Empty>
              ) : [...task.activity].reverse().map(a => (
                <div key={a.id} className="flex items-start gap-2 py-2">
                  {a.text.includes("nudge") ? <Bell className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /> : <User className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
                  <div className="flex min-w-0 flex-col">
                    <span className="text-sm text-foreground">{a.text}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" />{stamp(a.time)}</span>
                  </div>
                </div>
              ))}
            </TabsContent>
          </Tabs>
        </div>
      </SheetContent>
    </Sheet>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

interface AbstractionPageProps {
  className?: string
  assetName?: string
  allowedAssets?: string[]
  onViewAbstract?: (lease: Lease) => void
}

export function AbstractionPage({ className, assetName, allowedAssets, onViewAbstract }: AbstractionPageProps) {
  const [data, setData] = React.useState<AbstractionData>(buildAbstractionData)
  const [viewer, setViewer] = React.useState<{ leaseId: string; docId: string } | null>(null)
  const [view, setView] = React.useState<View>("doc_sets")
  const [chartVisible, setChartVisible] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [active, setActive] = React.useState<Record<string, string[]>>({})
  const [taskId, setTaskId] = React.useState<string | null>(null)

  const scoped = React.useMemo(() => {
    const keep = (asset: string) => (assetName ? asset === assetName : allowedAssets ? allowedAssets.includes(asset) : true)
    const docSets = data.docSets.filter(d => keep(d.asset))
    const ids = new Set(docSets.map(d => d.id))
    return { docSets, tasks: data.tasks.filter(t => ids.has(t.docSetId)) }
  }, [data, assetName, allowedAssets])

  const taskRows = React.useMemo<TaskRow[]>(() => scoped.tasks.map(task => {
    const meta = scoped.docSets.find(d => d.id === task.docSetId)!
    const assignees = peopleFor(meta.assigneeIds)
    return {
      id: task.id, task, meta, taskId: formatTaskId(task.id), status: task.status, statusLabel: STATUS_LABEL[task.status],
      tenant: meta.tenant, asset: meta.asset, country: meta.country, documentType: task.documentType,
      assignees, assigneeNames: assignees.map(p => p.name).join(", "), updatedOn: task.updatedOn, createdOn: task.createdOn,
    }
  }), [scoped])

  const docSetRows = React.useMemo<DocSetRow[]>(() => scoped.docSets.map(meta => {
    const tasks = scoped.tasks.filter(t => t.docSetId === meta.id)
    const status = docSetStatus(tasks)
    const assignees = peopleFor(meta.assigneeIds)
    return {
      id: meta.id, meta, tasks, status, statusLabel: STATUS_LABEL[status], tenant: meta.tenant, asset: meta.asset, country: meta.country,
      assignees, assigneeNames: assignees.map(p => p.name).join(", "),
      hasAbstract: tasks.some(t => t.status === "abstract_completed"),
      updatedOn: tasks.reduce((m, t) => (t.updatedOn > m ? t.updatedOn : m), meta.createdOn),
    }
  }), [scoped])

  const isTasks = view === "tasks"
  const multiAsset = !assetName

  const filterDefs = React.useMemo<FilterDef[]>(() => {
    const uniq = (xs: string[]) => Array.from(new Set(xs)).sort().map(v => ({ label: v, value: v }))
    const rows = isTasks ? taskRows : docSetRows
    return [
      ...(multiAsset ? [{ key: "asset", label: "Asset", options: uniq(rows.map(r => r.asset)) }] : []),
      { key: "tenant", label: "Tenant", options: uniq(rows.map(r => r.tenant)) },
      ...(isTasks ? [{ key: "documentType", label: "Document type", options: uniq(taskRows.map(r => r.documentType)) }] : []),
      { key: "country", label: "Country", options: COUNTRIES.map(v => ({ label: v, value: v })) },
      { key: "status", label: "Status", options: ALL_STATUSES.filter((s, i, a) => a.indexOf(s) === i).map(s => ({ label: STATUS_LABEL[s], value: s })) },
      { key: "contact", label: "Abstraction contact", options: PEOPLE.map(p => ({ label: p.name, value: p.name })) },
    ]
  }, [isTasks, taskRows, docSetRows, multiAsset])

  const matches = React.useCallback((r: TaskRow | DocSetRow, skipStatus: boolean) => {
    const f = active
    if (f.asset?.length && !f.asset.includes(r.asset)) return false
    if (f.tenant?.length && !f.tenant.includes(r.tenant)) return false
    if (f.country?.length && !f.country.includes(r.country)) return false
    if (!skipStatus && f.status?.length && !f.status.includes(r.status)) return false
    if (f.contact?.length && !r.assignees.some(p => f.contact.includes(p.name))) return false
    if (isTasks && f.documentType?.length && !f.documentType.includes((r as TaskRow).documentType)) return false
    return matchesSearch({ tenant: r.tenant, asset: r.asset, statusLabel: r.statusLabel, id: r.id, assigneeNames: r.assigneeNames, documentType: (r as TaskRow).documentType ?? "" }, search)
  }, [active, isTasks, search])

  const filteredTasks = React.useMemo(() => taskRows.filter(r => matches(r, false)), [taskRows, matches])
  const filteredDocSets = React.useMemo(() => docSetRows.filter(r => matches(r, false)), [docSetRows, matches])

  const counts = React.useMemo(() => {
    const base = (isTasks ? taskRows : docSetRows).filter(r => matches(r, true))
    const c = {} as Record<TaskStatus, number>
    for (const s of ALL_STATUSES) c[s] = 0
    for (const r of base) c[r.status] += 1
    return c
  }, [isTasks, taskRows, docSetRows, matches])

  const selectedStatuses = (active.status ?? []) as TaskStatus[]

  // ─── Mutations on local state so the pane feels live ───
  const touch = (id: string, fn: (t: AbstractionTask) => AbstractionTask) =>
    setData(d => ({ ...d, tasks: d.tasks.map(t => (t.id === id ? { ...fn(t), updatedOn: TODAY } : t)) }))
  const note = (text: string, suffix = "") => ({ id: `a${Date.now()}${suffix}`, text, time: `${TODAY}T09:30` })

  const approve = (id: string) => {
    touch(id, t => ({ ...t, status: "abstract_completed", activity: [...t.activity, note(`${CURRENT_USER} approved the abstract`)] }))
    toast("Task approved and marked as completed.")
  }
  const decline = (id: string, reason: string) => {
    touch(id, t => ({
      ...t, status: "work_in_progress",
      comments: [...t.comments, { id: `c${Date.now()}`, author: CURRENT_USER, role: "VTS", time: `${TODAY}T09:30`, body: reason }],
      activity: [...t.activity, note(`${CURRENT_USER} declined the abstract and sent it back`)],
    }))
    toast("Task sent back to the abstractor.")
  }
  const comment = (id: string, body: string) =>
    touch(id, t => ({ ...t, comments: [...t.comments, { id: `c${Date.now()}`, author: CURRENT_USER, role: "VTS", time: `${TODAY}T09:30`, body }] }))
  const nudge = (id: string) => {
    const row = taskRows.find(r => r.id === id)
    touch(id, t => ({ ...t, lastNudged: TODAY, activity: [...t.activity, note(`${CURRENT_USER} sent a nudge to ${row?.assigneeNames ?? "the assignees"}`)] }))
    toast("Assignees nudged.")
  }
  const reassign = (docSetId: string, ids: string[]) => {
    const names = peopleFor(ids).map(p => p.name).join(", ")
    setData(d => ({
      docSets: d.docSets.map(s => (s.id === docSetId ? { ...s, assigneeIds: ids } : s)),
      tasks: d.tasks.map(t => (t.docSetId === docSetId ? { ...t, activity: [...t.activity, note(`${CURRENT_USER} assigned ${names}`, t.id)] } : t)),
    }))
    toast("Assignees updated.")
  }
  const upload = (id: string) => {
    const row = taskRows.find(r => r.id === id)
    const first = row?.task.files[0]
    if (!row || !first) return
    const filename = first.filename.replace(/\.pdf$/i, " response.pdf")
    touch(id, t => ({
      ...t, status: "response_to_abg",
      files: [...t.files, { id: `f${Date.now()}`, docId: first.docId, filename, category: first.category, uploaded: TODAY }],
      activity: [...t.activity, note(`${CURRENT_USER} uploaded a replacement document - ${filename}`)],
    }))
    toast("Document uploaded. The abstractor will review your response.")
  }

  const leaseFor = (leaseId: string) => LEASES.find(l => l.id === leaseId)
  const viewAbstract = (leaseId: string) => { const l = leaseFor(leaseId); if (l) { setTaskId(null); onViewAbstract?.(l) } }
  const paneRow = taskId ? taskRows.find(r => r.id === taskId) ?? null : null
  const paneHasAbstract = paneRow ? docSetRows.find(d => d.id === paneRow.meta.id)?.hasAbstract ?? false : false

  const viewerLease = viewer ? leaseFor(viewer.leaseId) : undefined
  const viewerDocs = React.useMemo(() => (viewerLease ? docsForLease(viewerLease) : []), [viewerLease])


  // ─── Columns ───
  const taskActions = (r: TaskRow) => <Button variant="outline" size="sm" onClick={() => setTaskId(r.id)}><ListChecks />View task</Button>

  const docSetColumns = React.useMemo<ColumnDef<DocSetRow, unknown>[]>(() => [
    { accessorKey: "statusLabel", header: head("Status"), cell: ({ row }) => <StatusBadge status={row.original.status} docSet /> },
    { accessorKey: "tenant", header: head("Tenant"), cell: ({ row }) => (
      <div className="flex items-center gap-2.5">
        <TenantAvatar name={row.original.tenant} />
        <span className="text-sm">{row.original.tenant}</span>
      </div>
    ) },
    { id: "tasks", accessorFn: r => r.tasks.length, header: head("Tasks"), cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.tasks.length}</span> },
    ...(multiAsset ? [{ accessorKey: "asset", header: head("Asset"), cell: ({ row }) => <span className="text-sm">{row.original.asset}</span> } as ColumnDef<DocSetRow, unknown>] : []),
    { accessorKey: "assigneeNames", header: head("Assignees"), cell: ({ row }) => <Assignees people={row.original.assignees} /> },
    { accessorKey: "country", header: head("Country"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.country}</span> },
    { accessorKey: "updatedOn", header: head("Updated on"), cell: ({ row }) => muted(fmtDate(day(row.original.updatedOn))) },
    { id: "actions", header: () => <span className="sr-only">Actions</span>, enableSorting: false, enableHiding: false, cell: ({ row }) => (
      <Button variant="outline" size="sm" disabled={!row.original.hasAbstract} onClick={e => { e.stopPropagation(); viewAbstract(row.original.meta.leaseId) }}><Eye />View abstract</Button>
    ) },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [multiAsset, onViewAbstract])

  const taskColumns = React.useMemo<ColumnDef<TaskRow, unknown>[]>(() => [
    { accessorKey: "statusLabel", header: head("Status"), cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    ...(multiAsset ? [{ accessorKey: "asset", header: head("Asset"), cell: ({ row }) => <span className="text-sm">{row.original.asset}</span> } as ColumnDef<TaskRow, unknown>] : []),
    { accessorKey: "tenant", header: head("Tenant"), cell: ({ row }) => <div className="flex items-center gap-2.5"><TenantAvatar name={row.original.tenant} /><span className="text-sm">{row.original.tenant}</span></div> },
    { accessorKey: "assigneeNames", header: head("Assignees"), cell: ({ row }) => <Assignees people={row.original.assignees} /> },
    { accessorKey: "documentType", header: head("Document type"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.documentType}</span> },
    { accessorKey: "taskId", header: head("Task ID"), cell: ({ row }) => muted(row.original.taskId) },
    { accessorKey: "country", header: head("Country"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.country}</span> },
    { accessorKey: "updatedOn", header: head("Updated on"), cell: ({ row }) => muted(fmtDate(day(row.original.updatedOn))) },
    { accessorKey: "createdOn", header: head("Created on"), cell: ({ row }) => muted(fmtDate(day(row.original.createdOn))) },
    { id: "actions", header: () => <span className="sr-only">Actions</span>, enableSorting: false, enableHiding: false, cell: ({ row }) => <div onClick={e => e.stopPropagation()}>{taskActions(row.original)}</div> },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [multiAsset])

  const subColumns = React.useMemo<ColumnDef<AbstractionTask, unknown>[]>(() => [
    { accessorKey: "status", header: head("Status"), cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { accessorKey: "documentType", header: head("Document type"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.documentType}</span> },
    { accessorKey: "id", header: head("Task ID"), cell: ({ row }) => muted(formatTaskId(row.original.id)) },
    { accessorKey: "createdOn", header: head("Created on"), cell: ({ row }) => muted(fmtDate(day(row.original.createdOn))) },
    { accessorKey: "updatedOn", header: head("Updated on"), cell: ({ row }) => muted(fmtDate(day(row.original.updatedOn))) },
    { id: "actions", header: () => <span className="sr-only">Actions</span>, enableSorting: false, cell: ({ row }) => (
      <Button variant="outline" size="sm" onClick={() => setTaskId(row.original.id)}><ListChecks />View task</Button>
    ) },
  ], [])

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <FilterBar
          search={search} onSearchChange={setSearch}
          filters={filterDefs} active={active}
          onToggle={(k, v) => setActive(prev => toggleFilterValue(prev, k, v))}
          onClear={k => setActive(prev => clearFilterKey(prev, k))}
          onClearAll={() => setActive({})}
          visibleCount={3}
        />
        <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2">
          <Button variant="outline" aria-pressed={!isTasks} className={cn(!isTasks && "bg-accent")} onClick={() => setView(isTasks ? "doc_sets" : "tasks")}>
            <Layers />Group by doc set
          </Button>
          <Button variant="outline" onClick={() => setChartVisible(v => !v)}>
            {chartVisible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {chartVisible ? "Hide summary" : "Show summary"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download className="h-3.5 w-3.5" />Export<ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => toast("Exporting the current view to CSV")}>Export to CSV, current view</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => toast("Exporting all data to CSV")}>Export to CSV, all data</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Collapsible open={chartVisible}>
        <CollapsibleContent>
          <PipelineSummary counts={counts} selected={selectedStatuses.length === 1 ? selectedStatuses[0] : null} onSelect={st => setActive(prev => (st ? { ...prev, status: [st] } : clearFilterKey(prev, "status")))} />
        </CollapsibleContent>
      </Collapsible>

      <div className={cn(cardBase, "min-w-0")}>
        {isTasks ? (
          <DataTable
            key="tasks"
            data={{ columns: taskColumns, rows: filteredTasks, getRowId: r => r.id, initialSorting: [{ id: "updatedOn", desc: true }], pageSize: 10, pageSizeOptions: [10, 25, 50], emptyMessage: "No tasks match these filters. Try widening the search or clearing the filters.", features: { globalFilter: false, columnFilters: false } }}
            onRowClick={r => setTaskId(r.id)}
            getRowLabel={r => `Open task ${r.taskId}`}
          />
        ) : (
          <DataTable
            key="doc_sets"
            data={{ columns: docSetColumns, rows: filteredDocSets, getRowId: r => r.id, initialSorting: [{ id: "updatedOn", desc: true }], pageSize: 10, pageSizeOptions: [10, 25, 50], emptyMessage: "No doc sets match these filters. Try widening the search or clearing the filters.", features: { globalFilter: false, columnFilters: false, expanding: true } }}
            getRowCanExpand={() => true}
            renderSubComponent={({ row }) => (
              <DataTable
                data={{ columns: subColumns, rows: row.original.tasks, getRowId: t => t.id, emptyMessage: "No tasks in this doc set.", features: { globalFilter: false, columnVisibility: false, columnFilters: false, pagination: false } }}
                onRowClick={t => setTaskId(t.id)}
                getRowLabel={t => `Open task ${formatTaskId(t.id)}`}
              />
            )}
          />
        )}
      </div>

      <TaskPane
        row={paneRow}
        hasAbstract={paneHasAbstract}
        onClose={() => setTaskId(null)}
        onViewAbstract={viewAbstract}
        onViewFile={(leaseId, docId) => setViewer({ leaseId, docId })}
        onApprove={approve}
        onDecline={decline}
        onComment={comment}
        onNudge={nudge}
        onReassign={reassign}
        onUpload={upload}
      />

      {viewerLease && (
        <DocumentViewer
          open={viewer !== null}
          onOpenChange={open => { if (!open) setViewer(null) }}
          lease={viewerLease}
          docs={viewerDocs}
          initialDocId={viewer?.docId}
          onViewAbstract={l => { setViewer(null); setTaskId(null); onViewAbstract?.(l) }}
        />
      )}
    </div>
  )
}
