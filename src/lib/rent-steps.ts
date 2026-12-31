import { LEASES, type Lease } from "@/components/leases-page"

const suiteKey = (s: string) => s.replace(/^(suite|floor)s?\s*/i, "").replace(/^0+/, "").toLowerCase()
const firstWord = (s: string) => s.toLowerCase().split(/[\s,.]/)[0]

/** Finds the lease record behind a stack or site plan space, by asset then tenant, then suite or area. */
export function leaseForSpace(assetName: string | undefined, space: { suite: string; sf: number; tenant?: string; standardizedTenant?: string }): Lease | undefined {
  if (!assetName || !space.tenant) return undefined
  const names = [space.tenant, space.standardizedTenant].filter(Boolean) as string[]
  const sameTenant = LEASES.filter(l => l.asset === assetName && names.some(n => firstWord(n) === firstWord(l.tenant)))
  return sameTenant.find(l => suiteKey(l.suite) === suiteKey(space.suite)) ?? sameTenant.find(l => l.sf === space.sf)
}

export interface RentStep { rent: number; date: string }

/** The lease's next rent step, only where the lease carries both a step rent and a review date. */
export function rentStepFor(assetName: string | undefined, space: { suite: string; sf: number; tenant?: string; standardizedTenant?: string }): RentStep | null {
  const l = leaseForSpace(assetName, space)
  if (!l || !(l.nextRent > 0) || !l.rentReviewDate) return null
  return { rent: l.nextRent, date: l.rentReviewDate }
}

export const rentStepLabel = (s: RentStep) => `Next step $${s.rent.toFixed(2)} on ${s.date}`
