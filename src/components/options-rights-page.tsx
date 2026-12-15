import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Button } from "@/components/ui/button"
import { FilterBar, toggleFilterValue, clearFilterKey } from "@/components/filter-chip"
import { Download, FileType2, FileSpreadsheet, ChevronDown } from "lucide-react"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { AgentBtn } from "@/components/agent-btn"
import { TenantAvatar } from "@/components/tenant-avatar"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { KpiBar } from "@/components/kpi-bar"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { floors, FLOORS_BY_ASSET, addMonths, parseMDY, type Floor } from "@/components/stacking-plan"
import { SITE_PLANS } from "@/lib/site-plan-data"
import { LEASES } from "@/components/leases-page"

// ── Types ──────────────────────────────────────────────────────────────────────

type OptionType = "Renewal option" | "Expansion option" | "Termination option" | "Contraction option" | "ROFO" | "ROFR"

interface OptionRow {
  id: string
  tenant: string
  asset: string
  optionType: OptionType
  rightsStatus: "Active" | "Expired"
  spaceType: string
  assetType: string
  assetManager: string
  region: string
  market: string
  submarket: string
  city: string
  fund: string
  client: string
  jvPartner: string
  retailSpaceType: string
  retailLeaseType: string
  /** Spaces the option applies to, for example "Suite 0800, Floor 8". */
  targets: string
  sf: number
  noticeStart: Date | null
  noticeEnd: Date | null
  effective: Date | null
  description: string
  /** Full lease clause, shown on hover. */
  leaseText: string
}

interface AssetRef { id: string; name: string }

interface Encumbrance { tenant: string; optionType: string; details?: { label: string; value: string }[] }

/** One leased space, whichever plan it comes from (stacking floor or site building). */
interface LeasedSpace { tenant: string; suite: string; sf: number; lxd?: string; leaseOptions?: string[]; encumbrances?: Encumbrance[]; location: string }

// ── Asset facets (legacy filter dimensions) ──────────────────────────────────

interface Facet { type: "Office" | "Industrial" | "Retail"; region: string; market: string; submarket: string; city: string }
const FACETS: Record<string, Facet> = {
  "vts-tower":        { type: "Office",     region: "Northeast", market: "New York",            submarket: "Midtown",          city: "New York" },
  "one-financial":    { type: "Office",     region: "Northeast", market: "Providence",          submarket: "Downtown",         city: "Providence" },
  "empire-state":     { type: "Office",     region: "Northeast", market: "New York",            submarket: "Midtown South",    city: "New York" },
  "salesforce":       { type: "Office",     region: "West",      market: "San Francisco",       submarket: "SoMa",             city: "San Francisco" },
  "willis":           { type: "Office",     region: "Midwest",   market: "Chicago",             submarket: "West Loop",        city: "Chicago" },
  "hudson-yards":     { type: "Office",     region: "Northeast", market: "New York",            submarket: "Hudson Yards",     city: "New York" },
  "one-wtc":          { type: "Office",     region: "Northeast", market: "New York",            submarket: "Downtown",         city: "New York" },
  "transamerica":     { type: "Office",     region: "West",      market: "San Francisco",       submarket: "Financial District", city: "San Francisco" },
  "peachtree":        { type: "Office",     region: "Southeast", market: "Atlanta",             submarket: "Downtown",         city: "Atlanta" },
  "union-square":     { type: "Office",     region: "West",      market: "Seattle",             submarket: "CBD",              city: "Seattle" },
  "200-berkeley":     { type: "Office",     region: "Northeast", market: "Boston",              submarket: "Back Bay",         city: "Boston" },
  "port-newark":      { type: "Industrial", region: "Northeast", market: "Northern New Jersey", submarket: "Port Newark",      city: "Newark" },
  "harbor-square":    { type: "Retail",     region: "Northeast", market: "Fairfield County",    submarket: "Stamford",         city: "Stamford" },
  "meadowlands":      { type: "Industrial", region: "Northeast", market: "Northern New Jersey", submarket: "Meadowlands",      city: "Secaucus" },
  "lehigh-commerce":  { type: "Industrial", region: "Northeast", market: "Lehigh Valley",       submarket: "I-78 Corridor",    city: "Allentown" },
  "ontario-terminal": { type: "Industrial", region: "West",      market: "Inland Empire",       submarket: "Ontario",          city: "Ontario" },
  "cedar-grove":      { type: "Retail",     region: "South",     market: "Austin",              submarket: "Northwest Austin", city: "Austin" },
  "lakeshore-village": { type: "Retail",    region: "Midwest",   market: "Chicago",             submarket: "Naperville",       city: "Naperville" },
  "sunset-plaza":     { type: "Retail",     region: "West",      market: "Phoenix",             submarket: "Scottsdale",       city: "Scottsdale" },
  "bayfront-marketplace": { type: "Retail", region: "Southeast", market: "Tampa",               submarket: "Westshore",        city: "Tampa" },
  "alliance-flex":    { type: "Industrial", region: "South",     market: "Dallas-Fort Worth",   submarket: "Alliance",         city: "Fort Worth" },
}
const MANAGERS = ["Avery Chen", "Marcus Hill", "Priya Natarajan"]
const CLIENTS = ["Meridian Capital", "Harborview Partners"]
const JV_PARTNERS = ["Greystone Partners", "Oakmont Capital", "None"]
const FUNDS: Record<Facet["type"], string[]> = {
  Office: ["Core Plus Fund III", "Value-Add Fund II"],
  Industrial: ["Industrial Income Fund"],
  Retail: ["Retail Income Fund"],
}
const TODAY = new Date()

