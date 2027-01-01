// Saved views for the deals list: the filters and keyword, kept in this browser.
import * as React from "react"

export type DealDateRange = { preset: string; from?: string; to?: string }
export type DealView = { id: string; name: string; filters: Record<string, string[]>; search: string; dateRanges?: Record<string, DealDateRange>; isDefault?: boolean }

const KEY = "vts-deal-views"
const load = (): DealView[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v : [] } catch { return [] } }

let views: DealView[] = load()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const save = (next: DealView[]) => {
  views = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}

export const useDealViews = () => React.useSyncExternalStore(subscribe, () => views)

export function createDealView(name: string, filters: Record<string, string[]>, search: string, dateRanges: Record<string, DealDateRange> = {}): string {
  const id = `v${Date.now()}`
  save([...views, { id, name: name.trim() || "Untitled view", filters, search, dateRanges }])
  return id
}
export const renameDealView = (id: string, name: string) => save(views.map(v => (v.id === id ? { ...v, name } : v)))
export const deleteDealView = (id: string) => save(views.filter(v => v.id !== id))
export const setDefaultDealView = (id: string) => save(views.map(v => ({ ...v, isDefault: v.id === id ? !v.isDefault : false })))
