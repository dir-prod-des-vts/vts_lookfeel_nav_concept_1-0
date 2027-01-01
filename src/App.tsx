import * as React from "react"
import { DealFavoriteStar, DealHeaderAddress, DealHeaderName } from "@/components/deal-header-name"
import { AppFrame } from "@/components/app-nav"
import { BuildingHeader } from "@/components/building-header"
import { AvailabilityOverview } from "@/components/availability-overview"
import type { VacantSpace } from "@/components/availability-overview"
import { LeasingActivity } from "@/components/leasing-activity"
import { CriticalDates } from "@/components/critical-dates"
import type { CriticalDate } from "@/components/critical-dates"
import { FinancialPerformance } from "@/components/financial-performance"
import { ActionLevers } from "@/components/action-levers"
import { DealActions } from "@/components/deal-actions"
import { FilterBar, FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS, toggleFilterValue, clearFilterKey, type FilterDef } from "@/components/filter-chip"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { matchesSearch } from "@/lib/search"
import { CardMetricsMenu } from "@/components/card-metrics-menu"
import { PortfolioGrid, SORT_OPTIONS, type SortKey as PortfolioSortKey } from "@/components/portfolio-grid"
import { PortfolioMap } from "@/components/portfolio-map"
import { KpiBar } from "@/components/kpi-bar"
import { getLanding } from "@/lib/landing"
import { AgentsPage } from "@/components/agents-page"
import { GlobalDealForm } from "@/components/global-deal-form"
import { GlobalLeaseForm } from "@/components/lease-form-dialog"
import { GlobalTenantForm } from "@/components/tenant-form-dialog"
import { DealsPage, DEALS, CardManager } from "@/components/deals-page"
import type { Deal as DealsPageDeal } from "@/components/deals-page"
import { DealProfile, TenantLogoImage, type DealStatus } from "@/components/deal-profile"
import { ThemeShowcase } from "@/components/theme-showcase"
import { FilterMenu } from "@/components/filter-menu"
import { AgentPrinciples } from "@/components/agent-principles"
import { SitePlan } from "@/components/site-plan"
import { hasSitePlan, sitePlanAvailability } from "@/lib/site-plan-data"
import { StackingPlan, type StackingPlanSpaceRef, type StackingPlanHandle, type StackingPlanCommand } from "@/components/stacking-plan"
import { SpacesPage, SPACES, type Space as SpacesPageSpace } from "@/components/spaces-page"
import { SpaceDetailPage, type SpaceRef, type SpaceStatus } from "@/components/space-detail-page"
import { PageBreadcrumb } from "@/components/page-breadcrumb"
import { LeasesPage, LEASES, type Lease } from "@/components/leases-page"
import { LeaseDetailPage, LeaseStatusSelect, type LeaseStatus } from "@/components/lease-detail-page"
import { EmailFlow } from "@/components/email-flow"
import { CompEmailFlow } from "@/components/comp-email-flow"
import { AskVTSPage } from "@/components/ask-vts"
import { DocumentAgentPage } from "@/components/document-agent-page"
import { ProposalBuilderPage } from "@/components/proposal-builder-page"
import { DealStewardPage } from "@/components/deal-steward-page"
import { TenantDigestEmailPage } from "@/components/tenant-digest-email"
import { AmPipelineEmailPage, BrokerActionEmailPage, TenantFollowupEmailPage, LawyerLeaseEmailPage, OwnerUpdateEmailPage } from "@/components/deal-steward-emails"
import { OptionsRightsPage } from "@/components/options-rights-page"
import { CriticalDatesPage } from "@/components/critical-dates-page"
import { BudgetsPage, BUDGETS, type Budget } from "@/components/budgets-page"
import { BudgetProfile } from "@/components/budget-profile"
import { BudgetFormPage } from "@/components/budget-form-page"
import { RequirementsPage, type Requirement } from "@/components/requirements-page"
import { RequirementFormDialog } from "@/components/requirement-form-dialog"
import { assetFullName } from "@/lib/budget-profile-data"

/** Spaces with budgets on file, by full building name, for the add budget spaces picker. */
const BUDGET_SPACES: Record<string, string[]> = BUDGETS.reduce<Record<string, string[]>>((acc, b) => {
  const key = assetFullName(b.asset)
  const label = `${b.floor}, Suite ${b.space}`
  acc[key] = acc[key]?.includes(label) ? acc[key] : [...(acc[key] ?? []), label]
  return acc
}, {})
import { ActivityPage } from "@/components/activity-page"
import { TenantCoordinationPage } from "@/components/tenant-coordination-page"
import { RemindersPage } from "@/components/reminders-page"
import { AppraisalsPage } from "@/components/appraisals-page"
import { CompsPage } from "@/components/comps-page"
import { InsightsPortfolioDashboardsPage } from "@/components/insights-portfolio-dashboards-page"
import { InsightsLeasingActivityPage } from "@/components/insights-leasing-activity-page"
import { InsightsPortfolioAlertsPage } from "@/components/insights-portfolio-alerts-page"
import { InsightsPortfolioReportsPage } from "@/components/insights-portfolio-reports-page"
import { InsightsLeaseChartsPage } from "@/components/insights-lease-charts-page"
import { MarketListingsPage } from "@/components/market-listings-page"
import { MarketListingProfilePage } from "@/components/market-listing-profile-page"
import { MarketBuildingsPage } from "@/components/market-buildings-page"
import { MarketBuildingProfilePage } from "@/components/market-building-profile-page"
import { MarketTourbooksPage } from "@/components/market-tourbooks-page"
import { MarketSharesPage } from "@/components/market-shares-page"
import { MarketAnalyticsPage } from "@/components/market-analytics-page"
import { MarketInquiriesPage } from "@/components/market-inquiries-page"
import { TenantsPage } from "@/components/tenants-page"
import { TenantProfile, entityLabel, type TenantProfileHandle } from "@/components/tenant-profile"
import { tenantMeta } from "@/lib/tenants-data"
import { AGGREGATE_PREFIX, entityTenants, isParentTenant, tenantFamily } from "@/lib/tenant-profile-data"
import { PlanningPage } from "@/components/planning-page"
import { TwoBuildingView } from "@/components/two-building-view"
import { DealTasksPage } from "@/components/deal-tasks-page"
import { DocVaultPage } from "@/components/doc-vault-page"
import { AbstractionPage } from "@/components/abstraction-page"
import { DOCS_ONLY, DOCS_ONLY_PAGES } from "@/lib/docs-only"
import { AbstractPage } from "@/components/abstract-page"
import { AbstractByIdRoute } from "@/components/abstract-route"
import { isLive } from "@/api/client"
import { leaseForTenant, leaseForVaultTenant } from "@/lib/abstract-data"
import { navigate, markInitialEntry, isAppEntry, setRouteParam, previousHash } from "@/lib/route-state"
import { DealMonitorCard, DealHygieneCard } from "@/components/pipeline-review-cards"
import { ApprovalsCard, IdleDealsCard, RollingLeasesCard, LargestVacanciesCard, EncumbrancesCard, DealsVsBudgetCard, ReconciliationCard, DealsInLegalCard, BrokerActivityCard, MonitorAgentCard, HygieneAgentCard, TenantsInMarketCard, MoveInsOutsCard, TenantCoordinationCard, TopTenantsCard, PipelineByStageCard, MyActionsCard, type PersonaNav } from "@/components/persona-cards"
import { ChatPatternProvider, type ChatCommand } from "@/contexts/chat-pattern"
import { Toaster } from "@/components/ui/sonner"
import { toast } from "sonner"
import { ChatSideOver } from "@/components/chat-side-over"
import { ChatSidePush } from "@/components/chat-side-push"
import { useChatPattern } from "@/contexts/chat-pattern"

const STACKING_COMMANDS: ChatCommand[] = [
  { label: "Fast-forward 18 months", reply: "Showing the stacking plan 18 months from now. Several leases expire in this window.", cmd: { type: "setSliderMonths", months: 18 } },
  { label: "Show 2028 expirations", reply: "Filtered to spaces expiring in 2028. Three tenants are in their renewal windows.", cmd: { type: "replaceFilters", filters: { expBucket: ["2028"] } } },
  { label: "Show vacant spaces", reply: "Filtered to all currently vacant spaces across the building.", cmd: { type: "replaceFilters", filters: { occupancy: ["vacant"] } } },
  { label: "Show near-term renewal risks", reply: "Filtered to leases expiring in 2027 and 2028. Five tenants are within their renewal windows — I'd recommend initiating outreach for Pacific Wealth, Meridian Health, and Carlyle first given their encumbrance positions.", cmd: { type: "replaceFilters", filters: { expBucket: ["2027", "2028"] } } },
]

const SITE_PLAN_COMMANDS: ChatCommand[] = [
  { label: "Fast-forward 18 months", reply: "Showing the site plan 18 months from now. Several leases expire in this window.", cmd: { type: "setSliderMonths", months: 18 } },
  { label: "Show 2027 expirations", reply: "Filtered to spaces expiring in 2027.", cmd: { type: "replaceFilters", filters: { expBucket: ["2027"] } } },
  { label: "Show vacant spaces", reply: "Filtered to the vacant and available spaces on the site.", cmd: { type: "replaceFilters", filters: { occupancy: ["vacant"] } } },
  { label: "Clear filters", reply: "Cleared all filters.", cmd: { type: "clearFilters" } },
]

// Maps stacking-plan display names → standardized LEASES tenant names
const TENANT_ALIAS: Record<string, string> = {
  "Blackstone Group":         "Blackstone Inc.",
  "Vantage Point Capital":    "Vantage Point Capital LP",
  "Amazon MGM Studios":       "Amazon.com Inc.",
  "Sullivan & Cromwell":      "Sullivan & Cromwell LLP",
  "Pacific Wealth Mngt.":     "Pacific Wealth Management LLC",
  "Meridian Health Partners": "Meridian Health Partners Inc.",
  "Carlyle & Associates":     "The Carlyle Group Inc.",
  "CVS Health":               "CVS Health Corporation",
}
function findLease(tenant: string, assetName?: string) {
  const key = TENANT_ALIAS[tenant] ?? tenant
  if (assetName) return LEASES.find(x => x.tenant === key && x.asset === assetName) ?? LEASES.find(x => x.tenant === key)
  return LEASES.find(x => x.tenant === key)
}

function AgentsViewAwareFrame(props: React.ComponentProps<typeof AppFrame>) {
  const { agentsView, showMarket, showInsights, showCompare } = useChatPattern()
  return <AppFrame {...props} hideAgentsPage={agentsView === "ask-vts"} hideMarket={!showMarket} hideInsights={!showInsights} hideCompare={!showCompare} />
}

function SidePushMain({ children, fullPage }: { children: React.ReactNode; fullPage?: boolean }) {
  const { sidePushOpen } = useChatPattern()
  return (
    <div
      data-page-scroll=""
      className={cn(
        "transition-all duration-300 ease-in-out h-full pr-4 pb-4 pt-4 flex flex-col overflow-y-auto overflow-x-clip",
        fullPage ? "pl-4 md:px-6" : "pl-4",
        sidePushOpen && "pr-[396px]"
      )}
    >
      {children}
    </div>
  )
}
import { cn } from "@/lib/utils"
import { AiAddDialog, useFileQueue } from "@/components/ai-add-dialog"
import { BUDGET_IMPORT_ACCEPT, BUDGET_IMPORT_TYPES_LABEL } from "@/lib/budget-import"
import type { BudgetVersionKind } from "@/lib/budget-versions"
import { type LucideIcon, Activity, BellRing, UserCircle, Pencil, Download, Share2, FileType2, FileSpreadsheet, ChevronDown, LayoutGrid, Table2, Map } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import buildingImg from "@/assets/building.jpg"

// ── Overview view switcher ─────────────────────────────────────────────────────

type OverviewCardId = "kpis" | "availability" | "financial" | "leasing" | "deal-actions" | "critical-dates" | "action-levers" | "deal-monitor" | "deal-hygiene"
  | "approvals" | "idle-deals" | "rolling-leases" | "largest-vacancies" | "encumbrances" | "deals-vs-budget" | "reconciliation" | "deals-in-legal" | "broker-activity" | "monitor-agent" | "hygiene-agent" | "tenants-in-market" | "move-ins-outs" | "tenant-coordination" | "top-tenants" | "pipeline-stage" | "my-actions"

interface OverviewView {
  id: string
  name: string
  cards: OverviewCardId[]
  isDefault: boolean
  builtIn?: boolean
  /** Portfolio views also remember the applied filters, search and sort. */
  filters?: Record<string, string[]>
  search?: string
  sort?: string
}

const OVERVIEW_CARD_DEFS: { id: OverviewCardId; label: string; span: 1 | 1.5 | 2 | 3 }[] = [
  { id: "kpis",            label: "KPIs",                span: 3 },
  { id: "availability",    label: "Availability",        span: 1 },
  { id: "financial",       label: "Financial performance", span: 2 },
  { id: "leasing",         label: "Leasing activity",    span: 2 },
  { id: "deal-actions",    label: "Deal actions",         span: 1 },
  { id: "critical-dates",  label: "Critical dates",       span: 2 },
  { id: "action-levers",   label: "Action levers",        span: 1 },
  { id: "deal-monitor",    label: "Deal monitor table",   span: 3 },
  { id: "deal-hygiene",    label: "Deal hygiene table",   span: 3 },
  { id: "approvals",         label: "Approvals",            span: 1.5 },
  { id: "idle-deals",        label: "Idle deals",           span: 2 },
  { id: "rolling-leases",    label: "Rolling leases",       span: 1.5 },
  { id: "largest-vacancies", label: "Vacancy",              span: 1.5 },
  { id: "encumbrances",      label: "Encumbrances to clear", span: 1.5 },
  { id: "tenant-coordination", label: "Tenant coordination", span: 1.5 },
  { id: "top-tenants",       label: "Top tenants",          span: 1.5 },
  { id: "pipeline-stage",    label: "Pipeline by stage",    span: 1.5 },
  { id: "my-actions",        label: "My actions",           span: 1.5 },
  { id: "deals-vs-budget",   label: "NER vs budget",        span: 1.5 },
  { id: "reconciliation",    label: "Deals and leases",     span: 1.5 },
  { id: "deals-in-legal",    label: "Deals in legal",       span: 1.5 },
  { id: "broker-activity",   label: "Broker activity",      span: 1.5 },
  { id: "monitor-agent",     label: "Deal monitor",         span: 1 },
  { id: "hygiene-agent",     label: "Deal hygiene",         span: 1.5 },
  { id: "tenants-in-market", label: "Requirements",         span: 1.5 },
  { id: "move-ins-outs",     label: "Move-ins and move-outs", span: 2 },
]

/** The grid has 6 columns so a card can take half a row. Spans are in thirds, so 1.5 is half. */
const SPAN_CLASS: Record<number, string> = { 2: "md:col-span-2", 3: "md:col-span-3", 4: "md:col-span-4", 5: "md:col-span-5", 6: "md:col-span-6" }
const spanClass = (span: number) => SPAN_CLASS[Math.round(span * 2)] ?? ""

const PERSONA_VIEWS: { id: string; name: string; cards: OverviewCardId[] }[] = [
  { id: "full", name: "Full overview", cards: ["availability", "financial", "leasing", "deal-actions", "critical-dates", "action-levers"] },
  { id: "portfolio", name: "Portfolio management", cards: ["rolling-leases", "largest-vacancies", "approvals", "deals-vs-budget", "critical-dates", "availability"] },
  { id: "asset", name: "Asset management", cards: ["my-actions", "approvals", "pipeline-stage", "rolling-leases", "top-tenants", "idle-deals", "monitor-agent", "deals-vs-budget", "encumbrances", "critical-dates", "action-levers"] },
  { id: "leasing", name: "Leasing", cards: ["tenants-in-market", "largest-vacancies", "idle-deals", "monitor-agent", "leasing", "deal-actions"] },
  { id: "finance", name: "Finance", cards: ["deals-vs-budget", "reconciliation", "rolling-leases", "approvals", "financial", "action-levers"] },
  { id: "legal", name: "Legal", cards: ["encumbrances", "deals-in-legal", "reconciliation", "hygiene-agent", "critical-dates"] },
  { id: "property", name: "Property management", cards: ["move-ins-outs", "critical-dates", "monitor-agent", "tenant-coordination", "rolling-leases"] },
]

const BUILT_IN_VIEWS: OverviewView[] = PERSONA_VIEWS.map((v, i) => ({
  id: v.id === "full" ? "view-full" : `view-${v.id}`, name: v.name,
  cards: ["kpis", ...v.cards], isDefault: i === 0, builtIn: true,
}))
/** Views from earlier versions that the persona views replace. */
const REMOVED_VIEW_IDS = new Set(["view-financial", "view-pipeline"])

