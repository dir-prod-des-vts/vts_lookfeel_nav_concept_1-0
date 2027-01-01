import * as React from "react"
import { toast } from "sonner"
import {
  ArrowDown, ArrowUp, CheckCircle2, Circle, Clock, FileText, Pencil, Plus, Send, Share2, Trash2, Upload, X, XCircle,
} from "lucide-react"
import { cn, cardBase } from "@/lib/utils"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import type { Deal } from "@/components/deals-page"
import { useDealState, GLOBAL_ID } from "@/lib/deal-profile-store"
import { downloadCsv } from "@/lib/export-csv"

// Approval tab for the deal profile. Modeled on the legacy approval tab:
// status bar with actions, approval chain, approvers modal, response form, share modal, deal highlights,
// recommendation, documents, rights and tenant risk.

export type StepStatus = "queued" | "pending" | "approved" | "rejected"
export type ApprovalStatus = "draft" | "pending" | "approved" | "rejected"

export interface Person { id: string; name: string; title: string }
export interface ApprovalStep { id: string; approver: Person; status: StepStatus; comment?: string; reviewedAt?: string }
export interface ApprovalDocument { id: string; name: string; size: string; uploadedAt: string }
export interface TenantFinancial { id: string; securityType: string; amount: number }
export interface ApprovalRequest {
  status: ApprovalStatus
  requester: Person
  requestedAt?: string
  requesterComment?: string
  steps: ApprovalStep[]
  watchers: string[]
  recommendation: string
  documents: ApprovalDocument[]
  tenantFinancials: TenantFinancial[]
  sharedWith: string[]
  approvalType?: string
}

export const CURRENT_USER: Person = { id: "jordan", name: "Jordan Lee", title: "Vice president, leasing" }
const PEOPLE: Person[] = [
  CURRENT_USER,
  { id: "casey", name: "Casey Morgan", title: "Senior vice president, asset management" },
  { id: "alex", name: "Alex Rivera", title: "Chief financial officer" },
  { id: "taylor", name: "Taylor Brooks", title: "Chief investment officer" },
  { id: "morgan", name: "Morgan Hale", title: "General counsel" },
]
const REQUESTER: Person = { id: "sarah", name: "Sarah Chen", title: "Director of leasing" }
const WATCHER_POOL = ["Dana Ruiz", "Marcus Webb", "Priya Nair", "Eli Foster"]
const DEFAULT_APPROVERS = ["casey", "jordan", "alex"]
export const APPROVAL_TYPES = ["Business terms", "LOI", "Lender", "Lease signature", "Legal"]
const SECURITY_TYPES = ["Letter of credit", "Cash deposit", "Parent guaranty", "Personal guaranty"]
const NOW_LABEL = "Jul 16, 2026 at 9:30 AM"

const person = (id: string) => PEOPLE.find(p => p.id === id)!
const initials = (name: string) => name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()
const usd = (n: number) => `$${Math.round(n).toLocaleString()}`

const STEP_ICON: Record<StepStatus, { icon: React.ElementType; cls: string; label: string }> = {
  approved: { icon: CheckCircle2, cls: "text-success", label: "Approved" },
  pending:  { icon: Clock,        cls: "text-warning", label: "Pending" },
  rejected: { icon: XCircle,      cls: "text-destructive", label: "Rejected" },
  queued:   { icon: Circle,       cls: "text-muted-foreground", label: "Queued" },
}

const STATUS_COPY: Record<ApprovalStatus, { title: string; icon: React.ElementType; cls: string; tag: string }> = {
  draft:    { title: "Draft",            icon: Pencil,       cls: "text-muted-foreground", tag: "border-border bg-muted text-muted-foreground hover:bg-muted/70 hover:text-muted-foreground" },
  pending:  { title: "Pending approval", icon: Clock,        cls: "text-warning",          tag: "border-warning/30 bg-warning/10 text-warning-text hover:bg-warning/15 hover:text-warning" },
  approved: { title: "Approved",         icon: CheckCircle2, cls: "text-success",          tag: "border-success/30 bg-success/10 text-success-text hover:bg-success/15 hover:text-success" },
  rejected: { title: "Rejected",         icon: XCircle,      cls: "text-destructive",      tag: "border-destructive/30 bg-destructive/10 text-destructive-text hover:bg-destructive/15 hover:text-destructive" },
}

const makeSteps = (ids: string[]): ApprovalStep[] => ids.map((id, i) => ({ id: `${id}-${i}`, approver: person(id), status: "queued" }))

export function newDraft(): ApprovalRequest {
  return {
    status: "draft", requester: REQUESTER, steps: makeSteps(DEFAULT_APPROVERS), watchers: [],
    recommendation: "", documents: [], tenantFinancials: [], sharedWith: [],
  }
}

