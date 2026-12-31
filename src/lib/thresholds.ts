import * as React from "react"
import { ASSET_ATTRS } from "@/lib/asset-attrs"

// Limits that decide when something is flagged. Teams can change them in prototype settings.
export interface Thresholds {
  staleStageDays: number; idleDealDays: number; vacantWarnDays: number; vacantCriticalDays: number
  /** Optional stale-in-stage limit for one stage. A stage with no entry uses staleStageDays. */
  staleByStage: Record<string, number>
  /** Optional vacancy limits for one asset type. A type with no entry uses the global limits. */
  vacancyByType: Record<string, { warn?: number; critical?: number }>
}
export const DEFAULT_THRESHOLDS: Thresholds = { staleStageDays: 60, idleDealDays: 14, vacantWarnDays: 90, vacantCriticalDays: 180, staleByStage: {}, vacancyByType: {} }
export const FLAG_STAGES = ["Inquiry", "Touring", "Proposal", "LOI", "Legal", "Lease Out"]
export const FLAG_ASSET_TYPES = ["Office", "Retail", "Industrial"]

let current: Thresholds = (() => {
  try { return { ...DEFAULT_THRESHOLDS, ...JSON.parse(localStorage.getItem("vts-thresholds") ?? "{}") } } catch { return DEFAULT_THRESHOLDS }
})()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export type NumericKey = "staleStageDays" | "idleDealDays" | "vacantWarnDays" | "vacantCriticalDays"
function save() {
  try { localStorage.setItem("vts-thresholds", JSON.stringify(current)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}
/** Set or clear (value null) the stale limit for one stage. */
export function setStageLimit(stage: string, value: number | null) {
  const next = { ...current.staleByStage }
  if (value === null) delete next[stage]; else next[stage] = value
  current = { ...current, staleByStage: next }; save()
}
/** Set or clear (value null) one vacancy limit for one asset type. */
export function setVacancyLimit(type: string, which: "warn" | "critical", value: number | null) {
  const entry = { ...(current.vacancyByType[type] ?? {}) }
  if (value === null) delete entry[which]; else entry[which] = value
  const all = { ...current.vacancyByType }
  if (entry.warn === undefined && entry.critical === undefined) delete all[type]; else all[type] = entry
  current = { ...current, vacancyByType: all }; save()
}
export const staleLimitFor = (stage: string) => current.staleByStage[stage] ?? current.staleStageDays
export function vacancyLimits(assetName: string) {
  const o = current.vacancyByType[ASSET_ATTRS[assetName]?.assetType ?? ""] ?? {}
  return { warn: o.warn ?? current.vacantWarnDays, critical: o.critical ?? current.vacantCriticalDays, type: ASSET_ATTRS[assetName]?.assetType ?? "" }
}
/** Plain-words reason a vacancy is flagged, or "" when it is not. */
export function vacancyReason(assetName: string, days: number) {
  const l = vacancyLimits(assetName)
  if (days >= l.critical) return `Critical: ${days} days on the market, limit ${l.critical}${l.type ? ` for ${l.type.toLowerCase()}` : ""}.`
  if (days >= l.warn) return `Warning: ${days} days on the market, limit ${l.warn}${l.type ? ` for ${l.type.toLowerCase()}` : ""}.`
  return ""
}
export function setThreshold(key: NumericKey, value: number) {
  current = { ...current, [key]: value }
  save()
}
export const getThresholds = () => current
export const useThresholds = () => React.useSyncExternalStore(subscribe, getThresholds)
export const staleLimit = () => current.staleStageDays
