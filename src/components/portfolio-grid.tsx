import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { AgentBtn } from "@/components/agent-btn"
import { Progress } from "@/components/ui/progress"
import { useSortState } from "@/components/sortable-table"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { ASSET_KPIS, ASSET_DETAILS } from "@/App"
import { fmtSf, fmtDelta, parseRsf, vacantSfOf } from "@/lib/asset-kpis"
import type { Deal } from "@/components/deals-page"

export function AssetCard({ asset, onClick, body }: { asset: { id: string; name: string; address?: string }; deals: Deal[]; onClick: () => void; body?: React.ReactNode }) {
  const kpi = ASSET_KPIS[asset.id]
  const detail = ASSET_DETAILS[asset.id]
  if (!kpi) return null
  return (
    <div
      className="group cursor-pointer rounded-2xl overflow-hidden bg-white/70 dark:bg-white/8 backdrop-blur-md border border-border/70 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
      onClick={onClick}
    >
      <div className="relative h-44 overflow-hidden">
        <img src={detail?.image} alt={asset.name} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        {kpi.alert && (
          <div className="absolute top-3 right-3">
            <span className="inline-flex items-center gap-1 text-xxs font-semibold text-white bg-destructive rounded-full px-2.5 py-1">⚠ {kpi.alert}</span>
          </div>
        )}
        <div className="absolute bottom-0 left-0 right-0 px-4 pb-3">
          <p className="eyebrow text-xs text-white/60 mb-0.5">{detail?.city}</p>
          <h3 className="font-semibold text-white text-base leading-tight">{asset.name}</h3>
          <p className="text-xs text-white/60 truncate">{asset.address}</p>
        </div>
      </div>
      {body ?? <div className="px-4 py-3">
        <div className="flex items-center gap-2 mb-3">
          <div className="flex-1 h-1 rounded-full bg-border overflow-hidden">
            <div className={cn("h-full rounded-full", kpi.occupancy >= 90 ? "bg-success" : kpi.occupancy >= 75 ? "bg-primary" : "bg-warning")} style={{ width: `${kpi.occupancy}%` }} />
          </div>
          <span className="text-xs font-medium text-foreground tabular-nums shrink-0">{kpi.occupancy}% occupied</span>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          <div>
            <p className="eyebrow text-xs text-muted-foreground mb-0.5">In-place rent</p>
            <p className="text-sm font-semibold text-foreground">${kpi.inPlaceRent}/sf</p>
            <p className={cn("text-xs font-medium", kpi.uwDelta >= 0 ? "text-success" : "text-destructive")}>{fmtDelta(kpi.uwDelta)} vs budget</p>
          </div>
          <div>
            <p className="eyebrow text-xs text-muted-foreground mb-0.5">Vacant</p>
            <p className="text-sm font-semibold text-foreground">{fmtSf(vacantSfOf(kpi))}</p>
            <p className="text-xs font-medium text-muted-foreground">of {kpi.rsf}</p>
          </div>
          <div>
            <p className="eyebrow text-xs text-muted-foreground mb-0.5">Rollover</p>
            <p className="text-sm font-semibold text-foreground">{kpi.rolloverSf > 0 ? fmtSf(kpi.rolloverSf) : "None"}</p>
            <p className="text-xs font-medium text-muted-foreground">{kpi.expiring12mo} lease{kpi.expiring12mo !== 1 ? "s" : ""}, 12 mo</p>
          </div>
          <div>
            <p className="eyebrow text-xs text-muted-foreground mb-0.5">WALT</p>
            <p className="text-sm font-semibold text-foreground">{kpi.walt}</p>
            <p className="text-xs font-medium text-muted-foreground">Wtd. avg lease</p>
          </div>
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
  assetCol("rsf", "RSF", r => parseRsf(r.kpi.rsf), r => <span className={num}>{r.kpi.rsf}</span>, true),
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

export function PortfolioGrid({ assets, deals, onAssetClick, hideContent, cardSortKey, onCardSort: _onCardSort, view = "cards" }: PortfolioGridProps) {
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
        case "rsf":            av = parseRsf(ak.rsf);                bv = parseRsf(bk.rsf); break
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
            <AssetCard key={asset.id} asset={asset} deals={deals} onClick={() => onAssetClick(asset.id)} />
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
              pageSize: 15,
              pageSizeOptions: [15, 30, 50],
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
