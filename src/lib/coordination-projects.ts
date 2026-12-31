import * as React from "react"
import type { CoordinationProject } from "@/components/tenant-coordination"

// Tenant coordination projects by deal id, shared by the deal profile tab and the tenant coordination page.
let projects: Record<string, CoordinationProject> = {}
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export function setCoordinationProject(dealId: string, project: CoordinationProject | null) {
  if (project) projects = { ...projects, [dealId]: project }
  else { const { [dealId]: _removed, ...rest } = projects; projects = rest }
  emit()
}

export function useCoordinationProject(dealId: string) {
  return React.useSyncExternalStore(subscribe, () => projects[dealId] ?? null)
}

export function useCoordinationProjects() {
  return React.useSyncExternalStore(subscribe, () => projects)
}
