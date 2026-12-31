import * as React from "react"
import { ChevronDown, Plus, X } from "lucide-react"
import { useRequirementLists } from "@/lib/requirement-lists"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { FieldGroup } from "@/components/ui/field"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DateField, fromMDY, toMDY } from "@/components/date-field"
import { GRID, Multi, Num, Pick, Row, Section } from "@/components/deal-form"
import {
  CURRENCIES, INDUSTRIES, LEADS, PRICE_UNITS, SPACE_TYPES, STATUS_OPTIONS, SUBMARKETS,
  type Requirement, type RequirementContact, type RequirementStatus,
} from "@/components/requirements-page"

// Add and edit requirement form. Fields, labels and options follow the legacy requirement form
// (market-intelligence/tims/Form: tenant info, target info, additional info). Laid out like the deal form.

type FormValues = {
  tenant: string
  industry: string
  contacts: (RequirementContact & { id: number })[]
  currentSize: string
  currentRent: string
  leaseExpiration: Date | null
  currentAddress: string
  sizeMin: string
  sizeMax: string
  spaceType: string
  priceFrom: string
  priceTo: string
  priceUnit: string
  commencement: Date | null
  deskMin: string
  deskMax: string
  submarkets: string[]
  description: string
  status: RequirementStatus
  currency: string
  listId: string
  lead: string
}

type Errors = Partial<Record<"listId" | "size" | "desks" | "price", string>>

const BLANK: FormValues = {
  tenant: "", industry: "", contacts: [], currentSize: "", currentRent: "", leaseExpiration: null, currentAddress: "",
  sizeMin: "", sizeMax: "", spaceType: "", priceFrom: "", priceTo: "", priceUnit: "rsf/year", commencement: null,
  deskMin: "", deskMax: "", submarkets: [], description: "", status: "active", currency: "USD", listId: "", lead: LEADS[0],
}

const num = (s: string) => (s.trim() === "" ? null : Number(s))
const str = (n: number | null) => (n == null ? "" : String(n))
const shortDate = (d: Date) => `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${String(d.getFullYear()).slice(-2)}`
let nextId = 1
const newId = () => nextId++
const CONTACT_TYPES = ["Contact", "Broker"]

function valuesFromRequirement(r: Requirement): FormValues {
  return {
    tenant: r.tenant, industry: r.industry, contacts: r.contacts.map(c => ({ ...c, id: newId() })),
    currentSize: str(r.currentSize), currentRent: str(r.currentRent), leaseExpiration: fromMDY(r.leaseExpiration), currentAddress: r.currentAddress,
    sizeMin: str(r.sizeMin), sizeMax: str(r.sizeMax), spaceType: r.spaceType, priceFrom: str(r.priceFrom), priceTo: str(r.priceTo),
    priceUnit: r.priceUnit, commencement: fromMDY(r.commencement), deskMin: str(r.deskMin), deskMax: str(r.deskMax),
    submarkets: r.submarkets, description: r.description, status: r.status, currency: r.currency, listId: r.listId, lead: r.lead,
  }
}

function validate(v: FormValues): Errors {
  const e: Errors = {}
  if (!v.listId) e.listId = "This field is required."
  const order = (a: string, b: string) => num(a) != null && num(b) != null && (num(a) as number) > (num(b) as number)
  if (order(v.sizeMin, v.sizeMax)) e.size = "The minimum is larger than the maximum."
  if (order(v.deskMin, v.deskMax)) e.desks = "The minimum is larger than the maximum."
  if (order(v.priceFrom, v.priceTo)) e.price = "The minimum is larger than the maximum."
  return e
}

