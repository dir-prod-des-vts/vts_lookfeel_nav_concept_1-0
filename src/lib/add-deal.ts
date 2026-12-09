import * as React from "react"
import type { Deal } from "@/components/deals-page"

// Shared state for the add deal form, so any page can open it and the deals page lists the result.
let formOpen = false
let added: Deal[] = []
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach(l => l())
}
function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

export function setAddDealOpen(open: boolean) {
  formOpen = open
  emit()
}

export function addDeal(deal: Deal) {
  added = [deal, ...added]
  emit()
}

export function useAddDealOpen() {
  return React.useSyncExternalStore(subscribe, () => formOpen)
}

export function useAddedDeals() {
  return React.useSyncExternalStore(subscribe, () => added)
}