function facetFor(assetId: string, index: number) {
  const f = FACETS[assetId] ?? FACETS["vts-tower"]
  return {
    f,
    assetManager: MANAGERS[index % MANAGERS.length],
    fund: FUNDS[f.type][index % FUNDS[f.type].length],
    client: CLIENTS[index % CLIENTS.length],
    jvPartner: JV_PARTNERS[index % JV_PARTNERS.length],
  }
}

// ── Derive rows ────────────────────────────────────────────────────────────────
// Options (renewal, expansion, termination, contraction) come from the leased space.
// Rights (ROFO, ROFR) come from the space they are held on, or from the leased space.

const OPTION_LABEL: Record<string, OptionType> = {
  "Renewal Option": "Renewal option",
  "Expansion Option": "Expansion option",
  "Termination Option": "Termination option",
  "Contraction Option": "Contraction option",
  "ROFO": "ROFO",
  "ROFR": "ROFR",
}

const DESCRIPTION: Record<OptionType, string> = {
  "Renewal option": "Tenant may renew for one additional term at fair market rent.",
  "Expansion option": "Tenant may expand into adjacent space as it becomes available.",
  "Termination option": "Tenant may terminate early with written notice and a termination fee.",
  "Contraction option": "Tenant may give back a portion of the premises with written notice.",
  "ROFO": "Tenant has the right of first offer if the space is marketed for lease.",
  "ROFR": "Tenant has the right of first refusal on any third party offer for the space.",
}

const CLAUSE: Record<OptionType, string> = {
  "Renewal option": "Tenant shall have the option to renew this Lease for one (1) additional term of five (5) years, upon the same terms and conditions except that Base Rent shall be reset to ninety-five percent (95%) of the then fair market rent, by delivering written notice to Landlord not earlier than eighteen (18) months nor later than twelve (12) months prior to the Expiration Date. The option is personal to Tenant and void if Tenant is then in default beyond applicable cure periods.",
  "Expansion option": "Tenant shall have the continuing option to lease any space on the same floor that becomes available during the first half of the Term (the Expansion Space), by delivering written notice within sixty (60) days after Landlord's notice of availability. The Expansion Space shall be leased on the terms of this Lease at the then fair market rent, co-terminous with the Term.",
  "Termination option": "Tenant may terminate this Lease effective as of the Termination Date by delivering written notice to Landlord not less than six (6) months prior, together with payment of a termination fee equal to the unamortized brokerage commissions, tenant improvement allowance and free rent, plus six (6) months of Base Rent.",
  "Contraction option": "Tenant may surrender a portion of the Premises not exceeding twenty-five percent (25%) of the rentable area by delivering written notice to Landlord not less than nine (9) months prior to the Contraction Date, with payment of the unamortized transaction costs attributable to the surrendered space.",
  "ROFO": "Prior to marketing the Offer Space to third parties, Landlord shall deliver written notice of the terms on which it is willing to lease the space. Tenant shall have ten (10) business days to accept. If Tenant declines or fails to respond, Landlord may lease the space to a third party on terms no more favorable to the third party than those offered to Tenant for a period of nine (9) months.",
  "ROFR": "If Landlord receives a bona fide offer from a third party to lease the Refusal Space that Landlord is willing to accept, Landlord shall deliver a copy of the offer to Tenant. Tenant shall have five (5) business days to elect to lease the space on the same terms. If Tenant declines, Landlord may lease the space to the third party on the offered terms.",
}

