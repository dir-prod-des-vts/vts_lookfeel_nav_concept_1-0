// Everything a proposal can be compared against: the organization's budgets, leases, appraisals,
// market comps and requirements, plus proposals on other deals. Each one becomes a reference card
// with the same terms a proposal has, so the compare view can line them up.
import { APPRAISALS } from "@/components/appraisals-page"
import { BUDGETS } from "@/components/budgets-page"
import { COMPS } from "@/components/comps-page"
import type { ProposalRound } from "@/components/deal-profile"
import { DEALS, type Deal } from "@/components/deals-page"
import { LEASES } from "@/components/leases-page"
import { REQUIREMENTS } from "@/components/requirements-page"
import { ASSET_ATTRS } from "@/lib/asset-attrs"
import { assetFullName } from "@/lib/budget-profile-data"

export const REFERENCE_GROUPS = ["Budgets", "Leases", "Proposals", "Requirements", "Appraisals", "Comps"] as const
export type ReferenceGroup = (typeof REFERENCE_GROUPS)[number]

export interface ReferenceDef {
  /** Starts with `ref:`, so a saved baseline can be told apart from the fixed ones. */
  id: string
  group: ReferenceGroup
  label: string
  /** The line under the label: where it is and how big. */
  sub: string
  /** Muted value on the right, the base rent. */
  value: string
  round: ProposalRound
  /** Higher is a closer match to the deal's space. */
  score: number
  /** Why it is suggested, shown under the suggestion. */
  why: string
}

