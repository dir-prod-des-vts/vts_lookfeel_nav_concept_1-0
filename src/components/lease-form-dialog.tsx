import * as React from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { FieldGroup, FieldLabel } from "@/components/ui/field"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DateField, fromMDY, toMDY } from "@/components/date-field"
import { GRID, Num, Pick, Row, Section } from "@/components/deal-form"
import { LEASES, type Lease } from "@/components/leases-page"
import { SPACES } from "@/components/spaces-page"
import { toast } from "sonner"
import { addLease, openEditLease, saveLeaseEdit, setAddLeaseOpen, useAddLeaseOpen, useAddLeasePrefill, useEditingLease } from "@/lib/add-lease"

// Add lease form. Fields and rules follow the legacy create lease contract: a tenant name and at least one space are
// required, then the lease term (commencement, expiration or month to month), renewal status, lease structure and the
// base rent. Optional deal term sections (escalations, free rent, expenses, credits, commissions, rights) are added from
// the lease profile after the lease exists.

export const RENEWAL_STATUSES = ["Renewing", "Negotiating", "Not renewing", "Unknown"]
export const LEASE_STRUCTURES = ["Full service", "Modified gross", "Triple net"]

interface FormValues {
  tenant: string
  asset: string
  space: string
  renewalStatus: string
  structure: string
  commencement: Date | null
  expiration: Date | null
  monthToMonth: boolean
  execution: Date | null
  baseRent: string
  additionalRent: string
}

const BLANK: FormValues = {
  tenant: "", asset: "", space: "", renewalStatus: "Unknown", structure: "", commencement: null, expiration: null,
  monthToMonth: false, execution: null, baseRent: "", additionalRent: "",
}

type Errors = Partial<Record<keyof FormValues, string>>

const num = (v: string) => (v.trim() === "" ? null : Number(v))

function validate(v: FormValues): Errors {
  const e: Errors = {}
  if (!v.tenant.trim()) e.tenant = "Tenant name is required"
  if (!v.asset) e.asset = "Asset is required"
  if (!v.space) e.space = "Select at least one space"
  if (!v.commencement) e.commencement = "Commencement date is required"
  if (!v.monthToMonth && !v.expiration) e.expiration = "Expiration date is required unless the lease is month to month"
  if (v.commencement && v.expiration && v.expiration <= v.commencement) e.expiration = "Expiration must be after commencement"
  const base = num(v.baseRent)
  if (base === null) e.baseRent = "Base rent is required"
  else if (base <= 0) e.baseRent = "Base rent must be positive"
  const extra = num(v.additionalRent)
  if (extra !== null && extra < 0) e.additionalRent = "Additional rent must be positive"
  return e
}

let created = 0
const monthsBetween = (a: Date, b: Date) => Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()))

function valuesOf(l: Lease): FormValues {
  return {
    tenant: l.tenant, asset: l.asset, space: l.suite, renewalStatus: l.renewalStatus || "Unknown", structure: l.leaseStructure ?? "",
    commencement: fromMDY(l.lcd) ?? null, expiration: fromMDY(l.lxd) ?? null, monthToMonth: Boolean(l.monthToMonth),
    execution: fromMDY(l.executionDate) ?? null, baseRent: String(l.baseRent), additionalRent: l.additionalRentPsf ? String(l.additionalRentPsf) : "",
  }
}

function toLease(v: FormValues, keep?: Lease): Lease {
  const space = SPACES.find(s => s.asset === v.asset && s.space === v.space)
  const sf = space?.sf ?? keep?.sf ?? 0
  const base = num(v.baseRent) ?? 0
  const extra = num(v.additionalRent) ?? 0
  const lcd = v.commencement as Date
  const now = new Date()
  const committed = lcd > now
  const lxd = v.monthToMonth || !v.expiration ? null : v.expiration
  const term = lxd ? monthsBetween(lcd, lxd) : 0
  return {
    ...keep,
    id: keep?.id ?? `new-lease-${++created}`,
    tenant: v.tenant.trim(),
    asset: v.asset,
    floor: space?.floor ?? keep?.floor ?? "",
    suite: v.space,
    sf,
    baseRent: base,
    annualRent: Math.round(base * sf),
    additionalRentPsf: extra,
    grossRentPsf: Math.round((base + extra) * 100) / 100,
    marketRentPsf: base,
    renewalStatus: v.renewalStatus === "Unknown" ? "" : v.renewalStatus,
    lastUpdate: toMDY(now),
    lcd: toMDY(lcd),
    lxd: lxd ? toMDY(lxd) : "",
    executionDate: v.execution ? toMDY(v.execution) : "",
    terminationDate: "",
    terminationType: "",
    rentReviewDate: "",
    tenantAct: "",
    passingRentYr: Math.round(base * sf),
    passingRentPsf: base,
    nextRent: 0,
    term,
    remaining: lxd ? monthsBetween(now, lxd) : 0,
    leaseStatus: committed ? "Committed" : "In Place",
    status: committed ? "Pending" : "Active",
    type: "Direct",
    options: [],
    leaseStructure: v.structure || undefined,
    monthToMonth: v.monthToMonth || undefined,
  }
}

const ASSETS = Array.from(new Set(LEASES.map(l => l.asset))).sort()

/** Space names of an asset, with the floor, so a lease can be tied to one. */
function spacesOf(asset: string) {
  return SPACES.filter(s => s.asset === asset && !s.hypothetical).map(s => s.space)
}