/** Months before lease expiry for notice start, notice end and the effective date. */
const TIMING: Record<OptionType, { start: number; end: number; effective: number }> = {
  "Renewal option":     { start: -18, end: -12, effective: 0 },
  "Expansion option":   { start: -42, end: -36, effective: -30 },
  "Termination option": { start: -24, end: -18, effective: -12 },
  "Contraction option": { start: -30, end: -24, effective: -18 },
  "ROFO":               { start: -15, end: -12, effective: -12 },
  "ROFR":               { start: -15, end: -12, effective: -12 },
}

function spacesFromFloors(fl: Floor[]): LeasedSpace[] {
  return fl.flatMap(f => f.spaces.map(s => ({ tenant: s.tenant ?? "", suite: s.suite, sf: s.sf, lxd: s.lxd, leaseOptions: s.leaseOptions, encumbrances: s.encumbrances, location: `Floor ${f.number}` })))
}

function spacesFromSitePlan(assetId: string): LeasedSpace[] {
  const plan = SITE_PLANS[assetId]
  if (!plan) return []
  return plan.buildings.flatMap(b => b.spaces.map(s => ({ tenant: s.tenant ?? "", suite: s.suite, sf: s.sf, lxd: s.lxd, leaseOptions: s.leaseOptions, encumbrances: s.encumbrances, location: b.name })))
}

function spacesFor(assetId: string): LeasedSpace[] {
  if (SITE_PLANS[assetId]) return spacesFromSitePlan(assetId)
  return spacesFromFloors(FLOORS_BY_ASSET[assetId] ?? (assetId === "vts-tower" ? floors : []))
}

function buildRows(spaces: LeasedSpace[], asset: AssetRef): OptionRow[] {
  const rows: OptionRow[] = []
  const lxdBySuite = new Map(spaces.filter(s => s.lxd).map(s => [s.suite, s.lxd as string]))
  const push = (tenant: string, s: LeasedSpace, raw: string, expiryStr: string | undefined, description?: string) => {
    const optionType = OPTION_LABEL[raw]
    if (!optionType) return
    const i = rows.length
    const { f, assetManager, fund, client, jvPartner } = facetFor(asset.id, i)
    const expiry = expiryStr ? parseMDY(expiryStr) : null
    const t = TIMING[optionType]
    const when = (m: number) => (expiry ? addMonths(expiry, m) : null)
    const retail = f.type === "Retail" || s.location === "Floor 1"
    rows.push({
      id: `${asset.name}-${s.suite}-${tenant}-${raw}`,
      tenant,
      asset: asset.name,
      optionType,
      rightsStatus: !expiry || expiry >= TODAY ? "Active" : "Expired",
      spaceType: f.type === "Industrial" ? "Industrial" : retail ? "Retail" : "Office",
      assetType: f.type,
      assetManager,
      region: f.region, market: f.market, submarket: f.submarket, city: f.city,
      fund, client, jvPartner,
      retailSpaceType: retail ? (s.sf >= 20000 ? "Anchor" : "Inline") : "",
      retailLeaseType: retail ? "NNN" : "",
      targets: `${/^[A-Za-z]{2,}/.test(s.suite) ? "" : "Suite "}${s.suite}, ${s.location}`,
      sf: s.sf,
      noticeStart: when(t.start),
      noticeEnd: when(t.end),
      effective: when(t.effective),
      description: description || DESCRIPTION[optionType],
      leaseText: CLAUSE[optionType],
    })
  }
  for (const s of spaces) {
    if (s.tenant && s.lxd && s.leaseOptions) for (const raw of s.leaseOptions) push(s.tenant, s, raw, s.lxd)
    for (const enc of s.encumbrances ?? []) {
      const trigger = enc.details?.find(d => d.label === "Trigger")?.value
      push(enc.tenant, s, enc.optionType, s.lxd ?? lxdBySuite.get(s.suite), trigger)
    }
  }
  return rows
}

// ── Cells ──────────────────────────────────────────────────────────────────────

const fmtDate = (d: Date | null) => !d ? "-" : `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${String(d.getFullYear()).slice(2)}`
const Muted = ({ children }: { children: React.ReactNode }) => <span className="text-muted-foreground">{children}</span>

const TYPE_CLS: Record<OptionType, string> = {
  "Renewal option":     "bg-primary/15 text-primary",
  "Expansion option":   "bg-success/15 text-success-text",
  "Termination option": "bg-destructive/15 text-destructive-text",
  "Contraction option": "bg-warning/15 text-warning-text",
  "ROFO":               "bg-declined/15 text-declined-text",
  "ROFR":               "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400",
}

