import * as React from "react"

// Logo images that a user uploads per tenant, kept as data URLs in localStorage.
// Nothing is pre-filled. When a tenant has an upload it is preferred over the initials mark.
const KEY = "vts-tenant-logos"
export const MAX_LOGO_BYTES = 200_000

const read = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") } catch { return {} }
}
let store: Record<string, string> = read()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const commit = (next: Record<string, string>) => {
  store = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage unavailable or full */ }
  listeners.forEach(l => l())
}

export const getTenantLogo = (tenant: string): string | undefined => store[tenant]
export const setTenantLogo = (tenant: string, dataUrl: string) => commit({ ...store, [tenant]: dataUrl })
export const clearTenantLogo = (tenant: string) => {
  const { [tenant]: _removed, ...rest } = store
  commit(rest)
}
export const useTenantLogo = (tenant?: string) =>
  React.useSyncExternalStore(subscribe, () => (tenant ? store[tenant] : undefined))

/** Reads an image file into a data URL, or rejects with a message that is safe to show. */
export function readLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) { reject(new Error("Choose an image file.")); return }
    if (file.size > MAX_LOGO_BYTES) { reject(new Error("Logo must be under 200 KB.")); return }
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new Error("Could not read that file."))
    r.readAsDataURL(file)
  })
}
