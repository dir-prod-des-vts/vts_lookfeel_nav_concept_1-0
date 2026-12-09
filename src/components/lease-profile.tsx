import * as React from "react"
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty"
import { cn, cardBase } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { KpiBar, type Kpi } from "@/components/kpi-bar"
import { ActivityFeed, type FeedEntry } from "@/components/activity-feed"
import { DocumentList, FieldRow, type DocItem } from "@/components/deal-profile"
import { DEALS } from "@/components/deals-page"
import { OPTION_DETAILS } from "@/components/stacking-plan"
import type { Lease } from "@/components/leases-page"
import { Building2, Calendar, ChevronRight, DollarSign, FileText, MapPin, Ruler, Scale, Tag, User } from "lucide-react"

// Lease profile, modeled on the VTS app's lease profile and laid out like the deal profile:
// a KPI bar, tabs on the left for the lease itself, and Updates, Docs and Reminders on the right.

// ─── Date helpers (leases carry MM/DD/YYYY strings) ───────────────────────────

const parse = (s: string) => { const [m, d, y] = s.split("/").map(Number); return new Date(y, (m || 1) - 1, d || 1) }
const addMonths = (s: string, n: number) => { const d = parse(s); d.setMonth(d.getMonth() + n); return d }
const fmt = (d: Date | string) => (typeof d === "string" ? parse(d) : d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
const money = (n: number, digits = 2) => `$${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
const compact = (n: number) => (n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(2)}M` : `$${Math.round(n / 1000).toLocaleString()}K`)
const yearsMonths = (months: number) => {
  const y = Math.floor(months / 12), m = months % 12
  return [y ? `${y} ${y === 1 ? "year" : "years"}` : "", m ? `${m} ${m === 1 ? "month" : "months"}` : ""].filter(Boolean).join(" ") || "Less than a month"
}

// ─── Derived data ─────────────────────────────────────────────────────────────

interface TermRow { id: string; space: string; type: string; sf: number; lcd: string; rcd: string; lxd: string; base: number; additional: number; gross: number }
interface StepRow { id: string; period: string; from: string; to: string; rent: number; annual: number; current: boolean }
interface RightRow { id: string; type: string; noticeStart: string; noticeEnd: string; effective: string; description: string }
interface CostRow { id: string; type: string; occursIn: string; amount: number; description: string }
interface DealRow { id: string; deal: string; stage: string; lead: string; modified: string }

function build(lease: Lease) {
  const rcd = addMonths(lease.lcd, 4)
  const terms: TermRow[] = [{
    id: "t1", space: `Suite ${lease.suite}`, type: lease.type === "Sublease" ? "Sublease" : "New lease", sf: lease.sf,
    lcd: lease.lcd, rcd: fmt(rcd), lxd: lease.lxd, base: lease.baseRent, additional: lease.additionalRentPsf, gross: lease.grossRentPsf,
  }]

  // One step a year at 2.5 percent. The current step lines up with the in-place base rent.
  const years = Math.max(1, Math.round(lease.term / 12))
  const elapsed = Math.min(years - 1, Math.max(0, Math.floor((lease.term - lease.remaining) / 12)))
  const first = lease.baseRent / Math.pow(1.025, elapsed)
  const steps: StepRow[] = Array.from({ length: years }, (_, i) => {
    const rent = first * Math.pow(1.025, i)
    return {
      id: `s${i}`, period: `Year ${i + 1}`,
      from: fmt(addMonths(lease.lcd, i * 12)), to: fmt(new Date(addMonths(lease.lcd, (i + 1) * 12).getTime() - 86_400_000)),
      rent, annual: rent * lease.sf, current: i === elapsed,
    }
  })

  const rights: RightRow[] = lease.options.map(o => {
    const end = addMonths(lease.lxd, o === "Renewal Option" ? -12 : -6)
    return {
      id: o, type: o, noticeStart: fmt(addMonths(end.toLocaleDateString("en-US"), -3)), noticeEnd: fmt(end),
      effective: o === "Renewal Option" ? fmt(lease.lxd) : "On exercise",
      description: OPTION_DETAILS[o]?.description ?? "Right described in the lease abstract.",
    }
  })

  const costs: CostRow[] = [
    { id: "c1", type: "Tenant improvements", occursIn: "Month 1", amount: lease.sf * 85, description: "Landlord contribution of $85 per sf toward the tenant build-out." },
    { id: "c2", type: "Free rent", occursIn: "Months 1 to 4", amount: (lease.baseRent / 12) * 4 * lease.sf, description: "Four months of abated base rent from the lease commencement date." },
    { id: "c3", type: "Leasing commission", occursIn: "Month 1", amount: lease.annualRent * 0.06, description: "Brokerage commission paid on execution, about 6 percent of first-year rent." },
  ]

  const word = lease.tenant.split(/[\s,.]/)[0].toLowerCase()
  const deals: DealRow[] = DEALS
    .filter(d => d.tenant.toLowerCase().startsWith(word) && d.asset === lease.asset)
    .map(d => ({ id: d.id, deal: `${d.tenant}, ${d.dealType}`, stage: d.stage, lead: d.contact ?? "Not set", modified: d.lastUpdated }))

  const docs: DocItem[] = [
    { name: "Lease agreement, executed.pdf", type: "Executed", date: fmt(lease.executionDate) },
    { name: "First amendment.pdf", type: "Executed", date: fmt(addMonths(lease.executionDate, 18)) },
    { name: "Commencement date letter.pdf", type: "Legal", date: fmt(addMonths(lease.lcd, 0)) },
    { name: "SNDA.pdf", type: "Legal", date: fmt(addMonths(lease.executionDate, 1)) },
    { name: "Estoppel certificate.pdf", type: "Legal", date: fmt(addMonths(lease.lcd, 36)) },
    { name: "Certificate of insurance.pdf", type: "Correspondence", date: fmt(addMonths(lease.lcd, 24)) },
  ]
  return { terms, steps, rights, costs, deals, docs }
}

