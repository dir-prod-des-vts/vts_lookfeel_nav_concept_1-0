// One place that writes browser history for the prototype.
//
// The rules, so the back button feels the same everywhere:
//   - Opening something you could go back from (a page, a detail view, a form) adds a history entry.
//   - Changing how the current page looks (a tab, the nav open or closed, a sort order) replaces the entry,
//     so Back never just undoes a toggle.
//   - Entries this module writes carry `{ app: 1 }` in history.state. Going back to one of them restores what
//     was open, but not the nav setting, which is a preference rather than part of the page.
//
// `navigate` uses pushState and replaceState, which do not fire `hashchange`, so it dispatches ROUTE_EVENT
// instead. Anything that reads the address (useRouteParam) listens to both.
import * as React from "react"

export const ROUTE_EVENT = "routechange"

/** True when the current history entry was written by `navigate`, so reaching it is a back or forward step. */
export const isAppEntry = () => (window.history.state as { app?: number } | null)?.app === 1

type EntryState = { app: 1; prev?: string }

/** The address of the entry this one was opened from, when this app wrote it. Replacing an entry keeps it. */
export const previousHash = () => (window.history.state as EntryState | null)?.prev ?? null

/** Go to a hash address (`#/leases/vts-tower?lease=l1`). `replace` rewrites the current entry instead of adding one. */
export function navigate(hash: string, opts?: { replace?: boolean }) {
  if (window.location.hash === hash) return
  const url = `${window.location.pathname}${window.location.search}${hash}`
  if (opts?.replace) {
    window.history.replaceState({ ...(window.history.state as EntryState | null), app: 1 }, "", url)
  } else {
    window.history.pushState({ app: 1, prev: window.location.hash } satisfies EntryState, "", url)
  }
  window.dispatchEvent(new Event(ROUTE_EVENT))
}

/**
 * Closing something (a detail view, a breadcrumb back to its list) should land on the entry it was opened from.
 * When that is the previous entry, step back to it instead of adding a new one. Returns true if it stepped back.
 */
export function stepBackTo(matches: (previous: string) => boolean): boolean {
  const prev = previousHash()
  if (prev === null || !matches(prev)) return false
  window.history.back()
  return true
}

/** Mark the entry the page loaded on, so the first Back from a later page counts as a history step too. */
export function markInitialEntry() {
  if (!isAppEntry()) window.history.replaceState({ app: 1 }, "", window.location.href)
}

const split = (hash: string) => {
  const [path, query = ""] = hash.split("?")
  return { path, params: new URLSearchParams(query) }
}

export function readRouteParam(key: string): string | null {
  return split(window.location.hash).params.get(key)
}

/** Set or clear one query parameter of the current address, keeping the others. */
export function setRouteParam(key: string, value: string | null, opts?: { replace?: boolean }) {
  const { path, params } = split(window.location.hash)
  if (value === null) params.delete(key)
  else params.set(key, value)
  const q = params.toString()
  const target = q ? `${path}?${q}` : path
  // Clearing the param is closing: if the entry before this one is that same page, go back to it.
  if (value === null && !opts?.replace && stepBackTo(prev => split(prev).path === path && split(prev).params.get(key) === null)) return
  navigate(target, opts)
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange)
  window.addEventListener("popstate", onChange)
  window.addEventListener(ROUTE_EVENT, onChange)
  return () => {
    window.removeEventListener("hashchange", onChange)
    window.removeEventListener("popstate", onChange)
    window.removeEventListener(ROUTE_EVENT, onChange)
  }
}

/** A page-owned detail view kept in the address: `[value, setValue]`. Opening adds an entry, so Back closes it. */
export function useRouteParam(key: string): [string | null, (value: string | null, opts?: { replace?: boolean }) => void] {
  const value = React.useSyncExternalStore(subscribe, () => readRouteParam(key), () => null)
  const set = React.useCallback((v: string | null, opts?: { replace?: boolean }) => setRouteParam(key, v, opts), [key])
  return [value, set]
}

/** The address of a tenant's profile, on the asset the user is looking at now. */
export function tenantHash(name: string): string {
  const asset = window.location.hash.replace(/^#\//, "").split("?")[0].split("/")[1] || "vts-tower"
  return `#/tenants/${asset}?tenant=${encodeURIComponent(name)}`
}

/** Opens a tenant's profile from anywhere. The app shell reads the address on `hashchange`, which `navigate` does not fire, so this fires it. */
export function openTenant(name: string) {
  navigate(tenantHash(name))
  window.dispatchEvent(new HashChangeEvent("hashchange"))
}
