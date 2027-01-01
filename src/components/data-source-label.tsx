import { cn } from "@/lib/utils"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export type DataSource = "VTS entry" | "Lease abstract" | "ERP feed"

// Small muted caption saying where a figure came from and when it was last updated. The source and date must come
// from the data. When either is missing it says so instead of guessing. Dates are MM/DD/YYYY.
export function DataSourceLabel({ source, updated, className }: { source?: DataSource | null; updated?: string | null; className?: string }) {
  const text = source
    ? `Source: ${source}${updated ? ` - updated ${updated}` : ""}`
    : "Source not recorded"
  const hint = source
    ? `This data comes from ${source}${updated ? `, last updated ${updated}` : ", with no update date recorded"}.`
    : "No source or update date is stored with this data."
  return (
    <Tooltip>
      <TooltipTrigger render={<p className={cn("w-fit cursor-default text-xs text-muted-foreground", className)} />}>{text}</TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  )
}

// Latest of a list of dates, as MM/DD/YYYY. Accepts MM/DD/YYYY, MM/DD/YY and YYYY-MM-DD. Returns null when none parse,
// so the label says no date was recorded instead of guessing.
export function latestUpdate(dates: (string | null | undefined)[]): string | null {
  let best: Date | null = null
  for (const raw of dates) {
    if (!raw) continue
    let d: Date | null = null
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw)
    const us = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(raw)
    if (iso) d = new Date(+iso[1], +iso[2] - 1, +iso[3])
    else if (us) d = new Date(us[3].length === 2 ? 2000 + +us[3] : +us[3], +us[1] - 1, +us[2])
    if (d && !Number.isNaN(d.getTime()) && (!best || d > best)) best = d
  }
  if (!best) return null
  const p2 = (n: number) => String(n).padStart(2, "0")
  return `${p2(best.getMonth() + 1)}/${p2(best.getDate())}/${best.getFullYear()}`
}

// One record's provenance: when it last changed and, only when the data records one, where it came from.
// Unlike the old list captions this sits on a single record's page, so the date is that record's own.
export function RecordProvenance({ updated, source, className }: { updated?: string | null; source?: string | null; className?: string }) {
  const date = latestUpdate([updated])
  if (!date && !source) return null
  const parts = [date ? `Last updated ${date}` : null, source ? `Source: ${source}` : null].filter(Boolean)
  return <p className={cn("w-fit text-xs text-muted-foreground", className)}>{parts.join(" · ")}</p>
}