// Adds built-in views that a saved list predates, right after the last saved built-in
function withMissingBuiltIns(saved: OverviewView[], builtIns: OverviewView[]): OverviewView[] {
  const all = [...saved, ...builtIns.filter(b => !saved.some(v => v.id === b.id))]
  // Built-in views keep the order they are defined in, and the user's own views follow.
  const rank = (v: OverviewView) => { const i = builtIns.findIndex(b => b.id === v.id); return i < 0 ? builtIns.length : i }
  return all.map((v, i) => ({ v, i })).sort((a, b) => rank(a.v) - rank(b.v) || a.i - b.i).map(x => x.v)
}

/** Drops views that were removed and makes sure one view is the default. */
function withDefault(views: OverviewView[], fallbackId: string): OverviewView[] {
  return views.some(v => v.isDefault) ? views : views.map(v => ({ ...v, isDefault: v.id === fallbackId }))
}

function migrateViews(saved: OverviewView[]): OverviewView[] {
  // Keep built-in views in sync with BUILT_IN_VIEWS definition (handles new cards added to built-ins)
  const kept = saved.filter(v => !REMOVED_VIEW_IDS.has(v.id)).map(v => {
    const builtIn = BUILT_IN_VIEWS.find(b => b.id === v.id)
    return builtIn ? { ...builtIn, isDefault: v.isDefault } : v
  })
  return withDefault(withMissingBuiltIns(kept, BUILT_IN_VIEWS), "view-full")
}

function initialViewId(storageViewsKey: string, _storageActiveKey: string, builtIns: OverviewView[], migrate: (v: OverviewView[]) => OverviewView[] = x => x): string {
  try {
    const s = localStorage.getItem(storageViewsKey)
    const views = s ? migrate(JSON.parse(s)) : builtIns
    return views.find(v => v.isDefault)?.id ?? builtIns[0].id
  } catch { return builtIns[0].id }
}

function initialLiveCards(storageViewsKey: string, _storageActiveKey: string, builtIns: OverviewView[], migrate: (v: OverviewView[]) => OverviewView[] = x => x): OverviewCardId[] {
  try {
    const s = localStorage.getItem(storageViewsKey)
    const views = s ? migrate(JSON.parse(s)) : builtIns
    const id = views.find(v => v.isDefault)?.id ?? builtIns[0].id
    return views.find(v => v.id === id)?.cards ?? builtIns[0].cards
  } catch { return builtIns[0].cards }
}

function useOverviewViews() {
  const [views, setViews] = React.useState<OverviewView[]>(() => {
    try {
      const saved = localStorage.getItem("overview:views")
      return saved ? migrateViews(JSON.parse(saved)) : BUILT_IN_VIEWS
    } catch { return BUILT_IN_VIEWS }
  })
  const [activeViewId, setActiveViewId] = React.useState<string>(() => initialViewId("overview:views", "overview:activeViewId", BUILT_IN_VIEWS, migrateViews))
  const [liveCards, setLiveCards] = React.useState<OverviewCardId[]>(() => initialLiveCards("overview:views", "overview:activeViewId", BUILT_IN_VIEWS, migrateViews))

  function persistViews(next: OverviewView[]) {
    setViews(next)
    localStorage.setItem("overview:views", JSON.stringify(next))
  }
  function selectView(id: string) {
    setActiveViewId(id)
    localStorage.setItem("overview:activeViewId", id)
    const v = views.find(v => v.id === id)
    if (v) setLiveCards(v.cards)
  }
  function saveView(name: string) {
    const id = `view-${Date.now()}`
    const newView: OverviewView = { id, name, cards: liveCards, isDefault: false }
    persistViews([...views, newView])
    selectView(id)
  }
  function renameView(id: string, name: string) {
    persistViews(views.map(v => v.id === id ? { ...v, name } : v))
  }
  function deleteView(id: string) {
    const next = views.filter(v => v.id !== id)
    persistViews(next)
    if (activeViewId === id) selectView(next[0]?.id ?? BUILT_IN_VIEWS[0].id)
  }
  function setDefault(id: string) {
    persistViews(views.map(v => ({ ...v, isDefault: v.id === id })))
    localStorage.setItem("overview:activeViewId", id)
    selectView(id)
  }
  function toggleCard(cardId: OverviewCardId) {
    setLiveCards(prev => prev.includes(cardId) ? prev.filter(c => c !== cardId) : [...prev, cardId])
  }
  function reorderCards(next: OverviewCardId[]) { setLiveCards(next) }

  const activeView = views.find(v => v.id === activeViewId) ?? views[0]
  return { views, activeView, liveCards, selectView, saveView, renameView, deleteView, setDefault, toggleCard, reorderCards }
}

// Portfolio card views use the same OverviewCardId set but exclude "kpis" (portfolio has its own KPI bar)
type PortfolioCardId = Exclude<OverviewCardId, "kpis">
const PORTFOLIO_CARD_DEFS = OVERVIEW_CARD_DEFS.filter(c => c.id !== "kpis") as { id: PortfolioCardId; label: string; span: 1 | 2 | 3 }[]

const BUILT_IN_PORTFOLIO_VIEWS: OverviewView[] = [
  { id: "pv-assets", name: "Assets", cards: [], isDefault: true, builtIn: true },
  ...PERSONA_VIEWS.map(v => ({ id: `pv-${v.id}`, name: v.name, cards: v.cards, isDefault: false, builtIn: true })),
]
/** Portfolio views from earlier versions that the persona views replace. */
const REMOVED_PORTFOLIO_VIEW_IDS = new Set(["pv-financial", "pv-pipeline"])

const portfolioFilterDefs = (): FilterDef[] => [
  { key: "market", label: "Market", options: [...new Set(ASSETS.map(a => a.market))].sort().map(v => ({ label: v, value: v })) },
  { key: "_occupancy", label: "Occupancy", options: ["90% or more", "75 to 90%", "Under 75%"].map(v => ({ label: v, value: v })) },
  { key: "_vsBudget", label: "In-place rent vs budget", options: ["Above budget", "Below budget"].map(v => ({ label: v, value: v })) },
  { key: "_rollover", label: "Rollover, 12 mo", options: ["None", "Under 100K sf", "100K sf or more"].map(v => ({ label: v, value: v })) },
  { key: "_size", label: "Building size", options: ["Under 500K sf", "500K to 1M sf", "1M sf or more"].map(v => ({ label: v, value: v })) },
  { key: "_walt", label: "WALT", options: ["Under 3 years", "3 to 5 years", "5+ years"].map(v => ({ label: v, value: v })) },
  { key: "_deals", label: "Active deals", options: ["None", "1 to 3", "4 or more"].map(v => ({ label: v, value: v })) },
]

function assetBuckets(id: string): Record<string, string> {
  const k = ASSET_KPIS[id]
  if (!k) return {}
  const walt = parseFloat(k.walt) || 0
  return {
    _occupancy: k.occupancy >= 90 ? "90% or more" : k.occupancy >= 75 ? "75 to 90%" : "Under 75%",
    _vsBudget: k.uwDelta >= 0 ? "Above budget" : "Below budget",
    _rollover: k.rolloverSf === 0 ? "None" : k.rolloverSf < 100000 ? "Under 100K sf" : "100K sf or more",
    _size: k.rsfSf < 500000 ? "Under 500K sf" : k.rsfSf < 1000000 ? "500K to 1M sf" : "1M sf or more",
    _walt: walt < 3 ? "Under 3 years" : walt < 5 ? "3 to 5 years" : "5+ years",
    _deals: k.activeDeals === 0 ? "None" : k.activeDeals <= 3 ? "1 to 3" : "4 or more",
  }
}

function assetMatchesFilters(a: (typeof ASSETS)[number], filters: Record<string, string[]>, search: string) {
  const buckets = assetBuckets(a.id)
  for (const [key, values] of Object.entries(filters)) {
    if (!values.length) continue
    const mine = key === "market" ? a.market : buckets[key]
    if (!values.includes(mine)) return false
  }
  return !search.trim() || matchesSearch({ name: a.name, address: a.address, market: a.market }, search)
}

/** The sort menu lists each sortable column once. SORT_OPTIONS holds one key per direction. */
const portfolioSortFields = () => SORT_OPTIONS.reduce<{ id: string; label: string }[]>((out, o) => {
  const id = o.key.replace(/_(asc|desc)$/, "")
  if (!out.some(f => f.id === id)) out.push({ id, label: o.group ?? o.label })
  return out
}, [])

const migratePortfolioViews = (saved: OverviewView[]) => withDefault(withMissingBuiltIns(saved.filter(v => !REMOVED_PORTFOLIO_VIEW_IDS.has(v.id)).map(v => {
  const builtIn = BUILT_IN_PORTFOLIO_VIEWS.find(b => b.id === v.id)
  return builtIn && v.id !== "pv-assets" ? { ...builtIn, isDefault: v.isDefault } : v
}), BUILT_IN_PORTFOLIO_VIEWS), "pv-assets")

function usePortfolioViews() {
  const [views, setViews] = React.useState<OverviewView[]>(() => {
    try { const s = localStorage.getItem("portfolio:views"); return s ? migratePortfolioViews(JSON.parse(s)) : BUILT_IN_PORTFOLIO_VIEWS } catch { return BUILT_IN_PORTFOLIO_VIEWS }
  })
  const [activeViewId, setActiveViewId] = React.useState<string>(() => initialViewId("portfolio:views", "portfolio:activeViewId", BUILT_IN_PORTFOLIO_VIEWS, migratePortfolioViews))
  const [liveCards, setLiveCards] = React.useState<OverviewCardId[]>(() => initialLiveCards("portfolio:views", "portfolio:activeViewId", BUILT_IN_PORTFOLIO_VIEWS, migratePortfolioViews))

  function persist(next: OverviewView[]) { setViews(next); localStorage.setItem("portfolio:views", JSON.stringify(next)) }
  function selectView(id: string) {
    setActiveViewId(id); localStorage.setItem("portfolio:activeViewId", id)
    const v = views.find(v => v.id === id)
    if (v) setLiveCards(v.cards)
  }
  function saveView(name: string, extra?: Partial<OverviewView>) {
    const id = `pv-${Date.now()}`
    const newView: OverviewView = { id, name, cards: liveCards, isDefault: false, ...extra }
    persist([...views, newView]); selectView(id)
  }
  function renameView(id: string, name: string) { persist(views.map(v => v.id === id ? { ...v, name } : v)) }
  function deleteView(id: string) {
    const next = views.filter(v => v.id !== id); persist(next)
    if (activeViewId === id) selectView(next[0]?.id ?? BUILT_IN_PORTFOLIO_VIEWS[0].id)
  }
  function setDefault(id: string) {
    persist(views.map(v => ({ ...v, isDefault: v.id === id })))
    localStorage.setItem("portfolio:activeViewId", id)
    selectView(id)
  }
  function toggleCard(cardId: OverviewCardId) {
    setLiveCards(prev => prev.includes(cardId) ? prev.filter(c => c !== cardId) : [...prev, cardId])
  }
  function reorderCards(next: OverviewCardId[]) { setLiveCards(next) }

  const activeView = views.find(v => v.id === activeViewId) ?? views[0]
  return { views, activeView, liveCards, selectView, saveView, renameView, deleteView, setDefault, toggleCard, reorderCards }
}

function GlobalPlaceholderPage({ icon: Icon, title, description }: {
  icon: LucideIcon
  title: string
  description?: string
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-4 rounded-2xl bg-card/70 backdrop-blur-md border border-border/70 min-h-[calc(100vh-1rem)]">
      <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-5">
        <Icon className="h-7 w-7 text-primary" strokeWidth={1.5} />
      </div>
      <h1 className="text-2xl font-medium text-foreground mb-2">{title}</h1>
      <p className="text-sm text-muted-foreground max-w-xs">{description ?? "This page is a placeholder. Content coming soon."}</p>
    </div>
  )
}

const ASSET_MARKET: Record<string, string> = {
  "vts-tower":     "New York",
  "one-financial": "Providence",
  "empire-state":  "New York",
  "salesforce":    "San Francisco",
  "willis":        "Chicago",
  "hudson-yards":  "New York",
  "one-wtc":       "New York",
  "transamerica":  "San Francisco",
  "peachtree":     "Atlanta",
  "union-square":  "Seattle",
  "200-berkeley":  "Boston",
  "port-newark":   "Northern New Jersey",
  "harbor-square": "Fairfield County",
  "meadowlands":   "Northern New Jersey",
  "lehigh-commerce": "Lehigh Valley",
  "ontario-terminal": "Inland Empire",
  "alliance-flex": "Dallas-Fort Worth",
  "cedar-grove":   "Austin",
  "lakeshore-village": "Chicago",
  "sunset-plaza":  "Phoenix",
  "bayfront-marketplace": "Tampa",
}

const PILL_BASE = "inline-flex items-center rounded-full bg-primary/10 text-primary px-2.5 py-1 text-sm font-medium tabular-nums transition-colors cursor-pointer select-none hover:bg-primary/20"

