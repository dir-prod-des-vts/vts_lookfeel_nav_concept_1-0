// Data layer entry point for Doc vault and Abstraction. Pages never call a store or fetch directly: they use the
// hooks in this folder. Each hook calls one endpoint function; an endpoint function either serves the in-memory
// mock (mode "mock", the default) or calls the real backend (mode "live").
//
// Switch with VITE_API_MODE=live. In live mode requests go to the same origin as the page, with the session cookie.

export type ApiMode = "mock" | "live"
export const API_MODE: ApiMode = import.meta.env.VITE_API_MODE === "live" ? "live" : "mock"
export const isLive = API_MODE === "live"

/** Every failure, from the network or from the server, reaches the UI as this one shape. */
export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly body?: unknown
  constructor(message: string, status = 0, code?: string, body?: unknown) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
    this.body = body
  }
  get isAuth() { return this.status === 401 || this.status === 403 }
  get isNotFound() { return this.status === 404 }
}

export const toApiError = (e: unknown): ApiError => (e instanceof ApiError ? e : new ApiError(e instanceof Error ? e.message : "Something went wrong"))

type Query = Record<string, string | number | boolean | null | undefined | (string | number)[]>

/** Bracketed array query string: arrays become `key[]=a&key[]=b`, empty values are dropped. */
export function toQuery(q: Query = {}): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === "") continue
    if (Array.isArray(v)) v.forEach(x => p.append(`${k}[]`, String(x)))
    else p.set(k, String(v))
  }
  const s = p.toString()
  return s ? `?${s}` : ""
}

const csrf = () => document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content

/** Live requests only. Mock mode never reaches this. */
export async function http<T>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, opts: { query?: Query; body?: unknown } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${path}${toQuery(opts.query)}`, {
      method,
      credentials: "same-origin",
      headers: { Accept: "application/json", ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}), ...(csrf() ? { "X-CSRF-Token": csrf()! } : {}) },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    })
  } catch {
    throw new ApiError("Network error. Check your connection and try again.")
  }
  const text = await res.text()
  let body: unknown
  try { body = text ? JSON.parse(text) : undefined } catch { body = text }
  if (!res.ok) {
    const b = body as { error?: string; errors?: string[]; message?: string } | undefined
    throw new ApiError(b?.error ?? b?.errors?.join(", ") ?? b?.message ?? `Request failed (${res.status})`, res.status, undefined, body)
  }
  return body as T
}

/** Mock latency, so loading states are visible while developing. Zero in tests. */
export const MOCK_LATENCY_MS = 180
export const mockDelay = <T,>(value: T, ms = MOCK_LATENCY_MS): Promise<T> => new Promise(r => setTimeout(() => r(value), ms))

/** Runs the mock or the live implementation of one endpoint. */
export function endpoint<A extends unknown[], R>(impl: { mock: (...a: A) => R | Promise<R>; live: (...a: A) => Promise<R> }) {
  return (...a: A): Promise<R> => {
    if (isLive) return impl.live(...a)
    // A mock that throws synchronously becomes a rejected promise, like a failed request.
    try { return Promise.resolve(impl.mock(...a)) } catch (e) { return Promise.reject(e) }
  }
}
