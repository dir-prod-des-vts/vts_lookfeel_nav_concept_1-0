import * as React from "react"

// Small per-deal state saved in the browser, so deal profile edits survive a reload. Each value lives under
// vts-dp-<key>-<dealId>. Pass a module level constant as the fallback so the snapshot stays stable.
const PREFIX = "vts-dp-"
const cache = new Map<string, unknown>()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const storageKey = (dealId: string, key: string) => `${PREFIX}${key}-${dealId}`

function read<T>(dealId: string, key: string, fallback: T): T {
  const k = storageKey(dealId, key)
  if (cache.has(k)) return cache.get(k) as T
  let v = fallback
  try {
    const raw = localStorage.getItem(k)
    if (raw !== null) v = JSON.parse(raw) as T
  } catch { v = fallback }
  cache.set(k, v)
  return v
}

export function getDealState<T>(dealId: string, key: string, fallback: T): T { return read(dealId, key, fallback) }

export function setDealState<T>(dealId: string, key: string, value: T) {
  const k = storageKey(dealId, key)
  cache.set(k, value)
  try { localStorage.setItem(k, JSON.stringify(value)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}

export function useDealState<T>(dealId: string, key: string, fallback: T) {
  const value = React.useSyncExternalStore(subscribe, () => read(dealId, key, fallback))
  const set = React.useCallback((next: T | ((prev: T) => T)) => {
    const prev = read(dealId, key, fallback)
    setDealState(dealId, key, typeof next === "function" ? (next as (p: T) => T)(prev) : next)
  }, [dealId, key, fallback])
  return [value, set] as const
}

/** Prototype wide settings, kept under a shared id. */
export const GLOBAL_ID = "global"

// People who can be assigned work and @mentioned on a deal. Taken from the names already on deal updates.
export const TEAM = ["Alicia Ramos", "Camille Ortiz", "Derek Pruitt", "Hannah Voss", "Jordan Ellis", "Marcus Webb", "Priya Nair", "Reggie Cole", "Ricardo Salas", "Tom Reilly"]
export const ME = "You"

export const todayLabel = () => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
export const newId = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