function HeaderPill({ label, items, onItemClick }: {
  label: string
  items: string[]
  onItemClick?: (index: number) => void
}) {
  const [open, setOpen] = React.useState(false)
  const ref = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  return (
    <div ref={ref} className="relative">
      <span className={PILL_BASE} onClick={() => setOpen(o => !o)}>{label}</span>
      {open && (
        <div className="absolute top-full left-0 mt-1.5 z-50 min-w-52 rounded-xl border border-sidebar-border bg-sidebar shadow-xl shadow-black/40 overflow-hidden flex flex-col">
          {items.map((item, i) => (
            <button
              key={item}
              className={cn(
                "w-full text-left px-3 py-2 text-sm transition-colors",
                onItemClick
                  ? "text-sidebar-foreground hover:bg-sidebar-accent/60"
                  : "text-sidebar-foreground/80 cursor-default"
              )}
              onClick={() => { if (onItemClick) { onItemClick(i); setOpen(false) } }}
            >
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function MultiImage({ assetIds }: { assetIds: string[] }) {
  const ids = assetIds.slice(0, 4)
  return (
    <div className="shrink-0 w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 grid grid-cols-2 gap-px rounded-xl overflow-hidden">
      {ids.map(id => (
        <img key={id} src={ASSET_DETAILS[id]?.image} alt="" className="w-full h-full object-cover" />
      ))}
    </div>
  )
}

/** Open deals, and those past the LOI that are not yet executed, for the given assets (all assets when none are given). */
const dealCounts = (assetNames?: Set<string>) => {
  const open = DEALS.filter(d => d.status !== "executed" && d.stage !== "Executed" && (!assetNames || assetNames.has(d.asset)))
  return { active: open.length, postLoi: open.filter(d => d.stage === "LOI" || d.stage === "Legal" || d.stage === "Lease Out").length }
}

export const ASSETS = [
  { id: "vts-tower",     name: "VTS Tower Headquarters",  address: "114 West 41st Street, New York, NY 10036",  lat: 40.7549,  lng: -73.9922,  market: "New York" },
  { id: "one-financial", name: "One Financial Plaza",      address: "1 Financial Plaza, Providence, RI 02903",   lat: 41.8231,  lng: -71.4119,  market: "Providence" },
  { id: "empire-state",  name: "Empire State Building",    address: "350 5th Ave, New York, NY 10118",           lat: 40.7484,  lng: -73.9856,  market: "New York" },
  { id: "salesforce",    name: "Salesforce Tower",         address: "415 Mission St, San Francisco, CA 94105",   lat: 37.7897,  lng: -122.3966, market: "San Francisco" },
  { id: "willis",        name: "Willis Tower",             address: "233 S Wacker Dr, Chicago, IL 60606",        lat: 41.8789,  lng: -87.6359,  market: "Chicago" },
  { id: "hudson-yards",  name: "30 Hudson Yards",          address: "30 Hudson Yards, New York, NY 10001",       lat: 40.7540,  lng: -74.0019,  market: "New York" },
  { id: "one-wtc",       name: "One World Trade Center",   address: "285 Fulton St, New York, NY 10007",         lat: 40.7127,  lng: -74.0134,  market: "New York" },
  { id: "transamerica",  name: "Transamerica Pyramid",     address: "600 Montgomery St, San Francisco, CA 94111",lat: 37.7952,  lng: -122.4028, market: "San Francisco" },
  { id: "peachtree",     name: "One Peachtree Center",     address: "303 Peachtree St NE, Atlanta, GA 30308",    lat: 33.7579,  lng: -84.3878,  market: "Atlanta" },
  { id: "union-square",  name: "Two Union Square",         address: "601 Union St, Seattle, WA 98101",           lat: 47.6062,  lng: -122.3321, market: "Seattle" },
  { id: "200-berkeley",  name: "200 Berkeley Street",      address: "200 Berkeley St, Boston, MA 02116",         lat: 42.3488,  lng: -71.0756,  market: "Boston" },
  { id: "port-newark",   name: "Port Newark Distribution Center", address: "88 Doremus Ave, Newark, NJ 07105",   lat: 40.7100,  lng: -74.1350,  market: "Northern New Jersey" },
  { id: "meadowlands",   name: "Meadowlands Logistics Center", address: "255 Murray Hill Pkwy, East Rutherford, NJ 07073", lat: 40.8135, lng: -74.0745, market: "Northern New Jersey" },
  { id: "lehigh-commerce", name: "Lehigh Commerce Park",   address: "1800 Commerce Way, Allentown, PA 18106",     lat: 40.6084,  lng: -75.4902,  market: "Lehigh Valley" },
  { id: "ontario-terminal", name: "Ontario Cross-Dock Terminal", address: "4500 E Jurupa St, Ontario, CA 91761", lat: 34.0450, lng: -117.5900, market: "Inland Empire" },
  { id: "alliance-flex", name: "Alliance Flex Park",       address: "9100 Alliance Gateway, Fort Worth, TX 76177", lat: 32.9900, lng: -97.3200, market: "Dallas-Fort Worth" },
  { id: "harbor-square", name: "Harbor Square Mall",       address: "1250 Post Rd, Fairfield, CT 06824",         lat: 41.1430,  lng: -73.2630,  market: "Fairfield County" },
  { id: "cedar-grove", name: "Cedar Grove Power Center", address: "11200 Research Blvd, Austin, TX 78759", lat: 30.4160, lng: -97.7490, market: "Austin" },
  { id: "lakeshore-village", name: "Lakeshore Village", address: "1550 Ogden Ave, Naperville, IL 60540", lat: 41.7790, lng: -88.1470, market: "Chicago" },
  { id: "sunset-plaza", name: "Sunset Plaza", address: "7014 E Scottsdale Rd, Scottsdale, AZ 85251", lat: 33.4940, lng: -111.9260, market: "Phoenix" },
  { id: "bayfront-marketplace", name: "Bayfront Marketplace", address: "3900 N Dale Mabry Hwy, Tampa, FL 33607", lat: 27.9810, lng: -82.5060, market: "Tampa" },
]

/** Street address by asset name. */
const ASSET_ADDRESSES: Record<string, string> = Object.fromEntries(ASSETS.map(a => [a.name, a.address]))

export const PORTFOLIOS = [
  { id: "northeast",   name: "Northeast Corridor",  assetIds: ["vts-tower", "one-financial", "empire-state", "one-wtc", "200-berkeley"] },
  { id: "industrial",   name: "Industrial Portfolio", assetIds: ["port-newark", "meadowlands", "lehigh-commerce", "ontario-terminal", "alliance-flex"] },
  { id: "retail",       name: "Retail Portfolio",     assetIds: ["harbor-square", "cedar-grove", "lakeshore-village", "sunset-plaza", "bayfront-marketplace"] },
  { id: "west-coast",  name: "West Coast Portfolio", assetIds: ["salesforce", "transamerica", "union-square"] },
  { id: "midwest",     name: "Midwest Holdings",     assetIds: ["willis", "hudson-yards", "peachtree"] },
]

export const ASSET_DETAILS: Record<string, { city: string; image: string }> = {
  "vts-tower":     { city: "Built 2017 · 52 floors · Office",   image: "https://images.unsplash.com/photo-1583009640887-eafd1a994d30?w=800&h=500&fit=crop&crop=center&auto=format" },
  "one-financial": { city: "Built 1992 · 36 floors · Office",   image: "https://images.unsplash.com/photo-1554435493-93422e8220c8?w=800&h=500&fit=crop&auto=format" },
  "empire-state":  { city: "Built 1931 · 102 floors · Office",  image: "https://images.unsplash.com/photo-1499092346589-b9b6be3e94b2?w=800&h=500&fit=crop&auto=format" },
  "salesforce":    { city: "Built 2018 · 61 floors · Office",   image: "https://images.unsplash.com/photo-1464938050520-ef2270bb8ce8?w=800&h=500&fit=crop&auto=format" },
  "willis":        { city: "Built 1973 · 110 floors · Office",  image: "https://images.unsplash.com/photo-1487958449943-2429e8be8625?w=800&h=500&fit=crop&auto=format" },
  "hudson-yards":  { city: "Built 2019 · 73 floors · Office",   image: "https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=800&h=500&fit=crop&auto=format" },
  "one-wtc":       { city: "Built 2014 · 104 floors · Office",  image: "https://images.unsplash.com/photo-1518005020951-eccb494ad742?w=800&h=500&fit=crop&auto=format" },
  "transamerica":  { city: "Built 1972 · 48 floors · Office",   image: "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=800&h=500&fit=crop&auto=format" },
  "peachtree":     { city: "Built 1992 · 60 floors · Office",   image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800&h=500&fit=crop&auto=format" },
  "union-square":  { city: "Built 1989 · 56 floors · Office",   image: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&h=500&fit=crop&auto=format" },
  "port-newark":   { city: "Built 2008 · 1 building · Industrial",   image: "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=800&h=500&fit=crop&auto=format" },
  "meadowlands":   { city: "Built 2012 · 1 building · Industrial",   image: "https://images.unsplash.com/photo-1553413077-190dd305871c?w=800&h=500&fit=crop&auto=format" },
  "lehigh-commerce": { city: "Built 2016 · 2 buildings · Industrial", image: "https://images.unsplash.com/photo-1565891741441-64926e441838?w=800&h=500&fit=crop&auto=format" },
  "ontario-terminal": { city: "Built 2019 · 1 building · Industrial", image: "https://images.unsplash.com/photo-1580674285054-bed31e145f59?w=800&h=500&fit=crop&auto=format" },
  "alliance-flex": { city: "Built 2007 · 3 buildings · Flex",        image: "https://images.unsplash.com/photo-1587293852726-70cdb56c2866?w=800&h=500&fit=crop&auto=format" },
  "harbor-square": { city: "Built 1989 · 4 buildings · Retail",     image: "https://images.unsplash.com/photo-1519567241046-7f570eee3ce6?w=800&h=500&fit=crop&auto=format" },
  "cedar-grove":  { city: "Built 2006 · 3 buildings · Retail",     image: "https://images.unsplash.com/photo-1705885805784-f5e2189c8aa7?w=800&h=500&fit=crop&auto=format" },
  "lakeshore-village": { city: "Built 1998 · 3 buildings · Retail", image: "https://images.unsplash.com/photo-1758448500766-fdbb9f0925bc?w=800&h=500&fit=crop&auto=format" },
  "sunset-plaza": { city: "Built 2012 · 3 buildings · Retail",     image: "https://images.unsplash.com/photo-1739139967241-54f697e4b25a?w=800&h=500&fit=crop&auto=format" },
  "bayfront-marketplace": { city: "Built 2001 · 3 buildings · Retail", image: "https://images.unsplash.com/photo-1650156951199-e3727a657a52?w=800&h=500&fit=crop&auto=format" },
  "200-berkeley":  { city: "Built 1947 · 28 floors · Office",   image: "https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&h=500&fit=crop&auto=format" },
}

import { downloadCsv } from "@/lib/export-csv"
import { ASSET_KPIS, rollupKpis, type KpiTarget } from "@/lib/asset-kpis"
import { STAGES } from "@/components/deals-table"
export { ASSET_KPIS }






const CRITICAL_DATES: CriticalDate[] = [
  { tenant: "Pfizer",              asset: "VTS Tower Headquarters", type: "Lease Expiration",              space: "Suite 1200",   sf: 117000, date: "Sep 15, 2026", monthsOut: 2,  category: "expiring" },
  { tenant: "Morgan Stanley",      asset: "VTS Tower Headquarters", type: "Lease Expiration",              space: "Floors 8–11",  sf: 116000, date: "Nov 1, 2026",  monthsOut: 4,  category: "expiring" },
  { tenant: "Deloitte LLP",        asset: "VTS Tower Headquarters", type: "Rent Commencement Date",        space: "Suite 500",    sf: 43000,  date: "Dec 1, 2026",  monthsOut: 5,  category: "expiring" },
  { tenant: "KPMG",                asset: "VTS Tower Headquarters", type: "Renewal Window Opens",          space: "Suite 3400",   sf: 117000, date: "Jan 31, 2027", monthsOut: 6,  category: "renewal"  },
  { tenant: "Ernst & Young",       asset: "One Financial Plaza",    type: "Contraction Option Deadline",   space: "Suite 2200",   sf: 80100,  date: "Mar 1, 2027",  monthsOut: 8,  category: "options"  },
  { tenant: "HSBC Holdings",       asset: "One Financial Plaza",    type: "ROFO Latest Notice Date",       space: "Suite 900",    sf: 69300,  date: "Apr 15, 2027", monthsOut: 9,  category: "options"  },
  { tenant: "Latham & Watkins",    asset: "Willis Tower",           type: "Renewal Window Opens",          space: "Floors 14–15", sf: 119000, date: "May 1, 2027",  monthsOut: 10, category: "renewal"  },
  { tenant: "JPMorgan Chase",      asset: "Willis Tower",           type: "Expansion Option Deadline",     space: "Floor 6",      sf: 55800,  date: "Jun 30, 2027", monthsOut: 11, category: "options"  },
]

/** Occupied and vacant area for some assets, and their largest vacant suites, from the leases and spaces lists. */
function availabilityFor(assetNames: string[]) {
  const names = new Set(assetNames)
  const occupiedSf = LEASES.filter(l => names.has(l.asset) && l.leaseStatus === "In Place").reduce((t, l) => t + l.sf, 0)
  const open = SPACES.filter(sp => names.has(sp.asset) && sp.status === "Available")
  return {
    occupiedSf,
    vacantSf: open.reduce((t, sp) => t + sp.sf, 0),
    vacantSpaces: [...open].sort((a, b) => b.sf - a.sf).slice(0, 4).map<VacantSpace>(sp => ({ space: sp.space, sf: sp.sf, daysVacant: sp.days })),
  }
}

// Captured before React mounts so StrictMode double-mount doesn't read a cleaned URL
const _initNavClosed = new URLSearchParams(
  window.location.hash.replace(/^[^?]*/, "").slice(1)
).get("nav") === "collapsed"

// Scroll handling for page changes. A new page opens at the top; the browser back and forward buttons
// return to where you were. Positions are kept per URL, ignoring the nav open or closed setting.
const scrollByRoute: Record<string, number> = {}
const routeKey = (hash: string) => hash.replace(/([?&])nav=[^&]*&?/, "$1").replace(/[?&]$/, "")
// A page is the route plus what it is showing (a deal, tenant or budget). Switching tabs on a page keeps the scroll.
const pageKeyOf = (hash: string) => {
  const [path, query = ""] = hash.split("?")
  const params = new URLSearchParams(query)
  return [path, ...["deal", "tenant", "budget", "edit", "agent", "form", "lease", "space", "market", "dashboard", "alert"].map(k => params.get(k) ?? "")].join("|")
}
function scrollMainTo(top: number) {
  const main = document.querySelector<HTMLElement>("[data-page-scroll]") ?? document.querySelector("main")
  if (!main) return
  let tries = 0
  // The new page may not be tall enough yet, so keep trying for a few frames.
  const step = () => {
    main.scrollTo({ top })
    if (Math.abs(main.scrollTop - top) > 2 && tries++ < 30) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
let lastPageKey = pageKeyOf(window.location.hash)
// The pages visited so far. Landing on the page just before this one (a back button, breadcrumb or closing a detail)
// is a "back": it returns to the saved scroll. Anything else is a new page and opens at the top.
const pageStack: string[] = [lastPageKey]
function enterPage(key: string): boolean {
  if (pageStack.length > 1 && pageStack[pageStack.length - 2] === key) { pageStack.pop(); return true }
  pageStack.push(key)
  return false
}

// Detail views that live in the address. A lease is found again by its id. A space has no id of its own, so the
// ones opened this session are remembered; a pasted link to a space opens the Spaces list instead.
const spaceKey = (sp: SpaceRef) => [sp.assetName ?? "", sp.floor, sp.suite].join("|")
const spaceRegistry: Record<string, SpaceRef> = {}
const leaseFromParam = (id: string | null) => (id ? LEASES.find(l => l.id === id) ?? null : null)
const spaceFromParam = (key: string | null) => (key ? spaceRegistry[key] ?? null : null)
const marketFromParam = (v: string | null): { kind: "listing" | "building"; id: string } | null => {
  const [kind, ...rest] = (v ?? "").split(":")
  return (kind === "listing" || kind === "building") && rest.length ? { kind, id: rest.join(":") } : null
}

function exportOverviewCsv(assets: { id: string; name: string }[]) {
  downloadCsv("overview.csv", ["Asset", "Rentable area (sf)", "Vacant (sf)", "Occupancy"],
    assets.map(a => {
      const k = ASSET_KPIS[a.id]
      return [a.name, k ? Math.round(k.rsfSf) : "", k ? Math.round(k.vacantSf) : "", k && k.rsfSf ? `${(((k.rsfSf - k.vacantSf) / k.rsfSf) * 100).toFixed(1)}%` : ""]
    }))
}

function shareCurrentView() {
  const url = window.location.href
  const done = () => toast.success("Link copied", { description: "Anyone with access to the prototype can open this view." })
  // Older browsers and embedded views block the clipboard API, so fall back to copying from a hidden field.
  const fallback = () => {
    const field = document.createElement("textarea")
    field.value = url
    field.className = "fixed -top-96 opacity-0"
    document.body.appendChild(field)
    field.select()
    const ok = document.execCommand("copy")
    field.remove()
    if (ok) done()
    else toast.error("Could not copy the link", { description: url })
  }
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done, fallback)
  else fallback()
}

export default function App() {
  const [navCollapsed, setNavCollapsed] = React.useState(_initNavClosed)
  // True from the moment the app asks the browser to go back until the address changes, so one close is one step.
  const backPending = React.useRef(false)
  function parseHash() {
    const raw = window.location.hash.replace(/^#\//, "")
    const [pathPart, queryPart] = raw.split("?")
    const parts = pathPart.split("/")
    const page = parts[0] || "dashboard"
    const asset = parts[1] || getLanding() || "vts-tower"
    const params = new URLSearchParams(queryPart ?? "")
    return { page, asset, form: params.get("form"), dealId: params.get("deal"), tenant: params.get("tenant"), budget: params.get("budget"), edit: params.get("edit"), agentId: params.get("agent"), view: params.get("view"), comp: params.get("comp"), nav: params.get("nav"), pvView: params.get("pvView"), pvSort: params.get("pvSort"), pvDisplay: params.get("pvDisplay"), ovView: params.get("ovView"), tab: params.get("tab"), pane: params.get("pane"), lease: params.get("lease"), space: params.get("space"), market: params.get("market") }
  }

  const [currentPage, setCurrentPage] = React.useState(() => (DOCS_ONLY && !DOCS_ONLY_PAGES.includes(parseHash().page) ? "doc-vault" : parseHash().page))
  const [selectedAssetId, setSelectedAssetId] = React.useState(() => parseHash().asset)
  // A KPI click opens the page that explains the number, with the filters that reproduce it.
  const [kpiView, setKpiView] = React.useState<{ page: string; filters: Record<string, string[]> } | null>(null)
  React.useEffect(() => { if (kpiView && currentPage !== kpiView.page) setKpiView(null) }, [currentPage, kpiView])
  const openKpi = React.useCallback((target: KpiTarget, assetId?: string) => {
    const open = (page: string, filters: Record<string, string[]>) => { if (page === "leases") setSelectedLease(null); if (page === "spaces") setSelectedSpace(null); if (page === "deals") setSelectedDeal(null); setKpiView({ page, filters }); if (assetId) setSelectedAssetId(assetId); setCurrentPage(page) }
    switch (target) {
      case "rsf":      return open("spaces", { availability: ["Available", "Not available"], lifecycle: ["Active"] })
      case "vacancy":  return open("spaces", { availability: ["Available"], lifecycle: ["Active"] })
      case "rollover": return open("leases", { leaseStatus: ["In Place"], expiry: ["12"] })
      case "walt":     return open("leases", { leaseStatus: ["In Place"] })
      case "deals":    return open("deals", { stage: STAGES.filter(st => st !== "Executed") })
      case "post-loi": return open("deals", { stage: ["LOI", "Legal", "Lease Out"] })
    }
  }, [])
  const [defaultAgentId, setDefaultAgentId] = React.useState(() => parseHash().agentId ?? undefined)
  const [agentView, setAgentView] = React.useState<"list" | "grid">(() => parseHash().view === "grid" ? "grid" : "list")
  const [dealActionsEl, setDealActionsEl] = React.useState<HTMLDivElement | null>(null)
  const [dealFullScreen, setDealFullScreen] = React.useState(false)
  const [selectedDeal, setSelectedDeal] = React.useState<DealsPageDeal | null>(() => {
    const { dealId } = parseHash()
    return dealId ? (DEALS.find(d => d.id === dealId) ?? null) : null
  })
  // Open tabs on the deal profile, kept in the URL as tab and pane. Tied to a deal id so a different deal opens on the defaults.
  const [dealView, setDealView] = React.useState<{ id: string | null; tab?: string; pane?: string; form?: string }>(() => { const h = parseHash(); return { id: h.dealId, tab: h.tab ?? undefined, pane: h.pane ?? undefined, form: h.form ?? undefined } })
  const dealTab = selectedDeal && dealView.id === selectedDeal.id ? dealView.tab : undefined
  const dealPane = selectedDeal && dealView.id === selectedDeal.id ? dealView.pane : undefined
  const dealForm = selectedDeal && dealView.id === selectedDeal.id ? dealView.form : undefined
  const [selectedDealStatus, setSelectedDealStatus] = React.useState<DealStatus>("active")
  const [selectedDealInitialTab, setSelectedDealInitialTab] = React.useState<string | undefined>(undefined)
  React.useEffect(() => {
    if (selectedDeal) setSelectedDealStatus(selectedDeal.status as DealStatus)
  }, [selectedDeal])
  const overviewViews = useOverviewViews()
  const portfolioViews = usePortfolioViews()
  React.useLayoutEffect(() => {
    // bookmark is the source of truth on mount — no URL override
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [portfolioMapView, setPortfolioMapView] = React.useState(() => parseHash().pvDisplay === "map")
  const [portfolioMapFilter, setPortfolioMapFilter] = React.useState<string | null>(null)
  const [portfolioCardSort, setPortfolioCardSort] = React.useState<PortfolioSortKey>(() => (parseHash().pvSort as PortfolioSortKey) ?? "name_asc")
  const [portfolioFilters, setPortfolioFilters] = React.useState<Record<string, string[]>>({})
  const [portfolioSearch, setPortfolioSearch] = React.useState("")
  const [portfolioView, setPortfolioView] = React.useState<"cards" | "table">(() => parseHash().pvDisplay === "table" ? "table" : "cards")
  const [selectedSpace, setSelectedSpace] = React.useState<SpaceRef | null>(() => spaceFromParam(parseHash().space))
  const [selectedSpaceStatus, setSelectedSpaceStatus] = React.useState<SpaceStatus>("Available")
  const [selectedLease, setSelectedLease] = React.useState<Lease | null>(() => leaseFromParam(parseHash().lease))
  const [selectedAbstract, setSelectedAbstract] = React.useState<Lease | null>(() => {
    const opened = new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("abstract")
    return opened ? leaseForTenant(opened, undefined) ?? null : null
  })
  // Live mode opens an abstract by its id (documents and tasks carry it as `abstract_id`); mock mode uses the lease above.
  const [selectedAbstractId, setSelectedAbstractId] = React.useState<string | null>(() => new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("abstractId"))
  const [selectedTenant, setSelectedTenant] = React.useState<string | null>(() => parseHash().tenant)
  const [selectedBudget, setSelectedBudget] = React.useState<Budget | null>(() => BUDGETS.find(b => b.id === parseHash().budget) ?? null)
  const [addingBudget, setAddingBudget] = React.useState(() => parseHash().budget === "new")
  const [budgetAi, setBudgetAi] = React.useState(() => parseHash().budget === "new-ai")
  const budgetFiles = useFileQueue()
  const [budgetVersionKind, setBudgetVersionKind] = React.useState<BudgetVersionKind>("Original")
  const [editingBudget, setEditingBudget] = React.useState(() => Boolean(parseHash().budget) && parseHash().edit === "1")
  const [addingRequirement, setAddingRequirement] = React.useState(false)
  const [requirementAi, setRequirementAi] = React.useState(false)
  const requirementFiles = useFileQueue()
  const keepRequirementOpen = React.useRef(false)
  // A Market profile (listing or building) opens over its list page; leaving that page closes it.
  const [marketDetail, setMarketDetail] = React.useState<{ kind: "listing" | "building"; id: string } | null>(() => marketFromParam(parseHash().market))
  React.useEffect(() => {
    setMarketDetail(d => (d && currentPage !== (d.kind === "listing" ? "listings" : "buildings") ? null : d))
  }, [currentPage])
  const [editingRequirement, setEditingRequirement] = React.useState<Requirement | null>(null)
  const [sessionRequirements, setSessionRequirements] = React.useState<Requirement[]>([])
  const [removedRequirementIds, setRemovedRequirementIds] = React.useState<string[]>([])
  const [requirementOverrides, setRequirementOverrides] = React.useState<Record<string, Requirement>>({})
  const [sessionBudgets, setSessionBudgets] = React.useState<Budget[]>([])
  const [budgetOverrides, setBudgetOverrides] = React.useState<Record<string, Budget>>({})
  const findBudget = (id: string | null) => (id ? sessionBudgets.find(b => b.id === id) ?? budgetOverrides[id] ?? BUDGETS.find(b => b.id === id) ?? null : null)
  const findBudgetRef = React.useRef(findBudget)
  findBudgetRef.current = findBudget
  React.useEffect(() => { if (currentPage !== "requirements") { setAddingRequirement(false); setEditingRequirement(null) } }, [currentPage])
  React.useEffect(() => { if (currentPage !== "budgets") { setSelectedBudget(null); setAddingBudget(false); setEditingBudget(false) } }, [currentPage])
  const [selectedLeaseStatus, setSelectedLeaseStatus] = React.useState<LeaseStatus>("Active")
  const [askVtsKey, setAskVtsKey] = React.useState(0)
  const stackingPlanRef = React.useRef<StackingPlanHandle>(null)
  const tenantProfileRef = React.useRef<TenantProfileHandle>(null)
  useChatPattern()
  const [isDark, setIsDark] = React.useState(() => document.documentElement.classList.contains("dark"))

  React.useEffect(() => {
    const globalPages = ["ai", "theme", "principles", "activity", "reminders", "avatar", "inquiry-email", "inquiry-email-forward", "inquiry-email-confirm", "comp-email", "comp-email-forward", "comp-email-confirm", "ask-vts", "document-agent", "proposal-builder", "deal-monitor", "deal-monitor-email-am", "deal-monitor-email-broker", "deal-monitor-email-tenant", "deal-monitor-email-lawyer", "deal-monitor-email-owner", "tenant-digest-email", "filter-menu"]
    let base = globalPages.includes(currentPage)
      ? `/${currentPage}`
      : `/${currentPage}/${selectedAssetId}`
    const params: string[] = []
    if (selectedDeal) params.push(`deal=${selectedDeal.id}`)
    if (selectedDeal && dealTab && dealTab !== "info") params.push(`tab=${dealTab}`)
    if (selectedDeal && dealPane && dealPane !== "updates") params.push(`pane=${dealPane}`)
    if (selectedDeal && dealForm) params.push(`form=${encodeURIComponent(dealForm)}`)
    if (currentPage === "tenants" && selectedTenant) params.push(`tenant=${encodeURIComponent(selectedTenant)}`)
    if (currentPage === "budgets" && addingBudget) params.push("budget=new")
    else if (currentPage === "budgets" && budgetAi) params.push("budget=new-ai")
    else if (currentPage === "budgets" && selectedBudget) params.push(`budget=${selectedBudget.id}`, ...(editingBudget ? ["edit=1"] : []))
    if (currentPage === "ai" && agentView === "grid") params.push("view=grid")
    if (currentPage === "leases" && selectedLease) params.push(`lease=${encodeURIComponent(selectedLease.id)}`)
    if (currentPage === "spaces" && selectedSpace) { spaceRegistry[spaceKey(selectedSpace)] = selectedSpace; params.push(`space=${encodeURIComponent(spaceKey(selectedSpace))}`) }
    if (marketDetail && currentPage === (marketDetail.kind === "listing" ? "listings" : "buildings")) params.push(`market=${marketDetail.kind}:${encodeURIComponent(marketDetail.id)}`)
    params.push(navCollapsed ? "nav=collapsed" : "nav=expanded")
    params.push(DOCS_ONLY ? "mode=docs" : "mode=full")
    const isPortfolioPage = currentPage === "dashboard" && (selectedAssetId === "all" || PORTFOLIOS.some(p => p.id === selectedAssetId))
    if (isPortfolioPage) {
      params.push(`pvSort=${portfolioCardSort}`)
      params.push(`pvDisplay=${portfolioMapView ? "map" : portfolioView}`)
    }
    // ovView intentionally not written to URL — bookmark is source of truth on refresh
    // Doc vault and Abstraction keep their own state in the address (filters, task, tab, tenant). Any other page may
    // keep a detail view there too (an Insights dashboard), so what this effect does not own is carried over, as long
    // as the page has not changed.
    const pageOwnsQuery = currentPage === "doc-vault" || currentPage === "abstraction"
    if (pageOwnsQuery) {
      if (selectedAbstract) params.push(`abstract=${encodeURIComponent(selectedAbstract.tenant)}`)
      else if (selectedAbstractId) params.push(`abstractId=${encodeURIComponent(selectedAbstractId)}`)
    }
    const [currentPath, currentQuery = ""] = window.location.hash.split("?")
    if (pageOwnsQuery || currentPath === `#${base}`) {
      const OWNED = new Set(["deal", "pane", "form", "budget", "edit", "view", "nav", "mode", "pvSort", "pvDisplay", "pvView", "ovView", "comp", "agent", "abstract", "abstractId", "lease", "space", "market", ...(pageOwnsQuery ? [] : ["tab", "tenant"])])
      new URLSearchParams(currentQuery).forEach((value, key) => { if (!OWNED.has(key)) params.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`) })
    }
    if (params.length) base += `?${params.join("&")}`
    if (window.location.hash !== `#${base}`) {
      const nextPageKey = pageKeyOf(`#${base}`)
      const samePage = pageKeyOf(window.location.hash) === nextPageKey
      if (backPending.current) return
      // Closing a detail view, or a breadcrumb back to the page before this one, steps back in history instead of
      // adding another entry, so the browser's Back button does not walk the same two pages in a circle.
      if (!samePage && window.history.state?.app === 1 && (previousHash() ?? "") !== "" && pageKeyOf(previousHash() ?? "") === nextPageKey) {
        backPending.current = true
        window.setTimeout(() => { backPending.current = false }, 400)
        window.history.back()
        return
      }
      // A different page, detail view or form is a new history entry; a tab, the nav or a sort order is not.
      navigate(`#${base}`, { replace: samePage })
      if (nextPageKey !== lastPageKey) {
        lastPageKey = nextPageKey
        scrollMainTo(enterPage(nextPageKey) ? scrollByRoute[routeKey(`#${base}`)] ?? 0 : 0)
      }
    }
  }, [marketDetail, selectedLease, selectedSpace, currentPage, selectedAssetId, selectedDeal, dealTab, dealPane, dealForm, selectedTenant, selectedBudget, addingBudget, budgetAi, editingBudget, agentView, navCollapsed, portfolioCardSort, portfolioMapView, portfolioView, selectedAbstract, selectedAbstractId])

  React.useEffect(() => {
    const onScroll = (e: Event) => {
      if ((e.target as HTMLElement | null)?.hasAttribute?.("data-page-scroll")) scrollByRoute[routeKey(window.location.hash)] = (e.target as HTMLElement).scrollTop
    }
    document.addEventListener("scroll", onScroll, true)
    return () => document.removeEventListener("scroll", onScroll, true)
  }, [])

  React.useEffect(() => {
    const onHashChange = () => {
      backPending.current = false
      // Back, forward or a pasted link: return to where this page was left, or the top.
      lastPageKey = pageKeyOf(window.location.hash)
      enterPage(lastPageKey)
      scrollMainTo(scrollByRoute[routeKey(window.location.hash)] ?? 0)
      const { page, asset, dealId, tenant, budget, edit, agentId, comp, nav, pvView, pvSort, pvDisplay, ovView, tab: hashTab, pane: hashPane, form: hashForm, lease: hashLease, space: hashSpace, market: hashMarket } = parseHash()
      // Going back or forward keeps the nav as it is now: it is a preference, not part of the page. A pasted or
      // scripted link (one this app did not write) can still set it.
      if (!isAppEntry()) {
        if (nav === "collapsed") setNavCollapsed(true)
        else if (nav === "expanded") setNavCollapsed(false)
      }
      setCurrentPage(page)
      const space = page === "spaces" ? spaceFromParam(hashSpace) : null
      setSelectedSpace(space)
      if (space) setSelectedSpaceStatus((space.status as SpaceStatus) ?? "Available")
      const lease = page === "leases" ? leaseFromParam(hashLease) : null
      setSelectedLease(lease)
      if (lease) setSelectedLeaseStatus(lease.status as LeaseStatus)
      setMarketDetail(marketFromParam(hashMarket))
      // An address that names something this session cannot open (a pasted space link) loses that part in place,
      // so Back never lands on an entry that rewrites itself.
      if (hashSpace && !space) setRouteParam("space", null, { replace: true })
      if (hashLease && !lease) setRouteParam("lease", null, { replace: true })
      if (page === "doc-vault" || page === "abstraction") {
        const q = new URLSearchParams(window.location.hash.split("?")[1] ?? "")
        const opened = q.get("abstract")
        setSelectedAbstract(opened ? leaseForTenant(opened, undefined) ?? null : null)
        setSelectedAbstractId(q.get("abstractId"))
      }
      setSelectedTenant(page === "tenants" ? tenant : null)
      setSelectedBudget(page === "budgets" ? findBudgetRef.current(budget) : null)
      setAddingBudget(page === "budgets" && budget === "new")
      setBudgetAi(page === "budgets" && budget === "new-ai")
      setEditingBudget(page === "budgets" && Boolean(budget) && budget !== "new" && edit === "1")
      setSelectedAssetId(asset)
      setDefaultAgentId(agentId ?? undefined)
      if (pvView) portfolioViews.selectView(pvView)
      if (pvSort) setPortfolioCardSort(pvSort as PortfolioSortKey)
      if (pvDisplay === "map") { setPortfolioMapView(true) }
      else if (pvDisplay === "table") { setPortfolioMapView(false); setPortfolioView("table") }
      else if (pvDisplay === "cards") { setPortfolioMapView(false); setPortfolioView("cards") }
      if (ovView) overviewViews.selectView(ovView)
      if (comp === "added") toast.success("Comp added", { description: "Salesforce · One Vanderbilt added to your comps database.", duration: 5000 })
      if (dealId) {
        const deal = DEALS.find(d => d.id === dealId) ?? null
        setSelectedDeal(deal)
        setDealView({ id: dealId, tab: hashTab ?? undefined, pane: hashPane ?? undefined, form: hashForm ?? undefined })
        if (dealId === "d00") toast.success("Deal added", { description: "Amazon.com · VTS Tower added to your pipeline.", duration: 5000 })
      } else {
        setSelectedDeal(null)
      }
    }
    markInitialEntry()
    // Back and forward fire popstate and hashchange together; an address this app did not write fires only hashchange.
    window.addEventListener("hashchange", onHashChange)
    return () => window.removeEventListener("hashchange", onHashChange)
  }, [])

  // Choosing an asset keeps the current page, as the asset selector does. The stacking plan only exists
  // for a single asset, so a portfolio or all assets selection from there goes to the overview.
  const changeAsset = (id: string) => {
    const toPortfolioOrAll = id === "all" || PORTFOLIOS.some(p => p.id === id)
    if (toPortfolioOrAll && currentPage === "stacking") setCurrentPage("dashboard")
    setSelectedAssetId(id)
  }

  const goAskVts = React.useCallback(() => {
    setCurrentPage("ask-vts")
    setAskVtsKey(k => k + 1)
  }, [])

  const toggleDark = () => {
    setIsDark(d => {
      const next = !d
      document.documentElement.classList.toggle("dark", next)
      return next
    })
  }

  const PAGE_LABELS: Record<string, string> = {
    "dashboard": "Overview",
    "stacking": hasSitePlan(selectedAssetId) ? "Site plan" : "Stacking plan", "spaces": "Spaces", "compare-buildings": "Compare buildings",
    "leases": "Leases", "critical-dates": "Critical dates", "options-rights": "Options", "tenants": "Tenants",
    "deals": "Deals", "deal-tasks": "Deal tasks", "tenant-coord": "Tenant coordination", "requirements": "Requirements",
    "planning": "Planning", "budgets": "Budgets", "appraisals": "Appraisals", "comps": "Comps", "doc-vault": "Doc vault",
    "market": "Market", "buildings": "Buildings", "listings": "Listings", "tourbooks": "My tourbooks",
    "shares": "My shares", "marketing-analytics": "Marketing analytics", "inquiries": "Inquiries",
    "insights": "Insights", "leasing-activity": "Leasing activity report", "portfolio-dashboards": "Portfolio dashboards",
    "portfolio-alerts": "Portfolio alerts", "portfolio-reports": "Portfolio reports", "lease-charts": "Lease charts",
    "abstraction": "Abstraction", "activity": "Activity feed", "reminders": "Reminders",
    "assets": "Assets", "markets": "Markets", "cities": "Cities",
    "ai": "VTS Agents",
  }

  const selectedPortfolio = PORTFOLIOS.find(p => p.id === selectedAssetId)
  const selectedAsset = ASSETS.find(a => a.id === selectedAssetId)
  const sitePlanAvail = selectedAsset && hasSitePlan(selectedAsset.id) ? sitePlanAvailability(selectedAsset.id) : undefined
  const assetAvail = availabilityFor(selectedAsset ? [selectedAsset.name] : ASSETS.map(a => a.name))
  const isMultiAsset = selectedAssetId === "all" || !!selectedPortfolio

  // Asset names currently in scope — used to scope asset filter options on list pages
  const allowedAssets: string[] = React.useMemo(() => {
    if (selectedAssetId === "all") return ASSETS.map(a => a.name)
    if (selectedPortfolio) return ASSETS.filter(a => selectedPortfolio.assetIds.includes(a.id)).map(a => a.name)
    if (selectedAsset) return [selectedAsset.name]
    return ASSETS.map(a => a.name)
  }, [selectedAssetId, selectedPortfolio, selectedAsset])

  // Maps App asset IDs → names used in budget/appraisal data
  const PLANNING_ASSET_NAMES: Record<string, string> = {
    "vts-tower":     "VTS Tower HQ",
    "salesforce":    "Salesforce Tower",
    "one-financial": "One Financial Plaza",
    "empire-state":  "Empire State Bldg",
    "willis":        "Willis Tower",
    "hudson-yards":  "30 Hudson Yards",
    "one-wtc":       "One World Trade Ctr",
    "transamerica":  "Transamerica Pyramid",
    "200-berkeley":  "200 Berkeley St",
    "port-newark":   "Port Newark DC",
    "harbor-square": "Harbor Square",
    "meadowlands":   "Meadowlands LC",
    "lehigh-commerce": "Lehigh Commerce",
    "ontario-terminal": "Ontario Terminal",
    "alliance-flex": "Alliance Flex",
    "cedar-grove":   "Cedar Grove PC",
    "lakeshore-village": "Lakeshore Village",
    "sunset-plaza":  "Sunset Plaza",
    "bayfront-marketplace": "Bayfront Mkt",
    "peachtree":     "One Peachtree Ctr",
    "union-square":  "Two Union Square",
  }
  // Maps App asset IDs → city substrings used to filter comps by citySubmarket
  const PLANNING_CITY_PREFIXES: Record<string, string[]> = {
    "vts-tower":     ["New York"],
    "salesforce":    ["San Francisco"],
    "one-financial": ["Boston", "Providence"],
    "empire-state":  ["New York"],
    "willis":        ["Chicago"],
    "one-wtc":       ["New York"],
    "200-berkeley":  ["Boston"],
    "port-newark":   ["Northern New Jersey"],
    "harbor-square": ["Fairfield County"],
    "meadowlands":   ["Northern New Jersey"],
    "lehigh-commerce": ["Lehigh Valley"],
    "ontario-terminal": ["Inland Empire"],
    "alliance-flex": ["Dallas-Fort Worth"],
    "cedar-grove":   ["Austin"],
    "lakeshore-village": ["Chicago"],
    "sunset-plaza":  ["Phoenix"],
    "bayfront-marketplace": ["Tampa"],
    "hudson-yards":  ["New York"],
    "transamerica":  ["San Francisco"],
    "union-square":  ["Seattle"],
    "peachtree":     ["Atlanta"],
  }

  const assetFilter: string[] = React.useMemo(() => {
    if (selectedAssetId === "all") return []
    if (selectedPortfolio) return selectedPortfolio.assetIds.map(id => PLANNING_ASSET_NAMES[id]).filter((v): v is string => !!v)
    if (selectedAsset) { const n = PLANNING_ASSET_NAMES[selectedAsset.id]; return n ? [n] : [] }
    return []
  }, [selectedAssetId, selectedPortfolio, selectedAsset])

  const cityFilter: string[] = React.useMemo(() => {
    if (selectedAssetId === "all") return []
    if (selectedPortfolio) return [...new Set(selectedPortfolio.assetIds.flatMap(id => PLANNING_CITY_PREFIXES[id] ?? []))]
    if (selectedAsset) return PLANNING_CITY_PREFIXES[selectedAsset.id] ?? []
    return []
  }, [selectedAssetId, selectedPortfolio, selectedAsset])

  // How the persona cards open the pages behind them, with the filters already set.
  const personaNav = React.useMemo<PersonaNav>(() => ({
    open: (page, filters) => { if (page === "leases") setSelectedLease(null); if (page === "spaces") setSelectedSpace(null); if (page === "deals") setSelectedDeal(null); setKpiView(filters ? { page, filters } : null); setCurrentPage(page) },
    deal: (d, tab) => { setSelectedDeal(d); setSelectedDealStatus(d.status as DealStatus); setSelectedDealInitialTab(tab); setCurrentPage("deals") },
    lease: l => { setSelectedLease(l); setSelectedLeaseStatus(l.status as LeaseStatus); setCurrentPage("leases") },
    space: sp => { setSelectedSpace({ suite: sp.space, floor: sp.floor, sf: sp.sf, status: sp.status, rent: sp.askingRent ?? undefined, condition: sp.condition, assetName: sp.asset }); setSelectedSpaceStatus(sp.status as SpaceStatus); setCurrentPage("spaces") },
  }), [])
  const pcard = (deals: DealsPageDeal[], assetNames: Set<string> | null) => ({ deals, assetNames, nav: personaNav })

  const renderPage = (page: string) => {
    if (page === "theme") {
      return <ThemeShowcase isDark={isDark} onToggleDark={toggleDark} />
    }

    if (page === "principles") {
      return <AgentPrinciples isDark={isDark} onToggleDark={toggleDark} />
    }

    if (page === "filter-menu") {
      return (
        <div className="min-h-screen bg-background text-foreground px-10 py-12 font-sans max-w-4xl mx-auto">
          <div className="mb-8">
            <p className="eyebrow text-xs text-muted-foreground mb-2">Components</p>
            <h1 className="text-3xl font-semibold text-foreground mb-2">Filter menu</h1>
            <p className="text-sm text-muted-foreground">Responsive filter row with inline dropdown pills, overflow handling, and mobile full-screen takeover.</p>
          </div>
          <FilterMenu />
        </div>
      )
    }

    if (page === "avatar")    return <GlobalPlaceholderPage icon={UserCircle} title="Profile" />

    if (page === "ask-vts") return <AskVTSPage className="h-[calc(100vh-2rem)] flex-1" newChatKey={askVtsKey} />
    if (page === "inquiry-email") return <EmailFlow step="inbox" />
    if (page === "inquiry-email-forward") return <EmailFlow step="forward" />
    if (page === "inquiry-email-confirm") return <EmailFlow step="confirm" />
    if (page === "comp-email") return <CompEmailFlow step="inbox" />
    if (page === "comp-email-forward") return <CompEmailFlow step="forward" />
    if (page === "comp-email-confirm") return <CompEmailFlow step="confirm" />


    const assetDetail = ASSET_DETAILS[selectedAssetId]

    // Compute header props depending on selection
    const headerProps = (() => {
      if (selectedAssetId === "all") {
        const allMarkets = [...new Set(ASSETS.map(a => ASSET_MARKET[a.id]).filter(Boolean))].sort()
        return {
          city: undefined,
          name: "All assets",
          address: "",
          image: <MultiImage assetIds={ASSETS.map(a => a.id)} />,
          badges: <>
            <HeaderPill label={`${ASSETS.length} assets`} items={ASSETS.map(a => a.name)} onItemClick={i => changeAsset(ASSETS[i].id)} />
            <HeaderPill label={`${allMarkets.length} Markets`} items={allMarkets} />
          </>,
        }
      }
      if (selectedPortfolio) {
        const portfolioAssets = ASSETS.filter(a => selectedPortfolio.assetIds.includes(a.id))
        const portfolioMarkets = [...new Set(selectedPortfolio.assetIds.map(id => ASSET_MARKET[id]).filter(Boolean))].sort()
        return {
          city: "Portfolio",
          name: selectedPortfolio.name,
          address: "",
          image: <MultiImage assetIds={selectedPortfolio.assetIds} />,
          badges: <>
            <HeaderPill label={`${selectedPortfolio.assetIds.length} assets`} items={portfolioAssets.map(a => a.name)} onItemClick={i => changeAsset(portfolioAssets[i].id)} />
            <HeaderPill label={`${portfolioMarkets.length} Market${portfolioMarkets.length !== 1 ? "s" : ""}`} items={portfolioMarkets} />
          </>,
        }
      }
      return {
        city: assetDetail?.city ?? "Built 2017 · 52 floors · Office",
        name: selectedAsset?.name ?? "VTS Tower Headquarters",
        address: selectedAsset?.address ?? "114 West 41st Street, New York, NY 10036",
        image: assetDetail?.image ?? buildingImg,
      }
    })()

    // Show "AssetName PageLabel" with page label in mid-grey (includes "Overview" on dashboard)
    const pageLabel = PAGE_LABELS[page]
    const pagedHeaderProps = pageLabel
      ? { ...headerProps, pageName: pageLabel }
      : headerProps

    if (page === "reminders" || page === "activity") {
      return (
        <div className="space-y-4">
          <BuildingHeader {...headerProps} image={<div className="flex shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 self-start" aria-hidden="true">{page === "reminders" ? <BellRing className="h-6 w-6 sm:h-7 sm:w-7" /> : <Activity className="h-6 w-6 sm:h-7 sm:w-7" />}</div>} name={<span>{page === "reminders" ? "Reminders" : "Activity feed"}</span>} pageName={undefined} address={page === "reminders" ? "Schedule email reminders about deals and set when idle deals nudge their owners." : "Updates, comments and emails across your deals."} city={undefined} badges={undefined} />
          {page === "reminders" ? <RemindersPage /> : <ActivityPage />}
        </div>
      )
    }

    if (page === "ai") {
      const agentsHeaderProps = {
        ...headerProps,
        image: undefined,
        name: (
          <span className="flex items-center gap-2">
            <svg width="555" height="160" viewBox="0 0 555 160" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-7 sm:h-8 lg:h-10 w-auto shrink-0">
              <path d="M262.948 37.923L282.271 99.5913L301.591 37.923H321.723L293.26 121.804H270.12L241.889 37.923H262.948Z" fill="currentColor"/>
              <path d="M378.745 55.2793H351.903V37.923H425.601V55.2793H398.645V121.804H378.745V55.2793Z" fill="currentColor"/>
              <path d="M491.06 52.3862C483.422 52.3862 477.756 55.2794 477.756 60.4835C477.756 64.6518 481.688 67.6581 487.475 68.9305L498.928 71.2439C512.464 74.021 529.588 78.1862 529.588 95.7721C529.588 113.358 511.885 123.31 494.416 123.31C472.895 123.31 458.78 112.549 455.771 94.4997H475.441C477.639 103.293 484.581 107.342 494.879 107.342C501.588 107.342 509.224 105.144 509.224 98.2023C509.224 92.7658 502.747 90.1023 493.604 88.1371L483.422 86.0533C469.77 83.1633 457.392 76.6841 457.392 61.6418C457.392 44.519 475.788 36.5351 492.217 36.5351C508.646 36.5351 524.265 43.7095 527.158 62.2215H507.604C505.636 55.9721 499.506 52.3862 491.06 52.3862Z" fill="currentColor"/>
              <path d="M108.553 46.9088L136.165 65.2593L156.596 51.7396L108.553 19.812L108.485 19.8573L60.427 51.7926L80.8551 65.3125L108.485 46.953L108.553 46.9088Z" fill="currentColor"/>
              <path d="M108.47 105.303L25.0786 53.0043V87.8887L108.47 140.187L108.485 140.179L191.889 87.8741V52.9871L108.485 105.293L108.47 105.303Z" fill="currentColor"/>
            </svg>
            <span className="font-light text-muted-foreground">| Agents</span>
          </span>
        ),
        address: undefined,
        city: undefined,
      }
      return (
        <div className="flex flex-col gap-4 h-[calc(100vh-2rem)]">
          <BuildingHeader {...agentsHeaderProps} />
          <AgentsPage className="flex-1 min-h-0" defaultAgentId={defaultAgentId} defaultView={agentView} onViewChange={setAgentView} />
        </div>
      )
    }

    if (page === "deals") {
      const dealHeaderProps = selectedDeal ? {
        city: selectedDeal.asset,
        name: <DealHeaderName deal={selectedDeal} />,
        pageNameSuffix: <DealFavoriteStar deal={selectedDeal} />,
        pageName: selectedDeal.dealType,
        address: <DealHeaderAddress deal={selectedDeal} />,
        image: <div className="relative shrink-0 w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-full overflow-hidden border border-border/30 shadow-sm"><TenantLogoImage name={selectedDeal.tenant} /></div>,
        actions: undefined,
      } : pagedHeaderProps
      return (
        <div className={selectedDeal && dealFullScreen ? "flex flex-1 flex-col" : "space-y-4"}>
          {!(selectedDeal && dealFullScreen) && <BuildingHeader {...dealHeaderProps} />}
          {selectedDeal && !dealFullScreen && (
            <PageBreadcrumb actionsRef={setDealActionsEl} crumbs={[
              { label: "Deals", onClick: () => { setSelectedDeal(null); setSelectedDealInitialTab(undefined) } },
              { label: selectedDeal.tenant },
            ]} />
          )}
          {selectedDeal
            ? <DealProfile onFullScreenChange={setDealFullScreen} actionsSlot={dealActionsEl} deal={selectedDeal} onBack={() => { setSelectedDeal(null); setSelectedDealInitialTab(undefined) }} status={selectedDealStatus} onStatusChange={setSelectedDealStatus} initialTab={selectedDealInitialTab} tab={dealTab} onTabChange={t => setDealView(v => ({ id: selectedDeal.id, tab: t, pane: v.id === selectedDeal.id ? v.pane : undefined, form: v.id === selectedDeal.id ? v.form : undefined }))} rightTab={dealPane} onRightTabChange={p => setDealView(v => ({ id: selectedDeal.id, pane: p, tab: v.id === selectedDeal.id ? v.tab : undefined, form: v.id === selectedDeal.id ? v.form : undefined }))} form={dealForm} onFormChange={f => setDealView(v => ({ id: selectedDeal.id, form: f, tab: v.id === selectedDeal.id ? v.tab : undefined, pane: v.id === selectedDeal.id ? v.pane : undefined }))} />
            : <DealsPage key={selectedAssetId} initialFilters={kpiView?.page === "deals" ? kpiView.filters : undefined} onDealClick={(deal, initialTab) => { setSelectedDeal(deal); setSelectedDealInitialTab(initialTab) }} assetContext={isMultiAsset ? undefined : selectedAsset?.name} allowedAssets={isMultiAsset ? allowedAssets : undefined} onAddProposal={d => { setSelectedDeal(d); setSelectedDealInitialTab("add-proposal") }} />
          }
        </div>
      )
    }

    if (page === "dashboard" && (selectedAssetId === "all" || selectedPortfolio)) {
      const visibleAssets = selectedPortfolio
        ? ASSETS.filter(a => selectedPortfolio.assetIds.includes(a.id))
        : ASSETS
      const filteredVisibleAssets = visibleAssets.filter(a => assetMatchesFilters(a, portfolioFilters, portfolioSearch))
      const visibleAssetNames = new Set(filteredVisibleAssets.map(a => a.name))
      const portfolioDeals = DEALS.filter(d => visibleAssetNames.has(d.asset))
      const portfolioKpis = rollupKpis(filteredVisibleAssets.map(a => ASSET_KPIS[a.id]).filter(Boolean), dealCounts(visibleAssetNames), openKpi)
      const selectPortfolioView = (id: string) => {
        portfolioViews.selectView(id)
        if (id !== "pv-assets") setPortfolioMapView(false)
        const v = portfolioViews.views.find(x => x.id === id)
        if (v?.filters) setPortfolioFilters(v.filters)
        if (v?.search !== undefined) setPortfolioSearch(v.search)
        if (v?.sort) setPortfolioCardSort(v.sort as PortfolioSortKey)
      }
      const sortBase = portfolioCardSort.replace(/_(asc|desc)$/, "")

      const activePortfolioViewId = portfolioViews.activeView?.id ?? "pv-assets"
      const portfolioDates = CRITICAL_DATES.filter(d => visibleAssetNames.has(d.asset ?? ""))

      // Card grid for non-Assets portfolio views (same greedy packing as asset overview)
      const portfolioCardRows: OverviewCardId[][] = []
      for (const id of portfolioViews.liveCards) {
        const def = OVERVIEW_CARD_DEFS.find(c => c.id === id)
        if (!def) continue
        const lastRow = portfolioCardRows[portfolioCardRows.length - 1]
        const lastRowSpan = lastRow?.reduce((s, c) => s + (OVERVIEW_CARD_DEFS.find(d => d.id === c)?.span ?? 1), 0) ?? 3
        if (!lastRow || lastRowSpan + def.span > 3) portfolioCardRows.push([id])
        else lastRow.push(id)
      }

      function renderPortfolioCard(id: OverviewCardId, stretched: number) {
        const colSpan = spanClass(stretched)
        const cls = `${colSpan} rounded-2xl`
        switch (id) {
          case "availability":    {
            const avail = availabilityFor(visibleAssets.map(a => a.name))
            return <AvailabilityOverview key={id} className={cls} occupiedSf={avail.occupiedSf} vacantSf={avail.vacantSf} vacantSpaces={avail.vacantSpaces} deals={portfolioDeals} onViewStackingPlan={() => setCurrentPage("spaces")} onSpaceClick={v => { setSelectedSpace({ suite: v.space, floor: "–", sf: v.sf, status: "Available" }); setSelectedSpaceStatus("Available"); setCurrentPage("spaces") }} />
          }
          case "financial":       return <FinancialPerformance key={id} className={cls} criticalDates={portfolioDates} deals={portfolioDeals} onViewReport={() => setCurrentPage("leases")} onNavigate={setCurrentPage} />
          case "leasing":         return <LeasingActivity key={id} className={cls} deals={portfolioDeals} onViewAll={() => setCurrentPage("deals")} onDealClick={(d, tab) => { setSelectedDeal(d); setSelectedDealStatus(d.status as DealStatus); setSelectedDealInitialTab(tab); setCurrentPage("deals") }} />
          case "deal-actions":    return <DealActions key={id} deals={portfolioDeals} className={cls} />
          case "critical-dates":  return <CriticalDates key={id} dates={portfolioDates} className={cls} onViewAll={() => setCurrentPage("critical-dates")} onRowClick={tenant => { const l = findLease(tenant); if (l) { setSelectedLease(l); setSelectedLeaseStatus(l.status as LeaseStatus); setCurrentPage("leases") } }} />
          case "action-levers":   return <ActionLevers key={id} deals={portfolioDeals} criticalDates={portfolioDates} onNavigate={setCurrentPage} className={cls} />
          case "deal-monitor":    return <DealMonitorCard key={`${id}-${selectedAssetId}`} className={cls} deals={portfolioDeals} />
          case "deal-hygiene":    return <DealHygieneCard key={`${id}-${selectedAssetId}`} className={cls} deals={portfolioDeals} />
          case "approvals":         return <ApprovalsCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "idle-deals":        return <IdleDealsCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "rolling-leases":    return <RollingLeasesCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "top-tenants":       return <TopTenantsCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "pipeline-stage":    return <PipelineByStageCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "my-actions":        return <MyActionsCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "largest-vacancies": return <LargestVacanciesCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "encumbrances":      return <EncumbrancesCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "tenant-coordination": return <TenantCoordinationCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "deals-vs-budget":   return <DealsVsBudgetCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "reconciliation":    return <ReconciliationCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "deals-in-legal":    return <DealsInLegalCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "broker-activity":   return <BrokerActivityCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "monitor-agent":     return <MonitorAgentCard key={`${id}-${selectedAssetId}`} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "hygiene-agent":     return <HygieneAgentCard key={`${id}-${selectedAssetId}`} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "tenants-in-market": return <TenantsInMarketCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          case "move-ins-outs":     return <MoveInsOutsCard key={id} {...pcard(portfolioDeals,visibleAssetNames)} className={cls} />
          default: return null
        }
      }

      const MAP_COMMANDS = [
        { label: "Show assets below 80% occupancy", reply: "Highlighting assets with occupancy below 80% — 3 assets flagged across San Francisco and New York.", cmd: "occ-low" },
        { label: "Flag leases expiring within 12 months", reply: "Flagging assets with near-term lease expirations — 4 assets have leases expiring before next year.", cmd: "expiring" },
        { label: "Surface at-risk deals by market", reply: "Highlighting markets with at-risk deals — New York and Chicago have the highest concentration.", cmd: "at-risk" },
        { label: "Show assets where WALT < 2 years", reply: "3 assets have a weighted average lease term under 2 years — these are your most urgent re-leasing priorities.", cmd: "walt-low" },
        { label: "Reset map to show all assets", reply: "Map reset — showing all assets across your portfolio.", cmd: "reset" },
      ]

      function handleMapCommand(cmd: unknown) {
        setPortfolioMapFilter(cmd as string)
      }

      return (
        <div className="space-y-4">
          <BuildingHeader
            {...pagedHeaderProps}
            commandSuggestions={portfolioMapView ? MAP_COMMANDS : undefined}
            onCommand={portfolioMapView ? handleMapCommand : undefined}
          />

          {/* Filters, search, saved views and sort — above KPIs */}
          <div className="flex flex-wrap items-center gap-2">
            <FilterBar
              className="md:min-w-76"
              filters={portfolioFilterDefs()}
              active={portfolioFilters}
              onToggle={(k, v) => setPortfolioFilters(prev => toggleFilterValue(prev, k, v))}
              onClear={k => setPortfolioFilters(prev => clearFilterKey(prev, k))}
              onClearAll={() => setPortfolioFilters({})}
              search={portfolioSearch}
              onSearchChange={setPortfolioSearch}
              visibleCount={3}
              views={portfolioViews.views.map(v => ({ id: v.id, label: v.name, builtIn: v.builtIn, isDefault: v.isDefault }))}
              activeViewId={portfolioViews.activeView?.id}
              onSelectView={selectPortfolioView}
              onCreateView={name => portfolioViews.saveView(name, { filters: portfolioFilters, search: portfolioSearch, sort: portfolioCardSort })}
              onRenameView={portfolioViews.renameView}
              onDeleteView={portfolioViews.deleteView}
              onSetDefaultView={portfolioViews.setDefault}
              sort={activePortfolioViewId === "pv-assets" && !portfolioMapView ? {
                fields: portfolioSortFields(),
                value: { id: sortBase, dir: portfolioCardSort.endsWith("_desc") ? "desc" : "asc" },
                defaultValue: { id: "name", dir: "asc" },
                onChange: v => setPortfolioCardSort(v ? (`${v.id}_${v.dir}` as PortfolioSortKey) : "name_asc"),
              } : undefined}
            />
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {activePortfolioViewId === "pv-assets" && (
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" onClick={() => { setPortfolioView("cards"); if (portfolioMapView) setPortfolioMapView(false) }}
                    className={cn("h-8 w-8", !portfolioMapView && portfolioView === "cards" && "bg-muted")}>
                    <LayoutGrid className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => { setPortfolioView("table"); if (portfolioMapView) setPortfolioMapView(false) }}
                    className={cn("h-8 w-8", !portfolioMapView && portfolioView === "table" && "bg-muted")}>
                    <Table2 className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => setPortfolioMapView(v => !v)}
                    className={cn("h-8 w-8", portfolioMapView && "bg-muted")}>
                    <Map className="h-4 w-4" />
                  </Button>
                </div>
              )}
              {activePortfolioViewId === "pv-assets" && (portfolioMapView || portfolioView === "cards") && (
                <>
                  <Separator orientation="vertical" className="mx-1 bg-foreground/35 !h-5 !self-center" />
                  <CardMetricsMenu />
                </>
              )}
              {activePortfolioViewId !== "pv-assets" && (
                <CardManager
                  defs={PORTFOLIO_CARD_DEFS}
                  visible={new Set(portfolioViews.liveCards)}
                  order={[...portfolioViews.liveCards, ...PORTFOLIO_CARD_DEFS.map(c => c.id).filter(id => !portfolioViews.liveCards.includes(id as OverviewCardId))]}
                  onToggle={id => portfolioViews.toggleCard(id as OverviewCardId)}
                  onReorder={next => portfolioViews.reorderCards(next.filter(id => portfolioViews.liveCards.includes(id as OverviewCardId)) as OverviewCardId[])}
                />
              )}
              <Separator orientation="vertical" className="mx-1 bg-foreground/35 !h-5 !self-center" />
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="outline" />}>
                  <Download className="h-3.5 w-3.5" />Export<ChevronDown />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem onClick={() => window.print()}><FileType2 className="h-3.5 w-3.5 mr-2" />Export as PDF</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => exportOverviewCsv(filteredVisibleAssets)}><FileSpreadsheet className="h-3.5 w-3.5 mr-2" />Export as Excel</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="outline" onClick={shareCurrentView}><Share2 className="h-3.5 w-3.5" />Share</Button>
            </div>
          </div>

          {activePortfolioViewId !== "pv-pipeline" && (
            <KpiBar customizable kpis={portfolioKpis} />
          )}

          {/* View content */}
          {activePortfolioViewId === "pv-assets" && (
            <PortfolioGrid
              assets={filteredVisibleAssets}
              deals={DEALS}
              onAssetClick={id => { setSelectedAssetId(id); setCurrentPage("dashboard") }}
              onStatClick={openKpi}
              hideContent={portfolioMapView}
              cardSortKey={portfolioCardSort}
              onCardSort={setPortfolioCardSort}
              view={portfolioView}
            />
          )}
          {portfolioMapView && activePortfolioViewId === "pv-assets" && (
            <PortfolioMap
              assets={filteredVisibleAssets.filter(a => a.lat != null) as any}
              onAssetClick={id => { setSelectedAssetId(id); setCurrentPage("dashboard") }}
              onStatClick={openKpi}
              mapFilter={portfolioMapFilter}
            />
          )}
          {activePortfolioViewId !== "pv-assets" && portfolioCardRows.map((row, i) => {
            const rowSpan = row.reduce((s, id) => s + (OVERVIEW_CARD_DEFS.find(c => c.id === id)?.span ?? 1), 0)
            return (
              <div key={i} className="grid grid-cols-1 md:grid-cols-6 gap-4">
                {row.map((id, j) => {
                  const def = OVERVIEW_CARD_DEFS.find(c => c.id === id)!
                  const stretched = j === row.length - 1 ? def.span + Math.max(0, 3 - rowSpan) : def.span
                  return renderPortfolioCard(id, stretched)
                })}
              </div>
            )
          })}
        </div>
      )
    }
    if (page === "spaces") {
      const spacesAssets = selectedAssetId === "all"
        ? ASSETS
        : selectedPortfolio
          ? ASSETS.filter(a => selectedPortfolio.assetIds.includes(a.id))
          : selectedAsset ? [selectedAsset] : ASSETS

      const handleSpacesPageClick = (s: SpacesPageSpace) => {
        setSelectedSpace({ suite: s.space, floor: s.floor, sf: s.sf, status: s.status, rent: s.askingRent ?? undefined, condition: s.condition, assetName: selectedAsset?.name })
        setSelectedSpaceStatus((s.status as SpaceStatus) ?? "Available")
      }

      if (selectedSpace) {
        const spaceHeader = {
          ...pagedHeaderProps,
          pageName: selectedSpace.suite,
        }
        return (
          <div className="flex flex-col gap-4 min-h-[calc(100vh-2rem)]">
            <BuildingHeader {...spaceHeader} />
            <PageBreadcrumb crumbs={[
              { label: "Spaces", onClick: () => setSelectedSpace(null) },
              { label: selectedSpace.suite },
            ]} />
            <SpaceDetailPage space={selectedSpace} onBack={() => setSelectedSpace(null)} status={selectedSpaceStatus} onStatusChange={setSelectedSpaceStatus} />
          </div>
        )
      }

      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <SpacesPage key={selectedAssetId} initialFilters={kpiView?.page === "spaces" ? kpiView.filters : undefined} assets={spacesAssets} onSpaceClick={handleSpacesPageClick} />
        </div>
      )
    }
    if (page === "compare-buildings") {
      return (
        <div className="flex min-h-[calc(100vh-2rem)] flex-col">
          <BuildingHeader {...pagedHeaderProps} />
          <TwoBuildingView initialAssetId={selectedAssetId} />
        </div>
      )
    }
    if (page === "tenant-coord") {
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <TenantCoordinationPage key={selectedAssetId} assetContext={isMultiAsset ? undefined : selectedAsset?.name} onOpenDeal={deal => {
            setSelectedDeal(deal)
            setSelectedDealStatus(deal.status as DealStatus)
            setSelectedDealInitialTab("tenant-coordination")
            setCurrentPage("deals")
          }} />
        </div>
      )
    }
    if (page === "deal-tasks") {
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <DealTasksPage key={selectedAssetId} onTaskClick={dealId => {
            const deal = DEALS.find(d => d.id === dealId) ?? null
            if (deal) {
              setSelectedDeal(deal)
              setSelectedDealStatus(deal.status as DealStatus)
              setSelectedDealInitialTab("tasks")
              setCurrentPage("deals")
            }
          }} assetContext={isMultiAsset ? undefined : selectedAsset?.name} addresses={ASSET_ADDRESSES} />
        </div>
      )
    }
    if (page === "leases") {
      if (selectedLease) {
        const leaseHeader = {
          ...pagedHeaderProps,
          city: selectedLease.asset,
          name: selectedLease.tenant,
          pageName: "Lease",
          address: `Suite ${selectedLease.suite} · ${selectedLease.floor} · ${selectedLease.sf.toLocaleString()} sf`,
          image: <div className="relative shrink-0 w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-full overflow-hidden border border-border/30 shadow-sm"><TenantLogoImage name={selectedLease.tenant} /></div>,
          actions: (
            <div className="flex items-center gap-2">
              <LeaseStatusSelect status={selectedLeaseStatus} onChange={setSelectedLeaseStatus} />
            </div>
          ),
        }
        return (
          <div className="flex flex-col gap-4 min-h-[calc(100vh-2rem)]">
            <BuildingHeader {...leaseHeader} />
            <PageBreadcrumb crumbs={[
              { label: "Leases", onClick: () => setSelectedLease(null) },
              { label: selectedLease.tenant },
            ]} />
            <LeaseDetailPage lease={selectedLease} />
          </div>
        )
      }
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <LeasesPage key={selectedAssetId} initialFilters={kpiView?.page === "leases" ? kpiView.filters : undefined} onLeaseClick={l => { setSelectedLease(l); setSelectedLeaseStatus(l.status as LeaseStatus) }} assetContext={isMultiAsset ? undefined : selectedAsset?.name} allowedAssets={isMultiAsset ? allowedAssets : undefined} />
        </div>
      )
    }
    if (page === "critical-dates") {
      const cdAssets = selectedAssetId === "all"
        ? ASSETS
        : selectedPortfolio
          ? ASSETS.filter(a => selectedPortfolio.assetIds.includes(a.id))
          : selectedAsset ? [selectedAsset] : ASSETS
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <CriticalDatesPage key={selectedAssetId} assets={cdAssets} onRowClick={tenant => { const l = findLease(tenant, selectedAsset?.name); if (l) { setSelectedLease(l); setSelectedLeaseStatus(l.status as LeaseStatus); setCurrentPage("leases") } }} />
        </div>
      )
    }
    if (page === "options-rights") {
      const optionsAssets = selectedAssetId === "all"
        ? ASSETS
        : selectedPortfolio
          ? ASSETS.filter(a => selectedPortfolio.assetIds.includes(a.id))
          : selectedAsset ? [selectedAsset] : ASSETS
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <OptionsRightsPage key={selectedAssetId} assets={optionsAssets} assetId={selectedAsset?.id}
            onTenantClick={tenant => { setSelectedTenant(tenant); setCurrentPage("tenants") }}
            onSpaceClick={sp => { setSelectedSpace({ suite: sp.suite, floor: sp.floor, sf: sp.sf, status: "Occupied", assetName: sp.asset }); setSelectedSpaceStatus("Occupied"); setCurrentPage("spaces") }} />
        </div>
      )
    }
    if (page === "stacking") {
      const handleStackingSpaceClick = (s: StackingPlanSpaceRef) => {
        setSelectedSpace({ suite: s.suite, floor: /^\d+$/.test(s.floor) ? `Floor ${s.floor}` : s.floor, sf: s.sf, status: s.status, tenant: s.tenant, rent: s.rent, expiry: s.expiry, assetName: selectedAsset?.name })
        setSelectedSpaceStatus((s.status as SpaceStatus) ?? "Available")
        setCurrentPage("spaces")
      }
      const siteAsset = hasSitePlan(selectedAssetId) ? selectedAsset : undefined
      return (
        <div className="flex flex-col flex-1 min-h-0">
          <BuildingHeader {...pagedHeaderProps} onCommand={(cmd) => stackingPlanRef.current?.applyCommand(cmd as StackingPlanCommand)} commandSuggestions={siteAsset ? SITE_PLAN_COMMANDS : STACKING_COMMANDS} />
          {siteAsset ? (
          <SitePlan
            key={siteAsset.id}
            ref={stackingPlanRef}
            assetId={siteAsset.id}
            assetName={siteAsset.name}
            onSpaceClick={handleStackingSpaceClick}
            onLeaseClick={tenant => {
              const l = findLease(tenant, selectedAsset?.name)
              if (l) { setSelectedLease(l); setSelectedLeaseStatus(l.status as LeaseStatus) }
              setCurrentPage("leases")
            }}
            onDealsClick={tenant => {
              const word = tenant?.split(/[\s,.]/)[0]?.toLowerCase()
              const deal = word ? DEALS.find(d => d.tenant.toLowerCase().startsWith(word) && (!selectedAsset || d.asset === selectedAsset.name)) ?? DEALS.find(d => d.tenant.toLowerCase().startsWith(word)) : undefined
              setSelectedDeal(deal ?? null)
              setSelectedDealInitialTab(undefined)
              setCurrentPage("deals")
            }}
          />
          ) : (
          <StackingPlan
            ref={stackingPlanRef}
            onSpaceClick={handleStackingSpaceClick}
            onLeaseClick={tenant => {
              const l = findLease(tenant, selectedAsset?.name)
              if (l) { setSelectedLease(l); setSelectedLeaseStatus(l.status as LeaseStatus) }
              setCurrentPage("leases")
            }}
            onDealsClick={tenant => {
              const word = tenant?.split(/[\s,.]/)[0]?.toLowerCase()
              const deal = word ? DEALS.find(d => d.tenant.toLowerCase().startsWith(word) && (!selectedAsset || d.asset === selectedAsset.name)) ?? DEALS.find(d => d.tenant.toLowerCase().startsWith(word)) : undefined
              setSelectedDeal(deal ?? null)
              setSelectedDealInitialTab(undefined)
              setCurrentPage("deals")
            }}
          />
          )}
        </div>
      )
    }

    if ((page === "doc-vault" || page === "abstraction") && !selectedAbstract && selectedAbstractId) {
      return (
        <AbstractByIdRoute
          abstractId={selectedAbstractId}
          headerProps={pagedHeaderProps}
          backLabel={page === "doc-vault" ? "Doc vault" : "Abstraction"}
          onBack={() => setSelectedAbstractId(null)}
        />
      )
    }

    if ((page === "doc-vault" || page === "abstraction") && selectedAbstract) {
      const abstractHeader = {
        ...pagedHeaderProps,
        city: selectedAbstract.asset,
        name: selectedAbstract.tenant,
        pageName: "Abstract",
        address: `${selectedAbstract.asset} · Suite ${selectedAbstract.suite} · ${selectedAbstract.floor} · ${selectedAbstract.sf.toLocaleString()} sf`,
        image: <div className="relative shrink-0 w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-full overflow-hidden border border-border/30 shadow-sm"><TenantLogoImage name={selectedAbstract.tenant} /></div>,
        badges: undefined,
        actions: undefined,
      }
      return (
        <div className="flex flex-col gap-4 min-h-[calc(100vh-2rem)]">
          <BuildingHeader {...abstractHeader} />
          <PageBreadcrumb crumbs={[
            { label: page === "doc-vault" ? "Doc vault" : "Abstraction", onClick: () => setSelectedAbstract(null) },
            { label: selectedAbstract.tenant },
          ]} />
          <AbstractPage lease={selectedAbstract} />
        </div>
      )
    }

    if (page === "doc-vault") {
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <DocVaultPage key={selectedAssetId} assetName={selectedAsset?.name} view={isMultiAsset ? "list" : "profile"} propertyIds={isMultiAsset ? ASSETS.filter(a => allowedAssets.includes(a.name)).map(a => a.id) : undefined} tenantId={Number(new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("tenant")) || undefined} onViewAbstract={(tenant, target) => { if (isLive && target) { setSelectedAbstractId(target.abstractId); return } const l = target?.lease ?? leaseForVaultTenant(tenant, selectedAsset?.name); if (l) setSelectedAbstract(l) }} />
        </div>
      )
    }

    if (page === "abstraction") {
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <AbstractionPage key={selectedAssetId} assetName={isMultiAsset ? undefined : selectedAsset?.name} allowedAssets={isMultiAsset ? allowedAssets : undefined} propertyIds={isMultiAsset ? ASSETS.filter(a => allowedAssets.includes(a.name)).map(a => a.id) : selectedAsset ? [selectedAsset.id] : undefined} onViewAbstract={setSelectedAbstract} onViewAbstractById={setSelectedAbstractId} />
        </div>
      )
    }

    if (page === "planning") {
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <PlanningPage
            onViewBudgets={() => setCurrentPage("budgets")}
            onViewAppraisals={() => setCurrentPage("appraisals")}
            onViewComps={() => setCurrentPage("comps")}
            assetFilter={assetFilter}
            cityFilter={cityFilter}
          />
        </div>
      )
    }
    if (page === "requirements") {
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <RequirementsPage
            onAddRequirement={() => setRequirementAi(true)}
            onEditRequirement={setEditingRequirement}
            extraRequirements={sessionRequirements}
            overrides={requirementOverrides}
            removedIds={removedRequirementIds}
          />
          <RequirementFormDialog
            open={addingRequirement || Boolean(editingRequirement)}
            requirement={editingRequirement}
            tenantHint={requirementFiles.current ? requirementFiles.current.name.replace(/\.[^.]+$/, "") : undefined}
            queueLabel={requirementFiles.label}
            onDelete={r => { setRemovedRequirementIds(prev => [...prev, r.id]); setSessionRequirements(prev => prev.filter(x => x.id !== r.id)); toast.success("Requirement deleted", { description: r.tenant }) }}
            onOpenChange={o => { if (o) return; if (keepRequirementOpen.current) { keepRequirementOpen.current = false; return } setAddingRequirement(false); setEditingRequirement(null); requirementFiles.clear() }}
            onSave={r => {
              if (editingRequirement) {
                if (sessionRequirements.some(x => x.id === r.id)) setSessionRequirements(prev => prev.map(x => (x.id === r.id ? r : x)))
                else setRequirementOverrides(prev => ({ ...prev, [r.id]: r }))
                toast.success("Requirement updated", { description: r.tenant })
              } else {
                setSessionRequirements(prev => [r, ...prev])
                toast.success("Requirement added", { description: r.tenant })
                if (requirementFiles.advance()) { keepRequirementOpen.current = true; return }
              }
              setAddingRequirement(false)
              setEditingRequirement(null)
            }}
          />
          <AiAddDialog
            open={requirementAi} onOpenChange={setRequirementAi} plural="requirements" singular="requirement"
            accept=".pdf,.doc,.docx,.xlsx,.xls,.csv" typesLabel="PDF, Word or Excel documents, or emails saved as files"
            onFiles={files => { requirementFiles.start(files); setRequirementAi(false); setAddingRequirement(true) }}
            onManual={() => { requirementFiles.clear(); setAddingRequirement(true) }}
          />
        </div>
      )
    }
    if (page === "budgets" && addingBudget) {
      return (
        <BudgetFormPage
          assets={ASSETS.map(a => a.name)}
          spacesByAsset={BUDGET_SPACES}
          defaultAsset={selectedAsset?.name}
          key={budgetFiles.index}
          initialFile={budgetFiles.current}
          queueLabel={budgetFiles.label}
          versionKind={budgetVersionKind}
          onClose={() => { setAddingBudget(false); budgetFiles.clear() }}
          onSave={b => {
            setSessionBudgets(prev => [b, ...prev])
            toast.success("Budget added", { description: `${b.label} at ${assetFullName(b.asset)}.` })
            if (budgetFiles.advance()) return
            setAddingBudget(false)
            setSelectedBudget(b)
          }}
        />
      )
    }
    if (page === "budgets" && selectedBudget && editingBudget) {
      return (
        <BudgetFormPage
          key={selectedBudget.id}
          budget={selectedBudget}
          assets={ASSETS.map(a => a.name)}
          spacesByAsset={BUDGET_SPACES}
          onClose={() => { setEditingBudget(false); setSelectedBudget(null) }}
          onSave={b => {
            if (sessionBudgets.some(x => x.id === b.id)) setSessionBudgets(prev => prev.map(x => (x.id === b.id ? b : x)))
            else setBudgetOverrides(prev => ({ ...prev, [b.id]: b }))
            setEditingBudget(false)
            setSelectedBudget(null)
            toast.success("Budget updated", { description: `${b.label} at ${assetFullName(b.asset)}.` })
          }}
        />
      )
    }
    if (page === "budgets" && selectedBudget) {
      const b = selectedBudget
      return (
        <div className="flex flex-1 flex-col gap-4">
          <BuildingHeader
            city="Budget"
            name={b.label}
            address=""
            badges={<>
              <HeaderPill label={assetFullName(b.asset)} items={[assetFullName(b.asset)]} onItemClick={() => { const a = ASSETS.find(x => x.name === assetFullName(b.asset)); if (a) { setSelectedAssetId(a.id); setCurrentPage("dashboard") } }} />
            </>}
          />
          <div className="flex items-center justify-between gap-3">
            <PageBreadcrumb crumbs={[
              { label: "Budgets", onClick: () => setSelectedBudget(null) },
              { label: `${b.label}, ${b.floor}` },
            ]} />
            <Button className="shrink-0" onClick={() => setEditingBudget(true)}><Pencil className="h-3.5 w-3.5" />Edit budget</Button>
          </div>
          <BudgetProfile
            key={`${b.id}-${b.nerSizeYr}-${b.label}`}
            budget={b}
            onDealClick={deal => { setSelectedBudget(null); setSelectedDeal(deal); setCurrentPage("deals") }}
          />
        </div>
      )
    }
    if (page === "budgets") {
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <BudgetsPage assetFilter={assetFilter} onBudgetClick={b => { setSelectedBudget(b); setEditingBudget(true) }} onBudgetsAi={() => setBudgetAi(true)} extraBudgets={sessionBudgets} overrides={budgetOverrides} />
          <AiAddDialog
            open={budgetAi} onOpenChange={setBudgetAi} plural="budgets" singular="budget"
            accept={BUDGET_IMPORT_ACCEPT} typesLabel={BUDGET_IMPORT_TYPES_LABEL}
            onFiles={files => { budgetFiles.start(files); setBudgetAi(false); setAddingBudget(true) }}
            onManual={() => { budgetFiles.clear(); setAddingBudget(true) }}
          >
            <div className="flex flex-col gap-1.5">
              <p className="text-sm text-muted-foreground">Save these files as</p>
              <ToggleGroup type="single" value={budgetVersionKind} onValueChange={v => { if (typeof v === "string" && v) setBudgetVersionKind(v as BudgetVersionKind) }} className={cn(FILTER_TAB_GROUP_CLS, "w-full")} aria-label="Budget version">
                {(["Original", "Reforecast"] as const).map(k => <ToggleGroupItem key={k} value={k} size="sm" className={cn(FILTER_TAB_ITEM_CLS, "flex-1")}>{k} version</ToggleGroupItem>)}
              </ToggleGroup>
            </div>
          </AiAddDialog>
        </div>
      )
    }
    if (page === "appraisals") {
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <AppraisalsPage assetFilter={assetFilter} />
        </div>
      )
    }
    if (page === "comps") {
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <CompsPage cityFilter={cityFilter} ownedMarkets={[...new Set(Object.values(ASSET_MARKET))]} />
        </div>
      )
    }

    if (page === "listings" || page === "buildings" || page === "tourbooks" || page === "shares" || page === "marketing-analytics" || page === "inquiries") {
      const openListing = (id: string) => { setMarketDetail({ kind: "listing", id }); setCurrentPage("listings") }
      const openBuilding = (id: string) => { setMarketDetail({ kind: "building", id }); setCurrentPage("buildings") }
      const listingOpen = marketDetail?.kind === "listing" ? marketDetail.id : null
      const buildingOpen = marketDetail?.kind === "building" ? marketDetail.id : null
      return (
        <div className="space-y-4">
          {page === "listings" && listingOpen && <MarketListingProfilePage listingId={listingOpen} onBack={() => setMarketDetail(null)} onOpenBuilding={openBuilding} />}
          {page === "listings" && !listingOpen && <><BuildingHeader {...pagedHeaderProps} /><MarketListingsPage onOpenListing={openListing} onOpenBuilding={openBuilding} /></>}
          {page === "buildings" && buildingOpen && <MarketBuildingProfilePage buildingId={buildingOpen} onBack={() => setMarketDetail(null)} onOpenListing={openListing} />}
          {page === "buildings" && !buildingOpen && <><BuildingHeader {...pagedHeaderProps} /><MarketBuildingsPage onOpenBuilding={openBuilding} /></>}
          {page === "tourbooks" && <><BuildingHeader {...pagedHeaderProps} /><MarketTourbooksPage onOpenListing={openListing} /></>}
          {page === "shares" && <><BuildingHeader {...pagedHeaderProps} /><MarketSharesPage onOpenListing={openListing} /></>}
          {page === "marketing-analytics" && <><BuildingHeader {...pagedHeaderProps} /><MarketAnalyticsPage onOpenListing={openListing} /></>}
          {page === "inquiries" && <><BuildingHeader {...pagedHeaderProps} /><MarketInquiriesPage onOpenListing={openListing} /></>}
        </div>
      )
    }

    if (page === "portfolio-dashboards" || page === "leasing-activity" || page === "portfolio-alerts" || page === "portfolio-reports" || page === "lease-charts") {
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          {page === "portfolio-dashboards" && <InsightsPortfolioDashboardsPage />}
          {page === "leasing-activity" && <InsightsLeasingActivityPage />}
          {page === "portfolio-alerts" && <InsightsPortfolioAlertsPage />}
          {page === "portfolio-reports" && <InsightsPortfolioReportsPage />}
          {page === "lease-charts" && <InsightsLeaseChartsPage />}
        </div>
      )
    }

    if (page === "tenants") {
      if (selectedTenant) {
        const label = entityLabel(selectedTenant)
        const isAggregate = selectedTenant.startsWith(AGGREGATE_PREFIX)
        const members = entityTenants(selectedTenant)
        const logoTenant = members.find(isParentTenant) ?? members[0] ?? selectedTenant
        const meta = tenantMeta(logoTenant)
        const isParent = isAggregate || isParentTenant(selectedTenant)
        const scopeLabel = isMultiAsset ? (selectedPortfolio?.name ?? "All assets") : (selectedAsset?.name ?? "All assets")
        const scopeAssetList = isMultiAsset ? ASSETS.filter(a => allowedAssets.includes(a.name)) : ASSETS.filter(a => a.id === selectedAssetId)
        const familyMembers = tenantFamily(logoTenant).members.filter(m => m.hasLeases).map(m => m.name)
        const profileScope = isMultiAsset ? (selectedAssetId === "all" ? null : allowedAssets) : (selectedAsset ? [selectedAsset.name] : null)
        return (
          <div className="flex flex-1 flex-col gap-4">
            <BuildingHeader
              city={meta.industry}
              name={label}
              address=""
              badges={<>
                <HeaderPill
                  label={isParent ? "Parent company" : `Parent · ${meta.parent}`}
                  items={familyMembers}
                  onItemClick={i => setSelectedTenant(familyMembers[i])}
                />
                <HeaderPill
                  label={scopeAssetList.length === 1 ? scopeAssetList[0].name : `${scopeAssetList.length} assets`}
                  items={scopeAssetList.map(a => a.name)}
                  onItemClick={i => setSelectedAssetId(scopeAssetList[i].id)}
                />
              </>}
              image={<div className="relative shrink-0 w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-full overflow-hidden border border-border/30 shadow-sm"><TenantLogoImage name={logoTenant} /></div>}
            />
            <PageBreadcrumb crumbs={[
              { label: "Tenants", onClick: () => setSelectedTenant(null) },
              { label },
            ]} />
            <TenantProfile
              key={`${selectedTenant}|${selectedAssetId}`}
              ref={tenantProfileRef}
              selection={selectedTenant}
              scopeAssets={profileScope}
              scopeLabel={scopeLabel}
              assets={ASSETS}
              onSelect={setSelectedTenant}
              onDealClick={deal => { setSelectedTenant(null); setSelectedDeal(deal); setCurrentPage("deals") }}
              onOpenLease={lease => { setSelectedTenant(null); setSelectedLease(lease); setCurrentPage("leases") }}
              onShowAllAssets={() => setSelectedAssetId("all")}
            />
          </div>
        )
      }
      return (
        <div className="space-y-4">
          <BuildingHeader {...pagedHeaderProps} />
          <TenantsPage key={selectedAssetId} assetContext={isMultiAsset ? undefined : selectedAsset?.name} allowedAssets={isMultiAsset ? allowedAssets : undefined} onTenantClick={setSelectedTenant} />
        </div>
      )
    }

    if (PAGE_LABELS[page] && page !== "dashboard") {
      return (
        <div className="flex flex-col min-h-[calc(100vh-2rem)]">
          <BuildingHeader {...pagedHeaderProps} />
          <div className="flex flex-col items-center justify-center flex-1 text-center px-4 rounded-2xl bg-white/70 dark:bg-white/8 backdrop-blur-md border border-border/70 mt-4">
            <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center mb-5">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary opacity-60"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 21V9"/></svg>
            </div>
            <h1 className="text-2xl font-medium text-foreground mb-2">{PAGE_LABELS[page]}</h1>
            <p className="text-sm text-muted-foreground max-w-xs">This page is a placeholder. Content coming soon.</p>
          </div>
        </div>
      )
    }
    return (
      <div className="space-y-4">
        <BuildingHeader {...pagedHeaderProps} />
        {/* View controls */}
        <div className="flex flex-wrap items-center gap-2">
          <FilterBar
            filters={[]}
            active={{}}
            onToggle={() => {}}
            onClear={() => {}}
            onClearAll={() => {}}
            views={overviewViews.views.map(v => ({ id: v.id, label: v.name, builtIn: v.builtIn, isDefault: v.isDefault }))}
            activeViewId={overviewViews.activeView?.id}
            onSelectView={overviewViews.selectView}
            onCreateView={name => overviewViews.saveView(name)}
            onRenameView={overviewViews.renameView}
            onDeleteView={overviewViews.deleteView}
            onSetDefaultView={overviewViews.setDefault}
          />
          <CardManager
            defs={OVERVIEW_CARD_DEFS}
            visible={new Set(overviewViews.liveCards)}
            order={[...overviewViews.liveCards, ...OVERVIEW_CARD_DEFS.map(c => c.id).filter(id => !overviewViews.liveCards.includes(id as OverviewCardId))]}
            onToggle={id => overviewViews.toggleCard(id as OverviewCardId)}
            onReorder={next => overviewViews.reorderCards(next.filter(id => overviewViews.liveCards.includes(id as OverviewCardId)) as OverviewCardId[])}
          />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" />}>
                <Download className="h-3.5 w-3.5" />Export<ChevronDown />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem onClick={() => window.print()}><FileType2 className="h-3.5 w-3.5 mr-2" />Export as PDF</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => exportOverviewCsv(ASSETS.filter(a => a.id === (selectedAsset?.id ?? "vts-tower")))}><FileSpreadsheet className="h-3.5 w-3.5 mr-2" />Export as Excel</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={shareCurrentView}><Share2 className="h-3.5 w-3.5" />Share</Button>
          </div>
        </div>
        {(() => {
          const overviewDeals = selectedAsset ? DEALS.filter(d => d.asset === selectedAsset.name) : DEALS
          const overviewNames: Set<string> | null = selectedAsset ? new Set([selectedAsset.name]) : selectedPortfolio ? new Set(ASSETS.filter(a => selectedPortfolio.assetIds.includes(a.id)).map(a => a.name)) : null
          const overviewDates = selectedAsset ? CRITICAL_DATES.filter(d => d.asset === selectedAsset.name) : CRITICAL_DATES
          // Pack cards into 3-column rows greedily
          const rows: OverviewCardId[][] = []
          let rowCols = 0
          let currentRow: OverviewCardId[] = []
          for (const id of overviewViews.liveCards) {
            const def = OVERVIEW_CARD_DEFS.find(c => c.id === id)
            if (!def) continue
            if (currentRow.length && (rowCols + def.span > 3 || def.span === 3)) { rows.push(currentRow); currentRow = []; rowCols = 0 }
            currentRow.push(id); rowCols += def.span
          }
          if (currentRow.length) rows.push(currentRow)

          function renderCard(id: OverviewCardId, stretched: number) {
            const cls = spanClass(stretched)
            switch (id) {
              case "kpis":            return <KpiBar customizable key={id} kpis={rollupKpis((selectedAsset ? [ASSET_KPIS[selectedAsset.id]] : selectedPortfolio ? selectedPortfolio.assetIds.map(id => ASSET_KPIS[id]) : Object.values(ASSET_KPIS)).filter(Boolean), dealCounts(selectedAsset ? new Set([selectedAsset.name]) : selectedPortfolio ? new Set(ASSETS.filter(a => selectedPortfolio.assetIds.includes(a.id)).map(a => a.name)) : undefined), openKpi)} className={cls} />
              case "availability":    return <AvailabilityOverview key={id} className={cls} occupiedSf={assetAvail.occupiedSf} vacantSf={assetAvail.vacantSf} vacantSpaces={assetAvail.vacantSpaces} planLabel={sitePlanAvail ? "View site plan" : undefined} deals={overviewDeals} onViewStackingPlan={() => setCurrentPage("stacking")} onSpaceClick={v => { setSelectedSpace({ suite: v.space, floor: "–", sf: v.sf, status: "Available", assetName: selectedAsset?.name }); setSelectedSpaceStatus("Available"); setCurrentPage("spaces") }} />
              case "financial":       return <FinancialPerformance key={id} className={cls} criticalDates={overviewDates} deals={overviewDeals} onViewReport={() => setCurrentPage("leases")} onNavigate={setCurrentPage} />
              case "leasing":         return <LeasingActivity key={id} className={cls} deals={overviewDeals} onViewAll={() => setCurrentPage("deals")} onDealClick={(d, tab) => { setSelectedDeal(d); setSelectedDealStatus(d.status as DealStatus); setSelectedDealInitialTab(tab); setCurrentPage("deals") }} />
              case "deal-actions":    return <DealActions key={id} deals={overviewDeals} className={cls} />
              case "critical-dates":  return <CriticalDates key={id} dates={overviewDates} className={cls} onViewAll={() => setCurrentPage("critical-dates")} onRowClick={tenant => { const l = findLease(tenant); if (l) { setSelectedLease(l); setSelectedLeaseStatus(l.status as LeaseStatus); setCurrentPage("leases") } }} />
              case "action-levers":   return <ActionLevers key={id} deals={overviewDeals} criticalDates={overviewDates} onNavigate={setCurrentPage} className={cls} />
              case "deal-monitor":    return <DealMonitorCard key={`${id}-${selectedAssetId}`} className={cls} deals={overviewDeals} />
              case "deal-hygiene":    return <DealHygieneCard key={`${id}-${selectedAssetId}`} className={cls} deals={overviewDeals} />
              case "approvals":         return <ApprovalsCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "idle-deals":        return <IdleDealsCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "rolling-leases":    return <RollingLeasesCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "top-tenants":       return <TopTenantsCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "pipeline-stage":    return <PipelineByStageCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "my-actions":        return <MyActionsCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "largest-vacancies": return <LargestVacanciesCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "encumbrances":      return <EncumbrancesCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "tenant-coordination": return <TenantCoordinationCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "deals-vs-budget":   return <DealsVsBudgetCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "reconciliation":    return <ReconciliationCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "deals-in-legal":    return <DealsInLegalCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "broker-activity":   return <BrokerActivityCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "monitor-agent":     return <MonitorAgentCard key={`${id}-${selectedAssetId}`} {...pcard(overviewDeals,overviewNames)} className={cls} />
              case "hygiene-agent":     return <HygieneAgentCard key={`${id}-${selectedAssetId}`} {...pcard(overviewDeals,overviewNames)} className={cls} />
          case "tenants-in-market": return <TenantsInMarketCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
          case "move-ins-outs":     return <MoveInsOutsCard key={id} {...pcard(overviewDeals,overviewNames)} className={cls} />
            }
          }

          const gridRows = rows.map((row, i) => {
            // Compute used columns and stretch last card to fill any gap
            const defs = row.map(id => OVERVIEW_CARD_DEFS.find(c => c.id === id)!)
            const usedCols = defs.reduce((sum, d) => sum + d.span, 0)
            const gap = 3 - usedCols
            const stretchedSpans = defs.map((d, j) => j === defs.length - 1 ? d.span + gap : d.span)
            return (
              <div key={i} className="grid grid-cols-1 md:grid-cols-6 gap-4">
                {row.map((id, j) => renderCard(id, stretchedSpans[j]))}
              </div>
            )
          })

          return gridRows
        })()}
      </div>
    )
  }

  if (currentPage === "document-agent") {
    return (
      <ChatPatternProvider onOpenChat={goAskVts}>
        <DocumentAgentPage isDark={isDark} onToggleDark={toggleDark} />
      </ChatPatternProvider>
    )
  }

  if (currentPage === "proposal-builder") {
    return <ProposalBuilderPage isDark={isDark} onToggleDark={toggleDark} />
  }

  if (currentPage === "deal-monitor") {
    return (
      <ChatPatternProvider onOpenChat={goAskVts}>
        <DealStewardPage isDark={isDark} onToggleDark={toggleDark} />
      </ChatPatternProvider>
    )
  }

  if (currentPage === "deal-monitor-email-am")     return <AmPipelineEmailPage />
  if (currentPage === "deal-monitor-email-broker")  return <BrokerActionEmailPage />
  if (currentPage === "deal-monitor-email-tenant")  return <TenantFollowupEmailPage />
  if (currentPage === "deal-monitor-email-lawyer")  return <LawyerLeaseEmailPage />
  if (currentPage === "deal-monitor-email-owner")   return <OwnerUpdateEmailPage />
  if (currentPage === "tenant-digest-email")        return <TenantDigestEmailPage />

  const standalonePages = ["theme", "principles", "filter-menu", "tenant-digest-email", "inquiry-email", "inquiry-email-forward", "inquiry-email-confirm", "comp-email", "comp-email-forward", "comp-email-confirm", "deal-monitor", "deal-monitor-email-am", "deal-monitor-email-broker", "deal-monitor-email-tenant", "deal-monitor-email-lawyer", "deal-monitor-email-owner", "document-agent", "proposal-builder"]
  if (standalonePages.includes(currentPage)) {
    return (
      <ChatPatternProvider onOpenChat={goAskVts}>
        <div className="min-h-screen">{renderPage(currentPage)}</div>
        <ChatSideOver />
      </ChatPatternProvider>
    )
  }

  return (
    <>
      <ChatPatternProvider onOpenChat={goAskVts}>
        <AppShell
          navCollapsed={navCollapsed}
          setNavCollapsed={setNavCollapsed}
          selectedAssetId={selectedAssetId}
          setSelectedAssetId={setSelectedAssetId}
          currentPage={currentPage}
          setCurrentPage={setCurrentPage}
          setSelectedDeal={setSelectedDeal}
          onSpacesNav={() => setSelectedSpace(null)}
          onLeasesNav={() => setSelectedLease(null)}
          onAbstractNav={() => { setSelectedAbstract(null); setSelectedAbstractId(null) }}
          onTenantsNav={() => setSelectedTenant(null)}
          onBudgetsNav={() => { setSelectedBudget(null); setAddingBudget(false); setEditingBudget(false) }}
          onRequirementsNav={() => { setAddingRequirement(false); setEditingRequirement(null) }}
          onMarketNav={() => setMarketDetail(null)}
          hideNav={(currentPage === "budgets" && (addingBudget || (editingBudget && Boolean(selectedBudget)))) || (currentPage === "deals" && Boolean(selectedDeal) && dealFullScreen)}
          setAskVtsKey={setAskVtsKey}
          isDark={isDark}
          toggleDark={toggleDark}
          renderPage={renderPage}
        />
      </ChatPatternProvider>
      <GlobalLeaseForm />
      <GlobalTenantForm />
      <GlobalDealForm onAddProposal={d => { setSelectedDeal(d); setSelectedDealInitialTab("add-proposal"); setCurrentPage("deals") }} />
      <Toaster position="bottom-right" />
    </>
  )
}

