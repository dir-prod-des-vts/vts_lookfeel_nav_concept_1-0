import * as React from "react"
import { ADDITIONAL_CRITICAL_DATES } from "@/lib/critical-dates-new"
import { getDealFirm, useDealFirms } from "@/lib/deal-firms"
import { getThresholds, vacancyLimits, vacancyReason } from "@/lib/thresholds"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useAllValidUntil, validityState } from "@/lib/proposal-flags"
import { cn, cardBase } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge, type BadgeTone } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Progress } from "@/components/ui/progress"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { AgentBtn } from "@/components/agent-btn"
import { TenantAvatar, type Deal } from "@/components/deals-page"
import { daysSince } from "@/components/deals-table"
import { LEASES, type Lease } from "@/components/leases-page"
import { SPACES, type Space } from "@/components/spaces-page"
import { REQUIREMENTS, STATUS_OPTIONS } from "@/components/requirements-page"
import { dealMeta } from "@/lib/deals-meta"
import { fmtSf } from "@/lib/asset-kpis"
import { fmtDate } from "@/lib/abstract-data"
import { ASSETS, ASSET_KPIS } from "@/App"
import { buildStallRows, STALE_ITEMS, DUPLICATES, EXPIRED_LEASES } from "@/components/pipeline-review-cards"
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, SortableHead, useSortState, type SortDir } from "@/components/sortable-table"
import { ChevronsDown, Copy, FileCheck2, MessageSquare, Sparkle, Timer, UserRoundSearch, Archive } from "lucide-react"

// Overview cards for the persona views. Each one reads the same deals, leases and spaces as the list pages,
// shows a short summary, then the few rows that need action. Rows and buttons open the matching page with
// the filters already set, so the overview connects to the detail.

export interface PersonaNav {
  open: (page: string, filters?: Record<string, string[]>) => void
  deal: (deal: Deal, tab?: string) => void
  lease: (lease: Lease) => void
  space: (space: Space) => void
}

export interface PersonaCardProps {
  deals: Deal[]
  /** The assets in view. Null means every asset. */
  assetNames: Set<string> | null
  nav: PersonaNav
  className?: string
}

const isOpen = (d: Deal) => d.status !== "executed" && d.stage !== "Executed"
const EARLY = ["Inquiry", "Touring"]

