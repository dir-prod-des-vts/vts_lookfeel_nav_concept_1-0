import * as React from "react"
import { latestUpdate } from "@/components/data-source-label"
import { InfoRow } from "@/components/deal-profile-info"
import { relationshipFor, TenantRelationshipCard } from "@/components/tenant-relationship"
import { toast } from "sonner"
import { Bell, ChevronDown, Clock, Download, FileText, Globe, Trash2, Waypoints, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { AiActionButton } from "@/components/ai-action-button"
import { useChatPattern } from "@/contexts/chat-pattern"
import { PrintPortal } from "@/components/print-portal"
import type { Deal } from "@/components/deals-page"
import { ASSET_ATTRS } from "@/lib/asset-attrs"
import { downloadCsv } from "@/lib/export-csv"
import { DEFAULT_PROBABILITY, dealLead, marketLine, type DealMeta } from "@/lib/deal-meta"
import { ME, TEAM, newId, useDealState } from "@/lib/deal-profile-store"
import { APPROVAL_AUDIT_HEADER, approvalAuditRows, type ApprovalRequest } from "@/components/deal-approval"

const fmtIso = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-")

export interface ExportRound { label: string; party: string; date: string; rent: number; ti: number; freeRent: number; term: number; escalation: string; options: string }

// ─── Header strip: favorite, title, lead, relationship, market (G, O) ─────────


/** Opens Ask VTS with a canned market averages prompt (office assets only). */
export function MarketAveragesButton({ deal }: { deal: Deal }) {
  const { openChat } = useChatPattern()
  const a = ASSET_ATTRS[deal.asset]
  if (!a || a.assetType !== "Office") return null
  return <AiActionButton variant="outline" size="xs" className="h-7 px-2.5" label="Market averages" tooltip="Ask VTS for average starting rent, concessions and proposals in this market" onClick={() => openChat({ message: `What are the average starting rent, concessions and proposals in the ${a.market} market, ${a.submarket} submarket?` })} />
}

/** Facts about the deal's tenant and market, at the top of the info tab's highlights. */
export function HighlightsTop({ deal, meta }: { deal: Deal; meta: DealMeta }) {
  const data = React.useMemo(() => relationshipFor(deal), [deal])
  const line = marketLine(deal.asset)
  const office = ASSET_ATTRS[deal.asset]?.assetType === "Office"
  const updated = latestUpdate([deal.lastUpdated])
  const deals = data.rows.reduce((n, r) => n + r.deals, 0)
  const leases = data.rows.reduce((n, r) => n + r.leases, 0)
  return (
    <>
      {!meta.undisclosed && data.others > 0 && (
        <InfoRow icon={Waypoints} label="Tenant relationship">
          <Popover>
            <PopoverTrigger render={<Button variant="link" size="sm" className="h-auto p-0 text-sm font-medium" />}>
              {deals} {deals === 1 ? "deal" : "deals"} | {leases} {leases === 1 ? "lease" : "leases"}
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[28rem] gap-0 p-0">
              <TenantRelationshipCard deal={deal} />
            </PopoverContent>
          </Popover>
        </InfoRow>
      )}
      {line && office && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-border/50 py-1.5 [&>div>div]:border-b-0 [&>div>div]:py-0">
          <div className="min-w-0 flex-1 basis-56">
            <InfoRow icon={Globe} label="Market">{line}</InfoRow>
          </div>
          <div className="ml-auto">
            <MarketAveragesButton deal={deal} />
          </div>
        </div>
      )}
      {updated && <InfoRow icon={Clock} label="Last updated">{updated}</InfoRow>}
    </>
  )
}

// ─── Required items (N) ─────────────────────────────────────────────────────────────────────────────────────

export function checkpointItems(deal: Deal, stageIdx: number, meta: DealMeta) {
  return [
    { label: "Probability", done: meta.probability !== undefined || deal.probability !== undefined, from: 0 },
    { label: "Requirement type", done: Boolean(meta.requirementType), from: 0 },
    { label: "Inquiry type", done: Boolean(meta.inquiryType), from: 0 },
    { label: "Projected execution date", done: Boolean(meta.projectedExecution), from: 1 },
    { label: "Proposed lease entity", done: Boolean(meta.proposedEntity), from: 2 },
    { label: "Commencement date", done: Boolean(meta.commencement), from: 3 },
    { label: "Tenant contact", done: Boolean(deal.contact) || (meta.contacts ?? []).length > 0, from: 3 },
  ].filter(i => stageIdx >= i.from)
}