const STATUS_CLS: Record<OptionRow["rightsStatus"], string> = {
  "Active":  "bg-success/15 text-success-text",
  "Expired": "bg-muted text-muted-foreground",
}

function col(
  id: string,
  label: string,
  accessor: (r: OptionRow) => string | number,
  cell: (r: OptionRow) => React.ReactNode,
  opts: { right?: boolean } = {},
): ColumnDef<OptionRow> {
  return {
    id,
    accessorFn: accessor,
    header: ({ column, table }) => (
      <DataTableColumnHeader column={column} table={table} title={label} className={opts.right ? "justify-end" : undefined} />
    ),
    cell: ({ row }) => cell(row.original),
    meta: { label },
  }
}

const ALL_COLUMNS: ColumnDef<OptionRow>[] = [
  {
    ...col("tenant", "Tenant", r => r.tenant.toLowerCase(), r => (
      <div className="flex items-center gap-2.5">
        <TenantAvatar name={r.tenant} />
        <span className="text-sm font-medium text-foreground">{r.tenant}</span>
      </div>
    )),
    enableHiding: false,
    size: 240,
  },
  col("asset", "Asset", r => r.asset.toLowerCase(), r => <Muted>{r.asset}</Muted>),
  col("optionType", "Type", r => r.optionType, r => (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", TYPE_CLS[r.optionType])}>
      {r.optionType}
    </span>
  )),
  col("rightsStatus", "Status", r => r.rightsStatus, r => (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", STATUS_CLS[r.rightsStatus])}>
      {r.rightsStatus}
    </span>
  )),
  col("targets", "Targets", r => r.targets.toLowerCase(), r => r.targets),
  col("noticeStart", "Notice start", r => r.noticeStart?.getTime() ?? Number.MAX_SAFE_INTEGER, r => <Muted>{fmtDate(r.noticeStart)}</Muted>),
  col("noticeEnd", "Notice end", r => r.noticeEnd?.getTime() ?? Number.MAX_SAFE_INTEGER, r => <Muted>{fmtDate(r.noticeEnd)}</Muted>),
  col("effective", "Effective", r => r.effective?.getTime() ?? Number.MAX_SAFE_INTEGER, r => <Muted>{fmtDate(r.effective)}</Muted>),
  col("description", "Description", r => r.description, r => (
    <Tooltip>
      <TooltipTrigger render={<span className="block w-72 cursor-default whitespace-normal text-muted-foreground" />}>
        {r.description}
      </TooltipTrigger>
      <TooltipContent side="top" align="start" className="max-w-md whitespace-normal">
        <div>
          <p className="font-medium">{r.optionType}, {r.targets}</p>
          <p className="mt-1">{r.leaseText}</p>
        </div>
      </TooltipContent>
    </Tooltip>
  )),
  {
    id: "actions",
    header: () => null,
    enableSorting: false,
    enableHiding: false,
    size: 56,
    cell: ({ row }) => {
      const r = row.original
      return (
        <div className="flex items-center justify-end">
          <AgentBtn entity="Option" label={`${r.tenant} · ${r.optionType} · ${r.targets} · ${r.sf.toLocaleString()} sf · notice ends ${fmtDate(r.noticeEnd)}`} />
        </div>
      )
    },
  },
]

/** Tenant stays in view while the rest scrolls, same as the leases table. */
const INITIAL_PINNING = { left: ["tenant"] }

// ── Filter defs ───────────────────────────────────────────────────────────────

const OPTION_TYPES: OptionType[] = ["Renewal option", "Expansion option", "Termination option", "Contraction option", "ROFO", "ROFR"]

/** Same filters as the VTS app, in the same order. The key is the row field each one reads. */
const FACET_FILTERS: { key: keyof OptionRow; label: string }[] = [
  { key: "spaceType", label: "Space type" },
  { key: "assetManager", label: "Asset manager" },
  { key: "assetType", label: "Asset type" },
  { key: "region", label: "Region" },
  { key: "market", label: "Market" },
  { key: "submarket", label: "Submarket" },
  { key: "city", label: "City" },
  { key: "fund", label: "Fund" },
  { key: "client", label: "Client" },
  { key: "jvPartner", label: "JV partner" },
  { key: "retailSpaceType", label: "Retail space type" },
  { key: "retailLeaseType", label: "Retail lease type" },
]


// ── Main page ─────────────────────────────────────────────────────────────────

