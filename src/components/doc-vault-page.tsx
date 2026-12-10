import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { DataTable, DataTableColumnHeader, DataTableRowActions, type ColumnDef } from "@/components/ui/data-table"
import { FilterBar, toggleFilterValue, clearFilterKey, FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS, type FilterDef } from "@/components/filter-chip"
import { TenantAvatar } from "@/components/tenant-avatar"
import { Download, Eye, FileText, Layers, Upload } from "lucide-react"

// Doc vault, modeled on the VTS app's document vault asset profile. The app groups documents
// into tenant folders and category folders. Here every document is a row in one table.

type Scope = "tenant" | "building"
type DocStatus = "expert_verified" | "processing" | "not_processed"

interface VaultDoc {
  id: string
  filename: string
  scope: Scope
  tenant?: string
  spaces?: string
  category: string
  status?: DocStatus
  uploaded: string // ISO date
  modified: string // ISO date
  uploadedBy: string
  size: string
}

const GROUP_BY = ["tenant", "category"] as const
const DEFAULT_ASSET = "VTS Tower Headquarters"
const TYPE_LABEL: Record<Scope, string> = { tenant: "Tenant", building: "Building" }
const STATUS_LABEL: Record<DocStatus, string> = { expert_verified: "Expert verified", processing: "Processing", not_processed: "Not processed" }
const STATUS_CLS: Record<DocStatus, string> = {
  expert_verified: "border-success/20 bg-success/10 text-success-text",
  processing: "border-warning/20 bg-warning/10 text-warning-text",
  not_processed: "border-border bg-muted text-muted-foreground",
}

const TENANT_CATEGORIES = ["Original lease", "Amendment", "Commencement letter", "Estoppel", "SNDA", "Insurance certificate", "Correspondence"]
const BUILDING_CATEGORIES = ["Floor plan", "Building rules", "Certificate of occupancy", "Rent roll", "Marketing material"]

