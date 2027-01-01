import * as React from "react"
import { toast } from "sonner"
import { Building2, CalendarCheck, CalendarClock, ClipboardList, Contact, DollarSign, Globe, Home, Layers, Tag, Inbox, Landmark, MapPin, Network, Pencil, Percent, Plus, Ruler, ShieldAlert, Trash2, Users } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { dealToValues, type DealFormValues } from "@/components/deal-form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DEALS, type Deal } from "@/components/deals-page"
import { LEASES } from "@/components/leases-page"
import { ASSET_ATTRS } from "@/lib/asset-attrs"
import { useRestrictions } from "@/lib/restrictions"
import { tenantMeta } from "@/lib/tenant-meta"
import {
  BUDGET_OPTIONS, DEFAULT_BUDGET_IDS, DEFAULT_PROBABILITY, EXCLUSIVE_BY_INDUSTRY, 
  dealLeads, industryOf, type DealMeta,
} from "@/lib/deal-meta"
import { newId } from "@/lib/deal-profile-store"

type Patch = (p: Partial<DealMeta>) => void

/** A row in the info tab: label on the left, value on the right. */
export function InfoRow({ icon: Icon, label, children }: { icon?: React.ElementType; label: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 py-1.5 border-b border-border/50 last:border-0">
      <div className="w-4 shrink-0 min-h-7 flex items-center" aria-hidden>{Icon && <Icon className="h-3.5 w-3.5 text-muted-foreground" />}</div>
      <span className="text-xs text-muted-foreground w-28 shrink-0 min-h-7 flex items-center">{label}</span>
      <div className="text-sm text-foreground font-medium flex-1 min-w-0 min-h-7 flex items-center">{children ?? <span className="text-muted-foreground/40 font-normal">—</span>}</div>
    </div>
  )
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mt-4 mb-1 flex min-h-8 items-center justify-between gap-2">
      <p className="text-sm font-semibold text-foreground">{children}</p>
      {action}
    </div>
  )
}

/** The deal's details as the edit form shows them: the deal's own fields plus what was saved from the form. */
export function infoValues(deal: Deal, meta: DealMeta): DealFormValues {
  const base = dealToValues(deal)
  const lease = [...LEASES.filter(l => l.tenant === deal.tenant && l.leaseStatus === "In Place")].sort((a, b) => b.sf - a.sf)[0]
  const day = (iso?: string) => (iso ? new Date(`${iso}T12:00:00`) : null)
  const str = (n?: number) => (n === undefined ? undefined : String(n))
  const pick = <T,>(a: T | undefined, b: T) => (a === undefined ? b : a)
  return {
    ...base,
    probability: pick(str(meta.probability), base.probability),
    requirementType: meta.requirementType ?? base.requirementType,
    inquiry: meta.inquiryType ?? base.inquiry,
    industry: meta.industry ?? base.industry,
    contacts: meta.contacts ?? base.contacts,
    leads: dealLeads(deal, meta).length ? dealLeads(deal, meta) : base.leads,
    reqFrom: pick(str(meta.seekFrom), base.reqFrom),
    reqTo: pick(str(meta.seekTo), base.reqTo),
    desksFrom: pick(str(meta.desksMin), base.desksFrom),
    desksTo: pick(str(meta.desksMax), base.desksTo),
    priceFrom: pick(str(meta.priceFrom), base.priceFrom),
    priceTo: pick(str(meta.priceTo), base.priceTo === "" ? String(deal.budgetNer) : base.priceTo),
    commencement: meta.commencement ? day(meta.commencement) : base.commencement,
    projectedExecution: meta.projectedExecution ? day(meta.projectedExecution) : base.projectedExecution,
    address: meta.currentAddress ?? (lease ? `${lease.asset}, ${lease.floor}, Suite ${lease.suite}` : ""),
    currentSf: pick(str(meta.currentSf), lease ? String(lease.sf) : ""),
    currentRent: pick(str(meta.currentRent), lease ? String(lease.baseRent) : ""),
    leaseExpiration: meta.currentLxd ? day(meta.currentLxd) : null,
    submarkets: meta.cityMarket ? meta.cityMarket.split(", ") : ASSET_ATTRS[deal.asset] ? [`${ASSET_ATTRS[deal.asset].submarket}, ${ASSET_ATTRS[deal.asset].city}`] : base.submarkets,
  }
}

