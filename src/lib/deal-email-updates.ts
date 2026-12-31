import * as React from "react"

// Field updates accepted from a forwarded email. Deals are static sample data, so accepted values are kept here
// and read back by anything that wants to show the latest terms or an activity note for a deal.
export type EmailField = "rent" | "sf" | "term" | "freeRent" | "ti"
export const EMAIL_FIELD_LABEL: Record<EmailField, string> = {
  rent: "Rent ($/sf/yr)", sf: "Size (sf)", term: "Term (months)", freeRent: "Free rent (months)", ti: "TI allowance ($/sf)",
}

export interface DealEmailUpdate {
  id: string
  dealId: string
  appliedAt: string
  subject: string
  changes: { field: EmailField; from: string; to: number }[]
}

const KEY = "vts-deal-email-updates"
let items: DealEmailUpdate[] = (() => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") } catch { return [] }
})()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export function applyEmailUpdate(u: Omit<DealEmailUpdate, "id" | "appliedAt">) {
  items = [{ ...u, id: `eu-${Date.now()}`, appliedAt: new Date().toISOString() }, ...items]
  try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}
export const useDealEmailUpdates = () => React.useSyncExternalStore(subscribe, () => items)

/** Latest accepted value for each field of a deal, newest update winning. */
export function latestEmailValues(updates: DealEmailUpdate[], dealId: string): Partial<Record<EmailField, number>> {
  const out: Partial<Record<EmailField, number>> = {}
  for (const u of [...updates].reverse()) {
    if (u.dealId !== dealId) continue
    for (const c of u.changes) out[c.field] = c.to
  }
  return out
}
