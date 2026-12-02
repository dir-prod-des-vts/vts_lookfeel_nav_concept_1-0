import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  DataTable, DataTableColumnHeader, DataTableRowActions, type ColumnDef,
} from "@/components/ui/data-table"
import { TenantAvatar, type Deal } from "@/components/deals-page"
import { getLatestHumanUpdate } from "@/components/deal-profile"
import { AGENT_ICON_MAP } from "@/components/agents-page"
import { Bot, RefreshCw, Settings2, Undo2 } from "lucide-react"

// Pipeline review cards, from the Deal Hygiene and Deal Monitor PRD (24 Nov 2026).
// Deal Monitor lists live deals that sit in stage longer than 3 in 4 similar deals.
// Deal Hygiene lists dead, duplicate and out-of-date records. Both read and draft
// only. The user makes every change.

// ─── Shared ───────────────────────────────────────────────────────────────────

const AS_OF = new Date(2026, 10, 30) // the prototype's "today"
const PAGE = 5

function fmtDate(daysAgo: number) {
  const d = new Date(AS_OF.getTime() - daysAgo * 86_400_000)
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

const num = "tabular-nums text-sm"


interface CardKpi { label: string; value: string; sub?: string }

/** Agent card in the style of the updates pane: tinted card, agent avatar and name, Agent pill, summary, KPI tiles, then the table. */
function AgentCardShell({ agent, lastRun, manageLabel, kpis, className, children }: {
  agent: string
  lastRun: string
  manageLabel: string
  kpis: CardKpi[]
  className?: string
  children: React.ReactNode
}) {
  const AgentIcon = AGENT_ICON_MAP[agent] ?? Bot
  const [ranLabel, setRanLabel] = React.useState(lastRun)
  const [running, setRunning] = React.useState(false)
  React.useEffect(() => {
    if (!running) return
    const t = window.setTimeout(() => { setRunning(false); setRanLabel("just now") }, 900)
    return () => window.clearTimeout(t)
  }, [running])
  return (
    <div className={cn("flex min-w-0 flex-col gap-4 rounded-xl border border-primary/20 bg-card p-4", className)}>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
          <Avatar>
            <AvatarFallback className="bg-primary/15 text-primary"><AgentIcon className="h-4 w-4" /></AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="mb-1 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">VTS agents</p>
            <h2 className="text-xl font-semibold leading-tight text-foreground">{agent}</h2>
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <span className="whitespace-nowrap text-xs text-muted-foreground">{running ? "Running" : `Ran ${ranLabel}`}</span>
            <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs" disabled={running} onClick={() => setRunning(true)}>
              <RefreshCw className={cn("h-3.5 w-3.5", running && "animate-spin")} />
              Run again
            </Button>
            <Button variant="outline" size="icon" className="size-7" aria-label={manageLabel} onClick={() => { window.location.hash = "#/deal-monitor" }}>
              <Settings2 className="h-4 w-4" />
            </Button>
          </div>
      </div>

      <div className="flex flex-wrap divide-x divide-border/60 overflow-hidden rounded-lg border border-border">
        {kpis.map(k => (
          <div key={k.label} className="min-w-36 flex-1 px-5 py-3">
            <p className="mb-1 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{k.label}</p>
            <p className="text-xl font-medium tabular-nums text-foreground">{k.value}</p>
            {k.sub && <p className="mt-1 truncate text-xs text-muted-foreground">{k.sub}</p>}
          </div>
        ))}
      </div>

      {children}
    </div>
  )
}

function DealCell({ tenant, detail, extra, className }: { tenant: string; detail: string; extra?: string; className?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <TenantAvatar name={tenant} />
      <div className={cn("min-w-0", className)}>
        <p className="truncate text-sm font-medium text-foreground">{tenant}</p>
        <p className="truncate text-xs text-muted-foreground">{detail}</p>
        {extra && <p className="truncate text-xs text-muted-foreground">{extra}</p>}
      </div>
    </div>
  )
}

// ─── Deal Monitor ─────────────────────────────────────────────────────────────

const PEER_P75: Record<string, number> = { Inquiry: 28, Touring: 34, Proposal: 52, LOI: 61, Legal: 45, "Lease Out": 41 }
const LAST_ACTIVITY: Record<string, string> = {
  Inquiry: "Inquiry logged", Touring: "Tour completed", Proposal: "Proposal sent",
  LOI: "Counter sent", Legal: "Redlines returned", "Lease Out": "Lease sent",
}
const NEXT_STEP: Record<string, string> = {
  Inquiry: "Is the tenant still looking, and should we send availability?",
  Touring: "Should we send a proposal or schedule a second tour?",
  Proposal: "What is the blocker, and is there a date we can hold them to?",
  LOI: "Are they still pursuing the space, and what would move this forward?",
  Legal: "Has counsel been confirmed on both sides?",
  "Lease Out": "Do we have a signature date from their side?",
}
const LEADS = ["Dana Fox", "Sarah Chen", "Marcus Lee"]

interface StallRow {
  deal: Deal
  lead: string
  daysInStage: number
  peerP75: number
  overBy: number
  daysIdle: number
  lastActivity: string
  draft: string
}

function buildStallRows(deals: Deal[]): StallRow[] {
  return deals
    .filter(d => d.status === "stalled" && PEER_P75[d.stage])
    .map(deal => {
      const peerP75 = PEER_P75[deal.stage]
      const daysIdle = deal.stalledDays ?? 14
      const daysInStage = peerP75 + 4 + daysIdle
      const lead = LEADS[(parseInt(deal.id.replace(/\D/g, ""), 10) || 0) % LEADS.length]
      return {
        deal, lead, daysInStage, peerP75, daysIdle,
        overBy: daysInStage - peerP75,
        lastActivity: `${LAST_ACTIVITY[deal.stage]} ${fmtDate(daysIdle)}`,
        draft: `@${lead} ${deal.tenant} has been at ${deal.stage} for ${daysInStage} days. 3 in 4 similar deals left ${deal.stage} by day ${peerP75}. No activity in ${daysIdle} days. ${NEXT_STEP[deal.stage]}`,
      }
    })
    .sort((a, b) => b.overBy - a.overBy)
}

/** The latest person update on the deal, in the same look as the deal profile's updates feed. */
function LastUpdate({ dealId, stage, daysAgo }: { dealId: string; stage: string; daysAgo: number }) {
  const update = getLatestHumanUpdate(dealId, stage)
  if (!update) return <p className="text-sm text-muted-foreground">No updates on this deal yet.</p>
  const initials = update.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()
  // The feed's timestamps and wording are relative to "today". Re-date the update to match the days since it was made.
  const time = update.timestamp.split("·")[1]?.trim()
  const when = time ? `${fmtDate(daysAgo)}, ${time}` : fmtDate(daysAgo)
  const message = update.message.replace(/ this morning/, "").replace(/ today\b/, "")
  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2.5">
        <Avatar>
          <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-none text-foreground">{update.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{when}</p>
        </div>
      </div>
      <p className="text-sm leading-relaxed text-foreground">{message}</p>
    </div>
  )
}

