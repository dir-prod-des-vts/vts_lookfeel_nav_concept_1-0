import * as React from "react"
import { cn } from "@/lib/utils"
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
import { KpiBar } from "@/components/kpi-bar"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { floors, FLOORS_BY_ASSET, type Floor } from "@/components/stacking-plan"
import { LEASES } from "@/components/leases-page"

// ── Types ──────────────────────────────────────────────────────────────────────

type OptionType = "Renewal Option" | "Expansion Option" | "Termination Option" | "ROFO" | "ROFR" | "Contraction Option"
type OptionStatus = "Active" | "Exercised" | "Expired" | "Expiring soon"

interface OptionRight {
  id: string
  asset: string
  tenant: string
  suite: string
  floor: string
  floorNum: number
  sf: number
  optionType: OptionType
  status: OptionStatus
  noticeDue: string
  leaseExpiry: string
  priority: number | null
  notes: string
}

interface AssetRef { id: string; name: string }

// ── Derive rows from stacking-plan floors ─────────────────────────────────────

function buildRows(fl: Floor[], assetName: string): OptionRight[] {
  const rows: OptionRight[] = []
  let seq = 0

  // Encumbrances (ROFR/ROFO/Expansion on available/vacant spaces)
  for (const f of fl) {
    for (const s of f.spaces) {
      if (s.encumbrances) {
        for (const enc of s.encumbrances) {
          rows.push({
            id: `${assetName}-enc-${seq++}`,
            asset: assetName,
            tenant: enc.tenant,
            suite: s.suite,
            floor: `Floor ${f.number}`,
            floorNum: f.number,
            sf: s.sf,
            optionType: enc.optionType as OptionType,
            status: "Active",
            noticeDue: enc.details?.find(d => d.label.toLowerCase().includes("notice") || d.label.toLowerCase().includes("deadline"))?.value ?? "-",
            leaseExpiry: "-",
            priority: enc.priority ?? null,
            notes: enc.details?.find(d => d.label === "Trigger")?.value ?? "",
          })
        }
      }
      // Lease options (Renewal, Termination, Expansion on leased spaces)
      if (s.tenant && s.leaseOptions) {
        for (const opt of s.leaseOptions) {
          rows.push({
            id: `${assetName}-opt-${seq++}`,
            asset: assetName,
            tenant: s.tenant,
            suite: s.suite,
            floor: `Floor ${f.number}`,
            floorNum: f.number,
            sf: s.sf,
            optionType: opt as OptionType,
            status: "Active",
            noticeDue: NOTICE_DEADLINES[`${s.suite}-${opt}`] ?? NOTICE_DEADLINES[opt] ?? "-",
            leaseExpiry: s.lxd ?? "-",
            priority: null,
            notes: "",
          })
        }
      }
    }
  }
  return rows
}

// Notice deadlines keyed by "suite-optionType" or just optionType as fallback
const NOTICE_DEADLINES: Record<string, string> = {
  "Renewal Option":       "12 months prior to expiry",
  "Termination Option":   "Dec 31, 2026",
  "0800-Termination Option": "Dec 31, 2026",
  "0200-Termination Option": "Jun 30, 2027",
  "Expansion Option":     "60 days written notice",
  "ROFO":                 "10 business days",
  "ROFR":                 "5 business days",
}


// ── Column definitions ─────────────────────────────────────────────────────────

const header = (title: string, right = false): ColumnDef<OptionRight>["header"] =>
  ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className={right ? "justify-end" : undefined} />

const Dash = () => <span className="text-muted-foreground/50">-</span>

const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : `${n}rd`)

