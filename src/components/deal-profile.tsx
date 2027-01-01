import * as React from "react"
import { AiActionButton } from "@/components/ai-action-button"
import { AiAddDialog, useFileQueue } from "@/components/ai-add-dialog"
import { Spinner } from "@/components/ui/spinner"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { toast } from "sonner"
import { createPortal } from "react-dom"
import { cn, cardBase } from "@/lib/utils"
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { DocUploadDialog } from "@/components/doc-upload-dialog"
import { useCoordinationProject, setCoordinationProject } from "@/lib/coordination-projects"
import { TenantCoordinationTab, StartTenantCoordinationDialog, type CoordinationProject } from "@/components/tenant-coordination"
import { Separator } from "@/components/ui/separator"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { EDIT_DEAL_EVENT } from "@/components/deal-header-name"
import { DealFormDialog, valuesToDeal } from "@/components/deal-form"
import { ApprovalTab, ApprovalStatusButton, draftApprovalBlocker, newDraft, seedApproval, type ApprovalRequest } from "@/components/deal-approval"
import type { CashflowRound } from "@/components/deal-cashflow-page"

// Loaded on demand: the cash flow calculator pulls in budget data that depends on the deals list.
const ProposalFormPage = React.lazy(() => import("@/components/proposal-form-page").then(m => ({ default: m.ProposalFormPage })))
const ProposalDetailsDialog = React.lazy(() => import("@/components/proposal-details-dialog").then(m => ({ default: m.ProposalDetailsDialog })))
const CashflowPage = React.lazy(() => import("@/components/deal-cashflow-page").then(m => ({ default: m.CashflowPage })))
import { Badge, type BadgeTone } from "@/components/ui/badge"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import {
  ChevronDown, Check, FileText, Download, Upload,
  
  CheckCircle2, Clock, AlertTriangle, HeartPulse, Zap, Dot,
  LayoutGrid, Table2, ArrowUpDown, Eye, GripVertical,
  Mail,
  Plus,
  ChevronRight,
  Pencil, Pin, Lock, LockOpen, Settings, MoreHorizontal, Trash2,
} from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Checkbox } from "@/components/ui/checkbox"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AGENTS } from "@/components/agents-page"
import { DEALS, type Deal } from "@/components/deals-page"
import { LEASES } from "@/components/leases-page"
import { TENANT_LOGO } from "@/components/tenant-avatar"
import { TENANT_DOMAIN } from "@/lib/tenant-data"
import { KpiBar } from "@/components/kpi-bar"
import { RecordFormDialog } from "@/components/record-form-dialog"
import { RestrictionsCard } from "@/components/restrictions-card"
import { CounterLoiDialog } from "@/components/counter-loi-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { KpiStrip, StatementLines, buildColumn, statementLayout, withoutLead, cellVariance, dollarPrefix, withDollar, type StatementColumn } from "@/components/proposal-statement"
import { ProposalFieldsPanel } from "@/components/proposal-fields-panel"
import { useProposalFieldPrefs, fieldsCustomized, type FieldContext } from "@/lib/proposal-fields"
import { useProposalFlags, setMostLikely, setValidUntil, validityState } from "@/lib/proposal-flags"
import { EMAIL_FIELD_LABEL, useDealEmailUpdates } from "@/lib/deal-email-updates"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { downloadCsv } from "@/lib/export-csv"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { CompleteDealDialog, DeadDealBanner, DeadDealDialog, DealActionsMenu, DeleteDealDialog, useDealLifecycle } from "@/components/deal-profile-lifecycle"
import { AssetSection, CompetitiveSet, DealHighlights, ExclusiveBanner, ProposalInputs, SectionTitle, TenantInfoSection, infoValues, metaFromValues } from "@/components/deal-profile-info"
import { DealExportMenu, HighlightsTop, RemindersTab, RequiredItemsCard, checkpointItems } from "@/components/deal-profile-extra"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { MarketEngagementTab } from "@/components/deal-market-engagement"
import { BUDGET_OPTIONS, DEFAULT_BUDGET_IDS, blendedFactor, marketEngagement, useDealMeta, type DealMeta } from "@/lib/deal-meta"
import { GLOBAL_ID, ME, TEAM, todayLabel, useDealState } from "@/lib/deal-profile-store"
import { ActivityFeed, type FeedEntry } from "@/components/activity-feed"
import { EncumbranceClearing } from "@/components/encumbrance-clearing"
import {
  roundAmounts, metricValue, fmtMetric, variance, FAVOR_CLS, METRIC_LABELS,
  type CompareMetric, type VarianceMode, type Variance,
} from "@/lib/proposal-compare"

export function TenantLogoImage({ name }: { name: string }) {
  const domain = TENANT_DOMAIN[name]
  const brandfetchSrc = domain ? `https://cdn.brandfetch.io/${domain}/w/256/h/256` : null
  const localSrc = TENANT_LOGO[name] || null
  const sources = [brandfetchSrc, localSrc].filter(Boolean) as string[]
  const [srcIdx, setSrcIdx] = React.useState(0)
  const src = sources[srcIdx] ?? null
  const initials = name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()

  const handleError = () => {
    if (srcIdx < sources.length - 1) setSrcIdx(i => i + 1)
    else setSrcIdx(sources.length)
  }

  if (src) {
    return (
      <div className="h-full w-full bg-background flex items-center justify-center">
        <img src={src} alt={name} className="h-full w-full object-contain" onError={handleError} />
      </div>
    )
  }
  return (
    <div className="h-full w-full flex items-center justify-center text-primary-foreground font-semibold text-lg bg-primary/80">
      {initials}
    </div>
  )
}

// ─── Types ────────────────────────────────────────────────────────────────────

type StageValue = "Inquiry" | "Touring" | "Proposal" | "LOI" | "Legal" | "Lease Out" | "Executed"
export type DealStatus = "active" | "stalled" | "at-risk" | "executed"

const ALL_STAGES: StageValue[] = ["Inquiry", "Touring", "Proposal", "LOI", "Legal", "Lease Out", "Executed"]

// ─── Status config ────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<DealStatus, { label: string; Icon: React.ElementType; cls: string; dot: string }> = {
  active:    { label: "Active",   Icon: CheckCircle2,  cls: "text-success-text bg-success/10 border-success/20",         dot: "bg-success" },
  stalled:   { label: "Critical",  Icon: Clock,         cls: "text-warning-text bg-warning/10 border-warning/20",          dot: "bg-warning" },
  "at-risk": { label: "At risk",  Icon: AlertTriangle, cls: "text-destructive-text bg-destructive/10 border-destructive/20", dot: "bg-destructive" },
  executed:  { label: "Executed", Icon: CheckCircle2,  cls: "text-success-text bg-success/10 border-success/20",         dot: "bg-success" },
}