function inScope<T extends { asset: string }>(rows: T[], names: Set<string> | null) {
  return names ? rows.filter(r => names.has(r.asset)) : rows
}
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const money = (n: number) => n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n / 1e3)}K`

// ── Shared pieces ──────────────────────────────────────────────────────────────

interface Stat { label: string; value: string }

const VISIBLE_ROWS = 5

/** Rows past the visible five scroll inside the card. */
function useShown<T>(list: T[]) {
  return { shown: list, scroll: list.length > VISIBLE_ROWS }
}

/** Five rows show at a time. Longer lists scroll, with a hint underneath. */
function ScrollRows({ scroll, children }: { scroll?: boolean; children: React.ReactNode }) {
  const [atEnd, setAtEnd] = React.useState(false)
  if (!scroll) return <div className="flex flex-col">{children}</div>
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <div className="relative min-h-[19rem] flex-1">
        <div
          className={cn("absolute inset-0 flex flex-col overflow-x-hidden pr-2", "overflow-y-auto")}
          onScroll={e => setAtEnd(e.currentTarget.scrollTop + e.currentTarget.clientHeight >= e.currentTarget.scrollHeight - 4)}
        >
          {children}
        </div>
      </div>
      <p className="flex h-7 items-center justify-center gap-1 text-xs text-muted-foreground">
        <ChevronsDown className={cn("h-3 w-3", atEnd && "rotate-180")} />
        {atEnd ? "End of list" : "Scroll for more"}
      </p>
    </div>
  )
}

function ActionCard({ eyebrow, title, action, onAction, stats, lead, tabs, scroll, className, children }: {
  eyebrow: string
  title: string
  action?: string
  onAction?: () => void
  stats: Stat[]
  lead?: React.ReactNode
  tabs?: React.ReactNode
  scroll?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn(cardBase, "flex min-w-0 flex-col gap-4", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <p className="eyebrow mb-1 text-xs text-muted-foreground">{eyebrow}</p>
          <h2 className="text-xl font-semibold text-foreground">{title}</h2>
        </div>
        {action && <Button variant="outline" size="sm" className="shrink-0" onClick={onAction}>{action}</Button>}
      </div>

      {lead}
      {tabs}
      {stats.length > 0 && (
        <div className="flex divide-x divide-border/60 overflow-hidden rounded-lg border border-border">
          {stats.map(s => (
            <div key={s.label} className="min-w-0 flex-1 basis-0 px-3 py-2 text-center">
              <p className="text-lg font-semibold tabular-nums leading-none text-foreground">{s.value}</p>
              <p className="mt-1.5 truncate text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      <ScrollRows scroll={scroll}>{children}</ScrollRows>
    </div>
  )
}

interface Col<T> {
  key: string
  label: string
  right?: boolean
  /** What the column sorts by. */
  value: (r: T) => string | number
  cell: (r: T) => React.ReactNode
}

/** The same sortable table as Critical dates and Deal actions: eyebrow headers with sort arrows, tenant first, an Ask VTS button last. */
function DataTable<T>({ rows, cols, sort, dir = "asc", rowKey, entity, label, onRow, empty }: {
  rows: T[]
  cols: Col<T>[]
  sort: string
  dir?: SortDir
  rowKey: (r: T) => string
  entity: string
  label: (r: T) => string
  onRow: (r: T) => void
  empty: string
}) {
  const { sortKey, sortDir, handleSort } = useSortState<string>(sort, dir)
  if (rows.length === 0) return <Empty>{empty}</Empty>
  const col = cols.find(c => c.key === sortKey) ?? cols[0]
  const sorted = [...rows].sort((a, b) => {
    let av = col.value(a)
    let bv = col.value(b)
    if (typeof av === "string") av = av.toLowerCase()
    if (typeof bv === "string") bv = bv.toLowerCase()
    const cmp = av < bv ? -1 : av > bv ? 1 : 0
    return sortDir === "asc" ? cmp : -cmp
  })
  return (
    <Table className="border-collapse">
      <TableHeader>
        <TableRow className="border-b border-border/60 hover:bg-transparent">
          {cols.map((c, i) => (
            <SortableHead key={c.key} col={c.key} sortKey={sortKey} sortDir={sortDir} onSort={handleSort} right={c.right} className={i > 0 ? "pl-3" : undefined}>{c.label}</SortableHead>
          ))}
          <TableHead className="w-8 pb-2 pt-0 pl-2" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((r, i) => (
          <TableRow key={rowKey(r)} className={cn("cursor-pointer transition-colors hover:bg-muted/40", i > 0 ? "border-t border-border/40" : "border-0")} onClick={() => onRow(r)}>
            {cols.map((c, j) => (
              <TableCell key={c.key} className={cn("py-2.5 text-sm", j === 0 ? "w-full max-w-0" : "pl-3 whitespace-nowrap", c.right && "text-right", j > 0 && "text-muted-foreground")}>{c.cell(r)}</TableCell>
            ))}
            <TableCell className="py-2.5 pl-2 text-right" onClick={e => e.stopPropagation()}>
              <AgentBtn entity={entity} label={`What should I do next on ${label(r)}?`} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/** Tenant name beside its logo, as in the other tables. */
function TenantCell({ name, sub }: { name: string; sub?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <TenantAvatar name={name} />
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-foreground">{name}</span>
        {sub && <span className="truncate text-xs text-muted-foreground">{sub}</span>}
      </div>
    </div>
  )
}

const STAGE_ORDER = ["Inquiry", "Touring", "Proposal", "LOI", "Legal", "Lease Out", "Executed"]
const stageRank = (s: string) => STAGE_ORDER.indexOf(s)




function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>
}

function Tabs({ value, onChange, items }: { value: string; onChange: (v: string) => void; items: { label: string; value: string; count?: number }[] }) {
  return (
    <ToggleGroup type="single" value={value} onValueChange={v => { if (v) onChange(v as string) }} className={cn(FILTER_TAB_GROUP_CLS, "w-full")}>
      {items.map(t => <ToggleGroupItem key={t.value} value={t.value} size="sm" className={cn(FILTER_TAB_ITEM_CLS, "min-w-0 flex-1 px-2")}>{t.count != null ? `${t.label} (${t.count})` : t.label}</ToggleGroupItem>)}
    </ToggleGroup>
  )
}

const multi = (names: Set<string> | null, rows: { asset: string }[]) => (names ? names.size : new Set(rows.map(r => r.asset)).size) > 1

// ── Approvals waiting on me ────────────────────────────────────────────────────

export function ApprovalsCard({ deals, nav, className }: PersonaCardProps) {
  const pending = React.useMemo(() => deals.filter(isOpen)
    .map(d => ({ d, approval: dealMeta(d).approval }))
    .filter(x => x.approval === "Your approval" || x.approval === "In approval")
    .sort((a, b) => (a.approval === "Your approval" ? 0 : 1) - (b.approval === "Your approval" ? 0 : 1) || daysSince(b.d.lastUpdated) - daysSince(a.d.lastUpdated)), [deals])
  const [scope, setScope] = React.useState("mine")
  const mine = pending.filter(x => x.approval === "Your approval")
  const others = pending.filter(x => x.approval !== "Your approval")
  const rows = scope === "mine" ? mine : others
  const list = useShown(rows)
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow="Needs your approval" title="Approvals" action="View approvals" onAction={() => nav.open("deals", { approval: [scope === "mine" ? "Your approval" : "In approval"] })}
      stats={[]}
      tabs={<Tabs value={scope} onChange={setScope} items={[{ label: "Your approval", value: "mine", count: mine.length }, { label: "In approval", value: "others", count: others.length }]} />}>
      <DataTable rows={list.shown} sort="approval" rowKey={x => x.d.id} entity="Deal" label={x => x.d.tenant} onRow={x => nav.deal(x.d)} empty="No deals are waiting on approval."
        cols={[
          { key: "tenant", label: "Tenant", value: x => x.d.tenant, cell: x => <TenantCell name={x.d.tenant} sub={x.d.dealType} /> },
          { key: "stage", label: "Stage", value: x => stageRank(x.d.stage), cell: x => <Badge variant="secondary">{x.d.stage}</Badge> },
          { key: "ner", label: "NER", right: true, value: x => x.d.ner, cell: x => (x.d.ner ? `$${x.d.ner.toFixed(2)}` : "–") },
          { key: "approval", label: "Approval", value: x => (x.approval === "Your approval" ? 0 : 100000) - daysSince(x.d.lastUpdated), cell: x => (x.approval === "Your approval" ? <Badge variant="destructive" className="tabular-nums">Your approval</Badge> : <Badge variant="secondary">In approval</Badge>) },
        ]} />
    </ActionCard>
  )
}

// ── Idle deals ─────────────────────────────────────────────────────────────────

export function IdleDealsCard({ deals, nav, className }: PersonaCardProps) {
  const idle = React.useMemo(() => deals.filter(isOpen).map(d => ({ d, days: daysSince(d.lastUpdated) })).filter(x => x.days >= getThresholds().idleDealDays)
    .sort((a, b) => (EARLY.includes(b.d.stage) ? 1 : 0) - (EARLY.includes(a.d.stage) ? 1 : 0) || b.days - a.days), [deals])
  const [scope, setScope] = React.useState("all")
  const early = idle.filter(x => EARLY.includes(x.d.stage)).length
  const late = idle.filter(x => ["LOI", "Legal", "Lease Out"].includes(x.d.stage)).length
  const rows = scope === "early" ? idle.filter(x => EARLY.includes(x.d.stage)) : scope === "late" ? idle.filter(x => ["LOI", "Legal", "Lease Out"].includes(x.d.stage)) : idle
  const showAsset = multi(null, deals)
  const list = useShown(rows)
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow={`No update in ${getThresholds().idleDealDays}+ days`} title="Idle deals" action="View idle deals" onAction={() => nav.open("deals", { inactivity: ["14"] })}
      stats={[]}
      tabs={<Tabs value={scope} onChange={setScope} items={[{ label: "All", value: "all", count: idle.length }, { label: "Inquiry and touring", value: "early", count: early }, { label: "LOI and later", value: "late", count: late }]} />}>
      <DataTable rows={list.shown} sort="idle" dir="desc" rowKey={x => x.d.id} entity="Deal" label={x => x.d.tenant} onRow={x => nav.deal(x.d)} empty={`Every open deal has been updated in the last ${getThresholds().idleDealDays} days.`}
        cols={[
          { key: "tenant", label: "Tenant", value: x => x.d.tenant, cell: x => <TenantCell name={x.d.tenant} sub={x.d.dealType} /> },
          { key: "stage", label: "Stage", value: x => stageRank(x.d.stage), cell: x => <Badge variant="secondary">{x.d.stage}</Badge> },
          { key: "where", label: showAsset ? "Asset" : "Space", value: x => (showAsset ? x.d.asset : x.d.space || x.d.floor || ""), cell: x => (showAsset ? x.d.asset : x.d.space || x.d.floor || "–") },
          { key: "idle", label: "Idle", right: true, value: x => x.days, cell: x => <Badge variant={x.days >= 30 ? "destructive" : "warning"} className="tabular-nums">{x.days} days</Badge> },
        ]} />
    </ActionCard>
  )
}

// ── Leases rolling ─────────────────────────────────────────────────────────────

/** Remaining term in months. The Leases page filter reads "within N months", so each bucket opens it at its upper bound. */
const EXPIRY_BUCKETS = [
  { value: "lt6", label: "< 6 mo", test: (m: number) => m < 6, expiry: "6" },
  { value: "6to12", label: "6 - 12 mo", test: (m: number) => m >= 6 && m < 12, expiry: "12" },
  { value: "12to18", label: "12 - 18 mo", test: (m: number) => m >= 12 && m <= 18, expiry: "18" },
  { value: "gt18", label: "> 18 mo", test: (m: number) => m > 18, expiry: "" },
]

export function RollingLeasesCard({ deals, assetNames, nav, className }: PersonaCardProps) {
  const [window, setWindow] = React.useState("lt6")
  const all = React.useMemo(() => inScope(LEASES, assetNames).filter(l => l.leaseStatus === "In Place" && l.remaining >= 0), [assetNames])
  const bucket = EXPIRY_BUCKETS.find(b => b.value === window) ?? EXPIRY_BUCKETS[0]
  const rolling = React.useMemo(() => all.filter(l => bucket.test(l.remaining)).sort((a, b) => a.remaining - b.remaining || b.sf - a.sf), [all, bucket])
  const sf = rolling.reduce((s, l) => s + l.sf, 0)
  const rent = rolling.reduce((s, l) => s + l.annualRent, 0)
  // A lease is covered when an open deal for the same tenant and asset exists. Renewals come first.
  const dealFor = React.useMemo(() => {
    const m = new Map<string, Deal>()
    deals.filter(isOpen).sort((a, b) => (a.dealType === "Renewal" ? 0 : 1) - (b.dealType === "Renewal" ? 0 : 1)).forEach(d => { const k = `${d.tenant}|${d.asset}`; if (!m.has(k)) m.set(k, d) })
    return m
  }, [deals])
  const open = rolling.filter(l => !dealFor.has(`${l.tenant}|${l.asset}`)).length
  const showAsset = multi(assetNames, all)
  const list = useShown(rolling)
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow="Lease expiry" title="Rolling leases" action="View leases" onAction={() => nav.open("leases", { leaseStatus: ["In Place"], ...(bucket.expiry ? { expiry: [bucket.expiry] } : {}) })}
      stats={[
        { label: `leases, ${fmtSf(sf)}`, value: String(rolling.length) },
        { label: "annual rent", value: money(rent) },
        { label: "without a deal", value: String(open) },
      ]}
      tabs={<Tabs value={window} onChange={setWindow} items={EXPIRY_BUCKETS.map(b => ({ label: b.label, value: b.value, count: all.filter(l => b.test(l.remaining)).length }))} />}>
      <DataTable rows={list.shown} sort="time" rowKey={l => l.id} entity="Lease" label={l => l.tenant} onRow={l => { const deal = dealFor.get(`${l.tenant}|${l.asset}`); if (deal) nav.deal(deal); else nav.lease(l) }} empty="No leases roll in this window."
        cols={[
          { key: "tenant", label: "Tenant", value: l => l.tenant, cell: l => <TenantCell name={l.tenant} /> },
          { key: "where", label: showAsset ? "Asset" : "Suite", value: l => (showAsset ? l.asset : l.suite), cell: l => (showAsset ? l.asset : l.suite) },
          { key: "time", label: "Time", right: true, value: l => l.remaining, cell: l => <Badge variant={l.remaining <= 6 ? "destructive" : l.remaining <= 12 ? "warning" : "info"} className="tabular-nums">{l.remaining} mo</Badge> },
          { key: "deal", label: "Renewing", value: l => (dealFor.has(`${l.tenant}|${l.asset}`) ? 1 : 0), cell: l => (dealFor.has(`${l.tenant}|${l.asset}`) ? <Badge variant="secondary">Yes</Badge> : <Badge variant="neutral">No</Badge>) },
        ]} />
    </ActionCard>
  )
}

// ── Pipeline: deals in each stage, with approvals and leases out ───────────────

export function PipelineByStageCard({ deals, nav, className }: PersonaCardProps) {
  const open = React.useMemo(() => deals.filter(isOpen), [deals])
  const rows = React.useMemo(() => STAGE_ORDER.filter(st => st !== "Executed").map(st => {
    const inStage = open.filter(d => d.stage === st)
    return { stage: st, n: inStage.length, sf: inStage.reduce((t, d) => t + (d.sf ?? 0), 0) }
  }), [open])
  const inApproval = open.filter(d => ["Your approval", "In approval"].includes(dealMeta(d).approval)).length
  const leasesOut = open.filter(d => d.stage === "Lease Out").length
  return (
    <ActionCard className={className} eyebrow="Leasing activity" title="Pipeline by stage" action="View deals" onAction={() => nav.open("deals", {})}
      stats={[
        { label: "open deals", value: String(open.length) },
        { label: "in approval", value: String(inApproval) },
        { label: "leases out", value: String(leasesOut) },
      ]}>
      <DataTable rows={rows} sort="stage" rowKey={r => r.stage} entity="Stage" label={r => r.stage} onRow={r => nav.open("deals", { stage: [r.stage] })} empty="No open deals."
        cols={[
          { key: "stage", label: "Stage", value: r => stageRank(r.stage), cell: r => <Badge variant="secondary">{r.stage}</Badge> },
          { key: "n", label: "Deals", right: true, value: r => r.n, cell: r => String(r.n) },
          { key: "sf", label: "Size", right: true, value: r => r.sf, cell: r => fmtSf(r.sf) },
        ]} />
    </ActionCard>
  )
}

// ── My actions: what needs you today, across every building ───────────────────

export function MyActionsCard({ deals, nav, className }: PersonaCardProps) {
  const validity = useAllValidUntil()
  const items = React.useMemo(() => {
    const now = Date.now(), day = 86_400_000
    const approvals = deals.filter(isOpen).filter(d => dealMeta(d).approval === "Your approval").map(d => ({ id: `a-${d.id}`, kind: "Approval", what: `${d.tenant}, ${d.stage}`, where: d.asset, rank: 0, open: () => nav.deal(d) }))
    const idle = deals.filter(isOpen).filter(d => daysSince(d.lastUpdated) >= getThresholds().idleDealDays).map(d => ({ id: `i-${d.id}`, kind: "Idle deal", what: `${d.tenant}, ${daysSince(d.lastUpdated)} days without an update`, where: d.asset, rank: 2, open: () => nav.deal(d) }))
    const notices = ADDITIONAL_CRITICAL_DATES.filter(c => c.dateType !== "Expiring" && new Date(c.date).getTime() >= now && new Date(c.date).getTime() <= now + 30 * day).map(c => ({ id: `n-${c.id}`, kind: "Notice date", what: `${c.tenant}, ${c.suite}`, where: c.asset, rank: 1, open: () => nav.open("critical-dates") }))
    const expiring = validity.filter(v => validityState(v.date) !== "ok").flatMap(v => {
      const d = deals.find(x => x.id === v.dealId)
      return d ? [{ id: `e-${v.dealId}-${v.label}`, kind: "Expiring proposal", what: `${d.tenant}, ${v.label} ${validityState(v.date) === "expired" ? "expired" : "expires"} ${fmtDate(v.date)}`, where: d.asset, rank: 0, open: () => nav.deal(d) }] : []
    })
    return [...approvals, ...expiring, ...notices, ...idle].sort((a, b) => a.rank - b.rank)
  }, [deals, nav, validity])
  const list = useShown(items)
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow="Across every building" title="My actions" action="View reminders" onAction={() => nav.open("reminders")}
      stats={[
        { label: "approvals for you", value: String(items.filter(i => i.kind === "Approval").length) },
        { label: "expiring proposals", value: String(items.filter(i => i.kind === "Expiring proposal").length) },
        { label: "notice dates, 30 days", value: String(items.filter(i => i.kind === "Notice date").length) },
        { label: "idle deals", value: String(items.filter(i => i.kind === "Idle deal").length) },
      ]}>
      <DataTable rows={list.shown} sort="kind" rowKey={i => i.id} entity="Action" label={i => i.what} onRow={i => i.open()} empty="Nothing needs you right now."
        cols={[
          { key: "kind", label: "Type", value: i => i.rank, cell: i => <Badge variant={i.kind === "Approval" || i.kind === "Expiring proposal" ? "destructive" : i.kind === "Notice date" ? "warning" : "info"}>{i.kind}</Badge> },
          { key: "what", label: "Item", value: i => i.what, cell: i => i.what },
          { key: "where", label: "Asset", value: i => i.where, cell: i => i.where },
        ]} />
    </ActionCard>
  )
}

// ── Rent roll: the largest tenants and their share of the building ─────────────

export function TopTenantsCard({ assetNames, nav, className }: PersonaCardProps) {
  const rows = React.useMemo(() => {
    const leases = inScope(LEASES, assetNames).filter(l => l.leaseStatus === "In Place")
    const byTenant = new Map<string, { id: string; tenant: string; sf: number; rent: number; leases: number }>()
    leases.forEach(l => {
      const cur = byTenant.get(l.tenant) ?? { id: l.tenant, tenant: l.tenant, sf: 0, rent: 0, leases: 0 }
      cur.sf += l.sf; cur.rent += l.annualRent; cur.leases += 1
      byTenant.set(l.tenant, cur)
    })
    return [...byTenant.values()].sort((a, b) => b.sf - a.sf)
  }, [assetNames])
  const totalSf = rows.reduce((t, r) => t + r.sf, 0)
  const totalRent = rows.reduce((t, r) => t + r.rent, 0)
  const top5 = rows.slice(0, 5).reduce((t, r) => t + r.sf, 0)
  const list = useShown(rows)
  const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : "0%")
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow="Rent roll" title="Top tenants" action="View leases" onAction={() => nav.open("leases", { leaseStatus: ["In Place"] })}
      stats={[
        { label: "tenants", value: String(rows.length) },
        { label: "annual rent", value: money(totalRent) },
        { label: "top 5 share of sf", value: pct(top5, totalSf) },
      ]}>
      <DataTable rows={list.shown} sort="sf" dir="desc" rowKey={r => r.id} entity="Tenant" label={r => r.tenant} onRow={() => nav.open("leases", { leaseStatus: ["In Place"] })} empty="No tenants in place."
        cols={[
          { key: "tenant", label: "Tenant", value: r => r.tenant, cell: r => <TenantCell name={r.tenant} /> },
          { key: "sf", label: "Size", right: true, value: r => r.sf, cell: r => `${fmtSf(r.sf)}` },
          { key: "pctSf", label: "% of sf", right: true, value: r => r.sf, cell: r => pct(r.sf, totalSf) },
          { key: "pctRent", label: "% of rent", right: true, value: r => r.rent, cell: r => pct(r.rent, totalRent) },
        ]} />
    </ActionCard>
  )
}

// ── Vacancy: occupancy and the spaces behind it ───────────────────────────────

const vacancyTone = (days: number, asset: string): BadgeTone => { const l = vacancyLimits(asset); return days >= l.critical ? "destructive" : days >= l.warn ? "warning" : "info" }

export function LargestVacanciesCard({ assetNames, nav, className }: PersonaCardProps) {
  const [scope, setScope] = React.useState("all")
  const vacant = React.useMemo(() => inScope(SPACES, assetNames).filter(s => s.status === "Available").sort((a, b) => b.sf - a.sf), [assetNames])
  const totals = React.useMemo(() => {
    const ids = ASSETS.filter(a => !assetNames || assetNames.has(a.name)).map(a => a.id)
    const rsf = ids.reduce((n, id) => n + (ASSET_KPIS[id]?.rsfSf ?? 0), 0)
    const vac = ids.reduce((n, id) => n + (ASSET_KPIS[id]?.vacantSf ?? 0), 0)
    return { rsf, vac, pct: rsf > 0 ? Math.round(((rsf - vac) / rsf) * 100) : 0 }
  }, [assetNames])
  const long = vacant.filter(v => v.days >= vacancyLimits(v.asset).warn)
  const big = vacant.filter(v => v.sf >= 10000)
  const rows = scope === "long" ? [...long].sort((a, b) => b.days - a.days) : scope === "big" ? big : vacant
  const avgDays = vacant.length ? Math.round(vacant.reduce((s, v) => s + v.days, 0) / vacant.length) : 0
  const showAsset = multi(assetNames, vacant)
  const list = useShown(rows)
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow="Occupancy" title="Vacancy" action="View spaces" onAction={() => nav.open("spaces", { availability: ["Available"], lifecycle: ["Active"] })}
      lead={
        <div className="flex flex-col gap-2">
          <div className="flex items-end justify-between">
            <p><span className="text-3xl font-medium text-foreground">{totals.pct}%</span><span className="ml-1.5 text-sm text-muted-foreground">occupied</span></p>
            <p className="pb-1 text-xs text-muted-foreground">{100 - totals.pct}% vacant · {avgDays} days on average</p>
          </div>
          <Progress value={totals.pct} />
          <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
            <span>{fmtSf(totals.rsf - totals.vac)} occupied</span>
            <span>{fmtSf(totals.vac)} vacant</span>
          </div>
        </div>
      }
      stats={[]}
      tabs={<Tabs value={scope} onChange={setScope} items={[{ label: "All", value: "all", count: vacant.length }, { label: "Vacant 90+ days", value: "long", count: long.length }, { label: "10K+ sf", value: "big", count: big.length }]} />}>
      <DataTable rows={list.shown} sort="vacant" dir="desc" rowKey={s => s.id} entity="Space" label={s => s.space} onRow={s => nav.space(s)} empty="No vacant spaces."
        cols={[
          { key: "space", label: "Space", value: s => s.space, cell: s => <span className="truncate text-sm font-medium text-foreground">{s.space}</span> },
          { key: "where", label: showAsset ? "Asset" : "Floor", value: s => (showAsset ? s.asset : s.floorNum ?? 0), cell: s => (showAsset ? s.asset : s.floor) },
          { key: "size", label: "Size", right: true, value: s => s.sf, cell: s => fmtSf(s.sf) },
          { key: "vacant", label: "Vacant", right: true, value: s => s.days, cell: s => (<Tooltip><TooltipTrigger render={<span className="cursor-default" />}><Badge variant={vacancyTone(s.days, s.asset)} className="tabular-nums">{s.days} days</Badge></TooltipTrigger><TooltipContent>{vacancyReason(s.asset, s.days) || `${s.days} days on the market, not flagged.`}</TooltipContent></Tooltip>) },
        ]} />
    </ActionCard>
  )
}

// ── Tenants in market ──────────────────────────────────────────────────────────

const IN_MARKET = ["hot", "active", "prospect", "under_offer"]
const reqLabel = (v: string) => STATUS_OPTIONS.find(o => o.value === v)?.label ?? v
const sizeRange = (min: number | null, max: number | null) => (min && max ? `${fmtSf(min)} to ${fmtSf(max)}` : min ? `${fmtSf(min)}+` : max ? `Up to ${fmtSf(max)}` : "Size open")

export function TenantsInMarketCard({ assetNames, nav, className }: PersonaCardProps) {
  const vacant = React.useMemo(() => inScope(SPACES, assetNames).filter(s => s.status === "Available"), [assetNames])
  const rows = React.useMemo(() => REQUIREMENTS.filter(r => IN_MARKET.includes(r.status))
    .map(r => ({ r, fits: vacant.filter(v => (r.sizeMin == null || v.sf >= r.sizeMin) && (r.sizeMax == null || v.sf <= r.sizeMax)).length }))
    .sort((a, b) => (b.r.status === "hot" ? 1 : 0) - (a.r.status === "hot" ? 1 : 0) || b.fits - a.fits), [vacant])
  const [scope, setScope] = React.useState("all")
  const hot = rows.filter(x => x.r.status === "hot").length
  const matched = rows.filter(x => x.fits > 0).length
  const shownRows = scope === "hot" ? rows.filter(x => x.r.status === "hot") : scope === "fit" ? rows.filter(x => x.fits > 0) : rows
  const list = useShown(shownRows)
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow="Tenants in market" title="Requirements" action="View requirements" onAction={() => nav.open("requirements", { status: IN_MARKET })}
      stats={[]}
      tabs={<Tabs value={scope} onChange={setScope} items={[{ label: "All", value: "all", count: rows.length }, { label: "Hot", value: "hot", count: hot }, { label: "With a fit", value: "fit", count: matched }]} />}>
      <DataTable rows={list.shown} sort="fits" dir="desc" rowKey={x => x.r.id} entity="Requirement" label={x => x.r.tenant} onRow={x => nav.open("requirements", { status: [x.r.status] })} empty="No tenants in market."
        cols={[
          { key: "tenant", label: "Tenant", value: x => x.r.tenant, cell: x => <TenantCell name={x.r.tenant} /> },
          { key: "size", label: "Size", right: true, value: x => x.r.sizeMin ?? x.r.sizeMax ?? 0, cell: x => sizeRange(x.r.sizeMin, x.r.sizeMax) },
          { key: "fits", label: "Fits", right: true, value: x => x.fits, cell: x => (x.fits ? plural(x.fits, "space") : "None") },
          { key: "status", label: "Status", value: x => (x.r.status === "hot" ? 0 : 1), cell: x => <Badge variant={x.r.status === "hot" ? "destructive" : "secondary"}>{reqLabel(x.r.status)}</Badge> },
        ]} />
    </ActionCard>
  )
}

// ── Encumbrances to clear ──────────────────────────────────────────────────────

const RIGHTS = ["ROFO", "ROFR", "Expansion Option", "Termination Option", "Contraction Option"]
const RIGHT_SHORT: Record<string, string> = { "Expansion Option": "Expand", "Termination Option": "Terminate", "Contraction Option": "Contract" }
const sig = (s: string) => s.replace(/\D/g, "")

export function EncumbrancesCard({ deals, assetNames, nav, className }: PersonaCardProps) {
  const open = React.useMemo(() => deals.filter(isOpen), [deals])
  const held = React.useMemo(() => inScope(LEASES, assetNames)
    .filter(l => l.leaseStatus === "In Place" && l.options.some(o => RIGHTS.includes(o)))
    .map(l => {
      const rights = l.options.filter(o => RIGHTS.includes(o))
      const blocked = open.find(d => d.asset === l.asset && (sig(d.space) === sig(l.suite) || (d.floor && l.floor && d.floor === l.floor)))
      // The deal whose encumbrances tab explains the right: the one it blocks, else a deal with the same tenant at the asset.
      const deal = blocked ?? deals.find(d => d.asset === l.asset && d.tenant === l.tenant)
      return { l, rights, blocked, deal }
    })
    .sort((a, b) => (b.blocked ? 1 : 0) - (a.blocked ? 1 : 0) || b.rights.length - a.rights.length || a.l.remaining - b.l.remaining), [assetNames, open])
  const [scope, setScope] = React.useState("all")
  const blocking = held.filter(h => h.blocked).length
  const notice = held.filter(h => h.rights.some(r => ["ROFO", "ROFR", "Expansion Option"].includes(r)))
  const rows = scope === "blocking" ? held.filter(h => h.blocked) : scope === "notice" ? notice : held
  const showAsset = multi(assetNames, held.map(h => h.l))
  const list = useShown(rows)
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow="Options and rights" title="Encumbrances to clear" action="View options and rights" onAction={() => nav.open("options-rights")}
      stats={[]}
      tabs={<Tabs value={scope} onChange={setScope} items={[{ label: "All", value: "all", count: held.length }, { label: "Blocking", value: "blocking", count: blocking }, { label: "Notice", value: "notice", count: notice.length }]} />}>
      <DataTable rows={list.shown} sort="status" rowKey={h => h.l.id} entity="Lease" label={h => h.l.tenant} onRow={h => (h.deal ? nav.deal(h.deal, "encumbrances") : nav.lease(h.l))} empty="No rights need clearing."
        cols={[
          { key: "tenant", label: "Tenant", value: h => h.l.tenant, cell: h => <TenantCell name={h.l.tenant} /> },
          { key: "where", label: showAsset ? "Asset" : "Suite", value: h => (showAsset ? h.l.asset : h.l.suite), cell: h => (showAsset ? h.l.asset : h.l.suite) },
          { key: "option", label: "Option", value: h => h.rights[0], cell: h => (RIGHT_SHORT[h.rights[0]] ?? h.rights[0]) + (h.rights.length > 1 ? ` +${h.rights.length - 1}` : "") },
          { key: "status", label: "Status", value: h => (h.blocked ? 0 : 1) * 10 - h.rights.length, cell: h => (h.blocked ? <Badge variant="destructive" className="tabular-nums">Blocking</Badge> : <Badge variant="outline">{plural(h.rights.length, "option")}</Badge>) },
        ]} />
    </ActionCard>
  )
}

// ── Move-ins and move-outs: what the property team has to prepare for ─────────

const MOVE_STAGES = ["Legal", "Lease Out", "Executed"]

export function MoveInsOutsCard({ deals, assetNames, nav, className }: PersonaCardProps) {
  const [side, setSide] = React.useState("in")
  // New and expansion deals that are past the offer, so the space is spoken for and needs readying.
  const ins = React.useMemo(() => inScope(deals, assetNames).filter(d => d.dealType !== "Renewal" && MOVE_STAGES.includes(d.stage) && d.stage !== "Executed" && d.status !== "executed")
    .sort((a, b) => MOVE_STAGES.indexOf(b.stage) - MOVE_STAGES.indexOf(a.stage) || b.sf - a.sf), [deals, assetNames])
  // Leases whose tenant is not renewing, soonest first.
  const outs = React.useMemo(() => inScope(LEASES, assetNames).filter(l => l.leaseStatus === "In Place" && l.renewalStatus === "Not renewing").sort((a, b) => a.remaining - b.remaining), [assetNames])
  const inSf = ins.reduce((n, d) => n + d.sf, 0)
  const outSf = outs.reduce((n, l) => n + l.sf, 0)
  const showAsset = multi(assetNames, [...ins, ...outs])
  return (
    <ActionCard className={className} scroll={(side === "in" ? ins : outs).length > VISIBLE_ROWS} eyebrow="Property operations" title="Move-ins and move-outs"
      action={side === "in" ? "View deals" : "View leases"}
      onAction={() => (side === "in" ? nav.open("deals", { stage: ["Legal", "Lease Out"] }) : nav.open("leases", { leaseStatus: ["In Place"] }))}
      stats={side === "in"
        ? [{ label: "tenants moving in", value: String(ins.length) }, { label: "to ready", value: fmtSf(inSf) }]
        : [{ label: "tenants leaving", value: String(outs.length) }, { label: "to turn over", value: fmtSf(outSf) }]}
      tabs={<Tabs value={side} onChange={setSide} items={[{ label: "Move-ins", value: "in", count: ins.length }, { label: "Move-outs", value: "out", count: outs.length }]} />}>
      {side === "in" ? (
        <DataTable rows={ins} sort="stage" dir="desc" rowKey={d => d.id} entity="Deal" label={d => d.tenant} onRow={d => nav.deal(d)} empty="No tenants are close to moving in."
          cols={[
            { key: "tenant", label: "Tenant", value: d => d.tenant, cell: d => <TenantCell name={d.tenant} /> },
            { key: "where", label: showAsset ? "Asset" : "Space", value: d => (showAsset ? d.asset : d.space || d.floor), cell: d => (showAsset ? d.asset : d.space || d.floor || "TBD") },
            { key: "sf", label: "Size", right: true, value: d => d.sf, cell: d => fmtSf(d.sf) },
            { key: "stage", label: "Stage", value: d => MOVE_STAGES.indexOf(d.stage), cell: d => <Badge variant="secondary">{d.stage}</Badge> },
          ]} />
      ) : (
        <DataTable rows={outs} sort="time" rowKey={l => l.id} entity="Lease" label={l => l.tenant} onRow={l => nav.lease(l)} empty="No tenants are leaving."
          cols={[
            { key: "tenant", label: "Tenant", value: l => l.tenant, cell: l => <TenantCell name={l.tenant} /> },
            { key: "where", label: showAsset ? "Asset" : "Suite", value: l => (showAsset ? l.asset : l.suite), cell: l => (showAsset ? l.asset : l.suite) },
            { key: "out", label: "Expires", value: l => l.remaining, cell: l => fmtDate(l.lxd) },
            { key: "time", label: "Time", right: true, value: l => l.remaining, cell: l => <Badge variant={l.remaining <= 6 ? "destructive" : l.remaining <= 12 ? "warning" : "info"} className="tabular-nums">{l.remaining} mo</Badge> },
          ]} />
      )}
    </ActionCard>
  )
}

// ── Tenant coordination ────────────────────────────────────────────────────────

export function TenantCoordinationCard({ deals, assetNames, nav, className }: PersonaCardProps) {
  // Buildout and move-in planning starts from the deal. These are the new and expansion deals close enough to need it.
  const rows = React.useMemo(() => inScope(deals, assetNames).filter(d => d.dealType !== "Renewal" && MOVE_STAGES.includes(d.stage))
    .sort((a, b) => MOVE_STAGES.indexOf(b.stage) - MOVE_STAGES.indexOf(a.stage) || b.sf - a.sf), [deals, assetNames])
  const list = useShown(rows)
  const sf = rows.reduce((n, d) => n + d.sf, 0)
  const showAsset = multi(assetNames, rows)
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow="Property operations" title="Tenant coordination" action="View deals"
      onAction={() => nav.open("deals", { stage: ["Legal", "Lease Out", "Executed"] })}
      stats={[{ label: "ready to coordinate", value: String(rows.length) }, { label: "of space", value: fmtSf(sf) }]}>
      <DataTable rows={list.shown} sort="stage" dir="desc" rowKey={d => d.id} entity="Deal" label={d => d.tenant} onRow={d => nav.deal(d, "tenant-coordination")} empty="No deals are ready for tenant coordination."
        cols={[
          { key: "tenant", label: "Tenant", value: d => d.tenant, cell: d => <TenantCell name={d.tenant} sub={d.dealType} /> },
          { key: "where", label: showAsset ? "Asset" : "Space", value: d => (showAsset ? d.asset : d.space || d.floor), cell: d => (showAsset ? d.asset : d.space || d.floor || "TBD") },
          { key: "stage", label: "Stage", value: d => MOVE_STAGES.indexOf(d.stage), cell: d => <Badge variant="secondary">{d.stage}</Badge> },
          { key: "coord", label: "Coordination", right: true, value: d => MOVE_STAGES.indexOf(d.stage), cell: () => <Badge variant="neutral" className="tabular-nums">Not started</Badge> },
        ]} />
    </ActionCard>
  )
}

// ── Deals versus budget ────────────────────────────────────────────────────────

export function DealsVsBudgetCard({ deals, nav, className }: PersonaCardProps) {
  const rows = React.useMemo(() => deals.filter(d => isOpen(d) && d.ner > 0 && d.budgetNer > 0)
    .map(d => ({ d, v: (d.ner - d.budgetNer) / d.budgetNer })).sort((a, b) => a.v - b.v), [deals])
  const [scope, setScope] = React.useState("all")
  const below = rows.filter(r => r.v < 0).length
  const shownRows = scope === "below" ? rows.filter(r => r.v < 0) : scope === "above" ? rows.filter(r => r.v >= 0) : rows
  const pct = (v: number) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)}%`
  const list = useShown(shownRows)
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow="Deals" title="NER vs budget" action="View deals" onAction={() => nav.open("deals", { stage: ["Proposal", "LOI", "Legal", "Lease Out"] })}
      stats={[]}
      tabs={<Tabs value={scope} onChange={setScope} items={[{ label: "All", value: "all", count: rows.length }, { label: "Below", value: "below", count: below }, { label: "At or above", value: "above", count: rows.length - below }]} />}>
      <DataTable rows={list.shown} sort="vs" rowKey={x => x.d.id} entity="Deal" label={x => x.d.tenant} onRow={x => nav.deal(x.d, "proposals")} empty="No priced deals to compare."
        cols={[
          { key: "tenant", label: "Tenant", value: x => x.d.tenant, cell: x => <TenantCell name={x.d.tenant} sub={x.d.dealType} /> },
          { key: "stage", label: "Stage", value: x => stageRank(x.d.stage), cell: x => <Badge variant="secondary">{x.d.stage}</Badge> },
          { key: "ner", label: "NER / budget", right: true, value: x => x.d.ner, cell: x => (
            <div className="tabular-nums">
              <div className="text-sm font-medium text-foreground">${x.d.ner.toFixed(2)}</div>
              <div className="text-xxs">vs ${x.d.budgetNer.toFixed(2)}</div>
            </div>
          ) },
          { key: "vs", label: "Variance", right: true, value: x => x.v, cell: x => <Badge variant={x.v <= -0.03 ? "destructive" : x.v < 0 ? "warning" : "success"} className="tabular-nums">{pct(x.v)}</Badge> },
        ]} />
    </ActionCard>
  )
}

