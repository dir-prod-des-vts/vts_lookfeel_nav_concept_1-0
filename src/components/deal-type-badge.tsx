import { Badge, type BadgeTone } from "@/components/ui/badge"

/** One tone per kind of deal, everywhere a deal type shows as a tag. Renewal and expansion match the Options and rights page. */
export function dealTypeTone(dealType: string): BadgeTone {
  const type = dealType.toLowerCase()
  if (type.includes("renewal")) return "info"
  if (type.includes("expansion")) return "success"
  if (type.startsWith("new")) return "fuchsia"
  return "neutral"
}

export function DealTypeBadge({ dealType, className }: { dealType: string; className?: string }) {
  return <Badge variant={dealTypeTone(dealType)} className={className}>{dealType}</Badge>
}
