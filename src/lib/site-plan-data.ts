import type { Space } from "@/components/stacking-plan"

// Site plan data for assets that are not stacked buildings: a single-tenant industrial campus and a small mall.
// Geometry is in SVG user units. Spaces carry the same lease fields the stacking plan uses, so the same
// filters, colors, timeline and flyout work on both plans.

export type SiteSpace = Space & { x: number; y: number; w: number; h: number }

export type SiteBuilding = {
  /** Number passed to the shared flyout and clearing scope. */
  number: number
  name: string
  /** Short label shown on the map above the building. */
  tag: string
  kind: "building" | "pad" | "yard"
  x: number
  y: number
  w: number
  h: number
  spaces: SiteSpace[]
}

export type SiteFeature = {
  kind: "road" | "asphalt" | "parking" | "lawn" | "dock" | "parcel"
  x: number
  y: number
  w: number
  h: number
  label?: string
}

export type SitePlanData = {
  assetId: string
  width: number
  height: number
  acres: number
  features: SiteFeature[]
  buildings: SiteBuilding[]
}

const IND = "Logistics"

const ROFO_PAD = {
  tenant: "Medline Industries",
  suite: "Bldg 1",
  optionType: "ROFO",
  priority: 1,
  details: [
    { label: "Trigger", value: "Landlord offers the expansion pad to market" },
    { label: "Response Period", value: "30 days written notice" },
    { label: "Priority", value: "1st right" },
    { label: "Rent Basis", value: "Prevailing market rent" },
  ],
}

const ROFO_B5 = {
  tenant: "Planet Fitness",
  suite: "B2",
  optionType: "ROFO",
  priority: 1,
  details: [
    { label: "Trigger", value: "Adjacent space becomes available" },
    { label: "Response Period", value: "20 days written notice" },
    { label: "Priority", value: "1st right" },
    { label: "Rent Basis", value: "Prevailing market rent" },
  ],
}

const enc = (tenant: string, suite: string, optionType: string, priority: number, trigger: string, response: string) => ({
  tenant, suite, optionType, priority,
  details: [
    { label: "Trigger", value: trigger },
    { label: "Response Period", value: response },
    { label: "Priority", value: priority === 1 ? "1st right" : `${priority}nd right` },
    { label: "Rent Basis", value: "Prevailing market rent" },
  ],
})

const NNN = 9.5
const retail = (base: number) => ({ baseRent: base, grossRent: +(base + NNN).toFixed(2), inPlaceRent: base })

const PORT_NEWARK: SitePlanData = {
  assetId: "port-newark",
  width: 920,
  height: 620,
  acres: 38.5,
  features: [
    { kind: "parcel", x: 20, y: 20, w: 880, h: 530, label: "Port Newark Distribution Center, 38.5 acres" },
    { kind: "road", x: 0, y: 566, w: 920, h: 44, label: "Doremus Ave" },
    { kind: "asphalt", x: 195, y: 60, w: 520, h: 100, label: "Trailer parking, 84 stalls" },
    { kind: "asphalt", x: 195, y: 400, w: 520, h: 76, label: "Truck court" },
    { kind: "parking", x: 195, y: 486, w: 330, h: 60, label: "Employee parking, 220 spaces" },
    { kind: "lawn", x: 560, y: 486, w: 155, h: 60 },
    { kind: "asphalt", x: 745, y: 400, w: 110, h: 76 },
    ...Array.from({ length: 12 }, (_, i): SiteFeature => ({ kind: "dock", x: 207 + i * 42, y: 395, w: 22, h: 8 })),
  ],
  buildings: [
    {
      number: 1,
      name: "Building 1",
      tag: "Distribution center",
      kind: "building",
      x: 195, y: 170, w: 520, h: 230,
      spaces: [
        {
          suite: "Bldg 1", sf: 412000, tenant: "Medline Industries", standardizedTenant: "Medline Industries", industry: IND,
          baseRent: 16.75, grossRent: 19.4, inPlaceRent: 16.75, lcd: "03/01/21", lxd: "02/28/32", expBucket: "2030",
          leaseOptions: ["Renewal Option", "ROFO"], deals: 1, dealNote: "Medline Industries | Renewal talks",
          x: 195, y: 170, w: 520, h: 230,
        },
      ],
    },
    {
      number: 2,
      name: "Expansion pad",
      tag: "Pad A",
      kind: "pad",
      x: 50, y: 170, w: 120, h: 230,
      spaces: [
        {
          suite: "Pad A", sf: 96000, expBucket: "available", listed: true, daysListed: 118, daysVacant: 118, deals: 1,
          dealNote: "Medline Industries | Expansion proposal", internalNote: "Build-to-suit, pad ready, utilities stubbed",
          encumbrances: [ROFO_PAD],
          x: 50, y: 170, w: 120, h: 230,
        },
      ],
    },
    {
      number: 3,
      name: "Trailer yard",
      tag: "Yard 1",
      kind: "yard",
      x: 745, y: 170, w: 110, h: 230,
      spaces: [
        {
          suite: "Yard 1", sf: 87120, tenant: "Medline Industries", standardizedTenant: "Medline Industries", industry: IND,
          baseRent: 2.4, grossRent: 2.9, inPlaceRent: 2.4, lcd: "03/01/21", lxd: "02/28/32", expBucket: "2030",
          leaseOptions: ["Renewal Option"],
          x: 745, y: 170, w: 110, h: 230,
        },
      ],
    },
  ],
}

