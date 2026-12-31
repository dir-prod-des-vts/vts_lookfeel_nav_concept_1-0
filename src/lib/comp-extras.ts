import * as React from "react"

// Comp sets (named groups such as a submarket or a competitive set) and who can see each comp. Kept in this browser.

export type CompVisibility = "organization" | "shared"
export const COMP_VISIBILITY_LABEL: Record<CompVisibility, string> = {
  organization: "Organization only",
  shared: "Shared with other organizations",
}
export const COMP_VISIBILITY_OPTIONS = Object.values(COMP_VISIBILITY_LABEL)
export const visibilityFromLabel = (label: string | undefined): CompVisibility => (label === COMP_VISIBILITY_LABEL.shared ? "shared" : "organization")

export const COMP_PRIVACY_STATEMENT =
  "Comps you add are visible to your organization only. Set a comp to shared and other organizations can see it without your name on it."

export interface CompSet { id: string; name: string }
interface State { sets: CompSet[]; membership: Record<string, string[]>; visibility: Record<string, CompVisibility> }

const KEY = "vts-comp-extras"
let current: State = (() => {
  try { return { sets: [], membership: {}, visibility: {}, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") } } catch { return { sets: [], membership: {}, visibility: {} } }
})()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
function update(next: State) {
  current = next
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}

/** Adds a set. Returns the existing set when the name is already taken (ignoring case). */
export function addCompSet(name: string): CompSet | null {
  const n = name.trim()
  if (!n) return null
  const existing = current.sets.find(s => s.name.toLowerCase() === n.toLowerCase())
  if (existing) return existing
  const set = { id: `set-${Date.now()}-${current.sets.length}`, name: n }
  update({ ...current, sets: [...current.sets, set] })
  return set
}

export function removeCompSet(id: string) {
  update({
    ...current, sets: current.sets.filter(s => s.id !== id),
    membership: Object.fromEntries(Object.entries(current.membership).map(([c, ids]) => [c, ids.filter(x => x !== id)])),
  })
}

export function assignComps(compIds: string[], setId: string, member: boolean) {
  const membership = { ...current.membership }
  for (const c of compIds) {
    const ids = (membership[c] ?? []).filter(x => x !== setId)
    membership[c] = member ? [...ids, setId] : ids
  }
  update({ ...current, membership })
}

export function setCompSets(compId: string, setIds: string[]) { update({ ...current, membership: { ...current.membership, [compId]: setIds } }) }
export function setCompVisibility(compIds: string[], v: CompVisibility) {
  update({ ...current, visibility: { ...current.visibility, ...Object.fromEntries(compIds.map(c => [c, v])) } })
}

export const useCompExtras = () => {
  const s = React.useSyncExternalStore(subscribe, () => current)
  return {
    ...s,
    visibilityOf: (id: string): CompVisibility => s.visibility[id] ?? "organization",
    setNamesOf: (id: string) => (s.membership[id] ?? []).map(x => s.sets.find(set => set.id === x)?.name).filter((n): n is string => Boolean(n)),
  }
}
export type CompExtras = ReturnType<typeof useCompExtras>
