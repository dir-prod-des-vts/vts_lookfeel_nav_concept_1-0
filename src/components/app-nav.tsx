// Prototype adapter over the design system's AppShell, AppNav and AssetSelector.
// The design-system files are synced untouched; this file maps the prototype's nav structure,
// asset/portfolio state and prototype-only settings onto them.
import * as React from "react"
import {
  Activity,
  Archive,
  Bell,
  BellRing,
  BookOpen,
  Building2,
  Calculator,
  CalendarCheck,
  ChartColumn,
  ChartLine,
  ChartNoAxesCombined,
  ClipboardCheck,
  NotebookText,
  FileBarChart,
  FileText,
  Grid2x2,
  Columns2,
  Handshake,
  Inbox,
  KeyRound,
  Layers,
  LayoutGrid,
  Lightbulb,
  ListChecks,
  ListTodo,
  Megaphone,
  Scale,
  Settings2,
  Share2,
  Sparkle,
  SquareStack,
  UserCircle,
  Users,
  Wand,
} from "lucide-react"
import { AppNav as DsAppNav, type AppNavData, type AppNavItem } from "@/components/blocks/app-nav"
import {
  AssetSelector,
  type AssetSelection,
  type AssetSelectorData,
} from "@/components/blocks/inventory/asset-selector"
import { VtsProvider, type VtsLinkProps } from "@/components/foundations/vts-provider"
import { AppShell as DsAppShell } from "@/components/layouts/app-shell"
import { hasSitePlan } from "@/lib/site-plan-data"
import { LogoMenuContent } from "@/components/logo-menu-content"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"

interface Portfolio {
  id: string
  name: string
  assetIds: string[]
}

interface Asset {
  id: string
  name: string
  address: string
}

import { DOCS_ONLY } from "@/lib/docs-only"

const ICON = "size-4"

// Nav ids are the prototype's page ids. Items with children both navigate and expand.
const NAV: AppNavItem[] = [
  { id: "dashboard", label: "Overview", icon: <LayoutGrid className={ICON} />, href: "#/nav/dashboard" },
  {
    id: "stacking",
    label: "Stacking plan",
    icon: <Layers className={ICON} />,
    href: "#/nav/stacking",
    items: [
      { id: "spaces", label: "Spaces", icon: <Grid2x2 className={ICON} />, href: "#/nav/spaces" },
      { id: "compare-buildings", label: "Compare", icon: <Columns2 className={ICON} />, href: "#/nav/compare-buildings" },
    ],
  },
  {
    id: "deals",
    label: "Deals",
    icon: <Handshake className={ICON} />,
    href: "#/nav/deals",
    items: [
      { id: "deal-tasks", label: "Deal tasks", icon: <ListTodo className={ICON} />, href: "#/nav/deal-tasks" },
      { id: "tenant-coord", label: "Tenant coordination", icon: <CalendarCheck className={ICON} />, href: "#/nav/tenant-coord" },
    ],
  },
  {
    id: "leases",
    label: "Leases",
    icon: <FileText className={ICON} />,
    href: "#/nav/leases",
    items: [
      { id: "options-rights", label: "Options", icon: <KeyRound className={ICON} />, href: "#/nav/options-rights" },
    ],
  },
  { id: "tenants", label: "Tenants", icon: <Users className={ICON} />, href: "#/nav/tenants" },
  { id: "requirements", label: "Requirements", icon: <ListChecks className={ICON} />, href: "#/nav/requirements" },
  { id: "budgets", label: "Budgets", icon: <Calculator className={ICON} />, href: "#/nav/budgets" },
  { id: "appraisals", label: "Appraisals", icon: <ClipboardCheck className={ICON} />, href: "#/nav/appraisals" },
  { id: "comps", label: "Comps", icon: <Scale className={ICON} />, href: "#/nav/comps" },
  {
    id: "doc-vault",
    label: "Doc vault",
    icon: <Archive className={ICON} />,
    href: "#/nav/doc-vault",
    items: [{ id: "abstraction", label: "Abstraction", icon: <NotebookText className={ICON} />, href: "#/nav/abstraction" }],
  },
  {
    id: "listings",
    label: "Market",
    icon: <Megaphone className={ICON} />,
    href: "#/nav/listings",
    items: [
      { id: "buildings", label: "Buildings", icon: <Building2 className={ICON} />, href: "#/nav/buildings" },
      { id: "tourbooks", label: "My tourbooks", icon: <BookOpen className={ICON} />, href: "#/nav/tourbooks" },
      { id: "shares", label: "My shares", icon: <Share2 className={ICON} />, href: "#/nav/shares" },
      { id: "marketing-analytics", label: "Marketing analytics", icon: <ChartNoAxesCombined className={ICON} />, href: "#/nav/marketing-analytics" },
      { id: "inquiries", label: "Inquiries", icon: <Inbox className={ICON} />, href: "#/nav/inquiries" },
    ],
  },
  {
    id: "portfolio-dashboards",
    label: "Insights",
    icon: <Lightbulb className={ICON} />,
    href: "#/nav/portfolio-dashboards",
    items: [
      { id: "leasing-activity", label: "Leasing activity report", icon: <ChartLine className={ICON} />, href: "#/nav/leasing-activity" },
      { id: "portfolio-alerts", label: "Portfolio alerts", icon: <Bell className={ICON} />, href: "#/nav/portfolio-alerts" },
      { id: "portfolio-reports", label: "Portfolio reports", icon: <FileBarChart className={ICON} />, href: "#/nav/portfolio-reports" },
      { id: "lease-charts", label: "Lease charts", icon: <ChartColumn className={ICON} />, href: "#/nav/lease-charts" },
    ],
  },
]

