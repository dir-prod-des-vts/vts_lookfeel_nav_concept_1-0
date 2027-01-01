import * as React from "react"
import { ChevronDown, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Combobox, ComboboxChip, ComboboxChips, ComboboxChipsInput, ComboboxContent, ComboboxInput,
  ComboboxItem, ComboboxList, ComboboxValue, useComboboxAnchor,
} from "@/components/ui/combobox"
import { DateField } from "@/components/date-field"
import { TENANT_DOMAIN } from "@/lib/tenant-data"
import { ASSET_NAMES, FILTER_VALUES, TEAM_MEMBERS, dealMeta } from "@/lib/deals-meta"
import { STAGES, type Stage } from "@/components/deals-table"
import type { Deal } from "@/components/deals-page"

// Add and edit deal form. Fields, order and validation follow the legacy deal form
// (deals/form: DealOverview, Tenant, TenantWithRequirements, AssetSelector, Comment, validation-schema).

type DealType = Deal["dealType"]
const DEAL_TYPES: DealType[] = ["New Deal", "Renewal", "Expansion", "Termination", "Assignment", "Sublease"]
const REQUIREMENT_TYPES = ["Office", "Retail", "Coworking", "Storage"]
const RETAIL_DEAL_TYPES = ["Lease", "Sublease", "Renewal", "Expansion"]
const TIM_LISTS = ["Q1 tour targets", "Large block prospects", "Renewal watch list"]
const CONTACTS = ["Sarah Okonkwo, CBRE", "Dana Ruiz, JLL", "Ken Ortiz, Cushman", "Priya Nair", "Mark Torres", "Laura Kim", "Tom Reyes"]
const TODAY = new Date(2026, 6, 16)
const SF_PER_DESK = 150
const UNKNOWN_INDUSTRY = "Unknown"
const TOUR_SKIPPING: Stage[] = ["Proposal", "LOI", "Legal", "Lease Out", "Executed"]

export interface DealFormValues {
  dealType: DealType
  logDate: Date | null
  previousLease: string
  stage: Stage
  probability: string
  tourDate: Date | null
  leads: string[]
  tenant: string
  undisclosed: boolean
  industry: string
  contacts: string[]
  address: string
  leaseExpiration: Date | null
  currentSf: string
  currentRent: string
  notes: string
  reqFrom: string
  reqTo: string
  requirementType: string
  retailDealType: string
  priceFrom: string
  priceTo: string
  commencement: Date | null
  projectedExecution: Date | null
  timList: string
  submarkets: string[]
  inquiry: string
  assets: string[]
  spaces: string[]
  availableOnly: boolean
  comment: string
  /** Who can see the deal. */
  privacy: "everyone" | "team"
  /** People on the deal team, when privacy is team. */
  teamMembers: string[]
  /** Size the requirement in square feet or in desks. */
  sizeBy: "sf" | "desks"
  desksFrom: string
  desksTo: string
}

type Errors = Partial<Record<"tenant" | "industry" | "contacts" | "assets" | "spaces" | "reqFrom" | "reqTo" | "projectedExecution" | "desks", string>>

const spaceBelongs = (space: string, assets: string[]) => assets.some(a => space.endsWith(`(${a})`))
const isKnownIndustry = (i: string) => FILTER_VALUES.industry.includes(i)
/** Industry carried over from the tenant directory. A tenant that is not in it has no known industry. */
const industryFor = (tenant: string) => (tenant in TENANT_DOMAIN ? FILTER_VALUES.industry[Array.from(tenant).reduce((a, c) => a + c.charCodeAt(0), 0) % FILTER_VALUES.industry.length] : UNKNOWN_INDUSTRY)

export const EMPTY_VALUES: DealFormValues = {
  dealType: "New Deal", logDate: TODAY, previousLease: "", stage: "Inquiry", probability: "", tourDate: null, leads: [],
  tenant: "", undisclosed: false, industry: "", contacts: [], address: "", leaseExpiration: null, currentSf: "", currentRent: "", notes: "",
  reqFrom: "", reqTo: "", requirementType: "", retailDealType: "", priceFrom: "", priceTo: "", commencement: null, projectedExecution: null,
  timList: "", submarkets: [], inquiry: "", assets: [], spaces: [], availableOnly: false, comment: "",
  privacy: "everyone", teamMembers: [], sizeBy: "sf", desksFrom: "", desksTo: "",
}

