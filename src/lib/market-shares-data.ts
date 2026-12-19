// Page-specific helpers for the My shares page: engagement breakdowns per building and listing.
import { getListing, getBuilding, type MarketShare } from "@/lib/market-data"

export type EngagementMetric = "views" | "virtualTourPlays" | "saves" | "marketplaceShares"

export interface EngagementBuildingBreakdown {
  buildingId: string
  buildingName: string
  total: number
  listings: { listingId: string; suite: string; count: number }[]
}

/** Splits a metric total across the shared listings, the first listings taking any remainder. Only counts above zero are kept. */
export function engagementBreakdown(share: MarketShare, metric: EngagementMetric): EngagementBuildingBreakdown[] {
  const ids = share.buildings.filter(b => b.listed).flatMap(b => b.listingIds)
  const total = share.engagement[metric]
  if (!ids.length || total <= 0) return []
  const base = Math.floor(total / ids.length)
  const extra = total % ids.length
  const countOf = new Map(ids.map((id, i) => [id, base + (i < extra ? 1 : 0)]))
  return share.buildings
    .filter(b => b.listed)
    .map(b => {
      const listings = b.listingIds
        .map(id => ({ listingId: id, suite: getListing(id)?.suite ?? id, count: countOf.get(id) ?? 0 }))
        .filter(l => l.count > 0)
      return {
        buildingId: b.buildingId,
        buildingName: getBuilding(b.buildingId)?.name ?? b.buildingId,
        total: listings.reduce((sum, l) => sum + l.count, 0),
        listings,
      }
    })
    .filter(b => b.total > 0)
}
