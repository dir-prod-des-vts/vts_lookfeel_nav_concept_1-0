// Fills out the lease and space data so every asset is complete: in-place leases covering the occupied
// area, leases rolling over in the next 12 months, expired leases, and the vacant suites that make up the
// rest of the building. Nothing here changes a lease or space that is already authored. The generated rows
// are added next to them, deterministically, so the same data loads every time.
//
// The aim is that an asset's numbers can be calculated from its detail rows and every click-through agrees.
import type { Lease } from "@/components/leases-page"
import type { Space } from "@/components/spaces-page"
import { ASSET_SEED, parseRsf, type AssetKind } from "@/lib/asset-seed"

const NOW = new Date(2026, 11, 15)

// ─── Helpers ──────────────────────────────────────────────────────────────────

function rng(seed: string) {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19) }
  let a = h >>> 0
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pad = (n: number) => String(n).padStart(2, "0")
const mdy = (d: Date) => `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const endOfMonth = (monthsFromNow: number) => new Date(NOW.getFullYear(), NOW.getMonth() + monthsFromNow + 1, 0)
const round100 = (n: number) => Math.max(100, Math.round(n / 100) * 100)

/** Splits `total` into `count` whole-hundred parts with some spread. The parts add up to `total`. */
function split(total: number, count: number, rand: () => number): number[] {
  if (count <= 1 || total <= 0) return total > 0 ? [round100(total)] : []
  const weights = Array.from({ length: count }, () => 0.65 + rand() * 0.7)
  const sum = weights.reduce((s, w) => s + w, 0)
  const parts = weights.map(w => round100((w / sum) * total))
  const drift = total - parts.reduce((s, p) => s + p, 0)
  parts[parts.length - 1] = Math.max(100, parts[parts.length - 1] + drift)
  return parts
}

// ─── Tenants ──────────────────────────────────────────────────────────────────

// Extra names for variety. Tenants already in the data are reused first, so they keep their logos.
const EXTRA_TENANTS: Record<AssetKind, string[]> = {
  office: [
    "Harborview Capital", "Northgate Advisors", "Lumen Analytics", "Bridgewater Partners", "Cascade Software", "Ironwood Legal",
    "Summit Risk Group", "Alder & Pike LLP", "Meridian Biosciences", "Redwood Ventures", "Tidewater Insurance", "Cobalt Systems",
    "Granite Asset Mgmt", "Evergreen Health", "Pinnacle Consulting", "Silverline Media", "Orchard Labs", "Keystone Financial",
    "Atlas Engineering", "Beacon Therapeutics", "Crestline Partners", "Foxglove Design", "Juniper Networks Group", "Quarry Hill Capital",
  ],
  industrial: [
    "Northline Logistics", "Pacific Freight Co.", "Ridgeway Distribution", "Keystone Cold Chain", "Blue Anchor Supply", "Summit Fulfillment",
    "Harbor Parcel Services", "Redline Transport", "Ironbridge Manufacturing", "Delta Cross-Dock", "Cardinal Packaging", "Lakeshore Fulfillment",
    "Westgate Components", "Prairie Foods Distribution", "Evergreen Materials", "Anchor Freight Systems",
  ],
  retail: [
    "Cornerstone Fitness", "Fresh Market Grocer", "Bloom Florist", "Urban Outfitters Outlet", "Summit Dental", "Brightside Pediatrics",
    "Maple Street Bakery", "Harvest Kitchen", "Trailhead Outfitters", "Pure Nails Studio", "Quick Fix Wireless", "Green Leaf Salads",
    "Corner Cafe", "Pet Supplies Plus", "Metro Cleaners", "Family Vision Center",
  ],
}

function tenantPools(base: Lease[]): Record<AssetKind, string[]> {
  const byKind: Record<AssetKind, Set<string>> = { office: new Set(), industrial: new Set(), retail: new Set() }
  const kindOfAsset = new Map(Object.values(ASSET_SEED).map(s => [s.name, s.kind]))
  for (const l of base) { const k = kindOfAsset.get(l.asset); if (k) byKind[k].add(l.tenant) }
  return {
    office: [...byKind.office, ...EXTRA_TENANTS.office],
    industrial: [...byKind.industrial, ...EXTRA_TENANTS.industrial],
    retail: [...byKind.retail, ...EXTRA_TENANTS.retail],
  }
}

// ─── Leases ───────────────────────────────────────────────────────────────────

const SIZE: Record<AssetKind, { avg: number; max: number }> = {
  office: { avg: 28000, max: 40 },
  industrial: { avg: 90000, max: 12 },
  retail: { avg: 4500, max: 40 },
}

export function generateLeases(base: Lease[], baseSpaces: Space[]): Lease[] {
  const pools = tenantPools(base)
  const out: Lease[] = []
  let n = 0

  for (const [assetId, seed] of Object.entries(ASSET_SEED)) {
    const rand = rng(`lease-${assetId}`)
    const mine = base.filter(l => l.asset === seed.name)
    const inPlace = mine.filter(l => l.leaseStatus === "In Place")
    const takenTenants = new Set(mine.map(l => l.tenant))
    const takenSuites = new Set(mine.map(l => l.suite))
    const have = inPlace.reduce((s, l) => s + l.sf, 0)
    const rsf = parseRsf(seed.rsf)
    const target = (rsf * seed.occupancy) / 100
    const need = target - have

    const pick = () => {
      const pool = pools[seed.kind].filter(t => !takenTenants.has(t))
      const t = pool[Math.floor(rand() * pool.length)] ?? `${seed.name} tenant ${n}`
      takenTenants.add(t)
      return t
    }
    const place = (sf: number, k: number): { floor: string; suite: string } => {
      for (let tries = 0; tries < 50; tries++) {
        if (seed.kind === "office") {
          const top = Math.min(95, Math.max(12, Math.round(rsf / 40000)))
          const f = 2 + Math.floor(rand() * (top - 2))
          const suite = `${pad(f)}${pad(1 + Math.floor(rand() * 4))}${sf > 40000 ? "0" : "1"}`
          if (!takenSuites.has(suite)) { takenSuites.add(suite); return { floor: `Floor ${f}`, suite } }
        } else {
          const suite = seed.kind === "industrial" ? `Bay ${100 + k * 5 + tries}` : `${100 + k * 2 + tries}`
          if (!takenSuites.has(suite)) { takenSuites.add(suite); return { floor: "Ground", suite } }
        }
      }
      const suite = `X${k}`
      return { floor: "Ground", suite }
    }

    const make = (opts: { sf: number; remaining: number; status: Lease["leaseStatus"]; kIdx: number; idPrefix: string; at?: { floor: string; suite: string; endedBefore: string } }): Lease => {
      const { sf, remaining, status, kIdx, idPrefix, at } = opts
      const where = at ?? place(sf, kIdx)
      const rent = Math.round(seed.inPlaceRent * (0.88 + rand() * 0.3) * 100) / 100
      const extra = Math.round(rent * (seed.kind === "office" ? 0.24 : seed.kind === "retail" ? 0.2 : 0.28) * 100) / 100
      const term = Math.max(remaining + 12, [36, 60, 84, 120][Math.floor(rand() * 4)] + (remaining > 60 ? 0 : 0))
      const expired = status === "Expired"
      const [bm, , by] = (at?.endedBefore ?? "").split("/").map(Number)
      const lxd = at ? new Date(by, bm - 2, 28) : expired ? endOfMonth(-(1 + Math.floor(rand() * 14))) : endOfMonth(remaining)
      const lcd = new Date(lxd.getFullYear(), lxd.getMonth() - term + 1, 1)
      const exec = new Date(lcd.getTime() - (30 + Math.floor(rand() * 60)) * 86_400_000)
      const soon = !expired && remaining <= 12
      n += 1
      return {
        id: `${idPrefix}${n}`, tenant: pick(), asset: seed.name, floor: where.floor, suite: where.suite, sf,
        baseRent: rent, annualRent: Math.round(rent * sf), additionalRentPsf: extra, grossRentPsf: Math.round((rent + extra) * 100) / 100,
        marketRentPsf: Math.round(rent * 1.07 * 100) / 100,
        renewalStatus: expired ? "" : soon ? (rand() > 0.5 ? "Negotiating" : "In talks") : remaining <= 36 ? "Renewal option" : "",
        lastUpdate: mdy(new Date(NOW.getTime() - Math.floor(rand() * 90) * 86_400_000)),
        lcd: mdy(lcd), lxd: mdy(lxd), executionDate: mdy(exec), terminationDate: "", terminationType: "", rentReviewDate: "", tenantAct: "",
        passingRentYr: Math.round(rent * sf), passingRentPsf: rent, nextRent: Math.round(rent * 1.025 * 100) / 100,
        term, remaining: expired ? 0 : remaining, leaseStatus: status,
        status: expired ? "Expired" : soon ? "Expiring soon" : "Active", type: "Direct",
        options: expired || remaining > 60 ? [] : ["Renewal Option"],
      }
    }

    if (need > 0) {
      // Leases rolling in the next 12 months, to reach the asset's rollover.
      const rolling = inPlace.filter(l => l.remaining <= 12)
      const rollNeedCount = Math.max(0, seed.expiring12mo - rolling.length)
      const rollNeedSf = Math.min(Math.max(0, seed.rolloverSf - rolling.reduce((s, l) => s + l.sf, 0)), need * 0.6)
      const rollSizes = rollNeedCount > 0 && rollNeedSf > 0 ? split(rollNeedSf, rollNeedCount, rand) : []
      const rest = need - rollSizes.reduce((s, v) => s + v, 0)
      const count = Math.max(1, Math.min(SIZE[seed.kind].max, Math.round(rest / SIZE[seed.kind].avg)))
      const sizes = rest > 0 ? split(rest, count, rand) : []

      // Remaining terms are drawn around the mean that brings the asset to its WALT.
      const waltMonths = parseFloat(seed.walt) * 12
      const known = inPlace.reduce((s, l) => s + l.remaining * l.sf, 0) + rollSizes.reduce((s, sf) => s + sf * (2 + Math.floor(rand() * 9)), 0)
      const restSf = sizes.reduce((s, v) => s + v, 0)
      const mean = restSf > 0 ? Math.min(150, Math.max(16, (waltMonths * (have + need) - known) / restSf)) : 36

      rollSizes.forEach((sf, i) => out.push(make({ sf, remaining: 2 + Math.floor(rand() * 10), status: "In Place", kIdx: i, idPrefix: "g" })))
      sizes.forEach((sf, i) => out.push(make({ sf, remaining: Math.max(13, Math.round(mean * (0.55 + rand() * 0.9))), status: "In Place", kIdx: 40 + i, idPrefix: "g" })))
    }

    // Leases that have ended. Their suites are vacant, and the spaces list shows them as available. They only
    // take a share of the vacancy the asset has room for, after the spaces already listed.
    const listed = baseSpaces.filter(sp => sp.asset === seed.name && sp.status === "Available").reduce((t, sp) => t + sp.sf, 0)
    const room = rsf - Math.max(have, target) - listed
    const floor = seed.kind === "retail" ? 1500 : seed.kind === "industrial" ? 15000 : 5000
    if (room >= floor * 2) {
      const count = room >= floor * 6 && seed.kind !== "industrial" ? 2 : 1
      const each = Math.min(room * 0.5 / count, seed.kind === "office" ? 24000 : seed.kind === "industrial" ? 90000 : 5000)
      for (let i = 0; i < count; i++) out.push(make({ sf: round100(Math.max(floor, each * (0.85 + i * 0.3))), remaining: 0, status: "Expired", kIdx: 80 + i, idPrefix: "gx" }))
    }

    // Every asset has some history: earlier tenants whose lease ended and whose suite has since been re-let.
    const hasExpired = mine.some(l => l.leaseStatus === "Expired") || out.some(l => l.asset === seed.name && l.leaseStatus === "Expired")
    if (!hasExpired) {
      const current = [...inPlace, ...out.filter(l => l.asset === seed.name && l.leaseStatus === "In Place")].filter(l => l.lcd)
      const want = seed.kind === "retail" ? 3 : 2
      for (let i = 0; i < want && current.length > 0; i++) {
        const into = current[Math.floor(rand() * current.length)]
        out.push(make({ sf: into.sf, remaining: 0, status: "Expired", kIdx: 90 + i, idPrefix: "gp", at: { floor: into.floor, suite: into.suite, endedBefore: into.lcd } }))
      }
    }
  }
  return out
}

// ─── Spaces ───────────────────────────────────────────────────────────────────

const CONDITIONS: Space["condition"][] = ["As-Is", "Pre-Built", "Warm Shell", "Cold Dark Shell"]

export function generateSpaces(leases: Lease[], base: Space[]): Space[] {
  const out: Space[] = []
  let n = 0

  for (const [assetId, seed] of Object.entries(ASSET_SEED)) {
    const rand = rng(`space-${assetId}`)
    const mine = base.filter(s => s.asset === seed.name)
    const occupied = leases.filter(l => l.asset === seed.name && l.leaseStatus === "In Place").reduce((s, l) => s + l.sf, 0)
    const listed = mine.filter(s => s.status === "Available").reduce((s, sp) => s + sp.sf, 0)
    const rsf = parseRsf(seed.rsf)
    const askBase = seed.inPlaceRent * 1.05

    const add = (floor: string, suite: string, sf: number) => {
      n += 1
      const floorNum = floor === "Ground" ? 0 : Number(floor.replace(/\D/g, "")) || 0
      const draft = rand() > 0.8
      const onMarket = new Date(NOW.getTime() - (20 + Math.floor(rand() * 200)) * 86_400_000)
      out.push({
        id: `gs${n}`, asset: seed.name, status: "Available", floor, floorNum, space: seed.kind === "office" ? `Suite ${suite}` : suite,
        sf, listingSf: draft ? null : sf, availability: rand() > 0.5 ? "Immediate" : mdy(endOfMonth(1 + Math.floor(rand() * 5))),
        listingStatus: draft ? "Draft" : "Active", onMarketDate: iso(onMarket), askingRent: draft ? null : Math.round(askBase * (0.95 + rand() * 0.15) * 100) / 100,
        term: seed.kind === "retail" ? "5–10 yr" : "3–10 yr", condition: CONDITIONS[Math.floor(rand() * CONDITIONS.length)],
        days: Math.round((NOW.getTime() - onMarket.getTime()) / 86_400_000), docs: Math.floor(rand() * 3), archivedDate: null,
      })
    }

    // Suites left empty by a lease that has ended.
    let vacated = 0
    for (const l of leases.filter(x => x.asset === seed.name && x.leaseStatus === "Expired" && x.id.startsWith("gx"))) {
      add(l.floor, l.suite, l.sf)
      vacated += l.sf
    }

    // The rest of the vacancy, so occupied plus available adds up to the building.
    const gap = rsf - occupied - listed - vacated
    if (gap >= 1000) {
      const count = Math.max(1, Math.min(seed.kind === "office" ? 8 : 6, Math.round(gap / (seed.kind === "office" ? 22000 : seed.kind === "industrial" ? 70000 : 3500))))
      const taken = new Set(mine.map(s => s.space))
      split(gap, count, rand).forEach((sf, i) => {
        if (seed.kind === "office") {
          const top = Math.min(95, Math.max(12, Math.round(rsf / 40000)))
          let f = 2 + Math.floor(rand() * (top - 2)); let suite = `${pad(f)}${pad(1 + Math.floor(rand() * 4))}0`
          while (taken.has(`Suite ${suite}`)) { f += 1; suite = `${pad(f)}${pad(1)}0` }
          taken.add(`Suite ${suite}`)
          add(`Floor ${f}`, suite, sf)
        } else {
          const suite = seed.kind === "industrial" ? `Bay ${300 + i * 10}` : `${300 + i * 2}`
          add("Ground", suite, sf)
        }
      })
    }
  }
  return out
}