// ── Deals and leases that do not match ─────────────────────────────────────────

export function ReconciliationCard({ deals, assetNames, nav, className }: PersonaCardProps) {
  const leased = React.useMemo(() => new Set(inScope(LEASES, assetNames).filter(l => l.leaseStatus !== "Expired").map(l => `${l.tenant}|${l.asset}`)), [assetNames])
  const unlinked = React.useMemo(() => deals.filter(d => (d.status === "executed" || d.stage === "Executed") && !leased.has(`${d.tenant}|${d.asset}`)), [deals, leased])
  const openWithLease = React.useMemo(() => deals.filter(d => isOpen(d) && d.stage === "Lease Out" && leased.has(`${d.tenant}|${d.asset}`)), [deals, leased])
  const [scope, setScope] = React.useState("all")
  const all = [...unlinked.map(d => ({ d, kind: "No lease" as const })), ...openWithLease.map(d => ({ d, kind: "Close out" as const }))]
  const rows = scope === "nolease" ? all.filter(r => r.kind === "No lease") : scope === "close" ? all.filter(r => r.kind === "Close out") : all
  const list = useShown(rows)
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow="Data quality" title="Deals and leases" action="View executed deals" onAction={() => nav.open("deals", { stage: ["Executed"] })}
      stats={[]}
      tabs={<Tabs value={scope} onChange={setScope} items={[{ label: "All", value: "all", count: all.length }, { label: "Executed, no lease", value: "nolease", count: unlinked.length }, { label: "Lease in place", value: "close", count: openWithLease.length }]} />}>
      <DataTable rows={list.shown} sort="issue" rowKey={x => x.d.id} entity="Deal" label={x => x.d.tenant} onRow={x => nav.deal(x.d)} empty="Every executed deal has a lease and no open deal has one already."
        cols={[
          { key: "tenant", label: "Tenant", value: x => x.d.tenant, cell: x => <TenantCell name={x.d.tenant} sub={x.d.dealType} /> },
          { key: "asset", label: "Space", value: x => x.d.space, cell: x => x.d.space || x.d.floor || "–" },
          { key: "size", label: "Size", right: true, value: x => x.d.sf, cell: x => fmtSf(x.d.sf) },
          { key: "issue", label: "Issue", value: x => x.kind, cell: x => (x.kind === "No lease" ? <Badge variant="destructive" className="tabular-nums">No lease linked</Badge> : <Badge variant="warning" className="tabular-nums">Close out</Badge>) },
        ]} />
    </ActionCard>
  )
}