const ALL_COLUMNS: ColumnDef<OptionRight>[] = [
  {
    id: "asset",
    accessorFn: r => r.asset.toLowerCase(),
    header: header("Asset"),
    cell: ({ row }) => <span className="text-sm font-medium text-foreground">{row.original.asset}</span>,
  },
  {
    id: "tenant",
    accessorFn: r => r.tenant.toLowerCase(),
    header: header("Tenant"),
    enableHiding: false,
    cell: ({ row }) => (
      <div className="flex items-center gap-2.5">
        <TenantAvatar name={row.original.tenant} />
        <span className="text-sm font-medium text-foreground">{row.original.tenant}</span>
      </div>
    ),
  },
  {
    id: "floor",
    accessorFn: r => r.floorNum,
    header: header("Floor"),
    cell: ({ row }) => <span className="text-sm text-foreground">{row.original.floor}</span>,
  },
  {
    id: "suite",
    accessorFn: r => r.suite.toLowerCase(),
    header: header("Space"),
    cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.suite}</span>,
  },
  {
    id: "sf",
    accessorFn: r => r.sf,
    header: header("SF", true),
    cell: ({ row }) => <span className="block text-right text-sm tabular-nums text-foreground">{row.original.sf.toLocaleString()} sf</span>,
  },
  {
    id: "optionType",
    accessorFn: r => r.optionType.toLowerCase(),
    header: header("Option type"),
    cell: ({ row }) => (
      <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", TYPE_CLS[row.original.optionType])}>
        {row.original.optionType}
      </span>
    ),
  },
  {
    id: "status",
    accessorFn: r => r.status.toLowerCase(),
    header: header("Status"),
    cell: ({ row }) => (
      <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", STATUS_CLS[row.original.status])}>
        {row.original.status}
      </span>
    ),
  },
  {
    id: "noticeDue",
    accessorFn: r => r.noticeDue,
    header: header("Notice due"),
    enableSorting: false,
    cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.noticeDue}</span>,
  },
  {
    id: "leaseExpiry",
    accessorFn: r => r.leaseExpiry.toLowerCase(),
    header: header("Lease expiry"),
    cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.leaseExpiry}</span>,
  },
  {
    id: "priority",
    accessorFn: r => r.priority ?? 99,
    header: header("Priority", true),
    cell: ({ row }) => (
      <span className="block text-right">
        {row.original.priority != null
          ? <span className="text-xs font-medium tabular-nums text-muted-foreground">{ordinal(row.original.priority)}</span>
          : <Dash />}
      </span>
    ),
  },
  {
    id: "notes",
    accessorFn: r => r.notes,
    header: header("Notes"),
    enableSorting: false,
    cell: ({ row }) => (
      <span className="block max-w-48 truncate text-xs text-muted-foreground">{row.original.notes || <Dash />}</span>
    ),
  },
  {
    id: "actions",
    header: () => null,
    enableSorting: false,
    enableHiding: false,
    size: 48,
    cell: ({ row }) => {
      const r = row.original
      return <AgentBtn entity="Option" label={`${r.tenant} · ${r.optionType} · ${r.floor} Suite ${r.suite} · ${r.sf.toLocaleString()} sf · expires ${r.leaseExpiry}`} />
    },
  },
]

const COLUMN_LABELS: Record<string, string> = {
  asset: "Asset", tenant: "Tenant", floor: "Floor", suite: "Space", sf: "SF", optionType: "Option type",
  status: "Status", noticeDue: "Notice due", leaseExpiry: "Lease expiry", priority: "Priority", notes: "Notes",
}
const COLUMNS_WITH_META = ALL_COLUMNS.map(c => ({ ...c, meta: { label: COLUMN_LABELS[c.id ?? ""] } })) as ColumnDef<OptionRight>[]

// ── Status styles ─────────────────────────────────────────────────────────────

const STATUS_CLS: Record<OptionStatus, string> = {
  "Active":         "bg-success/10 text-success-text",
  "Expiring soon":  "bg-warning/10 text-warning-text",
  "Exercised":      "bg-primary/10 text-primary",
  "Expired":        "bg-muted text-muted-foreground",
}

const TYPE_CLS: Record<OptionType, string> = {
  "Renewal Option":     "bg-primary/10 text-primary",
  "Expansion Option":   "bg-success/10 text-success-text",
  "Termination Option": "bg-destructive/10 text-destructive-text",
  "Contraction Option": "bg-warning/10 text-warning-text",
  "ROFO":               "bg-declined/10 text-declined-text",
  "ROFR":               "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400",
}

// ── Filter defs ───────────────────────────────────────────────────────────────

const OPTION_TYPES: OptionType[] = ["Renewal Option", "Expansion Option", "Termination Option", "ROFO", "ROFR", "Contraction Option"]
const STATUSES: OptionStatus[]   = ["Active", "Expiring soon", "Exercised", "Expired"]
const BASE_FILTER_DEFS_NO_TENANT = [
  { key: "optionType", label: "Option type", options: OPTION_TYPES.map(v => ({ label: v, value: v })) },
  { key: "status",     label: "Status",      options: STATUSES.map(v => ({ label: v, value: v })) },
]

// ── Main page ─────────────────────────────────────────────────────────────────

