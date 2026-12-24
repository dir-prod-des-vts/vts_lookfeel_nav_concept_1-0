import { LEASES, type Lease } from "@/components/leases-page"

// Sample lease abstract and document content for the doc vault, abstract page and document viewer.
// Everything here is derived from the lease record so the abstract always agrees with the Leases page.
// All text, clauses and page references are invented sample data.

// ─── Types ────────────────────────────────────────────────────────────────────

export type ViewerDocStatus = "expert_verified" | "processing" | "do_not_process" | "invalid"

export interface ViewerDoc {
  id: string
  filename: string
  category: string
  status?: ViewerDocStatus
  uploaded: string // ISO date
  scope?: "tenant" | "building"
}

export interface Citation {
  category: string // the document category the value was read from
  page: number
  para: string // paragraph id on that page
}

export interface FieldHistoryEntry {
  value: string
  citation: Citation
  label: string // e.g. "Master lease"
  date: string // ISO date
}

export interface AbstractField {
  path: string
  label: string
  value: string
  silent?: boolean // the lease does not say anything about this field
  citation?: Citation
  history?: FieldHistoryEntry[] // oldest first, the last entry is the current value
}

export interface AbstractTable {
  path: string
  label: string
  columns: { key: string; label: string; align?: "right" }[]
  rows: Record<string, string>[]
  citation?: Citation
}

export interface AbstractSection {
  key: string
  label: string
  fields: AbstractField[]
  tables?: AbstractTable[]
}

export interface AbstractCategory {
  key: string
  label: string
  sections: AbstractSection[]
}

export interface CriticalDate {
  id: string
  label: string
  date: string // ISO
  source: string // field path
  note: string
}

export interface TimelineEntry {
  id: string
  title: string
  date: string // ISO
  category: string
  summary: string
}

export interface LeaseAbstract {
  leaseId: string
  tenant: string
  asset: string
  suite: string
  sf: number
  modified: string // ISO
  status: "Abstracted" | "In progress"
  docs: ViewerDoc[]
  categories: AbstractCategory[]
  criticalDates: CriticalDate[]
  timeline: TimelineEntry[]
}

export interface DocParagraph { id: string; heading?: string; text: string }
export interface DocPage { page: number; paragraphs: DocParagraph[] }

// ─── Date and money helpers ───────────────────────────────────────────────────

