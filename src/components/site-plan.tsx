import React, { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react"
import { DoorOpenIcon, DownloadIcon, MinusIcon, PlusIcon, MaximizeIcon, UsersIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Badge } from "@/components/ui/badge"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { FilterBar, toggleFilterValue, clearFilterKey, type FilterDef, FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { TenantMark } from "@/components/tenant-mark"
import { encumbranceLines, dealLine } from "@/components/space-hover"
import { rentStepFor, rentStepLabel } from "@/lib/rent-steps"
import { SpaceFlyout } from "@/components/space-flyout"
import { clearablesFor, openItems, spaceScope, useClearing } from "@/components/encumbrance-clearing"
import {
  COLORS, LEGEND_KEYS, OPTION_DETAILS, ExpirationModePopover, ViewSettingsPopover,
  getSpaceAtDate, getTenantColor, matchesFilters, parseMDY, addMonths, formatSliderDate,
  type ExpirationMode, type ViewType, type StackingPlanCommand, type StackingPlanHandle, type StackingPlanSpaceRef, type Space,
} from "@/components/stacking-plan"
import { SITE_PLANS, type SiteBuilding, type SiteSpace } from "@/lib/site-plan-data"
import { cn } from "@/lib/utils"

// Site plan for single-tenant industrial and small retail assets. Mirrors the legacy VTS site plan
// (map with spaces, building selector, zoom, tenant roster, legend, property stats) and the stacking plan
// (filters, expiration colors, time slider, view options, space flyout).

type ViewBox = { x: number; y: number; w: number; h: number }

const VIEW_OPTION_DEFAULTS = new Set(["Tenant Name", "Space", "Total Size", "LCD", "LXD", "Base rent ($/sf/yr)", "Deals", "Total Encumbrances"])


const fmtSf = (n: number) => `${n.toLocaleString()} sf`
const fmtShort = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)}M sf` : `${Math.round(n / 1000)}K sf`)

function truncate(text: string, width: number, charW = 6.6) {
  const max = Math.max(0, Math.floor((width - 14) / charW))
  if (max < 3) return ""
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function SwatchIcon({ bg, dashed }: { bg: string; dashed?: boolean }) {
  return (
    <svg className="size-3 shrink-0" viewBox="0 0 12 12" aria-hidden>
      <rect x="1" y="1" width="10" height="10" rx="2" fill={dashed ? "none" : bg} className={dashed ? "stroke-border" : "stroke-transparent"} strokeWidth="1.5" strokeDasharray={dashed ? "2 2" : undefined} />
    </svg>
  )
}

export const SitePlan = forwardRef<StackingPlanHandle, {
  assetId: string
  assetName: string
  onSpaceClick?: (s: StackingPlanSpaceRef) => void
  onLeaseClick?: (tenant: string) => void
  onDealsClick?: (tenant?: string) => void
}>(function SitePlan({ assetId, assetName, onSpaceClick, onLeaseClick, onDealsClick }, ref) {
  const plan = SITE_PLANS[assetId]
  const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>({})
  const [viewType, setViewType] = useState<ViewType>("Standard")
  const [enabledOptions, setEnabledOptions] = useState<Set<string>>(new Set(VIEW_OPTION_DEFAULTS))
  const [expirationMode, setExpirationMode] = useState<ExpirationMode>("lease-abstract-in-place")
  const [sliderMonths, setSliderMonths] = useState(0)
  const [showSlider, setShowSlider] = useState(false)
  const [colorMode, setColorMode] = useState<"expiration" | "tenant">("expiration")
  const [buildingId, setBuildingId] = useState<string>("all")
  const [view, setView] = useState<ViewBox>({ x: 0, y: 0, w: plan.width, h: plan.height })
  const [rosterOpen, setRosterOpen] = useState(false)
  const [rosterSort, setRosterSort] = useState<"suite" | "tenant" | "sf">("suite")
  const [selectedSuite, setSelectedSuite] = useState<string | null>(null)
  const [hovered, setHovered] = useState<{ space: SiteSpace; building: SiteBuilding } | null>(null)
  const [openSpace, setOpenSpace] = useState<{ space: Space; floor: number } | null>(null)
  const clearing = useClearing()
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ px: number; py: number; vx: number; vy: number; moved: boolean } | null>(null)
  const show = (opt: string) => enabledOptions.has(opt)

  useImperativeHandle(ref, () => ({
    applyCommand(cmd: StackingPlanCommand) {
      if (cmd.type === "setFilters") setActiveFilters(cmd.filters)
      else if (cmd.type === "replaceFilters") { setActiveFilters(cmd.filters); setSliderMonths(0); setShowSlider(false) }
      else if (cmd.type === "clearFilters") { setActiveFilters({}); setSliderMonths(0); setShowSlider(false) }
      else if (cmd.type === "setExpirationMode") setExpirationMode(cmd.mode)
      else if (cmd.type === "setSliderMonths") { setSliderMonths(cmd.months); setShowSlider(true) }
      else if (cmd.type === "setViewType") setViewType(cmd.viewType)
    },
  }))

  const allRaw = useMemo(() => plan.buildings.flatMap(b => b.spaces), [plan])
  const sliderMinDate = useMemo(() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d }, [])
  const sliderMaxDate = useMemo(() => {
    const all = allRaw.flatMap(s => [s.lxd, s.committedLxd].filter(Boolean) as string[]).map(parseMDY)
    const last = all.reduce((a, b) => (b > a ? b : a), sliderMinDate)
    const d = new Date(last); d.setMonth(d.getMonth() + 1); return d
  }, [allRaw, sliderMinDate])
  const sliderTotalMonths = (sliderMaxDate.getFullYear() - sliderMinDate.getFullYear()) * 12 + (sliderMaxDate.getMonth() - sliderMinDate.getMonth())
  const sliderDate = addMonths(sliderMinDate, sliderMonths)

  // Resolve each space for the chosen data source and timeline date
  const buildings = useMemo(() => plan.buildings.map(b => ({
    ...b,
    spaces: b.spaces.map(sp => {
      let r: Space = sp
      if ((expirationMode === "in-place-committed" || expirationMode === "lease-abstract-committed") && sp.committedLease && sp.committedTenant) {
        r = { ...sp, expBucket: sp.committedExpBucket ?? "2030", tenant: sp.committedTenant, lcd: sp.committedLcd, lxd: sp.committedLxd }
      } else if ((sp.tenant || sp.committedTenant) && (expirationMode === "lease-abstract-in-place" || expirationMode === "lease-abstract-committed")) {
        r = getSpaceAtDate(sp, sliderDate, allRaw)
      }
      return { ...sp, ...r, x: sp.x, y: sp.y, w: sp.w, h: sp.h } as SiteSpace
    }),
  })), [plan, expirationMode, sliderDate, allRaw])

  const allSpaces = buildings.flatMap(b => b.spaces)
  const allTenants = [...new Set(allSpaces.map(s => s.tenant).filter(Boolean) as string[])]
  const buildingOf = (suite: string) => buildings.find(b => b.spaces.some(s => s.suite === suite))!

  const filterDefs: FilterDef[] = useMemo(() => [
    { key: "tenant", label: "Tenant", options: [...new Set(allRaw.map(s => s.tenant).filter(Boolean) as string[])].map(t => ({ label: t, value: t })) },
    { key: "space", label: "Space", options: allRaw.map(s => ({ label: `${s.suite}, ${(s.sf / 1000).toFixed(s.sf < 10000 ? 1 : 0)}K sf`, value: s.suite })) },
    { key: "size", label: "Size", options: [{ label: "Under 5,000 sf", value: "xs" }, { label: "5,000 to 10,000 sf", value: "sm" }, { label: "10,000 to 20,000 sf", value: "md" }, { label: "Over 20,000 sf", value: "lg" }] },
    { key: "expBucket", label: "LXD", options: LEGEND_KEYS.map(({ label, key }) => ({ label, value: key })) },
    { key: "industry", label: "Industry", options: [...new Set(allRaw.map(s => s.industry).filter(Boolean) as string[])].sort().map(i => ({ label: i, value: i })) },
    { key: "encumbrances", label: "Encumbrances", options: ["Renewal Option", "Expansion Option", "Termination Option", "ROFO", "ROFR"].map(o => ({ label: o, value: o })) },
    { key: "availability", label: "Availability", options: [{ label: "Available", value: "available" }, { label: "Not available", value: "not-available" }] },
    { key: "occupancy", label: "Occupancy", options: [{ label: "Occupied", value: "occupied" }, { label: "Vacant", value: "vacant" }] },
    { key: "listingStatus", label: "Listing status", options: [{ label: "Listed", value: "listed" }, { label: "Not listed", value: "not-listed" }] },
  ], [allRaw])

  const hasActiveFilters = Object.values(activeFilters).some(v => v.length > 0)
  const visible = (s: Space) => matchesFilters(s, activeFilters)
  const visibleCount = allSpaces.filter(visible).length

  const bucketStats = LEGEND_KEYS.map(({ label, key }) => {
    const sf = allSpaces.filter(s => s.expBucket === key).reduce((a, s) => a + s.sf, 0)
    const total = allSpaces.reduce((a, s) => a + s.sf, 0)
    return { label, key, sf, pct: total > 0 ? Math.round((sf / total) * 100) : 0 }
  }).filter(b => b.sf > 0)

  const colorFor = (s: Space): { bg: string; text: string; dashed?: boolean } => {
    if (colorMode === "tenant" && s.tenant && s.expBucket !== "vacant" && s.expBucket !== "available") return getTenantColor(s.tenant, allTenants)
    return COLORS[s.expBucket]
  }

  // Zoom and pan
  const fullView: ViewBox = { x: 0, y: 0, w: plan.width, h: plan.height }
  const focus = (b: SiteBuilding | null) => {
    if (!b) { setView(fullView); return }
    // Fit the building and its name label, keeping the map's aspect ratio
    const ratio = plan.height / plan.width
    const top = b.y - 24
    const bh = b.h + 24
    const pad = 32
    const w = Math.min(plan.width, Math.max(b.w + pad * 2, (bh + pad * 2) / ratio))
    const h = w * ratio
    const cx = b.x + b.w / 2, cy = top + bh / 2
    setView({ x: Math.max(0, Math.min(plan.width - w, cx - w / 2)), y: Math.max(0, Math.min(plan.height - h, cy - h / 2)), w, h })
  }
  const zoomBy = (f: number) => setView(v => {
    const w = Math.min(plan.width, Math.max(plan.width / 6, v.w * f))
    const h = w * (plan.height / plan.width)
    return { x: Math.max(0, Math.min(plan.width - w, v.x + (v.w - w) / 2)), y: Math.max(0, Math.min(plan.height - h, v.y + (v.h - h) / 2)), w, h }
  })
  const onBuildingChange = (id: string) => {
    setBuildingId(id)
    focus(id === "all" ? null : plan.buildings.find(b => String(b.number) === id) ?? null)
  }
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    drag.current = { px: e.clientX, py: e.clientY, vx: view.x, vy: view.y, moved: false }
  }
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current
    const el = svgRef.current
    if (!d || !el) return
    const dx = e.clientX - d.px, dy = e.clientY - d.py
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 5) return
    d.moved = true
    const rect = el.getBoundingClientRect()
    const k = view.w / rect.width
    setView(v => ({ ...v, x: Math.max(0, Math.min(plan.width - v.w, d.vx - dx * k)), y: Math.max(0, Math.min(plan.height - v.h, d.vy - dy * k)) }))
  }
  const onPointerUp = () => { window.setTimeout(() => { drag.current = null }, 0) }

  const selectSpace = (s: SiteSpace) => {
    if (drag.current?.moved) return
    const b = buildingOf(s.suite)
    setOpenSpace({ space: s, floor: b.number })
    setSelectedSuite(s.suite)
  }

  const rosterRows = [...allSpaces].sort((a, b) =>
    rosterSort === "tenant" ? (a.tenant ?? "zzz").localeCompare(b.tenant ?? "zzz")
      : rosterSort === "sf" ? b.sf - a.sf
        : a.suite.localeCompare(b.suite, undefined, { numeric: true }))

  const exportCsv = () => {
    const head = ["Building", "Space", "Tenant", "Industry", "Size (sf)", "LCD", "LXD", "Base rent ($/sf/yr)", "Status"]
    const rows = buildings.flatMap(b => b.spaces.map(s => [b.name, s.suite, s.tenant ?? "", s.industry ?? "", s.sf, s.lcd ?? "", s.lxd ?? "", s.baseRent ?? "", s.tenant ? "Occupied" : "Vacant"]))
    const csv = [head, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n")
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
    a.download = `${assetName} site plan.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const openEncumbrances = (s: SiteSpace, b: SiteBuilding) =>
    openItems(spaceScope(b.number, s.suite), clearablesFor(s, b.number, OPTION_DETAILS, b.name))

  // One line per enabled data point, in the same order the stacking plan shows them
  const cellLines = (s: SiteSpace, b: SiteBuilding, maxLines: number) => {
    const lines: string[] = []
    const join = (parts: (string | false | undefined | null)[]) => parts.filter(Boolean).join(" · ")
    const occupied = Boolean(s.tenant) && s.expBucket !== "vacant" && s.expBucket !== "available"
    if (occupied) {
      if (show("Tenant Name")) lines.push(s.tenant!)
      if (show("DBA") && s.dba) lines.push(`DBA: ${s.dba}`)
      if (show("Industry") && s.industry) lines.push(s.industry)
      if (show("Standardized Tenant (ST)") && s.standardizedTenant) lines.push(`ST: ${s.standardizedTenant}`)
      const meta = join([show("Space") && s.suite, show("Total Size") && fmtShort(s.sf)])
      if (meta) lines.push(meta)
      const dates = join([show("LCD") && s.lcd && `LCD ${s.lcd}`, show("LXD") && s.lxd && `LXD ${s.lxd}`])
      if (dates) lines.push(dates)
      const rents = join([
        show("In-place rent ($/sf/yr)") && s.inPlaceRent != null && `IP $${s.inPlaceRent.toFixed(2)}`,
        show("Base rent ($/sf/yr)") && s.baseRent != null && `Base $${s.baseRent.toFixed(2)}`,
        show("Gross rent ($/sf/yr)") && s.grossRent != null && `Gross $${s.grossRent.toFixed(2)}`,
      ])
      if (rents) lines.push(rents)
      if (show("Rent steps")) {
        const step = rentStepFor(assetName, s)
        if (step) lines.push(rentStepLabel(step))
      }
    } else {
      lines.push(s.expBucket === "available" ? "Available" : "Vacant")
      const meta = join([show("Space") && s.suite, show("Total Size") && fmtShort(s.sf)])
      if (meta) lines.push(meta)
      if (show("Days Listed") && s.daysListed != null) lines.push(`${s.daysListed}d listed`)
      if (show("Days Vacant") && s.daysVacant != null) lines.push(`${s.daysVacant}d vacant`)
    }
    if (show("Deals") && s.deals != null) lines.push(`${s.deals} ${s.deals === 1 ? "deal" : "deals"}`)
    if (show("Executed Deal") && s.executedDeal) lines.push("Executed deal")
    if (show("Committed Lease") && s.committedLease) lines.push(`Committed: ${s.dealNote?.split("|")[0]?.trim() ?? s.committedTenant ?? ""}`)
    if (show("Total Encumbrances")) {
      const n = openEncumbrances(s, b).length
      if (n > 0) lines.push(`${n} ${n === 1 ? "encumbrance" : "encumbrances"}`)
    }
    if (show("List Encumbrances")) {
      openEncumbrances(s, b).forEach((it, i) => lines.push(`${i + 1}. ${it.holder} · ${it.optionType}`))
    }
    if (show("Internal Space Note") && s.internalNote) lines.push(s.internalNote)
    const cap = Math.min(maxLines, viewType === "Condensed" ? 2 : viewType === "Standard" ? 5 : 12)
    return lines.slice(0, Math.max(1, cap))
  }

  const featureClass: Record<string, string> = {
    parcel: "fill-card stroke-border",
    road: "fill-muted stroke-border",
    asphalt: "fill-muted/60 stroke-border/60",
    parking: "fill-muted/40 stroke-border/60",
    lawn: "fill-primary/5 stroke-primary/20",
    dock: "fill-foreground/40",
  }

  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border/70 bg-card/70 backdrop-blur-md dark:bg-card/80">
      {/* Filter bar */}
      <div className="shrink-0 border-b border-border px-3 py-3">
        <FilterBar
          filters={filterDefs}
          active={activeFilters}
          onToggle={(k, v) => setActiveFilters(p => toggleFilterValue(p, k, v))}
          onClear={k => setActiveFilters(p => clearFilterKey(p, k))}
          onClearAll={() => setActiveFilters({})}
          visibleCount={4}
        />
      </div>

      {/* Legend and controls */}
      <div className="flex shrink-0 flex-col border-b border-border">
        <div className="flex items-stretch">
          <div className="flex shrink-0 items-center border-border px-3 py-2.5 sm:border-r">
            <ExpirationModePopover mode={expirationMode} onSelect={setExpirationMode} />
          </div>
          <div className={cn("hidden min-w-0 flex-1 items-center overflow-x-auto sm:flex", colorMode !== "expiration" && "sm:hidden")}>
            {bucketStats.map(({ label, key, sf, pct }) => {
              const c = COLORS[key]
              const isActive = (activeFilters.expBucket ?? []).includes(key)
              return (
                <Button key={key} variant="ghost" onClick={() => setActiveFilters(p => toggleFilterValue(p, "expBucket", key))}
                  className={cn("h-full shrink-0 gap-2 rounded-none border-0 border-r border-border px-3 py-2 last:border-r-0", isActive && "bg-primary/10")}>
                  <SwatchIcon bg={c.bg} dashed={c.dashed} />
                  <div className="flex flex-col gap-1 text-left leading-none">
                    <span className={cn("whitespace-nowrap text-xs font-medium", isActive ? "text-primary" : "text-foreground")}>{label}</span>
                    <span className="whitespace-nowrap text-xxs text-muted-foreground">{pct}% · {Math.round(sf / 1000)}K sf</span>
                  </div>
                </Button>
              )
            })}
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 border-l border-border px-3">
            <ViewSettingsPopover
              viewType={viewType} onViewTypeChange={setViewType}
              enabledOptions={enabledOptions}
              onToggleOption={opt => setEnabledOptions(p => { const n = new Set(p); if (n.has(opt)) n.delete(opt); else n.add(opt); return n })}
              showSlider={showSlider} onToggleSlider={() => setShowSlider(v => !v)}
              colorMode={colorMode} onColorModeChange={setColorMode}
            />
            <Button size="sm" variant="outline" onClick={exportCsv}>
              <DownloadIcon data-icon="inline-start" />
              <span className="hidden sm:inline">Export</span>
            </Button>
          </div>
        </div>
        <div className={cn("flex items-center overflow-x-auto border-t border-border sm:hidden", colorMode !== "expiration" && "hidden")}>
          {bucketStats.map(({ label, key, sf, pct }) => {
            const c = COLORS[key]
            const isActive = (activeFilters.expBucket ?? []).includes(key)
            return (
              <Button key={key} variant="ghost" onClick={() => setActiveFilters(p => toggleFilterValue(p, "expBucket", key))}
                className={cn("h-auto shrink-0 gap-2 rounded-none border-0 border-r border-border px-3 py-2 last:border-r-0", isActive && "bg-primary/10")}>
                <SwatchIcon bg={c.bg} dashed={c.dashed} />
                <div className="flex flex-col gap-1 text-left leading-none">
                  <span className={cn("whitespace-nowrap text-xs font-medium", isActive ? "text-primary" : "text-foreground")}>{label}</span>
                  <span className="whitespace-nowrap text-xxs text-muted-foreground">{pct}% · {Math.round(sf / 1000)}K sf</span>
                </div>
              </Button>
            )
          })}
        </div>
        {showSlider && (
          <div className="flex items-center gap-3 border-t border-border bg-muted/20 px-4 py-3">
            <span className="shrink-0 text-xs text-muted-foreground">{formatSliderDate(sliderMinDate)}</span>
            <Slider className="flex-1" aria-label="Timeline" min={0} max={sliderTotalMonths} step={1} value={[sliderMonths]}
              onValueChange={v => setSliderMonths(Array.isArray(v) ? v[0] : v)} />
            <span className="shrink-0 text-xs text-muted-foreground">{formatSliderDate(sliderMaxDate)}</span>
            <span className="min-w-20 shrink-0 rounded-md border border-border bg-background px-2 py-1 text-center text-xs font-semibold text-primary">
              {formatSliderDate(sliderDate)}
            </span>
          </div>
        )}
      </div>

      {/* Map toolbar: building selector, zoom, tenant roster */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <ToggleGroup type="single" value={buildingId} onValueChange={v => { if (v) onBuildingChange(Array.isArray(v) ? v[0] : v) }} className={cn(FILTER_TAB_GROUP_CLS, "max-w-full overflow-x-auto")}>
          <ToggleGroupItem value="all" size="sm" className={FILTER_TAB_ITEM_CLS}>All</ToggleGroupItem>
          {plan.buildings.map(b => (
            <ToggleGroupItem key={b.number} value={String(b.number)} size="sm" className={FILTER_TAB_ITEM_CLS}>{b.name}</ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="ml-auto flex items-center gap-1.5">
          <span className="hidden text-xs text-muted-foreground sm:inline">{hasActiveFilters ? `${visibleCount} of ${allSpaces.length} spaces match` : `${allSpaces.length} spaces`}</span>
          <Button size="icon-sm" variant="outline" aria-label="Zoom out" onClick={() => zoomBy(1.25)}><MinusIcon /></Button>
          <Button size="icon-sm" variant="outline" aria-label="Zoom in" onClick={() => zoomBy(0.8)}><PlusIcon /></Button>
          <Button size="icon-sm" variant="outline" aria-label="Reset zoom" onClick={() => { setBuildingId("all"); setView(fullView) }}><MaximizeIcon /></Button>
          <Button size="sm" variant={rosterOpen ? "secondary" : "outline"} onClick={() => setRosterOpen(o => !o)}>
            <UsersIcon data-icon="inline-start" />
            <span className="hidden sm:inline">Tenant roster</span>
          </Button>
        </div>
      </div>

      {/* Map and roster */}
      <div className="relative flex min-h-0 flex-1">
        <div className="relative min-h-0 min-w-0 flex-1 bg-muted/20">
          <svg
            ref={svgRef}
            viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
            className="block size-full touch-none select-none"
            role="img"
            aria-label={`Site plan of ${assetName}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
            onClick={() => { if (!drag.current?.moved) setSelectedSuite(null) }}
          >
            {plan.features.map((f, i) => (
              <g key={i}>
                <rect x={f.x} y={f.y} width={f.w} height={f.h} rx={f.kind === "dock" ? 1 : f.kind === "parcel" ? 10 : 4}
                  strokeDasharray={f.kind === "parcel" ? "6 5" : undefined} className={featureClass[f.kind]} />
                {f.label && f.kind !== "parcel" && (
                  <text x={f.x + f.w / 2} y={f.y + f.h / 2 + 4} textAnchor="middle" fontSize={12} className="fill-muted-foreground">{f.label}</text>
                )}
                {f.label && f.kind === "parcel" && (
                  <text x={f.x + 12} y={f.y + 18} fontSize={12} className="fill-muted-foreground">{f.label}</text>
                )}
              </g>
            ))}
            {buildings.map(b => (
              <g key={b.number}>
                <text x={b.x} y={b.y - 8} fontSize={12} className="fill-foreground font-semibold">{b.name}</text>
                {b.spaces.map(s => {
                  const c = colorFor(s)
                  const isVisible = visible(s)
                  const isSelected = selectedSuite === s.suite
                  const dimmed = (!isVisible) || (selectedSuite !== null && !isSelected)
                  const lines = cellLines(s, b, Math.floor((s.h - 8) / 15))
                  const lineH = 15
                  const startY = s.y + Math.max(18, (s.h - lines.length * lineH) / 2 + 12)
                  return (
                    <g
                      key={s.suite}
                      role="button"
                      tabIndex={0}
                      aria-label={`${s.suite}, ${s.tenant ?? "vacant"}, ${fmtSf(s.sf)}`}
                      className={cn("cursor-pointer outline-none transition-opacity", dimmed ? "opacity-30" : "opacity-100")}
                      onClick={e => { e.stopPropagation(); selectSpace(s) }}
                      onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectSpace(s) } }}
                      onPointerEnter={() => setHovered({ space: s, building: b })}
                      onPointerLeave={() => setHovered(h => (h?.space.suite === s.suite ? null : h))}
                    >
                      <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={3}
                        fill={c.dashed ? "none" : c.bg}
                        strokeWidth={isSelected ? 3 : 1.5}
                        strokeDasharray={c.dashed ? "5 4" : undefined}
                        className={isSelected ? "stroke-primary" : c.dashed ? "stroke-border" : "stroke-background"} />
                      {lines.map((ln, i) => (
                        <text key={i} x={s.x + 8} y={startY + i * lineH} fontSize={i === 0 ? 12 : 11} fill={c.text}
                          className={cn(i === 0 ? "font-semibold" : "opacity-80")}>
                          {truncate(ln, s.w, i === 0 ? 7 : 6.2)}
                        </text>
                      ))}
                      {show("Tenant logos") && s.tenant && s.w >= 90 && s.h >= 64 && (
                        <foreignObject x={s.x + s.w - 36} y={s.y + s.h - 36} width={32} height={32} className="pointer-events-none">
                          <TenantMark name={s.tenant} />
                        </foreignObject>
                      )}
                      {show("Total Encumbrances") && openEncumbrances(s, b).length > 0 && (
                        <g>
                          <circle cx={s.x + s.w - 12} cy={s.y + 12} r={8} className="fill-primary" />
                          <text x={s.x + s.w - 12} y={s.y + 16} textAnchor="middle" fontSize={10} className="fill-primary-foreground font-bold">{openEncumbrances(s, b).length}</text>
                        </g>
                      )}
                    </g>
                  )
                })}
              </g>
            ))}
          </svg>

          {/* Hover details */}
          <div className="pointer-events-none absolute bottom-3 left-3 max-w-80 rounded-lg border border-border bg-popover px-3 py-2 text-popover-foreground shadow-md" hidden={!hovered}>
            {hovered && (
              <div className="flex flex-col gap-0.5">
                <span className="eyebrow text-xxs text-muted-foreground">{hovered.building.name}</span>
                <span className="text-sm font-semibold">{hovered.space.tenant ?? (hovered.space.expBucket === "available" ? "Available" : "Vacant")}</span>
                <span className="text-xs text-muted-foreground">{hovered.space.suite} · {fmtSf(hovered.space.sf)}</span>
                {hovered.space.lxd && <span className="text-xs text-muted-foreground">Expires {hovered.space.lxd}</span>}
                {hovered.space.baseRent != null && <span className="text-xs text-muted-foreground">Base ${hovered.space.baseRent.toFixed(2)}/sf/yr</span>}
                {dealLine(hovered.space) && <span className="text-xs text-muted-foreground">{dealLine(hovered.space)}</span>}
                {encumbranceLines(hovered.space).length > 0 ? (
                  <ul className="mt-1 flex flex-col gap-0.5 border-t border-border pt-1.5">
                    {encumbranceLines(hovered.space).map(l => <li key={l} className="text-xs text-foreground">{l}</li>)}
                  </ul>
                ) : (
                  <span className="text-xs text-muted-foreground">No encumbrances recorded</span>
                )}
              </div>
            )}
          </div>
        </div>

        {rosterOpen && (
          <aside className="flex w-72 shrink-0 flex-col border-l border-border bg-card sm:w-80" aria-label="Tenant roster">
            <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
              <h3 className="text-sm font-semibold text-foreground">Tenant roster</h3>
              <Badge variant="secondary">{rosterRows.length}</Badge>
              <Button size="icon-sm" variant="ghost" className="ml-auto" aria-label="Close tenant roster" onClick={() => setRosterOpen(false)}><XIcon /></Button>
            </div>
            <div className="border-b border-border p-2">
              <ToggleGroup type="single" value={rosterSort} onValueChange={v => { if (v) setRosterSort(v as typeof rosterSort) }} className={cn(FILTER_TAB_GROUP_CLS, "w-full")}>
                <ToggleGroupItem value="suite" size="sm" className={cn(FILTER_TAB_ITEM_CLS, "flex-1")}>Space</ToggleGroupItem>
                <ToggleGroupItem value="tenant" size="sm" className={cn(FILTER_TAB_ITEM_CLS, "flex-1")}>Tenant</ToggleGroupItem>
                <ToggleGroupItem value="sf" size="sm" className={cn(FILTER_TAB_ITEM_CLS, "flex-1")}>Size</ToggleGroupItem>
              </ToggleGroup>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {rosterRows.map(s => {
                const b = buildingOf(s.suite)
                const isSel = selectedSuite === s.suite
                return (
                  <Button key={s.suite} variant="ghost"
                    className={cn("h-auto w-full justify-between gap-3 rounded-none border-b border-border px-3 py-2 text-left font-normal", isSel && "bg-primary/10")}
                    onClick={() => { if (isSel) { setSelectedSuite(null) } else { setSelectedSuite(s.suite); setBuildingId(String(b.number)); focus(b) } }}>
                    <span className="flex min-w-0 items-center gap-2.5">
                      {s.tenant
                        ? <TenantMark name={s.tenant} />
                        : <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"><DoorOpenIcon className="size-3.5" /></span>}
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-medium text-foreground">{s.tenant ?? (s.expBucket === "available" ? "Available" : "Vacant")}</span>
                        <span className="truncate text-xs text-muted-foreground">{s.suite} · {b.name}</span>
                      </span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{s.sf.toLocaleString()}</span>
                  </Button>
                )
              })}
            </div>
          </aside>
        )}
      </div>

      <SpaceFlyout
        space={openSpace?.space ?? null}
        floor={openSpace?.floor ?? null}
        locationLabel={openSpace ? buildings.find(b => b.number === openSpace.floor)?.name : undefined}
        optionDetails={OPTION_DETAILS}
        clearing={clearing}
        onOpenLease={onLeaseClick}
        onOpenDeals={onDealsClick}
        onClose={() => { setOpenSpace(null); setSelectedSuite(null) }}
        onOpenProfile={onSpaceClick && openSpace ? () => {
          const { space, floor } = openSpace
          const b = buildings.find(x => x.number === floor)
          setOpenSpace(null)
          onSpaceClick({ suite: space.suite, floor: b?.name ?? String(floor), sf: space.sf, status: space.tenant ? "Occupied" : "Vacant", tenant: space.tenant || undefined, rent: space.baseRent || undefined, expiry: space.lxd || undefined })
        } : undefined}
      />

      {clearing.dialogs}
    </div>
  )
})