const HARBOR_SQUARE: SitePlanData = {
  assetId: "harbor-square",
  width: 1000,
  height: 680,
  acres: 14.2,
  features: [
    { kind: "parcel", x: 20, y: 20, w: 960, h: 590, label: "Harbor Square Mall, 14.2 acres" },
    { kind: "road", x: 0, y: 626, w: 1000, h: 54, label: "Post Rd" },
    { kind: "parking", x: 60, y: 200, w: 760, h: 290, label: "Parking, 640 spaces" },
    { kind: "lawn", x: 690, y: 510, w: 280, h: 90, label: "Pylon sign" },
    { kind: "asphalt", x: 60, y: 490, w: 600, h: 10 },
  ],
  buildings: [
    {
      number: 1,
      name: "Building A",
      tag: "Anchors",
      kind: "building",
      x: 60, y: 70, w: 560, h: 110,
      spaces: [
        {
          suite: "A1", sf: 38000, tenant: "Burlington Stores", standardizedTenant: "Burlington Stores", industry: "Retail",
          ...retail(14.5), lcd: "08/01/19", lxd: "07/31/29", expBucket: "2029", leaseOptions: ["Renewal Option", "Termination Option"],
          dba: "Burlington Coat Factory", internalNote: "Co-tenancy clause tied to Marshalls occupancy", deals: 1, dealNote: "Burlington Stores | Renewal inquiry", x: 60, y: 70, w: 330, h: 110,
        },
        {
          suite: "A2", sf: 26500, tenant: "Marshalls", standardizedTenant: "Marshalls", industry: "Retail",
          ...retail(16), lcd: "03/01/18", lxd: "02/28/27", expBucket: "2027", leaseOptions: ["Renewal Option"],
          encumbrances: [enc("Burlington Stores", "A1", "Termination Option", 1, "Marshalls goes dark or vacates", "90 days written notice")],
          deals: 1, dealNote: "Marshalls | Renewal LOI", x: 390, y: 70, w: 230, h: 110,
        },
      ],
    },
    {
      number: 2,
      name: "Building B",
      tag: "Junior anchors and restaurants",
      kind: "building",
      x: 60, y: 500, w: 600, h: 90,
      spaces: [
        {
          suite: "B1", sf: 12000, tenant: "Petco", standardizedTenant: "Petco", industry: "Retail",
          ...retail(24), dba: "Petco Animal Supplies", lcd: "06/01/20", lxd: "05/31/30", expBucket: "2030", leaseOptions: ["Renewal Option"],
          encumbrances: [enc("Planet Fitness", "B2", "ROFO", 1, "Landlord offers the space to market", "20 days written notice")],
          x: 60, y: 500, w: 162, h: 90,
        },
        {
          suite: "B2", sf: 18500, tenant: "Planet Fitness", standardizedTenant: "Planet Fitness", industry: "Fitness",
          ...retail(15.5), lcd: "01/01/21", lxd: "12/31/30", expBucket: "2030", leaseOptions: ["Renewal Option", "ROFO"],
          deals: 1, dealNote: "Planet Fitness | Expansion proposal", x: 222, y: 500, w: 251, h: 90,
        },
        {
          suite: "B3", sf: 4200, tenant: "Panera Bread", standardizedTenant: "Panera Bread", industry: "Food & Beverage",
          ...retail(38), lcd: "05/01/17", lxd: "04/30/27", expBucket: "2027", leaseOptions: ["Renewal Option"],
          encumbrances: [enc("Chipotle", "B4", "Expansion Option", 1, "Space becomes available", "30 days written notice")],
          x: 473, y: 500, w: 57, h: 90,
        },
        {
          suite: "B4", sf: 2800, tenant: "Chipotle", standardizedTenant: "Chipotle Mexican Grill", industry: "Food & Beverage",
          ...retail(42), lcd: "02/01/22", lxd: "01/31/32", expBucket: "2030", leaseOptions: ["Renewal Option", "Expansion Option"],
          x: 530, y: 500, w: 38, h: 90,
        },
        {
          suite: "B5", sf: 6800, expBucket: "vacant", listed: true, daysListed: 140, daysVacant: 140, deals: 1,
          dealNote: "Planet Fitness | Expansion proposal", internalNote: "Planet Fitness expansion under review", encumbrances: [ROFO_B5, enc("Chipotle", "B4", "Expansion Option", 2, "Adjacent space becomes available", "30 days written notice")], x: 568, y: 500, w: 92, h: 90,
        },
      ],
    },
    {
      number: 3,
      name: "Building C",
      tag: "In-line shops",
      kind: "building",
      x: 850, y: 200, w: 90, h: 280,
      spaces: [
        {
          suite: "C1", sf: 3100, tenant: "Verizon", standardizedTenant: "Verizon Wireless", industry: "Services",
          ...retail(46), dba: "Verizon Wireless Store", lcd: "10/01/19", lxd: "06/30/27", expBucket: "2027", leaseOptions: ["Renewal Option", "ROFR"],
          deals: 1, dealNote: "Verizon | Renewal touring", x: 850, y: 200, w: 90, h: 82,
        },
        {
          suite: "C2", sf: 1900, tenant: "Sally Beauty", standardizedTenant: "Sally Beauty", industry: "Retail",
          ...retail(34), lcd: "04/01/21", lxd: "03/31/28", expBucket: "2028", leaseOptions: ["Renewal Option"],
          encumbrances: [enc("Verizon", "C1", "ROFR", 1, "Third party offer received", "10 business days")],
          x: 850, y: 282, w: 90, h: 50,
        },
        {
          suite: "C3", sf: 1400, tenant: "Great Clips", standardizedTenant: "Great Clips", industry: "Services",
          ...retail(36), lcd: "09/01/20", lxd: "08/31/27", expBucket: "2027", leaseOptions: ["Renewal Option", "Expansion Option"],
          x: 850, y: 332, w: 90, h: 37,
        },
        {
          suite: "C4", sf: 1800, tenant: "GameStop", standardizedTenant: "GameStop", industry: "Retail",
          ...retail(32), lcd: "11/01/22", lxd: "10/31/27", expBucket: "2027", leaseOptions: ["Renewal Option", "ROFR"],
          x: 850, y: 369, w: 90, h: 48,
        },
        {
          suite: "C5", sf: 2400, expBucket: "available", listed: true, daysListed: 62, daysVacant: 62, deals: 1,
          dealNote: "Sweetgreen | Inquiry", encumbrances: [enc("Great Clips", "C3", "Expansion Option", 1, "Space becomes available", "30 days written notice"), enc("GameStop", "C4", "ROFR", 2, "Third party offer received", "10 business days")], x: 850, y: 417, w: 90, h: 63,
        },
      ],
    },
    {
      number: 4,
      name: "Outparcels",
      tag: "Pads",
      kind: "building",
      x: 700, y: 70, w: 240, h: 80,
      spaces: [
        {
          suite: "D1", sf: 2200, tenant: "Dunkin'", standardizedTenant: "Dunkin' Brands", industry: "Food & Beverage",
          ...retail(62), dba: "Dunkin' Donuts", internalNote: "Drive-thru pad, exclusive on coffee", lcd: "04/01/20", lxd: "03/31/30", expBucket: "2030", leaseOptions: ["Renewal Option"],
          x: 700, y: 70, w: 90, h: 70,
        },
        {
          suite: "D2", sf: 3800, tenant: "Chase Bank", standardizedTenant: "JPMorgan Chase", industry: "Financial Services",
          ...retail(58), lcd: "07/01/16", lxd: "06/30/31", expBucket: "2030", leaseOptions: ["Renewal Option"],
          x: 820, y: 70, w: 120, h: 80,
        },
      ],
    },
  ],
}


