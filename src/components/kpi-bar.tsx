// Prototype adapter: keeps the existing `KpiBar` call sites (`kpis` array) and renders them with
// the design system's `Kpi` and `KpiGroup`. Responsive hiding (`cellClassName`) is dropped because
// the group already reflows by its own width.
import * as React from "react"
import { cn } from "@/lib/utils"
import { Card } from "@/components/ui/card"
import { Kpi as DsKpi, KpiGroup } from "@/components/ui/kpi"

export interface Kpi {
  label: string
  value: string
  valueNode?: React.ReactNode
  subtitle?: string
  trend?: "up" | "down"
  /** Ignored. Kept so existing call sites compile; the group reflows by container width. */
  cellClassName?: string
  onClick?: () => void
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
      {kpis.map((kpi) => (
        <DsKpi
          key={kpi.label}
          label={kpi.label}
          value={kpi.valueNode ?? kpi.value}
          subtext={kpi.subtitle}
          tone={kpi.trend === "up" ? "success" : kpi.trend === "down" ? "destructive" : undefined}
          {...(kpi.onClick
            ? {
                role: "button",
                tabIndex: 0,
                className: "cursor-pointer hover:bg-muted/40",
                onClick: kpi.onClick,
                onKeyDown: (e: React.KeyboardEvent) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault()
                    kpi.onClick?.()
                  }
                },
              }
            : {})}
        />
      ))}
    </KpiGroup>
  </Card>
)

export { KpiBar }
export type { KpiBarProps }
