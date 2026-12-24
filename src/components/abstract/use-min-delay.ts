import * as React from "react"
import { isLive } from "@/api/client"

// The mock endpoints answer at once, so the screens would flash their loading states. These helpers keep the prototype's
// loading skeletons and spinners visible for a short time in mock mode. In live mode they do nothing: the real request
// time is the loading time.

/**
 * True for `ms` after `key` changes (and on mount) while `enabled`. Always false in live mode.
 * Use it as `loading = query.isLoading || waiting`.
 */
export function useMinDelay(ms: number, key: string, enabled = true): boolean {
  const [doneKey, setDoneKey] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (!enabled) { setDoneKey(null); return }
    const t = window.setTimeout(() => setDoneKey(key), ms)
    return () => window.clearTimeout(t)
  }, [key, enabled, ms])
  return !isLive && enabled && doneKey !== key
}

/** Resolves after `ms` in mock mode, at once in live mode. For a busy label that would otherwise never show. */
export const waitAtLeast = (ms: number): Promise<void> => (isLive ? Promise.resolve() : new Promise(resolve => { window.setTimeout(resolve, ms) }))