/** What to keep on the deal profile when the edit form is saved. */
export function metaFromValues(v: DealFormValues): Partial<DealMeta> {
  const num = (x: string) => (x.trim() !== "" && Number.isFinite(Number(x)) ? Number(x) : undefined)
  const iso = (d: Date | null) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : undefined)
  return {
    probability: num(v.probability), requirementType: v.requirementType || undefined, inquiryType: v.inquiry || undefined,
    industry: v.industry || undefined, contacts: v.contacts, leads: v.leads, seekFrom: num(v.reqFrom), seekTo: num(v.reqTo),
    desksMin: num(v.desksFrom), desksMax: num(v.desksTo), priceFrom: num(v.priceFrom), priceTo: num(v.priceTo),
    commencement: iso(v.commencement), projectedExecution: iso(v.projectedExecution), currentAddress: v.address || undefined,
    currentSf: num(v.currentSf), currentRent: num(v.currentRent), currentLxd: iso(v.leaseExpiration),
    cityMarket: v.submarkets.length ? v.submarkets.join(", ") : undefined,
  }
}

const fmtDate = (d: Date | null) => (d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "")
const range = (a: string, b: string, fmt: (n: number) => string) => {
  const x = a.trim() === "" ? undefined : Number(a)
  const y = b.trim() === "" ? undefined : Number(b)
  return x !== undefined && y !== undefined ? `${fmt(x)} to ${fmt(y)}` : x !== undefined ? fmt(x) : y !== undefined ? fmt(y) : ""
}

/** A value that opens the edit form at its field, like legacy: the info tab reads, the form writes. */
function FieldLink({ label, onEdit, focusId, children }: { label: string; onEdit: (focusId?: string) => void; focusId: string; children?: React.ReactNode }) {
  return (
    <Button variant="ghost" size="sm" aria-label={`Edit ${label.toLowerCase()} in the deal form`} onClick={() => onEdit(focusId)}
      className="-ml-2 h-auto min-h-7 max-w-full justify-start whitespace-normal px-2 py-0 text-left text-sm font-medium">
      {children || <span className="text-muted-foreground font-normal">Add</span>}
    </Button>
  )
}

// ─── Highlights (H) ───────────────────────────────────────────────────────────

export function DealHighlights({ deal, stage, meta, spaceSf, onEdit }: { deal: Deal; stage: string; meta: DealMeta; spaceSf: number; onEdit: (focusId?: string) => void }) {
  const v = infoValues(deal, meta)
  const probability = v.probability || String(deal.probability ?? DEFAULT_PROBABILITY[stage] ?? 0)
  return (
    <div className="flex flex-col">
      <InfoRow icon={Percent} label="Probability"><FieldLink label="Probability" focusId="probability" onEdit={onEdit}>{`${probability}%`}</FieldLink></InfoRow>
      <InfoRow icon={Tag} label="Type"><FieldLink label="Type" focusId="deal-type" onEdit={onEdit}>{deal.dealType}</FieldLink></InfoRow>
      <InfoRow icon={ClipboardList} label="Requirement type"><FieldLink label="Requirement type" focusId="req-type" onEdit={onEdit}>{v.requirementType || deal.dealType}</FieldLink></InfoRow>
      <InfoRow icon={Inbox} label="Inquiry type"><FieldLink label="Inquiry type" focusId="inquiry" onEdit={onEdit}>{v.inquiry}</FieldLink></InfoRow>
      <InfoRow icon={Ruler} label="Total size"><FieldLink label="Total size" focusId="req-to" onEdit={onEdit}>{`${(meta.sizeOverride ?? spaceSf).toLocaleString()} sf`}</FieldLink></InfoRow>
      <InfoRow icon={CalendarCheck} label="Projected execution"><FieldLink label="Projected execution" focusId="projected" onEdit={onEdit}>{fmtDate(v.projectedExecution)}</FieldLink></InfoRow>
    </div>
  )
}

// ─── Tenant info (J) ──────────────────────────────────────────────────────────

