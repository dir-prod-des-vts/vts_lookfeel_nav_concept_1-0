import { Badge, type BadgeTone } from "@/components/ui/badge"
import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { FilterMenu, type FilterMenuData, type FilterMenuValue } from "@/components/blocks/filter-menu"
import { Download, FileSpreadsheet, ChevronDown, ChartColumn, MoreHorizontal, FilePenLine, Info } from "lucide-react"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { AgentBtn } from "@/components/agent-btn"
import { TenantAvatar } from "@/components/tenant-avatar"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { Card } from "@/components/ui/card"
import { Kpi, KpiGroup } from "@/components/ui/kpi"
import { ASSET_ATTRS } from "@/lib/asset-attrs"
import { TENANT_PARENT } from "@/lib/tenant-meta"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { floors, FLOORS_BY_ASSET, addMonths, parseMDY, type Floor } from "@/components/stacking-plan"
import { SITE_PLANS } from "@/lib/site-plan-data"
import { LEASES } from "@/components/leases-page"

// ── Types ──────────────────────────────────────────────────────────────────────

type OptionType = "Renewal" | "Expansion" | "Termination" | "Contraction" | "ROFO" | "ROFR"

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
  developmentStatus: string
  /** Spaces the option applies to, for example "Suite 0800, Floor 8". */
  targets: string
  /** The space the targets link opens. */
  space: { suite: string; floor: string; sf: number }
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

const TODAY = new Date()
const RETAIL_LEASE_TYPES = ["Permanent", "Specialty"]
const hash = (v: string) => Array.from(v).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

// ── Derive rows ────────────────────────────────────────────────────────────────
// Options (renewal, expansion, termination, contraction) come from the leased space.
// Rights (ROFO, ROFR) come from the space they are held on, or from the leased space.

const OPTION_LABEL: Record<string, OptionType> = {
  "Renewal Option": "Renewal",
  "Expansion Option": "Expansion",
  "Termination Option": "Termination",
  "Contraction Option": "Contraction",
  "ROFO": "ROFO",
  "ROFR": "ROFR",
}

const DESCRIPTION: Record<OptionType, string> = {
  "Renewal": "Tenant may renew for one additional term at fair market rent.",
  "Expansion": "Tenant may expand into adjacent space as it becomes available.",
  "Termination": "Tenant may terminate early with written notice and a termination fee.",
  "Contraction": "Tenant may give back a portion of the premises with written notice.",
  "ROFO": "Tenant has the right of first offer if the space is marketed for lease.",
  "ROFR": "Tenant has the right of first refusal on any third party offer for the space.",
}

const CLAUSE: Record<OptionType, string> = {
  "Renewal": "Tenant shall have the option to renew this Lease for one (1) additional term of five (5) years, upon the same terms and conditions except that Base Rent shall be reset to ninety-five percent (95%) of the then fair market rent, by delivering written notice to Landlord not earlier than eighteen (18) months nor later than twelve (12) months prior to the Expiration Date. The option is personal to Tenant and void if Tenant is then in default beyond applicable cure periods.",
  "Expansion": "Tenant shall have the continuing option to lease any space on the same floor that becomes available during the first half of the Term (the Expansion Space), by delivering written notice within sixty (60) days after Landlord's notice of availability. The Expansion Space shall be leased on the terms of this Lease at the then fair market rent, co-terminous with the Term.",
  "Termination": "Tenant may terminate this Lease effective as of the Termination Date by delivering written notice to Landlord not less than six (6) months prior, together with payment of a termination fee equal to the unamortized brokerage commissions, tenant improvement allowance and free rent, plus six (6) months of Base Rent.",
  "Contraction": "Tenant may surrender a portion of the Premises not exceeding twenty-five percent (25%) of the rentable area by delivering written notice to Landlord not less than nine (9) months prior to the Contraction Date, with payment of the unamortized transaction costs attributable to the surrendered space.",
  "ROFO": "Prior to marketing the Offer Space to third parties, Landlord shall deliver written notice of the terms on which it is willing to lease the space. Tenant shall have ten (10) business days to accept. If Tenant declines or fails to respond, Landlord may lease the space to a third party on terms no more favorable to the third party than those offered to Tenant for a period of nine (9) months.",
  "ROFR": "If Landlord receives a bona fide offer from a third party to lease the Refusal Space that Landlord is willing to accept, Landlord shall deliver a copy of the offer to Tenant. Tenant shall have five (5) business days to elect to lease the space on the same terms. If Tenant declines, Landlord may lease the space to the third party on the offered terms.",
}