function buildFeed(lease: Lease): FeedEntry[] {
  return [
    { initials: "ML", name: "Marcus Lee", timestamp: "Nov 24, 9:12 AM", kind: "comment",
      message: `Spoke with ${lease.tenant}'s real estate lead. They want to talk about ${lease.options.includes("Renewal Option") ? "the renewal option" : "their long term space plans"} after year end.` },
    { initials: "AI", name: "Data Writeback", timestamp: "Nov 20, 4:00 PM", kind: "agent",
      message: `24 final terms extracted from the executed lease and synced to the abstract. Zero discrepancies against the rent roll.` },
    { initials: "RC", name: lease.tenant, timestamp: "Nov 12, 2:30 PM", kind: "email",
      email: { direction: "received", subject: "Certificate of insurance renewal", counterpart: "Facilities team" },
      message: "Attached is the renewed certificate of insurance for the coming year." },
    { initials: "VT", name: "VTS", timestamp: "Nov 1, 8:00 AM", kind: "update", message: `Lease abstract refreshed. Next critical date is the lease expiration on ${fmt(lease.lxd)}.` },
  ]
}

// ─── Columns ──────────────────────────────────────────────────────────────────

const num = "tabular-nums text-sm"
const head = <T,>(title: string, end = false): ColumnDef<T, unknown>["header"] =>
  ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className={end ? "justify-end" : undefined} />

