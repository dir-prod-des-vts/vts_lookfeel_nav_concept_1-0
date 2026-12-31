import * as React from "react"
import { TENANT_INDUSTRY } from "@/lib/tenant-meta"

// Shared state for the add tenant form. A new tenant has no leases yet, so the tenants table lists it with empty figures.
export interface AddedTenant { name: string; industry: string }

let formOpen = false
let added: AddedTenant[] = []
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach(l => l())
}
function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

export function setAddTenantOpen(open: boolean) {
  formOpen = open
  emit()
}

export function addTenant(tenant: AddedTenant) {
  TENANT_INDUSTRY[tenant.name] = tenant.industry
  added = [tenant, ...added]
  emit()
}

export function useAddTenantOpen() {
  return React.useSyncExternalStore(subscribe, () => formOpen)
}

export function useAddedTenants() {
  return React.useSyncExternalStore(subscribe, () => added)
}