export function OptionsRightsPage({ assets, assetId, onRowClick }: { assets?: AssetRef[]; assetId?: string; onRowClick?: (tenant: string) => void }) {
  const isMultiAsset = (assets?.length ?? 0) > 1
  const ROWS = React.useMemo(() => {
    let rows: OptionRow[]
    if (!assetId && isMultiAsset && assets?.length) {
      rows = assets.flatMap(a => buildRows(spacesFor(a.id), a))
    } else {
      const assetName = assets?.find(a => a.id === assetId)?.name ?? assets?.[0]?.name ?? "VTS Tower Headquarters"
      rows = buildRows(spacesFor(assetId ?? "vts-tower"), { id: assetId ?? "vts-tower", name: assetName })
    }
    return rows.filter(r => LEASES.some(l => l.tenant === r.tenant && l.asset === r.asset))
  }, [assetId, isMultiAsset, assets])
  const [search, setSearch] = React.useState("")
  const [activeFilters, setActiveFilters] = React.useState<Record<string, string[]>>({ rightsStatus: ["Active"] })

  React.useEffect(() => {
    if (!isMultiAsset) setActiveFilters(prev => { const n = { ...prev }; delete n.asset; return n })
  }, [isMultiAsset])

  const columns = React.useMemo(
    () => isMultiAsset ? ALL_COLUMNS : ALL_COLUMNS.filter(c => c.id !== "asset"),
    [isMultiAsset]
  )

  const FILTER_DEFS = React.useMemo(() => {
    const distinct = (key: keyof OptionRow) => [...new Set(ROWS.map(r => String(r[key])).filter(Boolean))].sort().map(v => ({ label: v, value: v }))
    const base = [
      { key: "rightsStatus", label: "Status", options: ["Active", "Expired"].map(v => ({ label: v, value: v })) },
      ...FACET_FILTERS.map(f => ({ key: f.key, label: f.label, options: distinct(f.key) })).filter(f => f.options.length > 0),
      { key: "optionType", label: "Option type", options: OPTION_TYPES.map(v => ({ label: v, value: v })) },
      { key: "tenant", label: "Tenant", options: distinct("tenant") },
    ]
    if (!isMultiAsset || !assets?.length) return base
    const [status, ...rest] = base
    return [status, { key: "asset", label: "Asset", options: assets.map(a => ({ label: a.name, value: a.name })) }, ...rest]
  }, [isMultiAsset, assets, ROWS])

  function onToggle(key: string, value: string) { setActiveFilters(prev => toggleFilterValue(prev, key, value)) }
  function onClear(key: string) { setActiveFilters(prev => clearFilterKey(prev, key)) }
  function onClearAll() { setActiveFilters({}) }

  const filtered = React.useMemo(() => {
    let r = [...ROWS]
    for (const [key, values] of Object.entries(activeFilters)) {
      if (!values.length) continue
      r = r.filter(s => values.includes(String(s[key as keyof OptionRow])))
    }
    if (search.trim()) r = r.filter(x => matchesSearch({ tenant: x.tenant, asset: x.asset, optionType: x.optionType, targets: x.targets }, search))
    return r
  }, [ROWS, activeFilters, search])

  const count = (t: OptionType) => filtered.filter(r => r.optionType === t).length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <FilterBar search={search} onSearchChange={setSearch}
          filters={FILTER_DEFS}
          active={activeFilters}
          onToggle={onToggle}
          onClear={onClear}
          onClearAll={onClearAll}
          visibleCount={3}
        />
        <div className="ml-auto flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download className="h-3.5 w-3.5" />
              Export
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="gap-2 text-sm"><FileType2 className="h-3.5 w-3.5" />Download as PDF</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Download as Excel</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <KpiBar kpis={OPTION_TYPES.map(t => ({ label: t === "ROFO" || t === "ROFR" ? t : `${t}s`, value: String(count(t)) }))} />

      <div className={cardBase}>
        <DataTable
          data={{
            columns,
            rows: filtered,
            getRowId: r => r.id,
            initialSorting: [{ id: "noticeEnd", desc: false }],
            initialState: { columnPinning: INITIAL_PINNING },
            pageSize: 15,
            pageSizeOptions: [15, 30, 50],
            emptyMessage: "No options or rights match your filters.",
            features: { globalFilter: false, columnFilters: false, columnOrdering: true },
          }}
          onRowClick={onRowClick ? r => onRowClick(r.tenant) : undefined}
          getRowLabel={r => `Open ${r.tenant}`}
        />
      </div>
    </div>
  )
}
