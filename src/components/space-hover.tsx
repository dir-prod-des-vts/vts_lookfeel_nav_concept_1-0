import type { Space } from "@/components/stacking-plan"

type Enc = NonNullable<Space["encumbrances"]>[number]

const periodOf = (e: Enc) => e.details.find(d => /response|notice/i.test(d.label))?.value

/** One short sentence per encumbrance, for example "ROFR held by a tenant: 5 business days, priority 1". */
export function encumbranceLines(space: Pick<Space, "encumbrances">): string[] {
  return (space.encumbrances ?? []).map(e => {
    const period = periodOf(e)
    return `${e.optionType} held by ${e.tenant}${period ? `: ${period}` : ""}, priority ${e.priority}`
  })
}

export function dealLine(space: Pick<Space, "deals" | "dealNote">): string | null {
  if (!space.deals) return null
  const note = space.dealNote?.split("|")[0]?.trim()
  return `${space.deals} open ${space.deals === 1 ? "deal" : "deals"}${note ? ` (${note})` : ""}`
}

/** Hover card body shared by the stacking plan. */
export function SpaceHoverBody({ space, location }: { space: Space; location: string }) {
  const encs = encumbranceLines(space)
  const deal = dealLine(space)
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-semibold text-foreground">{space.tenant ?? (space.expBucket === "available" ? "Available" : "Vacant")}</p>
      <p className="text-xs text-muted-foreground">{location} · Suite {space.suite} · {space.sf.toLocaleString()} sf</p>
      {deal && <p className="text-xs text-muted-foreground">{deal}</p>}
      {encs.length > 0 ? (
        <ul className="mt-1 flex flex-col gap-0.5 border-t border-border pt-1.5">
          {encs.map(l => <li key={l} className="text-xs text-foreground">{l}</li>)}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">No encumbrances recorded</p>
      )}
    </div>
  )
}