export function TenantInfoSection({ deal, meta, patch, onEdit }: { deal: Deal; meta: DealMeta; patch: Patch; onEdit: (focusId?: string) => void }) {
  const v = infoValues(deal, meta)
  const parent = tenantMeta(deal.tenant).parent
  const lines = (items: string[]) => (items.length ? <div className="flex flex-col items-start">{items.map((it, i) => <span key={`${it}-${i}`}>{it}</span>)}</div> : null)
  const brokers = (meta.brokers ?? []).map(b => (b.firm ? `${b.name} · ${b.firm}` : b.name))
  return (
    <div>
      <SectionTitle action={meta.onRequirements ? (
        <div className="flex items-center gap-2">
          <Badge variant="success">On requirements list</Badge>
          <Button variant="ghost" size="xs" className="h-7 px-2.5" onClick={() => patch({ onRequirements: false })}>Remove</Button>
        </div>
      ) : (
        <Button variant="outline" size="xs" className="h-7 px-2.5" onClick={() => { patch({ onRequirements: true }); toast.success("Added to requirements", { description: deal.tenant }) }}><Plus />Add to requirements</Button>
      )}>Tenant info</SectionTitle>
      {meta.proposedEntity && <InfoRow icon={Landmark} label="Lease entity">{meta.proposedEntity}</InfoRow>}
      {(meta.affiliation ?? parent) && <InfoRow icon={Network} label="Affiliation">{meta.affiliation ?? parent}</InfoRow>}
      <InfoRow icon={Layers} label="Industry"><FieldLink label="Industry" focusId="industry" onEdit={onEdit}>{v.industry}</FieldLink></InfoRow>
      <InfoRow icon={Ruler} label="Seeking size"><FieldLink label="Seeking size" focusId="req-from" onEdit={onEdit}>{range(v.reqFrom, v.reqTo, n => `${n.toLocaleString()} sf`)}</FieldLink></InfoRow>
      <InfoRow icon={Users} label="Size (desks)"><FieldLink label="Size (desks)" focusId="desks-from" onEdit={onEdit}>{range(v.desksFrom, v.desksTo, n => n.toLocaleString())}</FieldLink></InfoRow>
      <InfoRow icon={DollarSign} label="Target price"><FieldLink label="Target price" focusId="price-from" onEdit={onEdit}>{range(v.priceFrom, v.priceTo, n => `$${n.toFixed(2)}`)}</FieldLink></InfoRow>
      <InfoRow icon={CalendarClock} label="Commencement"><FieldLink label="Commencement" focusId="commencement" onEdit={onEdit}>{fmtDate(v.commencement)}</FieldLink></InfoRow>
      <InfoRow icon={Home} label="Current address"><FieldLink label="Current address" focusId="address" onEdit={onEdit}>{v.address}</FieldLink></InfoRow>
      <InfoRow icon={Ruler} label="Current size"><FieldLink label="Current size" focusId="current-sf" onEdit={onEdit}>{v.currentSf && `${Number(v.currentSf).toLocaleString()} sf`}</FieldLink></InfoRow>
      <InfoRow icon={DollarSign} label="Current rent"><FieldLink label="Current rent" focusId="current-rent" onEdit={onEdit}>{v.currentRent && `$${Number(v.currentRent).toFixed(2)} PSF/yr`}</FieldLink></InfoRow>
      <InfoRow icon={CalendarCheck} label="Current LXD"><FieldLink label="Current LXD" focusId="lease-exp" onEdit={onEdit}>{fmtDate(v.leaseExpiration)}</FieldLink></InfoRow>
      <InfoRow icon={Globe} label="City / submarket"><FieldLink label="City / submarket" focusId="submarkets" onEdit={onEdit}>{lines(v.submarkets)}</FieldLink></InfoRow>
      <InfoRow icon={Contact} label="Contacts"><FieldLink label="Contacts" focusId="contacts" onEdit={onEdit}>{lines(v.contacts)}</FieldLink></InfoRow>
      <InfoRow icon={Users} label="Brokers"><FieldLink label="Brokers" focusId="contacts" onEdit={onEdit}>{lines(brokers)}</FieldLink></InfoRow>
    </div>
  )
}

// ─── Exclusive use banner (K) ─────────────────────────────────────────────────

