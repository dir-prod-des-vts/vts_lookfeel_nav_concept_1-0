import * as React from "react"
import { toast } from "sonner"
import { Bell, Clock, Download, Eye, FileText, Pencil, Send, Upload, User } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty"
import { ErrorState } from "@/components/ui/error-state"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { LEASES, type Lease } from "@/components/leases-page"
import {
  COMMENTS_CLOSED_COPY, activityText, addComment, approveTask, canApprove, canComment, canReassign, canShowNudge, canShowUpload,
  commentAuthorName, declineTask, documentTypeLabel, formatDateTime, formatMonthDay, formatShortDate, formatTaskId, nudgeAssignees,
  reassignDocSet, rosterLabel, searchRoster, selectCurrentUser, selectTaskDetail, splitFilename, uploadTaskDocuments,
  type AbstractionState, type ActivityEntry, type DocSet, type MutationResult, type TaskDetail, type User as RosterUser,
} from "@/data/abstraction"
import { TaskStatusLabel, Assignees, initials } from "./shared"
import { UploadDialog } from "./upload-dialog"
import { downloadFile } from "./download"

// The task details pane. Opens from a table row or from `?taskId=` in the URL. Everything it changes goes
// through the mock store, so the tables behind it update at once.

const SUBMIT_DELAY_MS = 350

// Legacy approve and decline succeed silently (only failures alert), so those two pass `silent`.
function report(result: MutationResult<unknown>, silent = false) {
  if (result.ok) { if (result.message && !silent) toast(result.message) } else toast.error(result.error)
}

function Attribute({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-semibold text-foreground">{value}</dd>
    </div>
  )
}

// ─── Reassign popover ─────────────────────────────────────────────────────────

interface ReassignProps {
  roster: RosterUser[]
  currentUserId: string
  selected: string[]
  disabledReason: string | null
  onApply: (ids: string[]) => Promise<MutationResult<unknown>>
}