const GAUGE_SEGMENTS = 24

/** Days in stage against the point where 3 in 4 similar deals have moved on, drawn as blocks (token colors only). */
function WhyFlagged({ row }: { row: StallRow }) {
  const scale = Math.max(row.daysInStage, row.peerP75) * 1.08
  const perBlock = scale / GAUGE_SEGMENTS
  const typicalBlocks = Math.round(row.peerP75 / perBlock)
  const stageBlocks = Math.round(row.daysInStage / perBlock)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-sm text-muted-foreground">
          <span className="text-xl font-semibold tabular-nums text-foreground">{row.daysInStage} days</span> in {row.deal.stage}
        </p>
        <p className="text-sm font-medium tabular-nums text-warning">+{row.overBy} days past similar deals</p>
      </div>

      <div className="flex gap-0.5" role="img" aria-label={`${row.daysInStage} days in ${row.deal.stage}. 3 in 4 similar deals have left by day ${row.peerP75}.`}>
        {Array.from({ length: GAUGE_SEGMENTS }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-2.5 flex-1 rounded-sm",
              i < Math.min(typicalBlocks, stageBlocks) ? "bg-primary" : i < stageBlocks ? "bg-warning" : "bg-muted",
              i === typicalBlocks && "ml-1.5",
            )}
          />
        ))}
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <p className="flex items-center gap-1.5"><span className="h-2 w-2 shrink-0 rounded-sm bg-primary" />Similar deals leave by day {row.peerP75}</p>
        <p className="flex items-center gap-1.5"><span className="h-2 w-2 shrink-0 rounded-sm bg-warning" />Past typical</p>
      </div>
    </div>
  )
}

