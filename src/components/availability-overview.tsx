import { Badge } from "@/components/ui/badge"
import { getThresholds } from "@/lib/thresholds"
import * as React from "react"
import { PieChart, Pie, Cell } from "recharts"
import { cn, cardBase } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { AgentBtn } from "@/components/agent-btn"
import { DataSourceLabel, type DataSource } from "@/components/data-source-label"
import type { Deal } from "@/components/deals-page"

export interface VacantSpace {
  space: string
  sf: number
  daysVacant: number
}

interface AvailabilityOverviewProps {
  occupiedSf: number
  vacantSf: number
  vacantSpaces?: VacantSpace[]
  deals?: Deal[]
  onViewStackingPlan?: () => void
  /** Replaces the stacking plan button label, for assets that have a site plan. */
  planLabel?: string
  onSpaceClick?: (space: VacantSpace) => void
  /** Where the vacant space data came from and when it was last updated (MM/DD/YYYY). Omit when not recorded. */
  source?: DataSource
  updated?: string
  className?: string
}

function fmt(n: number) { return n.toLocaleString() }
function fmtM(n: number) { return (n / 1_000_000).toFixed(1) + "M" }

function fmtK(n: number) { return n >= 1000 ? `${(n / 1000).toFixed(0)}K` : n.toLocaleString() }

const AvailabilityOverview = React.forwardRef<HTMLDivElement, AvailabilityOverviewProps>(
  ({ occupiedSf, vacantSf, vacantSpaces, deals, onViewStackingPlan, planLabel, onSpaceClick, source, updated, className }, ref) => {
    const totalSf = occupiedSf + vacantSf
    const occupiedPct = Math.round((occupiedSf / totalSf) * 100)
    const vacantPct = 100 - occupiedPct
    const data = [
      { name: "Occupied", value: occupiedSf },
      { name: "Vacant",   value: vacantSf },
    ]

    return (
      <div ref={ref} className={cn(
        cardBase,
        className
      )}>
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 mb-6">
          <div>
            <p className="eyebrow text-xs text-muted-foreground mb-1">Overview</p>
            <h2 className="text-xl font-semibold text-foreground">Occupancy</h2>
          </div>
          <Button variant="outline" size="sm" className="shrink-0" onClick={onViewStackingPlan}>
            {planLabel ?? "View stacking plan"}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="relative shrink-0 w-[168px] h-[168px]">
            <PieChart width={168} height={168}>
              <Pie data={data} innerRadius={52} outerRadius={72}
                startAngle={90} endAngle={-270} dataKey="value" strokeWidth={0}
                isAnimationActive={false}>
                <Cell style={{ fill: "var(--color-primary)" }} />
                <Cell style={{ fill: "var(--color-muted-foreground)", fillOpacity: 0.2 }} />
              </Pie>
            </PieChart>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="eyebrow text-xs text-muted-foreground">Total SF</span>
              <span className="text-lg font-medium text-foreground">{fmtM(totalSf)}</span>
            </div>
          </div>

          <div className="flex flex-col gap-5 flex-1">
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full shrink-0 bg-primary" />
                  <span className="text-xs text-muted-foreground">Occupied</span>
                </div>
                <span className="text-sm font-medium text-muted-foreground">{occupiedPct}%</span>
              </div>
              <p className="text-xl font-medium pl-4 whitespace-nowrap text-primary">
                {fmt(occupiedSf)}<span className="text-xs font-normal text-muted-foreground ml-1">sf</span>
              </p>
            </div>
            <div className="h-px bg-border/60" />
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/30 shrink-0" />
                  <span className="text-xs text-muted-foreground">Vacant</span>
                </div>
                <span className="text-sm font-medium text-muted-foreground">{vacantPct}%</span>
              </div>
              <p className="text-xl font-medium text-foreground pl-4 whitespace-nowrap">
                {fmt(vacantSf)}<span className="text-xs font-normal text-muted-foreground ml-1">sf</span>
              </p>
            </div>
          </div>
        </div>

        {vacantSpaces && vacantSpaces.length > 0 && (
          <>
            <div className="h-px bg-border/60 mt-5" />
            <div className="mt-4">
              <p className="text-sm font-semibold text-foreground mb-3">Vacant Spaces</p>
              <DataSourceLabel source={source} updated={updated} className="-mt-2 mb-3" />
              <div className="flex flex-col gap-2">
                {vacantSpaces.map((v, i) => {
                  const dealCount = (deals ?? []).filter(d => d.space === v.space).length
                  return (
                  <div key={i} className="flex items-center justify-between gap-2 rounded-md px-2 py-1 -mx-2 cursor-pointer hover:bg-muted/40 dark:hover:bg-white/4 transition-colors group/space" onClick={() => onSpaceClick?.(v)}>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-medium text-foreground truncate">{v.space}</span>
                      <span className="text-sm text-muted-foreground shrink-0">{fmtK(v.sf)} sf</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {dealCount > 0 && (
                        <Badge variant="success">
                          {dealCount} {dealCount === 1 ? "deal" : "deals"}
                        </Badge>
                      )}
                      <Badge variant={v.daysVacant > getThresholds().vacantCriticalDays ? "destructive" : v.daysVacant > getThresholds().vacantWarnDays ? "warning" : "info"} className="tabular-nums">{v.daysVacant} d</Badge>
                      <AgentBtn entity="Space" label={`${v.space} — ${v.sf.toLocaleString()} sf vacant · ${v.daysVacant} days on market`} onClick={e => e.stopPropagation()} />
                    </div>
                  </div>
                  )
                })}
              </div>
            </div>
          </>
        )}
      </div>
    )
  }
)
AvailabilityOverview.displayName = "AvailabilityOverview"

export { AvailabilityOverview }
export type { AvailabilityOverviewProps }