export function DealStatusMenu({ status, onChange }: { status: DealStatus; onChange: (s: DealStatus) => void }) {
  const [open, setOpen] = React.useState(false)
  const cfg = STATUS_CONFIG[status]
  const options: DealStatus[] = ["active", "stalled", "at-risk"]
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" className={cn("gap-1.5", cfg.cls)} />}>
        {cfg.label}
        <ChevronDown />
      </PopoverTrigger>
      <PopoverContent className="w-40 p-1" align="start">
        {options.map(opt => {
          const c = STATUS_CONFIG[opt]
          return (
            <button
              key={opt}
              onClick={() => { onChange(opt); setOpen(false) }}
              className={cn(
                "w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-muted",
                opt === status && "bg-muted"
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", c.dot)} />
              {c.label}
              {opt === status && <Check className="h-3 w-3 ml-auto text-foreground" />}
            </button>
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

// ─── Stage journey ────────────────────────────────────────────────────────────

/** A deal can always move to a later stage. A later stage shows locked while required tasks before it are open. */
function StageJourneyBar({ currentStage, onChange, openRequired, dead, missing, onEdit, onOpenTasks }: { currentStage: StageValue; onChange: (s: StageValue) => void; openRequired?: (s: StageValue) => number; dead?: boolean; missing: string[]; onEdit: () => void; onOpenTasks: () => void }) {
  const currentIdx = ALL_STAGES.indexOf(currentStage)
  return (
    <div className={cn("flex-1 min-w-0 rounded-xl bg-primary px-4 py-3 transition-opacity", dead && "opacity-50")}>
      <TooltipProvider>
        <div className="flex items-center flex-wrap gap-y-2">
          {dead && <span className="mr-3 rounded-md bg-destructive px-1.5 py-0.5 text-xs font-semibold text-white">Dead</span>}
          {ALL_STAGES.map((stage, i) => {
            const isPast   = i < currentIdx
            const isActive = stage === currentStage
            const open = !isPast && !isActive ? openRequired?.(stage) ?? 0 : 0
            const tooltipLabel = isPast ? `Back to ${stage}` : isActive ? "Current stage" : `Advance to ${stage}`
            return (
              <React.Fragment key={stage}>
                {i > 0 && (
                  <div className={cn("flex-1 h-px min-w-3 mx-1.5 transition-colors duration-150", isPast || isActive ? "bg-primary-foreground" : "bg-primary-foreground/30")} />
                )}
                {open > 0 ? (
                  <HoverCard>
                    <HoverCardTrigger render={
                      <button
                      onClick={() => onChange(stage)}
                      className="flex items-center gap-1.5 shrink-0 group cursor-pointer"
                    >
                      <div className={cn(
                        "h-5 w-5 rounded-full flex items-center justify-center transition-all duration-150",
                        isPast || isActive
                          ? "bg-primary-foreground group-hover:scale-110 group-hover:bg-primary-foreground/80"
                          : "bg-transparent border-2 border-primary-foreground/30 group-hover:border-primary-foreground/70 group-hover:bg-primary-foreground/15",
                      )}>
                        {isPast   && <Check className="h-2.5 w-2.5 text-primary" />}
                        {isActive && <div className="h-2 w-2 rounded-full bg-primary" />}
                        {open > 0 && <Lock className="h-2.5 w-2.5 text-primary-foreground/70" />}
                      </div>
                      <span className={cn(
                        "text-xs font-semibold whitespace-nowrap transition-colors duration-150",
                        isPast || isActive
                          ? "text-primary-foreground group-hover:text-primary-foreground/80"
                          : "text-primary-foreground/40 group-hover:text-primary-foreground/75",
                      )}>
                        {stage}
                      </span>
                    </button>
                    } />
                    <HoverCardContent side="bottom" align="start" className="w-96 p-3">
                      <RequiredItemsCard missing={missing} tasks={open} onEdit={onEdit} onOpenTasks={onOpenTasks} />
                    </HoverCardContent>
                  </HoverCard>
                ) : (
                  <Tooltip>
                    <TooltipTrigger render={
                      <button
                      onClick={() => onChange(stage)}
                      className="flex items-center gap-1.5 shrink-0 group cursor-pointer"
                    >
                      <div className={cn(
                        "h-5 w-5 rounded-full flex items-center justify-center transition-all duration-150",
                        isPast || isActive
                          ? "bg-primary-foreground group-hover:scale-110 group-hover:bg-primary-foreground/80"
                          : "bg-transparent border-2 border-primary-foreground/30 group-hover:border-primary-foreground/70 group-hover:bg-primary-foreground/15",
                      )}>
                        {isPast   && <Check className="h-2.5 w-2.5 text-primary" />}
                        {isActive && <div className="h-2 w-2 rounded-full bg-primary" />}
                        {open > 0 && <Lock className="h-2.5 w-2.5 text-primary-foreground/70" />}
                      </div>
                      <span className={cn(
                        "text-xs font-semibold whitespace-nowrap transition-colors duration-150",
                        isPast || isActive
                          ? "text-primary-foreground group-hover:text-primary-foreground/80"
                          : "text-primary-foreground/40 group-hover:text-primary-foreground/75",
                      )}>
                        {stage}
                      </span>
                    </button>
                    } />
                    <TooltipContent side="bottom" className="text-xs font-medium">
                      {tooltipLabel}
                    </TooltipContent>
                  </Tooltip>
                )}
              </React.Fragment>
            )
          })}
        </div>
      </TooltipProvider>
    </div>
  )
}

// ─── Financial KPI bar ────────────────────────────────────────────────────────

function delta(actual: number, budget: number): { dir: "up" | "down" | "flat"; pct: string } {
  if (!actual || !budget) return { dir: "flat", pct: "—" }
  const p = ((actual - budget) / budget) * 100
  if (Math.abs(p) < 0.5) return { dir: "flat", pct: "±0%" }
  return { dir: p > 0 ? "up" : "down", pct: `${p > 0 ? "+" : ""}${p.toFixed(1)}%` }
}

function FinancialBar({ deal, stageIdx, onShowTasks, missing, tasks, onEdit }: { deal: Deal; stageIdx: number; onShowTasks?: () => void; missing: string[]; tasks: number; onEdit: () => void }) {
  const nerDelta = delta(deal.ner, deal.budgetNer)
  const tlv = deal.ner && deal.term ? (deal.ner * deal.sf * (deal.term / 12) / 1_000_000) : null
  const tiCost = stageIdx >= 2 ? deal.sf * 80 : null
  const stage = ALL_STAGES[stageIdx] ?? "Inquiry"
  const health = getDealHealth(deal.id, stage)
  const eng = marketEngagement(deal)
  const [healthPopoverOpen, setHealthPopoverOpen] = React.useState(false)
  const [requiredOpen, setRequiredOpen] = React.useState(false)
  const requiredCount = missing.length + tasks

  const kpis = [
    {
      label: "Deal health",
      value: health.label,
      valueNode: (
        <Popover open={healthPopoverOpen} onOpenChange={setHealthPopoverOpen}>
          <PopoverTrigger render={<button className="text-left" />}>
            <div className="flex items-center gap-1.5 cursor-pointer">
              {(health.score === "caution" || health.score === "at-risk") && (
                <AlertTriangle className={cn("h-4 w-4 shrink-0", health.textCls)} />
              )}
              <p className={cn("text-xl font-medium", health.textCls)}>{health.label}</p>
            </div>
          </PopoverTrigger>
          <PopoverContent side="bottom" align="start" className="w-96 p-0 overflow-hidden bg-sidebar-accent border-0 shadow-xl">
            <div className="p-5">
              <div className="mb-4">
                <p className="eyebrow text-xs text-sidebar-foreground/70 mb-1">VTS agents</p>
                <div className="flex items-baseline gap-3">
                  <p className="text-lg font-semibold text-sidebar-foreground">Deal health</p>
                  <span className={cn("text-lg font-semibold", health.textCls)}>{health.label}</span>
                </div>
              </div>
              <div className="rounded-lg px-3 py-2.5 bg-sidebar-foreground/10 flex items-start gap-2.5 mb-4">
                <HeartPulse className="h-4 w-4 shrink-0 text-sidebar-primary mt-0.5" />
                <p className="text-sm leading-snug text-sidebar-foreground/80">{health.summary}</p>
              </div>
              <p className="eyebrow text-xs text-sidebar-foreground/50 mb-2">Signals</p>
              <div className="flex flex-col gap-2.5 mb-4">
                {health.signals.map((s, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-sidebar-foreground/80 leading-snug">
                    <Dot className="h-4 w-4 text-sidebar-foreground/40 shrink-0 mt-0.5" />
                    {s}
                  </div>
                ))}
              </div>
              {onShowTasks && (
                <Button
                  variant="outline"
                  className="w-full justify-between border-sidebar-foreground/40 text-sidebar-foreground hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground"
                  onClick={() => {
                    setHealthPopoverOpen(false)
                    onShowTasks()
                  }}
                >
                  View agent tasks
                  <ChevronRight className="h-4 w-4 shrink-0 opacity-70" />
                </Button>
              )}
            </div>
          </PopoverContent>
        </Popover>
      ),
      subtitle: health.context,
    },
    {
      label: "Required items",
      value: String(requiredCount),
      valueNode: requiredCount > 0 ? (
        <Popover open={requiredOpen} onOpenChange={setRequiredOpen}>
          {/* The same trigger as the design system's KPI breakdown: ghost pill, tint and indigo chevron on hover and while open. */}
          <PopoverTrigger render={<Button variant="ghost" className="-mx-1.5 -my-0.5 flex h-auto w-fit gap-1 border-0 px-1.5 py-0.5 text-xl font-semibold tracking-tight text-warning hover:text-warning aria-expanded:text-warning tabular-nums has-data-[icon=inline-end]:pe-1.5" />}>
            <AlertTriangle className="size-4 shrink-0" />
            {requiredCount}
            <ChevronDown data-icon="inline-end" className="text-muted-foreground group-hover/button:text-primary group-aria-expanded/button:text-primary" />
            <span className="sr-only"> Break down required items</span>
          </PopoverTrigger>
          <PopoverContent side="bottom" align="start" className="w-96 p-3">
            <RequiredItemsCard missing={missing} tasks={tasks} onClose={() => setRequiredOpen(false)}
              onEdit={() => { setRequiredOpen(false); onEdit() }} onOpenTasks={() => { setRequiredOpen(false); onShowTasks?.() }} />
          </PopoverContent>
        </Popover>
      ) : undefined,
      subtitle: requiredCount > 0 ? "To progress the deal" : "Nothing blocking",
    },
    ...(deal.budgetNer > 0 ? [{
      label: "NER",
      value: deal.ner ? `$${deal.ner.toFixed(2)}` : "—",
      subtitle: deal.ner ? `${nerDelta.pct} vs budget` : `Budget $${deal.budgetNer.toFixed(2)}`,
      trend: deal.ner && nerDelta.dir !== "flat" ? nerDelta.dir : undefined,
    }] : []),
    ...(tlv ? [{ label: "Total lease value", value: `$${tlv.toFixed(1)}M`, subtitle: `${deal.term} months`, cellClassName: "hidden sm:block" }] : []),
    ...(tiCost ? [{ label: "TI investment", value: `$${(tiCost / 1_000_000).toFixed(2)}M`, subtitle: "$80/sf est.", cellClassName: "hidden lg:block" }] : []),
    { label: "Listing views", value: String(eng.views), subtitle: "On the listing", cellClassName: "hidden xl:block" },
    { label: "Inquiries", value: String(eng.inquiries), subtitle: "Received", cellClassName: "hidden xl:block" },
  ]

  return <KpiBar kpis={kpis} />
}

// ─── Standalone deal health popover (reusable outside DealProfile) ────────────

export function DealHealthPopover({
  dealId,
  stage,
  children,
  onShowTasks,
}: {
  dealId: string
  stage: StageValue
  children: React.ReactNode
  onShowTasks?: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const health = getDealHealth(dealId, stage)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger nativeButton={false} render={<span />} onClick={e => { (e as React.MouseEvent).stopPropagation(); setOpen(true) }}>
        {children}
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" className="w-96 p-0 overflow-hidden bg-sidebar-accent border-0 shadow-xl">
        <div className="p-5">
          <div className="mb-4">
            <p className="eyebrow text-xs text-sidebar-foreground/70 mb-1">VTS agents</p>
            <div className="flex items-baseline gap-3">
              <p className="text-lg font-semibold text-sidebar-foreground">Deal health</p>
              <span className={cn("text-lg font-semibold", health.textCls)}>{health.label}</span>
            </div>
          </div>
          <div className="rounded-lg px-3 py-2.5 bg-sidebar-foreground/10 flex items-start gap-2.5 mb-4">
            <HeartPulse className="h-4 w-4 shrink-0 text-sidebar-primary mt-0.5" />
            <p className="text-sm leading-snug text-sidebar-foreground/80">{health.summary}</p>
          </div>
          <p className="eyebrow text-xs text-sidebar-foreground/50 mb-2">Signals</p>
          <div className="flex flex-col gap-2.5 mb-4">
            {health.signals.map((s, i) => (
              <div key={i} className="flex items-start gap-2 text-sm text-sidebar-foreground/80 leading-snug">
                <Dot className="h-4 w-4 text-sidebar-foreground/40 shrink-0 mt-0.5" />
                {s}
              </div>
            ))}
          </div>
          {onShowTasks && (
            <Button
              variant="outline"
              className="w-full justify-between border-sidebar-foreground/40 text-sidebar-foreground hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground"
              onClick={() => { setOpen(false); onShowTasks() }}
            >
              View agent tasks
              <ChevronRight className="h-4 w-4 shrink-0 opacity-70" />
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

// ─── Agent strip ──────────────────────────────────────────────────────────────



// Featured agents per deal — one is the spotlight


// ─── Field row ────────────────────────────────────────────────────────────────

export function FieldRow({ icon: Icon, label, children }: { icon?: React.ElementType; label: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 py-1.5 border-b border-border/50 last:border-0">
      <div className="w-4 shrink-0 min-h-7 flex items-center">
        {Icon && <Icon className="h-3.5 w-3.5 text-muted-foreground" />}
      </div>
      <span className="text-xs text-muted-foreground w-24 shrink-0 min-h-7 flex items-center">{label}</span>
      <div className="text-sm text-foreground font-medium flex-1 min-w-0 min-h-7 flex items-center">
        {children ?? <span className="text-muted-foreground/40 font-normal">—</span>}
      </div>
    </div>
  )
}

// ─── Info tab ─────────────────────────────────────────────────────────────────



function OverviewTab({ deal, stageIdx, meta, patch, spaceSf, onEdit }: { deal: Deal; stageIdx: number; meta: DealMeta; patch: (p: Partial<DealMeta>) => void; spaceSf: number; onEdit: (focusId?: string) => void }) {
  const emailUpdates = useDealEmailUpdates().filter(u => u.dealId === deal.id)
  return (
    <div>
        <SectionTitle>Highlights</SectionTitle>
        <HighlightsTop deal={deal} meta={meta} />
        <DealHighlights deal={deal} stage={ALL_STAGES[stageIdx]} meta={meta} spaceSf={spaceSf} onEdit={onEdit} />

        <ExclusiveBanner deal={deal} />
        <RestrictionsCard asset={deal.asset} suite={deal.space?.replace(/^Suite\s+/i, "")} />

        <AssetSection deal={deal} meta={meta} />
        <TenantInfoSection deal={deal} meta={meta} patch={patch} onEdit={onEdit} />
        <CompetitiveSet meta={meta} patch={patch} />

        {emailUpdates.length > 0 && (<>
          <div className="mt-4 mb-1"><p className="text-sm font-semibold text-foreground">Updated from forwarded emails</p></div>
          {emailUpdates.map(u => (
            <FieldRow key={u.id} icon={Mail} label={new Date(u.appliedAt).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" })}>
              {u.subject || "Email"}: {u.changes.map(c => `${EMAIL_FIELD_LABEL[c.field]} ${c.from} to ${c.to}`).join(", ")}
            </FieldRow>
          ))}
        </>)}
    </div>
  )
}

// ─── Proposals tab ────────────────────────────────────────────────────────────

type ProposalRound = {
  label: string
  party: "landlord" | "tenant" | "agreed" | "prior" | "comp" | "prior-lease" | "appraisal"
  date: string
  rent: number
  ti: number
  freeRent: number
  term: number
  escalation: string
  options: string
}

const rounds0 = (deal: Deal, rounds?: ProposalRound[]) => rounds ?? buildProposals(deal)

function buildProposals(deal: Deal): ProposalRound[] {
  // Renewal: show prior lease + negotiation rounds
  if (deal.dealType === "Renewal") {
    const priorRent = deal.budgetNer * 0.72
    return [
      { label: "Prior lease",        party: "prior"    as const, date: "2018-06-01", rent: priorRent, ti: 35, freeRent: 2, term: 84, escalation: "2.5% fixed", options: "None" },
      { label: "Landlord proposal 1",party: "landlord" as const, date: "2026-04-10", rent: deal.budgetNer, ti: 65, freeRent: 4, term: deal.term ?? 84, escalation: "3.5% fixed", options: "1×5yr" },
      { label: "Tenant counter 1",   party: "tenant"   as const, date: "2026-05-02", rent: deal.budgetNer * 0.91, ti: 85, freeRent: 6, term: (deal.term ?? 84) - 12, escalation: "CPI cap 3%", options: "2×5yr" },
      { label: "Landlord counter 2", party: "landlord" as const, date: "2026-05-28", rent: deal.budgetNer * 0.95, ti: 75, freeRent: 5, term: deal.term ?? 84, escalation: "3.0% fixed", options: "1×5yr" },
      ...(deal.ner > 0 ? [{ label: "Agreed terms", party: "agreed" as const, date: deal.lastUpdated, rent: deal.ner, ti: 80, freeRent: 4, term: deal.term ?? 84, escalation: "3.0% fixed", options: "1×5yr" }] : []),
    ]
  }
  // New deal / expansion
  return [
    { label: "Landlord proposal 1", party: "landlord" as const, date: "2026-09-18", rent: deal.budgetNer, ti: 75, freeRent: 3, term: deal.term ?? 84, escalation: "3.5% fixed", options: "None" },
    { label: "Tenant counter 1",    party: "tenant"   as const, date: "2026-10-01", rent: deal.budgetNer * 0.92, ti: 95, freeRent: 6, term: (deal.term ?? 84) - 12, escalation: "CPI cap 3%", options: "1×5yr" },
    ...(deal.ner > 0 ? [
      { label: "Landlord counter 2", party: "landlord" as const, date: "2026-10-15", rent: deal.budgetNer * 0.96, ti: 80, freeRent: 4, term: deal.term ?? 84, escalation: "3.0% fixed", options: "1×5yr" },
      { label: "Agreed terms",       party: "agreed"   as const, date: deal.lastUpdated, rent: deal.ner, ti: 80, freeRent: 4, term: deal.term ?? 84, escalation: "3.0% fixed", options: "1×5yr" },
    ] : []),
  ]
}


const PARTY_CONFIG: Record<ProposalRound["party"], { divider: string; tone: BadgeTone | "secondary"; pillText: string }> = {
  prior:       { divider: "border-b-2 border-b-border",        tone: "neutral",  pillText: "Budget"      },
  landlord:    { divider: "border-b-2 border-b-primary",       tone: "info",      pillText: "Landlord"    },
  tenant:      { divider: "border-b-2 border-b-foreground/30", tone: "secondary",        pillText: "Tenant"      },
  agreed:      { divider: "border-b-2 border-b-success",       tone: "success",      pillText: "Agreed"      },
  comp:        { divider: "border-b-2 border-b-primary",        tone: "info",        pillText: "Market comp" },
  "prior-lease": { divider: "border-b-2 border-b-warning",     tone: "warning",        pillText: "Prior lease" },
  appraisal:   { divider: "border-b-2 border-b-declined",      tone: "declined",      pillText: "Appraisal"   },
}

function fmtDate(d: string): string {
  // Handle label-style values like "Budget" that aren't dates
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return d
  const [y, m, mo] = d.split("-").map(Number)
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
  return `${months[m - 1]} ${mo}, ${y}`
}

const MEASURE_SUBLABEL: Record<ProposalMeasure, string> = {
  "psf-yr":  "/sf/yr",
  "psf-mo":  "/sf/mo",
  "total":   "total",
  "annual":  "/yr",
  "monthly": "/mo",
}

type CardCompare = {
  base: ProposalRound | null
  baseLabel?: string
  isBaseline?: boolean
  locked?: boolean
  metric: CompareMetric
  showVariance: boolean
  varMode: VarianceMode
  checked?: boolean
  onCheck?: (checked: boolean) => void
  mostLikely?: boolean
  onMostLikely?: () => void
  onDraftCounter?: () => void
  current?: boolean
  validUntil?: string
  onValidUntil?: (date: string) => void
  drag?: { onDragStart: () => void; onDragOver: () => void; onDrop: () => void; onDragEnd: () => void; dragging: boolean; over: boolean }
}

function VarianceText({ v, className }: { v: Variance | null; className?: string }) {
  if (!v) return null
  return <span className={cn("tabular-nums", FAVOR_CLS[v.favor], className)}>{v.text}</span>
}

/** Most likely and expiry date, kept out of the way in a menu at the top right of a card or table column. */
function ProposalMoreMenu({ label, mostLikely, onMostLikely, validUntil, onValidUntil, onDraftCounter }: { label: string; mostLikely?: boolean; onMostLikely?: () => void; validUntil?: string; onValidUntil?: (date: string) => void; onDraftCounter?: () => void }) {
  const [open, setOpen] = React.useState(false)
  const [date, setDate] = React.useState(validUntil ?? "")
  if (!onMostLikely && !onValidUntil && !onDraftCounter) return null
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`More actions for ${label}`} className="-mr-1.5 text-muted-foreground" />}>
          <MoreHorizontal className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {onDraftCounter && <DropdownMenuItem onClick={onDraftCounter}>Draft counter</DropdownMenuItem>}
          {onMostLikely && <DropdownMenuItem onClick={onMostLikely}>{mostLikely ? "Unmark as most likely" : "Mark as most likely"}</DropdownMenuItem>}
          {onValidUntil && <DropdownMenuItem onClick={() => { setDate(validUntil ?? ""); setOpen(true) }}>{validUntil ? "Change expiry date" : "Set expiry date"}</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      {onValidUntil && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Expiry date</DialogTitle>
              <DialogDescription>{label}. Shows up in My actions a week before it ends.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`valid-${label}`}>Date</Label>
              <Input id={`valid-${label}`} type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
            <DialogFooter>
              {validUntil && <Button variant="ghost" onClick={() => { onValidUntil(""); setOpen(false) }}>Clear</Button>}
              <Button disabled={!date} onClick={() => { onValidUntil(date); setOpen(false) }}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}

function ProposalCard({ round, sf, measure, compare, fieldCtx, onCashflow, onDetails }: { round: ProposalRound; sf: number; measure: ProposalMeasure; compare?: CardCompare; fieldCtx?: Omit<FieldContext, "sf">; onCashflow?: () => void; onDetails?: () => void }) {
  const metric = compare?.metric ?? "ner"
  const base = compare?.base ?? null
  const varMode = compare?.varMode ?? "pct"
  const showVariance = Boolean(compare?.showVariance)
  const prefs = useProposalFieldPrefs()
  const column = buildColumn(round, sf, measure, fieldCtx ?? {})
  const baseColumn = base ? buildColumn(base, sf, measure, fieldCtx ?? {}) : null
  const layout = statementLayout(prefs, [column], prefs.hideEmpty)
  const cfg = PARTY_CONFIG[round.party]

  const termYrs = round.term / 12
  const value = metricValue(round, sf, measure, metric)
  const headVar = base ? variance(value, metricValue(base, sf, measure, metric), varMode) : null
  const termLabel = Number.isInteger(termYrs) ? `${termYrs} yr` : `${round.term} mo`
  const unitLabel = metric === "npv" ? "8% discount" : MEASURE_SUBLABEL[measure]

  return (
    <div
      className={cn("rounded-xl border border-border bg-card overflow-hidden min-w-0 flex flex-col", compare?.drag && "cursor-grab active:cursor-grabbing", compare?.drag?.dragging && "opacity-50", compare?.drag?.over && "ring-2 ring-primary")}
      draggable={Boolean(compare?.drag)}
      onDragStart={compare?.drag?.onDragStart}
      onDragOver={compare?.drag ? e => { e.preventDefault(); compare.drag?.onDragOver() } : undefined}
      onDrop={compare?.drag ? e => { e.preventDefault(); compare.drag?.onDrop() } : undefined}
      onDragEnd={compare?.drag?.onDragEnd}
    >
      {/* Header: tags and menu on top, then the name and its dates */}
      <div className={cn("px-4 pt-2 pb-3 space-y-2", cfg.divider)}>
        <div className="flex min-h-7 items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            {!round.label.toLowerCase().includes(cfg.pillText.toLowerCase()) && <Badge variant={cfg.tone}>{cfg.pillText}</Badge>}
            {compare?.current && <Badge variant="info">Current</Badge>}
            {compare?.mostLikely && <Badge variant="success">Most likely</Badge>}
            {compare?.validUntil && validityState(compare.validUntil) === "expired" && <Badge variant="destructive">Expired</Badge>}
            {compare?.validUntil && validityState(compare.validUntil) === "soon" && <Badge variant="warning">Expires soon</Badge>}
          </div>
          <span className="flex shrink-0 items-center">
            <ProposalMoreMenu label={round.label} mostLikely={compare?.mostLikely} onMostLikely={compare?.onMostLikely} validUntil={compare?.validUntil} onValidUntil={compare?.onValidUntil} onDraftCounter={compare?.onDraftCounter} />
          </span>
        </div>
        <div className="flex min-w-0 items-start gap-2">
          {compare?.onCheck && !compare.isBaseline && (
            <Checkbox checked={Boolean(compare.checked)} onCheckedChange={c => compare.onCheck?.(Boolean(c))} aria-label={`Compare ${round.label}`} className="mt-0.5 size-3.5" />
          )}
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-semibold text-foreground leading-tight">{round.label}</p>
            <p className="text-xs text-muted-foreground">{fmtDate(round.date)}{compare?.validUntil ? ` · Expires ${fmtDate(compare.validUntil)}` : ""}</p>
          </div>
        </div>
        <div className="flex items-end justify-between gap-1">
          <div>
            <p className="eyebrow text-xs text-muted-foreground mb-1">{METRIC_LABELS[metric]}</p>
            <p className="text-2xl font-bold text-foreground tabular-nums">{fmtMetric(value, metric)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{unitLabel} · {termLabel}</p>
          </div>
          {compare?.isBaseline && (
            <p className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap pb-0.5 text-xs font-medium text-muted-foreground">
              {compare.locked ? <Lock className="h-3 w-3" /> : <Pin className="h-3 w-3" />}Baseline
            </p>
          )}
          {headVar && (
            <div className="pb-0.5 text-right">
              <VarianceText v={headVar} className="text-sm font-bold" />
              {compare?.baseLabel && <p className="max-w-24 truncate text-xxs text-muted-foreground">vs {compare.baseLabel}</p>}
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="pt-2 pb-2 flex items-center border-b border-border/40">
        <Button variant="link" size="sm" className="flex-1 h-auto text-primary" onClick={onDetails}>Details</Button>
        <div className="w-px h-4 bg-border/60" />
        <Button variant="link" size="sm" className="flex-1 h-auto text-primary" onClick={onCashflow}>Cash flow</Button>
      </div>

      {/* KPIs, then the line items that add up */}
      <KpiStrip kpis={withoutLead(layout.kpis, metric)} column={column} base={baseColumn} measure={measure} showVariance={showVariance} varMode={varMode} />
      <div className="flex flex-1 flex-col px-4 py-3">
        <StatementLines items={layout.items} column={column} base={baseColumn} showVariance={showVariance} varMode={varMode} />
      </div>

    </div>
  )
}

type ProposalMeasure = "psf-yr" | "psf-mo" | "total" | "annual" | "monthly"
type ProposalSort = "asc" | "desc"
const ICON_BTN_CLS = "size-8 rounded-full p-0 text-primary border-primary/30 hover:bg-primary/5"
type ProposalView = "cards" | "table"

// Rates first, then dollar totals from largest period to smallest.
const MEASURE_LABELS: Record<ProposalMeasure, string> = {
  "psf-yr":  "$/sf/yr",
  "psf-mo":  "$/sf/mo",
  "total":   "Total term",
  "annual":  "Annual total",
  "monthly": "Monthly total",
}

type ReferenceCardDef = { id: string; group: string; label: string; round: ProposalRound }

const REFERENCE_POOL: ReferenceCardDef[] = [
  {
    id: "budget-2025", group: "Budget", label: "FY 2025 Budget",
    round: { label: "FY 2025 Budget", party: "prior", date: "FY 2025", rent: 68.50, ti: 65, freeRent: 3, term: 84, escalation: "3.0% fixed", options: "None" },
  },
  {
    id: "budget-2024", group: "Budget", label: "FY 2024 Budget",
    round: { label: "FY 2024 Budget", party: "prior", date: "FY 2024", rent: 64.00, ti: 60, freeRent: 2, term: 84, escalation: "3.0% fixed", options: "None" },
  },
  {
    id: "prev-lease-2019", group: "Prior lease", label: "Prior lease (2019)",
    round: { label: "Prior lease (2019)", party: "prior-lease", date: "2019-06-01", rent: 52.00, ti: 45, freeRent: 6, term: 120, escalation: "2.5% fixed", options: "1x5yr @ FMV" },
  },
  {
    id: "prev-lease-2012", group: "Prior lease", label: "Prior lease (2012)",
    round: { label: "Prior lease (2012)", party: "prior-lease", date: "2012-01-15", rent: 38.50, ti: 30, freeRent: 4, term: 120, escalation: "2.0% fixed", options: "None" },
  },
  {
    id: "comp-1", group: "Market comp", label: "Comp: 250 Park Ave",
    round: { label: "250 Park Ave", party: "comp", date: "2025-03-10", rent: 76.00, ti: 80, freeRent: 5, term: 96, escalation: "3.0% fixed", options: "None" },
  },
  {
    id: "comp-2", group: "Market comp", label: "Comp: 1 Vanderbilt",
    round: { label: "1 Vanderbilt", party: "comp", date: "2025-01-20", rent: 88.50, ti: 90, freeRent: 6, term: 120, escalation: "3.5% fixed", options: "1x5yr @ FMV" },
  },
  {
    id: "appraisal-2025", group: "Appraisal", label: "Appraisal (Q1 2025)",
    round: { label: "Appraisal Q1 2025", party: "appraisal", date: "2025-02-01", rent: 74.00, ti: 75, freeRent: 4, term: 96, escalation: "3.0% fixed", options: "None" },
  },
  {
    id: "appraisal-2023", group: "Appraisal", label: "Appraisal (Q2 2023)",
    round: { label: "Appraisal Q2 2023", party: "appraisal", date: "2023-05-15", rent: 67.50, ti: 68, freeRent: 3, term: 96, escalation: "2.75% fixed", options: "None" },
  },
]


type CompareCard = { key: string; kind: "budget" | "reference" | "deal" | "proposal"; round: ProposalRound }

const COMPARE_STORE = "proposals:compare"
const REF_GROUPS = Array.from(new Set(REFERENCE_POOL.map(r => r.group)))
const BASELINE_PERSISTABLE = new Set(["budget", "previous", "underwriting", ...REFERENCE_POOL.map(r => r.id)])

function loadCompareDefaults(): { baseline: string; locked: boolean } {
  try {
    const saved = JSON.parse(localStorage.getItem(COMPARE_STORE) ?? "null")
    if (saved && typeof saved.baseline === "string" && BASELINE_PERSISTABLE.has(saved.baseline)) return { baseline: saved.baseline, locked: Boolean(saved.locked) }
  } catch { /* storage can be blocked */ }
  return { baseline: "budget", locked: false }
}

/** Other deals that can be pulled into the compare view as reference cards. Terms are mocked from each deal's headline numbers. */
function pullableDeals(deal: Deal): (CompareCard & { sub: string })[] {
  const seed = (id: string) => Array.from(id).reduce((a, c) => a + c.charCodeAt(0), 0)
  const priced = DEALS.filter(d => d.id !== deal.id && d.ner > 0 && d.term)
  const picked = [...priced.filter(d => d.asset === deal.asset), ...priced.filter(d => d.asset !== deal.asset)].slice(0, 6)
  return picked.map(d => ({
    key: `deal:${d.id}`,
    kind: "deal" as const,
    sub: d.asset,
    round: {
      label: d.tenant, party: "comp" as const, date: d.lastUpdated, rent: d.ner,
      ti: 60 + (seed(d.id) % 5) * 5, freeRent: 2 + (seed(d.id) % 4), term: d.term ?? 84, escalation: "3.0% fixed", options: "None",
    },
  }))
}

function ProposalsTab({ deal, stageIdx, rounds: roundsProp, onCashflow, onDetails, meta, patch, onBudgets }: { deal: Deal; stageIdx: number; rounds?: ProposalRound[]; onCashflow?: (rounds: ProposalRound[], index: number) => void; onDetails?: (round: ProposalRound) => void; meta: DealMeta; patch: (p: Partial<DealMeta>) => void; onBudgets: (ids: string[]) => void }) {
  const fieldPrefs = useProposalFieldPrefs()
  const [measure, setMeasure] = React.useState<ProposalMeasure>("psf-yr")
  const [sortOrder, setSortOrder] = React.useState<ProposalSort>("desc")
  const [sortOpen, setSortOpen] = React.useState(false)
  const [manualOrder, setManualOrder] = React.useState<string[] | null>(null)
  const [dragKey, setDragKey] = React.useState<string | null>(null)
  const [overKey, setOverKey] = React.useState<string | null>(null)
  const [view, setView] = React.useState<ProposalView>("cards")
  const [selectedRefs, setSelectedRefs] = React.useState<Set<string>>(new Set())
  const [refOpen, setRefOpen] = React.useState(false)
  const [baseline, setBaseline] = React.useState(() => loadCompareDefaults().baseline)
  const [locked, setLocked] = React.useState(() => loadCompareDefaults().locked)
  const [metric, setMetricState] = React.useState<CompareMetric>(() => { try { const m = localStorage.getItem("vts-compare-metric"); return m && m in METRIC_LABELS ? (m as CompareMetric) : "ner" } catch { return "ner" } })
  const setMetric = (m: CompareMetric) => { setMetricState(m); try { localStorage.setItem("vts-compare-metric", m) } catch { /* ignore */ } }
  const [showVariance, setShowVariance] = React.useState(false)
  const [varMode, setVarMode] = React.useState<VarianceMode>("pct")
  const [picked, setPicked] = React.useState<Set<string>>(new Set())
  const uwKey = `vts-underwriting-${deal.id}`
  const [underwriting, setUnderwriting] = React.useState<ProposalRound | null>(() => { try { const v = localStorage.getItem(uwKey); return v ? JSON.parse(v) : null } catch { return null } })
  const [uwOpen, setUwOpen] = React.useState(false)
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [counterTarget, setCounterTarget] = React.useState<ProposalRound | null>(null)
  const saveUnderwriting = (v: Record<string, string>) => {
    const r: ProposalRound = { label: "Underwriting", party: "prior", date: "Underwriting", rent: Number(v.rent), ti: Number(v.ti || 0), freeRent: Number(v.freeRent || 0), term: Number(v.term), escalation: v.escalation || "None", options: "None" }
    setUnderwriting(r); setSelectedRefs(prev => new Set(prev).add("underwriting"))
    try { localStorage.setItem(uwKey, JSON.stringify(r)) } catch { /* ignore */ }
    setUwOpen(false)
  }
  const flags = useProposalFlags(deal.id)
  const mostLikely = flags.mostLikely
  const toggleMostLikely = (label: string) => setMostLikely(deal.id, label)
  const currentLabel = [...rounds0(deal, roundsProp)].reverse().find(r => r.party === "landlord" || r.party === "tenant" || r.party === "agreed")?.label ?? ""

  React.useEffect(() => {
    if (!BASELINE_PERSISTABLE.has(baseline)) return
    try { localStorage.setItem(COMPARE_STORE, JSON.stringify({ baseline, locked })) } catch { /* storage can be blocked */ }
  }, [baseline, locked])

  const rounds = roundsProp ?? buildProposals(deal)
  const pulled = React.useMemo(() => pullableDeals(deal), [deal])

  if (stageIdx < 2) {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
          <FileText className="h-8 w-8 text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground">No proposals yet. This deal is at the {deal.stage} stage.</p>
          <p className="text-xs text-muted-foreground/60">Proposals will appear here once the deal reaches the Proposal stage.</p>
        </div>
      </div>
    )
  }

  const budget: ProposalRound = {
    label: "Budget",
    party: "prior",
    date: "FY 2026",
    rent: deal.budgetNer,
    ti: 70,
    freeRent: 3,
    term: deal.term ?? 84,
    escalation: "3.5% fixed",
    options: "None",
  }

  // Every card that can be compared, with the proposals in the chosen order. Keys of proposals follow the order they were made.
  const proposalCards: CompareCard[] = rounds.map((r, i) => ({ key: `p${i}`, kind: "proposal" as const, round: r }))
  const shownProposals = sortOrder === "asc" ? proposalCards : [...proposalCards].reverse()
  const refCards: CompareCard[] = [
    ...REFERENCE_POOL.filter(r => selectedRefs.has(r.id) || r.id === baseline).map(r => ({ key: r.id, kind: "reference" as const, round: r.round })),
    ...(underwriting && (selectedRefs.has("underwriting") || baseline === "underwriting") ? [{ key: "underwriting", kind: "reference" as const, round: underwriting }] : []),
    ...pulled.filter(d => selectedRefs.has(d.key) || d.key === baseline),
  ]
  const basePool: CompareCard[] = [...refCards, { key: "budget", kind: "budget", round: budget }, ...shownProposals]
  const rank = (k: string) => { const i = manualOrder ? manualOrder.indexOf(k) : -1; return i < 0 ? Number.MAX_SAFE_INTEGER : i }
  const pool = manualOrder ? [...basePool].sort((a, b) => rank(a.key) - rank(b.key)) : basePool

  const effective = baseline === "previous" || pool.some(c => c.key === baseline) ? baseline : "budget"
  const baselineCard = effective === "previous" ? null : pool.find(c => c.key === effective) ?? null
  const ordered = baselineCard ? [baselineCard, ...pool.filter(c => c !== baselineCard)] : pool
  const visible = picked.size > 0 ? ordered.filter(c => c.key === effective || picked.has(c.key)) : ordered

  function baseFor(card: CompareCard): CompareCard | null {
    if (effective === "previous") {
      if (card.kind !== "proposal") return null
      const idx = Number(card.key.slice(1))
      return idx > 0 ? proposalCards[idx - 1] : null
    }
    return baselineCard && baselineCard !== card ? baselineCard : null
  }
  const baseLabel = (b: CompareCard | null) => (b ? (b.kind === "budget" ? "Budget" : b.round.label) : undefined)
  const rounds4cash = visible.map(c => c.round)
  const fieldsEdited = fieldsCustomized(fieldPrefs)
  const ctxFor = (r: ProposalRound): Omit<FieldContext, "sf"> => {
    const idx = rounds.findIndex(x => x.label === r.label)
    const last = idx > 0 ? [...rounds.slice(0, idx)].reverse().find(x => x.party === "landlord" || x.party === "tenant") ?? null : null
    return { dealType: deal.dealType, space: deal.space || deal.floor, budgetNer: deal.budgetNer, prior: rounds.find(x => x.party === "prior-lease") ?? null, last }
  }
  const compareCustomized = fieldsEdited || effective !== "budget" || metric !== "ner" || showVariance || varMode !== "pct" || locked
  function resetCompare() {
    setBaseline("budget"); setMetric("ner"); setShowVariance(false); setVarMode("pct"); setPicked(new Set())
  }

  function toggleRef(id: string) {
    setSelectedRefs(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }
  function dropOn(target: string) {
    if (dragKey && dragKey !== target && target !== effective && dragKey !== effective) {
      const keys = ordered.map(c => c.key).filter(k => k !== dragKey)
      keys.splice(keys.indexOf(target), 0, dragKey)
      setManualOrder(keys)
    }
    setDragKey(null); setOverKey(null)
  }
  function dragProps(key: string) {
    if (key === effective) return undefined
    return {
      onDragStart: () => setDragKey(key),
      onDragOver: () => { if (overKey !== key) setOverKey(key) },
      onDrop: () => dropOn(key),
      onDragEnd: () => { setDragKey(null); setOverKey(null) },
      dragging: dragKey === key,
      over: overKey === key && dragKey !== null && dragKey !== key,
    }
  }
  function togglePicked(key: string, on: boolean) {
    setPicked(prev => {
      const next = new Set(prev)
      if (on) next.add(key); else next.delete(key)
      return next
    })
  }

  // A set layout for leasing committee: one row per proposal with the same terms and totals every time.
  function exportCommittee(kind: "html" | "csv") {
    const cards = visible
    const rowsOut = cards.map(c => {
      const a = roundAmounts(c.round, deal.sf)
      const base = baseFor(c)
      return [
        c.round.label + (c === baselineCard ? " (baseline)" : ""),
        c.round.rent.toFixed(2),
        metricValue(c.round, deal.sf, "psf-yr", "ner").toFixed(2),
        metricValue(c.round, deal.sf, "psf-yr", "avg").toFixed(2),
        metricValue(c.round, deal.sf, "psf-yr", "gaap").toFixed(2),
        String(c.round.term),
        String(c.round.freeRent),
        c.round.ti.toFixed(2),
        Math.round(-a.ti).toString(),
        Math.round(-a.commission).toString(),
        Math.round(metricValue(c.round, deal.sf, "total", "npv")).toString(),
        base ? (metricValue(c.round, deal.sf, "psf-yr", "ner") - metricValue(base.round, deal.sf, "psf-yr", "ner")).toFixed(2) : "",
      ]
    })
    const header = ["Proposal", "Base rent $/sf/yr", "NER $/sf/yr", "Average rent $/sf/yr", "GAAP rent $/sf/yr", "Term months", "Free rent months", "TI $/sf", "Total TI $", "Total commissions $", "NPV $", "NER vs baseline $/sf"]
    const name = `committee-${deal.tenant.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
    if (kind === "csv") { downloadCsv(`${name}.csv`, header, rowsOut); return }
    const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;")
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(deal.tenant)} leasing committee summary</title><style>body{font-family:system-ui,sans-serif;margin:32px;color:#111}h1{font-size:20px;margin:0 0 4px}p{margin:0 0 16px;color:#555}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #ddd;padding:6px 8px;text-align:right}th:first-child,td:first-child{text-align:left}th{background:#f4f4f5}@media print{body{margin:12px}}</style></head><body><h1>${esc(deal.tenant)}, leasing committee summary</h1><p>${esc(deal.asset)}${deal.space ? ", " + esc(deal.space) : ""}, ${deal.sf.toLocaleString()} sf. Baseline: ${esc(baselineCard?.round.label ?? "none")}.</p><table><thead><tr>${header.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rowsOut.map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></body></html>`
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }))
    window.open(url, "_blank")
  }

  // Everything the baseline can be, in groups. Flat list feeds the closed select its label.
  const baselineGroups: { label: string; items: { value: string; label: string }[] }[] = [
    { label: "Budget", items: [{ value: "budget", label: "FY 2026 budget" }, ...REFERENCE_POOL.filter(r => r.group === "Budget").map(r => ({ value: r.id, label: r.label }))] },
    { label: "This deal", items: [{ value: "previous", label: "Previous proposal" }, ...proposalCards.map(c => ({ value: c.key, label: c.round.label }))] },
    ...(underwriting ? [{ label: "Underwriting", items: [{ value: "underwriting", label: "Underwriting" }] }] : []),
    ...["Prior lease", "Appraisal", "Market comp"].map(g => ({ label: g, items: REFERENCE_POOL.filter(r => r.group === g).map(r => ({ value: r.id, label: r.label })) })),
    { label: "Other deals", items: pulled.map(d => ({ value: d.key, label: `${d.round.label}, ${d.sub}` })) },
  ]
  const baselineItems = baselineGroups.flatMap(g => g.items)

  return (
    <div className="flex flex-col gap-5">
      {/* Filter bar */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {/* Measure chips */}
        <ToggleGroup type="single" value={measure} onValueChange={v => { if (typeof v === "string" && v) setMeasure(v as ProposalMeasure) }} className={FILTER_TAB_GROUP_CLS} aria-label="Show amounts as">
          {(Object.keys(MEASURE_LABELS) as ProposalMeasure[]).map(m => (
            <ToggleGroupItem key={m} value={m} size="sm" className={FILTER_TAB_ITEM_CLS}>{MEASURE_LABELS[m]}</ToggleGroupItem>
          ))}
        </ToggleGroup>
        {/* Sort */}
        <Popover open={sortOpen} onOpenChange={setSortOpen}>
          <Tooltip>
            <TooltipTrigger render={<PopoverTrigger render={<Button variant="outline" size="icon" aria-label="Sort proposals"
              className={ICON_BTN_CLS} />} />}>
              <ArrowUpDown className="h-3.5 w-3.5" />
            </TooltipTrigger>
            <TooltipContent>Sort</TooltipContent>
          </Tooltip>
          <PopoverContent align="start" className="w-44 p-1">
            {([["desc", "Newest first"], ["asc", "Oldest first"]] as const).map(([val, label]) => (
              <Button key={val} variant="ghost" size="sm" className="w-full justify-between" onClick={() => { setSortOrder(val); setManualOrder(null); setSortOpen(false) }}>
                {label}
                {sortOrder === val && <Check className="h-3.5 w-3.5 text-primary" />}
              </Button>
            ))}
          </PopoverContent>
        </Popover>

        {/* Add reference cards */}
        <Popover open={refOpen} onOpenChange={setRefOpen}>
          <Tooltip>
            <TooltipTrigger render={<PopoverTrigger render={<Button
              variant="outline" size="icon" aria-label="Compare against"
              className={cn("relative", ICON_BTN_CLS, selectedRefs.size > 0 && "bg-primary/10")}
            />} />}>
              <Plus className="h-3.5 w-3.5" />
              {selectedRefs.size > 0 && (
                <Badge size="icon" className="absolute -right-1.5 -top-1.5 font-bold">
                  {selectedRefs.size}
                </Badge>
              )}
            </TooltipTrigger>
            <TooltipContent>Compare against</TooltipContent>
          </Tooltip>
          <PopoverContent align="start" className="max-h-[70vh] w-80 overflow-y-auto p-2">
            <div className="flex items-center justify-between mb-1.5 px-1">
              <span className="text-xs font-semibold text-foreground">Compare against</span>
              {selectedRefs.size > 0 && (
                <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setSelectedRefs(new Set())}>
                  Clear all
                </Button>
              )}
            </div>
            <div className="mb-3">
              <ProposalInputs deal={deal} meta={meta} patch={patch} onBudgets={onBudgets} />
            </div>
            <div className="mb-2">
              <p className="text-xxs font-semibold uppercase tracking-wider text-muted-foreground px-2 pb-1">Underwriting</p>
              {underwriting && (
                <label className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted cursor-pointer text-sm">
                  <Checkbox checked={selectedRefs.has("underwriting")} onCheckedChange={() => toggleRef("underwriting")} className="size-3.5" />
                  Underwriting
                </label>
              )}
              <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => setUwOpen(true)}>{underwriting ? "Edit underwriting terms" : "Enter underwriting terms"}</Button>
            </div>
            {REF_GROUPS.map(group => (
              <div key={group} className="mb-2">
                <p className="text-xxs font-semibold uppercase tracking-wider text-muted-foreground px-2 pb-1">{group}</p>
                {REFERENCE_POOL.filter(r => r.group === group).map(ref => (
                  <label key={ref.id} className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted cursor-pointer text-sm">
                    <Checkbox
                      checked={selectedRefs.has(ref.id)}
                      onCheckedChange={() => toggleRef(ref.id)}
                      className="size-3.5"
                    />
                    {ref.label}
                  </label>
                ))}
              </div>
            ))}
            {pulled.length > 0 && (
              <div className="mb-1">
                <p className="text-xxs font-semibold uppercase tracking-wider text-muted-foreground px-2 pb-1">Other deals</p>
                {pulled.map(d => (
                  <label key={d.key} className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted cursor-pointer text-sm">
                    <Checkbox checked={selectedRefs.has(d.key)} onCheckedChange={() => toggleRef(d.key)} className="size-3.5" />
                    <span className="min-w-0 flex-1 truncate">{d.round.label}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{d.sub === deal.asset ? "This asset" : d.sub}</span>
                  </label>
                ))}
              </div>
            )}
          </PopoverContent>
        </Popover>

        {/* Show or hide proposals */}
        <Popover>
          <Tooltip>
            <TooltipTrigger render={<PopoverTrigger render={<Button variant="outline" size="icon" aria-label="Choose proposals to show"
              className={cn("relative", ICON_BTN_CLS, picked.size > 0 && "bg-primary/10")} />} />}>
              <Eye className="h-3.5 w-3.5" />
              <Badge size="sm" className="absolute -right-1.5 -top-1.5 min-w-4 font-bold">
                {visible.length}
              </Badge>
            </TooltipTrigger>
            <TooltipContent>Showing {visible.length} of {ordered.length}</TooltipContent>
          </Tooltip>
          <PopoverContent align="start" className="w-64 p-2">
            <div className="flex items-center justify-between mb-1.5 px-1">
              <span className="text-xs font-semibold text-foreground">Showing {visible.length} of {ordered.length}</span>
              {picked.size > 0 && (
                <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setPicked(new Set())}>
                  Show all
                </Button>
              )}
            </div>
            {ordered.map(c => {
              const shown = visible.some(v => v.key === c.key)
              const isBase = c.key === effective
              return (
                <label
                  key={c.key}
                  className={cn("flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted cursor-pointer text-sm", dragProps(c.key)?.dragging && "opacity-50", dragProps(c.key)?.over && "ring-1 ring-primary")}
                  draggable={!isBase}
                  onDragStart={dragProps(c.key)?.onDragStart}
                  onDragOver={e => { if (!isBase) { e.preventDefault(); dragProps(c.key)?.onDragOver() } }}
                  onDrop={e => { e.preventDefault(); dropOn(c.key) }}
                  onDragEnd={dragProps(c.key)?.onDragEnd}
                >
                  <GripVertical className={cn("h-3.5 w-3.5 shrink-0 text-muted-foreground/50", isBase && "invisible")} />
                  <Checkbox
                    checked={shown}
                    disabled={isBase}
                    onCheckedChange={on => {
                      const current = new Set(visible.map(v => v.key))
                      if (on) current.add(c.key); else current.delete(c.key)
                      setPicked(current.size >= ordered.length ? new Set() : current)
                    }}
                    className="size-3.5"
                  />
                  <span className="min-w-0 flex-1 truncate">{c.round.label}</span>
                  {isBase && <span className="shrink-0 text-xs text-muted-foreground">Baseline</span>}
                </label>
              )
            })}
          </PopoverContent>
        </Popover>

        <div className="ml-auto flex items-center gap-1.5">
          <Button variant="outline" size="icon" aria-label="Card view" onClick={() => setView("cards")}
            className={cn(ICON_BTN_CLS, view === "cards" && "bg-primary/10")}>
            <LayoutGrid className="h-3.5 w-3.5" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Table view" onClick={() => setView("table")}
            className={cn(ICON_BTN_CLS, view === "table" && "bg-primary/10")}>
            <Table2 className="h-3.5 w-3.5" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="Export comparison" className={ICON_BTN_CLS} />}>
              <Download className="h-3.5 w-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => exportCommittee("html")}>Committee summary (opens as a page to print)</DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportCommittee("csv")}>Excel (CSV)</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" size="icon" aria-label="Compare settings" onClick={() => setSettingsOpen(true)}
            className={cn(ICON_BTN_CLS, compareCustomized && "bg-primary/10")}>
            <Settings className="h-3.5 w-3.5" />
          </Button>
          <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
            <SheetContent side="right" className="flex w-[28rem] max-w-full flex-col gap-0 p-0 sm:max-w-[28rem]">
             <SheetHeader className="border-b border-border">
               <SheetTitle>Compare settings</SheetTitle>
               <SheetDescription>Choose what to compare on and which KPIs and lines to show.</SheetDescription>
             </SheetHeader>
             <Tabs defaultValue="fields" className="min-h-0 flex-1 gap-0">
              <TabsList variant="line" className="w-full justify-start rounded-none border-b border-border px-3">
                <TabsTrigger value="fields">KPIs and lines</TabsTrigger>
                <TabsTrigger value="compare">Compare</TabsTrigger>
              </TabsList>
              <TabsContent value="compare" className="flex-1 overflow-y-auto">
              <div className="flex flex-col gap-2 px-4 py-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-foreground">Compare on</p>
                  {compareCustomized && (
                    <Button variant="ghost" size="sm" className="h-7 px-2 text-muted-foreground" disabled={locked} onClick={resetCompare}>Reset</Button>
                  )}
                </div>
                <ToggleGroup type="single" value={metric} onValueChange={v => { if (typeof v === "string" && v) setMetric(v as CompareMetric) }} className={cn(FILTER_TAB_GROUP_CLS, "w-full")} aria-label="Compare on">
                  {(Object.keys(METRIC_LABELS) as CompareMetric[]).map(m => (
                    <ToggleGroupItem key={m} value={m} size="sm" className={cn(FILTER_TAB_ITEM_CLS, "flex-1")}>{METRIC_LABELS[m]}</ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
              <Separator />

              <div className="flex flex-col gap-4 px-4 py-3">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-foreground">Compare to</p>
                    <Tooltip>
                      <TooltipTrigger render={
                        <Button variant="ghost" size="sm" aria-label={locked ? "Unlock baseline" : "Lock baseline"} aria-pressed={locked}
                          onClick={() => setLocked(l => !l)}
                          className={cn("h-7 gap-1.5 px-2", locked ?"text-primary":"text-muted-foreground")} />
                      }>
                        {locked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
                        {locked ? "Locked" : "Lock"}
                      </TooltipTrigger>
                      <TooltipContent className="max-w-56">{locked ? "The baseline is locked for everyone. Unlock to change it." : "Lock the baseline so it stays put"}</TooltipContent>
                    </Tooltip>
                  </div>
                  <Select items={baselineItems} value={effective} onValueChange={v => { if (v) { setBaseline(v as string); setPicked(new Set()) } }} disabled={locked}>
                    <SelectTrigger className="w-full" aria-label="Baseline"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {baselineGroups.filter(g => g.items.length > 0).map(g => (
                        <SelectGroup key={g.label}>
                          <SelectLabel>{g.label}</SelectLabel>
                          {g.items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}
                        </SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span>
                      <span className="block text-sm font-medium text-foreground">Show variances</span>
                      <span className="block text-xs text-muted-foreground">Add the difference to every line</span>
                    </span>
                    <Switch size="sm" checked={showVariance} onCheckedChange={setShowVariance} aria-label="Show variances" />
                  </label>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-foreground">Variance as</span>
                    <ToggleGroup type="single" value={varMode} onValueChange={v => { if (typeof v === "string" && v) setVarMode(v as VarianceMode) }} className={FILTER_TAB_GROUP_CLS} aria-label="Show variance as">
                      <ToggleGroupItem value="pct" size="sm" className={FILTER_TAB_ITEM_CLS}>%</ToggleGroupItem>
                      <ToggleGroupItem value="abs" size="sm" className={FILTER_TAB_ITEM_CLS}>$</ToggleGroupItem>
                    </ToggleGroup>
                  </div>
                </div>
              </div>
              </TabsContent>
              <TabsContent value="fields" className="min-h-0 flex-1">
                <ProposalFieldsPanel />
              </TabsContent>
             </Tabs>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <CounterLoiDialog
        open={counterTarget !== null}
        onOpenChange={o => { if (!o) setCounterTarget(null) }}
        dealKey={deal.id}
        tenant={deal.tenant}
        tenantAsk={counterTarget}
        start={{ rent: budget.rent, ti: budget.ti, freeRent: budget.freeRent, term: budget.term, escalation: budget.escalation, options: budget.options }}
      />

      <RecordFormDialog
        open={uwOpen}
        onOpenChange={setUwOpen}
        title="Underwriting terms"
        description="The terms this deal was underwritten to. Compare proposals against them like any other baseline."
        submitLabel="Save underwriting"
        idPrefix="uw"
        fields={[
          { key: "rent", label: "Base rent", section: "Terms", type: "number", required: true, positive: true, suffix: "$/sf/yr" },
          { key: "term", label: "Term", section: "Terms", type: "number", required: true, positive: true, suffix: "months" },
          { key: "ti", label: "Tenant improvements", section: "Terms", type: "number", suffix: "$/sf" },
          { key: "freeRent", label: "Free rent", section: "Terms", type: "number", suffix: "months" },
          { key: "escalation", label: "Escalation", section: "Terms", type: "text" },
        ]}
        initial={{ rent: underwriting ? String(underwriting.rent) : "", term: underwriting ? String(underwriting.term) : String(deal.term ?? 84), ti: underwriting ? String(underwriting.ti) : "", freeRent: underwriting ? String(underwriting.freeRent) : "", escalation: underwriting?.escalation ?? "" }}
        onSave={saveUnderwriting}
      />

      {view === "cards" && (
        <div className={cn("grid gap-3", showVariance ? "grid-cols-[repeat(auto-fill,minmax(300px,1fr))]" : "grid-cols-[repeat(auto-fill,minmax(220px,1fr))]")}>
          {visible.map((c, i) => {
            const b = baseFor(c)
            return (
              <ProposalCard
                key={c.key}
                round={c.round}
                sf={deal.sf}
                measure={measure}
                fieldCtx={ctxFor(c.round)}
                compare={{
                  base: b?.round ?? null,
                  baseLabel: baseLabel(b),
                  isBaseline: c === baselineCard,
                  locked,
                  metric,
                  showVariance,
                  varMode,
                  checked: picked.has(c.key),
                  onCheck: on => togglePicked(c.key, on),
                  mostLikely: c.kind === "proposal" && mostLikely === c.round.label,
                  onMostLikely: c.kind === "proposal" ? () => toggleMostLikely(c.round.label) : undefined,
                  onDraftCounter: c.kind === "proposal" && c.round.party === "tenant" ? () => setCounterTarget(c.round) : undefined,
                  current: c.kind === "proposal" && c.round.label === currentLabel,
                  validUntil: c.kind === "proposal" ? flags.validUntil[c.round.label] : undefined,
                  onValidUntil: c.kind === "proposal" ? (d: string) => setValidUntil(deal.id, c.round.label, d) : undefined,
                  drag: dragProps(c.key),
                }}
                onCashflow={() => onCashflow?.(rounds4cash, i)}
                onDetails={() => onDetails?.(c.round)}
              />
            )
          })}
        </div>
      )}

      {view === "table" && (() => {
        const cols = baselineCard && visible.includes(baselineCard) ? [baselineCard, ...visible.filter(c => c !== baselineCard)] : visible
        const columns: StatementColumn[] = cols.map(c => buildColumn(c.round, deal.sf, measure, ctxFor(c.round)))
        const baseColumns = cols.map(c => { const b = baseFor(c); return b ? buildColumn(b.round, deal.sf, measure, ctxFor(b.round)) : null })
        const layout = statementLayout(fieldPrefs, columns, fieldPrefs.hideEmpty)
        const kpiDefs = withoutLead(layout.kpis, metric)
        return (
          <div className="overflow-hidden rounded-xl border border-border">
              <Table containerProps={{ className: "max-h-[70vh] overflow-auto" }}>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="sticky left-0 top-0 z-30 h-auto w-56 min-w-56 border-r border-border bg-muted py-3 align-top">Line item</TableHead>
                    {cols.map((c, i) => {
                      const r = c.round
                      const cfg = PARTY_CONFIG[r.party]
                      return (
                        <TableHead key={c.key} className="sticky top-0 z-20 h-auto min-w-44 bg-muted py-3 align-top whitespace-normal">
                          <div className="flex min-h-7 items-center justify-end">
                            {c.kind === "proposal" && (
                              <ProposalMoreMenu label={r.label} mostLikely={mostLikely === r.label} onMostLikely={() => toggleMostLikely(r.label)} validUntil={flags.validUntil[r.label]} onValidUntil={(d: string) => setValidUntil(deal.id, r.label, d)} onDraftCounter={r.party === "tenant" ? () => setCounterTarget(r) : undefined} />
                            )}
                          </div>
                          <div className="text-right font-semibold text-foreground">{r.label}</div>
                          <div className="flex min-h-5 flex-wrap justify-end gap-1 pt-1">
                            {!r.label.toLowerCase().includes(cfg.pillText.toLowerCase()) && <Badge variant={cfg.tone}>{cfg.pillText}</Badge>}
                            {c === baselineCard && <Badge variant="neutral">Baseline</Badge>}
                            {c.kind === "proposal" && r.label === currentLabel && <Badge variant="info">Current</Badge>}
                            {c.kind === "proposal" && mostLikely === r.label && <Badge variant="success">Most likely</Badge>}
                          </div>
                          <Button variant="link" size="sm" className="ml-auto flex h-auto px-0 pt-1" onClick={() => onCashflow?.(rounds4cash, i)}>Cash flow</Button>
                        </TableHead>
                      )
                    })}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow className="bg-background">
                    <TableCell className="sticky left-0 z-10 w-56 min-w-56 border-r border-border bg-background font-semibold text-foreground">{METRIC_LABELS[metric]}</TableCell>
                    {cols.map(c => {
                      const b = baseFor(c)
                      const value = metricValue(c.round, deal.sf, measure, metric)
                      const v = b ? variance(value, metricValue(b.round, deal.sf, measure, metric), varMode) : null
                      return (
                        <TableCell key={c.key} className={cn("text-right tabular-nums whitespace-nowrap font-semibold text-foreground", c === baselineCard)}>
                          {fmtMetric(value, metric)}
                          <div className="text-xxs font-medium"><VarianceText v={v} /></div>
                        </TableCell>
                      )
                    })}
                  </TableRow>
                  {kpiDefs.map(def => (
                    <TableRow key={`kpi-${def.id}`} className="bg-background">
                      <TableCell className="sticky left-0 z-10 w-56 min-w-56 border-r border-border bg-background font-medium text-foreground">{def.label}</TableCell>
                      {columns.map((col, ci) => {
                        const cell = col.cells[def.id]
                        const v = showVariance ? cellVariance(def, cell, baseColumns[ci]?.cells[def.id], varMode) : null
                        return (
                          <TableCell key={cols[ci].key} className={cn("text-right tabular-nums whitespace-nowrap font-medium text-foreground", cols[ci] === baselineCard)}>
                            {cell.value && def.kind === "money" ? withDollar(cell.text) : cell.text}
                            {v && <div className="text-xxs font-medium"><VarianceText v={v} /></div>}
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  ))}
                  {layout.items.map(item => {
                    if (item.kind === "section") {
                      return (
                        <TableRow key={`s-${item.id}`} className="bg-muted hover:bg-muted">
                          <TableCell className="sticky left-0 z-10 border-r border-border bg-muted py-2 text-xs font-semibold text-foreground">{item.label}</TableCell>
                          {cols.map(c => <TableCell key={c.key} className="py-2" />)}
                        </TableRow>
                      )
                    }
                    const def = item.def
                    return (
                      <TableRow key={def.id} className="bg-background">
                        <TableCell className={cn("sticky left-0 z-10 w-56 min-w-56 border-r border-border bg-background", def.total ? "font-semibold text-foreground" : "text-muted-foreground", def.child && "pl-6", def.memo && "italic")}>{def.label}</TableCell>
                        {columns.map((col, ci) => {
                          const cell = col.cells[def.id]
                          const v = showVariance ? cellVariance(def, cell, baseColumns[ci]?.cells[def.id], varMode) : null
                          return (
                            <TableCell key={cols[ci].key} className={cn(
                              "text-right tabular-nums whitespace-nowrap",
                              cols[ci] === baselineCard,
                              def.total ? "font-semibold text-foreground" : "text-foreground/80",
                              def.id === "net_cash_flow" && cell.raw !== null && cell.raw > 0 && "text-success"
                            )}>
                              {cell.value ? dollarPrefix(def) : ""}{cell.text}
                              {v && <div className="text-xxs font-medium"><VarianceText v={v} /></div>}
                            </TableCell>
                          )
                        })}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
          </div>
        )
      })()}
    </div>
  )
}

// ─── Tasks tab ────────────────────────────────────────────────────────────────

type TaskItem = { id: number; label: string; done: boolean; required?: boolean; due?: string; assignee?: string }

const STAGE_TASKS: Record<StageValue, TaskItem[]> = {
  "Inquiry":   [
    { id: 1,  label: "Qualify tenant requirements",      done: false, required: true },
    { id: 2,  label: "Schedule intro call",              done: false, required: true },
    { id: 3,  label: "Add to deal pipeline",             done: true },
  ],
  "Touring":   [
    { id: 4,  label: "Prepare tour itinerary",           done: true,  required: true },
    { id: 5,  label: "Collect tenant feedback",          done: false, required: true },
    { id: 6,  label: "Shortlist top 2 spaces",            done: false },
    { id: 7,  label: "Schedule follow-up tour",          done: false },
  ],
  "Proposal":  [
    { id: 8,  label: "Draft initial proposal",           done: true,  required: true },
    { id: 9,  label: "Review proposal with landlord",    done: false, required: true },
    { id: 10, label: "Send proposal to tenant",          done: false, required: true },
  ],
  "LOI":       [
    { id: 11, label: "Counter lease terms",              done: false, required: true },
    { id: 12, label: "Align on TI allowance",            done: false, required: true },
    { id: 13, label: "Confirm free rent period",         done: true },
    { id: 14, label: "Get legal review of redlines",     done: false },
    { id: 24, label: "Get the TI estimate",              done: false, required: true, assignee: "TI team" },
    { id: 25, label: "Finance review against budget",    done: false, assignee: "Finance" },
  ],
  "Legal":     [
    { id: 15, label: "Review redlines with counsel",     done: false, required: true },
    { id: 16, label: "Resolve subleasing rights flag",   done: false, required: true },
    { id: 17, label: "Confirm TI escalation clause",     done: true },
    { id: 27, label: "Prepare the lease draft",          done: false, required: true, assignee: "Legal" },
    { id: 28, label: "Confirm the latest redline version", done: false, assignee: "Legal" },
    { id: 29, label: "Write the lease summary for leadership", done: false, assignee: "Legal" },
  ],
  "Lease Out": [
    { id: 18, label: "Collect signatures from tenant",   done: false, required: true },
    { id: 19, label: "Collect signatures from landlord", done: false, required: true },
    { id: 20, label: "File executed lease",              done: false },
    { id: 30, label: "Send for e-signature",             done: false, required: true, assignee: "Legal" },
    { id: 31, label: "Review the lease diff against the LOI", done: false, assignee: "Legal" },
  ],
  "Executed":  [
    { id: 21, label: "Archive deal documents",           done: true },
    { id: 22, label: "Send close announcement",          done: false },
    { id: 23, label: "Log commission details",           done: false },
    { id: 32, label: "Create the tenant in accounting",  done: false, assignee: "Finance" },
    { id: 33, label: "Tell marketing about the opening", done: false, assignee: "Marketing" },
    { id: 34, label: "Notify the property team and create buildout tasks", done: false, assignee: "Property" },
    { id: 35, label: "File the executed lease in the doc vault", done: false, assignee: "Legal" },
  ],
}

const TASKS_SHOW_STAGES: StageValue[] = ["Inquiry", "Touring", "Proposal", "LOI", "Legal", "Lease Out", "Executed"]

/** A deal at a stage has its required tasks from earlier stages done. */
const initialDone = (stage: StageValue) => {
  const at = ALL_STAGES.indexOf(stage)
  const m: Record<number, boolean> = {}
  ALL_STAGES.forEach((s, i) => STAGE_TASKS[s].forEach(t => { m[t.id] = t.done || (i < at && Boolean(t.required)) }))
  return m
}

type Completion = { by: string; on: string }
const NO_ASSIGNEES: Record<number, string> = {}
const NO_COMPLETIONS: Record<number, Completion> = {}

function TasksTab({ stage, dealId, doneMap, setDoneMap, fresh, onLog }: {
  stage: StageValue
  status?: DealStatus
  dealId?: string
  doneMap: Record<number, boolean>
  setDoneMap: React.Dispatch<React.SetStateAction<Record<number, boolean>>>
  /** Tasks added by the last stage change. */
  fresh: Set<number>
  onLog?: (entry: { kind: FeedEntry["kind"]; message: string }) => void
}) {
  const [hideCompleted, setHideCompleted] = React.useState(false)
  const [assignees, setAssignees] = useDealState<Record<number, string>>(dealId ?? "tasks-local", "task-assignees", NO_ASSIGNEES)
  const [completions, setCompletions] = useDealState<Record<number, Completion>>(dealId ?? "tasks-local", "task-completions", NO_COMPLETIONS)

  const toggle = (id: number) => {
    const task = ALL_STAGES.flatMap(s => STAGE_TASKS[s]).find(t => t.id === id)
    // Required tasks that are done stay done, so the stage checks keep meaning something.
    if (task?.required && doneMap[id]) return
    if (task) onLog?.({ kind: "update", message: `${doneMap[id] ? "Reopened" : "Completed"} task: ${task.label}.` })
    setCompletions(prev => { const next = { ...prev }; if (doneMap[id]) delete next[id]; else next[id] = { by: ME, on: todayLabel() }; return next })
    setDoneMap(prev => ({ ...prev, [id]: !prev[id] }))
  }
  const reset = () => setDoneMap(initialDone(stage))

  // Newest first: the current stage on top, then the stages before it. Inside a stage the latest task comes first.
  const currentIdx = ALL_STAGES.indexOf(stage)
  const visibleStages = TASKS_SHOW_STAGES.filter(s => ALL_STAGES.indexOf(s) <= currentIdx).reverse()

  const health = getDealHealth(dealId, stage)
  const healthRecs = health.recs

  return (
    <TooltipProvider>
      <div className="flex flex-col gap-0">
        {/* Toolbar */}
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setHideCompleted(v => !v)}
            aria-pressed={hideCompleted}
            className={cn("h-7 px-2.5 gap-1 text-primary border-primary/30 hover:bg-primary/5", hideCompleted &&"bg-primary/10")}
          >
            Hide completed
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={reset}
            className="h-7 px-2.5 gap-1 text-primary border-primary/30 hover:bg-primary/5 ml-auto"
          >
            Reset all tasks
          </Button>
        </div>

        <div className="flex flex-col gap-3 pt-3">
          {/* Deal Health suggestions — styled as agent card, matching UpdateCard agent style */}
          {healthRecs.length > 0 && (
            <div className="mx-0 rounded-xl border border-primary/20 bg-primary/5 p-4 flex flex-col gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <HeartPulse className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground leading-none">Deal Health</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{health.label}</p>
                </div>
                <Badge variant="info"><Zap data-icon="inline-start" />Agent</Badge>
              </div>
              <div className="flex flex-col gap-1.5 pl-[42px]">
                {healthRecs.map(r => {
                  const agent = AGENTS.find(a => a.id === r.agentId)
                  return (
                    <div key={r.action} className="flex items-center gap-2">
                      <p className="text-sm text-foreground/80 flex-1 leading-snug">{r.action}</p>
                      {agent && (
                        <Button variant="outline" size="sm" className="shrink-0 h-7 text-primary border-primary/30 hover:bg-primary/5">
                          {REC_ACTION[r.agentId] ?? "Take action"}
                        </Button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Stage sections */}
          {visibleStages.map(s => {
            const tasks = [...STAGE_TASKS[s]].reverse()
            const filtered = hideCompleted ? tasks.filter(t => !doneMap[t.id]) : tasks
            if (filtered.length === 0) return null
            const isCurrent = s === stage
            return (
              <div key={s} className="flex flex-col gap-1">
                <div className="flex items-center gap-2 px-0.5 pb-1">
                  <span className={cn("text-sm font-semibold", isCurrent ? "text-foreground" : "text-muted-foreground")}>{s}</span>
                  {isCurrent && (
                    <Badge variant="info">Current</Badge>
                  )}
                </div>
                {filtered.map(task => {
                  const done = doneMap[task.id]
                  return (
                    <div
                      key={task.id}
                      onClick={() => toggle(task.id)}
                      className={cn(
                        "flex items-start gap-3 px-3 py-2.5 rounded-xl border bg-card cursor-pointer transition-colors hover:bg-muted/40 group",
                        done ? "border-border/50" : "border-border"
                      )}
                    >
                      {done && task.required && <Tooltip><TooltipTrigger render={<span className="mt-0.5 shrink-0" />}><Lock className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger><TooltipContent side="left" className="max-w-[200px] text-xs">Required tasks cannot be reopened once completed.</TooltipContent></Tooltip>}
                      {/* Circle checkbox */}
                      <div className={cn(
                        "mt-0.5 shrink-0 h-4 w-4 rounded-full border-2 flex items-center justify-center transition-colors",
                        done ? "bg-primary border-primary" : "border-border group-hover:border-primary/60"
                      )}>
                        {done && <Check className="h-2.5 w-2.5 text-primary-foreground" strokeWidth={3} />}
                      </div>

                      {/* Label + subtext */}
                      <div className="flex-1 min-w-0">
                        <p className={cn("text-sm font-medium leading-snug", done ? "line-through text-muted-foreground" : "text-foreground")}>
                          {task.label}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2" onClick={e => e.stopPropagation()}>
                          <Select items={TEAM.map(t => ({ value: t, label: t }))} value={assignees[task.id] ?? (task.assignee && TEAM.includes(task.assignee) ? task.assignee : null)} onValueChange={v => { if (v) setAssignees(prev => ({ ...prev, [task.id]: v as string })) }}>
                            <SelectTrigger aria-label={`Assignee for ${task.label}`} size="sm" className="h-6 w-auto border-0 px-1 text-xs text-muted-foreground shadow-none"><SelectValue placeholder={task.assignee ?? "Assign task"} /></SelectTrigger>
                            <SelectContent>{TEAM.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                          </Select>
                          {done && completions[task.id] && <span className="text-xs text-muted-foreground">Completed by {completions[task.id].by}, {completions[task.id].on}</span>}
                        </div>
                      </div>

                      {fresh.has(task.id) && !done && (
                        <Badge variant="info" className="mt-0.5 shrink-0">New</Badge>
                      )}

                      {/* Required indicator */}
                      {task.required && !done && (
                        <Tooltip>
                          <TooltipTrigger>
                            <div className="shrink-0 mt-0.5 flex items-center gap-1">
                              <span className="text-sm font-bold text-warning leading-none">*</span>
                              <span className="text-xs font-medium text-warning">Required</span>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent side="left" className="max-w-[200px] text-xs">
                            Expected before this stage ends. It does not stop the deal from moving.
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
    </TooltipProvider>
  )
}

// ─── Encumbrances tab ─────────────────────────────────────────────────────────

const RIGHT_TYPES = ["ROFO", "ROFR", "Expansion Option", "Termination Option", "Contraction Option"]
const digits = (v: string) => v.replace(/\D/g, "")

/** Rights that affect a deal: the hand-written ones, else the rights held in leases on its space or floor, or by the same tenant at the asset. */
function dealEncumbrances(deal: Deal): EncumbranceItem[] {
  const fixed = DEAL_ENCUMBRANCES[deal.id]
  if (fixed) return fixed
  const items: EncumbranceItem[] = []
  LEASES.filter(l => l.asset === deal.asset && l.leaseStatus === "In Place" && l.options.some(o => RIGHT_TYPES.includes(o))
    && ((digits(l.suite) && digits(l.suite) === digits(deal.space)) || (l.floor && l.floor === deal.floor) || l.tenant === deal.tenant))
    .forEach(l => l.options.filter(o => RIGHT_TYPES.includes(o)).forEach(o => items.push({
      optionType: o,
      holder: l.tenant,
      suite: l.suite ? (/^\d/.test(l.suite) ? `Suite ${l.suite}` : l.suite) : l.floor,
      floor: l.floor,
      sf: l.sf,
      priority: items.length + 1,
      expiry: new Date(l.lxd).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      notes: `Held under the in-place lease for ${l.tenant}.`,
    })))
  return items
}

type EncumbranceItem = {
  optionType: string
  holder: string
  suite: string
  floor: string
  sf: number
  priority: number
  expiry?: string
  notes?: string
}

const DEAL_ENCUMBRANCES: Record<string, EncumbranceItem[]> = {
  "d00": [
    { optionType: "ROFO", holder: "Sullivan & Cromwell", suite: "Space 0800", floor: "Floor 8", sf: 18000, priority: 1, expiry: "Apr 30, 2029", notes: "Must be exercised within 30 days of landlord offering the space to market" },
    { optionType: "Expansion Option", holder: "Meridian Health Partners", suite: "Space 0800", floor: "Floor 8", sf: 18000, priority: 2, expiry: "Mar 31, 2028", notes: "One-time right; exercisable during the 6-month window before the triggering event" },
  ],
  "d01": [
    { optionType: "ROFO", holder: "Starbucks Corporation", suite: "Space 750", floor: "Floor 7", sf: 8200, priority: 1, expiry: "Dec 31, 2027", notes: "Must exercise within 30 days of landlord notice" },
    { optionType: "Expansion Option", holder: "Starbucks Corporation", suite: "Space 900", floor: "Floor 9", sf: 12000, priority: 1, expiry: "Jun 30, 2028" },
  ],
  "d02": [
    { optionType: "ROFO", holder: "Apex Capital", suite: "Floor 11", floor: "Floor 11", sf: 45000, priority: 1, expiry: "Mar 15, 2027" },
    { optionType: "Contraction Option", holder: "Apex Capital", suite: "Floor 12 – North Wing", floor: "Floor 12", sf: 18000, priority: 1, notes: "One-time right, exercisable at 36-month mark" },
  ],
  "d04": [
    { optionType: "ROFO", holder: "Atlas Group", suite: "Floors 4–5", floor: "Floors 4–5", sf: 61000, priority: 1, expiry: "Jan 1, 2028" },
    { optionType: "Expansion Option", holder: "Atlas Group", suite: "Floor 6", floor: "Floor 6", sf: 30500, priority: 2, expiry: "Jan 1, 2029", notes: "Subject to landlord availability" },
    { optionType: "ROFR", holder: "Third-party tenant", suite: "Floor 4", floor: "Floor 4", sf: 30500, priority: 1, notes: "Existing ROFR from Horizon Ventures; may conflict" },
  ],
  "d05": [
    { optionType: "Expansion Option", holder: "Vertex Studios", suite: "Space 650", floor: "Floor 6", sf: 9800, priority: 1, expiry: "Sep 30, 2027" },
  ],
}



/** The button on a health recommendation names the action, not the agent that runs it. */
const REC_ACTION: Record<string, string> = {
  "deal-momentum": "Draft outreach",
  "scenario-modeling": "Model scenarios",
  "tour-agent": "Plan tours",
  "proposal-builder": "Build proposal",
  "doc-drafting": "Draft notice",
  "counsel-handoff": "Hand off to counsel",
  "negotiation-guidance": "Get guidance",
  "deal-intelligence": "Analyze deal",
  "execution-management": "Track signatures",
  "operational-handoff": "Start handoff",
  "data-writeback": "Update records",
  "deal-health": "Review health",
}

function EncumbrancesTab({ deal }: { deal: Deal }) {
  return <EncumbranceClearing dealId={deal.id} items={dealEncumbrances(deal)} />
}

// ─── Documents tab ────────────────────────────────────────────────────────────

export type DocItem = { name: string; type: string; date: string }

function getDocuments(stage: StageValue): DocItem[] {
  const stageIdx = ALL_STAGES.indexOf(stage)
  const docs: DocItem[] = [
    { name: "Inquiry email.pdf",               type: "Correspondence", date: "Aug 25, 2026" },
    { name: "VTS Tower floorplan – FL8.pdf",   type: "Floor plan",     date: "Aug 25, 2026" },
  ]
  if (stageIdx >= 1) {
    docs.push({ name: "Tour confirmation – Sep 3.pdf", type: "Correspondence", date: "Aug 28, 2026" })
    docs.push({ name: "Space 0800 space plan.pdf",     type: "Floor plan",     date: "Sep 3, 2026"  })
  }
  if (stageIdx >= 2) {
    docs.push({ name: "Proposal 1 – VTS Tower.pdf",   type: "Proposal",   date: "Sep 18, 2026" })
    docs.push({ name: "Proposal 2 – revised.pdf",     type: "Proposal",   date: "Oct 4, 2026"  })
  }
  if (stageIdx >= 3) {
    docs.push({ name: "Letter of intent – signed.pdf", type: "LOI",        date: "Oct 15, 2026" })
    docs.push({ name: "Comparables report.pdf",        type: "Market data", date: "Oct 16, 2026" })
    docs.push({ name: "Credit brief.pdf",              type: "Due diligence", date: "Oct 17, 2026" })
  }
  if (stageIdx >= 4) {
    docs.push({ name: "First draft lease.docx",        type: "Legal",      date: "Nov 1, 2026" })
    docs.push({ name: "Redline v2 – tenant.docx",      type: "Legal",      date: "Nov 14, 2026" })
    docs.push({ name: "Counsel handoff brief.pdf",     type: "Legal",      date: "Nov 2, 2026" })
  }
  if (stageIdx >= 5) {
    docs.push({ name: "Final lease – execution set.pdf", type: "Executed", date: "Dec 15, 2026" })
    docs.push({ name: "TI work letter.pdf",              type: "Executed", date: "Dec 15, 2026" })
  }
  return docs
}

const DOC_TYPE_TONE: Record<string, BadgeTone> = {
  "Correspondence": "info",
  "Floor plan":     "declined",
  "Proposal":       "warning",
  "LOI":            "warning",
  "Legal":          "info",
  "Executed":       "success",
  "Market data":    "neutral",
  "Due diligence":  "destructive",
}

function DocumentsTab({ stage, dealId, onSaved }: { stage: StageValue; dealId: string; onSaved: (names: string[]) => void }) {
  return <DocumentList docs={getDocuments(stage)} dealId={dealId} onSaved={onSaved} />
}

/** Documents grouped by type, as shown in the Docs tab of the deal and lease profiles. */
const NO_NAMES: string[] = []
export function DocumentList({ docs, dealId, onSaved }: { docs: DocItem[]; dealId?: string; onSaved?: (names: string[]) => void }) {
  const [added, setAdded] = React.useState<DocItem[]>([])
  const [removed, setRemoved] = useDealState<string[]>(dealId ?? "docs-local", "deleted-docs", NO_NAMES)
  const [toDelete, setToDelete] = React.useState<DocItem | null>(null)
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [dropped, setDropped] = React.useState<File[]>([])
  const [dragging, setDragging] = React.useState(false)
  const date = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  const visible = [...added, ...docs].filter(d => !removed.includes(d.name))
  const byType = visible.reduce<Record<string, DocItem[]>>((acc, d) => {
    ;(acc[d.type] = acc[d.type] ?? []).push(d)
    return acc
  }, {})

  return (
    <div
      className={cn("flex flex-col gap-4 rounded-lg", dragging && "ring-2 ring-primary/40")}
      onDragOver={e => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={e => { e.preventDefault(); setDragging(false); setDropped(Array.from(e.dataTransfer.files)); setDialogOpen(true) }}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{visible.length} documents</p>
        <Button variant="outline" size="sm" className="shrink-0 gap-1.5" onClick={() => { setDropped([]); setDialogOpen(true) }}>
          <Upload className="h-3.5 w-3.5" />
          Upload
        </Button>
      </div>
      <DocUploadDialog open={dialogOpen} onOpenChange={setDialogOpen} initialFiles={dropped}
        onUpload={list => { setAdded(prev => [...list.map(d => ({ ...d, date })), ...prev]); onSaved?.(list.map(d => d.name)) }} />
      <AlertDialog open={toDelete !== null} onOpenChange={o => { if (!o) setToDelete(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>The document is removed from this deal.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep document</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { if (toDelete) { const name = toDelete.name; setAdded(prev => prev.filter(d => d.name !== name)); setRemoved(prev => [...prev, name]); toast.success("Document deleted") } setToDelete(null) }}>Delete document</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {Object.entries(byType).map(([type, items]) => (
        <div key={type}>
          <p className="text-xs font-semibold text-muted-foreground mb-2">{type}</p>
          <div className="flex flex-col gap-1">
            {items.map((doc, i) => (
              <div key={i} className="flex items-center gap-3 py-2.5 px-3 rounded-lg border border-border/60 bg-card hover:bg-muted/40 transition-colors">
                <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{doc.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{doc.date}</p>
                </div>
                <Badge variant={DOC_TYPE_TONE[doc.type] ?? "outline"} className="shrink-0">{type}</Badge>
                <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`Download ${doc.name}`}>
                  <Download className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground" aria-label={`Delete ${doc.name}`} onClick={() => setToDelete(doc)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Activity feed ────────────────────────────────────────────────────────────


export const DEAL_FEEDS: Record<string, FeedEntry[]> = {
  "d216": [
    { initials: "RC", name: "Reggie Cole", timestamp: "Today · 10:20 AM", message: "DHL asked for a 3 year term and a rate under $15 per sf. They are also touring two buildings in Kearny.", kind: "comment" },
    { initials: "JE", name: "Jordan Ellis", timestamp: "Dec 2 · 2:10 PM", message: "Renewal proposal sent at $15.50 per sf with 3% bumps for 7 years.", kind: "comment" },
  ],
  "d217": [
    { initials: "AR", name: "Anita Rao", timestamp: "Today · 9:40 AM", message: "Chewy toured Suite 300 and liked the 36 foot clear height. They want to see the trailer parking layout.", kind: "comment" },
    { initials: "JE", name: "Jordan Ellis", timestamp: "Dec 9 · 11:00 AM", message: "Sent the lease plan and availability summary to Chewy.", kind: "comment" },
  ],
  "d218": [
    { initials: "CH", name: "Cole Hart", timestamp: "Dec 11 · 1:15 PM", message: "Wayfair asked about taking half of Suite 300, about 75,000 sf, to add a returns operation.", kind: "comment" },
    { initials: "JE", name: "Jordan Ellis", timestamp: "Dec 11 · 9:00 AM", message: "Checking whether Suite 300 can be demised without losing dock access.", kind: "comment" },
  ],
  "d219": [
    { initials: "GF", name: "Gina Frost", timestamp: "Today · 8:55 AM", message: "Sysco returned comments on the LOI. They want a 5 year term at $9.10 and a roof repair commitment.", kind: "comment" },
    { initials: "MW", name: "Marcus Webb", timestamp: "Dec 8 · 3:30 PM", message: "Renewal LOI sent to Sysco.", kind: "comment" },
  ],
  "d220": [
    { initials: "NP", name: "Neil Prasad", timestamp: "Dec 5 · 10:45 AM", message: "Home Depot wants 60,000 sf in A3 for regional supply. They asked for 12 months of free rent on an 84 month term.", kind: "comment" },
    { initials: "MW", name: "Marcus Webb", timestamp: "Dec 4 · 4:00 PM", message: "Proposal sent at $9.25 per sf.", kind: "comment" },
  ],
  "d221": [
    { initials: "AR", name: "Anita Rao", timestamp: "Dec 1 · 9:20 AM", message: "Chewy opened early renewal talks for A1 and wants to extend to 2033.", kind: "comment" },
    { initials: "MW", name: "Marcus Webb", timestamp: "Nov 30 · 1:00 PM", message: "Starting the renewal analysis. Lease runs through March 2028.", kind: "comment" },
  ],
  "d222": [
    { initials: "HD", name: "Hector Diaz", timestamp: "Today · 11:05 AM", message: "XPO has not signed the renewal proposal. Their lease expires Jan 31, 2027 and they are reviewing sites in Fontana.", kind: "comment" },
    { initials: "AR", name: "Alicia Ramos", timestamp: "Dec 10 · 9:30 AM", message: "Ryder System toured the building as a backfill option.", kind: "comment" },
  ],
  "d223": [
    { initials: "MQ", name: "Marla Quinn", timestamp: "Nov 30 · 10:10 AM", message: "Penske asked for 50,000 sf of added trailer lot next to Lot 1 on a 5 year term.", kind: "comment" },
    { initials: "AR", name: "Alicia Ramos", timestamp: "Nov 28 · 2:20 PM", message: "Checking whether the east parcel can be striped for trailer drop.", kind: "comment" },
  ],
  "d224": [
    { initials: "IB", name: "Ian Brooks", timestamp: "Dec 4 · 8:40 AM", message: "Ryder wants all 285,000 sf of Bldg 1 if XPO leaves. They need possession by Q2 2027.", kind: "comment" },
    { initials: "AR", name: "Alicia Ramos", timestamp: "Dec 3 · 3:15 PM", message: "Sent the building spec and rail access details to Ryder.", kind: "comment" },
  ],
  "d225": [
    { initials: "BL", name: "Beth Lowry", timestamp: "Today · 9:00 AM", message: "Ferguson returned comments on the LOI. They want a 5 year term and a small TI refresh.", kind: "comment" },
    { initials: "TR", name: "Tom Reilly", timestamp: "Dec 6 · 11:30 AM", message: "Renewal LOI sent at $11.90 per sf.", kind: "comment" },
  ],
  "d226": [
    { initials: "DK", name: "Dale Kim", timestamp: "Dec 9 · 2:45 PM", message: "Carrier toured a larger building in Haslet. They may leave Suite 301 at expiration.", kind: "comment" },
    { initials: "TR", name: "Tom Reilly", timestamp: "Dec 5 · 10:00 AM", message: "Flagged at risk. Offering a TI package to keep the tenant.", kind: "comment" },
  ],
  "d227": [
    { initials: "JF", name: "Jo Ferrell", timestamp: "Dec 7 · 1:00 PM", message: "Uline wants Suite 103 for a showroom and light storage. Reviewing the proposal.", kind: "comment" },
    { initials: "TR", name: "Tom Reilly", timestamp: "Dec 6 · 9:30 AM", message: "Proposal sent at $12.25 per sf for 5 years with $6 per sf TI.", kind: "comment" },
  ],
  "d228": [
    { initials: "SW", name: "Sam Whitt", timestamp: "Dec 11 · 10:00 AM", message: "Tractor Supply sent an inquiry for Suite 203. They need a dock door and 9,000 sf.", kind: "comment" },
    { initials: "TR", name: "Tom Reilly", timestamp: "Dec 11 · 8:45 AM", message: "Suite 203 has been on market for 40 days. Sending the lease plan.", kind: "comment" },
  ],
  "d229": [
    { initials: "EC", name: "Evan Cho", timestamp: "Dec 3 · 3:00 PM", message: "Grainger wants 5,000 sf more next to Suite 104 and is open to a lease extension in return.", kind: "comment" },
    { initials: "TR", name: "Tom Reilly", timestamp: "Dec 3 · 10:30 AM", message: "Checking whether the adjacent space can be combined with Suite 104.", kind: "comment" },
  ],
  "d208": [
    { initials: "CM", name: "Carla Mendez", timestamp: "Today · 10:05 AM", message: "Medline reviewed the proposal for the 96,000 sf expansion pad. They asked for a 12 month delivery commitment and a fixed escalation schedule.", kind: "comment" },
    { initials: "JE", name: "Jordan Ellis", timestamp: "Yesterday · 3:20 PM", message: "Pad A utilities are stubbed and the site is ready. Sending the build-to-suit term sheet to Medline.", kind: "comment" },
  ],
  "d209": [
    { initials: "CM", name: "Carla Mendez", timestamp: "Today · 1:40 PM", message: "Early renewal call with Medline. They want to discuss extending past 2032 once the expansion decision is made.", kind: "comment" },
    { initials: "JE", name: "Jordan Ellis", timestamp: "Aug 20 · 11:15 AM", message: "Tour of the building with Medline operations to review dock and racking needs.", kind: "comment" },
  ],
  "d210": [
    { initials: "IB", name: "Ian Brooks", timestamp: "Today · 8:47 AM", message: "Ryder asked about 40,000 sf of overflow trailer parking in the east yard on a 5 year term.", kind: "comment" },
    { initials: "JE", name: "Jordan Ellis", timestamp: "Aug 24 · 2:05 PM", message: "Yard 1 is leased to Medline. Checking whether a second yard parcel can be carved out.", kind: "comment" },
  ],
  "d211": [
    { initials: "DC", name: "Dina Cole", timestamp: "Today · 9:30 AM", message: "Marshalls returned comments on the LOI. They want two 5 year renewal options and a TI allowance of $8/sf.", kind: "comment" },
    { initials: "PN", name: "Priya Nair", timestamp: "Aug 26 · 4:10 PM", message: "Renewal LOI sent to Marshalls at $15.50/sf base with 3% bumps.", kind: "comment" },
  ],
  "d212": [
    { initials: "OR", name: "Omar Reyes", timestamp: "Today · 11:12 AM", message: "Planet Fitness wants to expand into B5 to add a studio and turf area. Waiting on their construction estimate.", kind: "comment" },
    { initials: "PN", name: "Priya Nair", timestamp: "Aug 22 · 1:45 PM", message: "Planet Fitness holds a ROFO on B5. Proposal sent at $15.00/sf for 7 years.", kind: "comment" },
  ],
  "d213": [
    { initials: "LP", name: "Lena Park", timestamp: "Aug 12 · 10:00 AM", message: "Verizon toured the space again. Corporate is reviewing whether to keep the C1 store before the June 2027 expiration.", kind: "comment" },
    { initials: "PN", name: "Priya Nair", timestamp: "Aug 5 · 2:30 PM", message: "Flagged as at risk. Verizon has closed two nearby stores this year.", kind: "comment" },
  ],
  "d214": [
    { initials: "JB", name: "Joe Barrett", timestamp: "Today · 9:05 AM", message: "Sweetgreen sent an inquiry for C5. They need a patio and a hood for a 2,400 sf shop.", kind: "comment" },
    { initials: "PN", name: "Priya Nair", timestamp: "Aug 25 · 3:15 PM", message: "C5 has been available for 62 days. Sending the lease plan to Sweetgreen.", kind: "comment" },
  ],
  "d215": [
    { initials: "TW", name: "Tara Webb", timestamp: "Aug 18 · 10:40 AM", message: "Burlington opened early renewal talks for A1. They want to keep the co-tenancy clause.", kind: "comment" },
    { initials: "PN", name: "Priya Nair", timestamp: "Aug 12 · 9:20 AM", message: "Anchor lease runs through July 2029. Starting the renewal analysis.", kind: "comment" },
  ],
  "d230": [
    { initials: "MR", name: "Mateo Rivas", timestamp: "Today · 10:15 AM", message: "Best Buy sent LOI comments for Suite A2. Open items are renewal options and the TI allowance.", kind: "comment" },
    { initials: "RS", name: "Ricardo Salas", timestamp: "Dec 4 · 2:30 PM", message: "LOI for Suite A2 is out for review. Targeting lease out next month.", kind: "comment" },
  ],
  "d231": [
    { initials: "JP", name: "Jenna Pike", timestamp: "Today · 10:15 AM", message: "PetSmart sent an inquiry for Suite A4 (20,000 sf). Sending the lease plan and current availability.", kind: "comment" },
    { initials: "RS", name: "Ricardo Salas", timestamp: "Dec 4 · 2:30 PM", message: "Suite A4 has been in the pipeline since the last site tour. Logging requirements.", kind: "comment" },
  ],
  "d232": [
    { initials: "OT", name: "Owen Tran", timestamp: "Today · 10:15 AM", message: "Dick's Sporting Goods toured Suite A5 with their broker. They liked the frontage and parking ratio.", kind: "comment" },
    { initials: "RS", name: "Ricardo Salas", timestamp: "Dec 4 · 2:30 PM", message: "Scheduling a second walk with Dick's Sporting Goods operations to review signage and build-out.", kind: "comment" },
  ],
  "d233": [
    { initials: "AC", name: "Alma Cruz", timestamp: "Today · 10:15 AM", message: "Michaels returned comments on the proposal for Suite B3. They asked about TI and escalation structure.", kind: "comment" },
    { initials: "RS", name: "Ricardo Salas", timestamp: "Dec 4 · 2:30 PM", message: "Proposal for Suite B3 was sent at $13.00/sf. Waiting on Michaels counter.", kind: "comment" },
  ],
  "d234": [
    { initials: "MR", name: "Mateo Rivas", timestamp: "Today · 10:15 AM", message: "Ulta Beauty returned comments on the proposal for Suite B5. They asked about TI and escalation structure.", kind: "comment" },
    { initials: "RS", name: "Ricardo Salas", timestamp: "Dec 4 · 2:30 PM", message: "Proposal for Suite B5 was sent at $0.00/sf. Waiting on Ulta Beauty counter.", kind: "comment" },
  ],
  "d235": [
    { initials: "JP", name: "Jenna Pike", timestamp: "Today · 10:15 AM", message: "Raising Cane's sent LOI comments for Suite C4. Open items are renewal options and the TI allowance.", kind: "comment" },
    { initials: "RS", name: "Ricardo Salas", timestamp: "Dec 4 · 2:30 PM", message: "LOI for Suite C4 is out for review. Targeting lease out next month.", kind: "comment" },
  ],
  "d236": [
    { initials: "OT", name: "Owen Tran", timestamp: "Today · 10:15 AM", message: "Chipotle sent an inquiry for Suite C4 (3,000 sf). Sending the lease plan and current availability.", kind: "comment" },
    { initials: "RS", name: "Ricardo Salas", timestamp: "Dec 4 · 2:30 PM", message: "Suite C4 has been in the pipeline since the last site tour. Logging requirements.", kind: "comment" },
  ],
  "d237": [
    { initials: "NF", name: "Nora Fields", timestamp: "Today · 10:15 AM", message: "HomeGoods sent LOI comments for Suite A2. Open items are renewal options and the TI allowance.", kind: "comment" },
    { initials: "HV", name: "Hannah Voss", timestamp: "Dec 4 · 2:30 PM", message: "LOI for Suite A2 is out for review. Targeting lease out next month.", kind: "comment" },
  ],
  "d238": [
    { initials: "CB", name: "Cal Brandt", timestamp: "Today · 10:15 AM", message: "Trader Joe's toured Suite A5 with their broker. They liked the frontage and parking ratio.", kind: "comment" },
    { initials: "HV", name: "Hannah Voss", timestamp: "Dec 4 · 2:30 PM", message: "Scheduling a second walk with Trader Joe's operations to review signage and build-out.", kind: "comment" },
  ],
  "d239": [
    { initials: "IM", name: "Ivy Marsh", timestamp: "Today · 10:15 AM", message: "Verizon toured Suite B5 with their broker. They liked the frontage and parking ratio.", kind: "comment" },
    { initials: "HV", name: "Hannah Voss", timestamp: "Dec 4 · 2:30 PM", message: "Scheduling a second walk with Verizon operations to review signage and build-out.", kind: "comment" },
  ],
  "d240": [
    { initials: "TB", name: "Theo Banks", timestamp: "Today · 10:15 AM", message: "Sweetgreen sent an inquiry for Suite B8 (2,200 sf). Sending the lease plan and current availability.", kind: "comment" },
    { initials: "HV", name: "Hannah Voss", timestamp: "Dec 4 · 2:30 PM", message: "Suite B8 has been in the pipeline since the last site tour. Logging requirements.", kind: "comment" },
  ],
  "d241": [
    { initials: "NF", name: "Nora Fields", timestamp: "Today · 10:15 AM", message: "Dunkin' sent an inquiry for Suite C4 (2,800 sf). Sending the lease plan and current availability.", kind: "comment" },
    { initials: "HV", name: "Hannah Voss", timestamp: "Dec 4 · 2:30 PM", message: "Suite C4 has been in the pipeline since the last site tour. Logging requirements.", kind: "comment" },
  ],
  "d242": [
    { initials: "LM", name: "Lena Marquez", timestamp: "Today · 10:15 AM", message: "Williams-Sonoma returned comments on the proposal for Suite A3. They asked about TI and escalation structure.", kind: "comment" },
    { initials: "CO", name: "Camille Ortiz", timestamp: "Dec 4 · 2:30 PM", message: "Proposal for Suite A3 was sent at $62.00/sf. Waiting on Williams-Sonoma counter.", kind: "comment" },
  ],
  "d243": [
    { initials: "BA", name: "Ben Archer", timestamp: "Today · 10:15 AM", message: "Shake Shack returned comments on the proposal for Suite B3. They asked about TI and escalation structure.", kind: "comment" },
    { initials: "CO", name: "Camille Ortiz", timestamp: "Dec 4 · 2:30 PM", message: "Proposal for Suite B3 was sent at $66.00/sf. Waiting on Shake Shack counter.", kind: "comment" },
  ],
  "d244": [
    { initials: "CD", name: "Cora Dunn", timestamp: "Today · 10:15 AM", message: "Blue Bottle Coffee toured Suite B5 with their broker. They liked the frontage and parking ratio.", kind: "comment" },
    { initials: "CO", name: "Camille Ortiz", timestamp: "Dec 4 · 2:30 PM", message: "Scheduling a second walk with Blue Bottle Coffee operations to review signage and build-out.", kind: "comment" },
  ],
  "d245": [
    { initials: "JH", name: "Jax Holloway", timestamp: "Today · 10:15 AM", message: "Alo Yoga sent LOI comments for Suite C4. Open items are renewal options and the TI allowance.", kind: "comment" },
    { initials: "CO", name: "Camille Ortiz", timestamp: "Dec 4 · 2:30 PM", message: "LOI for Suite C4 is out for review. Targeting lease out next month.", kind: "comment" },
  ],
  "d246": [
    { initials: "LM", name: "Lena Marquez", timestamp: "Today · 10:15 AM", message: "Sephora sent an inquiry for Suite A4 (5,200 sf). Sending the lease plan and current availability.", kind: "comment" },
    { initials: "CO", name: "Camille Ortiz", timestamp: "Dec 4 · 2:30 PM", message: "Suite A4 has been in the pipeline since the last site tour. Logging requirements.", kind: "comment" },
  ],
  "d247": [
    { initials: "RD", name: "Rosa Delgado", timestamp: "Today · 10:15 AM", message: "TJ Maxx sent LOI comments for Suite A2. Open items are renewal options and the TI allowance.", kind: "comment" },
    { initials: "DP", name: "Derek Pruitt", timestamp: "Dec 4 · 2:30 PM", message: "LOI for Suite A2 is out for review. Targeting lease out next month.", kind: "comment" },
  ],
  "d248": [
    { initials: "WC", name: "Wes Carmichael", timestamp: "Today · 10:15 AM", message: "Dollar Tree sent an inquiry for Suite A4 (9,000 sf). Sending the lease plan and current availability.", kind: "comment" },
    { initials: "DP", name: "Derek Pruitt", timestamp: "Dec 4 · 2:30 PM", message: "Suite A4 has been in the pipeline since the last site tour. Logging requirements.", kind: "comment" },
  ],
  "d249": [
    { initials: "TO", name: "Tina Okafor", timestamp: "Today · 10:15 AM", message: "Ross Dress for Less toured Suite A5 with their broker. They liked the frontage and parking ratio.", kind: "comment" },
    { initials: "DP", name: "Derek Pruitt", timestamp: "Dec 4 · 2:30 PM", message: "Scheduling a second walk with Ross Dress for Less operations to review signage and build-out.", kind: "comment" },
  ],
  "d250": [
    { initials: "GW", name: "Gus Whelan", timestamp: "Today · 10:15 AM", message: "Sweetgreen sent an inquiry for Suite B7 (2,600 sf). Sending the lease plan and current availability.", kind: "comment" },
    { initials: "DP", name: "Derek Pruitt", timestamp: "Dec 4 · 2:30 PM", message: "Suite B7 has been in the pipeline since the last site tour. Logging requirements.", kind: "comment" },
  ],
  "d251": [
    { initials: "RD", name: "Rosa Delgado", timestamp: "Today · 10:15 AM", message: "Burlington Stores sent an inquiry for Suite A5 (12,000 sf). Sending the lease plan and current availability.", kind: "comment" },
    { initials: "DP", name: "Derek Pruitt", timestamp: "Dec 4 · 2:30 PM", message: "Suite A5 has been in the pipeline since the last site tour. Logging requirements.", kind: "comment" },
  ],
  "d252": [
    { initials: "WC", name: "Wes Carmichael", timestamp: "Today · 10:15 AM", message: "Great Clips sent an inquiry for Suite B4 (1,400 sf). Sending the lease plan and current availability.", kind: "comment" },
    { initials: "DP", name: "Derek Pruitt", timestamp: "Dec 4 · 2:30 PM", message: "Suite B4 has been in the pipeline since the last site tour. Logging requirements.", kind: "comment" },
  ],
  "d00": [
    { initials: "SO",  name: "Sarah Okonkwo",  timestamp: "Today · 9:14 AM", message: "Confirmed with the Amazon team — they want to move forward. Initial tour request submitted for Sep 3.", kind: "comment" },
    { initials: "AI",  name: "Deal Capture",   timestamp: "Today · 9:02 AM", message: "Deal created from inbound email. Stage set to Inquiry. Budget NER set to $98.00 based on current market rate.", kind: "agent"  },
    { initials: "RC",  name: "Ryan Chen",      timestamp: "Today · 8:55 AM", message: "Forwarded the inquiry to Sarah Okonkwo at CBRE.", kind: "comment" },
    { initials: "JL",  name: "Jessica Lee",    timestamp: "Today · 8:47 AM", message: "Received inbound inquiry from Amazon.com. 18,000 sf request on Floor 8, VTS Tower.", kind: "comment" },
  ],
  "d08": [
    { initials: "AI",  name: "Space Match",    timestamp: "Today · 2:05 PM", message: "Ranked 14 available floors. Space 2100 flagged as best fit — 54,000 sf uninterrupted, open plan, no column interference.", kind: "agent"  },
    { initials: "DC",  name: "Derek Chan",     timestamp: "Today · 1:40 PM", message: "Morgan Stanley team confirmed tour interest. Coordinating schedule with facilities for Space 2100 and 2200.", kind: "comment" },
    { initials: "AI",  name: "Tour Coordinator", timestamp: "Today · 1:45 PM", message: "Tour scheduled Sep 10 · 10:00 AM. Confirmation sent to Derek Chan and Morgan Stanley facilities team.", kind: "agent"  },
    { initials: "VTS", name: "VTS system",     timestamp: "Yesterday · 4:12 PM", message: "Stage updated: Inquiry → Touring.", kind: "update" },
  ],
  "d10": [
    { initials: "AI",  name: "Deal Monitor",  timestamp: "Today · 11:00 AM", message: "Stalled 26 days. Cost of delay: $3,705/day ($96,330 total). Follow-up drafted — awaiting your approval before sending.", kind: "agent"  },
    { initials: "PS",  name: "Paul Simmons",   timestamp: "Jun 25 · 3:10 PM", message: "KPMG board review has been pushed to mid-August. Will revert once we have a date.", kind: "comment" },
    { initials: "VTS", name: "VTS system",     timestamp: "Jun 20 · 8:00 AM", message: "Stage updated: Inquiry → Proposal. Stall flag set at day 10.", kind: "update" },
    { initials: "MT",  name: "Mark Torres",    timestamp: "Jun 20 · 7:55 AM", message: "Proposal delivered to KPMG. Waiting on board sign-off for renewal authority.", kind: "comment" },
  ],
  "d09": [
    { initials: "AI",  name: "Counsel Handoff",timestamp: "Today · 10:30 AM", message: "LOI terms extracted (18 fields). 2 flags raised: TI escalation clause and subleasing rights at 75% (market 85%). Legal brief ready.", kind: "agent"  },
    { initials: "SL",  name: "Sandra Li",      timestamp: "Today · 9:00 AM", message: "LOI executed this morning. Routing to outside counsel — Skadden on tenant side, Willkie Farr on landlord side.", kind: "comment" },
    { initials: "AI",  name: "Negotiation Guidance", timestamp: "Jul 14 · 3:00 PM", message: "Tracking 12 open redlines. Scope drift detected on subleasing rights — moved without agreement in round 2.", kind: "agent"  },
    { initials: "VTS", name: "VTS system",     timestamp: "Jul 10 · 8:00 AM", message: "Stage updated: LOI → Legal.", kind: "update" },
  ],
  "d20": [
    { initials: "AI",  name: "Execution Management", timestamp: "Today · 3:00 PM", message: "Signatory verified. Execution package assembled: lease + exhibits A–D. 2 outstanding signatures — Salesforce CFO and Landlord VP.", kind: "agent"  },
    { initials: "LG",  name: "Luis Garcia",    timestamp: "Today · 11:30 AM", message: "Final terms agreed with landlord. Routing execution package today.", kind: "comment" },
    { initials: "AI",  name: "Approval Readiness", timestamp: "Jul 12 · 4:00 PM", message: "Approval package assembled — economics, scenarios, risk summary, and precedent. Routed to Salesforce VP Real Estate.", kind: "agent"  },
    { initials: "VTS", name: "VTS system",     timestamp: "Jul 10 · 8:00 AM", message: "Stage updated: LOI → Legal.", kind: "update" },
  ],
  "d22": [
    { initials: "AI",  name: "Data Writeback", timestamp: "Jul 2 · 8:30 AM", message: "24 final terms extracted and synced. VTS ✓ · Financial model ✓ · Reporting ✓. Zero discrepancies detected.", kind: "agent"  },
    { initials: "AI",  name: "Operational Handoff", timestamp: "Jul 1 · 5:00 PM", message: "Notified property management. 16 buildout and compliance tasks created. Key dates and owners loaded into PMS.", kind: "agent"  },
    { initials: "AC",  name: "Adam Chen",      timestamp: "Jul 1 · 4:00 PM", message: "Goldman Sachs lease executed. All parties signed. Effective date Jan 1, 2027.", kind: "comment" },
    { initials: "VTS", name: "VTS system",     timestamp: "Jul 1 · 4:05 PM", message: "Stage updated: Lease Out → Executed.", kind: "update" },
  ],
}

const GENERIC_FEED: FeedEntry[] = [
  { initials: "AI",  name: "Deal Monitor",  timestamp: "Today · 9:00 AM", message: "Within the normal range for similar deals in this stage. Not in the pipeline review.", kind: "agent"  },
  { initials: "VTS", name: "VTS system",    timestamp: "Yesterday",       message: "Stage updated to current stage.", kind: "update" },
]

const STAGE_FEEDS: Record<StageValue, FeedEntry[]> = {
  "Inquiry": [
    { initials: "AI",  name: "Deal Capture",     timestamp: "Today · 9:02 AM",  message: "Deal created from inbound email. Stage set to Inquiry. Budget NER set to $98.00 based on current market rate.", kind: "agent" },
    { initials: "JL",  name: "Jessica Lee",      timestamp: "Today · 8:47 AM",  message: "Received inbound inquiry from Amazon.com. 18,000 sf request on Floor 8, VTS Tower.", kind: "comment" },
    { initials: "RC",  name: "Ryan Chen",        timestamp: "Today · 8:55 AM",  message: "Forwarded the inquiry to Sarah Okonkwo at CBRE.", kind: "comment" },
  ],
  "Touring": [
    { initials: "AI",  name: "Space Match",      timestamp: "Today · 2:05 PM",  message: "Ranked 14 available floors. Space 2100 flagged as best fit — 54,000 sf uninterrupted, open plan, no column interference.", kind: "agent" },
    { initials: "AI",  name: "Tour Coordinator", timestamp: "Today · 1:45 PM",  message: "Tour scheduled Sep 10 · 10:00 AM. Confirmation sent to Derek Chan and Morgan Stanley facilities team.", kind: "agent" },
    { initials: "DC",  name: "Derek Chan",       timestamp: "Today · 1:40 PM",  message: "Morgan Stanley team confirmed tour interest. Coordinating schedule with facilities for Space 2100 and 2200.", kind: "comment" },
    { initials: "VTS", name: "VTS system",       timestamp: "Yesterday · 4:12 PM", message: "Stage updated: Inquiry → Touring.", kind: "update" },
  ],
  "Proposal": [
    { initials: "AI",  name: "Proposal Builder", timestamp: "Today · 11:00 AM", message: "Proposal assembled for Space 2100: 54,000 sf · $98 NER · 10-year term · $120 TI allowance. Ready for review.", kind: "agent" },
    { initials: "SO",  name: "Sarah Okonkwo",    timestamp: "Today · 9:14 AM",  message: "Confirmed with the Amazon team — they want to move forward. Initial proposal request submitted.", kind: "comment" },
    { initials: "VTS", name: "VTS system",       timestamp: "Yesterday · 8:00 AM", message: "Stage updated: Touring → Proposal.", kind: "update" },
  ],
  "LOI": [
    { initials: "AI",  name: "Counsel Handoff",  timestamp: "Today · 10:30 AM", message: "LOI terms extracted (18 fields). 2 flags raised: TI escalation clause and subleasing rights at 75% (market 85%). Legal brief ready.", kind: "agent" },
    { initials: "SL",  name: "Sandra Li",        timestamp: "Today · 9:00 AM",  message: "LOI executed this morning. Routing to outside counsel — Skadden on tenant side, Willkie Farr on landlord side.", kind: "comment" },
    { initials: "VTS", name: "VTS system",       timestamp: "Yesterday · 8:00 AM", message: "Stage updated: Proposal → LOI.", kind: "update" },
  ],
  "Legal": [
    { initials: "AI",  name: "Negotiation Guidance", timestamp: "Today · 3:00 PM", message: "Tracking 12 open redlines. Scope drift detected on subleasing rights — moved without agreement in round 2.", kind: "agent" },
    { initials: "MT",  name: "Mark Torres",      timestamp: "Today · 2:00 PM",  message: "Round 2 redlines received from Skadden. Key open items: subleasing rights, TI escalation, and renewal option window.", kind: "comment" },
    { initials: "VTS", name: "VTS system",       timestamp: "Yesterday · 8:00 AM", message: "Stage updated: LOI → Legal.", kind: "update" },
  ],
  "Lease Out": [
    { initials: "AI",  name: "Execution Management", timestamp: "Today · 3:00 PM", message: "Signatory verified. Execution package assembled: lease + exhibits A–D. 2 outstanding signatures — Tenant CFO and Landlord VP.", kind: "agent" },
    { initials: "LG",  name: "Luis Garcia",      timestamp: "Today · 11:30 AM", message: "Final terms agreed with landlord. Routing execution package today.", kind: "comment" },
    { initials: "VTS", name: "VTS system",       timestamp: "Yesterday · 8:00 AM", message: "Stage updated: Legal → Lease Out.", kind: "update" },
  ],
  "Executed": [
    { initials: "AI",  name: "Operational Handoff", timestamp: "Today · 5:00 PM", message: "Notified property management. 16 buildout and compliance tasks created. Key dates and owners loaded into PMS.", kind: "agent" },
    { initials: "AI",  name: "Data Writeback",   timestamp: "Today · 4:30 PM",  message: "24 final terms extracted and synced. VTS ✓ · Financial model ✓ · Reporting ✓. Zero discrepancies detected.", kind: "agent" },
    { initials: "AC",  name: "Adam Chen",        timestamp: "Today · 4:00 PM",  message: "Lease executed. All parties signed. Effective date Jan 1, 2027.", kind: "comment" },
    { initials: "VTS", name: "VTS system",       timestamp: "Today · 4:05 PM",  message: "Stage updated: Lease Out → Executed.", kind: "update" },
  ],
}

function getStageFeeds(stage: StageValue): FeedEntry[] {
  return STAGE_FEEDS[stage] ?? GENERIC_FEED
}

export function getEncumbranceCount(dealId: string): number {
  const deal = DEALS.find(d => d.id === dealId)
  return deal ? dealEncumbrances(deal).length : (DEAL_ENCUMBRANCES[dealId] ?? []).length
}

// Encumbrances that affect a specific space (keyed by space ID from spaces-page)
const SPACE_ENCUMBRANCES: Record<string, number> = {
  "s26": 2, // Space 0800 Floor 8 — ROFO + expansion option (d00)
  "s27": 1, // Suite 0700 Floor 7 — ROFO held by Starbucks (d01)
  "s03": 1, // Suite 0900 Floor 9 — expansion option held by Starbucks (d01)
  "s24": 1, // Suite 1100 Floor 11 — ROFO held by Apex Capital (d02)
  "s23": 1, // Suite 1200 Floor 12 — contraction option held by Apex Capital (d02)
  "s29": 3, // Suite 0400 Floors 4-5 — ROFO + expansion option + ROFR (d04)
  "s28": 1, // Suite 0500 Floor 5 — covered by Atlas Group expansion (d04)
  "s04": 1, // Suite 0600 Floor 6 — expansion option held by Vertex Studios (d05)
}

export function getSpaceEncumbranceCount(spaceId: string): number {
  return SPACE_ENCUMBRANCES[spaceId] ?? 0
}

export function getLatestHumanUpdate(dealId: string, stage: string): { message: string; name: string; timestamp: string } | null {
  const feed = DEAL_FEEDS[dealId] ?? getStageFeeds(stage as StageValue)
  const entry = feed.find(e => e.kind === "comment")
  if (!entry) return null
  return { message: entry.message, name: entry.name, timestamp: entry.timestamp }
}

// Earlier stages of any deal: at least one update per stage, newest first, dated back from the last update.
const STAGE_HISTORY: Record<StageValue, (d: Deal) => Omit<FeedEntry, "timestamp">[]> = {
  "Inquiry": d => [
    { initials: "AI", name: "Deal Capture", message: `Deal created for ${d.tenant} at Inquiry, with budget NER of $${d.budgetNer.toFixed(2)}.`, kind: "agent" },
    { initials: "JL", name: "Jessica Lee", message: `Inbound inquiry from ${d.tenant} for ${d.sf.toLocaleString()} sf at ${d.asset}. Logging requirements.`, kind: "comment" },
  ],
  "Touring": d => [
    { initials: "VTS", name: "VTS system", message: "Stage updated: Inquiry → Touring.", kind: "update" },
    { initials: "AI", name: "Tour Coordinator", message: `Tour scheduled with ${d.contact ?? d.tenant}. Confirmation sent.`, kind: "agent" },
    { initials: "DC", name: "Derek Chan", message: `${d.tenant} toured ${d.space || d.floor || "the space"} and asked for a proposal.`, kind: "comment" },
  ],
  "Proposal": d => [
    { initials: "VTS", name: "VTS system", message: "Stage updated: Touring → Proposal.", kind: "update" },
    { initials: "AI", name: "Proposal Builder", message: `Proposal assembled: ${d.sf.toLocaleString()} sf, target NER $${d.budgetNer.toFixed(2)}. Ready for review.`, kind: "agent" },
    { initials: "SO", name: "Sarah Okonkwo", message: `Proposal sent to ${d.contact ?? d.tenant}. Waiting on their response.`, kind: "comment" },
  ],
  "LOI": d => [
    { initials: "VTS", name: "VTS system", message: "Stage updated: Proposal → LOI.", kind: "update" },
    { initials: "AI", name: "Counsel Handoff", message: "LOI terms extracted and compared to the last proposal. No open flags.", kind: "agent" },
    { initials: "SL", name: "Sandra Li", message: `LOI signed by ${d.tenant}, routing to legal.`, kind: "comment" },
  ],
  "Legal": d => [
    { initials: "VTS", name: "VTS system", message: "Stage updated: LOI → Legal.", kind: "update" },
    { initials: "AI", name: "Negotiation Guidance", message: "Tracking open redlines against the LOI. Scope drift checked on each round.", kind: "agent" },
    { initials: "MT", name: "Mark Torres", message: `Redlines exchanged with ${d.tenant}'s counsel. Open items logged on the Tasks tab.`, kind: "comment" },
  ],
  "Lease Out": d => [
    { initials: "VTS", name: "VTS system", message: "Stage updated: Legal → Lease Out.", kind: "update" },
    { initials: "AI", name: "Execution Management", message: "Execution package assembled. Signatories verified.", kind: "agent" },
    { initials: "LG", name: "Luis Garcia", message: `Final terms agreed with ${d.tenant}, routing the lease for signature.`, kind: "comment" },
  ],
  "Executed": d => [
    { initials: "VTS", name: "VTS system", message: "Stage updated: Lease Out → Executed.", kind: "update" },
    { initials: "AI", name: "Operational Handoff", message: "Property management notified. Buildout and compliance tasks created.", kind: "agent" },
    { initials: "AC", name: "Adam Chen", message: `Lease executed with ${d.tenant}, all parties signed.`, kind: "comment" },
  ],
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const TIMES = ["4:05 PM", "11:30 AM", "9:15 AM", "2:40 PM"]

function stageHistory(deal: Deal, stage: StageValue, dealFeed: FeedEntry[]): FeedEntry[] {
  const cur = ALL_STAGES.indexOf(stage)
  const base = new Date(`${deal.lastUpdated}T12:00:00`)
  const out: FeedEntry[] = []
  for (let i = cur - 1; i >= 0; i--) {
    const s = ALL_STAGES[i]
    const when = new Date(base)
    when.setDate(when.getDate() - (cur - i) * 9)
    const date = `${MONTHS[when.getMonth()]} ${when.getDate()}`
    STAGE_HISTORY[s](deal).forEach((e, n) => {
      // The deal's own feed may already record this move.
      if (e.kind === "update" && dealFeed.some(f => f.kind === "update" && f.message.includes(`→ ${s}`))) return
      out.push({ ...e, timestamp: `${date} · ${TIMES[(i + n) % TIMES.length]}` })
    })
  }
  return out
}

function DealActivityFeed({ deal, stage, live, lockReason, iteration, tourSpaces, onLogTour }: { deal: Deal; stage: StageValue; live: FeedEntry[]; lockReason?: string | null; iteration?: string; tourSpaces?: string[]; onLogTour?: (spaces: string[], message: string) => void }) {
  const stageFeed = getStageFeeds(stage)
  const dealFeed = DEAL_FEEDS[deal.id] ?? []
  const seen = new Set(stageFeed.map(e => e.message))
  const logged = new Set(live.map(e => e.message))
  const current = [...stageFeed, ...dealFeed.filter(e => !seen.has(e.message))].filter(e => !logged.has(e.message))
  const entries = [...live, ...current, ...stageHistory(deal, stage, dealFeed)]
  return <ActivityFeed entries={entries} dealId={deal.id} lockReason={lockReason} iteration={iteration} tourSpaces={tourSpaces} onLogTour={onLogTour} draftPrompt={`Draft a deal update for ${deal.tenant} summarizing current stage, recent activity, and next steps.`} />
}

// ─── Deal Health system ───────────────────────────────────────────────────────

type HealthScore = "strong" | "on-track" | "caution" | "at-risk"

const HEALTH_SCORE_CONFIG: Record<HealthScore, { label: string; tone: BadgeTone; cls: string; textCls: string; bgCls: string }> = {
  "strong":   { label: "Strong",   tone: "success", cls: "text-success-text bg-success/10 border-success/20",             textCls: "text-success",     bgCls: "bg-success/8"      },
  "on-track": { label: "On track", tone: "info", cls: "text-primary bg-primary/10 border-primary/20",             textCls: "text-primary",     bgCls: ""                  },
  "caution":  { label: "Critical",  tone: "warning", cls: "text-warning-text bg-warning/10 border-warning/20",             textCls: "text-warning",     bgCls: "bg-warning/8"      },
  "at-risk":  { label: "At risk",  tone: "destructive", cls: "text-destructive-text bg-destructive/10 border-destructive/20", textCls: "text-destructive", bgCls: "bg-destructive/8"  },
}

type HealthEntry = {
  score: HealthScore
  context: string
  summary: string
  signals: string[]
  recs: { action: string; urgency: string; agentId: string }[]
}

const HEALTH_BY_STAGE: Record<StageValue, Record<HealthScore, HealthEntry>> = {
  "Inquiry": {
    "strong":   { score: "strong",   context: "3 spaces matched, tour confirmed", summary: "Requirement captured and acted on immediately. Tour confirmed and spaces matched to requirements.", signals: ["Inquiry parsed and logged within 1 hour", "Tenant rep identified: Sarah Okonkwo at CBRE", "3 spaces matched to requirement", "Tour confirmed Sep 18 · 10:00 AM"], recs: [{ action: "Prepare space shortlist for tour", urgency: "Before tour", agentId: "tour-agent" }] },
    "on-track": { score: "on-track", context: "3 spaces matched, tours pending", summary: "Requirement captured. Coordinating tour schedule with the tenant team.", signals: ["Inbound inquiry parsed and logged", "Tenant rep identified: Sarah Okonkwo at CBRE", "Space requirement matched to 3 available spaces"], recs: [{ action: "Schedule initial tours", urgency: "This week", agentId: "tour-agent" }] },
    "caution":  { score: "caution",  context: "No tour yet — 8 days old", summary: "No tour scheduled yet. Inquiry risks going cold without follow-up.", signals: ["Requirement captured 8 days ago", "No tour date confirmed", "Tenant rep has not responded to last outreach", "Competing buildings may be scheduling faster"], recs: [{ action: "Re-engage tenant rep", urgency: "Today", agentId: "deal-momentum" }, { action: "Schedule tour", urgency: "Today", agentId: "tour-agent" }] },
    "at-risk":  { score: "at-risk",  context: "No response, competitor touring", summary: "Inquiry has not progressed. Tenant may be disengaging. Competitor activity detected.", signals: ["12 days since inquiry with no forward progress", "No response to outreach attempts", "Competitor tour detected at 2 buildings", "Encumbrances on target space require rights holder notification before proceeding"], recs: [{ action: "Send urgent re-engagement", urgency: "Today", agentId: "deal-momentum" }, { action: "Notify rights holders on encumbered space", urgency: "Before proceeding", agentId: "doc-drafting" }] },
  },
  "Touring": {
    "strong":   { score: "strong",   context: "Space 2100 top-ranked, ready", summary: "Tour cycle complete with strong tenant feedback. Top space identified and proposal ready to deliver.", signals: ["3 tours completed across 2 buildings", "Space 2100 ranked top by tenant team", "Feedback captured: prefers higher floors, natural light", "No competitor tours detected"], recs: [{ action: "Deliver proposal for Space 2100", urgency: "This week", agentId: "proposal-builder" }] },
    "on-track": { score: "on-track", context: "Tour Sep 18 · 2 spaces shortlisted", summary: "Tours underway. Capturing tenant feedback and matching spaces to requirements.", signals: ["Tour scheduled for Sep 18 · 10:00 AM", "Space 2100 ranked best fit so far", "No competing tour detected"], recs: [{ action: "Prepare proposal for top-ranked space", urgency: "This week", agentId: "proposal-builder" }] },
    "caution":  { score: "caution",  context: "No follow-up in 9 days", summary: "Tour completed but no follow-up from tenant rep. Proposal not yet requested.", signals: ["Tour completed 9 days ago", "No feedback received from tenant team", "Proposal not yet requested"], recs: [{ action: "Follow up on tour feedback", urgency: "Today", agentId: "deal-momentum" }, { action: "Prepare proactive proposal", urgency: "This week", agentId: "proposal-builder" }] },
    "at-risk":  { score: "at-risk",  context: "Competitor tours, silent 14 days", summary: "Tenant toured competitor properties. Engagement declining. Intervention recommended.", signals: ["Competitor tour detected at 2 other buildings", "Last communication 14 days ago", "No proposal request received", "Tenant rep unreachable"], recs: [{ action: "Model concession scenarios", urgency: "Today", agentId: "scenario-modeling" }, { action: "Send differentiation brief", urgency: "Today", agentId: "deal-momentum" }] },
  },
  "Proposal": {
    "strong":   { score: "strong",   context: "Counter received, 4% gap", summary: "Proposal delivered and counter received. Terms are close. Deal is progressing to LOI.", signals: ["Proposal delivered Sep 5", "Counter received Sep 12", "Budget gap: 4% — within negotiable range", "Key terms aligned: TI, free rent, term length"], recs: [{ action: "Prepare LOI draft", urgency: "This week", agentId: "proposal-builder" }] },
    "on-track": { score: "on-track", context: "Delivered Sep 5, awaiting counter", summary: "Proposal delivered. Monitoring for counter and tracking engagement signals.", signals: ["Proposal sent to tenant team Sep 5", "No counter overdue", "Deal Monitor watching engagement signals"], recs: [{ action: "Prepare counter-proposal scenarios", urgency: "This week", agentId: "scenario-modeling" }] },
    "caution":  { score: "caution",  context: "No counter — 11 days old", summary: "Proposal sent with no counter received. Follow-up needed to keep momentum.", signals: ["Proposal delivered 11 days ago", "No counter received", "Board review may be causing delay", "Tenant rep last active 5 days ago"], recs: [{ action: "Send follow-up on proposal", urgency: "Today", agentId: "deal-momentum" }, { action: "Model alternative proposal terms", urgency: "This week", agentId: "scenario-modeling" }] },
    "at-risk":  { score: "at-risk",  context: "12% gap, silent 14 days", summary: "Multiple risk signals detected. Intervention required to salvage this deal.", signals: ["Tenant seen touring competitor buildings", "Budget gap of 12% vs market rate", "Last communication 14 days ago", "No counter received"], recs: [{ action: "Model concession scenarios", urgency: "Today", agentId: "scenario-modeling" }, { action: "Analyze deal intelligence", urgency: "Today", agentId: "deal-intelligence" }] },
  },
  "LOI": {
    "strong":   { score: "strong",   context: "LOI signed, counsel engaged", summary: "LOI executed with clean terms. Legal package initiated and counsel engaged promptly.", signals: ["LOI signed by all parties Sep 8", "Key terms extracted: 18 fields, 0 flags", "Counsel engaged — package delivered Sep 9", "Exclusivity window: 30 days remaining"], recs: [{ action: "Monitor counsel progress", urgency: "This week", agentId: "counsel-handoff" }] },
    "on-track": { score: "on-track", context: "LOI executed, preparing package", summary: "LOI executed. Preparing legal package for counsel handoff.", signals: ["LOI signed by all parties", "Key terms extracted: 18 fields", "2 flags raised: TI escalation and subleasing rights"], recs: [{ action: "Prepare counsel handoff package", urgency: "This week", agentId: "counsel-handoff" }] },
    "caution":  { score: "caution",  context: "No counsel — 7 days since LOI", summary: "LOI signed but legal package not yet initiated. Exclusivity window is running.", signals: ["LOI executed 7 days ago", "No counsel engaged yet", "Clock running on exclusivity window"], recs: [{ action: "Initiate counsel handoff", urgency: "Today", agentId: "counsel-handoff" }, { action: "Flag exclusivity timeline risk", urgency: "Today", agentId: "deal-momentum" }] },
    "at-risk":  { score: "at-risk",  context: "Exclusivity closes in 5 days", summary: "LOI terms at risk. Open items need immediate resolution before exclusivity expires.", signals: ["Subleasing rights dispute unresolved", "TI escalation clause flagged by tenant", "Exclusivity window closing in 5 days"], recs: [{ action: "Escalate flagged terms to counsel", urgency: "Today", agentId: "counsel-handoff" }, { action: "Prepare negotiation guidance", urgency: "Today", agentId: "negotiation-guidance" }] },
  },
  "Legal": {
    "strong":   { score: "strong",   context: "8 of 12 redlines closed this week", summary: "Legal review progressing well. Both counsel engaged and redlines closing on schedule.", signals: ["8 of 12 redlines resolved this week", "Both counsel parties engaged and responsive", "No scope drift detected", "On track for execution by Oct 15"], recs: [{ action: "Monitor remaining redlines", urgency: "This week", agentId: "negotiation-guidance" }] },
    "on-track": { score: "on-track", context: "12 open redlines, both counsel on", summary: "Legal review underway. Tracking open redlines with both counsel engaged.", signals: ["12 open redlines tracked", "Both counsel parties engaged", "No scope drift detected"], recs: [{ action: "Monitor redline resolution progress", urgency: "This week", agentId: "negotiation-guidance" }] },
    "caution":  { score: "caution",  context: "No redline movement in 8 days", summary: "Legal review stalled. Redlines not progressing and scope drift detected.", signals: ["No redline movement in 8 days", "Scope drift detected on subleasing rights", "Tenant counsel unresponsive to last 2 emails"], recs: [{ action: "Escalate stalled redlines", urgency: "Today", agentId: "negotiation-guidance" }, { action: "Prepare concession on open items", urgency: "Today", agentId: "scenario-modeling" }] },
    "at-risk":  { score: "at-risk",  context: "3 rounds unresolved, walk risk", summary: "Critical legal issues detected. Immediate escalation required.", signals: ["Subleasing rights moved without agreement", "3 rounds of redlines unresolved", "Tenant threatening to terminate negotiations"], recs: [{ action: "Convene negotiation call", urgency: "Today", agentId: "negotiation-guidance" }, { action: "Escalate to senior leadership", urgency: "Today", agentId: "deal-health" }] },
  },
  "Lease Out": {
    "strong":   { score: "strong",   context: "Both signatures received", summary: "Both signatures collected. Lease ready for filing and effective date confirmed.", signals: ["Tenant CFO signed Sep 10", "Landlord VP signed Sep 11", "Effective date Jan 1, 2027 confirmed", "Filing package assembled"], recs: [{ action: "File executed lease", urgency: "Today", agentId: "execution-management" }] },
    "on-track": { score: "on-track", context: "2 signatures outstanding", summary: "Lease out for signature. Tracking outstanding signatures from both parties.", signals: ["2 outstanding signatures: Tenant CFO and Landlord VP", "Execution package assembled", "Effective date confirmed"], recs: [{ action: "Track signature completion", urgency: "This week", agentId: "execution-management" }] },
    "caution":  { score: "caution",  context: "No signatures — sent 6 days ago", summary: "Lease out but no signatures received yet. Follow-up needed.", signals: ["Lease sent 6 days ago", "No signatures returned", "Signatory availability unconfirmed"], recs: [{ action: "Follow up with signatories", urgency: "Today", agentId: "execution-management" }, { action: "Re-engage tenant rep", urgency: "Today", agentId: "deal-momentum" }] },
    "at-risk":  { score: "at-risk",  context: "Delays, competing opportunity", summary: "Signature process at risk. Delays and competing opportunity may jeopardize close.", signals: ["Tenant CFO travel delay — unavailable until Sep 22", "Landlord VP approval pending board sign-off", "Competing lease opportunity detected"], recs: [{ action: "Escalate signature urgency", urgency: "Today", agentId: "execution-management" }, { action: "Prepare contingency scenarios", urgency: "Today", agentId: "scenario-modeling" }] },
  },
  "Executed": {
    "strong":   { score: "strong",   context: "Handoff complete, buildout on track", summary: "Execution complete and full operational handoff finished. Tenant onboarded and buildout proceeding on schedule.", signals: ["All 16 handoff tasks completed", "Property management notified and briefed", "Buildout permit approved", "Move-in confirmed Jan 1, 2027"], recs: [{ action: "Archive deal documentation", urgency: "This week", agentId: "data-writeback" }] },
    "on-track": { score: "on-track", context: "16 handoff tasks in progress", summary: "Lease executed. Operational handoff underway with 16 tasks created.", signals: ["Lease signed by all parties", "Effective date Jan 1, 2027", "16 operational tasks created and assigned"], recs: [{ action: "Complete operational handoff", urgency: "This week", agentId: "operational-handoff" }, { action: "Sync final terms to all systems", urgency: "This week", agentId: "data-writeback" }] },
    "caution":  { score: "caution",  context: "Handoff not started, 3 days out", summary: "Execution complete but handoff tasks not yet initiated. Key notifications overdue.", signals: ["Lease executed 3 days ago", "Property management not notified", "Buildout tasks not created"], recs: [{ action: "Initiate operational handoff", urgency: "Today", agentId: "operational-handoff" }, { action: "Sync final terms", urgency: "Today", agentId: "data-writeback" }] },
    "at-risk":  { score: "at-risk",  context: "Permit delayed, move-in at risk", summary: "Post-execution tasks falling behind. Tenant move-in date at risk.", signals: ["Buildout permit delayed — city review backlog", "Property management handoff incomplete", "Move-in date conflicts detected"], recs: [{ action: "Escalate buildout timeline", urgency: "Today", agentId: "operational-handoff" }, { action: "Resolve move-in conflicts", urgency: "Today", agentId: "data-writeback" }] },
  },
}

const HEALTH_OVERRIDES: Record<string, HealthEntry> = {
  // --- Port Newark and Harbor Square ---
  "d216": {
    score: "at-risk",
    context: "DHL is testing the market with a Kearny option",
    summary: "DHL asked for a lower rate and is touring other buildings. Suite 200 is 33% of the building and expires Aug 2027.",
    signals: [
      "Tenant touring two Kearny buildings",
      "Rate ask is below the current $15.25 per sf",
      "Notice window passed with no exercise",
    ],
    recs: [
      { action: "Offer a 3 year renewal with a rate reduction in year 3", urgency: "This week", agentId: "deal-momentum" },
      { action: "Prepare a backfill plan for 180,000 sf", urgency: "This month", agentId: "deal-momentum" },
    ],
  },
  "d222": {
    score: "at-risk",
    context: "Single tenant lease expires Jan 31, 2027",
    summary: "XPO has not signed the renewal and is reviewing a Fontana site. The whole 285,000 sf building would go vacant.",
    signals: [
      "Lease expires in 2 months with no signed renewal",
      "Tenant reviewing a Fontana site",
      "Backfill prospect Ryder System already touring",
    ],
    recs: [
      { action: "Escalate to the XPO real estate lead and set a decision date", urgency: "This week", agentId: "deal-momentum" },
      { action: "Open parallel talks with Ryder System", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  "d226": {
    score: "at-risk",
    context: "Carrier may leave for a larger building",
    summary: "Carrier toured a larger Haslet building and may not renew Suite 301 in July 2027.",
    signals: [
      "Tenant touring a larger building",
      "No counter after the second tour",
      "Lease expires in 7 months",
    ],
    recs: [
      { action: "Offer a TI package and a combined 301 and 302 option", urgency: "This week", agentId: "deal-momentum" },
      { action: "Start marketing Suite 301 as a backfill", urgency: "This month", agentId: "deal-momentum" },
    ],
  },  "d213": {
    score: "at-risk",
    context: "Lease expires Jun 30, 2027 with no decision",
    summary: "Verizon is deciding whether to keep the C1 store. Corporate has closed two nearby locations this year.",
    signals: [
      "Two nearby Verizon stores closed in the last 12 months",
      "No renewal term sheet requested after the second tour",
      "Lease expires in 6 months",
    ],
    recs: [
      { action: "Offer a short term renewal with a termination right to keep the tenant", urgency: "This week", agentId: "deal-momentum" },
      { action: "Start marketing C1 to backfill candidates", urgency: "This month", agentId: "deal-momentum" },
    ],
  },
  // d00 — Amazon.com · Inquiry · 2 encumbrances on Space 0800
  "d00": {
    score: "at-risk",
    context: "2 encumbrances on target space",
    summary: "Two encumbrances detected on Space 0800. Rights holders must be notified before the space can be offered to Amazon.",
    signals: [
      "ROFO held by Sullivan & Cromwell — 1st priority, expires Apr 30, 2029",
      "Expansion option held by Meridian Health Partners — 2nd priority, expires Mar 31, 2028",
      "Both rights encumber Space 0800 · 18,000 sf — Amazon's target space",
    ],
    recs: [
      { action: "Draft ROFO notice to Sullivan & Cromwell for Space 0800", urgency: "Before proceeding", agentId: "doc-drafting" },
      { action: "Draft expansion option notice to Meridian Health Partners for Space 0800", urgency: "This week", agentId: "doc-drafting" },
    ],
  },
  // d01 — Starbucks · Legal · 2 encumbrances on adjacent spaces; NER above budget
  "d01": {
    score: "at-risk",
    context: "2 encumbrances — ROFO + expansion option",
    summary: "Two encumbrances held by Starbucks on adjacent spaces require resolution before legal package can close.",
    signals: [
      "ROFO on Space 750 held by Starbucks Corporation — expires Dec 31, 2027",
      "Expansion option on Space 900 held by Starbucks Corporation — expires Jun 30, 2028",
      "Encumbered spaces are adjacent to Suite 800 — legal review required before proceeding",
    ],
    recs: [
      { action: "Resolve ROFO and expansion option with Starbucks before lease execution", urgency: "Before proceeding", agentId: "doc-drafting" },
    ],
  },
  // d02 — Apex Capital · Proposal · 2 encumbrances; counter awaiting response; NER 8% below budget
  "d02": {
    score: "at-risk",
    context: "2 encumbrances + counter pending + 8% below budget",
    summary: "Two encumbrances on target floors, counter proposal unanswered, and NER 8% below budget — multiple compounding risks.",
    signals: [
      "ROFO held by Apex Capital on Floor 11 — expires Mar 15, 2027",
      "Contraction option on Floor 12 North Wing — must be resolved before lease can execute",
      "Counter proposal delivered — no response received",
      "NER at $48/sf vs $52/sf budget — 8% shortfall",
    ],
    recs: [
      { action: "Follow up on counter proposal immediately", urgency: "Today", agentId: "deal-momentum" },
      { action: "Draft encumbrance notices for both rights holders", urgency: "This week", agentId: "doc-drafting" },
    ],
  },
  // d03 — Meridian Health · Lease Out · stalled 18 days
  "d03": {
    score: "caution",
    context: "Stalled 18 days at lease-out",
    summary: "Lease out package has been with the tenant team for 18 days without response. Risk of further delay.",
    signals: [
      "Lease out sent 18 days ago — no tenant response",
      "NER on budget at $55/sf — terms are aligned",
      "No competing offers identified, but momentum is slowing",
    ],
    recs: [
      { action: "Follow up with Priya Nair to confirm receipt and timeline", urgency: "Today", agentId: "deal-momentum" },
    ],
  },
  // d04 — Atlas Group · Proposal · at-risk status · 3 encumbrances · competitor
  "d04": {
    score: "at-risk",
    context: "Competitor touring, 3 encumbrances, 12% below budget",
    summary: "Tenant is considering a competitor. Three encumbrances on target floors and a 12% NER gap make this deal a priority intervention.",
    signals: [
      "Tenant reported considering a competitor building",
      "NER at $44/sf vs $50/sf budget — 12% shortfall",
      "ROFO on Floors 4–5 held by Atlas Group — expires Jan 1, 2028",
      "Expansion option on Floor 6 plus conflicting ROFR from Horizon Ventures",
    ],
    recs: [
      { action: "Model concession scenarios to close NER gap", urgency: "Today", agentId: "scenario-modeling" },
      { action: "Resolve conflicting ROFR before proceeding", urgency: "Before proceeding", agentId: "doc-drafting" },
    ],
  },
  // d05 — Vertex Studios · LOI · 1 encumbrance; NER slightly above budget
  "d05": {
    score: "at-risk",
    context: "1 encumbrance on adjacent space — must resolve before LOI executes",
    summary: "Expansion option on the adjacent space must be resolved before LOI can execute. Disclosure required and timeline uncertain.",
    signals: [
      "Expansion option held by Vertex Studios on Space 650 — expires Sep 30, 2027",
      "Encumbrance blocks adjacent space — rights holder must be notified before execution",
      "LOI terms otherwise aligned — NER $2/sf above budget",
      "Delay risk if rights holder exercises option",
    ],
    recs: [
      { action: "Draft expansion option notice to rights holder for Space 650", urgency: "Before LOI execution", agentId: "doc-drafting" },
    ],
  },
  // d06 — Bluewave LLC · Lease Out · active · on budget
  "d06": {
    score: "on-track",
    context: "Lease out delivered, on budget",
    summary: "Lease out package delivered and terms are on budget. Awaiting tenant signature.",
    signals: [
      "Lease out sent to Tom Reyes — awaiting countersignature",
      "NER at $51/sf — exactly on budget",
      "No encumbrances on Suite 300",
    ],
    recs: [{ action: "Follow up with Tom Reyes on countersignature", urgency: "This week", agentId: "execution-management" }],
  },
  // d07 — Pfizer · LOI · NER 3% above budget · strong momentum
  "d07": {
    score: "strong",
    context: "LOI signed, NER above budget",
    summary: "LOI executed with terms above budget. Counsel engaged and legal package in preparation.",
    signals: [
      "LOI signed by all parties",
      "NER at $62/sf vs $60/sf budget — 3% above budget",
      "No encumbrances on target floors",
      "Counsel engaged — Pfizer legal team responsive",
    ],
    recs: [{ action: "Prepare legal package for counsel handoff", urgency: "This week", agentId: "counsel-handoff" }],
  },
  // d08 — Morgan Stanley · Touring · no proposal submitted yet · competitor activity
  "d08": {
    score: "caution",
    context: "No proposal yet — competitor tours reported",
    summary: "Tour completed but no proposal delivered. Competitor activity reported on the same floor — urgency to move forward.",
    signals: [
      "Tour completed — no proposal submitted yet",
      "Competitor building reported touring the same requirement",
      "Suite 2200 top-ranked but no formal commitment from tenant team",
      "180,000 sf requirement makes this a high-priority deal to protect",
    ],
    recs: [{ action: "Submit proposal for Suite 2200 before competitor advances", urgency: "Today", agentId: "proposal-builder" }],
  },
  // d09 — Deloitte · Legal · NER 3% above budget · expansion · active
  "d09": {
    score: "strong",
    context: "Legal progressing, NER 3% above budget",
    summary: "Legal package advancing with terms above budget. Expansion deal with strong tenant engagement.",
    signals: [
      "NER at $72/sf vs $70/sf budget — 3% above target",
      "Legal package with counsel — no open flags",
      "Expansion into Suite 500 aligns with tenant's existing footprint",
      "No encumbrances on target space",
    ],
    recs: [{ action: "Monitor redline resolution progress", urgency: "This week", agentId: "negotiation-guidance" }],
  },
  // d10 — KPMG · Proposal · stalled 26 days · NER 11% below budget
  "d10": {
    score: "at-risk",
    context: "Stalled 26 days, board delay, 11% below budget",
    summary: "Proposal stalled for 26 days pending KPMG board approval. NER shortfall and prolonged silence increase execution risk.",
    signals: [
      "Proposal stalled 26 days — board review ongoing",
      "NER at $49/sf vs $55/sf budget — 11% below target",
      "No counter received — last contact 26 days ago",
      "Board approval timeline unknown",
    ],
    recs: [
      { action: "Request board meeting timeline from Paul Simmons", urgency: "Today", agentId: "deal-momentum" },
      { action: "Model revised proposal at $52/sf to bridge NER gap", urgency: "This week", agentId: "scenario-modeling" },
    ],
  },
  // d11 — Ernst & Young · Proposal · no response in 11 days
  "d11": {
    score: "caution",
    context: "Proposal unanswered for 11 days",
    summary: "Proposal delivered 11 days ago with no counter received. Silence from Claire Marsh's team warrants a follow-up.",
    signals: [
      "Proposal sent 11 days ago — no counter received from Claire Marsh",
      "NER at $58/sf vs $57/sf budget — terms are competitive",
      "No encumbrances on Suite 2200",
      "Risk of deal going cold without outreach",
    ],
    recs: [{ action: "Follow up with Claire Marsh on proposal status", urgency: "Today", agentId: "deal-momentum" }],
  },
  // d12 — HSBC · Inquiry · active · renewal
  "d12": {
    score: "on-track",
    context: "Inquiry received, coordinating tour",
    summary: "Renewal inquiry received and logged. Coordinating tour schedule with HSBC facilities team.",
    signals: [
      "Renewal inquiry received from Frank Lee",
      "Suite 900 available — matches HSBC's existing footprint",
      "No encumbrances on target space",
    ],
    recs: [{ action: "Schedule renewal tour with Frank Lee", urgency: "This week", agentId: "tour-agent" }],
  },
  // d13 — Latham & Watkins · LOI · at-risk · competitor offering lower TI
  "d13": {
    score: "at-risk",
    context: "Competitor undercutting TI, LOI stalled",
    summary: "Competitor offering lower tenant improvement allowance. LOI terms at risk of being undercut — intervention needed.",
    signals: [
      "Competitor building offering lower TI package — reported by Grace Yu",
      "NER at $65/sf vs $66/sf budget — 2% shortfall",
      "LOI not yet executed — tenant team reviewing alternatives",
      "Last communication 12 days ago",
    ],
    recs: [
      { action: "Model revised TI package to match competitor offer", urgency: "Today", agentId: "scenario-modeling" },
      { action: "Reach out to Grace Yu with updated terms", urgency: "Today", agentId: "deal-momentum" },
    ],
  },
  // d14 — JPMorgan · Legal · NER 4% above budget · expansion
  "d14": {
    score: "strong",
    context: "Legal advancing, NER 4% above budget",
    summary: "Legal package progressing well with NER above budget. Expansion deal with aligned terms and no encumbrances.",
    signals: [
      "NER at $75/sf vs $72/sf budget — 4% above target",
      "Legal package underway — no open items flagged",
      "Expansion on Floor 6 aligned with JPMorgan's existing footprint",
      "No encumbrances on target floor",
    ],
    recs: [{ action: "Monitor redline resolution progress", urgency: "This week", agentId: "negotiation-guidance" }],
  },
  // d15 — Amazon.com · Touring · active · large deal · no encumbrances
  "d15": {
    score: "on-track",
    context: "Tours underway, large block requirement",
    summary: "Tour cycle underway for a 150,000 sf block requirement. Spaces on Floors 4–6 shortlisted.",
    signals: [
      "Tour scheduled with Mia Zhao — facilities and brokerage team confirmed",
      "3 floors shortlisted for review — Floors 4, 5, 6",
      "No encumbrances on target floors",
      "No competitor tours detected",
    ],
    recs: [{ action: "Prepare block space proposal after tour", urgency: "This week", agentId: "proposal-builder" }],
  },
  // d16 — WeWork · Lease Out · stalled 28 days · NER 5% below budget
  "d16": {
    score: "at-risk",
    context: "Stalled 28 days, budget constraints",
    summary: "Lease out stalled for 28 days. WeWork citing budget constraints — NER gap and extended silence signal execution risk.",
    signals: [
      "Lease out stalled 28 days — WeWork team unresponsive",
      "NER at $38/sf vs $40/sf budget — 5% below target",
      "Tenant cited budget constraints as primary concern",
      "No encumbrances on target floors",
    ],
    recs: [
      { action: "Re-engage Ethan Ross with revised terms", urgency: "Today", agentId: "deal-momentum" },
      { action: "Model reduced TI or free rent to bridge budget gap", urgency: "This week", agentId: "scenario-modeling" },
    ],
  },
  // d17 — Google · LOI · NER 3% above budget · large deal
  "d17": {
    score: "strong",
    context: "LOI signed, NER above budget",
    summary: "LOI executed on strong terms. Google's 200,000 sf deal is advancing with terms above budget and counsel engaged.",
    signals: [
      "LOI signed — all parties aligned on key terms",
      "NER at $82/sf vs $80/sf budget — 3% above target",
      "No encumbrances on Floors 5–8",
      "Counsel handoff package initiated",
    ],
    recs: [{ action: "Monitor counsel handoff progress", urgency: "This week", agentId: "counsel-handoff" }],
  },
  // d18 — Tesla · Proposal · NER 6% above budget · active
  "d18": {
    score: "on-track",
    context: "Proposal delivered, NER above budget",
    summary: "Proposal delivered with NER above budget. Awaiting counter from Omar Khalid.",
    signals: [
      "Proposal sent to Omar Khalid — response expected",
      "NER at $35/sf vs $33/sf budget — 6% above target",
      "No encumbrances on Suite 1100",
    ],
    recs: [{ action: "Prepare counter-proposal scenarios", urgency: "This week", agentId: "scenario-modeling" }],
  },
  // d19 — Cisco · LOI · NER 5% above budget · active renewal
  "d19": {
    score: "strong",
    context: "LOI advancing, NER 5% above budget",
    summary: "LOI in progress with terms well above budget. Renewal deal with aligned terms and strong engagement.",
    signals: [
      "LOI terms agreed — NER at $58/sf vs $55/sf budget",
      "Renewal covers Floors 20–22 — aligned with existing footprint",
      "No encumbrances on target floors",
      "Jenny Park responsive — execution on track",
    ],
    recs: [{ action: "Prepare counsel handoff package", urgency: "This week", agentId: "counsel-handoff" }],
  },
  // d20 — Salesforce · Legal · NER 2% above budget · expansion
  "d20": {
    score: "strong",
    context: "Legal progressing, NER above budget",
    summary: "Legal package advancing with NER above budget. Expansion at home tower with fully aligned terms.",
    signals: [
      "NER at $90/sf vs $88/sf budget — 2% above target",
      "Legal package with counsel — no open items",
      "Salesforce expansion at Salesforce Tower — home tower advantage",
      "No encumbrances on Floor 30",
    ],
    recs: [{ action: "Monitor remaining redlines", urgency: "This week", agentId: "negotiation-guidance" }],
  },
  // d21 — BlackRock · Proposal · at-risk · slow responses · NER below budget
  "d21": {
    score: "at-risk",
    context: "Slow responses, 16-day gap, NER below budget",
    summary: "BlackRock engagement declining. No counter received and NER below budget. Intervention needed to keep deal alive.",
    signals: [
      "Last communication 16 days ago — tenant team unresponsive",
      "NER at $78/sf vs $80/sf budget — 2% below target",
      "No counter received since proposal delivery",
      "Risk of deal going cold without outreach",
    ],
    recs: [
      { action: "Re-engage Kate Morrison with updated proposal", urgency: "Today", agentId: "deal-momentum" },
    ],
  },
  // d22 — Goldman Sachs · Executed
  "d22": {
    score: "strong",
    context: "Executed — NER 4% above budget",
    summary: "Lease executed with all parties signed. NER 4% above budget. Effective date Jan 1, 2027.",
    signals: [
      "Lease executed — all parties signed Jul 1, 2026",
      "NER at $88/sf vs $85/sf budget — 4% above target",
      "185,000 sf renewal at 30 Hudson Yards — flagship execution",
    ],
    recs: [{ action: "Archive deal documentation", urgency: "This week", agentId: "data-writeback" }],
  },
  // d23 — McKinsey · LOI · NER 1% above budget · active
  "d23": {
    score: "on-track",
    context: "LOI advancing, terms aligned",
    summary: "LOI in progress with terms on budget. McKinsey team engaged and moving toward legal.",
    signals: [
      "LOI terms largely aligned — NER 1% above budget",
      "Tara Singh responsive — legal team on standby",
      "No encumbrances on Suite 4200",
    ],
    recs: [{ action: "Prepare counsel handoff package", urgency: "This week", agentId: "counsel-handoff" }],
  },
  // d24 — Spotify · Touring · active
  "d24": {
    score: "on-track",
    context: "Tours scheduled, tenant engaged",
    summary: "Tour cycle initiated with Spotify's broker. Tenant engaged and spaces under review.",
    signals: [
      "Tour scheduled with Ben Walsh — broker confirmed",
      "Suite 700 shortlisted as primary option",
      "No encumbrances on target space",
      "No competitor tours detected",
    ],
    recs: [{ action: "Prepare proposal for top-ranked space", urgency: "This week", agentId: "proposal-builder" }],
  },
  // d25 — Airbnb · Inquiry · active
  "d25": {
    score: "on-track",
    context: "Inquiry captured, spaces being matched",
    summary: "Inquiry captured and being processed. Spaces at Salesforce Tower being matched to requirements.",
    signals: [
      "Inquiry received from Lily Chen — requirement logged",
      "Floor 25 being prepared for proposal",
      "No encumbrances on target floor",
    ],
    recs: [{ action: "Schedule initial tour with Lily Chen", urgency: "This week", agentId: "tour-agent" }],
  },
  // d26 — Stripe · Proposal · NER above budget but TI ask higher than expected
  "d26": {
    score: "caution",
    context: "TI ask above standard — NER impact unclear",
    summary: "Proposal delivered above NER budget, but Stripe's TI request is above standard. Net economics need remodeling before counter.",
    signals: [
      "Proposal sent to Raj Mehta — counter expected",
      "NER at $62/sf vs $60/sf budget — 3% above target on face rent",
      "TI ask flagged as above-standard — net impact on effective NER TBD",
      "No encumbrances on Floor 15",
    ],
    recs: [{ action: "Model effective NER with Stripe's TI ask before counter", urgency: "This week", agentId: "scenario-modeling" }],
  },
  // d27 — Twitter/X · LOI · stalled 31 days · NER 13% below budget · seeking concessions
  "d27": {
    score: "at-risk",
    context: "Stalled 31 days, seeking major concessions",
    summary: "LOI stalled for 31 days. Twitter/X seeking major rent concessions with NER 13% below budget. Deal at serious risk.",
    signals: [
      "LOI stalled 31 days — tenant requesting major concessions",
      "NER at $45/sf vs $52/sf budget — 13% below target",
      "Dana Fox unresponsive for 2 weeks",
      "Cost of delay: $2,400/day based on current lease gap",
    ],
    recs: [
      { action: "Escalate concession decision to ownership", urgency: "Today", agentId: "deal-momentum" },
      { action: "Model minimum acceptable terms for Twitter/X", urgency: "Today", agentId: "scenario-modeling" },
    ],
  },
  // d28 — Uber · Proposal · NER 6% above budget · active
  "d28": {
    score: "on-track",
    context: "Proposal delivered, NER above budget",
    summary: "Proposal delivered with NER above budget. Uber team reviewing terms.",
    signals: [
      "Proposal sent to Kai Brown — under review",
      "NER at $38/sf vs $36/sf budget — 6% above target",
      "No encumbrances on Suite 800",
    ],
    recs: [{ action: "Follow up on proposal with Kai Brown", urgency: "This week", agentId: "deal-momentum" }],
  },
  // d29 — Microsoft · Legal · NER 2% above budget · large deal
  "d29": {
    score: "strong",
    context: "Legal advancing, NER above budget",
    summary: "Legal package progressing well on a landmark 250,000 sf deal. NER above budget with no open flags.",
    signals: [
      "NER at $92/sf vs $90/sf budget — 2% above target",
      "Legal package with counsel — Skadden engaged on tenant side",
      "No encumbrances on Floors 60–65",
      "Largest active deal in the portfolio",
    ],
    recs: [{ action: "Monitor remaining redlines", urgency: "This week", agentId: "negotiation-guidance" }],
  },
  // d30 — Meta · Executed
  "d30": {
    score: "strong",
    context: "Executed — NER 3% above budget",
    summary: "Lease executed with all parties signed. NER above budget on a 130,000 sf expansion.",
    signals: [
      "Lease executed — all parties signed",
      "NER at $75/sf vs $73/sf budget — 3% above target",
      "130,000 sf expansion at 30 Hudson Yards",
    ],
    recs: [{ action: "Archive deal documentation", urgency: "This week", agentId: "data-writeback" }],
  },

  // --- VTS Tower HQ additions ---
  // d39 — Hogan Lovells · Caution (stalled 14d)
  "d39": {
    score: "caution",
    context: "Stalled 14 days — no response since counter",
    summary: "Counter proposal sent 14 days ago with no response. Risk of losing momentum before LOI.",
    signals: [
      "Counter sent 7/1 — no follow-up in 14 days",
      "Decision-maker travel cited as reason for delay",
      "Competing building has been touring same prospect",
    ],
    recs: [
      { action: "Re-engage tenant rep with new availability update", urgency: "This week", agentId: "deal-momentum" },
      { action: "Offer incentive to accelerate LOI execution", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d40 — Boston Consulting Group · At risk (competitor shortlisted)
  "d40": {
    score: "at-risk",
    context: "Competitor shortlisted — touring paused",
    summary: "Prospect is actively evaluating a competing building with superior views and lower TI ask. Tour cadence has stopped.",
    signals: [
      "Prospect toured competitor twice in past 3 weeks",
      "No second tour scheduled at VTS Tower",
      "Broker confirmed competitor is shortlisted",
    ],
    recs: [
      { action: "Schedule executive-level meeting to differentiate value", urgency: "This week", agentId: "deal-momentum" },
      { action: "Revisit TI package to close gap with competitor", urgency: "This week", agentId: "deal-momentum" },
      { action: "Offer naming rights on floor as differentiator", urgency: "This week", agentId: "deal-momentum" },
    ],
  },

  // --- Empire State Building additions ---
  // d43 — Verizon · At risk (stalled 22d, board approval)
  "d43": {
    score: "at-risk",
    context: "Stalled 22 days — board approval pending",
    summary: "Renewal is stalled while Verizon awaits internal board sign-off. Budget window closes in Q3 and risk of rollover is high.",
    signals: [
      "No activity for 22 days since initial proposal",
      "Tenant rep confirmed board vote not scheduled",
      "Competing buildings are actively soliciting tenant",
    ],
    recs: [
      { action: "Escalate to ownership for direct C-suite outreach", urgency: "This week", agentId: "deal-momentum" },
      { action: "Provide timeline pressure data on space alternatives", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d44 — PVH Corp · Caution (no proposal yet)
  "d44": {
    score: "caution",
    context: "Touring complete — proposal not yet requested",
    summary: "Tours wrapped up 10 days ago but tenant has not requested a proposal. Engagement is passive and needs a push.",
    signals: [
      "Two tours completed; third not scheduled",
      "No RFP or proposal requested in 10 days post-tour",
      "Broker responsiveness has slowed",
    ],
    recs: [
      { action: "Proactively send proposal to maintain momentum", urgency: "This week", agentId: "deal-momentum" },
      { action: "Follow up with space planning study to deepen engagement", urgency: "This week", agentId: "deal-momentum" },
    ],
  },

  // --- Salesforce Tower additions ---
  // d50 — Lyft · Caution (stalled 12d)
  "d50": {
    score: "caution",
    context: "Stalled 12 days — decision on hold",
    summary: "Lyft paused touring activity citing internal reorganization. No next steps agreed upon after initial walkthrough.",
    signals: [
      "Last contact 12 days ago following first tour",
      "Tenant cited internal headcount uncertainty",
      "No follow-up tour or proposal requested",
    ],
    recs: [
      { action: "Send curated spec suite option to re-engage", urgency: "This week", agentId: "deal-momentum" },
      { action: "Propose shorter initial term to reduce commitment risk", urgency: "This week", agentId: "deal-momentum" },
    ],
  },

  // --- One Financial Plaza additions ---
  // d55 — State Street · At risk (budget cuts, possible footprint reduction)
  "d55": {
    score: "at-risk",
    context: "Budget cuts — possible 20% footprint reduction",
    summary: "State Street is in renewal discussions but internal cost initiatives may reduce their required space by 20%, jeopardizing deal economics.",
    signals: [
      "Tenant confirmed budget review underway",
      "Initial renewal proposal significantly above budget expectation",
      "Space committee recommending hybrid-first policy reducing needs",
    ],
    recs: [
      { action: "Model reduced-footprint scenario to retain tenant at lower sf", urgency: "This week", agentId: "deal-momentum" },
      { action: "Prepare tiered proposal options by square footage", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d56 — Liberty Mutual · Caution (stalled 16d)
  "d56": {
    score: "caution",
    context: "Stalled 16 days at LOI",
    summary: "LOI submitted but Liberty Mutual legal team has not responded. Internal approval process appears slower than anticipated.",
    signals: [
      "LOI sent 16 days ago with no redlines returned",
      "Tenant rep citing internal review backlog",
      "No scheduled call or meeting on calendar",
    ],
    recs: [
      { action: "Request status call with tenant's legal and real estate team", urgency: "This week", agentId: "deal-momentum" },
      { action: "Set hard expiration on LOI terms to create urgency", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d57 — John Hancock · At risk (stalled 21d)
  "d57": {
    score: "at-risk",
    context: "Stalled 21 days — no contact after tour",
    summary: "Prospect went cold after an initial tour 21 days ago. No proposal has been requested and broker has become difficult to reach.",
    signals: [
      "No outreach or follow-up in 21 days",
      "Broker not returning calls",
      "One Financial Plaza not on prospect's shortlist per market intel",
    ],
    recs: [
      { action: "Escalate to senior broker relationship contact", urgency: "This week", agentId: "deal-momentum" },
      { action: "Submit unsolicited spec suite proposal with creative terms", urgency: "This week", agentId: "deal-momentum" },
    ],
  },

  // --- Willis Tower additions ---
  // d62 — United Airlines · At risk (cost program, stalled 24d)
  "d62": {
    score: "at-risk",
    context: "Cost-reduction program — stalled 24 days",
    summary: "United Airlines is undergoing a corporate cost-reduction program that has frozen real estate decisions. Renewal is at risk of lapsing.",
    signals: [
      "No activity in 24 days following proposal submission",
      "Tenant confirmed cost freeze affecting all capital commitments",
      "Space consolidation to other Chicago locations is under review",
    ],
    recs: [
      { action: "Propose phased renewal with flexible break clause", urgency: "This week", agentId: "deal-momentum" },
      { action: "Model blend-and-extend option to reduce near-term cash impact", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d63 — Exelon · At risk (competitor building)
  "d63": {
    score: "at-risk",
    context: "Competitor building actively competing",
    summary: "Exelon is deep in LOI discussions but has revealed it is simultaneously pursuing a competing building with a more aggressive TI package.",
    signals: [
      "Prospect toured competitor building twice in last 3 weeks",
      "Broker confirmed competing LOI submitted",
      "Willis Tower TI offer is $15/sf below competitor",
    ],
    recs: [
      { action: "Close TI gap with targeted improvement to offer", urgency: "This week", agentId: "deal-momentum" },
      { action: "Leverage Willis Tower amenity advantage in executive presentation", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d64 — Hyatt Hotels · Caution (stalled 13d)
  "d64": {
    score: "caution",
    context: "Stalled 13 days after expansion tour",
    summary: "Post-tour follow-up has been unresponsive. Hyatt's real estate team appears to be evaluating multiple options without committing.",
    signals: [
      "Last contact 13 days ago following expansion tour",
      "No proposal requested despite expressed interest",
      "Competing submarkets also under evaluation",
    ],
    recs: [
      { action: "Send targeted proposal with expansion options and phasing", urgency: "This week", agentId: "deal-momentum" },
      { action: "Offer test-fit at no charge to advance decision", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d65 — Aon · Caution (stalled 17d)
  "d65": {
    score: "caution",
    context: "Stalled 17 days — renewal proposal pending internal review",
    summary: "Renewal proposal is with Aon's internal real estate committee but no feedback has been received in 17 days.",
    signals: [
      "Proposal submitted 17 days ago; no response",
      "Committee meeting reportedly scheduled but not confirmed",
      "Broker flagged competing buildings circling the tenant",
    ],
    recs: [
      { action: "Request status update call within the week", urgency: "This week", agentId: "deal-momentum" },
      { action: "Prepare updated market comp analysis to support pricing", urgency: "This week", agentId: "deal-momentum" },
    ],
  },

  // --- 30 Hudson Yards additions ---
  // d69 — Apollo Global · At risk (competitor)
  "d69": {
    score: "at-risk",
    context: "Competitor building under active evaluation",
    summary: "Apollo is evaluating an adjacent Hudson Yards tower with lower base rent and more aggressive TI. Deal is at risk of being lost.",
    signals: [
      "Broker confirmed Apollo has toured two other Hudson Yards buildings",
      "Competing LOI rumored in market",
      "Apollo rep has not responded to latest proposal follow-up",
    ],
    recs: [
      { action: "Pursue direct outreach to Apollo CFO", urgency: "This week", agentId: "deal-momentum" },
      { action: "Prepare competitive counter with enhanced concessions", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d70 — KKR · At risk (stalled 19d)
  "d70": {
    score: "at-risk",
    context: "Stalled 19 days — LOI terms under internal debate",
    summary: "KKR submitted redlines on the LOI 19 days ago but internal alignment issues have stalled execution. Risk of deal timing out.",
    signals: [
      "LOI redlines received; counter not yet sent",
      "KKR legal team and real estate team reportedly misaligned",
      "Market timing pressure — competing tenants eyeing same floors",
    ],
    recs: [
      { action: "Set firm deadline on LOI counter to maintain leverage", urgency: "This week", agentId: "deal-momentum" },
      { action: "Escalate to KKR real estate decision-maker directly", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d71 — Blackstone · Caution (stalled 15d)
  "d71": {
    score: "caution",
    context: "Stalled 15 days post-tour",
    summary: "Blackstone showed strong interest during touring but has gone quiet. No proposal has been requested in 15 days.",
    signals: [
      "Tour completed with positive feedback; no follow-up in 15 days",
      "Broker not actively pushing deal",
      "Deal not on Blackstone's internal priority list per intel",
    ],
    recs: [
      { action: "Arrange exclusive floor access with building amenity tour", urgency: "This week", agentId: "deal-momentum" },
      { action: "Submit proactive proposal to re-engage", urgency: "This week", agentId: "deal-momentum" },
    ],
  },

  // --- One World Trade Center additions ---
  // d75 — Conde Nast WTC · At risk (budget cuts)
  "d75": {
    score: "at-risk",
    context: "Content budget cuts threatening renewal size",
    summary: "Conde Nast is facing significant media industry headwinds and may reduce its footprint by up to 25% at renewal.",
    signals: [
      "Tenant confirmed editorial headcount reductions underway",
      "Broker flagged possible downsizing by 40,000–50,000 sf",
      "Renewal proposal above tenant's revised budget target",
    ],
    recs: [
      { action: "Model downsized renewal scenario to retain tenant at reduced sf", urgency: "This week", agentId: "deal-momentum" },
      { action: "Explore subleasing of excess space to offset deal economics", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d76 — Spotify WTC · Caution (stalled 11d)
  "d76": {
    score: "caution",
    context: "Stalled 11 days after first tour",
    summary: "Spotify toured One WTC but has not followed up. Decision timeline is unclear and engagement has slowed.",
    signals: [
      "Tour completed; no second tour or proposal request in 11 days",
      "Broker cited Spotify's internal real estate team restructuring",
      "Two competing buildings also under consideration",
    ],
    recs: [
      { action: "Follow up with personalized view-of-downtown pitch", urgency: "This week", agentId: "deal-momentum" },
      { action: "Propose informal roundtable with building management", urgency: "This week", agentId: "deal-momentum" },
    ],
  },

  // --- Transamerica Pyramid additions ---
  // d82 — DocuSign · At risk (remote work reducing footprint)
  "d82": {
    score: "at-risk",
    context: "Remote-first policy cutting required footprint",
    summary: "DocuSign's shift to a remote-first policy means renewal is likely to happen at a significantly reduced square footage.",
    signals: [
      "Tenant announced remote-first policy for most roles",
      "Current 41,000 sf likely targeted for reduction to 20–25,000 sf",
      "Renewal NER negotiation far below budgeted rate",
    ],
    recs: [
      { action: "Model reduced-footprint renewal to retain tenant", urgency: "This week", agentId: "deal-momentum" },
      { action: "Explore backfill options for vacated floors proactively", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d83 — Levi Strauss · Caution (stalled 14d)
  "d83": {
    score: "caution",
    context: "Stalled 14 days at LOI",
    summary: "LOI terms are agreed in principle but execution has stalled while Levi's internal approvals are pending.",
    signals: [
      "LOI agreed verbally; not yet signed after 14 days",
      "Internal approval committee meeting delayed twice",
      "Broker confident on deal but cannot force timeline",
    ],
    recs: [
      { action: "Set LOI expiration to drive execution", urgency: "This week", agentId: "deal-momentum" },
      { action: "Schedule weekly check-in call with tenant and broker", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d84 — Twitter/X Pyramid · At risk (cost cuts)
  "d84": {
    score: "at-risk",
    context: "Cost-cutting may force relocation to cheaper space",
    summary: "Twitter/X is evaluating cheaper alternatives as part of ongoing cost reduction. Existing space may be abandoned or significantly downsized.",
    signals: [
      "Tenant on record with CFO directive to cut real estate costs 40%",
      "Space is above-market; tenant seeking sub-market alternatives",
      "No renewal discussion initiated despite lease expiring in 9 months",
    ],
    recs: [
      { action: "Proactively offer below-market renewal to preempt departure", urgency: "This week", agentId: "deal-momentum" },
      { action: "Prepare backfill strategy for high-probability vacancy", urgency: "This week", agentId: "deal-momentum" },
    ],
  },

  // --- 200 Berkeley Street additions ---
  // d89 — Vertex Pharmaceuticals · At risk (budget, reduced sf)
  "d89": {
    score: "at-risk",
    context: "Budget cut — reconsidering square footage",
    summary: "Vertex is revisiting its space requirement after a budget revision, potentially reducing the deal size by 30%.",
    signals: [
      "CFO directive to reduce real estate spend by 30%",
      "Broker flagged Vertex may need only 35,000–40,000 sf",
      "NER expectation significantly below ask",
    ],
    recs: [
      { action: "Prepare tiered proposal at multiple size options", urgency: "This week", agentId: "deal-momentum" },
      { action: "Offer phased expansion rights to lock in smaller initial deal", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d90 — Rapid7 · Caution (stalled 16d)
  "d90": {
    score: "caution",
    context: "Stalled 16 days at LOI",
    summary: "Rapid7's legal team is reviewing LOI terms but has not returned redlines. Momentum risk is building.",
    signals: [
      "LOI under internal review for 16 days",
      "No redlines or counter received",
      "Competing landlord rumored to be pursuing tenant",
    ],
    recs: [
      { action: "Request status call with Rapid7 legal and real estate", urgency: "This week", agentId: "deal-momentum" },
      { action: "Set LOI expiration date to create urgency", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d91 — Brightcove · At risk (stalled 22d)
  "d91": {
    score: "at-risk",
    context: "Stalled 22 days — no contact after tour",
    summary: "Brightcove has been unresponsive for 22 days following their tour. No proposal requested and broker has not followed up.",
    signals: [
      "No outreach in 22 days post-tour",
      "Broker difficult to reach",
      "Competing Seaport District buildings actively targeting tenant",
    ],
    recs: [
      { action: "Send speculative proposal to re-engage", urgency: "This week", agentId: "deal-momentum" },
      { action: "Escalate to landlord rep for direct broker relationship call", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d92 — DraftKings · Caution (stalled 13d)
  "d92": {
    score: "caution",
    context: "Stalled 13 days — proposal not yet countered",
    summary: "DraftKings received a proposal 13 days ago but has not responded. Legal is reportedly reviewing but no feedback has come through.",
    signals: [
      "Proposal sent 7/3; no counter in 13 days",
      "Tenant rep says team is reviewing but timeline unclear",
      "Competing landlord submitted unsolicited proposal",
    ],
    recs: [
      { action: "Follow up with updated test-fit and design concepts", urgency: "This week", agentId: "deal-momentum" },
      { action: "Offer to host tenant's team for amenity preview", urgency: "This week", agentId: "deal-momentum" },
    ],
  },

  // --- One Peachtree Center additions ---
  // d96 — Cox Enterprises · At risk (footprint reduction)
  "d96": {
    score: "at-risk",
    context: "Consolidating — targeting 30% footprint reduction",
    summary: "Cox is consolidating Atlanta offices and targeting a 30% reduction in square footage at renewal, which significantly impacts NER and NPV.",
    signals: [
      "Cox confirmed consolidation to one primary Atlanta location",
      "Renewal proposal premised on 78,000 sf; tenant wants 55,000 sf",
      "Alternative buildings offering more aggressive TI for smaller footprint",
    ],
    recs: [
      { action: "Model 55,000 sf renewal scenario with enhanced TI", urgency: "This week", agentId: "deal-momentum" },
      { action: "Prepare backfill strategy for 23,000 sf vacated space", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d97 — Equifax · At risk (stalled 20d)
  "d97": {
    score: "at-risk",
    context: "Stalled 20 days — LOI execution delayed",
    summary: "Equifax LOI has been verbally agreed but execution is stalled due to internal procurement delays.",
    signals: [
      "LOI agreed 20 days ago; not yet signed",
      "Procurement review process adding unexpected delays",
      "Broker expressed concern about deal losing momentum",
    ],
    recs: [
      { action: "Request direct meeting with Equifax procurement team", urgency: "This week", agentId: "deal-momentum" },
      { action: "Offer LOI signing incentive tied to execution date", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d98 — Delta Air Lines · Caution (stalled 14d)
  "d98": {
    score: "caution",
    context: "Stalled 14 days post-tour",
    summary: "Delta toured the expansion space but has not followed up with a proposal request. Decision timeline has drifted.",
    signals: [
      "Tour completed; no proposal request in 14 days",
      "Delta real estate team cited Q3 budget cycle as factor",
      "Alternative Buckhead space also under evaluation",
    ],
    recs: [
      { action: "Proactively submit proposal to advance timeline", urgency: "This week", agentId: "deal-momentum" },
      { action: "Offer to schedule space planning study at no cost", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d99 — Invesco · Caution (stalled 11d)
  "d99": {
    score: "caution",
    context: "Stalled 11 days — proposal under internal review",
    summary: "Invesco's real estate committee is reviewing the proposal but no feedback has been provided in 11 days.",
    signals: [
      "Proposal submitted 7/4; no response as of today",
      "Internal committee review cycle typically 2 weeks",
      "Broker confirmed Invesco is not urgently motivated",
    ],
    recs: [
      { action: "Schedule committee presentation to accelerate review", urgency: "This week", agentId: "deal-momentum" },
      { action: "Provide market urgency data on comparable spaces", urgency: "This week", agentId: "deal-momentum" },
    ],
  },

  // --- Two Union Square additions ---
  // d103 — Alaska Airlines · At risk (downsizing post-merger)
  "d103": {
    score: "at-risk",
    context: "Post-merger downsizing — cutting 20% of footprint",
    summary: "Alaska Airlines is rationalizing real estate post-merger and plans to reduce Seattle footprint by 20%, putting renewal economics at significant risk.",
    signals: [
      "Merger integration team has mandated real estate consolidation",
      "Renewal proposal at full 54,000 sf is not viable for tenant",
      "Alternative sublease options in building under tenant evaluation",
    ],
    recs: [
      { action: "Model 43,000 sf renewal with enhanced incentive package", urgency: "This week", agentId: "deal-momentum" },
      { action: "Explore partnership with smaller tenant to backfill surplus", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d104 — F5 Networks · Caution (stalled 15d)
  "d104": {
    score: "caution",
    context: "Stalled 15 days — LOI terms not yet agreed",
    summary: "F5 and landlord are close on LOI terms but a sticking point on termination rights has stalled agreement for 15 days.",
    signals: [
      "LOI terms 90% agreed; termination rights clause is blocker",
      "Broker flagged potential timeline risk if not resolved this week",
      "F5 legal team has limited bandwidth due to other transactions",
    ],
    recs: [
      { action: "Propose modified termination clause with fee structure", urgency: "This week", agentId: "deal-momentum" },
      { action: "Arrange call between both legal teams to close outstanding items", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  // d105 — Weyerhaeuser · At risk (stalled 23d)
  "d105": {
    score: "at-risk",
    context: "Stalled 23 days — no contact after tour",
    summary: "Weyerhaeuser went dark after an initial tour 23 days ago. No broker follow-up and market intel suggests they may be looking at suburban options.",
    signals: [
      "No contact in 23 days post-tour",
      "Broker has not returned calls",
      "Market intel suggests suburban Bellevue buildings also in consideration",
    ],
    recs: [
      { action: "Reach out via alternate Weyerhaeuser contact to gauge interest", urgency: "This week", agentId: "deal-momentum" },
      { action: "Submit spec proposal highlighting transit access vs. suburban alternative", urgency: "This week", agentId: "deal-momentum" },
    ],
  },
  "d233": {
    score: "at-risk",
    context: "Michaels renewal is not signed",
    summary: "Michaels is weighing the market for Suite B3. The lease runs through Sep 30, 2027 and there is no signed renewal.",
    signals: [
      "No counter after the last proposal",
      "Tenant has toured other centers this quarter",
      "Lease expires Sep 30, 2027",
    ],
    recs: [
      { action: "Escalate to the tenant real estate lead and set a decision date", urgency: "This week", agentId: "deal-momentum" },
      { action: "Start marketing Suite B3 as a backfill", urgency: "This month", agentId: "deal-momentum" },
    ],
  },
  "d239": {
    score: "at-risk",
    context: "Verizon renewal is not signed",
    summary: "Verizon is weighing the market for Suite B5. The lease runs through Sep 30, 2029 and there is no signed renewal.",
    signals: [
      "No counter after the last proposal",
      "Tenant has toured other centers this quarter",
      "Lease expires Sep 30, 2029",
    ],
    recs: [
      { action: "Escalate to the tenant real estate lead and set a decision date", urgency: "This week", agentId: "deal-momentum" },
      { action: "Start marketing Suite B5 as a backfill", urgency: "This month", agentId: "deal-momentum" },
    ],
  },
  "d248": {
    score: "at-risk",
    context: "Dollar Tree renewal is not signed",
    summary: "Dollar Tree is weighing the market for Suite A4. The lease runs through Apr 30, 2026 and there is no signed renewal.",
    signals: [
      "No counter after the last proposal",
      "Tenant has toured other centers this quarter",
      "Lease expires Apr 30, 2026",
    ],
    recs: [
      { action: "Escalate to the tenant real estate lead and set a decision date", urgency: "This week", agentId: "deal-momentum" },
      { action: "Start marketing Suite A4 as a backfill", urgency: "This month", agentId: "deal-momentum" },
    ],
  },
}

export function getDealHealth(dealId: string | undefined, stage: StageValue, defaultScore: HealthScore = "on-track"): HealthEntry & { label: string; tone: BadgeTone; cls: string; textCls: string; bgCls: string } {
  const override = dealId ? HEALTH_OVERRIDES[dealId] : undefined
  const entry = override ?? HEALTH_BY_STAGE[stage][defaultScore]
  const scoreCfg = HEALTH_SCORE_CONFIG[entry.score]
  return { ...entry, label: scoreCfg.label, tone: scoreCfg.tone, cls: scoreCfg.cls, textCls: scoreCfg.textCls, bgCls: scoreCfg.bgCls }
}

// ─── Main component ───────────────────────────────────────────────────────────

interface DealProfileProps {
  /** The open form, kept in the address so the back button closes it: proposal, proposal-ai or proposal-edit:<name>. */
  form?: string
  onFormChange?: (form: string | undefined) => void
  /** Called with true while a full screen page (cash flow) replaces the profile, so the app can hide its navigation. */
  onFullScreenChange?: (on: boolean) => void
  /** Element in the breadcrumb row where the header actions render. Falls back to a row above the KPIs. */
  actionsSlot?: HTMLElement | null
  deal: Deal
  onBack: () => void
  status?: DealStatus
  onStatusChange?: (s: DealStatus) => void
  initialTab?: string
  /** Optional controlled tabs, so the app can keep them in the URL. Left: info, proposals, encumbrances. Right: updates, tasks, documents, reminders. */
  tab?: string
  onTabChange?: (tab: string) => void
  rightTab?: string
  onRightTabChange?: (tab: string) => void
}

export function DealProfile({ form: formProp, onFormChange, onFullScreenChange, actionsSlot, deal: dealProp, onBack: _onBack, status: statusProp, onStatusChange, initialTab, tab: tabProp, onTabChange, rightTab: rightTabProp, onRightTabChange }: DealProfileProps) {
  const [baseDeal, setDeal] = React.useState<Deal>(dealProp)
  React.useEffect(() => { setDeal(dealProp) }, [dealProp])
  const [meta, patchMeta] = useDealMeta(dealProp.id)
  const [life, setLife] = useDealLifecycle(dealProp.id)
  const [coordAccess, setCoordAccess] = useDealState<boolean>(GLOBAL_ID, "coordination-access", true)
  const [approvalAccess, setApprovalAccess] = useDealState<boolean>(GLOBAL_ID, "approval-access", true)
  const [lifeDialog, setLifeDialog] = React.useState<"complete" | "dead" | "edit-dead" | "delete" | null>(null)
  const budgetIds = meta.budgetIds ?? DEFAULT_BUDGET_IDS
  // The deal as the profile shows it: the budget follows the selected budgets and the size follows an override.
  const deal = React.useMemo<Deal>(() => ({
    ...baseDeal,
    budgetNer: Math.round(dealProp.budgetNer * blendedFactor(budgetIds) * 100) / 100 || baseDeal.budgetNer,
    sf: meta.sizeOverride ?? baseDeal.sf,
  }), [baseDeal, dealProp.budgetNer, budgetIds, meta.sizeOverride])
  const [editOpen, setEditOpen] = React.useState(false)
  const [editFocus, setEditFocus] = React.useState<string | undefined>()
  const openEdit = (focusId?: string) => { setEditFocus(focusId); setEditOpen(true) }
  const editInitial = infoValues(deal, meta)
  React.useEffect(() => {
    const onEdit = (e: Event) => {
      const d = (e as CustomEvent<{ dealId: string; focusId?: string }>).detail
      if (d.dealId === dealProp.id) openEdit(d.focusId)
    }
    window.addEventListener(EDIT_DEAL_EVENT, onEdit)
    return () => window.removeEventListener(EDIT_DEAL_EVENT, onEdit)
  })
  const [approval, setApproval] = React.useState<ApprovalRequest | null>(() => seedApproval(dealProp))
  const [cashflowData, setCashflowData] = React.useState<{ rounds: CashflowRound[]; index: number } | null>(null)
  const [details, setDetails] = React.useState<ProposalRound | null>(null)
  const [formState, setFormState] = React.useState<string | undefined>(undefined)
  const formKey = onFormChange ? formProp : formState
  const openForm = (key?: string) => { setFormState(key); onFormChange?.(key) }
  React.useEffect(() => { if (initialTab === "add-proposal") openForm("proposal-ai") }, [])  // eslint-disable-line react-hooks/exhaustive-deps
  const [customRounds, setCustomRounds] = React.useState<ProposalRound[]>([])
  const [roundOverrides, setRoundOverrides] = React.useState<Record<string, ProposalRound>>({})
  const builtRounds = React.useMemo(() => buildProposals(dealProp), [dealProp])
  const [deletedLabels, setDeletedLabels] = React.useState<string[]>([])
  const allRounds = React.useMemo(() => [...builtRounds.map(r => roundOverrides[r.label] ?? r), ...customRounds].filter(r => !deletedLabels.includes(r.label)), [builtRounds, roundOverrides, customRounds, deletedLabels])
  const proposalFiles = useFileQueue()
  const proposalAiOpen = formKey === "proposal-ai"
  const proposalForm = React.useMemo<{ round?: ProposalRound } | null>(() => {
    if (!formKey) return null
    if (formKey === "proposal") return {}
    if (formKey.startsWith("proposal-edit:")) {
      const label = decodeURIComponent(formKey.slice("proposal-edit:".length))
      const round = allRounds.find(r => r.label === label)
      return round ? { round } : null
    }
    return null
  }, [formKey, allRounds])
  // Open from the address (form=cashflow). After a reload there is no list to show, so fall back to every proposal, latest selected.
  const cashflow = formKey === "cashflow" ? (cashflowData ?? { rounds: allRounds, index: Math.max(allRounds.length - 1, 0) }) : null
  const fullScreen = cashflow !== null || proposalForm !== null
  React.useEffect(() => {
    onFullScreenChange?.(fullScreen)
    return () => onFullScreenChange?.(false)
  }, [fullScreen, onFullScreenChange])
  // Tenant coordination starts from the deal at any stage and adds its own tab.
  const coordination = useCoordinationProject(deal.id)
  const setCoordination = (p: CoordinationProject | null) => setCoordinationProject(deal.id, p)
  const [startOpen, setStartOpen] = React.useState(false)
  const [stage, setStage]           = React.useState<StageValue>(deal.stage as StageValue)
  const [internalStatus, setInternalStatus] = React.useState<DealStatus>(deal.status as DealStatus)
  const status    = statusProp ?? internalStatus
  const _setStatus = onStatusChange ?? setInternalStatus; void _setStatus
  const [tabState, setTabState]    = React.useState<string | null>(initialTab === "tenant-coordination" ? initialTab : null)
  const [rightTabState, setRightTabState] = React.useState(initialTab === "tasks" || initialTab === "encumbrances" ? initialTab : "updates")
  // Deals at Proposal or later open on Proposals, and on Approval while an approval is pending or approved.
  const defaultTab = approval && (approval.status === "pending" || approval.status === "approved") ? "approval" : ALL_STAGES.indexOf(stage) >= 2 ? "proposals" : "info"
  const requestedTab = tabProp === "encumbrances" ? defaultTab : (tabProp ?? tabState ?? defaultTab)
  const tab = requestedTab
  const rightTab = rightTabProp ?? (tabProp === "encumbrances" ? "encumbrances" : rightTabState)
  const setTab = (v: string) => { setTabState(v); onTabChange?.(v) }
  const setRightTab = (v: string) => { setRightTabState(v); onRightTabChange?.(v) }
  const [rightCollapsed, setRightCollapsed] = React.useState(false)
  const stageIdx = ALL_STAGES.indexOf(stage)
  const [doneMap, setDoneMap] = React.useState<Record<number, boolean>>(() => initialDone(stage))
  const [fresh, setFresh] = React.useState<Set<number>>(new Set())
  // Updates made in this session, newest first.
  const [liveFeed, setLiveFeed] = React.useState<FeedEntry[]>([])

  const log = (entry: Omit<FeedEntry, "timestamp" | "initials" | "name"> & { initials?: string; name?: string }) =>
    setLiveFeed(prev => [{ initials: "ME", name: "You", ...entry, timestamp: "Just now" }, ...prev])

  if (proposalForm) {
    const editing = proposalForm.round
    return (
      <React.Suspense fallback={<div className="flex justify-center py-16"><Spinner aria-label="Loading proposal form" /></div>}>
        <ProposalFormPage
          deal={deal}
          round={editing}
          key={proposalFiles.index}
          initialFile={proposalFiles.current}
          queueLabel={proposalFiles.label}
          priorLease={allRounds.find(r => r.party === "prior-lease") ?? null}
          appraisalRent={allRounds.find(r => r.party === "appraisal")?.rent}
          onClose={() => { proposalFiles.clear(); openForm(undefined) }}
          onSave={res => {
            const next: ProposalRound = { label: res.label, party: res.party as ProposalRound["party"], date: res.date, rent: res.rent, ti: res.ti, freeRent: res.freeRent, term: res.term, escalation: res.escalation, options: res.options }
            if (editing) {
              if (builtRounds.some(b => b.label === editing.label)) setRoundOverrides(prev => ({ ...prev, [editing.label]: next }))
              else setCustomRounds(prev => prev.map(r => (r.label === editing.label ? next : r)))
            } else {
              setCustomRounds(prev => [...prev, next])
            }
            log({ kind: "update", message: `${editing ? "Updated" : "Added"} proposal ${next.label} (${next.party}).` })
            toast.success(editing ? "Proposal updated" : "Proposal added", { description: `${next.label} for ${deal.tenant}.` })
            if (!editing && proposalFiles.advance()) return
            openForm(undefined)
            setTab("proposals")
          }}
        />
      </React.Suspense>
    )
  }

  if (cashflow) {
    return (
      <React.Suspense fallback={<div className="flex justify-center py-16"><Spinner aria-label="Loading cash flow" /></div>}>
        <CashflowPage
          deal={deal}
          rounds={cashflow.rounds}
          selected={cashflow.index}
          onSelect={index => setCashflowData({ rounds: cashflow.rounds, index })}
          onClose={() => openForm(undefined)}
        />
      </React.Suspense>
    )
  }

  if (life.deleted) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>This deal was deleted</EmptyTitle>
          <EmptyDescription>The deal with {meta.undisclosed ? "an undisclosed tenant" : deal.tenant} is removed from the pipeline.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent><Button onClick={() => { setLife({ ...life, deleted: false }); toast.success("Deal restored") }}>Restore deal</Button></EmptyContent>
      </Empty>
    )
  }
  const draftBlocker = draftApprovalBlocker(stageIdx)
  const proposalLock = approval?.status === "pending"
    ? "Proposals are locked while this deal is in approval. They unlock if the approval is rejected."
    : approval?.status === "approved"
      ? "This deal is approved, so its proposals are locked. Draft a new approval to make changes."
      : null
  const executed = stage === "Executed" || Boolean(life.completedOn)
  const editLock = executed ? "This deal is executed and locked. It cannot be edited."
    : approval?.status === "pending" ? "This deal is in approval. Editing is locked until the approval is decided."
    : life.dead ? "This deal is dead. Reopen it to make changes." : null
  const headerActions = (
    <>
      {approval ? <ApprovalStatusButton status={approval.status} onClick={() => setTab("approval")} /> : <Tooltip>
        <TooltipTrigger render={<span className="inline-flex" tabIndex={draftBlocker ? 0 : undefined} />}>
          <Button size="sm" variant="outline" disabled={Boolean(draftBlocker)} onClick={() => { setApproval(newDraft()); setTab("approval") }}>
            <Plus />Draft approval
          </Button>
        </TooltipTrigger>
        {draftBlocker && <TooltipContent className="max-w-64">{draftBlocker}</TooltipContent>}
      </Tooltip>}
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex" tabIndex={editLock ? 0 : undefined} />}>
          <Button variant="outline" size="sm" disabled={Boolean(editLock)} onClick={() => openEdit()}>
            <Pencil />Edit deal
          </Button>
        </TooltipTrigger>
        {editLock && <TooltipContent className="max-w-64">{editLock}</TooltipContent>}
      </Tooltip>
      <DealExportMenu deal={deal} stage={stage} meta={meta} rounds={allRounds} approval={approval}
        openTasks={(STAGE_TASKS[stage] ?? []).filter(t => !doneMap[t.id]).map(t => t.label)} />
      <DealActionsMenu executed={executed} dead={Boolean(life.dead)}
        onComplete={() => setLifeDialog("complete")} onDead={() => setLifeDialog("dead")} onDelete={() => setLifeDialog("delete")}
        settings={[
          { label: "Hide tenant name (deal privacy)", checked: Boolean(meta.undisclosed), onChange: c => patchMeta({ undisclosed: c }) },
          { label: "Can see tenant coordination", checked: coordAccess, onChange: setCoordAccess },
          { label: "Can see approvals", checked: approvalAccess, onChange: setApprovalAccess },
        ]} />
    </>
  )
  // Moving forward completes the tasks from the stages left behind and adds the new stage's tasks on top.
  const moveTo = (target: StageValue) => {
    const to = ALL_STAGES.indexOf(target)
    log({ kind: "update", initials: "VTS", name: "VTS system", message: `Stage updated: ${stage} → ${target}.` })
    if (to > stageIdx) {
      const left = ALL_STAGES.slice(0, to).flatMap(s => STAGE_TASKS[s]).filter(t => !doneMap[t.id])
      if (left.length) {
        setDoneMap(prev => { const next = { ...prev }; left.forEach(t => { next[t.id] = true }); return next })
        toast.success(`${left.length} ${left.length === 1 ? "task" : "tasks"} from earlier stages marked complete`)
      }
      const added = ALL_STAGES.slice(stageIdx + 1, to + 1).flatMap(s => STAGE_TASKS[s])
      setFresh(new Set(added.map(t => t.id)))
      log({ kind: "agent", initials: "AI", name: "Task Manager", message: `${left.length ? `${left.length} earlier ${left.length === 1 ? "task" : "tasks"} marked complete. ` : ""}${added.length} ${added.length === 1 ? "task" : "tasks"} added for ${target}, owners assigned.` })
      setStage(target)
      setRightTab("tasks")
    } else {
      setStage(target)
      setRightTab("updates")
    }
  }
  function requestStage(target: StageValue) {
    if (target !== stage) moveTo(target)
  }
  const completeDeal = (steps: string[]) => {
    setLife({ ...life, completedOn: todayLabel(), completedSteps: steps })
    if (stage !== "Executed") moveTo("Executed")
    log({ kind: "update", message: `Completed the deal.${steps.length ? ` ${steps.join(", ")}.` : ""}` })
    toast.success("Deal completed", { description: steps.length ? `${steps.length} ${steps.length === 1 ? "update" : "updates"} applied for ${deal.tenant}.` : `No updates applied for ${deal.tenant}.` })
  }
  const markDead = (reasons: string[], note: string) => {
    const editing = Boolean(life.dead)
    setLife({ ...life, dead: { reasons, note, on: life.dead?.on ?? todayLabel() } })
    log({ kind: "update", message: `${editing ? "Updated the reasons for the dead deal" : "Marked the deal as dead"}: ${reasons.join(", ")}.` })
    toast.success(editing ? "Reasons updated" : "Deal marked as dead")
  }
  // Changing the budgets means the numbers under approval changed, so the approval starts over.
  const changeBudgets = (ids: string[]) => {
    patchMeta({ budgetIds: ids })
    const names = BUDGET_OPTIONS.filter(b => ids.includes(b.id)).map(b => b.label).join(", ")
    log({ kind: "update", message: `Budget changed to ${names}.` })
    if (approval && approval.status !== "draft") {
      setApproval({ ...approval, status: "draft", steps: approval.steps.map(st => ({ ...st, status: "queued", comment: undefined, reviewedAt: undefined })) })
      toast.warning("Approval reset to draft", { description: "The budget changed, so approvers need to review again." })
    }
  }
  const logTour = (spaces: string[], message: string) => {
    patchMeta({ tours: [...(meta.tours ?? []), { id: `tour-${Date.now()}`, date: todayLabel(), spaces }] })
    log({ kind: "update", message: `Logged a tour${spaces.length ? ` of ${spaces.join(", ")}` : ""}. ${message}` })
    if (stageIdx === 0) { moveTo("Touring"); toast.success("Moved to Touring", { description: "Logging a tour from Inquiry moves the deal forward." }) }
  }
  // Required tasks not done in the stages before the target.
  const openRequired = (target: StageValue) => {
    const to = ALL_STAGES.indexOf(target)
    return ALL_STAGES.slice(0, to).flatMap(s => STAGE_TASKS[s]).filter(t => t.required && !doneMap[t.id]).length
  }
  const missingItems = checkpointItems(deal, stageIdx, meta).filter(i => !i.done).map(i => i.label)
  const stageTasksOpen = STAGE_TASKS[stage].filter(t => t.required && !doneMap[t.id]).length
  const openCashflow = (rounds: CashflowRound[], index: number) => { setCashflowData({ rounds, index }); openForm("cashflow") }
  const rounds = allRounds
  const latest = rounds[rounds.length - 1]
  const capital = latest ? latest.ti * deal.sf : 0
  const highlights = [
    { label: "Stage", value: stage },
    { label: "Type", value: deal.dealType },
    { label: "Total size", value: `${deal.sf.toLocaleString()} sf` },
    { label: "Percent of asset", value: `${Math.min(99, (deal.sf / 12000)).toFixed(1)}%` },
    { label: "Total rent", value: latest ? `$${Math.round((latest.rent * deal.sf * latest.term) / 12).toLocaleString()}` : "Not set" },
    { label: "Capital", value: `$${Math.round(capital).toLocaleString()}` },
    { label: "Asset", value: deal.asset },
  ]

  return (
    <div className="flex flex-col gap-4 mt-4 pb-8">
      {actionsSlot ? createPortal(headerActions, actionsSlot) : <div className="flex items-center justify-end gap-2">{headerActions}</div>}
      <React.Suspense fallback={null}>
        {details && (
          <ProposalDetailsDialog
            open
            onOpenChange={o => { if (!o) setDetails(null) }}
            deal={deal}
            round={details}
            approval={approval}
            rights={dealEncumbrances(deal).map(e => ({ optionType: e.optionType, holder: e.holder, suite: e.suite, expiry: e.expiry }))}
            tasks={(STAGE_TASKS[stage] ?? []).map(t => ({ label: t.label, done: Boolean(doneMap[t.id]) }))}
            onEdit={() => openForm(`proposal-edit:${encodeURIComponent(details.label)}`)}
            onDelete={() => { setDeletedLabels(prev => [...prev, details.label]); log({ kind: "update", message: `Deleted proposal ${details.label}.` }) }}
          />
        )}
      </React.Suspense>
      <DealFormDialog
        open={editOpen}
        mode="edit"
        deal={deal}
        initial={editInitial}
        focusId={editFocus}
        onOpenChange={setEditOpen}
        onSave={values => { setDeal(prev => valuesToDeal(values, prev.id, prev)); patchMeta(metaFromValues(values)) }}
      />


      <StartTenantCoordinationDialog
        open={startOpen}
        onOpenChange={setStartOpen}
        onStart={project => {
          setCoordination(project)
          setTab("tenant-coordination")
          log({ kind: "update", message: `Started tenant coordination with the ${project.setting.toLowerCase()} setting.` })
          toast.success("Tenant coordination started", { description: `${project.setting} for ${deal.tenant}.` })
        }}
      />

      <CompleteDealDialog key={`complete-${lifeDialog === "complete"}`} open={lifeDialog === "complete"} onOpenChange={o => { if (!o) setLifeDialog(null) }} tenant={deal.tenant} onConfirm={completeDeal} />
      <DeadDealDialog open={lifeDialog === "dead" || lifeDialog === "edit-dead"} onOpenChange={o => { if (!o) setLifeDialog(null) }} initial={lifeDialog === "edit-dead" ? life.dead : undefined} onSave={markDead} />
      <DeleteDealDialog open={lifeDialog === "delete"} onOpenChange={o => { if (!o) setLifeDialog(null) }} tenant={deal.tenant} onConfirm={() => { setLife({ ...life, deleted: true }); setLifeDialog(null); toast.success("Deal deleted") }} />

      {life.dead && <DeadDealBanner dead={life.dead} onEdit={() => setLifeDialog("edit-dead")} onReopen={() => { setLife({ ...life, dead: undefined }); log({ kind: "update", message: "Reopened the deal." }); toast.success("Deal reopened") }} />}

      {/* Financial KPI bar */}
      <FinancialBar deal={deal} stageIdx={stageIdx} onShowTasks={() => setRightTab("tasks")} missing={missingItems} tasks={stageTasksOpen} onEdit={() => openEdit()} />

      {/* Stage journey, with the data required at this stage beside it */}
      <div className="flex flex-wrap items-stretch gap-2">
        <StageJourneyBar currentStage={stage} onChange={requestStage} openRequired={openRequired} dead={Boolean(life.dead)} missing={missingItems} onEdit={() => openEdit()} onOpenTasks={() => setRightTab("tasks")} />
      </div>

      {/* Agent strip */}

      {/* Main content grid */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch">

        {/* Left col: Info / Proposals / Approval */}
        <div className="flex-[5] min-w-0 flex flex-col gap-4">
          <div className={cn(cardBase, "flex-1")}>
            <Tabs value={tab} onValueChange={v => setTab(v)} className="w-full">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
              <TabsList variant="line">
                {[
                  { value: "info",         label: "Info" },
                  { value: "proposals",    label: "Proposals" },
                  ...(approval && approvalAccess ? [{ value: "approval", label: "Approval" }] : []),
                  ...(coordAccess ? [{ value: "tenant-coordination", label: "Tenant coordination" }] : []),
                  { value: "market", label: "Market engagement" },
                ].map(({ value, label }) => (
                  <TabsTrigger key={value} value={value}>{label}</TabsTrigger>
                ))}
              </TabsList>
              <AiActionButton label="Proposal AI" tooltip="Add proposals with VTS AI" onClick={() => openForm("proposal-ai")} lockReason={proposalLock} />
              <AiAddDialog
                open={proposalAiOpen} onOpenChange={o => { if (!o) openForm(undefined) }} plural="proposals" singular="proposal"
                accept=".pdf,.doc,.docx" typesLabel="PDF or Word documents from the tenant or landlord"
                onFiles={files => { proposalFiles.start(files); openForm("proposal") }}
                onManual={() => { proposalFiles.clear(); openForm("proposal") }}
              />
              </div>
              <TabsContent value="info"><OverviewTab deal={deal} stageIdx={stageIdx} meta={meta} patch={patchMeta} spaceSf={baseDeal.sf} onEdit={openEdit} /></TabsContent>
              <TabsContent value="market"><MarketEngagementTab deal={deal} /></TabsContent>
              <TabsContent value="proposals"><ProposalsTab deal={deal} stageIdx={stageIdx} rounds={allRounds} onCashflow={openCashflow} onDetails={setDetails} meta={meta} patch={patchMeta} onBudgets={changeBudgets} /></TabsContent>
              <TabsContent value="tenant-coordination">
                {coordination ? (
                  <TenantCoordinationTab
                    project={coordination}
                    onChange={setCoordination}
                    onLog={message => log({ kind: "update", message })}
                    onDelete={() => {
                      setCoordination(null)
                      log({ kind: "update", message: "Deleted the tenant coordination project." })
                      toast.success("Tenant coordination project deleted")
                    }}
                    onComplete={() => {
                      setCoordination(null)
                      log({ kind: "update", message: "Completed tenant coordination." })
                      toast.success("Tenant coordination completed")
                    }}
                  />
                ) : (
                  <Empty>
                    <EmptyHeader>
                      <EmptyTitle>No tenant coordination yet</EmptyTitle>
                      <EmptyDescription>Track buildout milestones against the rent commencement date once the lease is moving.</EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <Button onClick={() => setStartOpen(true)}><Plus />Start tenant coordination</Button>
                    </EmptyContent>
                  </Empty>
                )}
              </TabsContent>
              {approval && approvalAccess && (
                <TabsContent value="approval">
                  <ApprovalTab
                    deal={deal}
                    approval={approval}
                    onChange={next => { setApproval(next); if (next === null) setTab("info") }}
                    highlights={highlights}
                    rights={dealEncumbrances(deal).map(e => ({ optionType: e.optionType, holder: e.holder, suite: e.suite, expiry: e.expiry }))}
                    proposalSlot={latest
                      ? <ProposalCard round={latest} sf={deal.sf} measure="psf-yr" onCashflow={() => openCashflow(rounds, rounds.length - 1)} onDetails={() => setDetails(latest)} />
                      : <p className="text-sm text-muted-foreground">No proposal yet.</p>}
                  />
                </TabsContent>
              )}
            </Tabs>
          </div>
        </div>

        {/* Right col: Updates / Tasks / Encumbrances / Docs / Reminders */}
        <div className={cn("flex flex-col gap-4 transition-all duration-300", rightCollapsed ? "lg:w-14 lg:shrink-0" : "lg:flex-[3]")}>
          <div className={cn(cardBase, "overflow-hidden h-full", rightCollapsed && "lg:!px-3 lg:!py-3")}>
            <Tabs value={rightTab} onValueChange={v => setRightTab(v)} className="w-full">
              {/* Header: toggle left of tabs, always visible */}
              <div className="flex items-center mb-4">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger render={<div className="hidden lg:block shrink-0 pb-1 mr-1" />}>
                      <Button
                        variant="ghost" size="icon"
                        onClick={() => setRightCollapsed(c => !c)}
                        className="hidden lg:flex h-6 w-6 rounded-full bg-card border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      >
                        <ChevronRight className={cn("h-3 w-3 transition-transform duration-300", rightCollapsed && "rotate-180")} />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs font-medium">
                      {rightCollapsed ? "Expand" : "Collapse"}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                <TabsList variant="line" className={cn("mb-4", rightCollapsed && "lg:hidden")}>
                    {[
                      { value: "updates",   label: "Updates" },
                      { value: "tasks",     label: "Tasks", badge: STAGE_TASKS[stage]?.filter(t => !doneMap[t.id]).length || undefined, badgeTone: "default" as const },
                      { value: "encumbrances", label: "Encumbrances", badge: dealEncumbrances(deal).length || undefined, badgeTone: "destructive-solid" as const },
                      { value: "documents", label: "Docs" },
                      { value: "reminders", label: "Reminders" },
                    ].map(({ value, label, badge, badgeTone }) => (
                      <TabsTrigger key={value} value={value}>
                        {label}
                        {badge ? <Badge size={badge < 10 ? "icon" : "sm"} variant={badgeTone ?? "destructive"} className="ml-1 font-bold">{badge}</Badge> : null}
                      </TabsTrigger>
                    ))}
                  </TabsList>
              </div>
              <div className={cn(rightCollapsed && "lg:hidden")}>
                <TabsContent value="updates">
                  <DealActivityFeed deal={deal} stage={stage} live={liveFeed} iteration={stageIdx >= 2 ? latest?.label : undefined}
                    lockReason={executed ? "This deal is executed. Only users who can edit executed deals can post updates." : null}
                    tourSpaces={[deal.space || `${deal.asset} space`, "Space 0800, floor 8", "Space 0900, floor 9"]} onLogTour={logTour} />
                </TabsContent>
                <TabsContent value="tasks"><TasksTab stage={stage} status={status} dealId={deal.id} doneMap={doneMap} setDoneMap={setDoneMap} fresh={fresh} onLog={log} /></TabsContent>
                <TabsContent value="encumbrances"><EncumbrancesTab deal={deal} /></TabsContent>
                <TabsContent value="documents"><DocumentsTab stage={stage} dealId={deal.id} onSaved={names => log({ kind: "comment", message: `Saved ${names.length === 1 ? "document" : "documents"}: ${names.join(", ")}.`, iteration: stageIdx >= 2 ? latest?.label : undefined })} /></TabsContent>
                <TabsContent value="reminders"><RemindersTab dealId={deal.id} /></TabsContent>
              </div>
            </Tabs>
          </div>
        </div>

      </div>
    </div>
  )
}