/** Mock approvals so the tab has something to show: LOI is waiting on the current user, later stages are approved. */
export function seedApproval(deal: Deal): ApprovalRequest | null {
  const base = { requester: REQUESTER, requestedAt: "Jul 9, 2026 at 2:15 PM", requesterComment: "Terms are within budget. Requesting sign-off to move to lease out.", watchers: ["Dana Ruiz"], sharedWith: [] as string[] }
  const recommendation = `Recommend approving ${deal.tenant}. Net effective rent is within budget and the term supports the underwriting.`
  const documents: ApprovalDocument[] = [
    { id: "doc-1", name: "Approval memo.pdf", size: "1.2 MB", uploadedAt: "Jul 9, 2026" },
    { id: "doc-2", name: "Proposal summary.xlsx", size: "340 KB", uploadedAt: "Jul 9, 2026" },
  ]
  const tenantFinancials: TenantFinancial[] = [{ id: "tf-1", securityType: "Letter of credit", amount: Math.round(deal.sf * 12) }]
  if (deal.stage === "LOI") {
    return {
      ...base, status: "pending", recommendation, documents, tenantFinancials,
      steps: [
        { id: "casey-0", approver: person("casey"), status: "approved", comment: "Economics look good.", reviewedAt: "Jul 10, 2026 at 11:02 AM" },
        { id: "jordan-1", approver: person("jordan"), status: "pending" },
        { id: "alex-2", approver: person("alex"), status: "queued" },
      ],
    }
  }
  if (["Legal", "Lease Out", "Executed"].includes(deal.stage)) {
    return {
      ...base, status: "approved", recommendation, documents, tenantFinancials,
      steps: DEFAULT_APPROVERS.map((id, i) => ({ id: `${id}-${i}`, approver: person(id), status: "approved" as StepStatus, comment: i === 0 ? "Approved." : undefined, reviewedAt: `Jul ${10 + i}, 2026 at 10:${String(10 + i * 5).padStart(2, "0")} AM` })),
    }
  }
  return null
}

/** Why drafting is unavailable and what would enable it, or null when it is available. */
export function draftApprovalBlocker(stageIdx: number): string | null {
  if (stageIdx < 2) return "Approvals start once the deal reaches the Proposal stage. Move the deal to Proposal to draft one."
  return null
}

function PersonAvatar({ p, className }: { p: Person; className?: string }) {
  return <Avatar className={cn("size-8", className)}><AvatarFallback className="text-xs">{initials(p.name)}</AvatarFallback></Avatar>
}

