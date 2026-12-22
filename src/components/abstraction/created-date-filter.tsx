import * as React from "react"
import { CalendarDays, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { FieldLegend, FieldSet } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { DateField } from "@/components/date-field"
import { ALL_TIME, DATE_RANGE_OPTIONS, resolveDateRange, type DateRange, type DateRangePreset } from "@/data/abstraction"

// "Created date" range for the Abstraction page: presets as a radio list plus a custom start and end.
// Values are YYYY-MM-DD strings. The state is owned by the page.

const toDate = (ymd?: string) => {
  const m = ymd && /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}
const toYmd = (d: Date | undefined) =>
  d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : undefined

export interface CreatedDateFilterProps extends Omit<React.ComponentProps<typeof Button>, "value" | "onChange"> {
  value: DateRange
  onChange: (range: DateRange) => void
}

export function CreatedDateFilter({ value, onChange, className, ...props }: CreatedDateFilterProps) {
  const active = value.preset !== "all_time"
  const label = DATE_RANGE_OPTIONS.find(o => o.value === value.preset)?.label ?? "All time"
  const { start, end } = resolveDateRange(value)
  const startDate = toDate(value.start)
  const endDate = toDate(value.end)
  const reversed = value.preset === "custom" && startDate && endDate && startDate > endDate
  return (
    <Popover>
      <PopoverTrigger
        render={<Button variant="outline" aria-label={`Created date, ${label}`} className={cn("whitespace-nowrap", active && "border-primary bg-primary/10 text-primary", className)} {...props} />}
      >
        <CalendarDays data-icon="inline-start" />
        Created date{active ? `: ${label}` : ""}
        <ChevronDown data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-3">
        <FieldSet className="gap-2">
          <FieldLegend className="mb-1">Created date</FieldLegend>
          <RadioGroup
            value={value.preset}
            onValueChange={v => {
              const preset = v as DateRangePreset
              onChange(preset === "custom" ? { preset, start: start ?? value.start, end: end ?? value.end } : preset === "all_time" ? ALL_TIME : { preset })
            }}
          >
            {DATE_RANGE_OPTIONS.map(o => (
              <div key={o.value} className="flex items-center gap-2">
                <RadioGroupItem id={`created-date-${o.value}`} value={o.value} />
                <Label htmlFor={`created-date-${o.value}`} className="font-normal">{o.label}</Label>
              </div>
            ))}
          </RadioGroup>
        </FieldSet>
        {value.preset === "custom" && (
          <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="created-date-start" className="text-xs text-muted-foreground">Start date</Label>
              <DateField id="created-date-start" label="Start date" value={startDate} onChange={d => onChange({ ...value, start: toYmd(d) })} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="created-date-end" className="text-xs text-muted-foreground">End date</Label>
              <DateField id="created-date-end" label="End date" value={endDate} onChange={d => onChange({ ...value, end: toYmd(d) })} />
            </div>
            {reversed && <p role="alert" className="text-xs text-destructive">The start date is after the end date, so no tasks match.</p>}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