const ASK_VTS: AppNavItem = {
  id: "ask-vts",
  label: "Ask VTS",
  icon: <Sparkle className={ICON} />,
  href: "#/nav/ask-vts",
  accent: true,
}
const VTS_AGENTS: AppNavItem = {
  id: "ai",
  label: "VTS Agents",
  icon: <Wand className={ICON} />,
  href: "#/nav/ai",
  accent: true,
}
const FOOTER: AppNavItem[] = [
  { id: "activity", label: "Activity feed", icon: <Activity className={ICON} />, href: "#/nav/activity" },
  { id: "reminders", label: "Reminders", icon: <BellRing className={ICON} />, href: "#/nav/reminders" },
  { id: "avatar", label: "Profile", icon: <UserCircle className={ICON} />, href: "#/nav/avatar" },
]

const NAV_HREF = "#/nav/"

interface AppFrameProps {
  /** Omit the nav and the asset selector, for full-page forms. */
  hideNav?: boolean
  collapsed: boolean
  onCollapsedChange: (collapsed: boolean) => void
  assets: Asset[]
  portfolios: Portfolio[]
  selectedAssetId: string
  onAssetChange: (id: string) => void
  isDark: boolean
  onToggleDark: () => void
  onNavItemClick: (id: string) => void
  activePage: string
  hideAgentsPage?: boolean
  hideMarket?: boolean
  hideInsights?: boolean
  hideCompare?: boolean
  children: React.ReactNode
}