type Draft = Omit<SiteSpace, "x" | "y" | "w" | "h">
type Rect = { x: number; y: number; w: number; h: number }

/** Lays spaces out inside a building in proportion to their area. */
function split(r: Rect, horizontal: boolean, items: Draft[]): SiteSpace[] {
  const total = items.reduce((a, i) => a + i.sf, 0)
  let at = 0
  return items.map((it, idx) => {
    const last = idx === items.length - 1
    const len = horizontal ? r.w : r.h
    const size = last ? len - at : Math.round((it.sf / total) * len)
    const cell = horizontal ? { x: r.x + at, y: r.y, w: size, h: r.h } : { x: r.x, y: r.y + at, w: r.w, h: size }
    at += size
    return { ...it, ...cell }
  })
}

const bucketOf = (lxd: string): Space["expBucket"] => {
  const y = 2000 + Number(lxd.slice(-2))
  return y <= 2026 ? "2026" : y >= 2030 ? "2030" : (String(y) as Space["expBucket"])
}

const lease = (tenant: string, suite: string, sf: number, industry: string, base: number, lcd: string, lxd: string, extra: Partial<Draft> = {}): Draft => ({
  suite, sf, tenant, standardizedTenant: tenant, industry,
  baseRent: base, grossRent: +(base + 3).toFixed(2), inPlaceRent: base, lcd, lxd, expBucket: bucketOf(lxd),
  leaseOptions: ["Renewal Option"], ...extra,
})

const open = (suite: string, sf: number, days: number, extra: Partial<Draft> = {}): Draft => ({
  suite, sf, expBucket: "available", listed: true, daysListed: days, daysVacant: days, ...extra,
})

const dock = (x: number, y: number, count: number, gap: number): SiteFeature[] =>
  Array.from({ length: count }, (_, i): SiteFeature => ({ kind: "dock", x: x + i * gap, y, w: 22, h: 8 }))

const MEADOWLANDS: SitePlanData = {
  assetId: "meadowlands",
  width: 920,
  height: 620,
  acres: 31.4,
  features: [
    { kind: "parcel", x: 20, y: 20, w: 880, h: 530, label: "Meadowlands Logistics Center, 31.4 acres" },
    { kind: "road", x: 0, y: 566, w: 920, h: 44, label: "Murray Hill Pkwy" },
    { kind: "asphalt", x: 120, y: 60, w: 560, h: 100, label: "Trailer parking, 96 stalls" },
    { kind: "asphalt", x: 120, y: 400, w: 560, h: 76, label: "Truck court" },
    { kind: "parking", x: 120, y: 486, w: 360, h: 60, label: "Employee parking, 260 spaces" },
    { kind: "lawn", x: 520, y: 486, w: 160, h: 60 },
    ...dock(132, 395, 13, 42),
  ],
  buildings: [
    {
      number: 1, name: "Building 1", tag: "Bulk distribution", kind: "building", x: 120, y: 170, w: 560, h: 230,
      spaces: split({ x: 120, y: 170, w: 560, h: 230 }, true, [
        lease("Wayfair", "100", 210000, "E-commerce", 15.75, "06/01/21", "05/31/29", { deals: 1, dealNote: "Wayfair | Expansion inquiry", leaseOptions: ["Renewal Option", "ROFO"] }),
        lease("DHL Supply Chain", "200", 180000, "Logistics", 15.25, "09/01/20", "08/31/27", { deals: 1, dealNote: "DHL Supply Chain | Renewal proposal", leaseOptions: ["Renewal Option", "Expansion Option"] }),
        open("300", 150000, 96, {
          deals: 2, dealNote: "Chewy | Touring", internalNote: "Divisible to 75,000 sf",
          encumbrances: [enc("Wayfair", "100", "ROFO", 1, "Landlord offers the space to market", "30 days written notice"), enc("DHL Supply Chain", "200", "Expansion Option", 2, "Space becomes available", "30 days written notice")],
        }),
      ]),
    },
    {
      number: 2, name: "Yard A", tag: "Outdoor storage", kind: "yard", x: 710, y: 170, w: 110, h: 230,
      spaces: split({ x: 710, y: 170, w: 110, h: 230 }, true, [lease("Ryder System", "Yard A", 130680, "Logistics", 2.1, "01/01/22", "12/31/28")]),
    },
  ],
}

