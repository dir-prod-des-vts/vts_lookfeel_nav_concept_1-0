import * as React from "react"

// The brokerage firm on each deal. Entered by the team and saved in the browser, so activity can be grouped by firm.
const KEY = "vts-deal-firms"
let firms: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") } catch { return {} } })()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export function setDealFirm(dealId: string, firm: string) {
  const next = { ...firms }
  if (firm.trim()) next[dealId] = firm.trim(); else delete next[dealId]
  firms = next
  try { localStorage.setItem(KEY, JSON.stringify(firms)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}
export const getDealFirm = (dealId: string) => firms[dealId] ?? ""
export const useDealFirms = () => React.useSyncExternalStore(subscribe, () => firms)
