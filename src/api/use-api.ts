import * as React from "react"
import { ApiError, toApiError } from "./client"

// A small query and mutation layer, with no dependency. A query is keyed; `invalidate(prefix)` refetches every
// mounted query whose key starts with the prefix. Mock stores that notify on change can be passed as `subscribe`,
// so a mutation in the mock refreshes its lists the same way a refetch would in live mode.

const listeners = new Set<(prefix: string) => void>()
const keyOf = (key: readonly unknown[]) => JSON.stringify(key)

/** Refetch every mounted query whose key starts with this prefix, e.g. invalidate(["doc-vault"]). */
export function invalidate(prefix: readonly unknown[]) {
  const p = keyOf(prefix).slice(0, -1)
  listeners.forEach(l => l(p))
}

export interface QueryResult<T> {
  data: T | undefined
  /** True until the first result, or the first failure, arrives. */
  isLoading: boolean
  /** True while any request is in flight, including refetches. Data stays visible during a refetch. */
  isFetching: boolean
  error: ApiError | null
  refetch: () => void
}

export interface QueryOptions {
  enabled?: boolean
  /** Subscribe to a mock store; the query refetches when it notifies. Returns the unsubscribe function. */
  subscribe?: (cb: () => void) => () => void
}

export function useApiQuery<T>(key: readonly unknown[], fetcher: () => Promise<T>, { enabled = true, subscribe }: QueryOptions = {}): QueryResult<T> {
  const k = keyOf(key)
  const fetchRef = React.useRef(fetcher)
  fetchRef.current = fetcher
  const [state, setState] = React.useState<{ data: T | undefined; error: ApiError | null; loading: boolean; fetching: boolean }>({ data: undefined, error: null, loading: enabled, fetching: enabled })
  const seq = React.useRef(0)

  const run = React.useCallback(() => {
    const id = ++seq.current
    setState(s => ({ ...s, fetching: true, loading: s.data === undefined && s.error === null }))
    fetchRef.current().then(
      data => { if (id === seq.current) setState({ data, error: null, loading: false, fetching: false }) },
      e => { if (id === seq.current) setState(s => ({ data: s.data, error: toApiError(e), loading: false, fetching: false })) },
    )
  }, [])

  // A new key starts from scratch: no stale data from the previous key.
  React.useEffect(() => {
    if (!enabled) { seq.current++; setState({ data: undefined, error: null, loading: false, fetching: false }); return }
    setState({ data: undefined, error: null, loading: true, fetching: true })
    run()
    return () => { seq.current++ }
  }, [k, enabled, run])

  React.useEffect(() => {
    if (!enabled) return
    const onInvalidate = (prefix: string) => { if (k.startsWith(prefix)) run() }
    listeners.add(onInvalidate)
    const unsub = subscribe?.(run)
    return () => { listeners.delete(onInvalidate); unsub?.() }
  }, [k, enabled, run, subscribe])

  return { data: state.data, isLoading: state.loading, isFetching: state.fetching, error: state.error, refetch: run }
}

export interface MutationResult<A extends unknown[], R> {
  mutate: (...a: A) => Promise<{ ok: true; value: R } | { ok: false; error: ApiError }>
  isPending: boolean
  error: ApiError | null
  reset: () => void
}

/** Wraps a write endpoint. It never throws: the result is `{ ok, value }` or `{ ok, error }`, like the mock stores. On success it invalidates the given key prefixes. */
export function useApiMutation<A extends unknown[], R>(fn: (...a: A) => Promise<R>, opts: { invalidates?: readonly (readonly unknown[])[] } = {}): MutationResult<A, R> {
  const [isPending, setPending] = React.useState(false)
  const [error, setError] = React.useState<ApiError | null>(null)
  const fnRef = React.useRef(fn)
  fnRef.current = fn
  const inv = React.useRef(opts.invalidates)
  inv.current = opts.invalidates
  const mutate = React.useCallback(async (...a: A) => {
    setPending(true); setError(null)
    try {
      const value = await fnRef.current(...a)
      inv.current?.forEach(p => invalidate(p))
      return { ok: true as const, value }
    } catch (e) {
      const err = toApiError(e)
      setError(err)
      return { ok: false as const, error: err }
    } finally { setPending(false) }
  }, [])
  return { mutate, isPending, error, reset: () => setError(null) }
}

/** The shape every paged list endpoint returns to the UI, whatever the wire keys are. */
export interface Page<T> { items: T[]; page: number; pageSize: number; total: number; totalPages: number }