// Keeps the app's `collapsed` state and the design-system sidebar's `open` state in step, in both
// directions. Lives inside the shell's sidebar provider so it can read and set it.
function SidebarStateSync({
  collapsed,
  onCollapsedChange,
}: {
  collapsed: boolean
  onCollapsedChange: (collapsed: boolean) => void
}) {
  const { open, setOpen, isMobile } = useSidebar()
  React.useEffect(() => {
    if (!isMobile && open === collapsed) setOpen(!collapsed)
  }, [collapsed]) // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (!isMobile && open === collapsed) onCollapsedChange(!open)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

// Prototype-only controls (theme, agents view, chat pattern, prototype pages) from the old logo menu.
// Opens from the nav footer item and from the logo.
function PrototypeSettingsMenu({
  trigger,
  isDark,
  onToggleDark,
  onNavigate,
  align,
  tooltip,
}: {
  trigger: React.ReactElement
  /** Name shown on hover, for triggers that have no visible label. */
  tooltip?: string
  isDark: boolean
  onToggleDark: () => void
  onNavigate: (id: string) => void
  align: "start" | "end"
}) {
  const [open, setOpen] = React.useState(false)
  // The name shows on hover only. When the menu closes, focus returns to the trigger, which would otherwise pin the tooltip open.
  const [tipOpen, setTipOpen] = React.useState(false)
  return (
    <Popover open={open} onOpenChange={o => { setOpen(o); setTipOpen(false) }}>
      {tooltip ? (
        <Tooltip open={tipOpen && !open} onOpenChange={(o, details) => setTipOpen(o && details?.reason !== "trigger-focus")}>
          <TooltipTrigger render={<PopoverTrigger render={trigger} />} />
          <TooltipContent side="right" align="center" hidden={open}>{tooltip}</TooltipContent>
        </Tooltip>
      ) : (
        <PopoverTrigger render={trigger} />
      )}
      <PopoverContent side="right" align={align} className="w-[44rem] max-w-[calc(100vw-2rem)] overflow-hidden p-0" finalFocus={type => type === "keyboard"}>
        <LogoMenuContent
          isDark={isDark}
          onToggleDark={() => {
            onToggleDark()
            setOpen(false)
          }}
          onNavigate={(hash) => {
            onNavigate(hash.replace("#/", ""))
            setOpen(false)
          }}
          onClose={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  )
}

function PrototypeSettings(props: Omit<React.ComponentProps<typeof PrototypeSettingsMenu>, "trigger" | "align">) {
  return (
    <SidebarGroup>
      <SidebarMenu>
        <SidebarMenuItem>
          <PrototypeSettingsMenu
            {...props}
            align="end"
            trigger={
              <SidebarMenuButton tooltip="Prototype settings">
                <Settings2 />
                <span>Prototype settings</span>
              </SidebarMenuButton>
            }
          />
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarGroup>
  )
}

export function AppFrame({
  hideNav,
  collapsed,
  onCollapsedChange,
  assets,
  portfolios,
  selectedAssetId,
  onAssetChange,
  isDark,
  onToggleDark,
  onNavItemClick,
  activePage,
  hideAgentsPage,
  hideMarket,
  hideInsights,
  hideCompare,
  children,
}: AppFrameProps) {
  // The design system renders links through the provider. Nav links carry a `#/nav/<id>` marker
  // that the app routes by id, so the prototype's own page state stays in charge.
  // Keep the link component's identity stable. A new component type on every render would remount
  // each link, and a remount closes any tooltip that is trying to open on it.
  const navItemClickRef = React.useRef(onNavItemClick)
  navItemClickRef.current = onNavItemClick
  const NavLink = React.useCallback(
    ({ href, onClick, ...props }: VtsLinkProps) => (
      <a
        {...props}
        href={href}
        onClick={(event) => {
          onClick?.(event)
          if (href.startsWith(NAV_HREF) && !event.metaKey && !event.ctrlKey) {
            event.preventDefault()
            navItemClickRef.current(href.slice(NAV_HREF.length))
          }
        }}
      />
    ),
    [],
  )

  const isPortfolioOrAll = selectedAssetId === "all" || portfolios.some((p) => p.id === selectedAssetId)
  const data = React.useMemo<AppNavData>(() => {
    const base = NAV.filter((item) => (!isPortfolioOrAll || item.id !== "stacking") && !(hideMarket && item.id === "listings") && !(hideInsights && item.id === "portfolio-dashboards")).map((item) => (item.id === "stacking" ? { ...item, label: hasSitePlan(selectedAssetId) ? "Site plan" : item.label, items: item.items?.filter((sub) => !(hideCompare && sub.id === "compare-buildings")) } : item))
    const items = isPortfolioOrAll
      ? [
          ...base.slice(0, 1),
          {
            id: "spaces",
            label: "Spaces",
            icon: <SquareStack className={ICON} />,
            href: "#/nav/spaces",
            items: hideCompare ? undefined : [{ id: "compare-buildings", label: "Compare", icon: <Columns2 className={ICON} />, href: "#/nav/compare-buildings" }],
          },
          ...base.slice(1),
        ]
      : base
    if (DOCS_ONLY) {
      const vault = NAV.find(item => item.id === "doc-vault")!
      return { items: [{ ...vault, items: undefined }, { id: "abstraction", label: "Abstraction", icon: <NotebookText className={ICON} />, href: "#/nav/abstraction" }], footer: [] }
    }
    return {
      items: [...items, ASK_VTS, ...(hideAgentsPage ? [] : [VTS_AGENTS])],
      footer: FOOTER,
    }
  }, [isPortfolioOrAll, hideAgentsPage, hideMarket, hideInsights, hideCompare, selectedAssetId])

  const selectorData = React.useMemo<AssetSelectorData>(
    () => ({
      portfolios: portfolios.map((p) => ({ id: p.id, label: p.name, count: p.assetIds.length, assetIds: p.assetIds })),
      assets: assets.map((a) => ({ id: a.id, label: a.name, address: a.address })),
    }),
    [assets, portfolios],
  )
  const selection: AssetSelection =
    selectedAssetId === "all"
      ? { type: "all" }
      : portfolios.some((p) => p.id === selectedAssetId)
        ? { type: "portfolio", id: selectedAssetId }
        : { type: "assets", ids: [selectedAssetId] }

  const nav = hideNav ? undefined : (
    <>
      <SidebarStateSync collapsed={collapsed} onCollapsedChange={onCollapsedChange} />
      <DsAppNav data={data} activeId={activePage} />
      <PrototypeSettings isDark={isDark} onToggleDark={onToggleDark} onNavigate={onNavItemClick} />
    </>
  )

  return (
    <VtsProvider link={NavLink}>
      <DsAppShell
        nav={nav}
        defaultNavOpen={!collapsed}
        renderLogo={(logo) => (
          <PrototypeSettingsMenu
            isDark={isDark}
            onToggleDark={onToggleDark}
            onNavigate={onNavItemClick}
            align="start"
            tooltip="Prototype settings"
            trigger={
              <button
                type="button"
                aria-label="Prototype settings"
                className="flex cursor-pointer items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {logo}
              </button>
            }
          />
        )}
        navHeader={
          hideNav ? undefined : (
            <AssetSelector
              data={selectorData}
              value={selection}
              onValueChange={(next) => {
                if (next.type === "all") onAssetChange("all")
                else if (next.type === "portfolio") onAssetChange(next.id)
                else if (next.type === "assets" && next.ids[0]) onAssetChange(next.ids[0])
              }}
            />
          )
        }
      >
        {children}
      </DsAppShell>
    </VtsProvider>
  )
}