export function dealToValues(deal: Deal): DealFormValues {
  const m = dealMeta(deal)
  const undisclosed = deal.tenant === "Undisclosed tenant"
  return {
    ...EMPTY_VALUES,
    dealType: deal.dealType,
    stage: deal.stage,
    tenant: undisclosed ? "" : deal.tenant,
    undisclosed,
    industry: m.industry,
    contacts: deal.contact ? [deal.contact] : [],
    leads: [m.lead],
    reqFrom: String(m.seekingSf),
    reqTo: String(deal.sf),
    requirementType: m.requirement,
    inquiry: m.inquiry,
    submarkets: [m.submarket],
    assets: [deal.asset],
    spaces: deal.space ? [`${deal.space} (${deal.asset})`] : [],
    comment: deal.note ?? "",
    privacy: deal.privacy ?? "everyone",
    teamMembers: deal.privacy === "team" ? [m.lead] : [],
    logDate: null,
  }
}

const toIsoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

export function valuesToDeal(v: DealFormValues, id: string, base?: Deal): Deal {
  const sf = Number(v.reqTo || v.reqFrom) || base?.sf || 0
  const spaceLabel = v.spaces[0]?.replace(/\s\(.*\)$/, "") ?? ""
  return {
    ner: 0, budgetNer: 0, floor: "", status: "active", ...base,
    id,
    tenant: v.undisclosed ? "Undisclosed tenant" : v.tenant,
    dealType: v.dealType,
    asset: v.assets[0] ?? base?.asset ?? "",
    space: spaceLabel,
    sf,
    stage: v.stage,
    lastUpdated: "2026-07-16",
    contact: v.contacts[0],
    note: v.comment || base?.note,
    privacy: v.privacy,
    projectedExecution: v.projectedExecution ? toIsoDate(v.projectedExecution) : base?.projectedExecution,
    commencement: v.commencement ? toIsoDate(v.commencement) : base?.commencement,
  }
}

function validate(v: DealFormValues, initialProjected: Date | null): Errors {
  const e: Errors = {}
  const required = "This field is required."
  if (!v.undisclosed && !v.tenant) e.tenant = required
  if (!v.industry || !isKnownIndustry(v.industry)) e.industry = v.undisclosed ? "Choose an industry for an undisclosed tenant." : required
  if (v.spaces.some(sp => !spaceBelongs(sp, v.assets))) e.spaces = "Remove the spaces that do not belong to the selected assets."
  if (v.undisclosed && v.contacts.length === 0) e.contacts = "Add a contact for an undisclosed tenant."
  if (v.assets.length === 0) e.assets = required
  const size = (n: string) => n === "" || (/^\d+$/.test(n) && Number(n) > 0)
  if (!size(v.reqFrom)) e.reqFrom = "Enter a positive whole number."
  if (!size(v.reqTo)) e.reqTo = "Enter a positive whole number."
  if (v.sizeBy === "desks") {
    if (!size(v.desksFrom) || !size(v.desksTo)) e.desks = "Enter a positive whole number of desks."
    else if (v.desksFrom && v.desksTo && Number(v.desksFrom) > Number(v.desksTo)) e.desks = "The minimum cannot be above the maximum."
  }
  if (v.projectedExecution && v.projectedExecution < TODAY && v.projectedExecution.getTime() !== initialProjected?.getTime()) {
    e.projectedExecution = "The projected execution date cannot be in the past."
  }
  return e
}

// ── Field building blocks ──────────────────────────────────────────────────────