// Exclusives on an asset, used when none are recorded for it. Keyed by asset, matched to the tenant's industry.
const ASSET_EXCLUSIVES: Record<string, { industry: string; holder: string; use: string }[]> = {
  "VTS Tower Headquarters": [{ industry: "Hospitality", holder: "Lobby cafe operator", use: "food and beverage service" }],
  "Empire State Building": [{ industry: "Financial services", holder: "Ground floor bank", use: "retail banking" }],
  "One Financial Plaza": [{ industry: "Retail", holder: "Plaza grocer", use: "grocery and convenience retail" }],
}

export function ExclusiveBanner({ deal }: { deal: Deal }) {
  const recorded = useRestrictions().filter(r => r.type === "Exclusive use" && r.asset === deal.asset)
  const industry = industryOf(deal.tenant)
  const keyword = (EXCLUSIVE_BY_INDUSTRY[industry] ?? industry).toLowerCase().split(/\s+/).filter(w => w.length > 4)
  const fromRecords = recorded.filter(r => keyword.some(k => r.description.toLowerCase().includes(k)) || r.description.toLowerCase().includes(industry.toLowerCase()))
  const fromTable = (ASSET_EXCLUSIVES[deal.asset] ?? []).filter(e => e.industry === industry)
  if (fromRecords.length === 0 && fromTable.length === 0) return null
  const lines = [...fromRecords.map(r => `${r.holder || "A tenant"} holds an exclusive: ${r.description}`), ...fromTable.map(e => `${e.holder} holds an exclusive for ${e.use}`)]
  return (
    <Alert variant="destructive">
      <ShieldAlert />
      <AlertTitle>Exclusive use may conflict</AlertTitle>
      <AlertDescription>{deal.tenant} is in {industry.toLowerCase()}. {lines.join(". ")}. Review before proposing terms.</AlertDescription>
    </Alert>
  )
}

// ─── Asset card, competitive set, budgets (L) ────────────────────────────────

export function AssetSection({ deal, meta }: { deal: Deal; meta: DealMeta }) {
  const attrs = ASSET_ATTRS[deal.asset]
  const noSpaces = meta.noSpaces ?? !(deal.space || deal.floor)
  return (
    <div>
      <SectionTitle>Asset</SectionTitle>
      <InfoRow icon={Building2} label="Property">
        <div className="min-w-0">
          <p className="truncate">{deal.asset}</p>
          {attrs && <p className="text-xs font-normal text-muted-foreground">{attrs.city}, {attrs.submarket}</p>}
        </div>
      </InfoRow>
      <InfoRow icon={MapPin} label="Spaces">
        {noSpaces ? (
          <span className="font-normal text-muted-foreground">No spaces on this deal.</span>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span>{[deal.floor, deal.space].filter(Boolean).join(", ")}</span>
            {meta.archivedSpace && <Badge variant="faded">Archived</Badge>}
          </div>
        )}
      </InfoRow>
    </div>
  )
}