const SEED: VaultDoc[] = [
  { id: "t1",  scope: "tenant", tenant: "Blackstone Group",      spaces: "Suites 1300, 1400", category: "Original lease",       status: "expert_verified", filename: "Blackstone Lease 2020.pdf",              uploaded: "2026-09-14", modified: "2026-09-14", uploadedBy: "Ryan Chen",      size: "4.2 MB" },
  { id: "t2",  scope: "tenant", tenant: "Blackstone Group",      spaces: "Suites 1300, 1400", category: "Amendment",            status: "expert_verified", filename: "Blackstone First Amendment.pdf",         uploaded: "2026-09-14", modified: "2026-09-14", uploadedBy: "Ryan Chen",      size: "1.1 MB" },
  { id: "t3",  scope: "tenant", tenant: "Blackstone Group",      spaces: "Suites 1300, 1400", category: "Estoppel",             status: "processing",      filename: "Blackstone Estoppel Certificate.pdf",     uploaded: "2026-11-21", modified: "2026-12-02", uploadedBy: "Jessica Lee",    size: "640 KB" },
  { id: "t4",  scope: "tenant", tenant: "Vantage Point Capital", spaces: "Suite 1200",        category: "Original lease",       status: "expert_verified", filename: "Vantage Point Lease.pdf",                 uploaded: "2026-08-02", modified: "2026-08-02", uploadedBy: "Derek Chan",     size: "3.8 MB" },
  { id: "t5",  scope: "tenant", tenant: "Vantage Point Capital", spaces: "Suite 1200",        category: "Commencement letter",  status: "expert_verified", filename: "Vantage Point Commencement Letter.pdf",   uploaded: "2026-08-02", modified: "2026-08-02", uploadedBy: "Derek Chan",     size: "210 KB" },
  { id: "t6",  scope: "tenant", tenant: "Amazon MGM Studios",    spaces: "Suites 1000, 1100", category: "Original lease",       status: "expert_verified", filename: "Amazon MGM Lease.pdf",                    uploaded: "2026-07-19", modified: "2026-07-19", uploadedBy: "Sandra Li",      size: "5.4 MB" },
  { id: "t7",  scope: "tenant", tenant: "Amazon MGM Studios",    spaces: "Suites 1000, 1100", category: "Amendment",            status: "expert_verified", filename: "Amazon MGM Second Amendment.pdf",         uploaded: "2026-10-03", modified: "2026-10-21", uploadedBy: "Sandra Li",      size: "1.6 MB" },
  { id: "t8",  scope: "tenant", tenant: "Amazon MGM Studios",    spaces: "Suites 1000, 1100", category: "Insurance certificate", status: "not_processed",  filename: "Amazon MGM COI 2026.pdf",                 uploaded: "2026-11-04", modified: "2026-11-04", uploadedBy: "Mark Torres",    size: "380 KB" },
  { id: "t9",  scope: "tenant", tenant: "Sullivan & Cromwell",   spaces: "Suite 0700",        category: "Original lease",       status: "expert_verified", filename: "Sullivan Cromwell Lease.pdf",             uploaded: "2026-06-11", modified: "2026-06-11", uploadedBy: "Luis Garcia",    size: "6.0 MB" },
  { id: "t10", scope: "tenant", tenant: "Sullivan & Cromwell",   spaces: "Suite 0700",        category: "SNDA",                 status: "processing",      filename: "Sullivan Cromwell SNDA.pdf",              uploaded: "2026-11-25", modified: "2026-12-04", uploadedBy: "Luis Garcia",    size: "520 KB" },
  { id: "t11", scope: "tenant", tenant: "Arthur & Brennan LLP",  spaces: "Suite 0400",        category: "Original lease",       status: "expert_verified", filename: "Arthur Brennan Lease.pdf",                uploaded: "2026-05-27", modified: "2026-05-27", uploadedBy: "Adam Chen",      size: "3.1 MB" },
  { id: "t12", scope: "tenant", tenant: "Arthur & Brennan LLP",  spaces: "Suite 0400",        category: "Correspondence",       status: "not_processed",   filename: "Renewal discussion emails.pdf",           uploaded: "2026-10-30", modified: "2026-10-30", uploadedBy: "Adam Chen",      size: "910 KB" },
  { id: "b1",  scope: "building", category: "Floor plan",              filename: "Typical floor plan 9 to 15.pdf",  uploaded: "2026-04-18", modified: "2026-04-18", uploadedBy: "Marcus Lee",  size: "2.3 MB" },
  { id: "b2",  scope: "building", category: "Building rules",          filename: "Rules and regulations 2026.pdf",  uploaded: "2026-03-02", modified: "2026-09-15", uploadedBy: "Dana Fox",    size: "780 KB" },
  { id: "b3",  scope: "building", category: "Certificate of occupancy", filename: "Certificate of occupancy.pdf",    uploaded: "2025-12-12", modified: "2025-12-12", uploadedBy: "Dana Fox",    size: "420 KB" },
  { id: "b4",  scope: "building", category: "Rent roll",               filename: "Rent roll November 2026.xlsx",    uploaded: "2026-11-28", modified: "2026-12-01", uploadedBy: "Sarah Chen",  size: "96 KB" },
  { id: "b5",  scope: "building", category: "Marketing material",      filename: "Leasing brochure.pdf",            uploaded: "2026-08-09", modified: "2026-08-09", uploadedBy: "Sarah Chen",  size: "8.7 MB" },
]

const fmtDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

function StatusBadge({ status }: { status?: DocStatus }) {
  if (!status) return <span className="text-sm text-muted-foreground">—</span>
  return <Badge variant="outline" className={cn("font-medium", STATUS_CLS[status])}>{STATUS_LABEL[status]}</Badge>
}

function FileName({ name }: { name: string }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="text-sm font-medium break-words whitespace-normal text-foreground">{name}</span>
    </div>
  )
}

// Only leases and their amendments are abstracted. A group row shows View when its documents all
// belong to one tenant and at least one of them is a lease or amendment.
const ABSTRACT_CATEGORIES = ["Original lease", "Amendment"]

