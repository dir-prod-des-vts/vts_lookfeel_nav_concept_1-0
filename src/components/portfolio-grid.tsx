import * as React from "react"
import { cn } from "@/lib/utils"
import { AgentBtn } from "@/components/agent-btn"
import {
  Table, TableHeader, TableBody, TableRow, TableCell,
  SortableHead, useSortState,
} from "@/components/sortable-table"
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
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white bg-destructive rounded-full px-2.5 py-1">⚠ {kpi.alert}</span>
          </div>
        )}
        <div className="absolute bottom-0 left-0 right-0 px-4 pb-3">
          <p className="text-[10px] font-medium uppercase tracking-widest text-white/60 mb-0.5">{detail?.city}</p>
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
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-0.5">In-place rent</p>
            <p className="text-sm font-semibold text-foreground">${kpi.inPlaceRent}/sf</p>
            <p className={cn("text-xs font-medium", kpi.uwDelta >= 0 ? "text-success" : "text-destructive")}>{fmtDelta(kpi.uwDelta)} vs budget</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-0.5">Vacant</p>
            <p className="text-sm font-semibold text-foreground">{fmtSf(vacantSfOf(kpi))}</p>
            <p className="text-xs font-medium text-muted-foreground">of {kpi.rsf}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-0.5">Rollover</p>
            <p className="text-sm font-semibold text-foreground">{kpi.rolloverSf > 0 ? fmtSf(kpi.rolloverSf) : "None"}</p>
            <p className="text-xs font-medium text-muted-foreground">{kpi.expiring12mo} lease{kpi.expiring12mo !== 1 ? "s" : ""}, 12 mo</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-0.5">WALT</p>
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

export function PortfolioGrid({ assets, deals, onAssetClick, hideContent, cardSortKey, onCardSort: _onCardSort, view = "cards" }: PortfolioGridProps) {
  const { sortKey: internalSortKey, sortDir, handleSort } = useSortState<SortKey>("name")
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
        <div className="rounded-2xl bg-card/70 backdrop-blur-md border border-border/70 p-5 overflow-x-auto">
          <Table className="border-collapse whitespace-nowrap">
            <TableHeader>
              <TableRow className="border-b-2 border-border/60 hover:bg-transparent">
                <SortableHead col="name"           sortKey={sortKey} sortDir={sortDir} onSort={handleSort}>Asset</SortableHead>
                <SortableHead col="rsf"            sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="pl-4" right>RSF</SortableHead>
                <SortableHead col="occupancy"      sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="pl-4">Occupancy</SortableHead>
                <SortableHead col="vacantSf"       sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="pl-4" right>Vacant</SortableHead>
                <SortableHead col="inPlaceRent"    sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="pl-4" right>In-place rent</SortableHead>
                <SortableHead col="uwDelta"        sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="pl-4" right>Vs budget</SortableHead>
                <SortableHead col="rollover"       sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="pl-4" right>Rollover, 12 mo</SortableHead>
                <SortableHead col="walt"           sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="pl-4" right>WALT</SortableHead>
                <SortableHead col="activeDeals"    sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="pl-4" right>Active deals</SortableHead>
                <th className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(({ asset, kpi, detail }, i) => {
                if (!kpi) return null
                return (
                  <TableRow
                    key={asset.id}
                    className={cn("cursor-pointer hover:bg-muted/40 transition-colors", i > 0 ? "border-t border-border/40" : "border-0")}
                    onClick={() => onAssetClick(asset.id)}
                  >
                    <TableCell className="py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="shrink-0 w-8 h-8 rounded-md overflow-hidden border border-border/40">
                          <img src={detail?.image} alt={asset.name} className="w-full h-full object-cover" />
                        </div>
                        <span className="font-medium text-foreground">{asset.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 pl-4 text-right tabular-nums text-foreground">{kpi.rsf}</TableCell>
                    <TableCell className="py-3 pl-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1 rounded-full bg-border overflow-hidden">
                          <div
                            className={cn("h-full rounded-full", kpi.occupancy >= 90 ? "bg-success" : kpi.occupancy >= 75 ? "bg-warning" : "bg-destructive")}
                            style={{ width: `${kpi.occupancy}%` }}
                          />
                        </div>
                        <span className="text-sm tabular-nums text-foreground">{kpi.occupancy}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-3 pl-4 text-right tabular-nums text-foreground">{fmtSf(vacantSfOf(kpi))}</TableCell>
                    <TableCell className="py-3 pl-4 text-right tabular-nums font-medium text-foreground">${kpi.inPlaceRent}/sf</TableCell>
                    <TableCell className={cn("py-3 pl-4 text-right tabular-nums font-medium", kpi.uwDelta >= 0 ? "text-success" : "text-destructive")}>{fmtDelta(kpi.uwDelta)}</TableCell>
                    <TableCell className="py-3 pl-4 text-right tabular-nums text-foreground">{kpi.rolloverSf > 0 ? fmtSf(kpi.rolloverSf) : "None"}</TableCell>
                    <TableCell className={cn("py-3 pl-4 text-right tabular-nums", (parseFloat(kpi.walt) || 0) < 2 ? "text-destructive font-medium" : (parseFloat(kpi.walt) || 0) < 3 ? "text-warning" : "text-foreground")}>
                      {kpi.walt}
                    </TableCell>
                    <TableCell className="py-3 pl-4 text-right tabular-nums text-foreground">{kpi.activeDeals}</TableCell>
                    <TableCell className="py-3 pl-2 w-10" onClick={e => e.stopPropagation()}>
                      <AgentBtn entity="Asset" label={asset.name} />
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
