import * as React from "react"
import { FileText, X } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle,
} from "@/components/ui/attachment"
import { DateField } from "@/components/date-field"
import { GRID, Num, Pick, Row, Section } from "@/components/deal-form"
import { SPACES, type Space } from "@/components/spaces-page"

// Add space form. Tabs, sections, fields, options and validation follow the legacy space form
// (spaces/Form: details, docs and photos, users). Laid out like the other create forms in the prototype.

export interface AssetRef { id: string; name: string }

export const SPACE_TYPES = [
  "Office", "Retail", "Industrial and warehouse", "Telecom", "Storage", "Flex", "Parking", "Amenities", "Rooftop", "Other",
  "Lab", "Manufacturing", "Residential", "Medical office", "Education", "Restaurant", "Leisure", "Unspecified",
]
const RETAIL_SPACE_TYPES = ["Anchor", "Jr. anchor", "Endcap", "Inline", "Elbow", "Pad site", "Out parcel"]
const CONDITIONS = [
  "2nd generation", "Category A+", "Challenged", "Core and shell", "Floor and shell", "Pre-built", "Pre-existing", "Raw", "Turnkey", "Under construction", "White box",
]
const FLOOR_COMPOSITIONS = ["Entire", "Partial"]
const AVAILABLE = ["Immediate", "Specified date", "Month to month", "Arranged"]
const NOT_AVAILABLE = ["Not available"]
const PAY_TYPES = ["/sf/month", "/sf/year", "amount/month", "amount/year"]
const RENT_STATUSES = ["Price negotiable", "Price non-negotiable"]
const ROLES = ["Owner", "Asset manager", "Leasing agent", "Viewer"]
const USERS = ["Dana Whitfield", "Marcus Lee", "Priya Nair", "Jordan Ellis", "Hannah Voss"]

const OFFICE_DETAILS = ["HVAC", "Parking", "Electrical", "Column spacing", "Ceiling height", "Sprinklers", "Roof"]
const INDUSTRIAL_DETAILS = [
  "HVAC", "Parking", "Electrical", "Column spacing", "Depth", "Dock high", "Office portion", "Trailer parking",
  "Ceiling height", "Sprinklers", "Roof", "Clear height", "Ground level doors", "Yard",
]
const RETAIL_DETAILS = ["HVAC", "Parking", "Electrical", "Column spacing", "Depth", "Frontage", "Ceiling height", "Sprinklers", "Roof"]