function Section({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn(cardBase, "flex flex-col gap-3", className)}>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

// ── Approval chain ─────────────────────────────────────────────────────────────

export function ApprovalChain({ approval }: { approval: ApprovalRequest }) {
  return (
    <ol className="flex flex-col">
      <li className="flex gap-3 pb-5">
        <PersonAvatar p={approval.requester} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-foreground">{approval.requester.name}</span>
            <span className="text-xs text-muted-foreground">Requested</span>
          </div>
          {approval.requestedAt && <span className="text-xs text-muted-foreground">{approval.requestedAt}</span>}
          {approval.requesterComment && <p className="pt-1 text-sm text-foreground/80">{approval.requesterComment}</p>}
        </div>
      </li>
      {approval.steps.map((s, i) => {
        const cfg = STEP_ICON[s.status]
        const Icon = cfg.icon
        const last = i === approval.steps.length - 1
        return (
          <li key={s.id} className="flex gap-3">
            <div className="flex flex-col items-center">
              <PersonAvatar p={s.approver} />
              {!last && <span className="mt-1 w-px flex-1 bg-border" aria-hidden />}
            </div>
            <div className={cn("flex min-w-0 flex-1 flex-col gap-0.5", !last && "pb-5")}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-foreground">{s.approver.id === CURRENT_USER.id ? `${s.approver.name} (you)` : s.approver.name}</span>
                <span className={cn("inline-flex items-center gap-1 text-xs", cfg.cls)}><Icon className="h-3.5 w-3.5" />{cfg.label}</span>
              </div>
              <span className="text-xs text-muted-foreground">{s.approver.title}</span>
              {s.reviewedAt && <span className="text-xs text-muted-foreground">{s.reviewedAt}</span>}
              {s.comment && <p className="pt-1 text-sm text-foreground/80">{s.comment}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

// ── Dialogs ────────────────────────────────────────────────────────────────────

function ApproversDialog({ open, mode, approval, onOpenChange, onSave }: {
  open: boolean; mode: "send" | "edit"; approval: ApprovalRequest
  onOpenChange: (o: boolean) => void
  onSave: (steps: ApprovalStep[], watchers: string[], comment: string) => void
}) {
  const [steps, setSteps] = React.useState<ApprovalStep[]>([])
  const [watchers, setWatchers] = React.useState<string[]>([])
  const [comment, setComment] = React.useState("")
  const [error, setError] = React.useState("")
  const [confirmReset, setConfirmReset] = React.useState(false)

  React.useEffect(() => {
    if (!open) return
    setSteps(approval.steps); setWatchers(approval.watchers); setComment(approval.requesterComment ?? ""); setError("")
  }, [open, approval])

  const locked = (s: ApprovalStep) => s.status === "approved" || s.status === "rejected"
  const available = PEOPLE.filter(p => !steps.some(s => s.approver.id === p.id))
  const move = (i: number, d: -1 | 1) => setSteps(prev => {
    const j = i + d
    if (j < 0 || j >= prev.length || locked(prev[i]) || locked(prev[j])) return prev
    const next = [...prev]; [next[i], next[j]] = [next[j], next[i]]; return next
  })

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-xl">
          <DialogHeader className="border-b border-border/60 p-5">
            <DialogTitle className="text-xl font-semibold">{mode === "send" ? "Send for approval" : "Edit approval"}</DialogTitle>
            <DialogDescription>Approvers respond in order. Each approver is asked once the one before them approves.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-5">
            <FieldGroup>
              <Field data-invalid={error ? true : undefined}>
                <FieldLabel>Approvers</FieldLabel>
                <ul className="flex flex-col gap-2">
                  {steps.map((s, i) => (
                    <li key={s.id} className="flex items-center gap-3 rounded-lg border border-border p-2.5">
                      <PersonAvatar p={s.approver} />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-medium text-foreground">{s.approver.name}</span>
                        <span className="truncate text-xs text-muted-foreground">{s.approver.title}</span>
                      </div>
                      {locked(s) ? (
                        <Badge variant="outline">{STEP_ICON[s.status].label}</Badge>
                      ) : (
                        <div className="flex items-center gap-0.5">
                          <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Move ${s.approver.name} up`} disabled={i === 0 || locked(steps[i - 1])} onClick={() => move(i, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
                          <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Move ${s.approver.name} down`} disabled={i === steps.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
                          <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Remove ${s.approver.name}`} onClick={() => setSteps(prev => prev.filter(x => x.id !== s.id))}><X className="h-3.5 w-3.5" /></Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                {error && <FieldError>{error}</FieldError>}
                <Select
                  items={available.map(p => ({ value: p.id, label: p.name }))}
                  value={null}
                  onValueChange={v => { if (v) { setSteps(prev => [...prev, { id: `${v}-${prev.length}`, approver: person(v as string), status: "queued" }]); setError("") } }}
                  disabled={available.length === 0}
                >
                  <SelectTrigger className="w-full" aria-label="Add approver"><SelectValue placeholder={available.length ? "Add approver" : "Everyone is already an approver"} /></SelectTrigger>
                  <SelectContent>{available.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel>Watchers</FieldLabel>
                <FieldDescription>Watchers are notified of every response but do not approve.</FieldDescription>
                <div className="flex flex-col gap-2 pt-1">
                  {WATCHER_POOL.map(w => (
                    <label key={w} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={watchers.includes(w)} onCheckedChange={c => setWatchers(prev => c ? [...prev, w] : prev.filter(x => x !== w))} />
                      {w}
                    </label>
                  ))}
                </div>
              </Field>

              {mode === "send" && (
                <Field>
                  <FieldLabel htmlFor="requester-comment">Comment to approvers</FieldLabel>
                  <Textarea id="requester-comment" rows={3} value={comment} onChange={e => setComment(e.target.value)} placeholder="Add context for the approvers" />
                </Field>
              )}
            </FieldGroup>
          </div>
          <DialogFooter className="mx-0 mb-0 border-t border-border/60 p-4">
            {mode === "edit" && <Button type="button" variant="ghost" className="sm:mr-auto" onClick={() => setConfirmReset(true)}>Reset approvers</Button>}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="button" onClick={() => {
              if (steps.length === 0) { setError("Add at least one approver."); return }
              onSave(steps, watchers, comment); onOpenChange(false)
            }}>{mode === "send" ? "Send for approval" : "Update"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset approvers?</AlertDialogTitle>
            <AlertDialogDescription>Approvers who have not responded go back to the default approval flow. Responses already given stay.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => setSteps(prev => [...prev.filter(locked), ...makeSteps(DEFAULT_APPROVERS.filter(id => !prev.some(s => locked(s) && s.approver.id === id)))])}>Reset</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function ResponseDialog({ open, onOpenChange, onRespond }: {
  open: boolean; onOpenChange: (o: boolean) => void; onRespond: (approve: boolean, comment: string) => void
}) {
  const [decision, setDecision] = React.useState<"approve" | "reject">("approve")
  const [comment, setComment] = React.useState("")
  const [error, setError] = React.useState("")
  React.useEffect(() => { if (open) { setDecision("approve"); setComment(""); setError("") } }, [open])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Respond to approval</DialogTitle>
          <DialogDescription>Your response is added to the approval chain and shared with the requester and watchers.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel>Status</FieldLabel>
            <ToggleGroup type="single" value={decision} onValueChange={v => { if (typeof v === "string" && v) setDecision(v as "approve" | "reject") }} className={FILTER_TAB_GROUP_CLS}>
              <ToggleGroupItem value="approve" size="sm" className={FILTER_TAB_ITEM_CLS}>Approve</ToggleGroupItem>
              <ToggleGroupItem value="reject" size="sm" className={FILTER_TAB_ITEM_CLS}>Reject</ToggleGroupItem>
            </ToggleGroup>
          </Field>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="approval-comment">Comment or reason{decision === "reject" && <span className="text-destructive" aria-hidden> *</span>}</FieldLabel>
            <Textarea id="approval-comment" rows={4} value={comment} onChange={e => { setComment(e.target.value); setError("") }} aria-invalid={Boolean(error) || undefined} />
            {error && <FieldError>{error}</FieldError>}
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => {
            if (decision === "reject" && !comment.trim()) { setError("Add a reason for rejecting."); return }
            onRespond(decision === "approve", comment.trim()); onOpenChange(false)
          }}>{decision === "approve" ? "Approve" : "Reject"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ShareDialog({ open, onOpenChange, onShare }: { open: boolean; onOpenChange: (o: boolean) => void; onShare: (emails: string[]) => void }) {
  const [emails, setEmails] = React.useState("")
  const [note, setNote] = React.useState("")
  const [copy, setCopy] = React.useState(true)
  const [attach, setAttach] = React.useState(true)
  const [error, setError] = React.useState("")
  React.useEffect(() => { if (open) { setEmails(""); setNote(""); setCopy(true); setAttach(true); setError("") } }, [open])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Share approval</DialogTitle>
          <DialogDescription>Send a read-only copy of this approval by email. Recipients do not need a VTS account.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="share-emails">To</FieldLabel>
            <Input id="share-emails" value={emails} onChange={e => { setEmails(e.target.value); setError("") }} placeholder="name@company.com, name@company.com" aria-invalid={Boolean(error) || undefined} />
            {error && <FieldError>{error}</FieldError>}
          </Field>
          <Field>
            <FieldLabel htmlFor="share-note">Personal note</FieldLabel>
            <Textarea id="share-note" rows={3} value={note} onChange={e => setNote(e.target.value)} />
          </Field>
          <div className="flex items-center gap-2"><Switch id="share-attach" checked={attach} onCheckedChange={c => setAttach(Boolean(c))} /><Label htmlFor="share-attach" className="font-normal">Attach the approval summary as a PDF</Label></div>
          <div className="flex items-center gap-2"><Switch id="share-copy" checked={copy} onCheckedChange={c => setCopy(Boolean(c))} /><Label htmlFor="share-copy" className="font-normal">Send me a copy</Label></div>
          <FieldDescription>Only share approvals with people who are allowed to see this deal. Shared copies cannot be recalled.</FieldDescription>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => {
            const list = emails.split(",").map(e => e.trim()).filter(Boolean)
            if (list.length === 0 || list.some(e => !/^\S+@\S+\.\S+$/.test(e))) { setError("Enter one or more valid email addresses."); return }
            onShare(list); onOpenChange(false)
          }}>Share</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function TextDialog({ open, title, description, label, initial, onOpenChange, onSave }: {
  open: boolean; title: string; description: string; label: string; initial: string; onOpenChange: (o: boolean) => void; onSave: (v: string) => void
}) {
  const [value, setValue] = React.useState(initial)
  React.useEffect(() => { if (open) setValue(initial) }, [open, initial])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
        <Field><FieldLabel htmlFor="text-dialog" className="sr-only">{label}</FieldLabel><Textarea id="text-dialog" rows={6} value={value} onChange={e => setValue(e.target.value)} /></Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { onSave(value.trim()); onOpenChange(false) }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function FinancialsDialog({ open, onOpenChange, onSave, initial }: { open: boolean; onOpenChange: (o: boolean) => void; onSave: (f: Omit<TenantFinancial, "id">) => void; initial?: TenantFinancial | null }) {
  const [type, setType] = React.useState("")
  const [amount, setAmount] = React.useState("")
  const [error, setError] = React.useState("")
  React.useEffect(() => { if (open) { setType(initial?.securityType ?? ""); setAmount(initial ? String(initial.amount) : ""); setError("") } }, [open, initial])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>{initial ? "Edit tenant financials" : "Add tenant financials"}</DialogTitle><DialogDescription>Record the security the tenant is providing for this deal.</DialogDescription></DialogHeader>
        <FieldGroup>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="security-type">Security type</FieldLabel>
            <Select items={SECURITY_TYPES.map(s => ({ value: s, label: s }))} value={type || null} onValueChange={v => { if (v) { setType(v as string); setError("") } }}>
              <SelectTrigger id="security-type" className="w-full"><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>{SECURITY_TYPES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="security-amount">Amount</FieldLabel>
            <Input id="security-amount" inputMode="numeric" value={amount} onChange={e => { setAmount(e.target.value.replace(/[^\d]/g, "")); setError("") }} placeholder="250000" aria-invalid={Boolean(error) || undefined} />
            {error && <FieldError>{error}</FieldError>}
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => {
            if (!type || !amount) { setError("Choose a security type and enter an amount."); return }
            onSave({ securityType: type, amount: Number(amount) }); onOpenChange(false)
          }}>{initial ? "Save" : "Add"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Approval settings and audit ────────────────────────────────────────────────

/** When an approval is required. A deal that meets any limit needs one. Saved for the whole prototype. */
export interface ApprovalThresholds { minSf: number; maxBelowBudgetPct: number; minTlvMillions: number }
const DEFAULT_APPROVAL_THRESHOLDS: ApprovalThresholds = { minSf: 25000, maxBelowBudgetPct: 5, minTlvMillions: 10 }

export function thresholdReasons(deal: Deal, t: ApprovalThresholds): string[] {
  const out: string[] = []
  if (deal.sf >= t.minSf) out.push(`Size is ${deal.sf.toLocaleString()} sf, at or above ${t.minSf.toLocaleString()} sf`)
  if (deal.ner > 0 && deal.budgetNer > 0) {
    const below = ((deal.budgetNer - deal.ner) / deal.budgetNer) * 100
    if (below > t.maxBelowBudgetPct) out.push(`Net effective rent is ${below.toFixed(1)}% below budget, over the ${t.maxBelowBudgetPct}% limit`)
  }
  if (deal.ner > 0 && deal.term) {
    const tlv = (deal.ner * deal.sf * (deal.term / 12)) / 1_000_000
    if (tlv >= t.minTlvMillions) out.push(`Total lease value is $${tlv.toFixed(1)}M, at or above $${t.minTlvMillions}M`)
  }
  return out
}

/** Rows for the approval audit export: every approver step in order, with who responded, when and what they said. */
export function approvalAuditRows(approval: ApprovalRequest): (string | number)[][] {
  const head = [["Request", approval.approvalType ?? "Business terms", approval.status, approval.requester.name, approval.requestedAt ?? "", approval.requesterComment ?? ""]]
  return [...head, ...approval.steps.map((s, i) => [`Step ${i + 1}`, s.approver.name, s.status, s.approver.title, s.reviewedAt ?? "", s.comment ?? ""])]
}
export const APPROVAL_AUDIT_HEADER = ["Item", "Person", "Status", "Title or requester", "Date", "Comment"]
export function exportApprovalAudit(approval: ApprovalRequest, tenant: string) {
  downloadCsv(`approval-audit-${tenant.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`, APPROVAL_AUDIT_HEADER, approvalAuditRows(approval))
}

function ApprovalSettingsDialog({ open, onOpenChange, value, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; value: ApprovalThresholds; onSave: (v: ApprovalThresholds) => void }) {
  const [draft, setDraft] = React.useState({ minSf: String(value.minSf), maxBelowBudgetPct: String(value.maxBelowBudgetPct), minTlvMillions: String(value.minTlvMillions) })
  React.useEffect(() => { if (open) setDraft({ minSf: String(value.minSf), maxBelowBudgetPct: String(value.maxBelowBudgetPct), minTlvMillions: String(value.minTlvMillions) }) }, [open, value])
  const rows: { key: keyof typeof draft; label: string; hint: string }[] = [
    { key: "minSf", label: "Deal size at or above (sf)", hint: "Larger deals need an approval." },
    { key: "maxBelowBudgetPct", label: "Net effective rent below budget by more than (%)", hint: "Deals priced under budget need an approval." },
    { key: "minTlvMillions", label: "Total lease value at or above ($M)", hint: "High value deals need an approval." },
  ]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Approval settings</DialogTitle><DialogDescription>A deal that meets any limit needs an approval. These limits apply to every deal.</DialogDescription></DialogHeader>
        <FieldGroup>
          {rows.map(r => (
            <Field key={r.key}>
              <FieldLabel htmlFor={`threshold-${r.key}`}>{r.label}</FieldLabel>
              <Input id={`threshold-${r.key}`} inputMode="decimal" value={draft[r.key]} onChange={e => setDraft(prev => ({ ...prev, [r.key]: e.target.value.replace(/[^\d.]/g, "") }))} />
              <FieldDescription>{r.hint}</FieldDescription>
            </Field>
          ))}
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { onSave({ minSf: Number(draft.minSf) || 0, maxBelowBudgetPct: Number(draft.maxBelowBudgetPct) || 0, minTlvMillions: Number(draft.minTlvMillions) || 0 }); onOpenChange(false) }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Tab ────────────────────────────────────────────────────────────────────────

export interface ApprovalRight { optionType: string; holder: string; suite: string; expiry?: string }

export function ApprovalTab({ deal, approval, onChange, highlights, proposalSlot, rights }: {
  deal: Deal
  approval: ApprovalRequest
  onChange: (next: ApprovalRequest | null) => void
  highlights: { label: string; value: string }[]
  proposalSlot: React.ReactNode
  rights: ApprovalRight[]
}) {
  const [dialog, setDialog] = React.useState<"send" | "edit" | "respond" | "share" | "recommendation" | "financials" | "cancel" | "settings" | null>(null)
  const [editingFin, setEditingFin] = React.useState<TenantFinancial | null>(null)
  const [hasAccess] = useDealState<boolean>(GLOBAL_ID, "approval-access", true)
  const [thresholds, setThresholds] = useDealState<ApprovalThresholds>(GLOBAL_ID, "approval-thresholds", DEFAULT_APPROVAL_THRESHOLDS)
  const fileRef = React.useRef<HTMLInputElement>(null)
  const set = (patch: Partial<ApprovalRequest>) => onChange({ ...approval, ...patch })
  const meta = STATUS_COPY[approval.status]
  const StatusIcon = meta.icon
  const pendingStep = approval.steps.find(s => s.status === "pending")
  const rejectedStep = approval.steps.find(s => s.status === "rejected")
  const mine = approval.status === "pending" && pendingStep?.approver.id === CURRENT_USER.id
  const approvalType = approval.approvalType ?? APPROVAL_TYPES[1]
  const [packetParts, setPacketParts] = React.useState<Record<string, boolean>>({ highlights: true, recommendation: true, rights: true, risk: true, documents: true, chain: true })

  // Drafts the recommendation from the deal's own numbers. A rule based draft, not AI.
  function draftRecommendation() {
    const vsBudget = deal.budgetNer > 0 ? ((deal.ner - deal.budgetNer) / deal.budgetNer) * 100 : 0
    const parts = [
      `Recommend approving the ${deal.dealType.toLowerCase()} with ${deal.tenant} for ${deal.sf.toLocaleString()} sf at ${deal.asset}${deal.space ? `, ${deal.space}` : ""}.`,
      deal.ner > 0 ? `Net effective rent is $${deal.ner.toFixed(2)} per sf, ${Math.abs(vsBudget).toFixed(1)}% ${vsBudget >= 0 ? "above" : "below"} the $${deal.budgetNer.toFixed(2)} budget.` : "",
      deal.term ? `The term is ${deal.term} months.` : "",
      rights.length > 0 ? `${rights.length} ${rights.length === 1 ? "right or encumbrance applies" : "rights and encumbrances apply"} and ${rights.length === 1 ? "is" : "are"} listed below.` : "No rights or encumbrances affect this space.",
      approval.tenantFinancials.length > 0 ? `The tenant provides ${approval.tenantFinancials.length} ${approval.tenantFinancials.length === 1 ? "security item" : "security items"}.` : "",
    ].filter(Boolean)
    set({ recommendation: parts.join(" ") })
    toast.success("Draft added from the deal terms. Review before sending.")
  }

  function downloadPacket() {
    const lines: string[] = [`# ${approvalType} approval packet`, `${deal.tenant}, ${deal.asset}${deal.space ? `, ${deal.space}` : ""}, ${deal.sf.toLocaleString()} sf`, ""]
    if (packetParts.highlights) lines.push("## Deal highlights", ...highlights.map(h => `- ${h.label}: ${h.value}`), "")
    if (packetParts.recommendation) lines.push("## Recommendation", approval.recommendation || "None yet.", "")
    if (packetParts.rights) lines.push("## Rights and encumbrances", ...(rights.length ? rights.map(r => `- ${r.optionType}, ${r.holder}, ${r.suite}${r.expiry ? `, expires ${r.expiry}` : ""}`) : ["None."]), "")
    if (packetParts.risk) lines.push("## Tenant risk summary", ...(approval.tenantFinancials.length ? approval.tenantFinancials.map(f => `- ${f.securityType}: $${f.amount.toLocaleString()}`) : ["No tenant financials added."]), "")
    if (packetParts.documents) lines.push("## Documents", ...(approval.documents.length ? approval.documents.map(d => `- ${d.name}`) : ["None attached."]), "")
    if (packetParts.chain) lines.push("## Approval chain", ...approval.steps.map(st => `- ${st.approver.name} (${st.approver.title}): ${st.status}`), "")
    const blob = new Blob([lines.join("\n")], { type: "text/markdown" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url; a.download = `approval-packet-${deal.tenant.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`
    a.click(); URL.revokeObjectURL(url)
    toast.success("Approval packet downloaded")
  }

  const description = {
    draft: "Choose approvers and send this deal for approval.",
    pending: pendingStep ? `Waiting on ${pendingStep.approver.id === CURRENT_USER.id ? "you" : pendingStep.approver.name}.` : "Waiting on approvers.",
    approved: "Every approver has approved this deal.",
    rejected: rejectedStep ? `${rejectedStep.approver.name} rejected this deal.` : "This deal was rejected.",
  }[approval.status]

  function send(steps: ApprovalStep[], watchers: string[], comment: string) {
    if (approval.status === "draft") {
      const withStatus = steps.map((s, i) => ({ ...s, status: (i === 0 ? "pending" : "queued") as StepStatus }))
      set({ status: "pending", steps: withStatus, watchers, requesterComment: comment, requestedAt: NOW_LABEL })
      toast.success("Approval sent")
    } else {
      const firstOpen = steps.findIndex(s => s.status !== "approved")
      set({ steps: steps.map((s, i) => (s.status === "approved" ? s : { ...s, status: (i === firstOpen ? "pending" : "queued") as StepStatus })), watchers })
      toast.success("Approval updated")
    }
  }

  function respond(approve: boolean, comment: string) {
    const idx = approval.steps.findIndex(s => s.status === "pending" && s.approver.id === CURRENT_USER.id)
    if (idx < 0) return
    const steps = approval.steps.map((s, i) => {
      if (i === idx) return { ...s, status: (approve ? "approved" : "rejected") as StepStatus, comment: comment || undefined, reviewedAt: NOW_LABEL }
      if (approve && i === idx + 1) return { ...s, status: "pending" as StepStatus }
      return s
    })
    const status: ApprovalStatus = !approve ? "rejected" : steps.every(s => s.status === "approved") ? "approved" : "pending"
    set({ steps, status })
    toast.success(approve ? "You approved this deal" : "You rejected this deal")
  }

  function addFiles(files: FileList | null) {
    if (!files?.length) return
    const added = Array.from(files).map((f, i) => ({ id: `doc-${Date.now()}-${i}`, name: f.name, size: `${Math.max(1, Math.round(f.size / 1024))} KB`, uploadedAt: "Jul 16, 2026" }))
    set({ documents: [...approval.documents, ...added] })
    toast.success(added.length === 1 ? "Document uploaded" : `${added.length} documents uploaded`)
  }

  if (!hasAccess) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Approval details are restricted</EmptyTitle>
          <EmptyDescription>Your role cannot see approvals on this deal. Ask an admin for approval access, or turn it on in the deal menu under prototype settings.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Status */}
      <div className={cn(cardBase, "flex flex-wrap items-center justify-between gap-3")}>
        <div className="flex min-w-0 items-center gap-3">
          <StatusIcon className={cn("h-6 w-6 shrink-0", meta.cls)} />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-foreground">{meta.title}</h2>
            <p className="text-sm text-muted-foreground">
              {description}
              {approval.watchers.length > 0 && ` ${approval.watchers.length} ${approval.watchers.length === 1 ? "watcher" : "watchers"}.`}
              {approval.sharedWith.length > 0 && ` Shared with ${approval.sharedWith.join(", ")}.`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {approval.status === "draft" && <>
            <Button variant="outline" size="xs" className="h-7 px-2.5" onClick={() => setDialog("cancel")}>Cancel draft</Button>
            <Button size="xs" className="h-7 px-2.5" onClick={() => setDialog("send")}><Send className="h-3.5 w-3.5" />Send for approval</Button>
          </>}
          {approval.status !== "draft" && approval.status !== "approved" && approval.status !== "rejected" && (
            <Button variant="outline" size="xs" className="h-7 px-2.5" onClick={() => setDialog("edit")}><Pencil className="h-3.5 w-3.5" />Edit approval</Button>
          )}
          {approval.status !== "draft" && <Button variant="outline" size="xs" className="h-7 px-2.5" onClick={() => setDialog("share")}><Share2 className="h-3.5 w-3.5" />Share approval</Button>}
          {approval.status === "approved" && <Button size="xs" className="h-7 px-2.5" variant="outline" onClick={() => onChange(newDraft())}>Draft new approval</Button>}
          {approval.status === "rejected" && <Button size="xs" className="h-7 px-2.5" onClick={() => onChange(newDraft())}>Restart approval</Button>}
          {mine && <Button size="xs" className="h-7 px-2.5" onClick={() => setDialog("respond")}>Respond to approval</Button>}
        </div>
      </div>

      <Section title="Approval type">
        <div className="flex flex-wrap items-center gap-3">
          <Select value={approvalType} onValueChange={v => { if (v) set({ approvalType: v as string }) }} disabled={approval.status !== "draft"}>
            <SelectTrigger className="w-56" aria-label="Approval type"><SelectValue /></SelectTrigger>
            <SelectContent>{APPROVAL_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
          </Select>
          <p className="text-sm text-muted-foreground">{approval.status === "draft" ? "Choose what this approval is for." : "The type is fixed once the approval is sent."}</p>
        </div>
      </Section>

      <Section title="Approval chain"><ApprovalChain approval={approval} /></Section>

      <Section title="Deal highlights">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
          {highlights.map(h => (
            <div key={h.label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">{h.label}</dt>
              <dd className="text-sm font-medium tabular-nums text-foreground">{h.value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Recommendation" action={<span className="flex items-center gap-2"><Button variant="outline" size="xs" className="h-7 px-2.5" onClick={draftRecommendation}>Draft from deal terms</Button><Button variant="ghost" size="xs" className="h-7 px-2.5" onClick={() => setDialog("recommendation")}><Pencil />Edit</Button></span>}>
        {approval.recommendation
          ? <p className="text-sm leading-relaxed text-foreground">{approval.recommendation}</p>
          : <Button variant="link" className="h-auto justify-start px-0" onClick={() => setDialog("recommendation")}>Add a recommendation for the approvers</Button>}
      </Section>

      <Section title="Proposal under approval">{proposalSlot}</Section>

      <Section title="Rights and encumbrances">
        {rights.length === 0
          ? <p className="text-sm text-muted-foreground">No rights or encumbrances on this deal.</p>
          : <ul className="flex flex-col divide-y divide-border/60">
            {rights.map((r, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
                <div className="min-w-0"><p className="truncate text-sm font-medium text-foreground">{r.optionType}</p><p className="truncate text-xs text-muted-foreground">{r.holder}, {r.suite}</p></div>
                {r.expiry && <span className="shrink-0 text-xs text-muted-foreground">Expires {r.expiry}</span>}
              </li>
            ))}
          </ul>}
      </Section>

      <Section title="Tenant risk summary" action={<Button variant="outline" size="xs" className="h-7 px-2.5" onClick={() => { setEditingFin(null); setDialog("financials") }}><Plus />Add financials</Button>}>
        {approval.tenantFinancials.length === 0
          ? <p className="text-sm text-muted-foreground">No tenant financials yet. Add the security the tenant is providing.</p>
          : <>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              <div className="flex flex-col gap-0.5"><dt className="text-xs text-muted-foreground">Total capital</dt><dd className="text-sm font-medium tabular-nums text-foreground">{usd(approval.tenantFinancials.reduce((s, f) => s + f.amount, 0))}</dd></div>
              <div className="flex flex-col gap-0.5"><dt className="text-xs text-muted-foreground">Security items</dt><dd className="text-sm font-medium tabular-nums text-foreground">{approval.tenantFinancials.length}</dd></div>
            </dl>
            <ul className="flex flex-col divide-y divide-border/60">
              {approval.tenantFinancials.map(f => (
                <li key={f.id} className="flex items-center justify-between gap-2 py-2 text-sm first:pt-0 last:pb-0">
                  <span className="text-foreground">{f.securityType}</span>
                  <span className="flex items-center gap-2 tabular-nums text-foreground">{usd(f.amount)}
                    <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" aria-label={`Edit ${f.securityType}`} onClick={() => { setEditingFin(f); setDialog("financials") }}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" aria-label={`Delete ${f.securityType}`} onClick={() => set({ tenantFinancials: approval.tenantFinancials.filter(x => x.id !== f.id) })}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </span>
                </li>
              ))}
            </ul>
          </>}
      </Section>

      <Section title="Approval documents" action={
        <>
          <input ref={fileRef} type="file" multiple className="sr-only" aria-label="Upload approval documents" onChange={e => { addFiles(e.target.files); e.target.value = "" }} />
          <Button variant="outline" size="xs" className="h-7 px-2.5" onClick={() => fileRef.current?.click()}><Upload />Upload</Button>
        </>
      }>
        {approval.documents.length === 0
          ? <p className="text-sm text-muted-foreground">No documents yet.</p>
          : <ul className="flex flex-col divide-y divide-border/60">
            {approval.documents.map(d => (
              <li key={d.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-foreground">{d.name}</p><p className="text-xs text-muted-foreground">{d.size}, {d.uploadedAt}</p></div>
                <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" aria-label={`Remove ${d.name}`} onClick={() => set({ documents: approval.documents.filter(x => x.id !== d.id) })}><Trash2 className="h-3.5 w-3.5" /></Button>
              </li>
            ))}
          </ul>}
      </Section>

      <Section title="Approval packet" action={<Button variant="outline" size="xs" className="h-7 px-2.5" onClick={downloadPacket}><FileText />Download packet</Button>}>
        <p className="mb-2 text-sm text-muted-foreground">Choose what goes in the packet for approvers.</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {([["highlights", "Deal highlights"], ["recommendation", "Recommendation"], ["rights", "Rights and encumbrances"], ["risk", "Tenant risk summary"], ["documents", "Document list"], ["chain", "Approval chain"]] as const).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 text-sm text-foreground">
              <Checkbox checked={packetParts[k]} onCheckedChange={c => setPacketParts(prev => ({ ...prev, [k]: Boolean(c) }))} />{label}
            </label>
          ))}
        </div>
      </Section>

      <ApproversDialog open={dialog === "send" || dialog === "edit"} mode={dialog === "edit" ? "edit" : "send"} approval={approval} onOpenChange={o => { if (!o) setDialog(null) }} onSave={send} />
      <ResponseDialog open={dialog === "respond"} onOpenChange={o => { if (!o) setDialog(null) }} onRespond={respond} />
      <ShareDialog open={dialog === "share"} onOpenChange={o => { if (!o) setDialog(null) }} onShare={emails => { set({ sharedWith: [...approval.sharedWith, ...emails] }); toast.success(`Shared with ${emails.length} ${emails.length === 1 ? "person" : "people"}`) }} />
      <TextDialog open={dialog === "recommendation"} title="Edit recommendation" description={`Explain why ${deal.tenant} should be approved.`} label="Recommendation" initial={approval.recommendation} onOpenChange={o => { if (!o) setDialog(null) }} onSave={v => set({ recommendation: v })} />
      <FinancialsDialog open={dialog === "financials"} initial={editingFin} onOpenChange={o => { if (!o) { setDialog(null); setEditingFin(null) } }}
        onSave={f => set({ tenantFinancials: editingFin ? approval.tenantFinancials.map(x => (x.id === editingFin.id ? { ...x, ...f } : x)) : [...approval.tenantFinancials, { id: `tf-${Date.now()}`, ...f }] })} />
      <ApprovalSettingsDialog open={dialog === "settings"} onOpenChange={o => { if (!o) setDialog(null) }} value={thresholds} onSave={setThresholds} />
      <AlertDialog open={dialog === "cancel"} onOpenChange={o => { if (!o) setDialog(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Cancel this draft?</AlertDialogTitle><AlertDialogDescription>The draft approval, recommendation and documents will be removed.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep draft</AlertDialogCancel>
            <AlertDialogAction onClick={() => { onChange(null); toast.success("Draft removed") }}>Cancel draft</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** Approval status as a button that opens the Approval tab. Replaces "Draft approval" once an approval exists. */
export function ApprovalStatusButton({ status, onClick }: { status: ApprovalStatus; onClick: () => void }) {
  const meta = STATUS_COPY[status]
  const Icon = meta.icon
  return (
    <Button variant="outline" size="sm" className={cn(meta.tag)} onClick={onClick} aria-label={`Approval status: ${meta.title}. Open the approval tab`}>
      <Icon />{meta.title}
    </Button>
  )
}
