import * as React from "react"
import { type ExtractedBudget } from "@/lib/budget-import"

// Budget versions: each budget can hold an Original and Reforecast versions, each added from an uploaded file.

export type BudgetVersionKind = "Original" | "Reforecast"

export interface BudgetVersion {
  id: string
  kind: BudgetVersionKind
  /** Name shown in the version list. */
  name: string
  fileName: string
  fileType: string
  /** MM/DD/YYYY */
  addedOn: string
  /** Terms read from the file. Empty when the version is the budget as entered. */
  terms?: Pick<ExtractedBudget, "rentableArea" | "term" | "rent" | "escalation" | "freeRent" | "ti" | "source">
}

const KEY = "vts-budget-versions"
let current: Record<string, BudgetVersion[]> = (() => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") } catch { return {} }
})()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const emit = () => {
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}

export const todayMDY = () => {
  const d = new Date()
  return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`
}

export function addBudgetVersion(budgetId: string, v: Omit<BudgetVersion, "id" | "addedOn"> & { addedOn?: string }) {
  const version: BudgetVersion = { ...v, id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, addedOn: v.addedOn ?? todayMDY() }
  current = { ...current, [budgetId]: [...(current[budgetId] ?? []), version] }
  emit()
  return version
}

export function removeBudgetVersion(budgetId: string, versionId: string) {
  current = { ...current, [budgetId]: (current[budgetId] ?? []).filter(v => v.id !== versionId) }
  emit()
}

const snapshot = () => current
export const useBudgetVersions = (budgetId: string) => {
  const all = React.useSyncExternalStore(subscribe, snapshot)
  return all[budgetId] ?? EMPTY
}
const EMPTY: BudgetVersion[] = []
