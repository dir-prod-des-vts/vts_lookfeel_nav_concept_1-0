export type LarRegion = "US" | "UK" | "EU"

export const LAR_REGIONS: LarRegion[] = ["US", "UK", "EU"]

export const LAR_LATENCY_HOURS = 3
export const LAR_LATENCY_TOOLTIP =
  "This time indicates how recently data has been updated, hence changes after this time are not yet available in this dashboard."
export const LAR_NOTICE = "Not all of your assets have access to this report. Contact your VTS representative to upgrade all assets."

export interface LarKpi { label: string; value: string }

export interface LarPipelineRow {
  id: string
  asset: string
  date: string
  prospect: string
  stage: string
  prob: number
  type: string
  by: string
  size: number
  lcd: string
  term: number
  baseRent: number
  esc: number
  free: number
  ner: number
  lead: string
  comments: string
}

export interface LarAvailabilityRow {
  id: string
  asset: string
  space: string
  size: number
  condition: string
  daysOnMarket: number
  asking: number
}

export interface LarLeaseRollMonth { month: string; sf: number }

export interface LarRegionData {
  kpis: LarKpi[]
  pipeline: LarPipelineRow[]
  availabilities: LarAvailabilityRow[]
  leaseRoll: LarLeaseRollMonth[]
}

export const LAR_STAGES = ["Proposal", "LOI", "Lease out", "Tour"]
export const LAR_DEAL_TYPES = ["New", "Renewal", "Expansion"]

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"]

function roll(seed: number): LarLeaseRollMonth[] {
  return MONTHS.map((month, i) => ({ month, sf: 6000 + ((i * 7919 + seed * 4513) % 21000) }))
}

const US_ASSETS = ["VTS Tower Headquarters", "Empire State Building", "Salesforce Tower", "Willis Tower", "30 Hudson Yards"]
const UK_ASSETS = ["Riverside Court", "Canary Square", "Bishopsgate Place", "Holborn House"]
const EU_ASSETS = ["Hafenpark Tower", "Place Vendome Center", "Zuidas Plaza", "Gran Via Offices"]

const PROSPECTS = ["Northwind Capital", "Harbor Analytics", "Summit Legal", "Brightline Health", "Cobalt Systems", "Evergreen Partners", "Pioneer Media", "Meridian Labs"]
const LEADS = ["A. Rivera", "J. Chen", "M. Patel", "S. Okafor"]
const BROKERS = ["CBRE", "JLL", "Cushman and Wakefield", "Savills"]
const COMMENTS = ["Awaiting counter", "Reviewing draft", "Site visit scheduled", "Final terms agreed"]

function build(assets: string[], rent: number, seed: number): LarRegionData {
  const pipeline: LarPipelineRow[] = Array.from({ length: 16 }, (_, i) => {
    const baseRent = rent + ((i * 3 + seed) % 14)
    const free = 3 + ((i + seed) % 4) * 3
    const term = 36 + ((i + seed) % 4) * 12
    return {
      id: `${seed}-p${i}`,
      asset: assets[i % assets.length],
      date: `Dec ${1 + ((i * 3) % 18)}`,
      prospect: PROSPECTS[(i + seed) % PROSPECTS.length],
      stage: LAR_STAGES[(i + seed) % LAR_STAGES.length],
      prob: [25, 40, 60, 75, 90][(i + seed) % 5],
      type: LAR_DEAL_TYPES[(i + seed) % LAR_DEAL_TYPES.length],
      by: BROKERS[(i + seed) % BROKERS.length],
      size: 4500 + ((i * 2900 + seed * 700) % 36000),
      lcd: `${MONTHS[(i + 2) % 12]} 1`,
      term,
      baseRent,
      esc: 2 + ((i + seed) % 3) * 0.5,
      free,
      ner: Math.round((baseRent - (free / term) * baseRent) * 100) / 100,
      lead: LEADS[(i + seed) % LEADS.length],
      comments: COMMENTS[(i + seed) % COMMENTS.length],
    }
  })
  const availabilities: LarAvailabilityRow[] = Array.from({ length: 12 }, (_, i) => ({
    id: `${seed}-a${i}`,
    asset: assets[i % assets.length],
    space: `Floor ${2 + ((i * 5 + seed) % 40)}, suite ${100 + i * 10}`,
    size: 3000 + ((i * 4100 + seed * 900) % 42000),
    condition: ["As-is", "Pre-built", "Warm shell", "Cold dark shell"][(i + seed) % 4],
    daysOnMarket: 20 + ((i * 37 + seed * 11) % 300),
    asking: rent + 4 + ((i * 5 + seed) % 16),
  }))
  const totalAvail = availabilities.reduce((s, a) => s + a.size, 0)
  const rolled = roll(seed)
  const rollTotal = rolled.reduce((s, m) => s + m.sf, 0)
  const occ = 88 + (seed % 7) + 0.4
  return {
    kpis: [
      { label: "Total available", value: `${Math.round(totalAvail / 1000)}K SF` },
      { label: "18 mo. lease roll", value: `${Math.round(rollTotal / 1000)}K SF` },
      { label: "Avg NER YTD", value: `$${(rent - 4 + seed % 5).toFixed(2)}` },
      { label: "Occupancy", value: `${occ.toFixed(1)}%` },
      { label: "Vacancy", value: `${(100 - occ).toFixed(1)}%` },
    ],
    pipeline,
    availabilities,
    leaseRoll: rolled,
  }
}

export const LAR_DATA: Record<LarRegion, LarRegionData> = {
  US: build(US_ASSETS, 62, 1),
  UK: build(UK_ASSETS, 54, 2),
  EU: build(EU_ASSETS, 48, 3),
}
