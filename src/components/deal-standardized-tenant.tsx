import { Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { standardizedFor } from "@/components/tenant-relationship"
import { openTenant } from "@/lib/route-state"
import type { Deal } from "@/components/deals-page"

const STANDARDIZED_TIP = "Standardized tenant. VTS has linked this deal to a standardized tenant. This linking lets you view other deals or leases with this tenant in this portfolio. Contact your admin with any issues or questions."

/** The deal's standardized tenant for the page header: a link to its profile with an info tip. Loaded on demand (see deal-header-name). */
export function DealStandardizedTenant({ deal }: { deal: Deal }) {
  const name = standardizedFor(deal.tenant)
  if (!name || name.trim().toLowerCase() === deal.tenant.trim().toLowerCase()) return null
  return (
    <span className="inline-flex items-center gap-1">
      <Button variant="link" size="sm" className="h-auto p-0 text-sm font-medium" onClick={() => openTenant(name)}>{name}</Button>
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex" />}><Info className="size-3.5 text-muted-foreground" aria-label="About the standardized tenant" /></TooltipTrigger>
        <TooltipContent className="max-w-64">{STANDARDIZED_TIP}</TooltipContent>
      </Tooltip>
      <span aria-hidden className="text-muted-foreground">·</span>
    </span>
  )
}
