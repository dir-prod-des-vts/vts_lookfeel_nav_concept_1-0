import * as React from "react"
import { Plus } from "lucide-react"
import { cn, cardBase } from "@/lib/utils"
import { Badge, type BadgeTone } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import { KpiBar } from "@/components/kpi-bar"
import { TenantAvatar } from "@/components/tenant-avatar"
import { DEALS, type Deal } from "@/components/deals-page"
import {
  StartTenantCoordinationDialog, allMilestones, fmt, projectStatus, targetDate,
  type CoordinationProject, type CoordinationStatus,
} from "@/components/tenant-coordination"
import { setCoordinationProject, useCoordinationProjects } from "@/lib/coordination-projects"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { toast } from "sonner"

// Portfolio view of tenant coordination. New and expansion deals from legal onward are ready to coordinate; each
// one shows its milestone progress against the rent commencement date once a project has started.

const READY_STAGES = ["Legal", "Lease Out", "Executed"]

type Row = { deal: Deal; project: CoordinationProject | null }
type Filter = "all" | "not_started" | "on_track" | "delayed" | "rent_started"

const STATUS_LABEL: Record<CoordinationStatus | "not_started", string> = {
  not_started: "Not started", none: "No RCD set", on_track: "On track", delayed: "Delayed", rent_started: "Rent started",
}
const STATUS_TONE: Record<CoordinationStatus | "not_started", BadgeTone> = {
  not_started: "neutral", none: "neutral", on_track: "success", delayed: "destructive", rent_started: "info",
}

const statusOf = (r: Row): CoordinationStatus | "not_started" => (r.project ? projectStatus(r.project).status : "not_started")

function header(title: string, right?: boolean): ColumnDef<Row>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className={right ? "justify-end" : undefined} />
}

function nextMilestone(p: CoordinationProject) {
  const open = allMilestones(p).filter(m => !m.completedAt).map(m => ({ m, date: targetDate(p, m) })).sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))
  return open[0] ?? null
}