/** What blocks the deal from progressing, after the legacy required items tooltip: open data checkpoints, then required tasks. */
export function RequiredItemsCard({ missing, tasks, onEdit, onOpenTasks, onClose }: { missing: string[]; tasks: number; onEdit: () => void; onOpenTasks: () => void; onClose?: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-muted-foreground">Complete these items to progress the deal</p>
        {onClose && <Button variant="ghost" size="icon-xs" aria-label="Close" onClick={onClose}><X /></Button>}
      </div>
      {missing.length > 0 && (
        <section className="flex flex-col gap-2 border-t border-border pt-3">
          <h3 className="text-sm font-semibold text-foreground">Deal checkpoints</h3>
          <div className="flex items-start justify-between gap-3">
            <ul className="flex flex-col gap-1 text-sm text-foreground">{missing.map(m => <li key={m}>{m}</li>)}</ul>
            <Button variant="outline" size="xs" className="h-7 shrink-0 px-2.5" onClick={onEdit}>Edit deal</Button>
          </div>
        </section>
      )}
      {tasks > 0 && (
        <section className="flex flex-col gap-2 border-t border-border pt-3">
          <h3 className="text-sm font-semibold text-foreground">Tasks</h3>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-foreground">{tasks} required {tasks === 1 ? "task" : "tasks"} in this stage</p>
            <Button variant="outline" size="xs" className="h-7 shrink-0 px-2.5" onClick={onOpenTasks}>Open tasks</Button>
          </div>
        </section>
      )}
    </div>
  )
}

// ─── Reminders (C) ────────────────────────────────────────────────────────────

interface Reminder { id: string; title: string; date: string; assignee: string; note: string }
const NO_REMINDERS: Reminder[] = []