export function LeaseFormDialog({ open, onOpenChange, defaultAsset, defaultSpace, lease, onSave }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultAsset?: string
  defaultSpace?: string
  /** Edit mode: the lease being changed. */
  lease?: Lease | null
  onSave: (lease: Lease) => void
}) {
  const [v, setV] = React.useState<FormValues>(BLANK)
  const [errors, setErrors] = React.useState<Errors>({})

  React.useEffect(() => {
    if (!open) return
    setV(lease ? valuesOf(lease) : { ...BLANK, asset: defaultAsset ?? "", space: defaultSpace ?? "" })
    setErrors({})
  }, [open, defaultAsset, defaultSpace, lease])

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => setV(prev => ({ ...prev, [key]: value }))
  const spaces = React.useMemo(() => spacesOf(v.asset), [v.asset])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const next = validate(v)
    setErrors(next)
    if (Object.keys(next).length) return
    onSave(toLease(v, lease ?? undefined))
    onOpenChange(false)
  }

  const errorCount = Object.keys(errors).length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-border/60 p-5">
          <DialogTitle>{lease ? "Edit lease" : "Add lease"}</DialogTitle>
          <DialogDescription>{lease ? "Change the lease terms. Fields marked with an asterisk are required." : "Create a lease for a tenant and a space. Fields marked with an asterisk are required."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-1 flex-col gap-8 overflow-y-auto p-5">
            {errorCount > 0 && (
              <Alert variant="destructive">
                <AlertTitle>{errorCount === 1 ? "1 field needs attention" : `${errorCount} fields need attention`}</AlertTitle>
                <AlertDescription>{Object.values(errors).join(". ")}.</AlertDescription>
              </Alert>
            )}

            <Section title="Tenant and space">
              <FieldGroup className={GRID}>
                <Row id="lease-tenant" label="Tenant name" required error={errors.tenant} className="sm:col-span-2">
                  <Input id="lease-tenant" value={v.tenant} aria-invalid={errors.tenant ? true : undefined} onChange={e => set("tenant", e.target.value)} />
                </Row>
                <Row id="lease-asset" label="Asset" required error={errors.asset}>
                  <Pick id="lease-asset" items={ASSETS} value={v.asset} onChange={x => setV(prev => ({ ...prev, asset: x, space: "" }))} invalid={Boolean(errors.asset)} />
                </Row>
                <Row id="lease-space" label="Space" required error={errors.space} hint={v.asset ? undefined : "Select an asset first"}>
                  <Pick id="lease-space" items={spaces} value={v.space} onChange={x => set("space", x)} invalid={Boolean(errors.space)} />
                </Row>
              </FieldGroup>
            </Section>

            <Section title="Lease term">
              <FieldGroup className={GRID}>
                <Row id="lease-commencement" label="Commencement date" required error={errors.commencement}>
                  <DateField id="lease-commencement" label="Commencement date" value={v.commencement} onChange={d => set("commencement", d ?? null)} />
                </Row>
                <Row id="lease-expiration" label="Expiration date" required={!v.monthToMonth} error={errors.expiration}>
                  <DateField id="lease-expiration" label="Expiration date" value={v.expiration} onChange={d => set("expiration", d ?? null)} />
                </Row>
                <Row id="lease-execution" label="Execution date">
                  <DateField id="lease-execution" label="Execution date" value={v.execution} onChange={d => set("execution", d ?? null)} />
                </Row>
                <div className="flex items-end gap-2 pb-2">
                  <Checkbox id="lease-mtm" checked={v.monthToMonth} onCheckedChange={c => set("monthToMonth", c === true)} />
                  <FieldLabel htmlFor="lease-mtm">Month to month</FieldLabel>
                </div>
                <Row id="lease-renewal" label="Renewal status">
                  <Pick id="lease-renewal" items={RENEWAL_STATUSES} value={v.renewalStatus} onChange={x => set("renewalStatus", x)} />
                </Row>
                <Row id="lease-structure" label="Lease structure">
                  <Pick id="lease-structure" items={LEASE_STRUCTURES} value={v.structure} onChange={x => set("structure", x)} />
                </Row>
              </FieldGroup>
            </Section>

            <Section title="Rent">
              <FieldGroup className={GRID}>
                <Row id="lease-base-rent" label="Base rent" required error={errors.baseRent}>
                  <Num id="lease-base-rent" value={v.baseRent} onChange={x => set("baseRent", x)} suffix="/sf/yr" invalid={Boolean(errors.baseRent)} />
                </Row>
                <Row id="lease-additional-rent" label="Additional rent" error={errors.additionalRent}>
                  <Num id="lease-additional-rent" value={v.additionalRent} onChange={x => set("additionalRent", x)} suffix="/sf/yr" invalid={Boolean(errors.additionalRent)} />
                </Row>
              </FieldGroup>
            </Section>
          </div>
          <DialogFooter className="mx-0 mb-0 border-t border-border/60 p-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">{lease ? "Save" : "Add lease"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Mounted once in the app so any page can open it. */
export function GlobalLeaseForm() {
  const open = useAddLeaseOpen()
  const prefill = useAddLeasePrefill()
  const editing = useEditingLease()
  return (
    <>
      <LeaseFormDialog
        open={open}
        onOpenChange={setAddLeaseOpen}
        defaultAsset={prefill.asset}
        defaultSpace={prefill.space}
        onSave={addLease}
      />
      <LeaseFormDialog
        open={editing !== null}
        onOpenChange={o => { if (!o) openEditLease(null) }}
        lease={editing}
        onSave={l => { saveLeaseEdit(l); toast.success("Lease updated", { description: l.tenant }) }}
      />
    </>
  )
}
