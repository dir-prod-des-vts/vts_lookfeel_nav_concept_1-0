import * as React from "react"
import { type Lease } from "@/components/leases-page"
import { matchingDeals, normalize, toIso } from "@/lib/tenants-data"
import { type NewsStory } from "@/lib/tenant-intelligence"

// Data behind the tenant digest email. Everything here is derived from leases, deals and the saved news snapshot already in the app.

interface RedFlag { tenant: string; expiry: string; sf: number; months: number }
interface Expansion { tenant: string; assets: string[]; sf: number }

export function fmtDate(iso: string) {
  const [y, m, d] = iso.split("-")
  return `${m}/${d}/${y}`
}

export function buildDigest(leases: Lease[], now = new Date()) {
  const limit = new Date(now)
  limit.setFullYear(limit.getFullYear() + 1)
  const nowIso = now.toISOString().slice(0, 10)
  const limitIso = limit.toISOString().slice(0, 10)

  const byTenant = new Map<string, Lease[]>()
  for (const l of leases) byTenant.set(l.tenant, [...(byTenant.get(l.tenant) ?? []), l])

  const flags: RedFlag[] = []
  const expansions: Expansion[] = []
  for (const [tenant, ls] of byTenant) {
    const deals = matchingDeals(tenant)
    const expiring = ls.filter(l => l.leaseStatus === "In Place" && toIso(l.lxd) >= nowIso && toIso(l.lxd) <= limitIso)
      .sort((a, b) => toIso(a.lxd).localeCompare(toIso(b.lxd)))
    if (expiring.length > 0 && deals.length === 0) {
      const first = toIso(expiring[0].lxd)
      const months = Math.max(0, Math.round((new Date(`${first}T00:00:00`).getTime() - now.getTime()) / (30.44 * 86400000)))
      flags.push({ tenant, expiry: first, sf: expiring.reduce((a, l) => a + l.sf, 0), months })
    }
    const assets = [...new Set(deals.map(d => d.asset))]
    if (assets.length > 1) expansions.push({ tenant, assets, sf: deals.reduce((a, d) => a + d.sf, 0) })
  }
  flags.sort((a, b) => a.expiry.localeCompare(b.expiry))
  expansions.sort((a, b) => b.sf - a.sf)
  return { flags, expansions }
}

export function useNewsSnapshot(enabled: boolean) {
  const [snap, setSnap] = React.useState<Record<string, NewsStory[]> | null>(null)
  React.useEffect(() => {
    if (!enabled || snap) return
    let live = true
    import("@/lib/tenant-news").then(m => { if (live) setSnap(m.NEWS_SNAPSHOT) })
    return () => { live = false }
  }, [enabled, snap])
  return snap
}

export function latestHeadline(snap: Record<string, NewsStory[]> | null, tenant: string): NewsStory | null {
  const stories = snap?.[normalize(tenant)]
  if (!stories?.length) return null
  return [...stories].sort((a, b) => b.published.localeCompare(a.published))[0]
}
