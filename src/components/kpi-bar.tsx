// Prototype adapter: keeps the existing `KpiBar` call sites (`kpis` array) and renders them with
// the design system's `Kpi` and `KpiGroup`. Responsive hiding (`cellClassName`) is dropped because
// the group already reflows by its own width.
import * as React from "react"
import { cn } from "@/lib/utils"
import { Card } from "@/components/ui/card"
import { Kpi as DsKpi, KpiGroup } from "@/components/ui/kpi"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ArrowDown, ArrowUp, SlidersHorizontal } from "lucide-react"
import { saveKpiPrefs, resetKpiPrefs, useKpiPrefs } from "@/lib/kpi-prefs"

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
  /** Hidden until the user turns it on in Customize. */
  optional?: boolean
}

interface KpiBarProps {
  kpis: Kpi[]
  className?: string
  /** Shows a Customize menu so users choose and reorder tiles. */
  customizable?: boolean
}

// The design-system group caps five and six KPIs at three columns. On wide containers let them
// run in one row, keeping each column at least 9rem wide. Full class names so Tailwind finds them.
const ONE_ROW: Record<number, string> = {
  5: "@3xl:grid-cols-5",
  6: "@4xl:grid-cols-6",
  7: "@5xl:grid-cols-7",
  8: "@6xl:grid-cols-8",
}

function applyPrefs(all: Kpi[], prefs: { order: string[]; hidden: string[] } | null): Kpi[] {
  if (!prefs) return all.filter(k => !k.optional)
  const rank = (l: string) => { const i = prefs.order.indexOf(l); return i < 0 ? 999 : i }
  return all.filter(k => (prefs.order.includes(k.label) ? !prefs.hidden.includes(k.label) : !k.optional)).sort((a, b) => rank(a.label) - rank(b.label))
}

function CustomizeKpis({ all }: { all: Kpi[] }) {
  const prefs = useKpiPrefs()
  const labels = all.map(k => k.label)
  const order = prefs ? [...prefs.order.filter(l => labels.includes(l)), ...labels.filter(l => !prefs.order.includes(l))] : labels
  const isShown = (l: string) => (prefs && prefs.order.includes(l) ? !prefs.hidden.includes(l) : !all.find(k => k.label === l)?.optional)
  const commit = (nextOrder: string[], shown: Set<string>) => saveKpiPrefs(nextOrder, nextOrder.filter(l => !shown.has(l)))
  const shownSet = () => new Set(order.filter(isShown))
  const move = (i: number, d: number) => { const next = [...order]; const j = i + d; if (j < 0 || j >= next.length) return; [next[i], next[j]] = [next[j], next[i]]; commit(next, shownSet()) }
  const toggle = (l: string, on: boolean) => { const s = shownSet(); if (on) s.add(l); else s.delete(l); commit(order, s) }
  const [open, setOpen] = React.useState(false)
  const [tipOpen, setTipOpen] = React.useState(false)
  return (
    <Popover open={open} onOpenChange={o => { setOpen(o); setTipOpen(false) }}>
      <Tooltip open={tipOpen && !open} onOpenChange={(o, details) => setTipOpen(o && details?.reason !== "trigger-focus")}>
        <TooltipTrigger render={<PopoverTrigger render={<Button variant="ghost" size="icon-sm" className="absolute bottom-1 right-1 z-10" aria-label="Customize KPIs" />} />}>
          <SlidersHorizontal />
        </TooltipTrigger>
        <TooltipContent>Customize KPIs</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-72" finalFocus={type => type === "keyboard"}>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-foreground">Choose KPIs</p>
          <ul className="flex flex-col gap-1">
            {order.map((l, i) => (
              <li key={l} className="flex items-center gap-2">
                <Checkbox checked={isShown(l)} onCheckedChange={c => toggle(l, Boolean(c))} aria-label={`Show ${l}`} />
                <span className="flex-1 text-sm text-foreground">{l}</span>
                <Button variant="ghost" size="icon-xs" aria-label={`Move ${l} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                <Button variant="ghost" size="icon-xs" aria-label={`Move ${l} down`} disabled={i === order.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
              </li>
            ))}
          </ul>
          <Button variant="outline" size="sm" onClick={resetKpiPrefs}>Reset to default</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

const KpiBar = ({ kpis: allKpis, className, customizable }: KpiBarProps) => {
  const prefs = useKpiPrefs()
  const kpis = customizable ? applyPrefs(allKpis, prefs) : allKpis
  return (
  <Card className={cn("relative gap-0 py-0", className)}>
    {customizable && <CustomizeKpis all={allKpis} />}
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
}

export { KpiBar }
export type { KpiBarProps }
