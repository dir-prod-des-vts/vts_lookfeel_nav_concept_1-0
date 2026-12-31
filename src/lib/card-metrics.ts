import * as React from "react"

// Which metrics show on each asset card. Up to four, chosen from everything available. Saved in the browser.
export const MAX_CARD_METRICS = 4
export const CARD_METRICS = [
  { id: "vacant", label: "Vacant" },
  { id: "rollover", label: "Rollover, 12 mo" },
  { id: "deals", label: "Active deals" },
  { id: "post-loi", label: "Post-LOI" },
  { id: "rent", label: "In-place vs market rent" },
  { id: "forward-occ", label: "Forward occupancy" },
  { id: "rsf", label: "Total RSF" },
  { id: "walt", label: "WALT" },
] as const
export type CardMetricId = (typeof CARD_METRICS)[number]["id"]
export const DEFAULT_CARD_METRICS: CardMetricId[] = ["vacant", "rollover", "deals", "post-loi"]

const KEY = "vts-card-metrics"
const valid = (v: unknown): v is CardMetricId[] =>
  Array.isArray(v) && v.every(x => CARD_METRICS.some(m => m.id === x))

let current: CardMetricId[] = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null")
    return valid(raw) && raw.length > 0 ? raw.slice(0, MAX_CARD_METRICS) : DEFAULT_CARD_METRICS
  } catch { return DEFAULT_CARD_METRICS }
})()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

function save(next: CardMetricId[]) {
  current = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}
export const useCardMetrics = () => React.useSyncExternalStore(subscribe, () => current)
/** Turn a metric on or off. Turning one on is ignored when four are already chosen, and the last one cannot be removed. */
export function toggleCardMetric(id: CardMetricId, on: boolean) {
  if (on) { if (!current.includes(id) && current.length < MAX_CARD_METRICS) save([...current, id]) }
  else if (current.length > 1) save(current.filter(x => x !== id))
}
export const resetCardMetrics = () => save(DEFAULT_CARD_METRICS)