function AbstractCell({ docs, onView }: { docs: VaultDoc[]; onView?: (tenant: string) => void }) {
  const tenant = docs[0]?.tenant
  const eligible = tenant && docs.every(d => d.tenant === tenant) && docs.some(d => ABSTRACT_CATEGORIES.includes(d.category))
  if (!eligible) return <span className="text-sm text-muted-foreground">—</span>
  return <div onClick={e => e.stopPropagation()}><Button variant="outline" size="sm" onClick={() => onView?.(tenant)}><Eye />View</Button></div>
}

const head = (title: string, justifyEnd = false): ColumnDef<VaultDoc, unknown>["header"] =>
  ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className={justifyEnd ? "justify-end" : undefined} enableColumnPinning enableGrouping />

// ─── Viewer sheet ─────────────────────────────────────────────────────────────

function DocViewer({ doc, onClose }: { doc: VaultDoc | null; onClose: () => void }) {
  const [shown, setShown] = React.useState<VaultDoc | null>(null)
  React.useEffect(() => { if (doc) setShown(doc) }, [doc])
  if (!shown) return null
  const rows = [
    shown.tenant ? { label: "Tenant", value: shown.tenant } : null,
    shown.spaces ? { label: "Spaces", value: shown.spaces } : null,
    { label: "Category", value: shown.category },
    { label: "Uploaded", value: fmtDate(shown.uploaded) },
    { label: "Modified", value: fmtDate(shown.modified) },
    { label: "Uploaded by", value: shown.uploadedBy },
    { label: "Size", value: shown.size },
  ].filter(Boolean) as { label: string; value: string }[]
  return (
    <Sheet open={doc !== null} onOpenChange={open => { if (!open) onClose() }}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="gap-1 border-b border-border/60 p-5 pr-12">
          <p className="eyebrow text-xs text-muted-foreground">{shown.scope === "tenant" ? "Tenant document" : "Building document"}</p>
          <SheetTitle className="break-words text-xl font-semibold">{shown.filename}</SheetTitle>
          <SheetDescription className="sr-only">Details for {shown.filename}</SheetDescription>
          {shown.status && <div className="mt-2"><StatusBadge status={shown.status} /></div>}
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          <Empty className="shrink-0 border border-dashed border-border">
            <EmptyHeader>
              <EmptyMedia variant="icon"><FileText /></EmptyMedia>
              <EmptyTitle>Preview not available</EmptyTitle>
              <EmptyDescription>Download the file to read it.</EmptyDescription>
            </EmptyHeader>
          </Empty>
          <dl className="flex shrink-0 flex-col divide-y divide-border/60 rounded-xl border border-border bg-card p-4">
            {rows.map(r => (
              <div key={r.label} className="flex items-baseline justify-between gap-4 py-2 first:pt-0 last:pb-0">
                <dt className="text-sm text-muted-foreground">{r.label}</dt>
                <dd className="text-right text-sm font-medium text-foreground">{r.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <SheetFooter className="flex-row justify-end border-t border-border/60 p-4">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button><Download className="h-3.5 w-3.5" />Download</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

// ─── Upload dialog ────────────────────────────────────────────────────────────

function UploadDialog({ open, onOpenChange, tenants, onUpload }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  tenants: string[]
  onUpload: (doc: VaultDoc) => void
}) {
  const [scope, setScope] = React.useState<Scope>("tenant")
  const [tenant, setTenant] = React.useState(tenants[0] ?? "")
  const [category, setCategory] = React.useState(TENANT_CATEGORIES[0])
  const [fileName, setFileName] = React.useState("")

  React.useEffect(() => { setCategory(scope === "tenant" ? TENANT_CATEGORIES[0] : BUILDING_CATEGORIES[0]) }, [scope])

  const reset = () => { setFileName(""); setScope("tenant") }
  const submit = () => {
    onUpload({
      id: `u${Date.now()}`, scope, category, filename: fileName,
      tenant: scope === "tenant" ? tenant : undefined,
      spaces: undefined,
      status: scope === "tenant" ? "processing" : undefined,
      uploaded: "2026-11-30", modified: "2026-11-30", uploadedBy: "You", size: "1.0 MB",
    })
    reset()
    onOpenChange(false)
  }

  const categories = (scope === "tenant" ? TENANT_CATEGORIES : BUILDING_CATEGORIES).map(c => ({ label: c, value: c }))
  const tenantItems = tenants.map(t => ({ label: t, value: t }))

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) reset(); onOpenChange(o) }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Upload document</DialogTitle>
          <DialogDescription>Add a document to this asset's vault.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <ToggleGroup type="single" value={scope} onValueChange={v => { if (typeof v === "string" && v) setScope(v as Scope) }} className={FILTER_TAB_GROUP_CLS}>
            <ToggleGroupItem value="tenant" size="sm" className={FILTER_TAB_ITEM_CLS}>Tenant document</ToggleGroupItem>
            <ToggleGroupItem value="building" size="sm" className={FILTER_TAB_ITEM_CLS}>Building document</ToggleGroupItem>
          </ToggleGroup>
          {scope === "tenant" && (
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground" htmlFor="vault-tenant">Tenant</label>
              <Select items={tenantItems} value={tenant} onValueChange={v => { if (v) setTenant(v as string) }}>
                <SelectTrigger id="vault-tenant" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{tenantItems.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="vault-category">Category</label>
            <Select items={categories} value={category} onValueChange={v => { if (v) setCategory(v as string) }}>
              <SelectTrigger id="vault-category" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{categories.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="vault-file">File</label>
            <Input id="vault-file" type="file" accept=".pdf,.doc,.docx,.xlsx" onChange={e => setFileName(e.target.files?.[0]?.name ?? "")} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!fileName} onClick={submit}><Upload className="h-3.5 w-3.5" />Upload</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function DocVaultPage({ className, assetName = DEFAULT_ASSET, onViewAbstract }: { className?: string; assetName?: string; onViewAbstract?: (tenant: string) => void }) {
  const [docs, setDocs] = React.useState<VaultDoc[]>(SEED)
  const [search, setSearch] = React.useState("")
  const [active, setActive] = React.useState<Record<string, string[]>>({})
  const [viewing, setViewing] = React.useState<VaultDoc | null>(null)
  const [uploadOpen, setUploadOpen] = React.useState(false)
  const [deleting, setDeleting] = React.useState<VaultDoc | null>(null)

  const tenantDocs = docs.filter(d => d.scope === "tenant")
  const tenants = React.useMemo(() => Array.from(new Set(tenantDocs.map(d => d.tenant!))).sort(), [tenantDocs])

  const filterDefs: FilterDef[] = [
    { key: "type", label: "Type", options: (Object.keys(TYPE_LABEL) as Scope[]).map(k => ({ label: TYPE_LABEL[k], value: k })) },
    { key: "tenant", label: "Tenant", options: tenants.map(t => ({ label: t, value: t })) },
    { key: "category", label: "Category", options: [...TENANT_CATEGORIES, ...BUILDING_CATEGORIES].map(c => ({ label: c, value: c })) },
    { key: "status", label: "Status", options: (Object.keys(STATUS_LABEL) as DocStatus[]).map(s => ({ label: STATUS_LABEL[s], value: s })) },
  ]

  const rows = React.useMemo(() => docs.filter(d =>
    (active.type?.length ? active.type.includes(d.scope) : true) &&
    (active.tenant?.length ? active.tenant.includes(d.tenant ?? "") : true) &&
    (active.category?.length ? active.category.includes(d.category) : true) &&
    (active.status?.length ? active.status.includes(d.status ?? "") : true) &&
    matchesSearch(d, search)
  ), [docs, active, search])

  const columns = React.useMemo<ColumnDef<VaultDoc, unknown>[]>(() => [
    { accessorKey: "tenant", aggregatedCell: () => null, header: head("Tenant"), cell: ({ row }) => row.original.tenant ? (
      <div className="flex items-center gap-2.5"><TenantAvatar name={row.original.tenant} /><span className="text-sm">{row.original.tenant}</span></div>
    ) : <span className="text-sm text-muted-foreground">—</span> },
    { accessorKey: "category", aggregatedCell: () => null, header: head("Category"), cell: ({ row }) => <span className="text-sm">{row.original.category}</span> },
    { accessorKey: "filename", aggregatedCell: () => null, size: 220, header: head("Document"), cell: ({ row }) => <FileName name={row.original.filename} /> },
    { id: "asset", aggregatedCell: () => null, accessorFn: () => assetName, header: head("Asset"), cell: () => <span className="text-sm">{assetName}</span> },
    { id: "space", aggregatedCell: () => null, accessorFn: d => d.spaces ?? "Whole building", header: head("Space"), cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.spaces ?? "Whole building"}</span> },
    { id: "type", aggregatedCell: () => null, accessorFn: d => TYPE_LABEL[d.scope], header: head("Type"), cell: ({ row }) => <Badge variant="outline" className="font-medium">{TYPE_LABEL[row.original.scope]}</Badge> },
    { accessorKey: "modified", aggregatedCell: () => null, header: head("Modified"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{fmtDate(row.original.modified)}</span> },
    { accessorKey: "status", aggregatedCell: () => null, header: head("Status"), cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { id: "abstract", enableSorting: false, meta: { label: "Abstract" }, header: head("Abstract"),
      cell: ({ row }) => <AbstractCell docs={[row.original]} onView={onViewAbstract} />,
      aggregatedCell: ({ row }) => <AbstractCell docs={row.getLeafRows().map(r => r.original)} onView={onViewAbstract} /> },
    { id: "actions", header: () => null, enableSorting: false, enableHiding: false, cell: ({ row }) => (
      <div className="flex justify-end">
        <DataTableRowActions row={row} actions={[
          { label: "View", onClick: r => setViewing(r.original) },
          { label: "Download", onClick: () => undefined },
          ...(row.original.scope === "building" ? [{ label: "Delete", variant: "destructive" as const, separator: true, onClick: (r: { original: VaultDoc }) => setDeleting(r.original) }] : []),
        ]} />
      </div>
    ) },
  ], [assetName, onViewAbstract])

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <FilterBar search={search} onSearchChange={setSearch}
          filters={filterDefs}
          active={active}
          onToggle={(k, v) => setActive(prev => toggleFilterValue(prev, k, v))}
          onClear={k => setActive(prev => clearFilterKey(prev, k))}
          onClearAll={() => setActive({})}
          visibleCount={4}
        />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Button onClick={() => setUploadOpen(true)}>
            <Upload className="h-3.5 w-3.5" />Upload
          </Button>
        </div>
      </div>

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          data={{ columns, rows, initialSorting: [{ id: "tenant", desc: false }], pageSize: 10, pageSizeOptions: [10, 25, 50], emptyMessage: "No documents match these filters.", features: { globalFilter: false, columnFilters: false, columnPinning: true, grouping: true } }}
          onRowClick={setViewing}
          toolbar={table => {
            const grouped = table.getState().grouping.join() === GROUP_BY.join()
            return (
              <Button variant="outline" aria-pressed={grouped} className={cn(grouped && "bg-accent")} onClick={() => table.setGrouping(grouped ? [] : [...GROUP_BY])}>
                <Layers />Group by tenant and category
              </Button>
            )
          }}
          getRowLabel={d => `Open ${d.filename}`}
        />
      </div>

      <DocViewer doc={viewing} onClose={() => setViewing(null)} />
      <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} tenants={tenants} onUpload={d => { setDocs(prev => [d, ...prev]) }} />

      <AlertDialog open={deleting !== null} onOpenChange={o => { if (!o) setDeleting(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this document?</AlertDialogTitle>
            <AlertDialogDescription>{deleting?.filename} will be removed from the building documents. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleting) setDocs(prev => prev.filter(d => d.id !== deleting.id)); setDeleting(null) }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