// ── Deals in legal ─────────────────────────────────────────────────────────────

export function DealsInLegalCard({ deals, nav, className }: PersonaCardProps) {
  const all = React.useMemo(() => deals.filter(d => isOpen(d) && (d.stage === "Legal" || d.stage === "Lease Out"))
    .map(d => ({ d, days: daysSince(d.lastUpdated) })).sort((a, b) => b.days - a.days), [deals])
  const [scope, setScope] = React.useState("all")
  const legal = all.filter(r => r.d.stage === "Legal").length
  const out = all.length - legal
  const rows = scope === "legal" ? all.filter(r => r.d.stage === "Legal") : scope === "out" ? all.filter(r => r.d.stage === "Lease Out") : all
  const list = useShown(rows)
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow="Documents" title="Deals in legal" action="View deals" onAction={() => nav.open("deals", { stage: ["Legal", "Lease Out"] })}
      stats={[]}
      tabs={<Tabs value={scope} onChange={setScope} items={[{ label: "All", value: "all", count: all.length }, { label: "Legal", value: "legal", count: legal }, { label: "Lease Out", value: "out", count: out }]} />}>
      <DataTable rows={list.shown} sort="waiting" dir="desc" rowKey={x => x.d.id} entity="Deal" label={x => x.d.tenant} onRow={x => nav.deal(x.d, "documents")} empty="No deals are in legal."
        cols={[
          { key: "tenant", label: "Tenant", value: x => x.d.tenant, cell: x => <TenantCell name={x.d.tenant} sub={x.d.dealType} /> },
          { key: "stage", label: "Stage", value: x => stageRank(x.d.stage), cell: x => <Badge variant="secondary">{x.d.stage}</Badge> },
          { key: "term", label: "Term", right: true, value: x => x.d.term ?? 0, cell: x => (x.d.term ? `${x.d.term} mo` : "–") },
          { key: "waiting", label: "Waiting", right: true, value: x => x.days, cell: x => <Badge variant={x.days >= 30 ? "destructive" : x.days >= 14 ? "warning" : "info"} className="tabular-nums">{x.days} days</Badge> },
        ]} />
    </ActionCard>
  )
}