const LEHIGH: SitePlanData = {
  assetId: "lehigh-commerce",
  width: 1000,
  height: 680,
  acres: 42.8,
  features: [
    { kind: "parcel", x: 20, y: 20, w: 960, h: 590, label: "Lehigh Commerce Park, 42.8 acres" },
    { kind: "road", x: 0, y: 626, w: 1000, h: 54, label: "Commerce Way" },
    { kind: "asphalt", x: 60, y: 300, w: 560, h: 90, label: "Truck court" },
    { kind: "asphalt", x: 700, y: 60, w: 230, h: 30, label: "Trailer parking" },
    { kind: "asphalt", x: 700, y: 300, w: 230, h: 90, label: "Truck court" },
    { kind: "parking", x: 60, y: 420, w: 400, h: 90, label: "Employee parking, 310 spaces" },
    { kind: "parking", x: 520, y: 420, w: 410, h: 90, label: "Employee parking, 180 spaces" },
    { kind: "lawn", x: 60, y: 530, w: 870, h: 70 },
    ...dock(72, 290, 13, 42),
    ...dock(712, 290, 5, 44),
  ],
  buildings: [
    {
      number: 1, name: "Building A", tag: "Bulk distribution", kind: "building", x: 60, y: 100, w: 560, h: 190,
      spaces: split({ x: 60, y: 100, w: 560, h: 190 }, true, [
        lease("Chewy", "A1", 160000, "E-commerce", 8.6, "04/01/19", "03/31/28", { deals: 1, dealNote: "Chewy | Renewal inquiry", leaseOptions: ["Renewal Option", "ROFO"] }),
        lease("Lowe's Companies", "A2", 100000, "Retail", 8.4, "11/01/21", "10/31/30", { leaseOptions: ["Renewal Option", "Expansion Option"] }),
        open("A3", 60000, 210, {
          deals: 1, dealNote: "Home Depot | Proposal", internalNote: "Cross-dock capable",
          encumbrances: [enc("Chewy", "A1", "ROFO", 1, "Landlord offers the space to market", "30 days written notice"), enc("Lowe's Companies", "A2", "Expansion Option", 2, "Space becomes available", "30 days written notice")],
        }),
      ]),
    },
    {
      number: 2, name: "Building B", tag: "Cross-dock", kind: "building", x: 700, y: 100, w: 230, h: 190,
      spaces: split({ x: 700, y: 100, w: 230, h: 190 }, false, [
        lease("Amazon", "B1", 75000, "E-commerce", 9.1, "03/01/22", "02/28/32"),
        lease("Sysco", "B2", 75000, "Food & Beverage", 8.95, "07/01/20", "06/30/27", { deals: 1, dealNote: "Sysco | Renewal LOI" }),
      ]),
    },
  ],
}

const ONTARIO: SitePlanData = {
  assetId: "ontario-terminal",
  width: 920,
  height: 620,
  acres: 22.6,
  features: [
    { kind: "parcel", x: 20, y: 20, w: 880, h: 530, label: "Ontario Cross-Dock Terminal, 22.6 acres" },
    { kind: "road", x: 0, y: 566, w: 920, h: 44, label: "E Jurupa St" },
    { kind: "asphalt", x: 120, y: 50, w: 540, h: 90, label: "Trailer staging" },
    { kind: "asphalt", x: 120, y: 410, w: 540, h: 66, label: "Truck court" },
    { kind: "parking", x: 120, y: 486, w: 340, h: 60, label: "Employee parking, 190 spaces" },
    { kind: "lawn", x: 500, y: 486, w: 160, h: 60 },
    ...dock(132, 145, 12, 44),
    ...dock(132, 397, 12, 44),
  ],
  buildings: [
    {
      number: 1, name: "Building 1", tag: "Cross-dock terminal", kind: "building", x: 120, y: 150, w: 540, h: 250,
      spaces: split({ x: 120, y: 150, w: 540, h: 250 }, true, [
        lease("XPO Logistics", "Bldg 1", 285000, "Logistics", 14.4, "02/01/20", "01/31/27", { deals: 1, dealNote: "XPO Logistics | Renewal proposal", leaseOptions: ["Renewal Option", "ROFO"] }),
      ]),
    },
    {
      number: 2, name: "Trailer lot", tag: "Lot 1", kind: "yard", x: 690, y: 150, w: 170, h: 250,
      spaces: split({ x: 690, y: 150, w: 170, h: 250 }, true, [
        lease("Penske Truck Leasing", "Lot 1", 120000, "Logistics", 3.6, "06/01/23", "05/31/28", {
          deals: 1, dealNote: "Penske Truck Leasing | Expansion inquiry",
          encumbrances: [enc("XPO Logistics", "Bldg 1", "ROFO", 1, "Landlord offers the lot to market", "30 days written notice")],
        }),
      ]),
    },
  ],
}