function ReassignPopover({ roster, currentUserId, selected, disabledReason, onApply }: ReassignProps) {
  const [open, setOpen] = React.useState(false)
  const [draft, setDraft] = React.useState(selected)
  const [query, setQuery] = React.useState("")
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const handleOpenChange = (next: boolean) => {
    if (submitting) return
    if (next) { setDraft(selected); setQuery(""); setError(null) }
    setOpen(next)
  }
  // Closes only on success. A failure keeps the popover open with the selection intact.
  const apply = async () => {
    setSubmitting(true); setError(null)
    const result = await onApply(draft)
    setSubmitting(false)
    if (result.ok) setOpen(false)
    else setError(result.error)
  }
  const visible = roster.filter(u => searchRoster([u], query).length > 0).sort((a, b) => a.name.localeCompare(b.name))
  const visibleIds = visible.map(u => u.id)
  const allVisible = visibleIds.length > 0 && visibleIds.every(id => draft.includes(id))
  const someVisible = visibleIds.some(id => draft.includes(id))
  const toggle = (id: string) => setDraft(d => (d.includes(id) ? d.filter(x => x !== id) : [...d, id]))
  const toggleAll = () => setDraft(d => (allVisible ? d.filter(id => !visibleIds.includes(id)) : [...new Set([...d, ...visibleIds])]))

  const trigger = (
    <PopoverTrigger render={<Button variant="ghost" size="icon-sm" disabled={disabledReason !== null} aria-label="Edit assignees" className="text-muted-foreground" />}>
      <Pencil />
    </PopoverTrigger>
  )
  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      {disabledReason ? (
        <Tooltip>
          <TooltipTrigger render={<span className="inline-flex" tabIndex={0} />}>{trigger}</TooltipTrigger>
          <TooltipContent>{disabledReason}</TooltipContent>
        </Tooltip>
      ) : trigger}
      <PopoverContent align="start" className="w-72 gap-3">
        <Input type="search" aria-label="Search assignees" placeholder="Search assignees" value={query} onChange={e => setQuery(e.target.value)} />
        {visible.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">No matching contacts</p>
        ) : (
          <div className="flex flex-col gap-2">
            <Label className="gap-2 text-sm font-medium">
              <Checkbox checked={allVisible} indeterminate={!allVisible && someVisible} onCheckedChange={toggleAll} aria-label={allVisible ? "Unselect all" : "Select all"} />
              {allVisible ? "Unselect all" : "Select all"}
            </Label>
            <ScrollArea className="**:data-[slot=scroll-area-viewport]:max-h-48">
              <div className="flex flex-col gap-2">
                {visible.map(u => (
                  <Label key={u.id} className="gap-2 text-sm font-normal">
                    <Checkbox checked={draft.includes(u.id)} onCheckedChange={() => toggle(u.id)} />
                    <Avatar size="sm"><AvatarFallback>{initials(u.name)}</AvatarFallback></Avatar>
                    <span className="min-w-0 break-words">{rosterLabel(u, currentUserId)}</span>
                  </Label>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}
        <p className="text-xs text-muted-foreground">This change will apply to all tasks in this doc set.</p>
        {!draft.length && <p className="text-xs text-destructive">Select at least one assignee to continue</p>}
        {error && (
          <Alert variant="destructive">
            <AlertTitle>We couldn't update assignees</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button size="sm" disabled={!draft.length || submitting} onClick={apply}>
          {submitting && <Spinner data-icon="inline-start" />}Apply
        </Button>
      </PopoverContent>
    </Popover>
  )
}

// ─── Activity row ─────────────────────────────────────────────────────────────

function ActivityRow({ entry }: { entry: ActivityEntry }) {
  const Icon = entry.activityType === "nudge" ? Bell : User
  return (
    <li className="flex items-start gap-2 py-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-col">
        <span className="break-words text-sm text-foreground">{activityText(entry)}</span>
        <span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" />{formatDateTime(entry.createdAt)}</span>
      </div>
    </li>
  )
}

// ─── Drawer body ──────────────────────────────────────────────────────────────

interface BodyProps {
  detail: TaskDetail
  docSet: DocSet | undefined
  state: AbstractionState
  onViewAbstract: (lease: Lease | undefined) => void
  abstractHref?: (lease: Lease) => string
  onViewFile: (detail: TaskDetail, docId: string) => void
}

function DrawerBody({ detail, docSet, state, onViewAbstract, abstractHref, onViewFile }: BodyProps) {
  const me = selectCurrentUser(state)
  const readOnly = me.role === "viewer"
  const [busy, setBusy] = React.useState<null | "approve" | "decline" | "comment" | "nudge">(null)
  const [declining, setDeclining] = React.useState(false)
  const [reason, setReason] = React.useState("")
  const [comment, setComment] = React.useState("")
  const [uploadOpen, setUploadOpen] = React.useState(false)

  const taskId = detail.taskId
  const assigneeIds = React.useMemo(() => detail.assignees.map(a => a.id), [detail.assignees])
  const setTasks = state.tasks.filter(t => t.docSetId === detail.documentSetId)
  const lease = docSet?.leaseId ? LEASES.find(l => l.id === docSet.leaseId) : undefined
  const hasAbstract = Boolean(detail.abstractId)
  const contactOn = state.flags.abstractionContact
  const reassignable = canReassign(setTasks, me.role) && detail.status !== "abstract_completed"
  const reassignReason = reassignable ? null : readOnly ? "You have view-only access." : "Assignees can't be changed on a completed task."
  const nudgeable = canShowNudge(detail.status, detail.assignees)
  const commentsOpen = canComment(detail.status, me.role)

  // Runs a mutation after a short pause so the buttons show their busy state like a real request.
  const run = (key: NonNullable<typeof busy>, fn: () => void) => {
    setBusy(key)
    window.setTimeout(() => { fn(); setBusy(null) }, SUBMIT_DELAY_MS)
  }

  const nudgeNote = nudgeable ? undefined : detail.status !== "question_to_client" ? "Nudges are only sent for tasks with open questions." : "There is no assignee to nudge."

  return (
    <>
      {detail.status === "approval_requested" && (
        <div className="flex flex-col gap-3 border-b border-border/60 bg-warning/10 px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-foreground">
              Abstraction is done,{" "}
              {hasAbstract && lease && abstractHref
                ? <a href={abstractHref(lease)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "link", className: "h-auto p-0" })}>review the lease abstract.</a>
                : "review the lease abstract."}
            </p>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" disabled={busy !== null || !canApprove(detail.status, me.role)} onClick={() => run("approve", () => report(approveTask(taskId), true))}>
                {busy === "approve" && <Spinner data-icon="inline-start" />}Approve
              </Button>
              <Button size="sm" variant="outline" disabled={busy !== null || readOnly} onClick={() => setDeclining(true)}>Decline</Button>
            </div>
          </div>
          {declining && (
            <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
              <Textarea aria-label="Reason for declining" placeholder="Reason for declining (required)..." rows={2} value={reason} onChange={e => setReason(e.target.value)} />
              <div className="flex gap-2">
                <Button size="sm" disabled={busy !== null || !reason.trim()} onClick={() => run("decline", () => { const r = declineTask(taskId, reason); report(r, true); if (r.ok) { setDeclining(false); setReason("") } })}>
                  {busy === "decline" && <Spinner data-icon="inline-start" />}Confirm decline
                </Button>
                <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => { setDeclining(false); setReason("") }}>Cancel</Button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
        {readOnly && <p className="text-sm text-muted-foreground">You have view-only access. Changes are turned off.</p>}

        <Button variant="outline" className="self-center" disabled={!hasAbstract || !lease} onClick={() => onViewAbstract(lease)}>
          <Eye />View full lease abstract
        </Button>

        <section aria-label="Attributes" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
          {contactOn && (
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 pb-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1">
                <span className="text-sm text-muted-foreground">Assignees</span>
                <ReassignPopover
                  roster={state.users} currentUserId={state.currentUserId} selected={assigneeIds}
                  disabledReason={reassignReason}
                  onApply={ids => new Promise(resolve => {
                    window.setTimeout(() => { const r = reassignDocSet(detail.documentSetId, ids); report(r); resolve(r) }, SUBMIT_DELAY_MS)
                  })}
                />
              </div>
              <Assignees people={detail.assignees} size="default" />
            </div>
            <div className="flex flex-col items-start gap-1 sm:items-end">
              {nudgeNote ? (
                <Tooltip>
                  <TooltipTrigger render={<span className="inline-flex" tabIndex={0} />}>
                    <Button variant="outline" size="sm" disabled><Bell />Nudge assignee(s)</Button>
                  </TooltipTrigger>
                  <TooltipContent>{nudgeNote}</TooltipContent>
                </Tooltip>
              ) : (
                <Button variant="outline" size="sm" disabled={busy !== null || readOnly} onClick={() => run("nudge", () => report(nudgeAssignees(taskId)))}>
                  {busy === "nudge" ? <Spinner data-icon="inline-start" /> : <Bell />}Nudge assignee(s)
                </Button>
              )}
              {detail.lastNudgedAt && <span className="text-xs text-muted-foreground">Last nudged {formatMonthDay(detail.lastNudgedAt)}</span>}
            </div>
          </div>
          )}
          <dl className="grid grid-cols-2 gap-3">
            <Attribute label="Asset" value={detail.property.name} />
            <Attribute label="Tenant" value={detail.tenantName ?? ""} />
            <Attribute label="Document set ID" value={detail.documentSetId} />
            <Attribute label="Country" value={detail.property.country ?? ""} />
            <Attribute label="Document type" value={documentTypeLabel(detail.documentType)} />
          </dl>
        </section>

        <section aria-label="Files" className="flex flex-col rounded-xl border border-border bg-card p-4">
          <h3 className="mb-2 text-sm font-semibold text-foreground">Files</h3>
          {detail.files.length === 0 ? (
            <p className="text-sm text-muted-foreground">No files attached to this task.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border/60">
              {detail.files.map(f => {
                const { stem, ext } = splitFilename(f.filename)
                return (
                  <li key={f.id} className="flex items-center gap-2.5 py-2 first:pt-0 last:pb-0">
                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                    <div className="flex min-w-0 flex-col">
                      <span className="flex min-w-0 text-sm text-foreground" title={f.filename}>
                        <span className="truncate">{stem}</span><span className="shrink-0">{ext}</span>
                      </span>
                      <span className="text-xs text-muted-foreground">{formatShortDate(f.uploaded)}</span>
                    </div>
                    <div className="ml-auto flex shrink-0 items-center">
                      <Button variant="ghost" size="icon-sm" aria-label={`View document ${f.filename}`} onClick={() => onViewFile(detail, f.docId)}><Eye /></Button>
                      <Button
                        variant="ghost" size="icon-sm" aria-label={`Download ${f.filename}`}
                        onClick={() => { downloadFile(f.filename, `Mock document: ${f.filename}\nThis prototype has no file storage, so this is a placeholder.\n`, "text/plain;charset=utf-8"); toast(`Downloaded ${f.filename}`) }}
                      ><Download /></Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {canShowUpload(detail.status) && (
          <>
            <Button variant="outline" className="self-center" disabled={readOnly} onClick={() => setUploadOpen(true)}><Upload />Upload documents</Button>
            <UploadDialog
              open={uploadOpen} onOpenChange={setUploadOpen} assetName={detail.property.name} tenantName={detail.tenantName ?? ""}
              onSubmit={files => { const r = uploadTaskDocuments(taskId, files); report(r); return r }}
            />
          </>
        )}

        <Tabs defaultValue="comments" className="w-full">
          <TabsList variant="line" className="mb-3 justify-start">
            <TabsTrigger value="comments">Comments <Badge variant="outline">{detail.comments.length}</Badge></TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>
          <TabsContent value="comments" className="flex flex-col gap-3">
            {commentsOpen ? (
              <div className="flex flex-col gap-2">
                <Textarea aria-label="Add a comment" placeholder="Add a comment..." rows={2} value={comment} onChange={e => setComment(e.target.value)} />
                <Button
                  size="sm" className="self-end" disabled={busy !== null || !comment.trim()}
                  onClick={() => run("comment", () => { const r = addComment(taskId, comment); if (r.ok) setComment(""); else toast.error(r.error) })}
                >
                  {busy === "comment" ? <Spinner data-icon="inline-start" /> : <Send />}Post
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{readOnly ? "You have view-only access." : COMMENTS_CLOSED_COPY}</p>
            )}
            {detail.comments.length === 0 ? (
              <Empty><EmptyHeader><EmptyDescription>No comments yet.</EmptyDescription></EmptyHeader></Empty>
            ) : detail.comments.map((c, i) => {
              const name = commentAuthorName(c)
              const vts = c.userType === "vts"
              return (
                <div key={`${c.id}-${i}`} className="flex gap-2.5 rounded-xl border border-border bg-card p-3">
                  <Avatar size="sm"><AvatarFallback>{initials(name)}</AvatarFallback></Avatar>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{name}</span>
                      <Badge variant={vts ? "info" : "neutral"}>{vts ? "VTS" : "Abstractor"}</Badge>
                      <span className="ml-auto text-xs text-muted-foreground">{formatDateTime(c.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm text-foreground">{c.body}</p>
                  </div>
                </div>
              )
            })}
          </TabsContent>
          <TabsContent value="activity">
            {detail.activityEntries.length === 0 ? (
              <Empty><EmptyHeader><EmptyDescription>No activity yet.</EmptyDescription></EmptyHeader></Empty>
            ) : (
              <ul className="flex flex-col">
                {[...detail.activityEntries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((a, i) => <ActivityRow key={`${a.id}-${i}`} entry={a} />)}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </>
  )
}

// ─── Drawer ───────────────────────────────────────────────────────────────────

export interface TaskDrawerProps {
  /** The open task id, or null when closed. An id that does not exist shows the error state. */
  taskId: string | null
  state: AbstractionState
  docSets: DocSet[]
  onClose: () => void
  onViewAbstract: (lease: Lease | undefined) => void
  abstractHref?: (lease: Lease) => string
  onViewFile: (detail: TaskDetail, docId: string) => void
}

export function TaskDrawer({ taskId, state, docSets, onClose, onViewAbstract, abstractHref, onViewFile }: TaskDrawerProps) {
  const detail = React.useMemo(() => (taskId ? selectTaskDetail(state, taskId) : undefined), [state, taskId])
  // Keep the last task on screen while the pane slides out.
  const [last, setLast] = React.useState<TaskDetail | null>(null)
  React.useEffect(() => { if (detail) setLast(detail) }, [detail])
  const shown = detail ?? (taskId ? null : last)
  const docSet = shown ? docSets.find(d => d.documentSetId === shown.documentSetId) : undefined

  return (
    <Sheet open={taskId !== null} onOpenChange={open => { if (!open) onClose() }}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="gap-1 border-b border-border/60 p-5 pr-12">
          {shown ? (
            <>
              <p className="eyebrow text-xs text-muted-foreground">Task details</p>
              <SheetTitle className="text-xl font-semibold">{formatTaskId(shown.taskId)}</SheetTitle>
              <SheetDescription className="sr-only">Details for task {formatTaskId(shown.taskId)}</SheetDescription>
              <div className="mt-2"><TaskStatusLabel status={shown.status} /></div>
            </>
          ) : (
            <>
              <SheetTitle className="text-xl font-semibold">{taskId ? `Task details ${formatTaskId(taskId)}` : "Task details"}</SheetTitle>
              <SheetDescription className="sr-only">This task could not be loaded</SheetDescription>
            </>
          )}
        </SheetHeader>
        {shown ? (
          <DrawerBody key={shown.taskId} detail={shown} docSet={docSet} state={state} onViewAbstract={onViewAbstract} abstractHref={abstractHref} onViewFile={onViewFile} />
        ) : (
          <ErrorState title="We couldn't load this task" description="Try closing this pane and selecting the task again. If the issue persists, refresh the page." className="flex-1" />
        )}
      </SheetContent>
    </Sheet>
  )
}