// ── Broker and firm activity ───────────────────────────────────────────────────

function firmOf(d: Deal) {
  const firm = getDealFirm(d.id) || d.contact?.split("·")[1]?.trim()
  return firm || "Direct"
}

export function BrokerActivityCard({ deals, nav, className }: PersonaCardProps) {
  const firmOverrides = useDealFirms()
  const [scope, setScope] = React.useState("all")
  const pool = React.useMemo(() => deals.filter(d => scope === "all" || (scope === "active" ? isOpen(d) : !isOpen(d))), [deals, scope])
  const firms = React.useMemo(() => {
    const m = new Map<string, { n: number; sf: number; active: number }>()
    for (const d of pool) {
      const f = firmOf(d)
      const x = m.get(f) ?? { n: 0, sf: 0, active: 0 }
      x.n += 1; x.sf += d.sf; if (isOpen(d)) x.active += 1
      m.set(f, x)
    }
    return [...m.entries()].map(([firm, x]) => ({ firm, ...x })).sort((a, b) => b.n - a.n)
  }, [pool, firmOverrides])
  const brokered = firms.filter(f => f.firm !== "Direct")
  const top = brokered[0]
  const list = useShown(firms)
  return (
    <ActionCard className={className} scroll={list.scroll} eyebrow="Who brings the business" title="Broker activity" action="View deals" onAction={() => nav.open("deals")}
      stats={[
        { label: `firms across ${plural(pool.length, "deal")}`, value: String(brokered.length) },
        { label: top ? `of deals from ${top.firm}` : "top firm", value: top ? `${Math.round((top.n / Math.max(pool.length, 1)) * 100)}%` : "None" },
      ]}
      tabs={<Tabs value={scope} onChange={setScope} items={[{ label: "All deals", value: "all" }, { label: "Active", value: "active" }, { label: "Executed", value: "executed" }]} />}>
      {firms.length === 0 && <Empty>No deals in this view.</Empty>}
      {list.shown.map((f, i) => (
        <button key={f.firm} type="button" onClick={() => nav.open("deals")}
          className={cn("flex w-full flex-col gap-1.5 py-2.5 text-left transition-colors hover:bg-muted/40", i > 0 && "border-t border-border/40")}>
          <div className="flex items-center gap-3">
            <Avatar><AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{f.firm.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{f.firm}</p>
              <p className="truncate text-xs text-muted-foreground">{f.active} active · {fmtSf(f.sf)}</p>
            </div>
            <p className="shrink-0 text-sm font-medium tabular-nums text-foreground">{plural(f.n, "deal")}</p>
          </div>
          <Progress value={(f.n / Math.max(pool.length, 1)) * 100} />
        </button>
      ))}
    </ActionCard>
  )
}

// ── Simple agent cards ─────────────────────────────────────────────────────────
// The same layout as the Deal actions card: a dark card, a summary line, then one row per job the agent can do.

interface AgentStep { icon: React.ElementType; title: string; description: string; count: number; names?: string; agentLabel: string; actionLabel: string; onClick: () => void }

function AgentSummaryCard({ title, steps, idle, className }: { title: string; steps: AgentStep[]; idle: string; className?: string }) {
  const total = steps.reduce((s, x) => s + x.count, 0)
  return (
    <div className={cn(cardBase, "flex flex-col gap-4 border-transparent bg-sidebar-accent", className)}>
      <div>
        <p className="eyebrow mb-1 text-xs text-sidebar-foreground/70">VTS agents</p>
        <h2 className="text-xl font-semibold text-sidebar-foreground">{title}</h2>
      </div>
      <div className="flex items-center gap-2 rounded-lg bg-sidebar-foreground/10 px-3 py-2">
        <Sparkle className="h-4 w-4 shrink-0 text-sidebar-primary" />
        <p className="text-sm leading-snug text-sidebar-foreground/70">
          {total > 0 ? <><span className="font-medium text-sidebar-primary">{plural(total, "deal")}</span> to review across {steps.length} steps</> : idle}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        {steps.map(step => (
          <div key={step.title} role="button" tabIndex={0} onClick={step.onClick} onKeyDown={e => { if (e.key === "Enter") step.onClick() }}
            className="group/row agent-row cursor-pointer rounded-lg border border-primary/25 bg-primary/15 p-3">
            <div className="flex items-start gap-2.5">
              <step.icon className="mt-0.5 h-4 w-4 shrink-0 text-sidebar-primary" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium leading-snug text-sidebar-foreground/90">{step.title}</p>
                  {step.count > 0 && <span className="shrink-0 text-sm font-medium tabular-nums text-sidebar-primary">{step.count}</span>}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="text-sm leading-snug text-sidebar-foreground/60">{step.description}</p>
                  {step.count > 0 && <AgentBtn variant="run" actionLabel={step.actionLabel} label={step.agentLabel} onClick={e => e.stopPropagation()} className="shrink-0 opacity-0 group-hover/row:opacity-100" />}
                </div>
                {step.names && <p className="mt-0.5 truncate text-xs text-sidebar-foreground/45">{step.names}</p>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const nameList = (names: string[]) => names.slice(0, 3).join(", ")

export function MonitorAgentCard({ deals, nav, className }: PersonaCardProps) {
  const steps = React.useMemo<AgentStep[]>(() => {
    const stalled = buildStallRows(deals)
    const idle = deals.filter(d => isOpen(d) && daysSince(d.lastUpdated) >= getThresholds().idleDealDays)
    const quiet = deals.filter(d => isOpen(d) && EARLY.includes(d.stage) && daysSince(d.lastUpdated) >= 7)
    return [
      { icon: Timer, title: "Slower than similar deals", description: stalled.length ? "In this stage longer than comparable deals took" : "No deal is slower than similar ones", count: stalled.length,
        names: nameList(stalled.map(r => r.deal.tenant)), actionLabel: "Draft updates", agentLabel: `Draft updates for stalled deals · ${nameList(stalled.map(r => r.deal.tenant))}`, onClick: () => nav.open("deals", { inactivity: ["14"] }) },
      { icon: MessageSquare, title: "Idle 14+ days", description: idle.length ? "No update on the deal" : "Every deal is current", count: idle.length,
        names: nameList(idle.map(d => d.tenant)), actionLabel: "Nudge leads", agentLabel: `Nudge deal leads · ${nameList(idle.map(d => d.tenant))}`, onClick: () => nav.open("deals", { inactivity: ["14"] }) },
      { icon: UserRoundSearch, title: "Inquiries and tours gone quiet", description: quiet.length ? "No follow up in 7+ days" : "No early stage deals waiting", count: quiet.length,
        names: nameList(quiet.map(d => d.tenant)), actionLabel: "Draft follow-ups", agentLabel: `Follow up on tours and inquiries · ${nameList(quiet.map(d => d.tenant))}`, onClick: () => nav.open("deals", { stage: ["Inquiry", "Touring"], inactivity: ["7"] }) },
    ]
  }, [deals, nav])
  return <AgentSummaryCard className={className} title="Deal monitor" steps={steps} idle="Every live deal is moving" />
}

export function HygieneAgentCard({ deals, nav, className }: PersonaCardProps) {
  const steps = React.useMemo<AgentStep[]>(() => {
    const names = new Set(deals.map(d => d.asset))
    const stale = STALE_ITEMS.filter(s => names.has(s.asset))
    const dupes = DUPLICATES.filter(p => names.has(p.asset))
    const leased = EXPIRED_LEASES.filter(l => names.has(l.asset))
    return [
      { icon: Archive, title: "Close stale deals", description: stale.length ? "Idle for months with no activity" : "No stale deals", count: stale.length,
        names: nameList(stale.map(s => s.tenant)), actionLabel: "Close deals", agentLabel: `Close stale deals · ${nameList(stale.map(s => s.tenant))}`, onClick: () => { window.location.hash = "#/deal-monitor" } },
      { icon: Copy, title: "Merge duplicates", description: dupes.length ? "Same tenant and space created twice" : "No duplicates", count: dupes.length,
        names: nameList(dupes.map(p => p.tenant)), actionLabel: "Merge deals", agentLabel: `Merge duplicate deals · ${nameList(dupes.map(p => p.tenant))}`, onClick: () => { window.location.hash = "#/deal-monitor" } },
      { icon: FileCheck2, title: "Close deals that became leases", description: leased.length ? "The lease is in place, the deal is still open" : "Nothing to close out", count: leased.length,
        names: nameList(leased.map(l => l.tenant)), actionLabel: "Close out deals", agentLabel: `Close out deals with leases · ${nameList(leased.map(l => l.tenant))}`, onClick: () => nav.open("deals", { stage: ["Lease Out"] }) },
    ]
  }, [deals, nav])
  return <AgentSummaryCard className={className} title="Deal hygiene" steps={steps} idle="The pipeline is clean" />
}