const usd = (n: number) => `$${n.toFixed(2)}`
const sfText = (n: number) => `${n.toLocaleString()} sf`
const digits = (s: string) => (s.match(/\d+/g) ?? []).join("")
/** MM/DD/YY or MM/DD/YYYY to ISO, so the card's date reads like the others. */
const iso = (s: string) => {
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{2,4})$/)
  if (!m) return s
  return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[1]}-${m[2]}`
}

/** Months from one MM/DD/YY date to another, at least a year when either is missing. */
function monthsBetween(from: string, to: string) {
  const a = Date.parse(iso(from)), b = Date.parse(iso(to))
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return 12
  return Math.max(12, Math.round((b - a) / (30.44 * 24 * 3600 * 1000)))
}

function closeness(a: number, b: number) {
  if (!a || !b) return 0
  return Math.max(0, 1 - Math.abs(a - b) / Math.max(a, b))
}

/** The space a record sits in, matched on the asset and then the floor or suite. */
function placeScore(deal: Deal, asset: string, floor: string, space: string) {
  if (assetFullName(asset) !== assetFullName(deal.asset)) return { score: 0, why: "" }
  const dealKey = digits(deal.space || deal.floor)
  const key = digits(space) || digits(floor)
  if (dealKey && key && (key === dealKey || key.startsWith(dealKey) || dealKey.startsWith(key))) return { score: 100, why: "Same space" }
  const dealFloor = digits(deal.floor)
  if (dealFloor && digits(floor) === dealFloor) return { score: 80, why: "Same floor" }
  return { score: 40, why: "Same building" }
}

export function buildReferences(deal: Deal): ReferenceDef[] {
  const out: ReferenceDef[] = []
  const city = ASSET_ATTRS[assetFullName(deal.asset)]?.city ?? ""
  const inCity = (text: string) => city !== "" && text.toLowerCase().includes(city.toLowerCase())
  const seed = (id: string) => Array.from(id).reduce((a, c) => a + c.charCodeAt(0), 0)

  for (const b of BUDGETS) {
    if (b.archived) continue
    const p = placeScore(deal, b.asset, b.floor, b.space)
    out.push({
      id: `ref:${b.id}`, group: "Budgets", label: b.label, sub: `${assetFullName(b.asset)}, ${b.floor}`, value: usd(b.baseRent),
      round: { label: `${b.label}, ${b.floor}`, party: "prior", date: b.budgetYear ? `FY ${b.budgetYear}` : iso(b.startDate), rent: b.baseRent, ti: b.ti, freeRent: b.freeRent, term: b.term, escalation: b.esca ?? "None", options: "None" },
      score: p.score + closeness(b.size, deal.sf) * 20, why: p.why,
    })
  }

  for (const a of APPRAISALS) {
    if (a.archived) continue
    const p = placeScore(deal, a.asset, a.floor, a.space)
    out.push({
      id: `ref:${a.id}`, group: "Appraisals", label: a.label, sub: `${assetFullName(a.asset)}, ${a.floor}`, value: usd(a.baseRent),
      round: { label: `${a.label}, ${a.floor}`, party: "appraisal", date: a.appraisalYear ? `${a.appraisalYear}` : iso(a.startDate), rent: a.baseRent, ti: a.ti, freeRent: a.freeRent, term: a.term, escalation: a.esca ?? "None", options: "None" },
      score: p.score + closeness(a.size, deal.sf) * 20, why: p.why,
    })
  }

  for (const l of LEASES) {
    if (l.baseRent <= 0) continue
    const p = placeScore(deal, l.asset, l.floor, l.suite)
    out.push({
      id: `ref:${l.id}`, group: "Leases", label: l.tenant, sub: `${assetFullName(l.asset)}, ${l.floor}`, value: usd(l.baseRent),
      round: { label: l.tenant, party: "lease", date: iso(l.executionDate || l.lcd), rent: l.baseRent, ti: 0, freeRent: 0, term: l.term, escalation: l.nextRent > l.baseRent ? `${(((l.nextRent / l.baseRent) - 1) * 100).toFixed(1)}% step` : "None", options: l.options.length ? l.options.join(", ") : "None" },
      score: p.score * 0.9 + closeness(l.sf, deal.sf) * 20, why: p.why ? `${p.why.replace("Same space", "Lease on this space")}` : "",
    })
  }

  for (const c of COMPS) {
    if (c.archived) continue
    out.push({
      id: `ref:${c.id}`, group: "Comps", label: c.label, sub: `${c.citySubmarket}, ${sfText(c.sf)}`, value: usd(c.rent),
      round: { label: c.label, party: "comp", date: iso(c.executedDate), rent: c.rent, ti: c.ti, freeRent: c.freeRent, term: c.term, escalation: c.esca ?? "None", options: "None" },
      score: inCity(c.citySubmarket) ? 30 + closeness(c.sf, deal.sf) * 50 + (c.dealType === deal.dealType ? 10 : 0) : closeness(c.sf, deal.sf) * 10,
      why: inCity(c.citySubmarket) ? (closeness(c.sf, deal.sf) > 0.5 ? "Same market, similar size" : "Same market") : "",
    })
  }

  for (const r of REQUIREMENTS) {
    if (!r.currentRent || r.currentRent <= 0) continue
    const fits = r.sizeMin != null && r.sizeMax != null && deal.sf >= r.sizeMin && deal.sf <= r.sizeMax && r.submarkets.some(inCity)
    out.push({
      id: `ref:${r.id}`, group: "Requirements", label: r.tenant, sub: `${r.status.replace("_", " ")}, wants ${r.sizeMin?.toLocaleString() ?? "?"} to ${r.sizeMax?.toLocaleString() ?? "?"} sf`, value: usd(r.currentRent),
      round: { label: `${r.tenant} requirement`, party: "requirement", date: r.leaseExpiration || r.created, rent: r.currentRent, ti: 0, freeRent: 0, term: monthsBetween(r.created, r.leaseExpiration), escalation: "None", options: "None" },
      score: fits ? 55 : 0, why: fits ? "Wants this size here" : "",
    })
  }

  const priced = DEALS.filter(d => d.id !== deal.id && d.ner > 0 && d.term)
  for (const d of priced) {
    const p = placeScore(deal, d.asset, d.floor, d.space)
    out.push({
      id: `ref:deal-${d.id}`, group: "Proposals", label: d.tenant, sub: `${d.stage}, ${d.asset}`, value: usd(d.ner),
      round: {
        label: d.tenant, party: "comp", date: d.lastUpdated, rent: d.ner, ti: 60 + (seed(d.id) % 5) * 5, freeRent: 2 + (seed(d.id) % 4), term: d.term ?? 84, escalation: "3.0% fixed", options: "None",
      },
      score: p.score * 0.8 + closeness(d.sf, deal.sf) * 20, why: p.why ? p.why.replace("Same space", "Proposal on this space") : "",
    })
  }
  return out
}

/** The closest few across every group, each with a reason. */
export function suggestedReferences(all: ReferenceDef[], limit = 5): ReferenceDef[] {
  const perGroup = new Map<ReferenceGroup, number>()
  return [...all].filter(r => r.why && r.score >= 40).sort((a, b) => b.score - a.score).filter(r => {
    const n = perGroup.get(r.group) ?? 0
    if (n >= 2) return false
    perGroup.set(r.group, n + 1)
    return true
  }).slice(0, limit)
}