type FlagState = { kind: "posted" } | { kind: "snoozed"; weeks: number } | { kind: "rejected" }

export function DealMonitorCard({ deals, className }: {
  deals: Deal[]
  className?: string
}) {
  const [states, setStates] = React.useState<Record<string, FlagState>>({})
  const [draftFor, setDraftFor] = React.useState<StallRow | null>(null)
  const [draftText, setDraftText] = React.useState("")
  const setState = React.useCallback((id: string, s: FlagState | null) => setStates(prev => {
    const next = { ...prev }
    if (s) next[id] = s; else delete next[id]
    return next
  }), [])

  const all = React.useMemo(() => buildStallRows(deals), [deals])
  const multiAsset = React.useMemo(() => new Set(deals.map(d => d.asset)).size > 1, [deals])

  const handled = all.filter(r => states[r.deal.id]).length
  const furthest = all[0]
  const monitorKpis: CardKpi[] = [
    { label: "Furthest past peers", value: furthest ? `+${furthest.overBy} days` : "None", sub: furthest?.deal.tenant },
    { label: "Average past peers", value: all.length ? `+${Math.round(all.reduce((n, r) => n + r.overBy, 0) / all.length)} days` : "None", sub: "Per flagged deal" },
    { label: "Updates waiting", value: String(all.length - handled), sub: "Draft, snooze or reject" },
    { label: "Drafts acted on", value: "58%", sub: "Last 4 weeks" },
  ]

  const columns = React.useMemo<ColumnDef<StallRow, unknown>[]>(() => [
    {
      id: "deal",
      accessorFn: r => r.deal.tenant,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Deal" />,
      cell: ({ row }) => {
        const d = row.original.deal
        return <DealCell tenant={d.tenant} detail={multiAsset ? d.asset : d.space || d.floor || d.dealType} />
      },
      size: 240,
    },
    {
      id: "stage",
      accessorFn: r => r.deal.stage,
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Stage" />,
      cell: ({ row }) => <span className="text-sm">{row.original.deal.stage}</span>,
    },
    {
      accessorKey: "daysInStage",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="In stage (days)" className="justify-end" />,
      cell: ({ row }) => <p className={cn(num, "text-right font-medium text-foreground")}>{row.original.daysInStage}</p>,
    },
    {
      accessorKey: "peerP75",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Similar deals (days)" className="justify-end" />,
      cell: ({ row }) => <p className={cn(num, "text-right text-muted-foreground")}>{row.original.peerP75}</p>,
    },
    {
      accessorKey: "overBy",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Over (days)" className="justify-end" />,
      cell: ({ row }) => <p className={cn(num, "text-right font-medium text-warning")}>+{row.original.overBy}</p>,
    },
    {
      accessorKey: "daysIdle",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Idle (days)" className="justify-end" />,
      cell: ({ row }) => <p className={cn(num, "text-right")}>{row.original.daysIdle}</p>,
    },
    {
      accessorKey: "lead",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Deal lead" />,
      cell: ({ row }) => <span className="text-sm">{row.original.lead}</span>,
    },
    {
      id: "actions",
      header: () => null,
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => {
        const r = row.original
        const id = r.deal.id
        const st = states[id]
        if (st) {
          const label = st.kind === "posted" ? "Posted" : st.kind === "snoozed" ? `Snoozed ${st.weeks}w` : "Not stalled"
          return (
            <div className="flex items-center justify-end gap-1">
              <Badge variant="secondary" className="text-xs">{label}</Badge>
              {st.kind !== "posted" && (
                <Button variant="ghost" size="icon" className="size-7" aria-label="Undo" onClick={() => setState(id, null)}>
                  <Undo2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          )
        }
        return (
          <div className="flex items-center justify-end gap-1">
            <Button size="sm" className="h-7 text-xs" onClick={() => { setDraftFor(r); setDraftText(r.draft) }}>Draft update</Button>
            <DataTableRowActions row={row} actions={[
              { label: "Snooze 1 week",  onClick: () => setState(id, { kind: "snoozed", weeks: 1 }) },
              { label: "Snooze 2 weeks", onClick: () => setState(id, { kind: "snoozed", weeks: 2 }) },
              { label: "Snooze 4 weeks", onClick: () => setState(id, { kind: "snoozed", weeks: 4 }) },
              { label: "Not stalled",    onClick: () => setState(id, { kind: "rejected" }), separator: true },
            ]} />
          </div>
        )
      },
    },
  ], [states, setState, multiAsset])

  return (
    <AgentCardShell
      className={className}
      agent="Deal Monitor"
      lastRun="today, 7:00 AM"
      manageLabel="Manage Deal Monitor"
      kpis={monitorKpis}
    >
      <DataTable
        columns={columns}
        data={all}
        initialSorting={[{ id: "overBy", desc: true }]}
        enablePagination={all.length > PAGE}
        pageSize={PAGE}
        pageSizeOptions={[5, 10, 25]}
        enableExpanding
        getRowCanExpand={() => true}
        renderSubComponent={({ row }) => {
          const r = row.original
          return (
            <div className="grid gap-6 whitespace-normal md:grid-cols-2">
              <div className="flex flex-col gap-3">
                <p className="text-xs font-medium text-muted-foreground">Why it's flagged</p>
                <WhyFlagged row={r} />
              </div>
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="text-xs font-medium text-muted-foreground">Last update</p>
                  <p className="text-xs text-muted-foreground">
                    Last update <span className="font-medium text-foreground">{r.daysIdle} days ago</span>
                  </p>
                </div>
                <LastUpdate dealId={r.deal.id} stage={r.deal.stage} daysAgo={r.daysIdle} />
              </div>
            </div>
          )
        }}
        enableGlobalFilter={false}
        enableColumnVisibility={false}
        enableColumnFilters={false}
        emptyMessage="Nothing is past the peer mark this week."
      />

      <Dialog open={!!draftFor} onOpenChange={open => { if (!open) setDraftFor(null) }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Draft update for {draftFor?.deal.tenant}</DialogTitle>
            <DialogDescription>Drafted from deal fields only. It posts as you, on the deal.</DialogDescription>
          </DialogHeader>
          <Textarea value={draftText} onChange={e => setDraftText(e.target.value)} className="min-h-[140px] text-sm" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraftFor(null)}>Cancel</Button>
            <Button onClick={() => { if (draftFor) setState(draftFor.deal.id, { kind: "posted" }); setDraftFor(null) }}>Post update</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AgentCardShell>
  )
}

// ─── Deal Hygiene ─────────────────────────────────────────────────────────────

interface StaleItem { id: string; tenant: string; asset: string; stage: string; idleDays: number }

const STALE_ITEMS: StaleItem[] = [
  { id: "s1",  tenant: "Northwind Traders",   asset: "VTS Tower Headquarters", stage: "Inquiry",  idleDays: 822 },
  { id: "s2",  tenant: "Contoso Pharma",      asset: "VTS Tower Headquarters", stage: "Proposal", idleDays: 428 },
  { id: "s3",  tenant: "Fabrikam",            asset: "Empire State Building",  stage: "Touring",  idleDays: 611 },
  { id: "s4",  tenant: "Humongous Insurance", asset: "Empire State Building",  stage: "Proposal", idleDays: 283 },
  { id: "s5",  tenant: "Litware Partners",    asset: "30 Hudson Yards",        stage: "Inquiry",  idleDays: 336 },
  { id: "s6",  tenant: "Tailspin Toys",       asset: "Salesforce Tower",       stage: "Touring",  idleDays: 274 },
  { id: "s7",  tenant: "Adventure Works",     asset: "One Financial Plaza",    stage: "Inquiry",  idleDays: 213 },
  { id: "s8",  tenant: "Wide World Importers", asset: "Willis Tower",          stage: "Proposal", idleDays: 389 },
  { id: "s9",  tenant: "Alpine Ski House",    asset: "Willis Tower",           stage: "Inquiry",  idleDays: 612 },
  { id: "s10", tenant: "Proseware",           asset: "One World Trade Center", stage: "Inquiry",  idleDays: 301 },
  { id: "s11", tenant: "Lucerne Publishing",  asset: "Transamerica Pyramid",   stage: "Touring",  idleDays: 257 },
  { id: "s12", tenant: "Wingtip Toys",        asset: "One Peachtree Center",   stage: "Inquiry",  idleDays: 498 },
  { id: "s13", tenant: "Coho Winery",         asset: "Two Union Square",       stage: "Inquiry",  idleDays: 226 },
  { id: "s14", tenant: "Fourth Coffee",       asset: "200 Berkeley Street",    stage: "Touring",  idleDays: 340 },
]

interface DupSide { created: string; stage: string }
interface DuplicatePair { id: string; tenant: string; asset: string; space: string; gapDays: number; a: DupSide; b: DupSide }

const DUPLICATES: DuplicatePair[] = [
  { id: "p1", tenant: "Meridian Health", asset: "VTS Tower Headquarters", space: "Suite 1800", gapDays: 6, a: { created: "Sep 2",  stage: "Lease Out" }, b: { created: "Sep 8",  stage: "Touring" } },
  { id: "p2", tenant: "Hogan Lovells",   asset: "VTS Tower Headquarters", space: "Suite 2400", gapDays: 2, a: { created: "Oct 14", stage: "Proposal" },  b: { created: "Oct 16", stage: "Inquiry" } },
  { id: "p3", tenant: "Verizon",         asset: "Empire State Building",  space: "Suite 2700", gapDays: 4, a: { created: "Aug 19", stage: "Proposal" },  b: { created: "Aug 23", stage: "Inquiry" } },
  { id: "p4", tenant: "Aon plc",         asset: "Willis Tower",           space: "Fls. 42 to 44", gapDays: 1, a: { created: "Sep 30", stage: "Proposal" }, b: { created: "Oct 1", stage: "Proposal" } },
  { id: "p5", tenant: "Rapid7",          asset: "200 Berkeley Street",    space: "Suite 600",  gapDays: 9, a: { created: "Jul 7",  stage: "LOI" },       b: { created: "Jul 16", stage: "Inquiry" } },
]

interface ExpiredLease { id: string; tenant: string; asset: string; space: string; expired: string }

const EXPIRED_LEASES: ExpiredLease[] = [
  { id: "l1", tenant: "Brightcove", asset: "200 Berkeley Street",  space: "Suite 400",  expired: "Sep 30" },
  { id: "l2", tenant: "Equifax",    asset: "One Peachtree Center", space: "Fls. 14 to 15", expired: "Oct 15" },
  { id: "l3", tenant: "WeWork",     asset: "Transamerica Pyramid", space: "Fls. 10 to 12", expired: "Nov 1" },
]

function formatIdle(days: number) {
  return `${Math.floor(days / 30)} months`
}

type Group = "stale" | "duplicates" | "leases"

export function DealHygieneCard({ deals, className }: { deals: Deal[]; className?: string }) {
  const assetNames = React.useMemo(() => new Set(deals.map(d => d.asset)), [deals])
  const multiAsset = assetNames.size > 1

  const [group, setGroup] = React.useState<Group>("stale")
  const [selected, setSelected] = React.useState<StaleItem[]>([])
  const [kept, setKept] = React.useState<string[]>([])
  const [closed, setClosed] = React.useState<string[]>([])
  const [massEditOpen, setMassEditOpen] = React.useState(false)
  const [pairs, setPairs] = React.useState<Record<string, string>>({})
  const [leases, setLeases] = React.useState<Record<string, string>>({})
  const stale = React.useMemo(() => STALE_ITEMS.filter(s => assetNames.has(s.asset)).sort((a, b) => b.idleDays - a.idleDays), [assetNames])
  const dupes = React.useMemo(() => DUPLICATES.filter(p => assetNames.has(p.asset)), [assetNames])
  const expired = React.useMemo(() => EXPIRED_LEASES.filter(l => assetNames.has(l.asset)), [assetNames])

  const staleOpen = React.useMemo(() => stale.filter(s => !kept.includes(s.id) && !closed.includes(s.id)), [stale, kept, closed])
  const dupesOpen = dupes.filter(p => !pairs[p.id])
  const leasesOpen = expired.filter(l => !leases[l.id])
  const counts: Record<Group, number> = { stale: staleOpen.length, duplicates: dupesOpen.length, leases: leasesOpen.length }

  const staleColumns = React.useMemo<ColumnDef<StaleItem, unknown>[]>(() => [
    {
      accessorKey: "tenant",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Deal" />,
      cell: ({ row }) => <DealCell tenant={row.original.tenant} detail={row.original.asset} />,
    },
    {
      accessorKey: "stage",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Stage" />,
      cell: ({ row }) => <span className="text-sm">{row.original.stage}</span>,
    },
    {
      accessorKey: "idleDays",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Idle" className="justify-end" />,
      cell: ({ row }) => <p className={cn(num, "text-right")}>{formatIdle(row.original.idleDays)}</p>,
    },
    {
      id: "actions",
      header: () => null,
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setKept(prev => [...prev, row.original.id])}>Keep</Button>
        </div>
      ),
    },
  ], [multiAsset])

  const dupeColumns = React.useMemo<ColumnDef<DuplicatePair, unknown>[]>(() => [
    {
      accessorKey: "tenant",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Deal" />,
      cell: ({ row }) => <DealCell tenant={row.original.tenant} detail={row.original.asset} />,
    },
    {
      accessorKey: "space",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Space" />,
      cell: ({ row }) => <span className="text-sm">{row.original.space}</span>,
    },
    {
      accessorKey: "gapDays",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Created apart" className="justify-end" />,
      cell: ({ row }) => <p className={cn(num, "text-right")}>{row.original.gapDays} days</p>,
    },
    {
      id: "actions",
      header: () => null,
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => {
        const pair = row.original
        const done = pairs[pair.id]
        if (done) {
          return (
            <div className="flex items-center justify-end gap-1">
              <Badge variant="secondary" className="text-xs">{done}</Badge>
              <Button variant="ghost" size="icon" className="size-7" aria-label="Undo" onClick={() => setPairs(p => { const n = { ...p }; delete n[pair.id]; return n })}>
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          )
        }
        return (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {[pair.a, pair.b].map((d, i) => (
              <Button key={i} variant="outline" size="sm" className="h-7 text-xs" onClick={() => setPairs(p => ({ ...p, [pair.id]: `Kept ${d.created}` }))}>
                Keep {d.created} ({d.stage})
              </Button>
            ))}
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setPairs(p => ({ ...p, [pair.id]: "Not a duplicate" }))}>Not a duplicate</Button>
          </div>
        )
      },
    },
  ], [pairs])

  const leaseColumns = React.useMemo<ColumnDef<ExpiredLease, unknown>[]>(() => [
    {
      accessorKey: "tenant",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Lease" />,
      cell: ({ row }) => <DealCell tenant={row.original.tenant} detail={row.original.asset} />,
    },
    {
      accessorKey: "space",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Space" />,
      cell: ({ row }) => <span className="text-sm">{row.original.space}</span>,
    },
    {
      accessorKey: "expired",
      header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Expired" className="justify-end" />,
      cell: ({ row }) => <p className={cn(num, "text-right")}>{row.original.expired}</p>,
    },
    {
      id: "actions",
      header: () => null,
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => {
        const l = row.original
        if (leases[l.id]) {
          return (
            <div className="flex items-center justify-end gap-1">
              <Badge variant="secondary" className="text-xs capitalize">{leases[l.id]}</Badge>
              <Button variant="ghost" size="icon" className="size-7" aria-label="Undo" onClick={() => setLeases(p => { const n = { ...p }; delete n[l.id]; return n })}>
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          )
        }
        return (
          <div className="flex justify-end">
            <ToggleGroup type="single" spacing={0} value="" onValueChange={v => { if (v && !Array.isArray(v)) setLeases(p => ({ ...p, [l.id]: v })) }}>
              {["holdover", "renewed", "vacated"].map(v => (
                <ToggleGroupItem key={v} value={v} variant="outline" className="capitalize">{v}</ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        )
      },
    },
  ], [leases])

  const undoCount = kept.length + closed.length
  const oldest = staleOpen[0]
  const resolved = kept.length + closed.length + Object.keys(pairs).length + Object.keys(leases).length
  const hygieneKpis: CardKpi[] = [
    { label: "Duplicate pairs", value: String(dupesOpen.length), sub: "Same tenant and space" },
    { label: "Oldest idle deal", value: oldest ? formatIdle(oldest.idleDays) : "None", sub: oldest?.tenant },
    { label: "Open deals idle 180+ days", value: "73%", sub: "Down from 76% last month" },
    { label: "Resolved", value: String(resolved), sub: "Kept, closed or merged" },
  ]

  return (
    <AgentCardShell
      className={className}
      agent="Deal Hygiene"
      lastRun="Sunday, 9:00 PM"
      manageLabel="Manage Deal Hygiene"
      kpis={hygieneKpis}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup type="single" spacing={0} className="flex-wrap" value={group} onValueChange={v => { if (v && !Array.isArray(v)) { setGroup(v as Group) } }}>
          {([["stale", "Idle 180+"], ["duplicates", "Duplicates"], ["leases", "Leases"]] as const).map(([id, label]) => (
            <ToggleGroupItem key={id} value={id} variant="outline" className="gap-1.5">
              {label}
              <Badge variant="secondary" className={cn("tabular-nums", group === id && "bg-primary-foreground/20 text-primary-foreground")}>{counts[id]}</Badge>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        {group === "stale" && (
          <div className="flex items-center gap-2">
            {undoCount > 0 && (
              <Button variant="ghost" size="icon" className="size-7" aria-label={`Undo ${undoCount}`} onClick={() => { setKept([]); setClosed([]); setSelected([]) }}>
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
            )}
            <Button size="sm" className="h-7 text-xs" disabled={selected.length === 0} onClick={() => setMassEditOpen(true)}>
              {selected.length ? `Close ${selected.length}` : "Close selected"}
            </Button>
          </div>
        )}
      </div>

      {group === "stale" && (
        <>
          <DataTable
            key={`${kept.length}-${closed.length}`}
            columns={staleColumns}
            data={staleOpen}
            initialSorting={[{ id: "idleDays", desc: true }]}
            enableRowSelection
            onRowSelectionChange={rows => setSelected(rows.map(r => r.original))}
            enableGlobalFilter={false}
            enableColumnVisibility={false}
            enableColumnFilters={false}
            enablePagination={staleOpen.length > PAGE}
            pageSize={PAGE}
            pageSizeOptions={[5, 10, 25]}
            emptyMessage="Nothing left to clean up."
          />
        </>
      )}

      {group === "duplicates" && (
        <>
          <DataTable
            columns={dupeColumns}
            data={dupes}
            enableGlobalFilter={false}
            enableColumnVisibility={false}
            enableColumnFilters={false}
            enablePagination={false}
            emptyMessage="No likely duplicates."
          />
          {dupes.length > 0 && <p className="text-xs text-muted-foreground">The deal you don't keep closes as Duplicate Deal through mass edit.</p>}
        </>
      )}

      {group === "leases" && (
        <>
          <DataTable
            columns={leaseColumns}
            data={expired}
            enableGlobalFilter={false}
            enableColumnVisibility={false}
            enableColumnFilters={false}
            enablePagination={false}
            emptyMessage="No expired leases still marked active."
          />
          {expired.length > 0 && <p className="text-xs text-muted-foreground">Marking a status opens the lease so you can change it there.</p>}
        </>
      )}

      <Dialog open={massEditOpen} onOpenChange={setMassEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Deal mass edit</DialogTitle>
            <DialogDescription>Prefilled by Deal Hygiene. Nothing changes until you confirm.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 text-sm">
            <div className="grid grid-cols-[96px_1fr] gap-y-2">
              <span className="text-muted-foreground">Stage</span><span className="text-foreground">Dead</span>
              <span className="text-muted-foreground">Reason</span><span className="text-foreground">No activity for 180+ days</span>
            </div>
            <div className="rounded-lg border border-border/60">
              {selected.map(s => (
                <div key={s.id} className="flex justify-between border-b border-border/60 px-3 py-2 last:border-b-0">
                  <span className="text-foreground">{s.tenant}</span>
                  <span className="text-xs text-muted-foreground">{s.stage}</span>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMassEditOpen(false)}>Cancel</Button>
            <Button onClick={() => { setClosed(prev => [...prev, ...selected.map(s => s.id)]); setSelected([]); setMassEditOpen(false) }}>
              Close {selected.length} {selected.length === 1 ? "deal" : "deals"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AgentCardShell>
  )
}
