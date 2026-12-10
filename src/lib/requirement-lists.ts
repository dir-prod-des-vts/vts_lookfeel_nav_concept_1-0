import * as React from "react"

export interface RequirementList {
  id: string
  name: string
  members: string[]
}

export const INITIAL_LISTS: RequirementList[] = [
  { id: "l1", name: "Tech expansions", members: ["Enrique Sacasa", "Priya Nair"] },
  { id: "l2", name: "Financial and legal", members: ["Marcus Hale", "Dana Okafor", "Enrique Sacasa"] },
  { id: "l3", name: "Watch list", members: ["Enrique Sacasa"] },
]

// Requirement lists are shared by the requirements page and the requirement form.
let lists: RequirementList[] = INITIAL_LISTS
const listeners = new Set<() => void>()

function subscribe(l: () => void) {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

export function setRequirementLists(next: RequirementList[] | ((prev: RequirementList[]) => RequirementList[])) {
  lists = typeof next === "function" ? next(lists) : next
  listeners.forEach(l => l())
}

export function useRequirementLists() {
  return React.useSyncExternalStore(subscribe, () => lists)
}
