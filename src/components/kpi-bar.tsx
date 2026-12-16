// Prototype adapter: keeps the existing `KpiBar` call sites (`kpis` array) and renders them with
// the design system's `Kpi` and `KpiGroup`. Responsive hiding (`cellClassName`) is dropped because
// the group already reflows by its own width.
import * as React from "react"
import { cn } from "@/lib/utils"
import { Card } from "@/components/ui/card"
import { Kpi as DsKpi, KpiGroup } from "@/components/ui/kpi"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export interface Kpi {
  label: string
  value: string
  valueNode?: React.ReactNode
  subtitle?: string
  trend?: "up" | "down"
  /** Ignored. Kept so existing call sites compile; the group reflows by container width. */
  cellClassName?: string
  onClick?: () => void
  /** Where a click goes, shown on hover. */
  hint?: string
}

interface KpiBarProps {
  kpis: Kpi[]
  className?: string
}

// The design-system group caps five and six KPIs at three columns. On wide containers let them
// run in one row, keeping each column at least 9rem wide. Full class names so Tailwind finds them.
const ONE_ROW: Record<number, string> = {
  5: "@3xl:grid-cols-5",
  6: "@4xl:grid-cols-6",
  7: "@5xl:grid-cols-7",
  8: "@6xl:grid-cols-8",
}

const KpiBar = ({ kpis, className }: KpiBarProps) => (
  <Card className={cn("gap-0 py-0", className)}>
    <KpiGroup className={ONE_ROW[kpis.length]}>
      {kpis.map((kpi) => {
        const props = {
          label: kpi.label,
          value: kpi.valueNode ?? kpi.value,
          subtext: kpi.subtitle,
          tone: kpi.trend === "up" ? "success" as const : kpi.trend === "down" ? "destructive" as const : undefined,
        }
        if (!kpi.onClick) return <DsKpi key={kpi.label} {...props} />
        const open = kpi.onClick
        const cell = (
          <DsKpi
            {...props}
            role="button"
            tabIndex={0}
            className="cursor-pointer hover:bg-muted/40"
            onClick={open}
            onKeyDown={(e: React.KeyboardEvent) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                open()
              }
            }}
          />
        )
        if (!kpi.hint) return React.cloneElement(cell, { key: kpi.label })
        return (
          <Tooltip key={kpi.label}>
            <TooltipTrigger data-slot="kpi" render={cell} />
            <TooltipContent>{kpi.hint}</TooltipContent>
          </Tooltip>
        )
      })}
    </KpiGroup>
  </Card>
)

export { KpiBar }
export type { KpiBarProps }
