import * as React from "react"

// Which KPI tiles show and in what order. Saved in the browser.
const KEY = "vts-kpi-prefs"
type Prefs = { order: string[]; hidden: string[] } | null
let prefs: Prefs = (() => { try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null } catch { return null } })()
const listeners = new Set<() => void>()

function save(next: Prefs) {
  prefs = next
  try { if (next) localStorage.setItem(KEY, JSON.stringify(next)); else localStorage.removeItem(KEY) } catch { /* ignore */ }
  listeners.forEach(l => l())
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
export const useKpiPrefs = () => React.useSyncExternalStore(subscribe, () => prefs)
export const resetKpiPrefs = () => save(null)
export const saveKpiPrefs = (order: string[], hidden: string[]) => save({ order, hidden })