const ALLIANCE: SitePlanData = {
  assetId: "alliance-flex",
  width: 1000,
  height: 680,
  acres: 12.9,
  features: [
    { kind: "parcel", x: 20, y: 20, w: 960, h: 590, label: "Alliance Flex Park, 12.9 acres" },
    { kind: "road", x: 0, y: 626, w: 1000, h: 54, label: "Alliance Gateway" },
    { kind: "parking", x: 80, y: 210, w: 400, h: 70, label: "Parking, 120 spaces" },
    { kind: "asphalt", x: 80, y: 60, w: 400, h: 20 },
    { kind: "parking", x: 80, y: 420, w: 400, h: 70, label: "Parking, 110 spaces" },
    { kind: "asphalt", x: 560, y: 60, w: 30, h: 360 },
    { kind: "parking", x: 760, y: 90, w: 180, h: 320, label: "Parking, 140 spaces" },
    { kind: "lawn", x: 80, y: 520, w: 860, h: 80 },
    ...dock(92, 200, 8, 46),
    ...dock(92, 410, 7, 46),
  ],
  buildings: [
    {
      number: 1, name: "Building 1", tag: "Flex", kind: "building", x: 80, y: 90, w: 400, h: 110,
      spaces: split({ x: 80, y: 90, w: 400, h: 110 }, true, [
        lease("Sherwin-Williams", "101", 12000, "Retail", 11.5, "03/01/21", "02/28/28"),
        lease("Ferguson", "102", 8000, "Distribution", 11.75, "07/01/22", "06/30/27", { deals: 1, dealNote: "Ferguson | Renewal LOI", leaseOptions: ["Renewal Option", "ROFO"] }),
        open("103", 8000, 75, { encumbrances: [enc("Ferguson", "102", "ROFO", 1, "Adjacent space becomes available", "20 days written notice")], deals: 1, dealNote: "Uline | Proposal" }),
        lease("Grainger", "104", 10000, "Distribution", 12, "05/01/21", "04/30/29", { deals: 1, dealNote: "Grainger | Expansion inquiry" }),
      ]),
    },
    {
      number: 2, name: "Building 2", tag: "Flex", kind: "building", x: 80, y: 300, w: 400, h: 110,
      spaces: split({ x: 80, y: 300, w: 400, h: 110 }, true, [
        lease("FedEx Ground", "201", 15000, "Logistics", 12.25, "10/01/19", "09/30/28"),
        lease("Tesla", "202", 9000, "Automotive", 13, "02/01/23", "01/31/33", { leaseOptions: ["Renewal Option", "ROFR"] }),
        open("203", 9000, 40, { encumbrances: [enc("Tesla", "202", "ROFR", 1, "Third party offer received", "10 business days")], deals: 1, dealNote: "Tractor Supply | Inquiry" }),
      ]),
    },
    {
      number: 3, name: "Building 3", tag: "Flex", kind: "building", x: 610, y: 90, w: 120, h: 320,
      spaces: split({ x: 610, y: 90, w: 120, h: 320 }, false, [
        lease("Carrier Enterprise", "301", 20000, "Distribution", 11.25, "08/01/20", "07/31/27", { deals: 1, dealNote: "Carrier Enterprise | Renewal touring" }),
        lease("Lennox International", "302", 10000, "Manufacturing", 11.4, "04/01/22", "03/31/30"),
      ]),
    },
  ],
}

// ── Retail portfolio ──────────────────────────────────────────────────────────

/** Retail lease: base rent plus a typical NNN load. */
const shop = (tenant: string, suite: string, sf: number, industry: string, base: number, lcd: string, lxd: string, extra: Partial<Draft> = {}): Draft =>
  lease(tenant, suite, sf, industry, base, lcd, lxd, { grossRent: +(base + NNN).toFixed(2), ...extra })

const CEDAR_GROVE: SitePlanData = {
  assetId: "cedar-grove",
  width: 1000,
  height: 680,
  acres: 22.4,
  features: [
    { kind: "parcel", x: 20, y: 20, w: 960, h: 590, label: "Cedar Grove Power Center, 22.4 acres" },
    { kind: "road", x: 0, y: 626, w: 1000, h: 54, label: "Research Blvd" },
    { kind: "parking", x: 60, y: 200, w: 700, h: 270, label: "Parking, 1,120 spaces" },
    { kind: "lawn", x: 780, y: 560, w: 190, h: 40, label: "Pylon sign" },
    { kind: "asphalt", x: 60, y: 470, w: 700, h: 10 },
  ],
  buildings: [
    {
      number: 1, name: "Building A", tag: "Anchors", kind: "building", x: 60, y: 70, w: 700, h: 120,
      spaces: split({ x: 60, y: 70, w: 700, h: 120 }, true, [
        shop("Target", "A1", 125000, "Retail", 11.5, "02/01/15", "01/31/35", { leaseOptions: ["Renewal Option"], internalNote: "Ground lease pad, owned box", dba: "Target Store" }),
        shop("Best Buy", "A2", 32000, "Retail", 17, "09/01/16", "08/31/28", { leaseOptions: ["Renewal Option", "Termination Option"], deals: 1, dealNote: "Best Buy | Renewal LOI" }),
        shop("Ross Dress for Less", "A3", 24000, "Retail", 15.5, "03/01/19", "02/28/29", { leaseOptions: ["Renewal Option"], encumbrances: [enc("Best Buy", "A2", "Termination Option", 1, "Ross goes dark or vacates", "90 days written notice")] }),
        shop("PetSmart", "A4", 20000, "Retail", 16, "06/01/18", "05/31/28", { leaseOptions: ["Renewal Option", "ROFR"], deals: 1, dealNote: "PetSmart | Renewal inquiry" }),
        open("A5", 14000, 74, { deals: 1, dealNote: "Dick's Sporting Goods | Touring", internalNote: "Former Bed Bath & Beyond box, divisible", encumbrances: [enc("PetSmart", "A4", "ROFR", 1, "Third party offer received", "10 business days"), enc("Ross Dress for Less", "A3", "Expansion Option", 2, "Adjacent space becomes available", "30 days written notice")] }),
      ]),
    },
    {
      number: 2, name: "Building B", tag: "Junior anchors and shops", kind: "building", x: 60, y: 480, w: 700, h: 90,
      spaces: split({ x: 60, y: 480, w: 700, h: 90 }, true, [
        shop("Ulta Beauty", "B1", 10500, "Retail", 28, "04/01/20", "03/31/30", { leaseOptions: ["Renewal Option"] }),
        shop("Five Below", "B2", 9500, "Retail", 24, "08/01/21", "07/31/31", { leaseOptions: ["Renewal Option", "Expansion Option"] }),
        shop("Michaels", "B3", 18000, "Retail", 13, "10/01/17", "09/30/27", { leaseOptions: ["Renewal Option"], deals: 1, dealNote: "Michaels | Renewal talks" }),
        shop("Old Navy", "B4", 15000, "Retail", 18, "05/01/19", "04/30/29", { leaseOptions: ["Renewal Option", "Termination Option"] }),
        { ...open("B5", 6200, 130, { deals: 1, dealNote: "Ulta Beauty | Expansion proposal", encumbrances: [enc("Ulta Beauty", "B1", "ROFO", 1, "Landlord offers the space to market", "20 days written notice")] }), expBucket: "vacant" as const },
        shop("Sport Clips", "B6", 1500, "Services", 34, "03/01/22", "02/28/27"),
        shop("Verizon", "B7", 3000, "Services", 38, "11/01/20", "10/31/30", { dba: "Verizon Wireless Store" }),
      ]),
    },
    {
      number: 3, name: "Building C", tag: "Outparcels", kind: "building", x: 800, y: 200, w: 150, h: 330,
      spaces: split({ x: 800, y: 200, w: 150, h: 330 }, false, [
        shop("Chick-fil-A", "C1", 4900, "Food & Beverage", 72, "06/01/18", "05/31/33", { internalNote: "Double drive-thru pad" }),
        shop("Starbucks", "C2", 2200, "Food & Beverage", 66, "09/01/21", "08/31/31", { dba: "Starbucks Coffee" }),
        shop("Chase Bank", "C3", 3800, "Financial Services", 58, "07/01/16", "06/30/31"),
        open("C4", 3000, 45, { deals: 1, dealNote: "Raising Cane's | LOI", internalNote: "Pad ready, drive-thru approved" }),
      ]),
    },
  ],
}

