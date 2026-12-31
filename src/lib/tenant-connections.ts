import * as React from "react"

// Who knows whom: connections between a person on our team and a contact at a tenant, recorded by hand.
export interface ManualConnection {
  id: string
  tenant: string
  teamMember: string
  contact: string
  note: string
  createdAt: string
}

const KEY = "vts-tenant-connections"
let items: ManualConnection[] = (() => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") } catch { return [] }
})()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
function commit(next: ManualConnection[]) {
  items = next
  try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}

export function addConnection(c: Omit<ManualConnection, "id" | "createdAt">) {
  commit([{ ...c, id: `conn-${Date.now()}-${Math.floor(Math.random() * 1000)}`, createdAt: new Date().toISOString() }, ...items])
}
export function removeConnection(id: string) { commit(items.filter(c => c.id !== id)) }
export const useConnections = () => React.useSyncExternalStore(subscribe, () => items)

// Relationship owners per tenant, kept here so the Connections view can read what the Owners tab records.
export interface StoredOwner { name: string; leaseIds: string[] }
const OWNERS_KEY = "vts-tenant-owners"
let owners: Record<string, StoredOwner[]> = (() => {
  try { return JSON.parse(localStorage.getItem(OWNERS_KEY) ?? "{}") } catch { return {} }
})()
const ownerListeners = new Set<() => void>()
const subscribeOwners = (l: () => void) => { ownerListeners.add(l); return () => { ownerListeners.delete(l) } }
export function setTenantOwners(tenant: string, next: StoredOwner[]) {
  owners = { ...owners, [tenant]: next }
  try { localStorage.setItem(OWNERS_KEY, JSON.stringify(owners)) } catch { /* storage unavailable */ }
  ownerListeners.forEach(l => l())
}
const NONE: StoredOwner[] = []
export const useTenantOwners = (tenant: string) => React.useSyncExternalStore(subscribeOwners, () => owners[tenant] ?? NONE)