export function CompetitiveSet({ meta, patch }: { meta: DealMeta; patch: Patch }) {
  const set = meta.competitiveSet ?? []
  const [open, setOpen] = React.useState(false)
  const [draft, setDraft] = React.useState("")
  return (
    <div>
      <SectionTitle action={
        <Button variant="outline" size="xs" className="h-7 px-2.5" aria-label="Edit competitive set" onClick={() => { setDraft(set.join("\n")); setOpen(true) }}>
          {set.length ? <Pencil data-icon="inline-start" /> : <Plus data-icon="inline-start" />}{set.length ? "Edit" : "Add"}
        </Button>
      }>Competitive set</SectionTitle>
      {set.length > 0 && <p className="whitespace-pre-line py-1.5 text-sm font-medium text-foreground">{set.join("\n")}</p>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit competitive set</DialogTitle>
            <DialogDescription>List the buildings this deal competes with, one per line.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="competitive-set">Competitive set</Label>
            <Textarea id="competitive-set" rows={5} value={draft} onChange={e => setDraft(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => { patch({ competitiveSet: draft.split("\n").map(x => x.trim()).filter(Boolean) }); setOpen(false); toast.success("Competitive set saved") }}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Budgets that set the deal's baseline. Changing them resets the approval. */
export function DealBudgets({ meta, onBudgets }: { meta: DealMeta; onBudgets: (ids: string[]) => void }) {
  const budgetIds = meta.budgetIds ?? DEFAULT_BUDGET_IDS
  return (
    <div className="flex flex-col">
      {BUDGET_OPTIONS.map(b => (
        <label key={b.id} htmlFor={`budget-${b.id}`} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
          <Checkbox id={`budget-${b.id}`} checked={budgetIds.includes(b.id)} onCheckedChange={c => {
            const next = c ? [...budgetIds, b.id] : budgetIds.filter(x => x !== b.id)
            if (next.length > 0) onBudgets(next)
          }} className="size-3.5" />
          {b.label}
        </label>
      ))}
      <p className="px-2 pt-1 text-xs text-muted-foreground">{budgetIds.length > 1 ? `Blended budget of ${budgetIds.length} budgets.` : "One budget selected."} Changing budgets resets the approval.</p>
    </div>
  )
}

export function PreviousLeasePicker({ deal, meta, patch }: { deal: Deal; meta: DealMeta; patch: Patch }) {
  const priorLeases = LEASES.filter(l => l.tenant === deal.tenant)
  if (priorLeases.length === 0) return <p className="px-2 text-sm text-muted-foreground">No leases for this tenant.</p>
  return (
    <div className="px-2">
      <Select items={priorLeases.map(l => ({ value: l.id, label: `${l.asset}, ${l.floor}, Suite ${l.suite}` }))} value={meta.previousLease ?? null} onValueChange={v => { if (v) patch({ previousLease: v as string }) }}>
        <SelectTrigger size="sm" aria-label="Previous lease" className="w-full"><SelectValue placeholder="Pick a previous lease" /></SelectTrigger>
        <SelectContent>{priorLeases.map(l => <SelectItem key={l.id} value={l.id}>{l.asset}, {l.floor}, Suite {l.suite}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  )
}

export function CompetingDeals({ deal, meta, patch }: { deal: Deal; meta: DealMeta; patch: Patch }) {
  const competing = meta.competing ?? []
  const otherDeals = DEALS.filter(d => d.id !== deal.id && !competing.some(c => c.id === d.id))
  return (
    <div className="flex flex-col gap-2 px-2">
      {competing.length === 0 && <span className="text-sm text-muted-foreground">No competing deals saved.</span>}
      {competing.map(c => (
        <div key={c.id} className="flex items-start gap-2 rounded-lg border border-border p-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{c.building}</p>
            <p className="text-xs text-muted-foreground">{c.sf.toLocaleString()} sf{c.rent > 0 ? `, $${c.rent.toFixed(2)} NER` : ""}</p>
            <p className="text-xs text-muted-foreground">{c.note}</p>
          </div>
          <Button variant="ghost" size="icon-xs" aria-label={`Remove ${c.building}`} onClick={() => patch({ competing: competing.filter(x => x.id !== c.id) })}><Trash2 /></Button>
        </div>
      ))}
      <Select items={otherDeals.map(d => ({ value: d.id, label: `${d.tenant}, ${d.asset}` }))} value={null}
        onValueChange={v => {
          const d = DEALS.find(x => x.id === v)
          if (d) patch({ competing: [...competing, { id: d.id || newId("cd"), building: d.asset, sf: d.sf, rent: d.ner, note: `${d.tenant}, ${d.stage}` }] })
        }}>
        <SelectTrigger size="sm" aria-label="Save a competing deal" className="w-full"><SelectValue placeholder="Save a competing deal" /></SelectTrigger>
        <SelectContent>{otherDeals.map(d => <SelectItem key={d.id} value={d.id}>{d.tenant}, {d.asset}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  )
}

/** What proposals are compared against: budgets, previous lease and saved competing deals. Lives in the compare popover on the proposals tab. */
export function ProposalInputs({ deal, meta, patch, onBudgets }: { deal: Deal; meta: DealMeta; patch: Patch; onBudgets: (ids: string[]) => void }) {
  const groupCls = "px-2 pb-1 text-xxs font-semibold uppercase tracking-wider text-muted-foreground"
  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className={groupCls}>Deal budgets</p>
        <DealBudgets meta={meta} onBudgets={onBudgets} />
      </div>
      <div>
        <p className={groupCls}>Previous lease</p>
        <PreviousLeasePicker deal={deal} meta={meta} patch={patch} />
      </div>
      <div>
        <p className={groupCls}>Competing deals</p>
        <CompetingDeals deal={deal} meta={meta} patch={patch} />
      </div>
    </div>
  )
}