/** Months before lease expiry for notice start, notice end and the effective date. */
const TIMING: Record<OptionType, { start: number; end: number; effective: number }> = {
  "Renewal":     { start: -18, end: -12, effective: 0 },
  "Expansion":   { start: -42, end: -36, effective: -30 },
  "Termination": { start: -24, end: -18, effective: -12 },
  "Contraction": { start: -30, end: -24, effective: -18 },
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
    const attrs = ASSET_ATTRS[asset.name]
    const expiry = expiryStr ? parseMDY(expiryStr) : null
    const t = TIMING[optionType]
    const when = (m: number) => (expiry ? addMonths(expiry, m) : null)
    const assetType = attrs?.assetType ?? ""
    const retail = assetType === "Retail" || s.location === "Floor 1"
    rows.push({
      id: `${asset.name}-${s.suite}-${tenant}-${raw}`,
      tenant,
      asset: asset.name,
      optionType,
      rightsStatus: !expiry || expiry >= TODAY ? "Active" : "Expired",
      spaceType: assetType === "Industrial" ? "Industrial and warehouse" : retail ? "Retail" : "Office",
      assetType,
      assetManager: attrs?.assetManager ?? "",
      region: attrs?.region ?? "", market: attrs?.market ?? "", submarket: attrs?.submarket ?? "", city: attrs?.city ?? "",
      fund: attrs?.fund ?? "", client: attrs?.client ?? "", jvPartner: attrs?.jvPartner ?? "",
      developmentStatus: attrs?.developmentStatus ?? "",
      retailSpaceType: retail ? (s.sf >= 30000 ? "Anchor" : s.sf <= 6000 ? "Inline" : "Pad site") : "",
      retailLeaseType: retail ? RETAIL_LEASE_TYPES[hash(`${asset.name}${s.suite}`) % RETAIL_LEASE_TYPES.length] : "",
      space: { suite: s.suite, floor: s.location, sf: s.sf },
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

const fmtDate = (d: Date | null) => !d ? "" : `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`
const Muted = ({ children }: { children: React.ReactNode }) => <span className="text-muted-foreground">{children}</span>
const Dash = () => <span className="text-muted-foreground/40">{"—"}</span>
const DateCell = ({ d }: { d: Date | null }) => (d ? <Muted>{fmtDate(d)}</Muted> : <Dash />)

const TYPE_TONE: Record<OptionType, BadgeTone> = {
  "Renewal":     "info",
  "Expansion":   "success",
  "Termination": "destructive",
  "Contraction": "warning",
  "ROFO":        "declined",
  "ROFR":        "fuchsia",
}

const STATUS_TONE: Record<OptionRow["rightsStatus"], BadgeTone> = {
  "Active":  "success",
  "Expired": "neutral",
}

const STANDARDIZED_TIP = "VTS has linked this tenant to their standardized tenants. This enables you to view other deals and leases with this tenant in the portfolio."

interface RowHandlers {
  onTenantClick?: (tenant: string) => void
  onSpaceClick?: (row: OptionRow) => void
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

/** Opens the edit lease form in VTS. The prototype has no form yet. */
function RowActions({ r }: { r: OptionRow }) {
  return (
    <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
      <AgentBtn entity="Option" label={`${r.tenant} · ${r.optionType} · ${r.targets} · ${r.sf.toLocaleString()} sf · notice ends ${fmtDate(r.noticeEnd) || "not set"}`} />
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-foreground" aria-label={`Actions for ${r.tenant}, ${r.optionType}`} />}>
          <MoreHorizontal className="h-3.5 w-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem className="gap-2"><FilePenLine className="h-3.5 w-3.5" />Edit lease</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

const COLUMN_WIDTHS: Record<string, number> = {
  tenant: 240, asset: 176, optionType: 136, rightsStatus: 112, targets: 176,
  noticeStart: 128, noticeEnd: 128, effective: 128, description: 320, actions: 80,
}

function buildColumns({ onTenantClick, onSpaceClick }: RowHandlers): ColumnDef<OptionRow>[] {
  const cols: ColumnDef<OptionRow>[] = [
    {
      ...col("tenant", "Tenant", r => r.tenant.toLowerCase(), r => {
        const standardized = TENANT_PARENT[r.tenant]
        return (
          <div className="flex items-center gap-2.5">
            <TenantAvatar name={r.tenant} />
            <div className="flex min-w-0 flex-col">
              {onTenantClick
                ? <Button variant="link" className="h-auto justify-start p-0 text-sm font-medium text-foreground" onClick={e => { e.stopPropagation(); onTenantClick(r.tenant) }}>{r.tenant}</Button>
                : <span className="text-sm font-medium text-foreground">{r.tenant}</span>}
              {standardized && standardized !== r.tenant && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <span className="truncate">{standardized}</span>
                  <Tooltip>
                    <TooltipTrigger render={<span className="inline-flex" />}><Info className="size-3 shrink-0" /></TooltipTrigger>
                    <TooltipContent className="max-w-64">{STANDARDIZED_TIP}</TooltipContent>
                  </Tooltip>
                </span>
              )}
            </div>
          </div>
        )
      }),
      enableHiding: false,
    },
    col("asset", "Asset", r => r.asset.toLowerCase(), r => <Muted>{r.asset}</Muted>),
    col("optionType", "Type", r => r.optionType, r => <Badge variant={TYPE_TONE[r.optionType]}>{r.optionType}</Badge>),
    col("rightsStatus", "Rights status", r => r.rightsStatus, r => <Badge variant={STATUS_TONE[r.rightsStatus]}>{r.rightsStatus}</Badge>),
    col("targets", "Targets", r => r.targets.toLowerCase(), r => (
      onSpaceClick
        ? <Button variant="link" className="h-auto justify-start p-0 text-sm" onClick={e => { e.stopPropagation(); onSpaceClick(r) }}>{r.targets}</Button>
        : r.targets
    )),
    col("noticeStart", "Notice start", r => r.noticeStart?.getTime() ?? Number.MAX_SAFE_INTEGER, r => <DateCell d={r.noticeStart} />),
    col("noticeEnd", "Notice end", r => r.noticeEnd?.getTime() ?? Number.MAX_SAFE_INTEGER, r => <DateCell d={r.noticeEnd} />),
    col("effective", "Effective", r => r.effective?.getTime() ?? Number.MAX_SAFE_INTEGER, r => <DateCell d={r.effective} />),
    col("description", "Description", r => r.description, r => (
      <Tooltip>
        <TooltipTrigger render={<span className="block cursor-default whitespace-normal text-muted-foreground" />}>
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
      cell: ({ row }) => <RowActions r={row.original} />,
    },
  ]
  return cols.map(c => ({ ...c, size: COLUMN_WIDTHS[c.id as string] }))
}

/** Tenant stays in view while the rest scrolls, same as the leases table. */
const INITIAL_PINNING = { left: ["tenant"], right: [] }

/** The legacy table has no status column, because the filter already says which rights are shown. */
const INITIAL_VISIBILITY = { rightsStatus: false }

// ── Filters ───────────────────────────────────────────────────────────────────

const OPTION_TYPES: OptionType[] = ["Contraction", "Expansion", "Renewal", "ROFO", "ROFR", "Termination"]

/** The five types VTS counts above the table, in its order. */
const KPI_TYPES: { type: OptionType; label: string }[] = [
  { type: "Renewal", label: "Renewals" },
  { type: "Termination", label: "Terminations" },
  { type: "Expansion", label: "Expansions" },
  { type: "ROFO", label: "ROFO" },
  { type: "ROFR", label: "ROFR" },
]

/** The filters the metrics follow in VTS. Rights status and development status are not applied to them. */
const KPI_FILTER_IDS = new Set(["spaceType", "assetManager", "assetType", "region", "market", "submarket", "city", "fund", "client", "jvPartner", "optionType", "retailSpaceType", "retailLeaseType"])

const choice = (id: string, label: string) => ({ id, label })
const options = (id: string, label: string, values: { id: string; label: string }[], pinned = false) =>
  ({ type: "options" as const, id, label, options: values, pinned })
const plain = (values: string[]) => values.map(v => choice(v, v))

/** Same filters as the VTS app, in the same groups and order. Pinned: Rights status, Space type, Asset manager. */
function buildFilterData(rows: OptionRow[]): FilterMenuData {
  const distinct = (key: keyof OptionRow) => plain([...new Set(rows.map(r => String(r[key])).filter(Boolean))].sort())
  const present = (fields: { id: string; label: string; key: keyof OptionRow }[]) =>
    fields.map(f => options(f.id, f.label, distinct(f.key))).filter(f => f.options.length > 0)
  return {
    savedViews: [],
    groups: [
      {
        label: "Option",
        fields: [
          options("rightsStatus", "Rights status", plain(["Active", "Expired"]), true),
          options("spaceType", "Space type", distinct("spaceType"), true),
          options("optionType", "Option type", plain(OPTION_TYPES)),
          ...present([
            { id: "retailSpaceType", label: "Retail space type", key: "retailSpaceType" },
            { id: "retailLeaseType", label: "Retail lease type", key: "retailLeaseType" },
          ]),
        ],
      },
      {
        label: "Location",
        fields: present([
          { id: "region", label: "Region", key: "region" },
          { id: "market", label: "Market", key: "market" },
          { id: "submarket", label: "Submarket", key: "submarket" },
          { id: "city", label: "City", key: "city" },
        ]),
      },
      {
        label: "Other",
        fields: [
          options("assetManager", "Asset manager", distinct("assetManager"), true),
          ...present([
            { id: "assetType", label: "Asset type", key: "assetType" },
            { id: "fund", label: "Fund", key: "fund" },
            { id: "client", label: "Client", key: "client" },
            { id: "jvPartner", label: "JV partner", key: "jvPartner" },
            { id: "developmentStatus", label: "Development status", key: "developmentStatus" },
          ]),
        ],
      },
    ],
  }
}

function applyFilters(rows: OptionRow[], value: FilterMenuValue, only?: Set<string>) {
  let r = rows
  for (const [key, v] of Object.entries(value)) {
    if (!Array.isArray(v) || !v.length) continue
    if (only && !only.has(key)) continue
    r = r.filter(x => v.includes(String(x[key as keyof OptionRow])))
  }
  return r
}

const KPI_NOT_APPLIED_NOTE = "Filters not applied to metrics: Rights status, Development status."

// ── Main page ─────────────────────────────────────────────────────────────────

interface OptionsRightsPageProps {
  assets?: AssetRef[]
  assetId?: string
  onTenantClick?: (tenant: string) => void
  onSpaceClick?: (row: { suite: string; floor: string; sf: number; asset: string }) => void
}

export function OptionsRightsPage({ assets, assetId, onTenantClick, onSpaceClick }: OptionsRightsPageProps) {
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

  const [filterValue, setFilterValue] = React.useState<FilterMenuValue>({ rightsStatus: ["Active"] })

  const data = React.useMemo(() => buildFilterData(ROWS), [ROWS])
  const pinnedFields = React.useMemo(
    () => data.groups.flatMap(g => g.fields).filter(f => "pinned" in f && f.pinned).map(f => f.id),
    [data],
  )

  const columns = React.useMemo(() => {
    const cols = buildColumns({
      onTenantClick,
      onSpaceClick: onSpaceClick ? r => onSpaceClick({ ...r.space, asset: r.asset }) : undefined,
    })
    return isMultiAsset ? cols : cols.filter(c => c.id !== "asset")
  }, [isMultiAsset, onTenantClick, onSpaceClick])

  const filtered = React.useMemo(() => applyFilters(ROWS, filterValue), [ROWS, filterValue])
  const kpiRows = React.useMemo(() => applyFilters(ROWS, filterValue, KPI_FILTER_IDS), [ROWS, filterValue])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="@container min-w-full flex-1 *:min-w-0 *:flex-1 md:min-w-0">
          <FilterMenu data={data} value={filterValue} onValueChange={setFilterValue} pinnedFields={pinnedFields} />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" onClick={() => window.open(`${window.location.pathname}#/nav/lease-charts`, "_blank")}>
            <ChartColumn className="h-3.5 w-3.5" />
            Market lease roll
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download className="h-3.5 w-3.5" />
              Export
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {["Leasing activity Excel", "Portfolio data", "Tenancy schedule", "Tour activity", "Approval and deal task audit", "Retail sales"].map(label => (
                <DropdownMenuItem key={label} className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />{label}</DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="space-y-2">
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          Metrics ignore some filters
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex" tabIndex={0} aria-label="Which filters the metrics ignore" />}><Info className="size-3.5" /></TooltipTrigger>
            <TooltipContent className="max-w-80">{KPI_NOT_APPLIED_NOTE}</TooltipContent>
          </Tooltip>
        </p>
        <Card className="gap-0 py-0">
          <KpiGroup className="@3xl:grid-cols-5">
            {KPI_TYPES.map(k => <Kpi key={k.type} label={k.label} value={String(kpiRows.filter(r => r.optionType === k.type).length)} />)}
          </KpiGroup>
        </Card>
      </div>

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          data={{
            columns,
            rows: filtered,
            getRowId: r => r.id,
            initialSorting: [{ id: "noticeEnd", desc: false }],
            initialState: { columnPinning: INITIAL_PINNING, columnVisibility: INITIAL_VISIBILITY },
            pageSize: 25,
            pageSizeOptions: [10, 25, 50],
            emptyMessage: "No rights found.",
            features: { columnResizing: true, globalFilter: false, columnOrdering: true, columnFilters: false },
          }}
        />
      </div>
    </div>
  )
}