const LAKESHORE_VILLAGE: SitePlanData = {
  assetId: "lakeshore-village",
  width: 1000,
  height: 680,
  acres: 11.8,
  features: [
    { kind: "parcel", x: 20, y: 20, w: 960, h: 590, label: "Lakeshore Village, 11.8 acres" },
    { kind: "road", x: 0, y: 626, w: 1000, h: 54, label: "Ogden Ave" },
    { kind: "parking", x: 60, y: 200, w: 640, h: 270, label: "Parking, 710 spaces" },
    { kind: "lawn", x: 740, y: 540, w: 230, h: 60, label: "Monument sign" },
    { kind: "asphalt", x: 60, y: 470, w: 640, h: 10 },
  ],
  buildings: [
    {
      number: 1, name: "Building A", tag: "Grocery anchor", kind: "building", x: 60, y: 70, w: 640, h: 120,
      spaces: split({ x: 60, y: 70, w: 640, h: 120 }, true, [
        shop("Whole Foods Market", "A1", 45000, "Retail", 19, "10/01/18", "09/30/38", { leaseOptions: ["Renewal Option", "ROFR"], internalNote: "Exclusive on natural grocery", dba: "Whole Foods" }),
        shop("HomeGoods", "A2", 22000, "Retail", 14, "04/01/19", "03/31/29", { leaseOptions: ["Renewal Option"], deals: 1, dealNote: "HomeGoods | Renewal LOI" }),
        shop("CVS Pharmacy", "A3", 13000, "Retail", 27, "01/01/17", "12/31/31", { leaseOptions: ["Renewal Option", "Termination Option"], dba: "CVS" }),
        shop("Dollar Tree", "A4", 9000, "Retail", 13.5, "07/01/20", "06/30/27", { leaseOptions: ["Renewal Option"], encumbrances: [enc("HomeGoods", "A2", "Expansion Option", 1, "Space becomes available", "30 days written notice")] }),
        open("A5", 8000, 88, { deals: 1, dealNote: "Trader Joe's | Touring", encumbrances: [enc("Whole Foods Market", "A1", "ROFR", 1, "Third party grocery offer received", "10 business days")] }),
      ]),
    },
    {
      number: 2, name: "Building B", tag: "In-line shops", kind: "building", x: 60, y: 480, w: 640, h: 90,
      spaces: split({ x: 60, y: 480, w: 640, h: 90 }, true, [
        shop("Panera Bread", "B1", 4400, "Food & Beverage", 40, "05/01/18", "04/30/28", { leaseOptions: ["Renewal Option"] }),
        shop("Chipotle", "B2", 2400, "Food & Beverage", 44, "02/01/22", "01/31/32", { leaseOptions: ["Renewal Option", "Expansion Option"], standardizedTenant: "Chipotle Mexican Grill" }),
        shop("Great Clips", "B3", 1300, "Services", 36, "09/01/21", "08/31/26"),
        shop("Massage Envy", "B4", 3200, "Services", 32, "03/01/20", "02/28/30"),
        shop("Verizon", "B5", 2800, "Services", 40, "10/01/19", "09/30/29", { dba: "Verizon Wireless Store", leaseOptions: ["Renewal Option", "ROFR"], deals: 1, dealNote: "Verizon | Renewal touring" }),
        shop("Orangetheory Fitness", "B6", 3600, "Fitness", 26, "06/01/21", "05/31/31", { leaseOptions: ["Renewal Option"] }),
        shop("The UPS Store", "B7", 1500, "Services", 33, "08/01/17", "07/31/27"),
        open("B8", 2200, 52, { deals: 1, dealNote: "Sweetgreen | Inquiry", encumbrances: [enc("Chipotle", "B2", "Expansion Option", 1, "Adjacent space becomes available", "30 days written notice"), enc("Panera Bread", "B1", "ROFO", 2, "Landlord offers the space to market", "20 days written notice")] }),
        shop("Supercuts", "B9", 1400, "Services", 35, "11/01/22", "10/31/27"),
      ]),
    },
    {
      number: 3, name: "Building C", tag: "Outparcels", kind: "building", x: 760, y: 200, w: 170, h: 320,
      spaces: split({ x: 760, y: 200, w: 170, h: 320 }, false, [
        shop("Starbucks", "C1", 2000, "Food & Beverage", 68, "05/01/20", "04/30/30", { dba: "Starbucks Coffee" }),
        shop("Chase Bank", "C2", 3600, "Financial Services", 56, "08/01/16", "07/31/31"),
        shop("Raising Cane's", "C3", 3200, "Food & Beverage", 70, "01/01/23", "12/31/37", { internalNote: "Drive-thru pad" }),
        open("C4", 2800, 33, { internalNote: "Pad site, utilities stubbed" }),
      ]),
    },
  ],
}

