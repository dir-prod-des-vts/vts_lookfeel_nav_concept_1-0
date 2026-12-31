import * as React from "react"
import type { Lease } from "@/components/leases-page"

// Shared state for the add lease form, so the leases table, the space profile and the spaces table can all open it
// and the leases table lists the result.
export interface AddLeasePrefill { asset?: string; space?: string }

let formOpen = false
let prefill: AddLeasePrefill = {}
let added: Lease[] = []
let editing: Lease | null = null
let edits: Record<string, Lease> = {}
let removed: string[] = []
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach(l => l())
}
function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

export function setAddLeaseOpen(open: boolean, next: AddLeasePrefill = {}) {
  formOpen = open
  if (open) prefill = next
  emit()
}

export function addLease(lease: Lease) {
  added = [lease, ...added]
  emit()
}

export function useAddLeaseOpen() {
  return React.useSyncExternalStore(subscribe, () => formOpen)
}

export function useAddLeasePrefill() {
  return React.useSyncExternalStore(subscribe, () => prefill)
}

export function useAddedLeases() {
  return React.useSyncExternalStore(subscribe, () => added)
}

/** Opens the form for an existing lease. */
export function openEditLease(lease: Lease | null) {
  editing = lease
  emit()
}

export function saveLeaseEdit(lease: Lease) {
  edits = { ...edits, [lease.id]: lease }
  added = added.map(l => (l.id === lease.id ? lease : l))
  emit()
}

export function removeLease(id: string) {
  removed = [...removed, id]
  emit()
}

export function useEditingLease() {
  return React.useSyncExternalStore(subscribe, () => editing)
}

export function useLeaseEdits() {
  return React.useSyncExternalStore(subscribe, () => edits)
}

export function useRemovedLeases() {
  return React.useSyncExternalStore(subscribe, () => removed)
}