type UploadKind = "floorPlans" | "brochure" | "photos" | "documents"
const UPLOADS: { kind: UploadKind; label: string; multiple: boolean; accept: string }[] = [
  { kind: "floorPlans", label: "Floor plans", multiple: true, accept: "image/*,application/pdf" },
  { kind: "brochure", label: "Brochure", multiple: false, accept: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/*" },
  { kind: "photos", label: "Photos and renderings", multiple: true, accept: "image/*" },
  { kind: "documents", label: "Documents", multiple: true, accept: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,image/*" },
]

interface Permission { user: string; role: string; displayAsContact: boolean }

interface FormValues {
  asset: string
  suite: string
  floor: string
  floorComposition: string
  size: string
  listingSize: string
  minDivisible: string
  maxContiguous: string
  condition: string
  marketRent: string
  notes: string
  availability: string
  availabilityDate: Date | null
  spaceFor: string
  visibility: string
  listedOn: Date | null
  vacantOn: Date | null
  payType: string
  rentStatus: string
  rentFrom: string
  rentTo: string
  leaseTerm: string
  subtitle: string
  description: string
  spaceType: string
  retailSpaceType: string
  details: Record<string, string>
  files: Record<UploadKind, File[]>
  permissions: Permission[]
}

const BLANK: FormValues = {
  asset: "", suite: "", floor: "", floorComposition: "", size: "", listingSize: "", minDivisible: "", maxContiguous: "",
  condition: "", marketRent: "", notes: "", availability: "Immediate", availabilityDate: null, spaceFor: "Lease", visibility: "Private",
  listedOn: null, vacantOn: null, payType: "/sf/year", rentStatus: "Price negotiable", rentFrom: "", rentTo: "", leaseTerm: "",
  subtitle: "", description: "", spaceType: "Office", retailSpaceType: "", details: {},
  files: { floorPlans: [], brochure: [], photos: [], documents: [] }, permissions: [],
}

type Errors = Partial<Record<string, string>>

const num = (v: string) => (v.trim() === "" ? null : Number(v))

function validate(v: FormValues): Errors {
  const e: Errors = {}
  const isPublic = v.visibility === "Public"
  const listing = num(v.listingSize)
  if (!v.asset) e.asset = "Asset is required"
  if (!v.suite.trim()) e.suite = "Space name is required"
  if (!v.floor) e.floor = "Floor is required"
  if (num(v.size) === null) e.size = "Size is required"
  if (isPublic && !v.condition) e.condition = "Space condition is required for public spaces"
  if (v.availability === "Specified date" && !v.availabilityDate) e.availabilityDate = "Availability date is required"
  if (v.rentStatus === "Price non-negotiable" && num(v.rentFrom) === null) e.rentFrom = "Asking rent from is required for non-negotiable spaces"
  if (isPublic && v.spaceFor === "Lease" && !v.leaseTerm.trim()) e.leaseTerm = "Lease term is required for public spaces for lease"
  if (isPublic && listing === null) e.listingSize = "Listing size is required for public spaces"
  const positive = (key: keyof FormValues, label: string, strict = false) => {
    const n = num(v[key] as string)
    if (!e[key] && n !== null && (strict ? n <= 0 : n < 0)) e[key] = `${label} must be positive`
  }
  positive("size", "Size")
  positive("listingSize", "Listing size")
  positive("marketRent", "Market rent")
  positive("rentFrom", "Asking rent from", true)
  positive("rentTo", "Asking rent to", true)
  const min = num(v.minDivisible)
  const max = num(v.maxContiguous)
  if (min !== null && min <= 0) e.minDivisible = "Minimum divisible must be positive"
  else if (min !== null && listing !== null && min > listing) e.minDivisible = "Minimum divisible must be less than or equal to listing size"
  if (max !== null && max <= 0) e.maxContiguous = "Maximum contiguous must be positive"
  else if (max !== null && listing !== null && max < listing) e.maxContiguous = "Maximum contiguous must be greater than or equal to listing size"
  return e
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
export const longDate = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
/** YYYY-MM-DD in local time, so a picked date never shifts a day. */
export const toYMD = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

let created = 0

function toSpace(v: FormValues): Space {
  const notAvailable = v.availability === "Not available"
  const rent = num(v.rentFrom) ?? num(v.marketRent)
  const docs = Object.values(v.files).reduce((n, f) => n + f.length, 0)
  const floorNum = Number(v.floor.replace(/\D/g, "")) || 0
  return {
    id: `new-space-${++created}`,
    asset: v.asset,
    status: notAvailable ? "Unavailable" : "Available",
    floor: v.floor,
    floorNum,
    space: v.suite.trim(),
    sf: num(v.size) ?? 0,
    listingSf: num(v.listingSize),
    availability: v.availability === "Specified date" && v.availabilityDate ? longDate(v.availabilityDate) : v.availability,
    listingStatus: v.visibility === "Public" ? "Draft" : "Inactive",
    onMarketDate: toYMD(v.listedOn ?? new Date()),
    askingRent: rent,
    askingRentMax: num(v.rentTo),
    payType: v.payType,
    term: v.leaseTerm.trim() || "TBD",
    condition: (v.condition || "Pre-existing") as Space["condition"],
    days: 0,
    docs,
    archivedDate: null,
  }
}

/** Form values for an existing space, so it can be edited. */
function valuesOf(s: Space): FormValues {
  const known = [...AVAILABLE, ...NOT_AVAILABLE]
  return {
    ...BLANK,
    asset: s.asset,
    suite: s.space,
    floor: s.floor,
    size: String(s.sf),
    listingSize: s.listingSf == null ? "" : String(s.listingSf),
    availability: known.includes(s.availability) ? s.availability : s.availability ? "Specified date" : "Immediate",
    visibility: s.listingStatus === "Inactive" ? "Private" : "Public",
    rentFrom: s.askingRent == null ? "" : String(s.askingRent),
    rentTo: s.askingRentMax == null ? "" : String(s.askingRentMax),
    payType: s.payType ?? "/sf/year",
    leaseTerm: s.term === "TBD" ? "" : s.term,
  }
}

/** Floors of an asset, top floor first, as in VTS. */
export function floorsOf(asset: string): string[] {
  const seen = new Map<string, number>()
  SPACES.filter(s => s.asset === asset).forEach(s => seen.set(s.floor, s.floorNum))
  return [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f)
}

function FileField({ kind, label, multiple, accept, files, onChange }: {
  kind: UploadKind; label: string; multiple: boolean; accept: string; files: File[]; onChange: (f: File[]) => void
}) {
  return (
    <Row id={`space-file-${kind}`} label={label}>
      <Input
        id={`space-file-${kind}`} type="file" multiple={multiple} accept={accept}
        onChange={e => {
          const picked = Array.from(e.target.files ?? [])
          onChange(multiple ? [...files, ...picked] : picked.slice(0, 1))
          e.target.value = ""
        }}
      />
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((f, i) => (
            <Attachment key={`${f.name}-${i}`}>
              <AttachmentMedia><FileText className="size-5 text-muted-foreground" /></AttachmentMedia>
              <AttachmentContent>
                <AttachmentTitle>{f.name}</AttachmentTitle>
                <AttachmentDescription>{Math.max(1, Math.round(f.size / 1024))} KB</AttachmentDescription>
              </AttachmentContent>
              <AttachmentActions>
                <AttachmentAction variant="ghost" aria-label={`Remove ${f.name}`} onClick={() => onChange(files.filter((_, j) => j !== i))}><X /></AttachmentAction>
              </AttachmentActions>
            </Attachment>
          ))}
        </div>
      )}
    </Row>
  )
}

