import { Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CARD_METRICS, MAX_CARD_METRICS, resetCardMetrics, toggleCardMetric, useCardMetrics } from "@/lib/card-metrics"

// Cog beside the filters. Chooses which metrics each asset card shows, up to four.
export function CardMetricsMenu() {
  const chosen = useCardMetrics()
  const full = chosen.length >= MAX_CARD_METRICS
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" size="icon" className="h-8 w-8" aria-label="Choose card metrics" />}>
        <Settings className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">Card metrics</p>
            <p className="text-xs text-muted-foreground tabular-nums">{chosen.length} of {MAX_CARD_METRICS} chosen</p>
          </div>
          <p className="text-xs text-muted-foreground">Pick up to four to show on each asset card.</p>
          <ul className="flex flex-col gap-1.5">
            {CARD_METRICS.map(m => {
              const on = chosen.includes(m.id)
              const blocked = (!on && full) || (on && chosen.length === 1)
              return (
                <li key={m.id} className="flex items-center gap-2">
                  <Checkbox id={`card-metric-${m.id}`} checked={on} disabled={blocked} onCheckedChange={c => toggleCardMetric(m.id, Boolean(c))} />
                  <Label htmlFor={`card-metric-${m.id}`} className="font-normal">{m.label}</Label>
                </li>
              )
            })}
          </ul>
          {full && <p className="text-xs text-muted-foreground">Uncheck one to choose another.</p>}
          <Button variant="outline" size="sm" onClick={resetCardMetrics}>Reset to default</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