const SUNSET_PLAZA: SitePlanData = {
  assetId: "sunset-plaza",
  width: 1000,
  height: 680,
  acres: 16.5,
  features: [
    { kind: "parcel", x: 20, y: 20, w: 960, h: 590, label: "Sunset Plaza, 16.5 acres" },
    { kind: "road", x: 0, y: 626, w: 1000, h: 54, label: "Scottsdale Rd" },
    { kind: "lawn", x: 120, y: 210, w: 560, h: 260, label: "Central courtyard" },
    { kind: "parking", x: 790, y: 540, w: 180, h: 60, label: "Parking structure, 900 spaces" },
  ],
  buildings: [
    {
      number: 1, name: "Building A", tag: "Fashion and home", kind: "building", x: 60, y: 70, w: 700, h: 120,
      spaces: split({ x: 60, y: 70, w: 700, h: 120 }, true, [
        shop("Restoration Hardware", "A1", 28000, "Retail", 52, "11/01/19", "10/31/34", { leaseOptions: ["Renewal Option"], dba: "RH Gallery" }),
        shop("Anthropologie", "A2", 11000, "Retail", 58, "03/01/20", "02/28/30", { leaseOptions: ["Renewal Option", "Termination Option"] }),
        shop("Williams-Sonoma", "A3", 8000, "Retail", 62, "05/01/18", "04/30/28", { leaseOptions: ["Renewal Option"], deals: 1, dealNote: "Williams-Sonoma | Renewal proposal" }),
        shop("Sephora", "A4", 5200, "Retail", 78, "09/01/21", "08/31/31", { leaseOptions: ["Renewal Option", "ROFR"] }),
        shop("Free People", "A5", 5800, "Retail", 68, "02/01/22", "01/31/32", { leaseOptions: ["Renewal Option"] }),
        shop("Lululemon", "A6", 4500, "Retail", 85, "10/01/20", "09/30/30", { leaseOptions: ["Renewal Option", "Expansion Option"], dba: "lululemon athletica", encumbrances: [enc("Sephora", "A4", "ROFR", 1, "Third party offer received", "10 business days")] }),
      ]),
    },
    {
      number: 2, name: "Building B", tag: "Restaurants", kind: "building", x: 60, y: 500, w: 700, h: 90,
      spaces: split({ x: 60, y: 500, w: 700, h: 90 }, true, [
        shop("The Cheesecake Factory", "B1", 9500, "Food & Beverage", 48, "04/01/19", "03/31/34", { leaseOptions: ["Renewal Option"] }),
        shop("True Food Kitchen", "B2", 7200, "Food & Beverage", 52, "08/01/21", "07/31/31", { leaseOptions: ["Renewal Option", "Expansion Option"] }),
        shop("Shake Shack", "B3", 3600, "Food & Beverage", 66, "06/01/20", "05/31/30", { leaseOptions: ["Renewal Option"], deals: 1, dealNote: "Shake Shack | Expansion proposal" }),
        shop("Sweetgreen", "B4", 2800, "Food & Beverage", 64, "01/01/22", "12/31/31", { leaseOptions: ["Renewal Option", "Termination Option"] }),
        { ...open("B5", 4200, 150, { deals: 1, dealNote: "Blue Bottle Coffee | Touring", internalNote: "Patio frontage, second generation restaurant", encumbrances: [enc("Shake Shack", "B3", "Expansion Option", 1, "Adjacent space becomes available", "30 days written notice"), enc("True Food Kitchen", "B2", "ROFO", 2, "Landlord offers the space to market", "20 days written notice")] }), expBucket: "vacant" as const },
        shop("Starbucks", "B6", 2000, "Food & Beverage", 70, "03/01/21", "02/28/31", { dba: "Starbucks Coffee" }),
      ]),
    },
    {
      number: 3, name: "Building C", tag: "Home and wellness", kind: "building", x: 800, y: 200, w: 150, h: 300,
      spaces: split({ x: 800, y: 200, w: 150, h: 300 }, false, [
        shop("Pottery Barn", "C1", 14000, "Retail", 44, "07/01/18", "06/30/28", { leaseOptions: ["Renewal Option", "ROFO"] }),
        shop("Madewell", "C2", 4000, "Retail", 72, "02/01/21", "01/31/31", { leaseOptions: ["Renewal Option"] }),
        shop("Warby Parker", "C3", 2200, "Retail", 80, "09/01/22", "08/31/32", { leaseOptions: ["Renewal Option"] }),
        open("C4", 5400, 88, { deals: 1, dealNote: "Alo Yoga | LOI", encumbrances: [enc("Pottery Barn", "C1", "ROFO", 1, "Landlord offers the space to market", "20 days written notice")] }),
      ]),
    },
  ],
}

