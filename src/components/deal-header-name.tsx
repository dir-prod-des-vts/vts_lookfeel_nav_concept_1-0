import * as React from "react"
import { Star } from "lucide-react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useDealLifecycle } from "@/components/deal-profile-lifecycle"
import { dealLead, useDealMeta } from "@/lib/deal-meta"
import type { Deal } from "@/components/deals-page"

// The deal's name and status for the page header. Kept in a small file of its own so the app shell can import it
// without pulling in the whole deal profile.

/** The deal's name in the page header: the tenant, or "Undisclosed" under deal privacy. */
export function DealHeaderName({ deal }: { deal: Deal }) {
  const [meta] = useDealMeta(deal.id)
  return <span className={cn(meta.undisclosed && "text-muted-foreground")}>{meta.undisclosed ? "Undisclosed" : deal.tenant}</span>
}

/** The favorite star, right after the deal type in the page header. */
export function DealFavoriteStar({ deal }: { deal: Deal }) {
  const [meta, patch] = useDealMeta(deal.id)
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="ghost" size="icon-sm" className="ms-1 align-middle" aria-pressed={Boolean(meta.favorite)} aria-label={meta.favorite ? "Remove from favorites" : "Add to favorites"} onClick={() => patch({ favorite: !meta.favorite })} />}>
        <Star className={cn(meta.favorite && "fill-warning text-warning")} />
      </TooltipTrigger>
      <TooltipContent>{meta.favorite ? "Remove from favorites" : "Add to favorites"}</TooltipContent>
    </Tooltip>
  )
}

// Loaded on demand: the standardized tenant lookup reads the deals and leases lists, which the app shell must not load first.
const Standardized = React.lazy(() => import("@/components/deal-standardized-tenant").then(m => ({ default: m.DealStandardizedTenant })))

/** Asks the open deal profile to show its edit form at a field. */
export const EDIT_DEAL_EVENT = "vts:edit-deal"

/** The line under the name: status badges first, then the deal lead. */
export function DealHeaderAddress({ deal }: { deal: Deal }) {
  const [meta] = useDealMeta(deal.id)
  const [life] = useDealLifecycle(deal.id)
  const lead = dealLead(deal, meta)
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {meta.undisclosed && <Badge variant="neutral">Deal privacy on</Badge>}
      {life.dead && <Badge variant="destructive">Dead</Badge>}
      {!meta.undisclosed && <React.Suspense fallback={null}><Standardized deal={deal} /></React.Suspense>}
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        Deal lead
        <Button variant="link" size="xs" aria-label="Edit deal lead in the deal form" className="h-auto p-0 text-sm font-medium"
          onClick={() => window.dispatchEvent(new CustomEvent(EDIT_DEAL_EVENT, { detail: { dealId: deal.id, focusId: "leads" } }))}>
          {lead || "Assign"}
        </Button>
      </span>
    </span>
  )
}