export function OptionsRightsPage({ assets, assetId, onRowClick }: { assets?: AssetRef[]; assetId?: string; onRowClick?: (tenant: string) => void }) {
  const isMultiAsset = (assets?.length ?? 0) > 1
  const ROWS = React.useMemo(() => {
    let rows: OptionRight[]
    if (!assetId && isMultiAsset && assets?.length) {
      rows = assets.flatMap(a => buildRows(FLOORS_BY_ASSET[a.id] ?? (a.id === "vts-tower" ? floors : []), a.name))
    } else {
      const assetFloors = assetId ? (FLOORS_BY_ASSET[assetId] ?? floors) : floors
      const assetName = assets?.find(a => a.id === assetId)?.name ?? assets?.[0]?.name ?? "VTS Tower Headquarters"
      rows = buildRows(assetFloors, assetName)
    }
    return rows.filter(r => LEASES.some(l => l.tenant === r.tenant && l.asset === r.asset))
  }, [assetId, isMultiAsset, assets])
  const [search, setSearch] = React.useState("")
  const [activeFilters, setActiveFilters] = React.useState<Record<string, string[]>>({})

  React.useEffect(() => {
    if (!isMultiAsset) setActiveFilters(prev => { const n = {...prev}; delete n.asset; return n })
  }, [isMultiAsset])

  const columns = React.useMemo(
    () => isMultiAsset ? COLUMNS_WITH_META : COLUMNS_WITH_META.filter(c => c.id !== "asset"),
    [isMultiAsset]
  )

  const FILTER_DEFS = React.useMemo(() => {
    const tenantFilter = { key: "tenant", label: "Tenant", options: [...new Set(ROWS.map(r => r.tenant))].sort().map(v => ({ label: v, value: v })) }
    const base = [...BASE_FILTER_DEFS_NO_TENANT, tenantFilter]
    if (!isMultiAsset || !assets?.length) return base
    return [{ key: "asset", label: "Asset", options: assets.map(a => ({ label: a.name, value: a.name })) }, ...base]
  }, [isMultiAsset, assets, ROWS])

  function onToggle(key: string, value: string) { setActiveFilters(prev => toggleFilterValue(prev, key, value)) }
  function onClear(key: string) { setActiveFilters(prev => clearFilterKey(prev, key)) }
  function onClearAll() { setActiveFilters({}) }

  const filtered = React.useMemo(() => {
    let r = [...ROWS]
    for (const [key, values] of Object.entries(activeFilters)) {
      if (!values.length) continue
      r = r.filter(s => values.includes(String(s[key as keyof OptionRight])))
    }
    if (search.trim()) r = r.filter(x => matchesSearch(x, search))
    return r
  }, [ROWS, activeFilters, search])

  const active       = filtered.filter(r => r.status === "Active").length
  const expiringSoon = filtered.filter(r => r.status === "Expiring soon").length
  const renewals     = filtered.filter(r => r.optionType === "Renewal Option").length
  const rofx         = filtered.filter(r => r.optionType === "ROFO" || r.optionType === "ROFR").length
  const termination  = filtered.filter(r => r.optionType === "Termination Option").length

  return (
    <div className="space-y-4">
      {/* Filter bar above KPIs */}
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
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="gap-2 text-sm"><FileType2 className="h-3.5 w-3.5" />Download as PDF</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Download as Excel</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <KpiBar kpis={[
        { label: "Total options & rights", value: String(filtered.length), subtitle: `${active} active` },
        { label: "Expiring soon",          value: String(expiringSoon),    subtitle: "require action", trend: expiringSoon > 0 ? "down" : undefined },
        { label: "Renewal options",        value: String(renewals),        subtitle: "across leases" },
        { label: "ROFO / ROFR",            value: String(rofx),            subtitle: "first offer / refusal" },
        { label: "Termination options",    value: String(termination),     subtitle: "landlord exposure", trend: termination > 0 ? "down" : undefined },
      ]} />

      <DataTable
        data={{
          columns,
          rows: filtered,
          getRowId: r => r.id,
          initialSorting: [{ id: "tenant", desc: false }],
          initialState: { columnVisibility: { notes: false } },
          pageSize: 15,
          pageSizeOptions: [15, 30, 50],
          emptyMessage: "No options match your filters.",
          features: { globalFilter: false, columnFilters: false, columnOrdering: true },
        }}
        onRowClick={onRowClick ? r => onRowClick(r.tenant) : undefined}
        getRowLabel={r => `Open ${r.tenant}`}
      />
    </div>
  )
}