interface AppShellProps {
  navCollapsed: boolean
  setNavCollapsed: (v: boolean) => void
  selectedAssetId: string
  setSelectedAssetId: (id: string) => void
  currentPage: string
  setCurrentPage: (p: string) => void
  setSelectedDeal: (d: null) => void
  onSpacesNav: () => void
  onLeasesNav: () => void
  onAbstractNav: () => void
  onTenantsNav: () => void
  onBudgetsNav: () => void
  onRequirementsNav: () => void
  onMarketNav: () => void
  /** Full-page flows like the add budget form render without the side navigation. */
  hideNav?: boolean
  setAskVtsKey: (fn: (k: number) => number) => void
  isDark: boolean
  toggleDark: () => void
  renderPage: (page: string) => React.ReactNode
}

function AppShell({ navCollapsed, setNavCollapsed, selectedAssetId, setSelectedAssetId, currentPage, setCurrentPage, setSelectedDeal, onSpacesNav, onLeasesNav, onAbstractNav, onTenantsNav, onBudgetsNav, onRequirementsNav, onMarketNav, hideNav, setAskVtsKey, isDark, toggleDark, renderPage }: AppShellProps) {
  const { closeSideOver, closeSidePush, sidePushOpen } = useChatPattern()
  React.useEffect(() => {
    closeSideOver()
    closeSidePush()
  }, [currentPage])
  const prevSidePushRef = React.useRef(false)
  React.useEffect(() => {
    if (sidePushOpen && !prevSidePushRef.current) {
      setNavCollapsed(true)
    } else if (!sidePushOpen && prevSidePushRef.current) {
      setNavCollapsed(false)
    }
    prevSidePushRef.current = sidePushOpen
  }, [sidePushOpen])
  const handleNavItemClick = (id: string) => {
    setCurrentPage(id)
    setSelectedDeal(null)
    if (id === "spaces") onSpacesNav()
    if (id === "leases") onLeasesNav()
    if (id === "doc-vault" || id === "abstraction") onAbstractNav()
    if (id === "tenants") onTenantsNav()
    if (id === "budgets") onBudgetsNav()
    if (id === "requirements") onRequirementsNav()
    if (id === "listings" || id === "buildings") onMarketNav()
    if (id === "ask-vts") setAskVtsKey(k => k + 1)
  }
  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <AgentsViewAwareFrame
        hideNav={hideNav}
        collapsed={navCollapsed}
        onCollapsedChange={setNavCollapsed}
        assets={ASSETS}
        portfolios={PORTFOLIOS}
        selectedAssetId={selectedAssetId}
        onAssetChange={id => {
          const newIsPortfolioOrAll = id === "all" || PORTFOLIOS.some(p => p.id === id)
          if (newIsPortfolioOrAll && currentPage === "stacking") {
            setCurrentPage("dashboard")
          }
          setSelectedAssetId(id)
        }}
        isDark={isDark}
        onToggleDark={toggleDark}
        onNavItemClick={handleNavItemClick}
        activePage={currentPage}
      >
        <SidePushMain fullPage={hideNav}>
          {renderPage(currentPage)}
        </SidePushMain>
      </AgentsViewAwareFrame>
      <ChatSideOver />
      <ChatSidePush />
    </div>
  )
}
