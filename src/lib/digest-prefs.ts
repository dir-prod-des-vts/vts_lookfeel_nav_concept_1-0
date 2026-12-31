import * as React from "react"

// Notification preferences for the tenant digest.
export interface DigestPrefs { digest: boolean; expansion: boolean }
const DEFAULT: DigestPrefs = { digest: true, expansion: true }
const KEY = "vts-digest-prefs"

let current: DigestPrefs = (() => {
  try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") } } catch { return DEFAULT }
})()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export function setDigestPref(key: keyof DigestPrefs, value: boolean) {
  current = { ...current, [key]: value }
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}
export const useDigestPrefs = () => React.useSyncExternalStore(subscribe, () => current)