const BAYFRONT_MARKETPLACE: SitePlanData = {
  assetId: "bayfront-marketplace",
  width: 1000,
  height: 680,
  acres: 18.9,
  features: [
    { kind: "parcel", x: 20, y: 20, w: 960, h: 590, label: "Bayfront Marketplace, 18.9 acres" },
    { kind: "road", x: 0, y: 626, w: 1000, h: 54, label: "Dale Mabry Hwy" },
    { kind: "parking", x: 60, y: 200, w: 680, h: 270, label: "Parking, 980 spaces" },
    { kind: "lawn", x: 780, y: 550, w: 190, h: 50, label: "Pylon sign" },
    { kind: "asphalt", x: 60, y: 470, w: 680, h: 10 },
  ],
  buildings: [
    {
      number: 1, name: "Building A", tag: "Grocery and junior anchors", kind: "building", x: 60, y: 70, w: 680, h: 120,
      spaces: split({ x: 60, y: 70, w: 680, h: 120 }, true, [
        shop("Publix", "A1", 48000, "Retail", 14.5, "03/01/16", "02/28/36", { leaseOptions: ["Renewal Option", "ROFR"], internalNote: "Exclusive on grocery and pharmacy", dba: "Publix Super Market" }),
        shop("TJ Maxx", "A2", 28000, "Retail", 12.5, "08/01/18", "07/31/28", { leaseOptions: ["Renewal Option", "Termination Option"], deals: 1, dealNote: "TJ Maxx | Renewal LOI", dba: "T.J. Maxx" }),
        shop("Planet Fitness", "A3", 18000, "Fitness", 13, "01/01/20", "12/31/29", { leaseOptions: ["Renewal Option", "ROFO"] }),
        shop("Dollar Tree", "A4", 9000, "Retail", 12, "05/01/21", "04/30/26", { leaseOptions: ["Renewal Option"], deals: 1, dealNote: "Dollar Tree | Renewal inquiry", encumbrances: [enc("Planet Fitness", "A3", "ROFO", 1, "Landlord offers the space to market", "20 days written notice")] }),
        open("A5", 12000, 205, { deals: 2, dealNote: "Ross Dress for Less | Touring", internalNote: "Former Bed Bath & Beyond box, long vacancy", encumbrances: [enc("Planet Fitness", "A3", "ROFO", 1, "Adjacent space becomes available", "20 days written notice"), enc("TJ Maxx", "A2", "Expansion Option", 2, "Space becomes available", "30 days written notice")] }),
      ]),
    },
    {
      number: 2, name: "Building B", tag: "In-line shops", kind: "building", x: 60, y: 480, w: 680, h: 90,
      spaces: split({ x: 60, y: 480, w: 680, h: 90 }, true, [
        shop("Pet Supplies Plus", "B1", 7500, "Retail", 20, "06/01/19", "05/31/29", { leaseOptions: ["Renewal Option"] }),
        shop("T-Mobile", "B2", 2200, "Services", 40, "04/01/21", "03/31/31", { dba: "T-Mobile Store" }),
        shop("Dunkin'", "B3", 2000, "Food & Beverage", 46, "09/01/20", "08/31/30", { standardizedTenant: "Dunkin' Brands", dba: "Dunkin' Donuts" }),
        shop("Great Clips", "B4", 1400, "Services", 32, "02/01/22", "01/31/27"),
        shop("Subway", "B5", 1600, "Food & Beverage", 34, "11/01/18", "10/31/28"),
        shop("Sally Beauty", "B6", 1800, "Retail", 30, "07/01/21", "06/30/26", { leaseOptions: ["Renewal Option"] }),
        { ...open("B7", 2600, 95, { deals: 1, dealNote: "Sweetgreen | Inquiry" }), expBucket: "vacant" as const },
        shop("GNC", "B8", 2000, "Retail", 28, "03/01/20", "02/28/27"),
      ]),
    },
    {
      number: 3, name: "Building C", tag: "Outparcels", kind: "building", x: 780, y: 200, w: 170, h: 320,
      spaces: split({ x: 780, y: 200, w: 170, h: 320 }, false, [
        shop("Walgreens", "C1", 14500, "Retail", 24, "05/01/14", "04/30/34", { leaseOptions: ["Renewal Option", "Termination Option"], internalNote: "Corner pad, ground lease" }),
        shop("Wendy's", "C2", 3000, "Food & Beverage", 56, "08/01/19", "07/31/34", { dba: "Wendy's Old Fashioned Hamburgers" }),
        shop("Wells Fargo", "C3", 3800, "Financial Services", 52, "10/01/15", "09/30/30", { leaseOptions: ["Renewal Option"] }),
        open("C4", 2400, 60, { internalNote: "Pad site, pylon position available" }),
      ]),
    },
  ],
}

export const SITE_PLANS: Record<string, SitePlanData> = {
  "port-newark": PORT_NEWARK,
  "harbor-square": HARBOR_SQUARE,
  "cedar-grove": CEDAR_GROVE,
  "lakeshore-village": LAKESHORE_VILLAGE,
  "sunset-plaza": SUNSET_PLAZA,
  "bayfront-marketplace": BAYFRONT_MARKETPLACE,
  "meadowlands": MEADOWLANDS,
  "lehigh-commerce": LEHIGH,
  "ontario-terminal": ONTARIO,
  "alliance-flex": ALLIANCE,
}

export const SITE_PLAN_ASSET_IDS = Object.keys(SITE_PLANS)

export function hasSitePlan(assetId?: string | null): boolean {
  return !!assetId && assetId in SITE_PLANS
}

/** Occupied and vacant area plus the vacant space list for the overview availability card. */
export function sitePlanAvailability(assetId: string) {
  const plan = SITE_PLANS[assetId]
  const all = plan.buildings.flatMap(b => b.spaces)
  const counted = plan.buildings.filter(b => b.kind === "building").flatMap(b => b.spaces)
  return {
    occupiedSf: counted.filter(s => s.tenant).reduce((a, s) => a + s.sf, 0),
    vacantSf: counted.filter(s => !s.tenant).reduce((a, s) => a + s.sf, 0),
    vacantSpaces: all.filter(s => !s.tenant).map(s => ({ space: s.suite, sf: s.sf, daysVacant: s.daysVacant ?? 0 })),
  }
}
