import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { TenantAvatar } from "@/components/tenant-avatar"
import { FLOORS_BY_ASSET, OPTION_DETAILS, floors as defaultFloors, type Floor, type Space } from "@/components/stacking-plan"
import type { SpaceRef } from "@/components/space-detail-page"
import { setAddLeaseOpen } from "@/lib/add-lease"
import { openBudgetFormWith } from "@/lib/budget-prefill"
import { addSpaceTour, removeSpaceTour, setSpaceListing, useSpaceExtras } from "@/lib/space-extras"
import { DocumentList } from "@/components/deal-profile"
import { RecordFormDialog, type RecordField } from "@/components/record-form-dialog"
import { toast } from "sonner"
import { Building2, ExternalLink, Eye, EyeOff, MoreHorizontal, Pencil, Share2, Archive, Plus, Wallet } from "lucide-react"

// Space profile, modeled on the VTS app's space profile: highlight metrics, additional details,
// then lease, deal, option and budget tables, with the floor composition alongside.

const AS_OF = new Date(2026, 10, 30)
const money = (n?: number) => (n ? `$${n.toFixed(2)}` : "Not set")
const annual = (rent?: number, sf?: number) => (rent && sf ? `$${Math.round(rent * sf).toLocaleString()}` : "Not set")
function daysAgoLabel(days: number) {
  return new Date(AS_OF.getTime() - days * 86_400_000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

// ─── Data ─────────────────────────────────────────────────────────────────────

function findSpace(ref: SpaceRef): { space: Space; floor: Floor | undefined } {
  const floorNumber = Number(ref.floor.match(/\d+/)?.[0])
  const all: Floor[][] = [defaultFloors, ...Object.values(FLOORS_BY_ASSET)]
  for (const list of all) {
    const floor = list.find(f => f.number === floorNumber && f.spaces.some(s => s.suite === ref.suite))
    const space = floor?.spaces.find(s => s.suite === ref.suite)
    if (floor && space) return { space, floor }
  }
  const fallback: Space = { suite: ref.suite, sf: ref.sf, tenant: ref.tenant, baseRent: ref.rent, lxd: ref.expiry, expBucket: ref.tenant ? "2030" : "vacant" }
  return { space: fallback, floor: all.flat().find(f => f.number === floorNumber) }
}

interface LeaseRow { id: string; tenant: string; industry: string; sf: number; lcd: string; lxd: string; baseRent?: number }
interface DealRow { id: string; stage: string; tenant: string; broker: string; sf: number; start: string; term: number; rent: number }
interface OptionRow { id: string; type: string; tenant: string; noticeEnd: string; description: string }
interface BudgetRow { id: string; start: string; term: number; baseRent: number; escalation: string; ti: number; freeRent: number }

function buildTables(space: Space) {
  const inPlace: LeaseRow[] = space.tenant
    ? [{ id: "ip", tenant: space.tenant, industry: space.industry ?? "Not set", sf: space.sf, lcd: space.lcd ?? "Not set", lxd: space.lxd ?? "Not set", baseRent: space.baseRent }]
    : []
  const committed: LeaseRow[] = space.committedLease && space.committedTenant
    ? [{ id: "cm", tenant: space.committedTenant, industry: space.industry ?? "Not set", sf: space.sf, lcd: space.committedLcd ?? "Not set", lxd: space.committedLxd ?? "Not set" }]
    : []
  const deals: DealRow[] = (space.deals ?? 0) > 0
    ? Array.from({ length: space.deals ?? 0 }, (_, i) => ({
        id: `d${i}`,
        stage: "LOI",
        tenant: space.dealNote?.split("|")[0]?.trim() || "Prospective tenant",
        broker: "CBRE",
        sf: space.sf,
        start: space.dealNote?.split("LCD")[1]?.trim() || "Not set",
        term: 120,
        rent: space.baseRent ?? 98,
      }))
    : []
  const options: OptionRow[] = [
    ...(space.leaseOptions ?? []).map(o => ({
      id: `o-${o}`,
      type: o,
      tenant: space.tenant ?? "Not set",
      noticeEnd: OPTION_DETAILS[o]?.fields.find(f => f.label === "Notice Deadline")?.value ?? "Not set",
      description: OPTION_DETAILS[o]?.description ?? "No abstract details yet.",
    })),
    ...(space.encumbrances ?? []).map(e => ({
      id: `e-${e.tenant}-${e.optionType}`,
      type: e.optionType,
      tenant: e.tenant,
      noticeEnd: e.details.find(d => d.label === "Response Period")?.value ?? "Not set",
      description: `Priority ${e.priority}, held from suite ${e.suite}`,
    })),
  ]
  const budgets: BudgetRow[] = !space.tenant
    ? [{ id: "b1", start: "01/01/27", term: 120, baseRent: Math.round((space.baseRent ?? 96) * 100) / 100, escalation: "3.0%", ti: 90, freeRent: 8 }]
    : []
  return { inPlace, committed, expired: [] as LeaseRow[], deals, options, budgets }
}

// ─── Columns ──────────────────────────────────────────────────────────────────

const num = "tabular-nums text-sm"
const right = "justify-end"
const head = <T,>(title: string, alignRight = false): ColumnDef<T, unknown>["header"] =>
  ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className={alignRight ? right : undefined} />

const leaseColumns: ColumnDef<LeaseRow, unknown>[] = [
  { accessorKey: "tenant", header: head("Tenant"), cell: ({ row }) => (
    <div className="flex items-center gap-2.5"><TenantAvatar name={row.original.tenant} /><span className="text-sm font-medium text-foreground">{row.original.tenant}</span></div>
  ) },
  { accessorKey: "industry", header: head("Industry"), cell: ({ row }) => <span className="text-sm">{row.original.industry}</span> },
  { accessorKey: "sf", header: head("Size (sf)", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{row.original.sf.toLocaleString()}</p> },
  { accessorKey: "lcd", header: head("LCD"), cell: ({ row }) => <span className="text-sm">{row.original.lcd}</span> },
  { accessorKey: "lxd", header: head("LXD"), cell: ({ row }) => <span className="text-sm">{row.original.lxd}</span> },
  { accessorKey: "baseRent", header: head("Base rent ($/sf)", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{money(row.original.baseRent)}</p> },
  { id: "annual", accessorFn: r => (r.baseRent ?? 0) * r.sf, header: head("Annual base rent", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{annual(row.original.baseRent, row.original.sf)}</p> },
]

const dealColumns: ColumnDef<DealRow, unknown>[] = [
  { accessorKey: "stage", header: head("Stage"), cell: ({ row }) => <Badge variant="secondary">{row.original.stage}</Badge> },
  { accessorKey: "tenant", header: head("Tenant"), cell: ({ row }) => (
    <div className="flex items-center gap-2.5"><TenantAvatar name={row.original.tenant} /><span className="text-sm font-medium text-foreground">{row.original.tenant}</span></div>
  ) },
  { accessorKey: "broker", header: head("Broker"), cell: ({ row }) => <span className="text-sm">{row.original.broker}</span> },
  { accessorKey: "sf", header: head("Size (sf)", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{row.original.sf.toLocaleString()}</p> },
  { accessorKey: "start", header: head("Start"), cell: ({ row }) => <span className="text-sm">{row.original.start}</span> },
  { accessorKey: "term", header: head("Term (months)", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{row.original.term}</p> },
  { accessorKey: "rent", header: head("Rent ($/sf)", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{money(row.original.rent)}</p> },
]

const optionColumns: ColumnDef<OptionRow, unknown>[] = [
  { accessorKey: "type", header: head("Type"), cell: ({ row }) => <span className="text-sm font-medium text-foreground">{row.original.type}</span> },
  { accessorKey: "tenant", header: head("Tenant"), cell: ({ row }) => <span className="text-sm">{row.original.tenant}</span> },
  { accessorKey: "noticeEnd", header: head("Notice"), cell: ({ row }) => <span className="text-sm">{row.original.noticeEnd}</span> },
  { accessorKey: "description", header: head("Description"), cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.description}</span> },
]

const budgetColumns: ColumnDef<BudgetRow, unknown>[] = [
  { accessorKey: "start", header: head("Start"), cell: ({ row }) => <span className="text-sm">{row.original.start}</span> },
  { accessorKey: "term", header: head("Term (months)", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{row.original.term}</p> },
  { accessorKey: "baseRent", header: head("Base rent ($/sf)", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{money(row.original.baseRent)}</p> },
  { accessorKey: "escalation", header: head("Escalation", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{row.original.escalation}</p> },
  { accessorKey: "ti", header: head("TI ($/sf)", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{money(row.original.ti)}</p> },
  { accessorKey: "freeRent", header: head("Free rent (months)", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{row.original.freeRent}</p> },
]

// ─── Pieces ───────────────────────────────────────────────────────────────────

function Table<T>({ columns, data, empty }: { columns: ColumnDef<T, unknown>[]; data: T[]; empty: string }) {
  return (
    <DataTable
      data={{ columns, rows: data, emptyMessage: empty, features: { globalFilter: false, columnVisibility: false, columnFilters: false, pagination: false } }}
    />
  )
}

function CardSection({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn(cardBase, "min-w-0", className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  )
}

function Fact({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0 px-5 py-3">
      <p className="mb-1 eyebrow text-xs text-muted-foreground">{label}</p>
      <p className="truncate text-sm font-medium text-foreground">{value}</p>
      {sub && <p className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</p>}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const LISTING_FIELDS: RecordField[] = [
  { key: "description", label: "Description", section: "Listing", type: "textarea", span: true },
  { key: "availableOn", label: "Available on", section: "Listing", type: "date" },
  { key: "askingMin", label: "Asking rent, minimum", section: "Asking rent", type: "number", suffix: "$/sf/yr" },
  { key: "askingMax", label: "Asking rent, maximum", section: "Asking rent", type: "number", suffix: "$/sf/yr" },
  { key: "zoning", label: "Retail zoning", section: "Use", type: "select", options: ["Not retail", "Street retail", "Mall or center", "Food and beverage", "Mixed use"] },
]
const TOUR_FIELDS: RecordField[] = [
  { key: "date", label: "Tour date", section: "Tour", type: "date", required: true },
  { key: "contact", label: "Prospect or broker", section: "Tour", type: "text", required: true },
  { key: "notes", label: "Notes", section: "Tour", type: "textarea", span: true },
]

function SpaceExtras({ spaceKey }: { spaceKey: string }) {
  const extras = useSpaceExtras(spaceKey)
  const [listingOpen, setListingOpen] = React.useState(false)
  const [tourOpen, setTourOpen] = React.useState(false)
  const l = extras.listing
  return (
    <>
      <CardSection title="Listing details" action={<Button variant="outline" size="sm" className="gap-1.5" onClick={() => setListingOpen(true)}><Pencil className="h-3.5 w-3.5" />{l ? "Edit" : "Add details"}</Button>}>
        {l ? (
          <dl className="grid gap-3 sm:grid-cols-2">
            {[["Available on", l.availableOn], ["Asking rent", l.askingMin || l.askingMax ? `$${l.askingMin || "?"} to $${l.askingMax || "?"} per sf per year` : ""], ["Retail zoning", l.zoning], ["Description", l.description]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="text-sm font-medium text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        ) : <p className="text-sm text-muted-foreground">No listing details recorded.</p>}
        <RecordFormDialog open={listingOpen} onOpenChange={setListingOpen} title="Listing details" description="Describe how this space is marketed." submitLabel="Save details" idPrefix="space-listing"
          fields={LISTING_FIELDS} initial={l ? { ...l } : {}} check={v => (v.askingMin && v.askingMax && Number(v.askingMin) > Number(v.askingMax) ? { askingMax: "Maximum must be at least the minimum" } : ({} as Record<string, string>))}
          onSave={v => { setSpaceListing(spaceKey, { description: v.description ?? "", availableOn: v.availableOn ?? "", askingMin: v.askingMin ?? "", askingMax: v.askingMax ?? "", zoning: v.zoning ?? "" }); toast.success("Listing details saved") }} />
      </CardSection>

      <CardSection title="Tours" action={<Button variant="outline" size="sm" className="gap-1.5" onClick={() => setTourOpen(true)}><Plus className="h-3.5 w-3.5" />Log tour</Button>}>
        {extras.tours.length === 0 ? <p className="text-sm text-muted-foreground">No tours logged.</p> : (
          <ul className="flex flex-col divide-y divide-border/60">
            {extras.tours.map(tour => (
              <li key={tour.id} className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{tour.contact}, {tour.date}</p>
                  {tour.notes && <p className="text-sm text-muted-foreground">{tour.notes}</p>}
                </div>
                <Button variant="ghost" size="sm" onClick={() => { removeSpaceTour(spaceKey, tour.id); toast.success("Tour removed") }}>Remove</Button>
              </li>
            ))}
          </ul>
        )}
        <RecordFormDialog open={tourOpen} onOpenChange={setTourOpen} title="Log tour" description="Record a tour of this space." submitLabel="Log tour" idPrefix="space-tour" fields={TOUR_FIELDS} initial={{}}
          onSave={v => { addSpaceTour(spaceKey, { id: `tour-${Date.now()}`, date: v.date, contact: v.contact, notes: v.notes ?? "" }); toast.success("Tour logged") }} />
      </CardSection>

      <CardSection title="Photos, floor plans and documents">
        <DocumentList docs={[]} />
      </CardSection>
    </>
  )
}

export function SpaceProfile({ spaceRef, className, statusControl }: { spaceRef: SpaceRef; className?: string; statusControl?: React.ReactNode }) {
  const { space, floor } = React.useMemo(() => findSpace(spaceRef), [spaceRef])
  const t = React.useMemo(() => buildTables(space), [space])
  const occupied = Boolean(space.tenant)
  const [detailsOpen, setDetailsOpen] = React.useState(false)
  const [leaseTab, setLeaseTab] = React.useState(() => (t.inPlace.length === 0 && t.committed.length > 0 ? "committed" : "in-place"))

  const askMin = space.baseRent ?? 92 + (floor?.number ?? 10)
  const highlights = [
    { label: "Space available", value: occupied ? "0 sf" : `${space.sf.toLocaleString()} sf`, sub: `${space.sf.toLocaleString()} sf total` },
    { label: "Type", value: "Office" },
    { label: "Condition", value: spaceRef.condition ?? (occupied ? "Pre-existing" : "2nd generation") },
    { label: "Occupancy", value: occupied ? "Occupied" : "Vacant", sub: occupied ? space.tenant : undefined },
    { label: "Availability", value: occupied ? "Not available" : "Available now", sub: occupied && space.lxd ? `Lease ends ${space.lxd}` : undefined },
    { label: "Asking rent", value: occupied ? "Not available" : `${money(askMin)} to ${money(askMin + 10)}`, sub: occupied ? undefined : "per sf per year" },
  ]

  const details = [
    { label: "Min to max divisible", value: `${Math.round(space.sf / 4 / 100) * 100} to ${space.sf.toLocaleString()} sf` },
    { label: "Vacancy", value: space.daysVacant !== undefined ? `${space.daysVacant} days` : "Not vacant", sub: space.daysVacant !== undefined ? `Since ${daysAgoLabel(space.daysVacant)}` : undefined },
    { label: "Listing", value: space.daysListed !== undefined ? `${space.daysListed} days on market` : space.listed ? "Listed" : "Not listed", sub: space.daysListed !== undefined ? `Since ${daysAgoLabel(space.daysListed)}` : undefined },
    { label: "Floor composition", value: `${floor?.spaces.length ?? 1} ${(floor?.spaces.length ?? 1) === 1 ? "suite" : "suites"}`, sub: `${(floor?.totalSf ?? space.sf).toLocaleString()} sf on floor` },
  ]

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {/* Status and actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {statusControl}
          {space.listed && <Badge variant="outline">Listed</Badge>}
          {space.sublease && <Badge variant="outline">Sublease</Badge>}
          {space.committedLease && <Badge variant="outline">Committed lease</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline"><Share2 className="h-3.5 w-3.5" />Share</Button>
          <Button variant="outline"><Pencil className="h-3.5 w-3.5" />Edit space</Button>
          <Button variant="outline" onClick={() => openBudgetFormWith({ source: `space ${spaceRef.suite}`, label: `Suite ${spaceRef.suite} budget`, asset: spaceRef.assetName, floor: spaceRef.floor, suite: spaceRef.suite, size: spaceRef.sf })}><Wallet className="h-3.5 w-3.5" />Create budget</Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="icon" className="size-8" aria-label="More actions" />}>
              <MoreHorizontal className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem><ExternalLink className="h-3.5 w-3.5" />View listing</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem><Archive className="h-3.5 w-3.5" />Archive space</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Highlights */}
      <div className={cn(cardBase, "grid grid-cols-2 !p-0 overflow-hidden divide-x divide-y divide-border/60 md:grid-cols-3 lg:grid-cols-6 lg:divide-y-0")}>
        {highlights.map(h => <Fact key={h.label} label={h.label} value={h.value} sub={h.sub} />)}
      </div>

      {/* Details, floor composition and listing together */}
      <CardSection
        title="Details"
        action={
          <Button variant="outline" onClick={() => setDetailsOpen(v => !v)}>
            {detailsOpen ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {detailsOpen ? "Hide details" : "Show details"}
          </Button>
        }
      >
        <Collapsible open={detailsOpen}>
          <CollapsibleContent>
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-2 divide-x divide-y divide-border/60 overflow-hidden rounded-lg border border-border md:grid-cols-4 md:divide-y-0">
                {details.map(d => <Fact key={d.label} label={d.label} value={d.value} sub={d.sub} />)}
              </div>

              <div>
                <p className="mb-1 eyebrow text-xs text-muted-foreground">Internal notes</p>
                <p className="text-sm text-foreground">{space.internalNote ?? "No internal notes."}</p>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <h3 className="mb-1 text-sm font-semibold text-foreground">Floor composition</h3>
                  <p className="mb-3 text-xs text-muted-foreground">Floor {floor?.number ?? spaceRef.floor.replace(/\D/g, "")}, {(floor?.totalSf ?? space.sf).toLocaleString()} sf</p>
                  <ul className="flex flex-col divide-y divide-border/60">
                    {(floor?.spaces ?? [space]).map(s => {
                      const current = s.suite === space.suite
                      return (
                        <li key={s.suite} className={cn("flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0", current && "font-medium")}>
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Building2 className={cn("h-4 w-4 shrink-0", current ? "text-primary" : "text-muted-foreground")} />
                            <div className="min-w-0">
                              <p className="truncate text-sm text-foreground">Suite {s.suite}</p>
                              <p className="truncate text-xs text-muted-foreground">{s.tenant ?? "Vacant"}</p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="tabular-nums text-xs text-muted-foreground">{s.sf.toLocaleString()} sf</span>
                            {current && <Badge variant="secondary">This space</Badge>}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </div>

                <div>
                  <h3 className="mb-3 text-sm font-semibold text-foreground">Listing</h3>
                  {space.listed ? (
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm text-muted-foreground">Status</span>
                        <Badge variant="outline">On market</Badge>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm text-muted-foreground">Days on market</span>
                        <span className="tabular-nums text-sm font-medium text-foreground">{space.daysListed ?? 0}</span>
                      </div>
                      <Button variant="outline" className="self-start"><ExternalLink className="h-3.5 w-3.5" />View listing</Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-start gap-3">
                      <p className="text-sm text-muted-foreground">This space is not listed on the market.</p>
                      <Button variant="outline" disabled={occupied}>Create listing</Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </CardSection>

      {/* Leases */}
      <CardSection title="Leases" action={<Button variant="outline" size="sm" className="gap-1.5" onClick={() => setAddLeaseOpen(true, { asset: spaceRef.assetName, space: space.suite })}><Plus className="h-3.5 w-3.5" />Add lease</Button>}>
        <Tabs value={leaseTab} onValueChange={v => setLeaseTab(v as string)} className="w-full">
          <TabsList variant="line" className="mb-4 justify-start">
            <TabsTrigger value="committed">Committed</TabsTrigger>
            <TabsTrigger value="in-place">In place</TabsTrigger>
            <TabsTrigger value="expired">Expired</TabsTrigger>
          </TabsList>
          <TabsContent value="committed"><Table columns={leaseColumns} data={t.committed} empty="No committed leases for this space." /></TabsContent>
          <TabsContent value="in-place"><Table columns={leaseColumns} data={t.inPlace} empty="No in-place lease. This space is vacant." /></TabsContent>
          <TabsContent value="expired"><Table columns={leaseColumns} data={t.expired} empty="No expired leases for this space." /></TabsContent>
        </Tabs>
      </CardSection>

      <CardSection title="Deals">
        <Table columns={dealColumns} data={t.deals} empty="No deals on this space." />
      </CardSection>

      <CardSection title="Options and rights">
        <Table columns={optionColumns} data={t.options} empty="No options or rights on this space." />
      </CardSection>

      <CardSection title="Budgets">
        <Table columns={budgetColumns} data={t.budgets} empty="No budgets for this space." />
      </CardSection>

      <SpaceExtras spaceKey={`${spaceRef.floor}-${spaceRef.suite}`} />
    </div>
  )
}