export function Row({ id, label, error, hint, required, children, className }: {
  id: string; label: string; error?: string; hint?: string; required?: boolean; children: React.ReactNode; className?: string
}) {
  return (
    <Field className={className} data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>
        {label}{required && <span className="text-destructive" aria-hidden> *</span>}
      </FieldLabel>
      {children}
      {hint && !error && <FieldDescription>{hint}</FieldDescription>}
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}

export function Pick({ id, items, value, onChange, placeholder, invalid }: { id: string; items: string[]; value: string; onChange: (v: string) => void; placeholder?: string; invalid?: boolean }) {
  const opts = items.map(i => ({ value: i, label: i }))
  return (
    <Select items={opts} value={value || null} onValueChange={x => x && onChange(x as string)}>
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid || undefined}><SelectValue placeholder={placeholder ?? "Select"} /></SelectTrigger>
      <SelectContent>{opts.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
    </Select>
  )
}

const match = (items: string[], q: string) => (q.trim() ? items.filter(i => i.toLowerCase().includes(q.trim().toLowerCase())) : items)

export function Search({ id, items, value, onChange, placeholder, invalid }: {
  id: string; items: string[]; value: string; onChange: (v: string) => void; placeholder: string; invalid?: boolean
}) {
  const [q, setQ] = React.useState("")
  return (
    <Combobox value={value || null} onValueChange={v => onChange((v as string | null) ?? "")} onInputValueChange={v => setQ(v as string)}>
      <ComboboxInput id={id} placeholder={placeholder} className="w-full" showClear aria-invalid={invalid || undefined} />
      <ComboboxContent>
        <ComboboxList>
          {match(items, q).map(i => <ComboboxItem key={i} value={i}>{i}</ComboboxItem>)}
          {match(items, q).length === 0 && <p className="px-2 py-3 text-center text-sm text-muted-foreground">No matches</p>}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

export function Multi({ id, items, value, onChange, placeholder, invalid }: {
  id: string; items: string[]; value: string[]; onChange: (v: string[]) => void; placeholder: string; invalid?: boolean
}) {
  const anchor = useComboboxAnchor()
  const [q, setQ] = React.useState("")
  return (
    <Combobox multiple value={value} onValueChange={v => onChange(v as string[])} onInputValueChange={v => setQ(v as string)}>
      <ComboboxChips ref={anchor} className="w-full">
        <ComboboxValue>
          {(selected: string[]) => (
            <>
              {selected.map(s => <ComboboxChip key={s}>{s}</ComboboxChip>)}
              <ComboboxChipsInput id={id} placeholder={selected.length ? "" : placeholder} aria-invalid={invalid || undefined} />
            </>
          )}
        </ComboboxValue>
      </ComboboxChips>
      <ComboboxContent anchor={anchor}>
        <ComboboxList>
          {match(items, q).map(i => <ComboboxItem key={i} value={i}>{i}</ComboboxItem>)}
          {match(items, q).length === 0 && <p className="px-2 py-3 text-center text-sm text-muted-foreground">No matches</p>}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

export function Num({ id, value, onChange, suffix, placeholder, invalid }: {
  id: string; value: string; onChange: (v: string) => void; suffix?: string; placeholder?: string; invalid?: boolean
}) {
  return (
    <InputGroup>
      <InputGroupInput id={id} inputMode="numeric" value={value} placeholder={placeholder} aria-invalid={invalid || undefined}
        onChange={e => onChange(e.target.value.replace(/[^\d.]/g, ""))} />
      {suffix && <InputGroupAddon align="inline-end"><InputGroupText>{suffix}</InputGroupText></InputGroupAddon>}
    </InputGroup>
  )
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  )
}

export const GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2"

function spacesFor(assets: string[], availableOnly: boolean) {
  const out: string[] = []
  assets.forEach(a => {
    ;[4, 7, 10, 14, 18, 22].forEach((f, i) => {
      ;[1, 2].forEach(k => {
        const available = (i + k) % 2 === 0
        if (!availableOnly || available) out.push(`Suite ${f}0${k} (${a})`)
      })
    })
  })
  return out
}

// ── Dialog ─────────────────────────────────────────────────────────────────────

export function DealFormDialog({ open, mode, deal, tenants, leases, initial, focusId, onOpenChange, onSave }: {
  open: boolean
  mode: "add" | "edit"
  deal?: Deal | null
  /** Extra tenant names to offer, beyond the ones with logos. */
  tenants?: string[]
  /** Existing leases to pick from when renewing or expanding. */
  leases?: string[]
  /** Values that replace the ones read from the deal, for details kept outside it. */
  initial?: Partial<DealFormValues>
  /** Field to scroll to and focus when the form opens. */
  focusId?: string
  onOpenChange: (open: boolean) => void
  onSave: (values: DealFormValues, opts: { addProposal: boolean }) => void
}) {
  const isEdit = mode === "edit"
  const [v, setV] = React.useState<DealFormValues>(EMPTY_VALUES)
  const [errors, setErrors] = React.useState<Errors>({})
  const [moreTenant, setMoreTenant] = React.useState(false)
  const [moreReq, setMoreReq] = React.useState(false)
  const initialProjected = React.useRef<Date | null>(null)
  const initialRef = React.useRef(initial)
  initialRef.current = initial

  React.useEffect(() => {
    if (!open) return
    const start = isEdit && deal ? { ...dealToValues(deal), ...initialRef.current } : EMPTY_VALUES
    setV(start)
    setErrors({})
    setMoreTenant(Boolean(focusId && ["address", "lease-exp", "current-sf", "current-rent", "notes"].includes(focusId)))
    setMoreReq(Boolean(focusId && ["submarkets", "inquiry"].includes(focusId)))
    initialProjected.current = start.projectedExecution
    if (!focusId) return
    const timer = window.setTimeout(() => {
      const el = document.getElementById(focusId)
      el?.scrollIntoView({ block: "center" })
      el?.focus()
    }, 350)
    return () => window.clearTimeout(timer)
  }, [open, isEdit, deal, focusId])

  const set = <K extends keyof DealFormValues>(key: K, value: DealFormValues[K]) => setV(prev => ({ ...prev, [key]: value }))
  const showPrevLease = v.dealType !== "New Deal"
  const showTour = !isEdit && v.dealType === "New Deal" && TOUR_SKIPPING.includes(v.stage)
  const showRetail = v.requirementType === "Retail"
  const mismatched = v.spaces.filter(sp => !spaceBelongs(sp, v.assets))
  const spaceOptions = React.useMemo(() => spacesFor(v.assets, v.availableOnly), [v.assets, v.availableOnly])
  const tenantOptions = React.useMemo(() => Array.from(new Set([...Object.keys(TENANT_DOMAIN), ...(tenants ?? []), ...(deal ? [deal.tenant] : [])])).sort(), [tenants, deal])
  const leaseOptions = React.useMemo(() => Array.from(new Set(leases ?? [])).sort(), [leases])

  function submit(addProposal: boolean) {
    const next = validate(v, initialProjected.current)
    setErrors(next)
    if (Object.keys(next).length > 0) return
    onSave(v, { addProposal })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border/60 p-5">
          <DialogTitle className="text-xl font-semibold">{isEdit ? "Edit deal" : "New deal"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update the tenant, requirement and space for this deal." : "Log a new deal. You can add a proposal after saving."}
          </DialogDescription>
        </DialogHeader>

        <form className="flex flex-1 flex-col gap-8 overflow-y-auto p-5" onSubmit={e => { e.preventDefault(); submit(false) }} noValidate>
          <Section title="Deal overview">
            <FieldGroup className={GRID}>
              <Row id="deal-type" label="Deal type">
                <Pick id="deal-type" items={DEAL_TYPES} value={v.dealType} onChange={x => set("dealType", x as DealType)} />
              </Row>
              {!isEdit && (
                <Row id="log-date" label="Log date">
                  <DateField label="Log date" value={v.logDate} onChange={d => set("logDate", d ?? null)} />
                </Row>
              )}
              {showPrevLease && (
                <Row id="prev-lease" label="Lease" className="sm:col-span-2">
                  <Search id="prev-lease" items={leaseOptions} value={v.previousLease} onChange={x => set("previousLease", x)} placeholder="Search leases" />
                </Row>
              )}
              {!isEdit && (
                <Row id="stage" label="Stage">
                  <Pick id="stage" items={STAGES} value={v.stage} onChange={x => set("stage", x as Stage)} />
                </Row>
              )}
              <Row id="probability" label="Probability">
                <Num id="probability" value={v.probability} onChange={x => set("probability", x)} suffix="%" placeholder="0 to 100" />
              </Row>
              {showTour && (
                <Row id="tour-date" label="Tour date" hint="This deal skips the tour stage. Add the date of the tour." className="sm:col-span-2">
                  <DateField label="Tour date" value={v.tourDate} onChange={d => set("tourDate", d ?? null)} />
                </Row>
              )}
              <Row id="leads" label="Deal leads" className="sm:col-span-2">
                <Multi id="leads" items={FILTER_VALUES.lead} value={v.leads} onChange={x => set("leads", x)} placeholder="Add deal leads" />
              </Row>
            </FieldGroup>
          </Section>

          <Section title="Tenant">
            <FieldGroup className={GRID}>
              <Row id="tenant" label="Tenant" required={!v.undisclosed} error={errors.tenant} className="sm:col-span-2">
                <Search id="tenant" items={tenantOptions} value={v.tenant} onChange={x => setV(prev => ({ ...prev, tenant: x, industry: x && (!prev.industry || prev.industry === UNKNOWN_INDUSTRY) ? industryFor(x) : prev.industry }))} placeholder="Search tenants" invalid={Boolean(errors.tenant)} />
                <div className="flex items-center gap-2 pt-1">
                  <Checkbox id="undisclosed" checked={v.undisclosed} onCheckedChange={c => setV(prev => ({ ...prev, undisclosed: Boolean(c), tenant: c ? "" : prev.tenant }))} />
                  <Label htmlFor="undisclosed" className="font-normal">Undisclosed tenant</Label>
                </div>
              </Row>
              <Row id="industry" label="Industry" required error={errors.industry}>
                <Pick id="industry" items={FILTER_VALUES.industry} value={isKnownIndustry(v.industry) ? v.industry : ""} onChange={x => set("industry", x)} invalid={Boolean(errors.industry)} />
                {v.industry !== "" && !isKnownIndustry(v.industry) && (
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    We could not match an industry for this tenant.
                    <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => set("industry", "")}>Reset</Button>
                  </p>
                )}
              </Row>
              <Row id="contacts" label={v.undisclosed ? "Tenant rep contacts" : "Contacts"} required={v.undisclosed} error={errors.contacts}>
                <Multi id="contacts" items={CONTACTS} value={v.contacts} onChange={x => set("contacts", x)} placeholder="Add contacts" invalid={Boolean(errors.contacts)} />
              </Row>
            </FieldGroup>
            <Collapsible open={moreTenant} onOpenChange={setMoreTenant}>
              <CollapsibleTrigger render={<Button type="button" variant="link" size="sm" className="h-auto gap-1 px-0" />}>
                {moreTenant ? "Less tenant info" : "More tenant info"}
                <ChevronDown className={moreTenant ? "h-3.5 w-3.5 rotate-180" : "h-3.5 w-3.5"} />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <FieldGroup className={`${GRID} pt-4`}>
                  <Row id="address" label="Current address" className="sm:col-span-2">
                    <Input id="address" value={v.address} onChange={e => set("address", e.target.value)} />
                  </Row>
                  <Row id="lease-exp" label="Lease expiration">
                    <DateField label="Lease expiration" value={v.leaseExpiration} onChange={d => set("leaseExpiration", d ?? null)} />
                  </Row>
                  <Row id="current-sf" label="Current size">
                    <Num id="current-sf" value={v.currentSf} onChange={x => set("currentSf", x)} suffix="sf" />
                  </Row>
                  <Row id="current-rent" label="Current rent">
                    <Num id="current-rent" value={v.currentRent} onChange={x => set("currentRent", x)} suffix="$/sf/yr" />
                  </Row>
                  <Row id="notes" label="Notes" className="sm:col-span-2">
                    <Textarea id="notes" rows={3} value={v.notes} onChange={e => set("notes", e.target.value)} />
                  </Row>
                </FieldGroup>
              </CollapsibleContent>
            </Collapsible>
          </Section>

          <Section title="Requirement">
            <FieldGroup className={GRID}>
              <FieldSet className="sm:col-span-2">
                <FieldLegend variant="label">Size the requirement by</FieldLegend>
                <RadioGroup value={v.sizeBy} onValueChange={x => set("sizeBy", x as "sf" | "desks")} className="flex w-auto gap-4" aria-label="Size the requirement by">
                  <div className="flex items-center gap-2"><RadioGroupItem value="sf" id="size-by-sf" /><Label htmlFor="size-by-sf" className="font-normal">Square feet</Label></div>
                  <div className="flex items-center gap-2"><RadioGroupItem value="desks" id="size-by-desks" /><Label htmlFor="size-by-desks" className="font-normal">Desks</Label></div>
                </RadioGroup>
              </FieldSet>
              {v.sizeBy === "desks" ? (
                <Row id="desks-from" label="Desk count" error={errors.desks ?? errors.reqFrom ?? errors.reqTo} hint={`Estimated at ${SF_PER_DESK} sf per desk${v.reqTo ? `, about ${Number(v.reqTo).toLocaleString("en-US")} sf at the maximum.` : "."}`} className="sm:col-span-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Num id="desks-from" value={v.desksFrom} onChange={x => setV(prev => ({ ...prev, desksFrom: x, reqFrom: x ? String(Math.round(Number(x) * SF_PER_DESK)) : "" }))} suffix="desks min" invalid={Boolean(errors.desks)} />
                    <Num id="desks-to" value={v.desksTo} onChange={x => setV(prev => ({ ...prev, desksTo: x, reqTo: x ? String(Math.round(Number(x) * SF_PER_DESK)) : "" }))} suffix="desks max" invalid={Boolean(errors.desks)} />
                  </div>
                </Row>
              ) : (
                <Row id="req-from" label="Requirement size" error={errors.reqFrom ?? errors.reqTo} className="sm:col-span-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Num id="req-from" value={v.reqFrom} onChange={x => set("reqFrom", x)} suffix="sf min" invalid={Boolean(errors.reqFrom)} />
                    <Num id="req-to" value={v.reqTo} onChange={x => set("reqTo", x)} suffix="sf max" invalid={Boolean(errors.reqTo)} />
                  </div>
                </Row>
              )}
              <Row id="req-type" label="Requirement type">
                <Pick id="req-type" items={REQUIREMENT_TYPES} value={v.requirementType} onChange={x => set("requirementType", x)} />
              </Row>
              {showRetail && (
                <Row id="retail-type" label="Retail deal type">
                  <Pick id="retail-type" items={RETAIL_DEAL_TYPES} value={v.retailDealType} onChange={x => set("retailDealType", x)} />
                </Row>
              )}
              <Row id="price-from" label="Target price" className="sm:col-span-2">
                <div className="grid grid-cols-2 gap-2">
                  <Num id="price-from" value={v.priceFrom} onChange={x => set("priceFrom", x)} suffix="$/sf/yr min" />
                  <Num id="price-to" value={v.priceTo} onChange={x => set("priceTo", x)} suffix="$/sf/yr max" />
                </div>
              </Row>
              <Row id="commencement" label="Target commencement date">
                <DateField label="Target commencement date" value={v.commencement} onChange={d => set("commencement", d ?? null)} />
              </Row>
              <Row id="projected" label="Projected lease execution date" error={errors.projectedExecution}>
                <DateField label="Projected lease execution date" value={v.projectedExecution} onChange={d => set("projectedExecution", d ?? null)} />
              </Row>
              <Row id="tim-list" label="Add to requirements list" className="sm:col-span-2">
                <Pick id="tim-list" items={TIM_LISTS} value={v.timList} onChange={x => set("timList", x)} />
              </Row>
            </FieldGroup>
            <Collapsible open={moreReq} onOpenChange={setMoreReq}>
              <CollapsibleTrigger render={<Button type="button" variant="link" size="sm" className="h-auto gap-1 px-0" />}>
                {moreReq ? "Less requirement info" : "More requirement info"}
                <ChevronDown className={moreReq ? "h-3.5 w-3.5 rotate-180" : "h-3.5 w-3.5"} />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <FieldGroup className={`${GRID} pt-4`}>
                  <Row id="submarkets" label="Target location" className="sm:col-span-2">
                    <Multi id="submarkets" items={FILTER_VALUES.submarket} value={v.submarkets} onChange={x => set("submarkets", x)} placeholder="Add submarkets" />
                  </Row>
                  <Row id="inquiry" label="Inquiry type">
                    <Pick id="inquiry" items={FILTER_VALUES.inquiry} value={v.inquiry} onChange={x => set("inquiry", x)} />
                  </Row>
                </FieldGroup>
              </CollapsibleContent>
            </Collapsible>
          </Section>

          <Section title="Asset and space">
            <FieldGroup>
              <Row id="assets" label="Assets" required error={errors.assets}>
                <Multi id="assets" items={ASSET_NAMES} value={v.assets} onChange={x => set("assets", x)} placeholder="Add assets" invalid={Boolean(errors.assets)} />
              </Row>
              <div className="flex items-center gap-2">
                <Switch id="available-only" checked={v.availableOnly} onCheckedChange={c => set("availableOnly", Boolean(c))} />
                <Label htmlFor="available-only" className="font-normal">Show available spaces only</Label>
              </div>
              <Row id="spaces" label="Spaces" error={errors.spaces} hint={v.assets.length === 0 ? "Choose an asset to see its spaces." : undefined}>
                <Multi id="spaces" items={spaceOptions} value={v.spaces} onChange={x => set("spaces", x)} placeholder={v.assets.length ? "Add spaces" : "Choose an asset first"} invalid={Boolean(errors.spaces)} />
              </Row>
              {mismatched.length > 0 && (
                <Alert variant="destructive">
                  <TriangleAlert />
                  <AlertTitle>{mismatched.length === 1 ? "A space is not in the selected assets" : `${mismatched.length} spaces are not in the selected assets`}</AlertTitle>
                  <AlertDescription>{mismatched.join(", ")}</AlertDescription>
                  <AlertAction>
                    <Button type="button" variant="outline" size="sm" onClick={() => set("spaces", v.spaces.filter(sp => spaceBelongs(sp, v.assets)))}>Remove</Button>
                  </AlertAction>
                </Alert>
              )}
            </FieldGroup>
          </Section>

          <Section title="Deal privacy">
            <FieldSet>
              <FieldLegend variant="label">Who can see this deal</FieldLegend>
              <RadioGroup value={v.privacy} onValueChange={x => set("privacy", x as "everyone" | "team")} aria-label="Who can see this deal">
                <div className="flex items-start gap-2">
                  <RadioGroupItem value="everyone" id="privacy-everyone" className="mt-0.5" />
                  <div className="flex flex-col">
                    <Label htmlFor="privacy-everyone" className="font-normal">Everyone with access to the asset</Label>
                    <span className="text-xs text-muted-foreground">The default. Anyone who can see the asset can see the deal.</span>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <RadioGroupItem value="team" id="privacy-team" className="mt-0.5" />
                  <div className="flex flex-col">
                    <Label htmlFor="privacy-team" className="font-normal">Deal team only</Label>
                    <span className="text-xs text-muted-foreground">Only the deal leads and the people you add below can see the deal.</span>
                  </div>
                </div>
              </RadioGroup>
            </FieldSet>
            {v.privacy === "team" && (
              <Row id="team-members" label="Deal team">
                <Multi id="team-members" items={TEAM_MEMBERS} value={v.teamMembers} onChange={x => set("teamMembers", x)} placeholder="Add people" />
              </Row>
            )}
          </Section>

          <Section title="Comment">
            <Field>
              <FieldLabel htmlFor="comment" className="sr-only">Comment</FieldLabel>
              <Textarea id="comment" rows={4} value={v.comment} onChange={e => set("comment", e.target.value)} placeholder="Add a comment" />
            </Field>
          </Section>
        </form>

        <DialogFooter className="mx-0 mb-0 border-t border-border/60 p-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          {!isEdit && <Button type="button" variant="outline" onClick={() => submit(true)}>Save and add proposal</Button>}
          <Button type="button" onClick={() => submit(false)}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
