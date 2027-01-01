// Per-user state of the deals list, kept in this browser: stars, reminders, terms, activity notes, privacy mode and table settings.
import * as React from "react"

function createStore<T>(key: string, initial: T) {
  const load = (): T => {
    try {
      const raw = localStorage.getItem(key)
      return raw === null ? initial : (JSON.parse(raw) as T)
    } catch { return initial }
  }
  let value = load()
  const listeners = new Set<() => void>()
  const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
  return {
    get: () => value,
    set(next: T | ((prev: T) => T)) {
      value = typeof next === "function" ? (next as (prev: T) => T)(value) : next
      try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage unavailable */ }
      listeners.forEach(l => l())
    },
    use: () => React.useSyncExternalStore(subscribe, () => value),
  }
}

// ── Starred deals ──────────────────────────────────────────────────────────────

const starredStore = createStore<string[]>("vts-deals-starred", [])
export const useStarredDeals = starredStore.use
export const toggleStarredDeal = (id: string) => starredStore.set(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))

// ── Reminders ──────────────────────────────────────────────────────────────────

export interface DealReminder { id: string; title: string; date: string; note: string }

const remindersStore = createStore<Record<string, DealReminder[]>>("vts-deals-reminders", {})
export const useDealReminders = remindersStore.use
export function addDealReminder(dealId: string, r: Omit<DealReminder, "id">) {
  remindersStore.set(prev => ({
    ...prev,
    [dealId]: [...(prev[dealId] ?? []), { ...r, id: `rem-${Date.now()}-${Math.floor(Math.random() * 1000)}` }].sort((a, b) => a.date.localeCompare(b.date)),
  }))
}
export function removeDealReminder(dealId: string, id: string) {
  remindersStore.set(prev => ({ ...prev, [dealId]: (prev[dealId] ?? []).filter(r => r.id !== id) }))
}

// ── Deal terms ─────────────────────────────────────────────────────────────────

export interface DealTerm {
  id: string
  /** Date the terms were entered, YYYY-MM-DD. */
  entered: string
  /** Commencement date, YYYY-MM-DD, or empty. */
  commencement: string
  sf: number
  /** Base rent, $/sf/yr. Zero means not set. */
  baseRent: number
  freeRentMonths: number
  /** Annual escalation, percent. */
  escalation: number
  termMonths: number
  /** Tenant improvement allowance, $/sf. Zero means none. */
  ti: number
}

const termsStore = createStore<Record<string, DealTerm[]>>("vts-deals-terms", {})
export const useDealTerms = termsStore.use
export function saveDealTerms(dealId: string, next: DealTerm[]) {
  termsStore.set(prev => ({ ...prev, [dealId]: next }))
}

// ── Activity ───────────────────────────────────────────────────────────────────

export interface DealActivityEntry { message: string; name: string; timestamp: string; at?: number }

const activityStore = createStore<Record<string, DealActivityEntry[]>>("vts-deals-activity", {})
export const useDealActivity = activityStore.use
export function addDealActivity(dealId: string, message: string) {
  activityStore.set(prev => ({
    ...prev,
    [dealId]: [{ message, name: "You", timestamp: "Just now", at: Date.now() }, ...(prev[dealId] ?? [])],
  }))
}

// ── Privacy mode ───────────────────────────────────────────────────────────────

const privacyStore = createStore<boolean>("vts-deals-privacy-mode", false)
export const usePrivacyMode = privacyStore.use
export const setPrivacyMode = (on: boolean) => privacyStore.set(on)

// ── Table settings ─────────────────────────────────────────────────────────────

export interface DealsTablePrefs {
  /** Column ids mapped to visibility. Missing ids use the table default. */
  columnVisibility: Record<string, boolean>
  pageSize: number
  rentKey: string
}

const prefsStore = createStore<DealsTablePrefs>("vts-deals-table-prefs", { columnVisibility: {}, pageSize: 25, rentKey: "" })
export const useDealsTablePrefs = prefsStore.use
export const getDealsTablePrefs = prefsStore.get
export const updateDealsTablePrefs = (patch: Partial<DealsTablePrefs>) => prefsStore.set(prev => ({ ...prev, ...patch }))
