import * as React from "react"

// Exclusive uses, covenants and fund restrictions that limit what can be leased. Entered by the team and saved in the browser.
export type RestrictionType = "Exclusive use" | "Restrictive covenant" | "Fund or lender restriction"
export const RESTRICTION_TYPES: RestrictionType[] = ["Exclusive use", "Restrictive covenant", "Fund or lender restriction"]

export interface Restriction {
  id: string
  type: RestrictionType
  asset: string
  /** Suite the restriction applies to. Empty means the whole asset. */
  suite: string
  holder: string
  description: string
}

const KEY = "vts-restrictions"
let items: Restriction[] = (() => { try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : [] } catch { return [] } })()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const emit = () => { try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* storage unavailable */ } listeners.forEach(l => l()) }

export const useRestrictions = () => React.useSyncExternalStore(subscribe, () => items)
export const getRestrictions = () => items
export function addRestriction(r: Omit<Restriction, "id">) { items = [...items, { ...r, id: `rs-${Date.now().toString(36)}-${items.length}` }]; emit() }
export function removeRestriction(id: string) { items = items.filter(r => r.id !== id); emit() }

/** Restrictions that apply to a space: those on its suite and those on the whole asset. */
export const restrictionsFor = (all: Restriction[], asset: string, suite?: string) =>
  all.filter(r => r.asset === asset && (!r.suite || !suite || r.suite === suite))