export function TenantCoordinationPage({ assetContext, onOpenDeal }: { assetContext?: string; onOpenDeal: (deal: Deal) => void }) {
  const projects = useCoordinationProjects()
  const [filter, setFilter] = React.useState<Filter>("all")
  const [starting, setStarting] = React.useState<Deal | null>(null)

  const rows = React.useMemo<Row[]>(() =>
    DEALS
      .filter(d => (!assetContext || d.asset === assetContext) && d.dealType !== "Renewal" && (READY_STAGES.includes(d.stage) || projects[d.id]))
      .map(d => ({ deal: d, project: projects[d.id] ?? null }))
      .sort((a, b) => a.deal.tenant.localeCompare(b.deal.tenant)),
  [assetContext, projects])

  const count = (f: Filter) => rows.filter(r => f === "all" || statusOf(r) === f).length
  const shown = rows.filter(r => filter === "all" || statusOf(r) === filter)

  const columns = React.useMemo<ColumnDef<Row>[]>(() => [
    {
      id: "tenant", accessorFn: r => r.deal.tenant, header: header("Tenant"),
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5">
          <TenantAvatar name={row.original.deal.tenant} />
          <div className="flex min-w-0 flex-col">
            <span className="text-sm font-medium text-foreground">{row.original.deal.tenant}</span>
            <span className="text-xs text-muted-foreground">{row.original.deal.asset}{row.original.deal.space ? `, ${row.original.deal.space}` : ""}</span>
          </div>
        </div>
      ),
    },
    { id: "stage", accessorFn: r => r.deal.stage, header: header("Deal stage"), cell: ({ row }) => <Badge variant="secondary">{row.original.deal.stage}</Badge> },
    { id: "setting", accessorFn: r => r.project?.setting ?? "", header: header("Milestone setting"), cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.project?.setting ?? "Not set"}</span> },
    {
      id: "progress", accessorFn: r => (r.project ? allMilestones(r.project).filter(m => m.completedAt).length : -1), header: header("Progress"),
      cell: ({ row }) => {
        const p = row.original.project
        if (!p) return <span className="text-sm text-muted-foreground">Not started</span>
        const all = allMilestones(p)
        const done = all.filter(m => m.completedAt).length
        return (
          <div className="flex w-40 flex-col gap-1">
            <Progress value={all.length ? (done / all.length) * 100 : 0} />
            <span className="text-xs text-muted-foreground tabular-nums">{done} of {all.length} milestones</span>
          </div>
        )
      },
    },
    {
      id: "next", accessorFn: r => (r.project ? nextMilestone(r.project)?.date ?? "" : ""), header: header("Next milestone"),
      cell: ({ row }) => {
        const n = row.original.project ? nextMilestone(row.original.project) : null
        return n ? <div className="flex flex-col"><span className="text-sm text-foreground">{n.m.description}</span><span className="text-xs text-muted-foreground">{n.date ? fmt(n.date) : "No date"}</span></div> : <span className="text-sm text-muted-foreground">None</span>
      },
    },
    {
      id: "rcd", accessorFn: r => r.project?.currentRcd ?? r.project?.targetRcd ?? "", header: header("Rent commencement"),
      cell: ({ row }) => {
        const p = row.original.project
        const d = p?.currentRcd ?? p?.targetRcd
        return <span className="whitespace-nowrap text-sm text-muted-foreground">{d ? fmt(d) : "Not set"}</span>
      },
    },
    {
      id: "status", accessorFn: r => statusOf(r), header: header("Status"),
      cell: ({ row }) => {
        const s = statusOf(row.original)
        const days = row.original.project ? projectStatus(row.original.project).days : 0
        return <Badge variant={STATUS_TONE[s]}>{STATUS_LABEL[s]}{s === "delayed" && days > 0 ? `, ${days} days` : ""}</Badge>
      },
    },
    {
      id: "actions", enableSorting: false, header: () => null,
      cell: ({ row }) => (
        <div className="flex justify-end" onClick={e => e.stopPropagation()}>
          {row.original.project
            ? <Button size="sm" variant="outline" onClick={() => onOpenDeal(row.original.deal)}>Open</Button>
            : <Button size="sm" onClick={() => setStarting(row.original.deal)}><Plus className="h-3.5 w-3.5" />Start</Button>}
        </div>
      ),
    },
  ], [onOpenDeal])

  return (
    <div className="space-y-4">
      <KpiBar kpis={[
        { label: "Ready to coordinate", value: String(count("not_started")) },
        { label: "On track", value: String(rows.filter(r => statusOf(r) === "on_track" || statusOf(r) === "none").length) },
        { label: "Delayed", value: String(count("delayed")) },
        { label: "Rent started", value: String(count("rent_started")) },
      ]} />

      <ToggleGroup type="single" value={filter} onValueChange={v => { if (typeof v === "string" && v) setFilter(v as Filter) }} className={cn(FILTER_TAB_GROUP_CLS, "w-fit")}>
        {(["all", "not_started", "on_track", "delayed", "rent_started"] as Filter[]).map(f => (
          <ToggleGroupItem key={f} value={f} size="sm" className={FILTER_TAB_ITEM_CLS}>{f === "all" ? "All" : STATUS_LABEL[f]} ({count(f)})</ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          data={{
            columns,
            rows: shown,
            getRowId: r => r.deal.id,
            initialSorting: [{ id: "tenant", desc: false }],
            pageSize: 25,
            pageSizeOptions: [10, 25, 50],
            emptyMessage: "No deals are ready for tenant coordination.",
            features: { globalFilter: false, rowSelection: false, columnFilters: false, columnOrdering: false },
          }}
          onRowClick={r => onOpenDeal(r.deal)}
          isRowClickable={() => true}
          getRowLabel={r => `Open ${r.deal.tenant}`}
        />
      </div>

      <StartTenantCoordinationDialog
        open={starting !== null}
        onOpenChange={o => { if (!o) setStarting(null) }}
        onStart={project => {
          if (starting) {
            setCoordinationProject(starting.id, project)
            toast.success("Tenant coordination started", { description: `${project.setting} for ${starting.tenant}.` })
          }
        }}
      />
    </div>
  )
}
