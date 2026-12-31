import * as React from "react"

// Per-deal proposal markers: which proposal the team thinks is most likely, and an optional "valid until" date for
// each proposal. Saved in the browser. Proposals are named by label so the marker survives reordering.
export interface ProposalFlags { mostLikely: string; validUntil: Record<string, string> }
const PREFIX = "vts-proposal-flags-"
const EMPTY: ProposalFlags = { mostLikely: "", validUntil: {} }
const cache = new Map<string, ProposalFlags>()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

function read(dealId: string): ProposalFlags {
  const hit = cache.get(dealId)
  if (hit) return hit
  let v = EMPTY
  try {
    const raw = JSON.parse(localStorage.getItem(PREFIX + dealId) ?? "null")
    if (raw) v = { mostLikely: raw.mostLikely ?? "", validUntil: raw.validUntil ?? {} }
    else {
      // Older builds saved only the compare card key (p0, p1 ...) under a separate key. Not mapped, so ignore it.
      v = EMPTY
    }
  } catch { v = EMPTY }
  cache.set(dealId, v)
  return v
}
function write(dealId: string, next: ProposalFlags) {
  cache.set(dealId, next)
  try { localStorage.setItem(PREFIX + dealId, JSON.stringify(next)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}

export const getProposalFlags = (dealId: string) => read(dealId)
export const useProposalFlags = (dealId: string) => React.useSyncExternalStore(subscribe, () => read(dealId))

export function setMostLikely(dealId: string, label: string) {
  const f = read(dealId)
  write(dealId, { ...f, mostLikely: f.mostLikely === label ? "" : label })
}
export function setValidUntil(dealId: string, label: string, date: string) {
  const f = read(dealId)
  const validUntil = { ...f.validUntil }
  if (date) validUntil[label] = date; else delete validUntil[label]
  write(dealId, { ...f, validUntil })
}

// Every proposal with a valid-until date, across all deals. Used by My actions.
export function allValidUntil(): { dealId: string; label: string; date: string }[] {
  const out: { dealId: string; label: string; date: string }[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (!k || !k.startsWith(PREFIX)) continue
      const dealId = k.slice(PREFIX.length)
      for (const [label, date] of Object.entries(read(dealId).validUntil)) out.push({ dealId, label, date })
    }
  } catch { /* storage unavailable */ }
  return out
}
export const useAllValidUntil = () => {
  const [, tick] = React.useReducer((n: number) => n + 1, 0)
  React.useEffect(() => subscribe(tick), [])
  return allValidUntil()
}

// "expired", "soon" (within 7 days) or "ok"
export function validityState(date: string, now = Date.now()): "expired" | "soon" | "ok" {
  const t = new Date(date + "T23:59:59").getTime()
  if (t < now) return "expired"
  return t - now <= 7 * 86_400_000 ? "soon" : "ok"
}
