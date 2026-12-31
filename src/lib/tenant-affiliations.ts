import * as React from "react"

// Parent company and relationship edits for a tenant, shared across the tenant profile.
export interface Affiliation { parent: string; relationship: string }

let affiliations: Record<string, Affiliation> = {}
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export function setAffiliation(tenant: string, a: Affiliation) {
  affiliations = { ...affiliations, [tenant]: a }
  listeners.forEach(l => l())
}

export function useAffiliation(tenant: string) {
  return React.useSyncExternalStore(subscribe, () => affiliations[tenant] ?? null)
}
