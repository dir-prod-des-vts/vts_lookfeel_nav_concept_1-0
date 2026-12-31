import { leaseForSpace } from "@/lib/rent-steps"

// What-if model for moving a tenant between two buildings. Pure functions over copies of the
// stacking data: nothing here writes to the lease, space or stack records.

export interface SlotSpace {
  suite: string; sf: number; tenant?: string; standardizedTenant?: string; baseRent?: number; expBucket: string
}
export interface SlotFloor { number: number; spaces: SlotSpace[] }

export interface Occupant { tenant: string; sf: number; annualRent: number }
export interface Slot {
  key: string
  assetId: string
  floor: number
  suite: string
  sf: number
  /** Tenant in place today, if any. */
  initial: Occupant | null
}

export const slotKey = (assetId: string, floor: number, suite: string) => `${assetId}|${floor}|${suite}`
export const assetOfKey = (key: string) => key.split("|")[0]

const isOccupied = (s: SlotSpace) => !!s.tenant && s.expBucket !== "vacant" && s.expBucket !== "available"

/**
 * One slot per space. Occupant rent is the lease record's annual rent when the record covers the same area,
 * otherwise base rent per sf times area. Spaces with no rent data count as 0 rent.
 */
export function buildSlots(assetId: string, assetName: string, floors: SlotFloor[]): Slot[] {
  return floors.flatMap(f => f.spaces.filter(s => s.sf > 0).map(s => {
    let initial: Occupant | null = null
    if (isOccupied(s)) {
      const lease = leaseForSpace(assetName, s)
      const annualRent = lease && lease.sf === s.sf ? lease.annualRent : Math.round((s.baseRent ?? lease?.baseRent ?? 0) * s.sf)
      initial = { tenant: s.tenant!, sf: s.sf, annualRent }
    }
    return { key: slotKey(assetId, f.number, s.suite), assetId, floor: f.number, suite: s.suite, sf: s.sf, initial }
  }))
}

export interface Move { from: string; to: string }

/** Occupant of each slot after the moves are applied in order. */
export function applyMoves(slots: Slot[], moves: Move[]): Record<string, Occupant | null> {
  const map: Record<string, Occupant | null> = Object.fromEntries(slots.map(s => [s.key, s.initial]))
  for (const m of moves) { map[m.to] = map[m.from]; map[m.from] = null }
  return map
}

/** Why a move is not allowed, or null when it is. */
export function moveProblem(slots: Slot[], map: Record<string, Occupant | null>, from: string, to: string): string | null {
  const target = slots.find(s => s.key === to)
  const who = map[from]
  if (!target || !who) return "Pick a tenant to move."
  if (assetOfKey(from) === assetOfKey(to)) return "Pick a space in the other building."
  if (map[to]) return "That space is occupied."
  if (target.sf < who.sf) return `That space is ${target.sf.toLocaleString()} sf, smaller than the ${who.sf.toLocaleString()} sf lease.`
  return null
}

export interface BuildingSummary { totalSf: number; occupiedSf: number; occupancy: number; annualRent: number }

export function summarize(slots: Slot[], map: Record<string, Occupant | null>, assetId: string): BuildingSummary {
  const mine = slots.filter(s => s.assetId === assetId)
  const totalSf = mine.reduce((a, s) => a + s.sf, 0)
  const occ = mine.map(s => map[s.key]).filter((o): o is Occupant => !!o)
  const occupiedSf = occ.reduce((a, o) => a + o.sf, 0)
  return { totalSf, occupiedSf, occupancy: totalSf > 0 ? occupiedSf / totalSf : 0, annualRent: occ.reduce((a, o) => a + o.annualRent, 0) }
}