const parseMDY = (s: string) => { const [m, d, y] = s.split("/").map(Number); return new Date(y, (m || 1) - 1, d || 1) }
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const addMonths = (d: Date, n: number) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x }
export const fmtDate = (s: string) => (s.includes("/") ? parseMDY(s) : new Date(`${s}T12:00:00`)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
const money = (n: number, digits = 2) => `$${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`

// ─── Lookup ───────────────────────────────────────────────────────────────────

/** The lease a doc vault tenant name refers to. The vault names tenants loosely, so match on the first word. */
export function leaseForTenant(tenant: string, asset?: string): Lease | undefined {
  const word = tenant.split(/[\s,.&]/)[0].toLowerCase()
  const matches = LEASES.filter(l => l.tenant.toLowerCase().startsWith(word))
  return (asset ? matches.find(l => l.asset === asset) : undefined) ?? matches[0]
}

/** Doc vault tenant names that differ from the lease's tenant name but are the same company. */
const VAULT_TENANT_ALIAS: Record<string, string> = {
  "Amazon MGM Studios": "Amazon.com Inc.",
  "Northgate Capital Management Partners International Holdings Group LLC": "Northgate Advisors",
}
const stripLegal = (n: string) => n.toLowerCase().replace(/[,.]/g, "").replace(/\s+(inc|llp|lp|llc|group)$/i, "").trim()

/** The lease behind a Doc vault tenant. Unlike leaseForTenant it never guesses from the first word, so a tenant with no lease returns undefined. */
export function leaseForVaultTenant(tenant: string, asset?: string): Lease | undefined {
  const target = stripLegal(VAULT_TENANT_ALIAS[tenant] ?? tenant)
  const matches = LEASES.filter(l => stripLegal(l.tenant) === target)
  return (asset ? matches.find(l => l.asset === asset) : undefined) ?? matches[0]
}

const AMENDMENT_MONTHS = 18
const ABSTRACTED_CATEGORIES = ["Master lease", "Amendment"]

/** The documents in a lease's abstract. Leases and amendments are abstracted, the rest are only stored. */
export function docsForLease(lease: Lease): ViewerDoc[] {
  const exec = parseMDY(lease.executionDate)
  const lcd = parseMDY(lease.lcd)
  const base = lease.tenant.replace(/[,.]/g, "").replace(/\s+(Inc|LLP|LP|LLC)$/i, "")
  return [
    { id: `${lease.id}-d1`, filename: `${base} lease agreement.pdf`, category: "Master lease", status: "expert_verified", uploaded: iso(exec), scope: "tenant" },
    { id: `${lease.id}-d2`, filename: `${base} first amendment.pdf`, category: "Amendment", status: "expert_verified", uploaded: iso(addMonths(exec, AMENDMENT_MONTHS)), scope: "tenant" },
    { id: `${lease.id}-d3`, filename: `${base} commencement letter.pdf`, category: "Commencement letter", status: "do_not_process", uploaded: iso(lcd), scope: "tenant" },
    { id: `${lease.id}-d4`, filename: `${base} SNDA.pdf`, category: "SNDA", status: "do_not_process", uploaded: iso(addMonths(exec, 1)), scope: "tenant" },
    { id: `${lease.id}-d5`, filename: `${base} estoppel certificate.pdf`, category: "Estoppel", status: "processing", uploaded: iso(addMonths(lcd, 36)), scope: "tenant" },
    { id: `${lease.id}-d6`, filename: `${base} certificate of insurance.pdf`, category: "Other", status: "do_not_process", uploaded: iso(addMonths(lcd, 24)), scope: "tenant" },
  ]
}

export const isAbstracted = (doc: Pick<ViewerDoc, "category">) => ABSTRACTED_CATEGORIES.includes(doc.category)

// ─── Document text ────────────────────────────────────────────────────────────

const ctext = (lease: Lease) => {
  const lcd = parseMDY(lease.lcd)
  const lxd = parseMDY(lease.lxd)
  const exec = fmtDate(lease.executionDate)
  const origLxd = addMonths(lxd, -12)
  const rcd = addMonths(lcd, 4)
  const hasTermination = Boolean(lease.terminationDate)
  return { lcd, lxd, exec, origLxd, rcd, hasTermination }
}

/** The text of a document, split into pages and addressable paragraphs so abstract values can point at them. */
export function docPages(doc: Pick<ViewerDoc, "category" | "filename">, lease?: Lease, assetName?: string): DocPage[] {
  if (!lease) {
    return [{ page: 1, paragraphs: [
      { id: "title", text: doc.filename.replace(/\.[a-z]+$/i, "").toUpperCase() },
      { id: "body", text: `${doc.category} for ${assetName ?? "the building"}. Building documents are stored in the vault but are not abstracted by VTS.` },
    ] }]
  }
  const t = ctext(lease)
  const landlord = `${lease.asset} Owner LLC`
  if (doc.category === "Master lease") {
    return [
      { page: 1, paragraphs: [
        { id: "title", text: `OFFICE LEASE AGREEMENT between ${landlord} and ${lease.tenant}, dated ${t.exec}.` },
        { id: "parties", heading: "Article 1. Parties", text: `This lease is made by ${landlord}, as Landlord, and ${lease.tenant}, as Tenant, for the premises described in Article 2.` },
        { id: "premises", heading: "Article 2. Premises", text: `Landlord leases to Tenant Suite ${lease.suite} on ${lease.floor} of ${lease.asset}, containing approximately ${lease.sf.toLocaleString()} rentable square feet.` },
        { id: "term", heading: "Article 3. Term", text: `The term begins on the Commencement Date, ${fmtDate(lease.lcd)}, and expires on ${fmtDate(iso(t.origLxd))}, unless sooner terminated or extended as provided in this lease.` },
        { id: "rentcommence", text: `Tenant's obligation to pay Base Rent begins on the Rent Commencement Date, ${fmtDate(iso(t.rcd))}, after four months of abated Base Rent.` },
      ] },
      { page: 2, paragraphs: [
        { id: "baserent", heading: "Article 4. Base rent", text: `Tenant shall pay annual Base Rent of ${money(lease.baseRent)} per rentable square foot, or ${money(lease.annualRent, 0)} per year, in equal monthly installments. Base Rent increases by 2.5 percent on each anniversary of the Commencement Date.` },
        { id: "additional", heading: "Article 5. Additional rent", text: `Tenant shall pay its proportionate share of Operating Expenses and Taxes, estimated at ${money(lease.additionalRentPsf)} per rentable square foot for the first lease year.` },
        { id: "deposit", heading: "Article 6. Security deposit", text: `Tenant shall deliver a security deposit equal to three months of Base Rent, ${money(lease.annualRent / 4, 0)}, in the form of cash or an irrevocable letter of credit.` },
        { id: "ti", heading: "Article 7. Tenant improvements", text: `Landlord shall provide a tenant improvement allowance of $85.00 per rentable square foot, ${money(lease.sf * 85, 0)} in total, payable against approved invoices.` },
      ] },
      { page: 3, paragraphs: [
        { id: "use", heading: "Article 8. Use and operations", text: "Tenant shall use the premises for general office use and for no other purpose. Building hours are 8:00 a.m. to 6:00 p.m., Monday through Friday. After-hours HVAC is available at Landlord's then current rate." },
        { id: "parking", text: "Tenant may lease up to one parking space for each 1,000 rentable square feet at the prevailing monthly rate." },
        { id: "signage", text: "Landlord shall list Tenant on the building directory and provide standard suite entry signage at Landlord's cost." },
        { id: "options", heading: "Article 9. Options and rights", text: lease.options.length
          ? `Tenant holds the following rights, each on the terms in Exhibit C: ${lease.options.join(", ")}.`
          : "Tenant holds no renewal, expansion, termination or first offer rights under this lease." },
        ...(lease.options.includes("Renewal Option") ? [{ id: "renewal", text: "Tenant may renew for one additional period of five years at the then fair market rent by giving Landlord written notice not less than twelve months before expiration." }] : []),
        ...(lease.options.includes("Expansion Option") ? [{ id: "expansion", text: "Tenant may expand into any contiguous space on its floor that becomes available, on the same terms, by notice within thirty days of Landlord's availability notice." }] : []),
        ...(lease.options.includes("ROFO") ? [{ id: "rofo", text: "Before leasing contiguous space to a third party, Landlord shall first offer that space to Tenant. Tenant has ten business days to accept." }] : []),
        ...(lease.options.includes("ROFR") ? [{ id: "rofr", text: "If Landlord receives a bona fide offer for contiguous space that it intends to accept, Tenant may lease that space on the same terms within ten business days of Landlord's notice." }] : []),
        ...(t.hasTermination ? [{ id: "termination", text: `Tenant may terminate this lease effective ${fmtDate(lease.terminationDate)} on twelve months' prior written notice and payment of the unamortized costs of the tenant improvement allowance and commissions.` }] : []),
      ] },
      { page: 4, paragraphs: [
        { id: "assignment", heading: "Article 10. Assignment and subletting", text: "Tenant shall not assign this lease or sublet the premises without Landlord's prior written consent, which shall not be unreasonably withheld, conditioned or delayed. Landlord may recapture the space on a request to assign or sublet more than fifty percent of the premises." },
        { id: "subordination", heading: "Article 11. Subordination", text: "This lease is subordinate to any mortgage on the building, provided the lender delivers a subordination, non-disturbance and attornment agreement." },
        { id: "insurance", heading: "Article 12. Insurance", text: "Tenant shall maintain commercial general liability insurance of not less than $5,000,000 per occurrence and name Landlord as an additional insured." },
        { id: "holdover", heading: "Article 13. Holdover", text: "If Tenant remains in possession after expiration, Base Rent is 150 percent of the last monthly rate for the first thirty days and 200 percent after that." },
        { id: "estoppel", text: "Tenant shall deliver an estoppel certificate within ten business days of Landlord's request." },
        { id: "law", heading: "Article 14. Governing law", text: `This lease is governed by the laws of the State of New York.${lease.tenantAct ? ` The parties acknowledge the ${lease.tenantAct}.` : ""}` },
      ] },
    ]
  }
  if (doc.category === "Amendment") {
    return [
      { page: 1, paragraphs: [
        { id: "title", text: `FIRST AMENDMENT TO OFFICE LEASE between ${landlord} and ${lease.tenant}, dated ${fmtDate(iso(addMonths(parseMDY(lease.executionDate), AMENDMENT_MONTHS)))}.` },
        { id: "term", heading: "Section 1. Extension of term", text: `The term of the lease is extended by twelve months. The Expiration Date is now ${fmtDate(lease.lxd)}.` },
        { id: "baserent", heading: "Section 2. Base rent", text: `Base Rent during the extended term is ${money(lease.baseRent)} per rentable square foot at the current step, with annual increases of 2.5 percent.` },
      ] },
      { page: 2, paragraphs: [
        { id: "ratify", heading: "Section 3. Ratification", text: "Except as modified by this amendment, the lease remains in full force and effect. In a conflict, this amendment controls." },
        { id: "signatures", text: "The parties have executed this amendment as of the date first written above." },
      ] },
    ]
  }
  // Documents that are stored but not abstracted. A short body so the viewer is never empty.
  const bodies: Record<string, string> = {
    "Commencement letter": `This letter confirms that the Commencement Date of the lease for Suite ${lease.suite} is ${fmtDate(lease.lcd)} and the Expiration Date is ${fmtDate(lease.lxd)}.`,
    "SNDA": `Lender agrees that ${lease.tenant}'s possession of Suite ${lease.suite} will not be disturbed so long as the tenant is not in default under the lease.`,
    "Estoppel": `${lease.tenant} certifies that the lease is in full force, that Base Rent is ${money(lease.baseRent)} per rentable square foot, and that there are no defaults by either party.`,
    "Other": `This certificate evidences commercial general liability coverage of $5,000,000 per occurrence for ${lease.tenant}. ${lease.asset} Owner LLC is named as an additional insured.`,
  }
  return [{ page: 1, paragraphs: [
    { id: "title", text: doc.filename.replace(/\.pdf$/i, "").toUpperCase() },
    { id: "body", text: bodies[doc.category] ?? `Document for ${lease.tenant}, Suite ${lease.suite}.` },
  ] }]
}

// ─── The abstract ─────────────────────────────────────────────────────────────

export function buildAbstract(lease: Lease): LeaseAbstract {
  const t = ctext(lease)
  const docs = docsForLease(lease)
  const cite = (category: string, page: number, para: string): Citation => ({ category, page, para })
  const orig = (page: number, para: string) => cite("Master lease", page, para)
  const amend = (page: number, para: string) => cite("Amendment", page, para)
  const f = (path: string, label: string, value: string, citation?: Citation, extra?: Partial<AbstractField>): AbstractField => ({ path, label, value, citation, ...extra })
  const silent = (path: string, label: string): AbstractField => ({ path, label, value: "Not specified in the lease", silent: true })

  const hasRenewal = lease.options.includes("Renewal Option")
  const optionFields: AbstractField[] = [
    f("rights.renewal", "Renewal option", hasRenewal ? "One 5 year term at fair market rent, 12 months' notice" : "None", hasRenewal ? orig(3, "renewal") : undefined, hasRenewal ? undefined : { silent: true }),
    f("rights.expansion", "Expansion option", lease.options.includes("Expansion Option") ? "Contiguous space on the tenant's floor, notice within 30 days of availability" : "None", lease.options.includes("Expansion Option") ? orig(3, "expansion") : undefined, lease.options.includes("Expansion Option") ? undefined : { silent: true }),
    f("rights.rofo", "Right of first offer", lease.options.includes("ROFO") ? "Contiguous space, 10 business days to accept" : "None", lease.options.includes("ROFO") ? orig(3, "rofo") : undefined, lease.options.includes("ROFO") ? undefined : { silent: true }),
    f("rights.rofr", "Right of first refusal", lease.options.includes("ROFR") ? "Contiguous space, match offer within 10 business days" : "None", lease.options.includes("ROFR") ? orig(3, "rofr") : undefined, lease.options.includes("ROFR") ? undefined : { silent: true }),
    f("rights.termination", "Termination option", t.hasTermination ? `Tenant only, effective ${fmtDate(lease.terminationDate)}, 12 months' notice` : "None", t.hasTermination ? orig(3, "termination") : undefined, t.hasTermination ? undefined : { silent: true }),
  ]

  const steps = Array.from({ length: Math.max(1, Math.min(10, Math.round(lease.term / 12))) }, (_, i) => {
    const elapsed = Math.min(Math.round(lease.term / 12) - 1, Math.max(0, Math.floor((lease.term - lease.remaining) / 12)))
    const rent = lease.baseRent / Math.pow(1.025, elapsed) * Math.pow(1.025, i)
    return {
      period: `Year ${i + 1}`,
      from: fmtDate(iso(addMonths(t.lcd, i * 12))),
      to: fmtDate(iso(new Date(addMonths(t.lcd, (i + 1) * 12).getTime() - 86_400_000))),
      rent: money(rent),
      annual: money(rent * lease.sf, 0),
    }
  })

  const categories: AbstractCategory[] = [
    { key: "overview", label: "Overview", sections: [
      { key: "parties", label: "Parties", fields: [
        f("overview.tenant", "Tenant", lease.tenant, orig(1, "parties")),
        f("overview.landlord", "Landlord", `${lease.asset} Owner LLC`, orig(1, "parties")),
      ] },
      { key: "premises", label: "Leased premises", fields: [
        f("overview.leased_premise.suite", "Suite", `${lease.floor}, Suite ${lease.suite}`, orig(1, "premises")),
        f("overview.leased_premise.total_rentable_area", "Total rentable area", `${lease.sf.toLocaleString()} sf`, orig(1, "premises")),
        f("overview.leased_premise.property", "Building", lease.asset, orig(1, "premises")),
      ] },
      { key: "dates", label: "Key dates", fields: [
        f("overview.dates.execution", "Execution date", fmtDate(lease.executionDate), orig(1, "title")),
        f("overview.dates.commencement", "Commencement date", fmtDate(lease.lcd), orig(1, "term")),
        f("overview.dates.rent_commencement", "Rent commencement date", fmtDate(iso(t.rcd)), orig(1, "rentcommence")),
        f("overview.dates.expiration", "Expiration date", fmtDate(lease.lxd), amend(1, "term"), { history: [
          { value: fmtDate(iso(t.origLxd)), citation: orig(1, "term"), label: "Master lease", date: iso(parseMDY(lease.executionDate)) },
          { value: fmtDate(lease.lxd), citation: amend(1, "term"), label: "First amendment", date: iso(addMonths(parseMDY(lease.executionDate), AMENDMENT_MONTHS)) },
        ] }),
        f("overview.dates.term", "Term", `${Math.floor(lease.term / 12)} years${lease.term % 12 ? ` ${lease.term % 12} months` : ""}`, amend(1, "term")),
      ] },
    ] },
    { key: "economics", label: "Rent and economics", sections: [
      { key: "base_rent", label: "Base rent", fields: [
        f("economics.base_rent.psf", "Base rent per sf", `${money(lease.baseRent)} per year`, amend(1, "baserent"), { history: [
          { value: `${money(lease.baseRent / 1.025)} per year`, citation: orig(2, "baserent"), label: "Master lease", date: iso(parseMDY(lease.executionDate)) },
          { value: `${money(lease.baseRent)} per year`, citation: amend(1, "baserent"), label: "First amendment", date: iso(addMonths(parseMDY(lease.executionDate), AMENDMENT_MONTHS)) },
        ] }),
        f("economics.base_rent.annual", "Annual base rent", money(lease.annualRent, 0), orig(2, "baserent")),
        f("economics.base_rent.escalation", "Annual escalation", "2.5 percent each anniversary", orig(2, "baserent")),
        f("economics.base_rent.free_rent", "Free rent", "4 months of abated base rent", orig(1, "rentcommence")),
        f("economics.base_rent.review", "Rent review date", lease.rentReviewDate ? fmtDate(lease.rentReviewDate) : "None", lease.rentReviewDate ? orig(2, "baserent") : undefined, lease.rentReviewDate ? undefined : { silent: true }),
      ], tables: [{ path: "economics.base_rent.schedule", label: "Base rent schedule", citation: amend(1, "baserent"),
        columns: [{ key: "period", label: "Period" }, { key: "from", label: "From" }, { key: "to", label: "To" }, { key: "rent", label: "Base rent ($/sf)", align: "right" }, { key: "annual", label: "Annual base rent", align: "right" }],
        rows: steps }] },
      { key: "additional", label: "Additional rent and deposits", fields: [
        f("economics.additional.opex", "Operating expenses and taxes", `${money(lease.additionalRentPsf)} per sf estimated`, orig(2, "additional")),
        f("economics.additional.gross", "Gross rent per sf", `${money(lease.grossRentPsf)} per year`, orig(2, "additional")),
        f("economics.additional.deposit", "Security deposit", `${money(lease.annualRent / 4, 0)}, cash or letter of credit`, orig(2, "deposit")),
        f("economics.additional.ti", "Tenant improvement allowance", `${money(lease.sf * 85, 0)} ($85.00 per sf)`, orig(2, "ti")),
        f("economics.additional.commission", "Leasing commission", "Not specified in the lease", undefined, { silent: true }),
      ] },
    ] },
    { key: "rights", label: "Options and rights", sections: [{ key: "options", label: "Options and rights", fields: optionFields }] },
    { key: "operations", label: "Operations", sections: [
      { key: "use", label: "Use and hours", fields: [
        f("operations.use", "Permitted use", "General office use only", orig(3, "use")),
        f("operations.hours", "Building hours", "8:00 a.m. to 6:00 p.m., Monday to Friday", orig(3, "use")),
        silent("operations.radius", "Radius restriction"),
        silent("operations.go_dark", "Go dark right"),
      ] },
      { key: "services", label: "Parking and signage", fields: [
        f("operations.parking", "Parking", "1 space per 1,000 sf at the prevailing rate", orig(3, "parking")),
        f("operations.signage", "Signage", "Building directory and standard suite entry signage", orig(3, "signage")),
      ] },
    ] },
    { key: "legal", label: "Legal", sections: [
      { key: "transfer", label: "Assignment and subletting", fields: [
        f("legal.assignment", "Assignment and subletting", "Landlord consent, not unreasonably withheld. Landlord may recapture if more than 50 percent is transferred.", orig(4, "assignment")),
      ] },
      { key: "protections", label: "Subordination, insurance and holdover", fields: [
        f("legal.subordination", "Subordination", "Subordinate to mortgages, subject to an SNDA", orig(4, "subordination")),
        f("legal.insurance", "Required insurance", "$5,000,000 general liability per occurrence, landlord as additional insured", orig(4, "insurance")),
        f("legal.holdover", "Holdover rent", "150 percent for 30 days, then 200 percent", orig(4, "holdover")),
        f("legal.estoppel", "Estoppel delivery", "Within 10 business days of request", orig(4, "estoppel")),
        f("legal.law", "Governing law", "State of New York", orig(4, "law")),
        ...(lease.tenantAct ? [f("legal.tenant_act", "Tenant act", lease.tenantAct, orig(4, "law"))] : []),
      ] },
    ] },
  ]

  const criticalDates: CriticalDate[] = [
    { id: "cd-lcd", label: "Lease commencement", date: iso(t.lcd), source: "overview.dates.commencement", note: "Commencement date as set by the lease." },
    { id: "cd-rcd", label: "Rent commencement", date: iso(t.rcd), source: "overview.dates.rent_commencement", note: "Base rent starts after four months of free rent." },
    ...(lease.rentReviewDate ? [{ id: "cd-review", label: "Rent review", date: iso(parseMDY(lease.rentReviewDate)), source: "economics.base_rent.review", note: "Base rent resets to the stepped amount." }] : []),
    ...(hasRenewal ? [{ id: "cd-renewal", label: "Renewal notice deadline", date: iso(addMonths(t.lxd, -12)), source: "rights.renewal", note: "Last day to give written notice of renewal, 12 months before expiration." }] : []),
    ...(t.hasTermination ? [{ id: "cd-term", label: "Termination effective date", date: iso(parseMDY(lease.terminationDate)), source: "rights.termination", note: "Tenant may terminate with 12 months' notice." }] : []),
    { id: "cd-lxd", label: "Lease expiration", date: iso(t.lxd), source: "overview.dates.expiration", note: "Expiration after the first amendment extended the term by 12 months." },
  ].sort((a, b) => a.date.localeCompare(b.date))

  const timeline: TimelineEntry[] = [
    { id: "tl-1", title: docs[0].filename, date: docs[0].uploaded, category: "Master lease", summary: `Lease executed for Suite ${lease.suite}, ${lease.sf.toLocaleString()} sf.` },
    { id: "tl-2", title: docs[3].filename, date: docs[3].uploaded, category: "SNDA", summary: "Lender non-disturbance agreement recorded." },
    { id: "tl-3", title: docs[1].filename, date: docs[1].uploaded, category: "Amendment", summary: "Extended the term by 12 months. New expiration date " + fmtDate(lease.lxd) + "." },
    { id: "tl-4", title: docs[2].filename, date: docs[2].uploaded, category: "Commencement letter", summary: "Commencement and expiration dates confirmed." },
    { id: "tl-5", title: docs[5].filename, date: docs[5].uploaded, category: "Other", summary: "Liability coverage renewed." },
    { id: "tl-6", title: docs[4].filename, date: docs[4].uploaded, category: "Estoppel", summary: "Tenant confirmed rent and no defaults." },
  ].sort((a, b) => b.date.localeCompare(a.date))

  return {
    leaseId: lease.id, tenant: lease.tenant, asset: lease.asset, suite: lease.suite, sf: lease.sf,
    modified: iso(parseMDY(lease.lastUpdate)),
    status: docs.some(d => ABSTRACTED_CATEGORIES.includes(d.category) && d.status !== "expert_verified") ? "In progress" : "Abstracted",
    docs, categories, criticalDates, timeline,
  }
}

export function abstractForLease(lease: Lease): LeaseAbstract {
  return buildAbstract(lease)
}

/** Every leaf field in an abstract, flattened. Used for search and for finding the field that cites a paragraph. */
export function allFields(a: LeaseAbstract): AbstractField[] {
  return a.categories.flatMap(c => c.sections.flatMap(s => s.fields))
}

export function fieldsCiting(a: LeaseAbstract, c: Citation): AbstractField[] {
  return allFields(a).filter(f => f.citation && f.citation.category === c.category && f.citation.page === c.page && f.citation.para === c.para)
}