const termCols: ColumnDef<TermRow, unknown>[] = [
  { accessorKey: "space", header: head("Space"), cell: ({ row }) => <span className="text-sm font-medium text-foreground">{row.original.space}</span> },
  { accessorKey: "sf", header: head("Size (sf)", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{row.original.sf.toLocaleString()}</p> },
  { accessorKey: "lcd", header: head("LCD"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.lcd}</span> },
  { accessorKey: "lxd", header: head("LXD"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.lxd}</span> },
  { accessorKey: "base", header: head("Base rent", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{money(row.original.base)}</p> },
  { accessorKey: "additional", header: head("Additional", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{money(row.original.additional)}</p> },
  { accessorKey: "gross", header: head("Gross rent", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{money(row.original.gross)}</p> },
]
const stepCols: ColumnDef<StepRow, unknown>[] = [
  { accessorKey: "period", header: head("Period"), cell: ({ row }) => (
    <span className="flex items-center gap-2 text-sm font-medium text-foreground">{row.original.period}{row.original.current && <Badge variant="secondary">Current</Badge>}</span>
  ) },
  { accessorKey: "from", header: head("From"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.from}</span> },
  { accessorKey: "to", header: head("To"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.to}</span> },
  { accessorKey: "rent", header: head("Base rent ($/sf)", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{money(row.original.rent)}</p> },
  { accessorKey: "annual", header: head("Annual base rent", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{money(row.original.annual, 0)}</p> },
]
const rightCols: ColumnDef<RightRow, unknown>[] = [
  { accessorKey: "type", header: head("Type"), cell: ({ row }) => <span className="text-sm font-medium text-foreground">{row.original.type}</span> },
  { accessorKey: "noticeStart", header: head("Notice start"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.noticeStart}</span> },
  { accessorKey: "noticeEnd", header: head("Notice end"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.noticeEnd}</span> },
  { accessorKey: "effective", header: head("Effective"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.effective}</span> },
  { accessorKey: "description", header: head("Description"), cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.description}</span> },
]
const costCols: ColumnDef<CostRow, unknown>[] = [
  { accessorKey: "type", header: head("Type"), cell: ({ row }) => <span className="text-sm font-medium text-foreground">{row.original.type}</span> },
  { accessorKey: "occursIn", header: head("Occurs in"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.occursIn}</span> },
  { accessorKey: "amount", header: head("Amount", true), cell: ({ row }) => <p className={cn(num, "text-right")}>{money(row.original.amount, 0)}</p> },
  { accessorKey: "description", header: head("Description"), cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.description}</span> },
]
const dealCols: ColumnDef<DealRow, unknown>[] = [
  { accessorKey: "deal", header: head("Deal"), cell: ({ row }) => <span className="text-sm font-medium text-foreground">{row.original.deal}</span> },
  { accessorKey: "stage", header: head("Stage"), cell: ({ row }) => <Badge variant="secondary">{row.original.stage}</Badge> },
  { accessorKey: "lead", header: head("Lead"), cell: ({ row }) => <span className="text-sm">{row.original.lead}</span> },
  { accessorKey: "modified", header: head("Last modified"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{fmt(row.original.modified.replace(/(\d+)-(\d+)-(\d+)/, "$2/$3/$1"))}</span> },
]

function Table<T>({ columns, data, empty }: { columns: ColumnDef<T, unknown>[]; data: T[]; empty: string }) {
  return (
    <DataTable
      data={{ columns, rows: data, emptyMessage: empty, features: { globalFilter: false, columnVisibility: false, columnFilters: false, pagination: false } }}
    />
  )
}

function Heading({ children }: { children: React.ReactNode }) {
  return <p className="mb-1 mt-4 text-sm font-semibold text-foreground first:mt-0">{children}</p>
}

// ─── Profile ──────────────────────────────────────────────────────────────────

export function LeaseProfile({ lease, className }: { lease: Lease; className?: string }) {
  const [tab, setTab] = React.useState("info")
  const [rightTab, setRightTab] = React.useState("updates")
  const [rightCollapsed, setRightCollapsed] = React.useState(false)
  const d = React.useMemo(() => build(lease), [lease])
  const feed = React.useMemo(() => buildFeed(lease), [lease])

  const upside = lease.marketRentPsf - lease.baseRent
  const kpis: Kpi[] = [
    { label: "In-place base rent", value: `${money(lease.baseRent)}/sf`, subtitle: `Gross ${money(lease.grossRentPsf)}/sf` },
    { label: "Annual base rent", value: compact(lease.annualRent), subtitle: `${lease.sf.toLocaleString()} sf` },
    {
      label: "Market rent", value: `${money(lease.marketRentPsf)}/sf`,
      subtitle: `${upside >= 0 ? "+" : "-"}${money(Math.abs(upside))} vs in-place`, trend: upside > 0 ? "up" : upside < 0 ? "down" : undefined, cellClassName: "hidden sm:block",
    },
    { label: "Expires", value: lease.lxd, subtitle: `${yearsMonths(lease.remaining)} remaining` },
    { label: "Renewal", value: lease.renewalStatus || "No option", subtitle: lease.options.length ? lease.options.join(", ") : "No options", cellClassName: "hidden lg:block" },
    ...(lease.salesR12 ? [{ label: "Sales, last 12 months", value: compact(lease.salesR12), subtitle: lease.ocr ? `${lease.ocr}% occupancy cost ratio` : undefined, cellClassName: "hidden lg:block" }] : []),
  ]

  const tabs = [
    { value: "info", label: "Info" },
    { value: "terms", label: "Terms" },
    { value: "rights", label: "Rights" },
    { value: "costs", label: "Costs" },
    { value: "deals", label: "Deals" },
    { value: "subleases", label: "Subleases" },
  ]
  const rightTabs = [
    { value: "updates", label: "Updates" },
    { value: "documents", label: "Docs" },
    { value: "reminders", label: "Reminders" },
  ]

  return (
    <div className={cn("flex flex-col gap-4 pb-8", className)}>
      <KpiBar kpis={kpis} />

      <div className="flex flex-col items-stretch gap-4 lg:flex-row">
        {/* Left: Info, Terms, Rights, Costs, Deals, Subleases */}
        <div className="flex min-w-0 flex-[5] flex-col gap-4">
          <div className={cn(cardBase, "flex-1")}>
            <Tabs value={tab} onValueChange={v => setTab(v)} className="w-full">
              <TabsList variant="line" className="mb-4 max-w-full justify-start overflow-x-auto">
                {tabs.map(t => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
              </TabsList>

              <TabsContent value="info">
                <Heading>Lease</Heading>
                <FieldRow icon={User} label="Tenant">{lease.tenant}</FieldRow>
                <FieldRow icon={Calendar} label="LXD">{lease.lxd}</FieldRow>
                <FieldRow icon={Calendar} label="LCD">{lease.lcd}</FieldRow>
                <FieldRow icon={Calendar} label="RCD">{fmt(addMonths(lease.lcd, 4))}</FieldRow>
                <FieldRow icon={Calendar} label="Execution date">{lease.executionDate}</FieldRow>
                {lease.terminationDate && <FieldRow icon={Calendar} label="Lock-in end">{lease.terminationDate}</FieldRow>}
                <FieldRow icon={Tag} label="Lease type">{lease.type}</FieldRow>
                <FieldRow icon={FileText} label="Status">{lease.leaseStatus}</FieldRow>
                <FieldRow icon={DollarSign} label="Market rent">{money(lease.marketRentPsf)}/sf</FieldRow>
                <FieldRow icon={Calendar} label="Term">{yearsMonths(lease.term)}</FieldRow>
                <FieldRow icon={Calendar} label="Term remaining">{yearsMonths(lease.remaining)}</FieldRow>
                {lease.tenantAct && <FieldRow icon={Scale} label="Tenant act">{lease.tenantAct}</FieldRow>}

                <Heading>Property</Heading>
                <FieldRow icon={Building2} label="Name">{lease.asset}</FieldRow>
                <FieldRow icon={MapPin} label="Space">{lease.floor}, Suite {lease.suite}</FieldRow>
                <FieldRow icon={Ruler} label="Lease size">{lease.sf.toLocaleString()} sf</FieldRow>
                <FieldRow icon={Ruler} label="Percent of asset">{((lease.sf / 1_368_054) * 100).toFixed(1)}%</FieldRow>
              </TabsContent>

              <TabsContent value="terms">
                <Heading>Lease terms</Heading>
                <Table columns={termCols} data={d.terms} empty="No lease terms." />
                <Heading>Base rent schedule</Heading>
                <Table columns={stepCols} data={d.steps} empty="No rent schedule." />
              </TabsContent>

              <TabsContent value="rights">
                <Table columns={rightCols} data={d.rights} empty="No options or rights on this lease." />
              </TabsContent>

              <TabsContent value="costs">
                <Table columns={costCols} data={d.costs} empty="No lease costs." />
              </TabsContent>

              <TabsContent value="deals">
                <Table columns={dealCols} data={d.deals} empty="No deals linked to this lease." />
              </TabsContent>

              <TabsContent value="subleases">
                {lease.type === "Sublease" || lease.leaseStatus === "Subleased" ? (
                  <Table
                    columns={termCols}
                    data={d.terms.map(t => ({ ...t, id: "sub", type: "Sublease" }))}
                    empty="No subleases."
                  />
                ) : (
                  <Empty><EmptyHeader><EmptyDescription>No subleases on this lease.</EmptyDescription></EmptyHeader></Empty>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </div>

        {/* Right: Updates, Docs, Reminders */}
        <div className={cn("flex flex-col gap-4 transition-all duration-300", rightCollapsed ? "lg:w-14 lg:shrink-0" : "lg:flex-[3]")}>
          <div className={cn(cardBase, "h-full overflow-hidden", rightCollapsed && "lg:!px-3 lg:!py-3")}>
            <Tabs value={rightTab} onValueChange={v => setRightTab(v)} className="w-full">
              <div className="mb-4 flex items-center">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger render={<div className="mr-1 hidden shrink-0 pb-1 lg:block" />}>
                      <Button
                        variant="ghost" size="icon"
                        onClick={() => setRightCollapsed(c => !c)}
                        aria-label={rightCollapsed ? "Expand" : "Collapse"}
                        className="hidden h-6 w-6 rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:flex"
                      >
                        <ChevronRight className={cn("h-3 w-3 transition-transform duration-300", rightCollapsed && "rotate-180")} />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs font-medium">{rightCollapsed ? "Expand" : "Collapse"}</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                <TabsList variant="line" className={cn("mb-4", rightCollapsed && "lg:hidden")}>
                  {rightTabs.map(t => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
                </TabsList>
              </div>
              <div className={cn(rightCollapsed && "lg:hidden")}>
                <TabsContent value="updates">
                  <ActivityFeed entries={feed} draftPrompt={`Draft a lease update for ${lease.tenant} summarizing rent, key dates and open rights.`} showLogTour={false} />
                </TabsContent>
                <TabsContent value="documents"><DocumentList docs={d.docs} /></TabsContent>
                <TabsContent value="reminders">
                  <Empty><EmptyHeader><EmptyDescription>No reminders set.</EmptyDescription></EmptyHeader></Empty>
                </TabsContent>
              </div>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  )
}
