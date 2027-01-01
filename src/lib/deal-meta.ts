import { useDealState } from "@/lib/deal-profile-store"
import { ASSET_ATTRS } from "@/lib/asset-attrs"
import { tenantMeta } from "@/lib/tenant-meta"
import type { Deal } from "@/components/deals-page"

// Extra per-deal details the deal profile edits. Saved in the browser per deal, so the Deal type stays as it is.
export interface CompetingDeal { id: string; building: string; sf: number; rent: number; note: string }
export interface DealBroker { name: string; firm: string }
export interface DealMeta {
  favorite?: boolean
  /** Hide the tenant name in the title. */
  undisclosed?: boolean
  lead?: string
  /** Deal leads saved from the edit form. Replaces the single lead when set. */
  leads?: string[]
  probability?: number
  requirementType?: string
  inquiryType?: string
  projectedExecution?: string
  sizeOverride?: number
  proposedEntity?: string
  affiliation?: string
  commencement?: string
  industry?: string
  cityMarket?: string
  seekFrom?: number
  seekTo?: number
  desksMin?: number
  desksMax?: number
  priceFrom?: number
  priceTo?: number
  currentAddress?: string
  currentSf?: number
  currentRent?: number
  currentLxd?: string
  brokers?: DealBroker[]
  contacts?: string[]
  onRequirements?: boolean
  competitiveSet?: string[]
  competing?: CompetingDeal[]
  previousLease?: string
  archivedSpace?: boolean
  noSpaces?: boolean
  budgetIds?: string[]
  tours?: { id: string; date: string; spaces: string[] }[]
}
const EMPTY_META: DealMeta = {}
export const useDealMeta = (dealId: string) => {
  const [meta, set] = useDealState<DealMeta>(dealId, "meta", EMPTY_META)
  const patch = (p: Partial<DealMeta>) => set(prev => ({ ...prev, ...p }))
  return [meta, patch] as const
}

export const REQUIREMENT_TYPES = ["New", "Renewal", "Expansion", "Contraction", "Relocation"]
export const INQUIRY_TYPES = ["Broker inquiry", "Direct inquiry", "Marketplace listing", "Referral", "Email inbound"]

export interface BudgetOption { id: string; label: string; factor: number }
/** Budgets a deal can be measured against. The factor scales the deal's own budget rent. */
export const BUDGET_OPTIONS: BudgetOption[] = [
  { id: "asset", label: "Asset budget", factor: 1 },
  { id: "leasing", label: "Leasing budget", factor: 0.97 },
  { id: "reforecast", label: "Reforecast", factor: 1.03 },
]
export const DEFAULT_BUDGET_IDS = ["asset"]
export const blendedFactor = (ids: string[]) => {
  const picked = BUDGET_OPTIONS.filter(b => ids.includes(b.id))
  return picked.length ? picked.reduce((t, b) => t + b.factor, 0) / picked.length : 1
}

export const DEFAULT_PROBABILITY: Record<string, number> = { Inquiry: 10, Touring: 20, Proposal: 40, LOI: 60, Legal: 80, "Lease Out": 90, Executed: 100 }

/** The team member leading the deal: the asset manager when known. */
export const dealLeads = (deal: Deal, meta: DealMeta): string[] => (meta.leads ?? [meta.lead ?? ASSET_ATTRS[deal.asset]?.assetManager ?? ""]).filter(Boolean)
export const dealLead = (deal: Deal, meta: DealMeta) => dealLeads(deal, meta).join(", ")
export const marketLine = (asset: string) => { const a = ASSET_ATTRS[asset]; return a ? `${a.market} market, ${a.submarket} submarket` : "" }

// Exclusive uses by tenant industry: a small table used when the deal's asset has no recorded exclusive that matches.
export const EXCLUSIVE_BY_INDUSTRY: Record<string, string> = {
  Retail: "Retail and grocery uses",
  Hospitality: "Food and beverage service",
  Healthcare: "Medical and clinical uses",
  "Financial services": "Retail banking branches",
  "Media and telecom": "Broadcast and studio uses",
}
export const industryOf = (tenant: string) => tenantMeta(tenant).industry

// Deterministic engagement numbers for a tenant, so the same deal always shows the same counts.
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
export function marketEngagement(deal: Deal) {
  const h = hash(deal.tenant + deal.id)
  const counts = { views: 4 + (h % 22), saves: 1 + (h % 6), inquiries: h % 5, tours: (h >> 3) % 4 }
  const sources = ["Marketplace listing", "Broker outreach", "Tenant search", "Email campaign", "Referral"]
  const activity = Array.from({ length: 5 }, (_, i) => ({
    id: i,
    what: ["Viewed the listing", "Saved the space", "Opened the flyer", "Requested a tour", "Asked a question"][(h + i) % 5],
    source: sources[(h >> i) % sources.length],
    daysAgo: 1 + ((h >> (i + 1)) % 20) + i * 2,
  }))
  return { ...counts, activity }
}
