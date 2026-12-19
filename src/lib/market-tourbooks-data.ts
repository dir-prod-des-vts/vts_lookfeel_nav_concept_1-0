// Page-specific mock data for the Market tourbooks page: analytics series and sharing details.
// Tourbooks and listings themselves come from market-data.ts.
import type { MarketTourbook } from "@/lib/market-data"

export interface TourbookDailyViews {
  day: string
  views: number
}

export interface TourbookAnalytics {
  views: number
  uniqueViewers: number
  avgMinutes: number
  listingClicks: number
  inquiries: number
  daily: TourbookDailyViews[]
  /** Views per listing, by listing id. */
  perListing: { listingId: string; views: number; clicks: number }[]
}

const DAY_LABELS = ["Dec 5", "Dec 6", "Dec 7", "Dec 8", "Dec 9", "Dec 10", "Dec 11", "Dec 12", "Dec 13", "Dec 14", "Dec 15", "Dec 16", "Dec 17", "Dec 18"]
const DAY_WEIGHTS = [0, 1, 2, 1, 3, 5, 4, 2, 1, 6, 4, 3, 5, 4]

/** Deterministic analytics derived from a tourbook, so the same tourbook always shows the same numbers. */
export function getTourbookAnalytics(tourbook: MarketTourbook): TourbookAnalytics {
  const total = tourbook.views
  const weightSum = DAY_WEIGHTS.reduce((a, b) => a + b, 0)
  const daily = DAY_LABELS.map((day, i) => ({ day, views: Math.round((total * DAY_WEIGHTS[i]) / weightSum) }))
  const perListing = tourbook.listingIds.map((listingId, i) => ({
    listingId,
    views: Math.max(0, Math.round(total / (i + 1.5))),
    clicks: Math.max(0, Math.round(total / (i + 3))),
  }))
  return {
    views: total,
    uniqueViewers: Math.round(total * 0.6),
    avgMinutes: total === 0 ? 0 : 3 + (total % 4),
    listingClicks: perListing.reduce((a, p) => a + p.clicks, 0),
    inquiries: Math.round(total / 15),
    daily,
    perListing,
  }
}

export const TOURBOOK_ACCENTS = [
  { id: "chart-1", label: "Blue" },
  { id: "chart-2", label: "Green" },
  { id: "chart-3", label: "Amber" },
  { id: "chart-4", label: "Purple" },
  { id: "chart-5", label: "Rose" },
] as const

export const tourbookShareUrl = (id: string) => `https://marketplace.vts.example/tourbooks/${id}`
