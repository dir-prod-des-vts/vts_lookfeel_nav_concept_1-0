import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { AgentBtn } from "@/components/agent-btn"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { TriangleAlert } from "lucide-react"
import { useSortState } from "@/components/sortable-table"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { ASSET_KPIS, ASSET_DETAILS } from "@/App"
import { fmtSf, fmtDelta, vacantSfOf } from "@/lib/asset-kpis"
import { LEASES } from "@/components/leases-page"
import { SPACES } from "@/components/spaces-page"
import type { Deal } from "@/components/deals-page"
import type { KpiTarget } from "@/lib/asset-kpis"
import { CARD_METRICS, useCardMetrics, type CardMetricId } from "@/lib/card-metrics"

export function AssetCard({ asset, deals, onClick, onStatClick, body }: { asset: { id: string; name: string; address?: string }; deals: Deal[]; onClick: () => void; onStatClick?: (target: KpiTarget, assetId: string) => void; body?: React.ReactNode }) {
  const chosen = useCardMetrics()
  const kpi = ASSET_KPIS[asset.id]
  const detail = ASSET_DETAILS[asset.id]
  if (!kpi) return null
  const occupancyTone = kpi.occupancy >= 90 ? "**:data-[slot=progress-indicator]:bg-success" : kpi.occupancy >= 75 ? "**:data-[slot=progress-indicator]:bg-warning" : "**:data-[slot=progress-indicator]:bg-destructive"
  const openDeals = deals.filter(d => d.asset === asset.name && d.status !== "executed" && d.stage !== "Executed").length
  const postLoi = deals.filter(d => d.asset === asset.name && d.status !== "executed" && (d.stage === "LOI" || d.stage === "Legal" || d.stage === "Lease Out")).length
  const inPlace = LEASES.filter(l => l.asset === asset.name && l.leaseStatus === "In Place")
  const inPlaceSf = inPlace.reduce((t, l) => t + l.sf, 0)
  const wavg = (f: (l: typeof inPlace[number]) => number) => inPlaceSf > 0 ? inPlace.reduce((t, l) => t + f(l) * l.sf, 0) / inPlaceSf : 0
  const inPlaceRent = wavg(l => l.baseRent)
  const marketRent = wavg(l => l.marketRentPsf)
  const rentGap = marketRent > 0 ? ((inPlaceRent - marketRent) / marketRent) * 100 : 0
  const leaseOutSf = deals.filter(d => d.asset === asset.name && d.stage === "Lease Out" && d.status !== "executed").reduce((t, d) => t + (d.sf ?? 0), 0)
  const totalSf = inPlaceSf + SPACES.filter(s => s.asset === asset.name && s.status === "Available").reduce((t, s) => t + s.sf, 0)
  const forwardOcc = totalSf > 0 ? Math.min(100, Math.round(((inPlaceSf + leaseOutSf) / totalSf) * 100)) : 0
  const all: Record<CardMetricId, { target?: KpiTarget; value: string; sub: string }> = {
    vacant: { target: "vacancy", value: fmtSf(vacantSfOf(kpi)), sub: `of ${kpi.rsf}` },
    rollover: { target: "rollover", value: `${kpi.expiring12mo} ${kpi.expiring12mo === 1 ? "lease" : "leases"}`, sub: kpi.rolloverSf > 0 ? fmtSf(kpi.rolloverSf) : "0 sf" },
    deals: { target: "deals", value: `${openDeals} deal${openDeals !== 1 ? "s" : ""}`, sub: "In pipeline" },
    "post-loi": { target: "post-loi", value: `${postLoi} deal${postLoi !== 1 ? "s" : ""}`, sub: "Not executed" },
    rent: inPlaceSf > 0
      ? { value: `$${inPlaceRent.toFixed(2)} / $${marketRent.toFixed(2)}`, sub: `${rentGap >= 0 ? "+" : ""}${rentGap.toFixed(1)}% vs market` }
      : { value: "None in place", sub: "No leases" },
    "forward-occ": { value: `${forwardOcc}%`, sub: "Incl. lease out deals" },
    rsf: { target: "rsf", value: kpi.rsf, sub: "Rentable area" },
    walt: { target: "walt", value: kpi.walt, sub: "In-place leases" },
  }
  const stats = chosen.map(id => ({ id, label: CARD_METRICS.find(m => m.id === id)?.label ?? id, ...all[id], tone: "text-muted-foreground" }))
  const hints: Record<KpiTarget, string> = {
    rsf: "View spaces",
    vacancy: "View available spaces",
    rollover: "View leases expiring within 12 months",
    walt: "View in-place leases",
    deals: "View active deals",
    "post-loi": "View deals at LOI and later",
  }
  return (
    <div
      className={cn(cardBase, "group cursor-pointer overflow-hidden p-0 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl")}
      onClick={onClick}
    >
      <div className="relative h-44 overflow-hidden">
        <img src={detail?.image} alt={asset.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        {kpi.alert && (
          <div className="absolute right-3 top-3">
            <Badge variant="destructive-solid"><TriangleAlert data-icon="inline-start" />{kpi.alert}</Badge>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 px-4 pb-3">
          <p className="eyebrow mb-0.5 text-xs text-white/60">{detail?.city}</p>
          <h3 className="text-base font-semibold leading-tight text-white">{asset.name}</h3>
          <p className="truncate text-xs text-white/60">{asset.address}</p>
        </div>
      </div>
      {body ?? <div className="flex flex-col gap-3 px-4 py-3">
        <Progress value={kpi.occupancy} className={cn("gap-1.5", occupancyTone)}>
          <ProgressLabel className="text-xs text-muted-foreground">Occupied</ProgressLabel>
          <ProgressValue className="text-xs font-medium text-foreground" />
        </Progress>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          {stats.map(st => {
            const target = st.target
            const clickable = Boolean(onStatClick && target)
            const stat = (
              <button
                type="button"
                className={cn("-mx-2 -my-1 rounded-md px-2 py-1 text-left", clickable ? "transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" : "cursor-pointer")}
                onClick={e => { if (!onStatClick || !target) return; e.stopPropagation(); onStatClick(target, asset.id) }}
              >
                <p className="text-xs text-muted-foreground">{st.label}</p>
                <p className="text-sm font-semibold text-foreground">{st.value}</p>
                <p className={cn("text-xs font-medium", st.tone)}>{st.sub}</p>
              </button>
            )
            if (!clickable || !target) return React.cloneElement(stat, { key: st.label })
            return (
              <Tooltip key={st.label}>
                <TooltipTrigger render={stat} />
                <TooltipContent>{hints[target]}</TooltipContent>
              </Tooltip>
            )
          })}
        </div>
      </div>}
    </div>
  )
}

export type SortKey =
  | "name" | "name_asc" | "name_desc"
  | "rsf" | "rsf_asc" | "rsf_desc"
  | "occupancy" | "occupancy_asc" | "occupancy_desc"
  | "vacantSf" | "vacantSf_asc" | "vacantSf_desc"
  | "inPlaceRent" | "inPlaceRent_asc" | "inPlaceRent_desc"
  | "uwDelta" | "uwDelta_asc" | "uwDelta_desc"
  | "rollover" | "rollover_asc" | "rollover_desc"
  | "walt" | "walt_asc" | "walt_desc"
  | "activeDeals" | "activeDeals_asc" | "activeDeals_desc"


interface Asset {
  id: string
  name: string
  address?: string
}

interface PortfolioGridProps {
  assets: Asset[]
  deals: Deal[]
  onAssetClick: (assetId: string) => void
  hideContent?: boolean
  cardSortKey?: SortKey
  onCardSort?: (key: SortKey) => void
  view?: "cards" | "table"
  onStatClick?: (target: KpiTarget, assetId: string) => void
}

export const SORT_OPTIONS: { key: SortKey; label: string; group?: string }[] = [
  { key: "name_asc",            label: "Name ↑", group: "Name" },
  { key: "name_desc",           label: "Name ↓", group: "Name" },
  { key: "rsf_desc",            label: "RSF ↓",  group: "RSF" },
  { key: "rsf_asc",             label: "RSF ↑",  group: "RSF" },
  { key: "occupancy_desc",      label: "Occupancy ↓",     group: "Occupancy" },
  { key: "occupancy_asc",       label: "Occupancy ↑",     group: "Occupancy" },
  { key: "vacantSf_desc",       label: "Vacant sf ↓",     group: "Vacant sf" },
  { key: "vacantSf_asc",        label: "Vacant sf ↑",     group: "Vacant sf" },
  { key: "inPlaceRent_desc",    label: "In-place rent ↓", group: "In-place rent" },
  { key: "inPlaceRent_asc",     label: "In-place rent ↑", group: "In-place rent" },
  { key: "uwDelta_desc",        label: "Vs budget ↓", group: "Vs budget" },
  { key: "uwDelta_asc",         label: "Vs budget ↑", group: "Vs budget" },
  { key: "rollover_desc",       label: "Rollover ↓",      group: "Rollover" },
  { key: "rollover_asc",        label: "Rollover ↑",      group: "Rollover" },
  { key: "walt_asc",            label: "WALT ↑",          group: "WALT" },
  { key: "walt_desc",           label: "WALT ↓",          group: "WALT" },
  { key: "activeDeals_desc",    label: "Active deals ↓",  group: "Active deals" },
  { key: "activeDeals_asc",     label: "Active deals ↑",  group: "Active deals" },
]

type AssetRow = { asset: { id: string; name: string; address?: string }; kpi: (typeof ASSET_KPIS)[string]; detail: (typeof ASSET_DETAILS)[string] }

function assetCol(id: string, label: string, accessor: (r: AssetRow) => string | number, cell: (r: AssetRow) => React.ReactNode, right = false): ColumnDef<AssetRow> {
  return {
    id,
    accessorFn: accessor,
    header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={label} className={right ? "justify-end" : undefined} />,
    cell: ({ row }) => cell(row.original),
    enableGlobalFilter: false,
    meta: { label },
  }
}

const num = "block text-right tabular-nums text-foreground"

const TABLE_COLUMNS: ColumnDef<AssetRow>[] = [
  assetCol("name", "Asset", r => r.asset.name, r => (
    <div className="flex items-center gap-2.5">
      <div className="shrink-0 w-8 h-8 rounded-md overflow-hidden border border-border/40">
        <img src={r.detail?.image} alt="" className="w-full h-full object-cover" />
      </div>
      <span className="font-medium text-foreground">{r.asset.name}</span>
    </div>
  )),
  assetCol("rsf", "RSF", r => r.kpi.rsfSf, r => <span className={num}>{r.kpi.rsf}</span>, true),
  assetCol("occupancy", "Occupancy", r => r.kpi.occupancy, r => (
    <div className="flex items-center gap-2">
      <Progress value={r.kpi.occupancy} className={cn("w-16 gap-0", r.kpi.occupancy >= 90 ? "**:data-[slot=progress-indicator]:bg-success" : r.kpi.occupancy >= 75 ? "**:data-[slot=progress-indicator]:bg-warning" : "**:data-[slot=progress-indicator]:bg-destructive")} aria-label={`${r.asset.name} occupancy`} />
      <span className="text-sm tabular-nums text-foreground">{r.kpi.occupancy}%</span>
    </div>
  )),
  assetCol("vacantSf", "Vacant", r => vacantSfOf(r.kpi), r => <span className={num}>{fmtSf(vacantSfOf(r.kpi))}</span>, true),
  assetCol("inPlaceRent", "In-place rent", r => r.kpi.inPlaceRent, r => <span className={cn(num, "font-medium")}>${r.kpi.inPlaceRent}/sf</span>, true),
  assetCol("uwDelta", "Vs budget", r => r.kpi.uwDelta, r => (
    <span className={cn("block text-right tabular-nums font-medium", r.kpi.uwDelta >= 0 ? "text-success-text" : "text-destructive")}>{fmtDelta(r.kpi.uwDelta)}</span>
  ), true),
  assetCol("rollover", "Rollover, 12 mo", r => r.kpi.rolloverSf, r => <span className={num}>{r.kpi.rolloverSf > 0 ? fmtSf(r.kpi.rolloverSf) : "None"}</span>, true),
  assetCol("walt", "WALT", r => parseFloat(r.kpi.walt) || 0, r => {
    const w = parseFloat(r.kpi.walt) || 0
    return <span className={cn("block text-right tabular-nums", w < 2 ? "text-destructive font-medium" : w < 3 ? "text-warning-text" : "text-foreground")}>{r.kpi.walt}</span>
  }, true),
  assetCol("activeDeals", "Active deals", r => r.kpi.activeDeals, r => <span className={num}>{r.kpi.activeDeals}</span>, true),
  {
    id: "agent",
    header: () => <span className="sr-only">Ask VTS</span>,
    cell: ({ row }) => <div onClick={e => e.stopPropagation()}><AgentBtn entity="Asset" label={row.original.asset.name} /></div>,
    enableSorting: false,
    enableHiding: false,
    enableGlobalFilter: false,
    meta: { label: "Ask VTS" },
  },
]

export function PortfolioGrid({ assets, deals, onAssetClick, hideContent, cardSortKey, onCardSort: _onCardSort, view = "cards", onStatClick }: PortfolioGridProps) {
  const { sortKey: internalSortKey, sortDir } = useSortState<SortKey>("name")
  const sortKey = cardSortKey ?? internalSortKey

  const enriched = React.useMemo(() => assets.map(asset => ({ asset, kpi: ASSET_KPIS[asset.id], detail: ASSET_DETAILS[asset.id] })), [assets])

  const sorted = React.useMemo(() => {
    const [baseKey, dirSuffix] = sortKey.includes("_") ? sortKey.split(/_(?=asc$|desc$)/) : [sortKey, null]
    const dir = dirSuffix ?? sortDir
    return [...enriched].sort((a, b) => {
      const ak = a.kpi, bk = b.kpi
      if (!ak || !bk) return 0
      let av: number | string, bv: number | string
      switch (baseKey) {
        case "name":
        case "name_asc":
        case "name_desc":      av = a.asset.name;                   bv = b.asset.name; break
        case "occupancy":      av = ak.occupancy;                    bv = bk.occupancy; break
        case "rsf":            av = ak.rsfSf;                bv = bk.rsfSf; break
        case "vacantSf":       av = vacantSfOf(ak);                  bv = vacantSfOf(bk); break
        case "inPlaceRent":    av = ak.inPlaceRent;                  bv = bk.inPlaceRent; break
        case "uwDelta":        av = ak.uwDelta;                      bv = bk.uwDelta; break
        case "rollover":       av = ak.rolloverSf;                   bv = bk.rolloverSf; break
        case "walt":           av = parseFloat(ak.walt);             bv = parseFloat(bk.walt); break
        case "activeDeals":    av = ak.activeDeals;                  bv = bk.activeDeals; break
        default:               av = a.asset.name;                    bv = b.asset.name
      }
      const cmp = typeof av === "string" ? av.localeCompare(bv as string) : (av as number) - (bv as number)
      return dir === "asc" ? cmp : -cmp
    })
  }, [enriched, sortKey, sortDir])

  const filtered = sorted

  if (hideContent) return null

  return (
    <div className="flex flex-col gap-3">
      {/* Card view */}
      {view === "cards" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(({ asset }) => (
            <AssetCard key={asset.id} asset={asset} deals={deals} onClick={() => onAssetClick(asset.id)} onStatClick={onStatClick} />
          ))}
        </div>
      )}

      {/* Table view */}
      {view === "table" && (
        <div className={cardBase}>
          <DataTable
            key={sortKey}
            data={{
              columns: TABLE_COLUMNS,
              rows: filtered.filter(r => r.kpi),
              getRowId: r => r.asset.id,
              initialSorting: [{ id: sortKey.replace(/_(asc|desc)$/, ""), desc: sortKey.endsWith("_desc") }],
              pageSize: 10,
              pageSizeOptions: [10, 25, 100],
              emptyMessage: "No assets match your filters.",
              features: { globalFilter: false, rowSelection: false, columnOrdering: true, columnFilters: false },
            }}
            onRowClick={r => onAssetClick(r.asset.id)}
            getRowLabel={r => `Open ${r.asset.name}`}
          />
        </div>
      )}
    </div>
  )
}