export function RequirementFormDialog({ open, requirement, tenantHint, queueLabel, onOpenChange, onSave, onDelete }: {
  open: boolean
  requirement?: Requirement | null
  /** Tenant name to start a new requirement with, for example from an uploaded file name. */
  tenantHint?: string
  /** For example "File 2 of 5" while a bulk upload is reviewed one file at a time. */
  queueLabel?: string | null
  onOpenChange: (open: boolean) => void
  onSave: (r: Requirement) => void
  /** Edit mode only: removes the requirement. */
  onDelete?: (r: Requirement) => void
}) {
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  const isEdit = Boolean(requirement)
  const lists = useRequirementLists()
  const [v, setV] = React.useState<FormValues>(BLANK)
  const [errors, setErrors] = React.useState<Errors>({})
  const [moreTenant, setMoreTenant] = React.useState(false)
  const [moreTarget, setMoreTarget] = React.useState(false)

  React.useEffect(() => {
    if (!open) return
    setV(requirement ? valuesFromRequirement(requirement) : { ...BLANK, tenant: tenantHint ?? "" })
    setErrors({})
    setMoreTenant(false)
    setMoreTarget(false)
  }, [open, requirement, tenantHint])

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => setV(prev => ({ ...prev, [key]: value }))
  const patchContact = (id: number, change: Partial<RequirementContact>) => set("contacts", v.contacts.map(c => (c.id === id ? { ...c, ...change } : c)))
  const listName = lists.find(l => l.id === v.listId)?.name ?? ""

  function submit() {
    const next = validate(v)
    setErrors(next)
    if (Object.keys(next).length > 0) return
    onSave({
      id: requirement?.id ?? `new-${Date.now()}`,
      tenant: v.tenant.trim() || "Unnamed tenant",
      standardizedName: requirement?.standardizedName,
      industry: v.industry,
      contacts: v.contacts.filter(c => c.name.trim()).map(({ name, role, company }) => ({ name: name.trim(), role, company })),
      status: v.status,
      submarkets: v.submarkets,
      sizeMin: num(v.sizeMin), sizeMax: num(v.sizeMax), deskMin: num(v.deskMin), deskMax: num(v.deskMax),
      spaceType: v.spaceType, listId: v.listId, lead: v.lead,
      created: requirement?.created ?? shortDate(new Date()),
      leaseExpiration: v.leaseExpiration ? toMDY(v.leaseExpiration) : "",
      currentSize: num(v.currentSize), currentRent: num(v.currentRent), currentAddress: v.currentAddress,
      priceFrom: num(v.priceFrom), priceTo: num(v.priceTo), priceUnit: v.priceUnit, currency: v.currency,
      commencement: v.commencement ? toMDY(v.commencement) : "",
      description: v.description,
      comments: requirement?.comments ?? [],
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border/60 p-5">
          <DialogTitle className="text-xl font-semibold">{isEdit ? "Edit requirement" : "New requirement"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update the tenant and what they are looking for." : `${queueLabel ? `${queueLabel}. ` : ""}Track what a tenant is looking for. Choose the list it belongs to.`}
          </DialogDescription>
        </DialogHeader>

        <form className="flex flex-1 flex-col gap-8 overflow-y-auto p-5" onSubmit={e => { e.preventDefault(); submit() }} noValidate>
          <Section title="Requirement overview">
            <FieldGroup className={GRID}>
              <Row id="rq-list" label="List" required error={errors.listId}>
                <Pick id="rq-list" items={lists.map(l => l.name)} value={listName}
                  onChange={name => set("listId", lists.find(l => l.name === name)?.id ?? "")} placeholder="Select a list" />
              </Row>
              <Row id="rq-status" label="Status">
                <Pick id="rq-status" items={STATUS_OPTIONS.map(s => s.label)} value={STATUS_OPTIONS.find(s => s.value === v.status)?.label ?? ""}
                  onChange={label => set("status", (STATUS_OPTIONS.find(s => s.label === label)?.value ?? "active") as RequirementStatus)} />
              </Row>
              <Row id="rq-lead" label="Requirement lead">
                <Pick id="rq-lead" items={LEADS} value={v.lead} onChange={x => set("lead", x)} />
              </Row>
              <Row id="rq-currency" label="Currency">
                <Pick id="rq-currency" items={CURRENCIES} value={v.currency} onChange={x => set("currency", x)} />
              </Row>
            </FieldGroup>
          </Section>

          <Section title="Tenant">
            <FieldGroup className={GRID}>
              <Row id="rq-tenant" label="Tenant">
                <Input id="rq-tenant" value={v.tenant} onChange={e => set("tenant", e.target.value)} />
              </Row>
              <Row id="rq-industry" label="Industry">
                <Pick id="rq-industry" items={INDUSTRIES} value={v.industry} onChange={x => set("industry", x)} placeholder="Select an industry" />
              </Row>
              <Row id="rq-contact-0" label="Contacts and brokers" className="sm:col-span-2">
                <div className="flex flex-col gap-2">
                  {v.contacts.map((c, i) => (
                    <div key={c.id} className="flex gap-2">
                      <Input id={`rq-contact-${i}`} aria-label="Contact name" className="min-w-0 flex-1" placeholder="Name" value={c.name} onChange={e => patchContact(c.id, { name: e.target.value })} />
                      <div className="w-36 shrink-0">
                        <Pick id={`rq-contact-type-${i}`} items={CONTACT_TYPES} value={c.role} onChange={x => patchContact(c.id, { role: x as RequirementContact["role"] })} />
                      </div>
                      <Button type="button" variant="ghost" size="icon" aria-label="Remove contact" onClick={() => set("contacts", v.contacts.filter(x => x.id !== c.id))}><X /></Button>
                    </div>
                  ))}
                  <Button type="button" variant="link" size="sm" className="h-auto gap-1 self-start px-0"
                    onClick={() => set("contacts", [...v.contacts, { id: newId(), name: "", role: "Contact" }])}>
                    <Plus className="h-3.5 w-3.5" />Add contact or broker
                  </Button>
                </div>
              </Row>
            </FieldGroup>
            <Collapsible open={moreTenant} onOpenChange={setMoreTenant}>
              <CollapsibleTrigger render={<Button type="button" variant="link" size="sm" className="h-auto gap-1 px-0" />}>
                {moreTenant ? "Less tenant info" : "More tenant info"}
                <ChevronDown className={moreTenant ? "h-3.5 w-3.5 rotate-180" : "h-3.5 w-3.5"} />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <FieldGroup className={`${GRID} pt-4`}>
                  <Row id="rq-address" label="Current address" className="sm:col-span-2">
                    <Input id="rq-address" value={v.currentAddress} onChange={e => set("currentAddress", e.target.value)} />
                  </Row>
                  <Row id="rq-lease-exp" label="Lease expiration date">
                    <DateField label="Lease expiration date" value={v.leaseExpiration} onChange={d => set("leaseExpiration", d ?? null)} />
                  </Row>
                  <Row id="rq-cur-size" label="Current size">
                    <Num id="rq-cur-size" value={v.currentSize} onChange={x => set("currentSize", x)} suffix="sf" />
                  </Row>
                  <Row id="rq-cur-rent" label="Current rent">
                    <Num id="rq-cur-rent" value={v.currentRent} onChange={x => set("currentRent", x)} suffix="$/sf/yr" />
                  </Row>
                </FieldGroup>
              </CollapsibleContent>
            </Collapsible>
          </Section>

          <Section title="Target">
            <FieldGroup className={GRID}>
              <Row id="rq-size-min" label="Size" error={errors.size} className="sm:col-span-2">
                <div className="grid grid-cols-2 gap-2">
                  <Num id="rq-size-min" value={v.sizeMin} onChange={x => set("sizeMin", x)} suffix="sf min" invalid={Boolean(errors.size)} />
                  <Num id="rq-size-max" value={v.sizeMax} onChange={x => set("sizeMax", x)} suffix="sf max" invalid={Boolean(errors.size)} />
                </div>
              </Row>
              <Row id="rq-space-type" label="Space type">
                <Pick id="rq-space-type" items={SPACE_TYPES} value={v.spaceType} onChange={x => set("spaceType", x)} placeholder="Select a space type" />
              </Row>
              <Row id="rq-commencement" label="Commencement date">
                <DateField label="Commencement date" value={v.commencement} onChange={d => set("commencement", d ?? null)} />
              </Row>
              <Row id="rq-price-from" label="Target budget" error={errors.price} className="sm:col-span-2">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Num id="rq-price-from" value={v.priceFrom} onChange={x => set("priceFrom", x)} suffix="min" invalid={Boolean(errors.price)} />
                  <Num id="rq-price-to" value={v.priceTo} onChange={x => set("priceTo", x)} suffix="max" invalid={Boolean(errors.price)} />
                  <Pick id="rq-price-unit" items={PRICE_UNITS.map(u => u.label)} value={PRICE_UNITS.find(u => u.value === v.priceUnit)?.label ?? ""}
                    onChange={label => set("priceUnit", PRICE_UNITS.find(u => u.label === label)?.value ?? "rsf/year")} />
                </div>
              </Row>
              <Row id="rq-desk-min" label="Desk count" error={errors.desks} className="sm:col-span-2">
                <div className="grid grid-cols-2 gap-2">
                  <Num id="rq-desk-min" value={v.deskMin} onChange={x => set("deskMin", x)} suffix="desks min" invalid={Boolean(errors.desks)} />
                  <Num id="rq-desk-max" value={v.deskMax} onChange={x => set("deskMax", x)} suffix="desks max" invalid={Boolean(errors.desks)} />
                </div>
              </Row>
            </FieldGroup>
            <Collapsible open={moreTarget} onOpenChange={setMoreTarget}>
              <CollapsibleTrigger render={<Button type="button" variant="link" size="sm" className="h-auto gap-1 px-0" />}>
                {moreTarget ? "Less target info" : "More target info"}
                <ChevronDown className={moreTarget ? "h-3.5 w-3.5 rotate-180" : "h-3.5 w-3.5"} />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <FieldGroup className={`${GRID} pt-4`}>
                  <Row id="rq-submarkets" label="Target location" className="sm:col-span-2">
                    <Multi id="rq-submarkets" items={SUBMARKETS} value={v.submarkets} onChange={x => set("submarkets", x)} placeholder="Add submarkets" />
                  </Row>
                  <Row id="rq-desc" label="Description" className="sm:col-span-2">
                    <Textarea id="rq-desc" rows={3} value={v.description} onChange={e => set("description", e.target.value)} />
                  </Row>
                </FieldGroup>
              </CollapsibleContent>
            </Collapsible>
          </Section>
        </form>

        <DialogFooter className="mx-0 mb-0 border-t border-border/60 p-4">
          {isEdit && onDelete && <Button type="button" variant="destructive" className="mr-auto" onClick={() => setConfirmDelete(true)}>Delete</Button>}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" onClick={submit}>Save</Button>
        </DialogFooter>
      </DialogContent>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this requirement?</AlertDialogTitle>
            <AlertDialogDescription>This removes {requirement?.tenant} from your requirements. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (requirement) onDelete?.(requirement); setConfirmDelete(false); onOpenChange(false) }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  )
}