export function RemindersTab({ dealId }: { dealId: string }) {
  const [items, setItems] = useDealState<Reminder[]>(dealId, "reminders", NO_REMINDERS)
  const [title, setTitle] = React.useState("")
  const [date, setDate] = React.useState("")
  const [assignee, setAssignee] = React.useState(ME)
  const [note, setNote] = React.useState("")
  const today = new Date().toISOString().slice(0, 10)
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date))
  const add = () => {
    if (!title.trim() || !date) return
    setItems(prev => [...prev, { id: newId("rem"), title: title.trim(), date, assignee, note: note.trim() }])
    setTitle(""); setDate(""); setNote("")
    toast.success("Reminder scheduled")
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
        <div className="flex flex-col gap-1.5"><Label htmlFor="reminder-title">Title</Label><Input id="reminder-title" value={title} onChange={e => setTitle(e.target.value)} placeholder="Follow up on counter" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5"><Label htmlFor="reminder-date">Date</Label><Input id="reminder-date" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reminder-assignee">Assignee</Label>
            <Select items={[ME, ...TEAM].map(t => ({ value: t, label: t }))} value={assignee} onValueChange={v => { if (v) setAssignee(v as string) }}>
              <SelectTrigger id="reminder-assignee" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{[ME, ...TEAM].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="reminder-note">Note</Label><Textarea id="reminder-note" rows={2} value={note} onChange={e => setNote(e.target.value)} /></div>
        <Button size="sm" className="self-end" disabled={!title.trim() || !date} onClick={add}><Bell data-icon="inline-start" />Schedule reminder</Button>
      </div>
      {sorted.length === 0 ? (
        <Empty><EmptyHeader><EmptyDescription>No reminders set.</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {sorted.map(r => (
            <li key={r.id} className="flex items-start gap-2 rounded-xl border border-border bg-card p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{r.title}</p>
                <p className="text-xs text-muted-foreground">{fmtIso(r.date)}, {r.assignee}</p>
                {r.note && <p className="mt-1 text-sm text-muted-foreground">{r.note}</p>}
              </div>
              {r.date < today && <Badge variant="destructive">Overdue</Badge>}
              <Button variant="ghost" size="icon-sm" aria-label={`Delete reminder ${r.title}`} onClick={() => setItems(prev => prev.filter(x => x.id !== r.id))}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ─── Market engagement tab (M) ────────────────────────────────────────────────

// ─── Export menu (B) ──────────────────────────────────────────────────────────

const SUMMARY_SECTIONS = [
  { id: "highlights", label: "Deal highlights" },
  { id: "proposals", label: "Proposals" },
  { id: "tasks", label: "Open tasks" },
  { id: "approval", label: "Approval chain" },
] as const

export function DealExportMenu({ deal, stage, meta, rounds, approval, openTasks }: { deal: Deal; stage: string; meta: DealMeta; rounds: ExportRound[]; approval: ApprovalRequest | null; openTasks: string[] }) {
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [printing, setPrinting] = React.useState(false)
  const [parts, setParts] = React.useState<Set<string>>(new Set(SUMMARY_SECTIONS.map(s => s.id)))
  const has = (id: string) => parts.has(id)
  const exportProposals = () => {
    downloadCsv(`proposals-${slug(deal.tenant)}.csv`, ["Proposal", "Party", "Date", "Rent per sf per year", "TI per sf", "Free rent months", "Term months", "Escalation", "Options"],
      rounds.map(r => [r.label, r.party, r.date, r.rent.toFixed(2), r.ti, r.freeRent, r.term, r.escalation, r.options]))
    toast.success("Proposals exported")
  }
  const canAudit = Boolean(approval && approval.status !== "draft")
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}><Download data-icon="inline-start" />Export<ChevronDown data-icon="inline-end" /></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onClick={() => setSettingsOpen(true)}><FileText />Deal summary PDF</DropdownMenuItem>
          <DropdownMenuItem disabled={rounds.length === 0} onClick={exportProposals}><Download />Proposal export</DropdownMenuItem>
          <DropdownMenuItem disabled={!canAudit} onClick={() => { if (approval) { downloadCsv(`approval-audit-${slug(deal.tenant)}.csv`, APPROVAL_AUDIT_HEADER, approvalAuditRows(approval)); toast.success("Approval audit exported") } }}><Download />Approval audit export</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Deal summary PDF</DialogTitle><DialogDescription>Choose what the printable summary includes. Use Save as PDF in the print window.</DialogDescription></DialogHeader>
          <div className="flex flex-col gap-2.5">
            {SUMMARY_SECTIONS.map(s => (
              <div key={s.id} className="flex items-center gap-2">
                <Checkbox id={`sum-${s.id}`} checked={parts.has(s.id)} onCheckedChange={c => setParts(prev => { const n = new Set(prev); if (c) n.add(s.id); else n.delete(s.id); return n })} />
                <Label htmlFor={`sum-${s.id}`}>{s.label}</Label>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettingsOpen(false)}>Cancel</Button>
            <Button disabled={parts.size === 0} onClick={() => { setSettingsOpen(false); setPrinting(true) }}>Print summary</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {printing && (
        <PrintPortal onDone={() => setPrinting(false)}>
          <h1 className="text-xl font-semibold">{meta.undisclosed ? "Undisclosed tenant" : deal.tenant}</h1>
          <p className="text-sm">{deal.dealType}, {deal.asset}{deal.space ? `, ${deal.space}` : ""}, {deal.sf.toLocaleString()} sf, stage {stage}</p>
          {has("highlights") && <section className="mt-4"><h2 className="text-base font-semibold">Deal highlights</h2>
            <ul className="text-sm">
              <li>Probability: {meta.probability ?? deal.probability ?? DEFAULT_PROBABILITY[stage] ?? 0}%</li>
              <li>Net effective rent: {deal.ner > 0 ? `$${deal.ner.toFixed(2)}` : "—"}, budget ${deal.budgetNer.toFixed(2)}</li>
              <li>Projected execution: {meta.projectedExecution ? fmtIso(meta.projectedExecution) : "—"}</li>
              <li>Deal lead: {dealLead(deal, meta) || "—"}</li>
            </ul></section>}
          {has("proposals") && <section className="mt-4"><h2 className="text-base font-semibold">Proposals</h2>
            {rounds.length === 0 ? <p className="text-sm">None yet.</p> : <table className="w-full text-left text-sm"><thead><tr><th>Proposal</th><th>Rent</th><th>TI</th><th>Free rent</th><th>Term</th></tr></thead>
              <tbody>{rounds.map(r => <tr key={r.label}><td>{r.label}</td><td>${r.rent.toFixed(2)}</td><td>${r.ti}</td><td>{r.freeRent} mo</td><td>{r.term} mo</td></tr>)}</tbody></table>}</section>}
          {has("tasks") && <section className="mt-4"><h2 className="text-base font-semibold">Open tasks</h2>
            {openTasks.length === 0 ? <p className="text-sm">None.</p> : <ul className="text-sm">{openTasks.map(t => <li key={t}>{t}</li>)}</ul>}</section>}
          {has("approval") && <section className="mt-4"><h2 className="text-base font-semibold">Approval chain</h2>
            {!approval ? <p className="text-sm">No approval.</p> : <ul className="text-sm">{approval.steps.map(s => <li key={s.id}>{s.approver.name}: {s.status}</li>)}</ul>}</section>}
        </PrintPortal>
      )}
    </>
  )
}