export function SpaceFormDialog({ open, onOpenChange, assets, defaultAsset, space, onSave }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  assets: AssetRef[]
  defaultAsset?: string
  /** When given, the form edits this space instead of creating one. */
  space?: Space
  onSave: (space: Space) => void
}) {
  const [v, setV] = React.useState<FormValues>(BLANK)
  const [errors, setErrors] = React.useState<Errors>({})
  const [tab, setTab] = React.useState("details")

  React.useEffect(() => {
    if (!open) return
    setV(space ? valuesOf(space) : { ...BLANK, asset: defaultAsset ?? "" })
    setErrors({})
    setTab("details")
  }, [open, defaultAsset, space])

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => setV(prev => ({ ...prev, [key]: value }))
  const floors = React.useMemo(() => floorsOf(v.asset), [v.asset])
  const isPublic = v.visibility === "Public"
  const notAvailable = v.availability === "Not available"
  const detailLabels = v.spaceType === "Office" ? OFFICE_DETAILS : v.spaceType === "Industrial and warehouse" ? INDUSTRIAL_DETAILS : v.spaceType === "Retail" ? RETAIL_DETAILS : []
  const detail = (label: string) => {
    const id = `space-detail-${label.toLowerCase().replace(/\s+/g, "-")}`
    const value = v.details[label] ?? ""
    const change = (x: string) => set("details", { ...v.details, [label]: x })
    return (
      <Row key={label} id={id} label={label}>
        {v.spaceType === "Retail" && label === "Frontage"
          ? <Num id={id} value={value} onChange={change} suffix="sf" />
          : <Input id={id} value={value} onChange={e => change(e.target.value)} />}
      </Row>
    )
  }

  function changeAsset(asset: string) {
    setV(prev => ({ ...prev, asset, floor: "", permissions: [] }))
  }
  function changeAvailability(availability: string) {
    setV(prev => ({
      ...prev,
      availability,
      availabilityDate: availability === "Specified date" ? prev.availabilityDate : null,
      visibility: availability === "Not available" ? "Private" : prev.visibility,
    }))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const next = validate(v)
    setErrors(next)
    if (Object.keys(next).length) { setTab("details"); return }
    onSave(toSpace(v))
    onOpenChange(false)
  }

  const errorCount = Object.keys(errors).length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border/60 p-5">
          <DialogTitle>{space ? "Edit space" : "Add space"}</DialogTitle>
          <DialogDescription>{space ? "Update this space. Fields marked with an asterisk are required." : "Create a space for an asset. Fields marked with an asterisk are required."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col gap-0">
            <div className="border-b border-border/60 px-5 pt-3">
              <TabsList variant="line">
                <TabsTrigger value="details">Space details</TabsTrigger>
                <TabsTrigger value="documents">Docs and photos</TabsTrigger>
                {v.asset && <TabsTrigger value="users">Users</TabsTrigger>}
              </TabsList>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {errorCount > 0 && (
                <Alert variant="destructive" className="mb-6">
                  <AlertTitle>{errorCount === 1 ? "1 field needs attention" : `${errorCount} fields need attention`}</AlertTitle>
                  <AlertDescription>{Object.values(errors).join(". ")}.</AlertDescription>
                </Alert>
              )}

              <TabsContent value="details" className="flex flex-col gap-8">
                <Section title="Asset information">
                  <FieldGroup className="grid grid-cols-1 gap-4">
                    <Row id="space-asset" label="Select asset" required error={errors.asset}>
                      <Pick id="space-asset" items={assets.map(a => a.name)} value={v.asset} onChange={changeAsset} invalid={Boolean(errors.asset)} />
                    </Row>
                  </FieldGroup>
                </Section>

                <Section title="Basic information">
                  <FieldGroup className={GRID}>
                    <Row id="space-suite" label="Space name" required error={errors.suite} className="sm:col-span-2">
                      <Input id="space-suite" value={v.suite} aria-invalid={errors.suite ? true : undefined} onChange={e => set("suite", e.target.value)} />
                    </Row>
                    <Row id="space-floor" label="Floor" required error={errors.floor} hint={v.asset ? undefined : "Select an asset first"}>
                      <Pick id="space-floor" items={floors} value={v.floor} onChange={x => set("floor", x)} invalid={Boolean(errors.floor)} />
                    </Row>
                    <Row id="space-floor-composition" label="Floor composition">
                      <Pick id="space-floor-composition" items={FLOOR_COMPOSITIONS} value={v.floorComposition} onChange={x => set("floorComposition", x)} />
                    </Row>
                    <Row id="space-size" label="Size" required error={errors.size}>
                      <Num id="space-size" value={v.size} onChange={x => set("size", x)} suffix="sf" invalid={Boolean(errors.size)} />
                    </Row>
                    <Row id="space-listing-size" label="Listing size" required={isPublic} error={errors.listingSize}>
                      <Num id="space-listing-size" value={v.listingSize} onChange={x => set("listingSize", x)} suffix="sf" invalid={Boolean(errors.listingSize)} />
                    </Row>
                    <Row id="space-min-divisible" label="Minimum divisible" error={errors.minDivisible}>
                      <Num id="space-min-divisible" value={v.minDivisible} onChange={x => set("minDivisible", x)} suffix="sf" invalid={Boolean(errors.minDivisible)} />
                    </Row>
                    <Row id="space-max-contiguous" label="Maximum contiguous" error={errors.maxContiguous}>
                      <Num id="space-max-contiguous" value={v.maxContiguous} onChange={x => set("maxContiguous", x)} suffix="sf" invalid={Boolean(errors.maxContiguous)} />
                    </Row>
                    <Row id="space-condition" label="Space condition" required={isPublic} error={errors.condition}>
                      <Pick id="space-condition" items={CONDITIONS} value={v.condition} onChange={x => set("condition", x)} invalid={Boolean(errors.condition)} />
                    </Row>
                    <Row id="space-market-rent" label="Market rent" error={errors.marketRent}>
                      <Num id="space-market-rent" value={v.marketRent} onChange={x => set("marketRent", x)} suffix="/sf" invalid={Boolean(errors.marketRent)} />
                    </Row>
                    <Row id="space-notes" label="Internal space notes" className="sm:col-span-2">
                      <Textarea id="space-notes" value={v.notes} onChange={e => set("notes", e.target.value)} />
                    </Row>
                  </FieldGroup>
                </Section>

                <Section title="Availability information">
                  <FieldGroup className={GRID}>
                    <Row id="space-availability" label="Availability status" className={v.availability === "Specified date" ? undefined : "sm:col-span-2"}>
                      <Select value={v.availability} onValueChange={x => x && changeAvailability(x as string)}>
                        <SelectTrigger id="space-availability" className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectLabel>Available</SelectLabel>
                            {AVAILABLE.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                          </SelectGroup>
                          <SelectGroup>
                            <SelectLabel>Not available</SelectLabel>
                            {NOT_AVAILABLE.map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Row>
                    {v.availability === "Specified date" && (
                      <Row id="space-availability-date" label="Availability date" required error={errors.availabilityDate}>
                        <DateField id="space-availability-date" label="Availability date" value={v.availabilityDate} onChange={d => set("availabilityDate", d ?? null)} />
                      </Row>
                    )}
                  </FieldGroup>
                </Section>

                <Section title="Listing information">
                  <FieldGroup className={GRID}>
                    <Row id="space-for" label="Space for">
                      <Pick id="space-for" items={["Lease", "Sale"]} value={v.spaceFor} onChange={x => set("spaceFor", x)} />
                    </Row>
                    <Row id="space-visibility" label="Visibility" hint={notAvailable ? "Spaces that are not available stay private" : undefined}>
                      {notAvailable
                        ? <Input id="space-visibility" value="Private" disabled readOnly />
                        : <Pick id="space-visibility" items={["Public", "Private"]} value={v.visibility} onChange={x => set("visibility", x)} />}
                    </Row>
                    <Row id="space-listed-on" label="Listed on">
                      <DateField id="space-listed-on" label="Listed on" value={v.listedOn} onChange={d => set("listedOn", d ?? null)} />
                    </Row>
                    <Row id="space-vacant-on" label="Vacant on">
                      <DateField id="space-vacant-on" label="Vacant on" value={v.vacantOn} onChange={d => set("vacantOn", d ?? null)} />
                    </Row>
                    <Row id="space-pay-type" label="Rental pay type" hint={v.asset ? undefined : "Select an asset to view options"}>
                      <Pick id="space-pay-type" items={v.asset ? PAY_TYPES : []} value={v.payType} onChange={x => set("payType", x)} />
                    </Row>
                    <Row id="space-rent-status" label="Rent status">
                      <Pick id="space-rent-status" items={RENT_STATUSES} value={v.rentStatus} onChange={x => set("rentStatus", x)} />
                    </Row>
                    <Row id="space-rent-from" label="Asking rent from" required={v.rentStatus === "Price non-negotiable"} error={errors.rentFrom}>
                      <Num id="space-rent-from" value={v.rentFrom} onChange={x => set("rentFrom", x)} invalid={Boolean(errors.rentFrom)} />
                    </Row>
                    <Row id="space-rent-to" label="Asking rent to" error={errors.rentTo}>
                      <Num id="space-rent-to" value={v.rentTo} onChange={x => set("rentTo", x)} invalid={Boolean(errors.rentTo)} />
                    </Row>
                    <Row id="space-lease-term" label="Lease term" required={isPublic && v.spaceFor === "Lease"} error={errors.leaseTerm}>
                      <Input id="space-lease-term" maxLength={255} value={v.leaseTerm} aria-invalid={errors.leaseTerm ? true : undefined} onChange={e => set("leaseTerm", e.target.value)} />
                    </Row>
                    <Row id="space-subtitle" label="Subtitle">
                      <Input id="space-subtitle" value={v.subtitle} onChange={e => set("subtitle", e.target.value)} />
                    </Row>
                    <Row id="space-description" label="Space description for listing" className="sm:col-span-2">
                      <Textarea id="space-description" value={v.description} onChange={e => set("description", e.target.value)} />
                    </Row>
                  </FieldGroup>
                </Section>

                <Section title="Type information">
                  <FieldGroup className={GRID}>
                    <Row id="space-type" label="Space type" className={v.spaceType === "Retail" ? undefined : "sm:col-span-2"}>
                      <Pick id="space-type" items={SPACE_TYPES} value={v.spaceType} onChange={x => set("spaceType", x)} />
                    </Row>
                    {v.spaceType === "Retail" && (
                      <Row id="space-retail-type" label="Retail space type">
                        <Pick id="space-retail-type" items={RETAIL_SPACE_TYPES} value={v.retailSpaceType} onChange={x => set("retailSpaceType", x)} />
                      </Row>
                    )}
                    {detailLabels.map(detail)}
                  </FieldGroup>
                </Section>
              </TabsContent>

              <TabsContent value="documents" className="flex flex-col gap-6">
                <FieldGroup className="grid grid-cols-1 gap-6">
                  {UPLOADS.map(u => (
                    <FileField key={u.kind} {...u} files={v.files[u.kind]} onChange={f => set("files", { ...v.files, [u.kind]: f })} />
                  ))}
                </FieldGroup>
              </TabsContent>

              <TabsContent value="users" className="flex flex-col gap-4">
                <Section title="Manage users">
                  <FieldGroup className="grid grid-cols-1 gap-4">
                    <Row id="space-add-user" label="Add user">
                      <Pick
                        id="space-add-user" placeholder="Select a user"
                        items={USERS.filter(u => !v.permissions.some(p => p.user === u))}
                        value="" onChange={user => set("permissions", [...v.permissions, { user, role: ROLES[0], displayAsContact: false }])}
                      />
                    </Row>
                    {v.permissions.map((p, i) => (
                      <div key={p.user} className="flex flex-col gap-2">
                        <div className="flex items-end gap-3">
                          <Row id={`space-user-${i}`} label="User" className="flex-1"><Input id={`space-user-${i}`} value={p.user} disabled readOnly /></Row>
                          <Row id={`space-role-${i}`} label="Role" className="flex-1">
                            <Pick id={`space-role-${i}`} items={ROLES} value={p.role} onChange={role => set("permissions", v.permissions.map((q, j) => (j === i ? { ...q, role } : q)))} />
                          </Row>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${p.user}`} onClick={() => set("permissions", v.permissions.filter((_, j) => j !== i))}><X /></Button>
                        </div>
                        <Field orientation="horizontal">
                          <Checkbox
                            id={`space-contact-${i}`} checked={p.displayAsContact}
                            onCheckedChange={c => set("permissions", v.permissions.map((q, j) => (j === i ? { ...q, displayAsContact: Boolean(c) } : q)))}
                          />
                          <FieldLabel htmlFor={`space-contact-${i}`}>Display as contact</FieldLabel>
                        </Field>
                      </div>
                    ))}
                  </FieldGroup>
                </Section>
              </TabsContent>
            </div>
          </Tabs>
          <DialogFooter className="mx-0 mb-0 border-t border-border/60 p-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

