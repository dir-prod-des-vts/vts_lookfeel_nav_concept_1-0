import * as React from "react"
import { DocVaultUploadDialog } from "@/components/doc-upload/doc-vault-upload-dialog"
import { cn, cardBase } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { DataTable, DataTableColumnHeader, DataTableRowActions, type ColumnDef } from "@/components/ui/data-table"
import { FilterBar, toggleFilterValue, clearFilterKey, type FilterDef } from "@/components/filter-chip"
import { TenantAvatar } from "@/components/tenant-avatar"
import { PageBreadcrumb } from "@/components/page-breadcrumb"
import { DocSetStatusPill, DocStatusPill } from "@/components/doc-vault/status-cells"
import { CircleCheck, Eye, FileText, FolderOpen, Layers, Lock, Search, ShieldCheck, Sparkles, Upload } from "lucide-react"
import { toast } from "sonner"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { ErrorState } from "@/components/ui/error-state"
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import { DocumentViewer } from "@/components/document-viewer"
import { leaseForVaultTenant, type ViewerDoc } from "@/lib/abstract-data"
import {
  ALL_CATEGORIES, BUILDING_CATEGORY_OPTIONS, NOTIFICATIONS, SCOPE_LABEL, TENANT_CATEGORY_OPTIONS, SEARCH_DEBOUNCE_MS,
  categoryLabel, deleteDocument, docCountText, docFilename, docSpaces, formatDocDate, getSnapshot,
  mostRecentAbstractDoc, nextInitialLoadState, profileGate, prototypeBody, requestDownload, searchDocs,
  selectAsset, selectAssetDocs, selectAssetRows, selectTenantGroups, subscribe, viewerDocsFor,
  assetTitle, spaceNamesText, deleteConfirmText, DOCUMENT_STATUSES, DOCUMENT_STATUS_LABEL, type DocScope, type InitialLoadState, type TenantGroupMeta, type VaultAsset, type VaultDoc,
} from "@/data/doc-vault"

// Doc vault, modeled on the VTS app's document vault. With several assets it lists them in office parks;
// with one asset it shows that asset's profile, where every document is a row in one table.
// Data comes from the in-memory store in src/data/doc-vault.ts.

type Scope = DocScope

const GROUP_BY = ["tenant", "category"] as const
const DEFAULT_ASSET = "VTS Tower Headquarters"
const CONTACT_URL = "https://www.vts.com/contact-us"
/** App asset names that differ from the vault labels, so the shell asset still finds its vault asset. */
const SHELL_NAME_TO_VAULT_ID: Record<string, string> = { "One Peachtree Center": "peachtree", "Two Union Square": "union-square" }
const TYPE_LABEL = SCOPE_LABEL
export const TENANT_CATEGORIES = TENANT_CATEGORY_OPTIONS
export const BUILDING_CATEGORIES = BUILDING_CATEGORY_OPTIONS

/** The master lease comes first, then the rest A to Z, like the VTS app. */
const categoryRank = (c: string) => (c === "Master lease" ? "" : c)
const sortCategory = (a: { original: VaultDoc }, b: { original: VaultDoc }) => categoryRank(a.original.category).localeCompare(categoryRank(b.original.category))

function FileName({ name }: { name: string }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5" title={name}>
      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="text-sm font-medium break-words whitespace-normal text-foreground">{name}</span>
    </div>
  )
}

/** Only real document rows; with two grouping levels getLeafRows also returns the category group rows. */
const leafDocs = (row: { getLeafRows: () => { original: VaultDoc; getIsGrouped: () => boolean }[] }) => row.getLeafRows().filter(r => !r.getIsGrouped()).map(r => r.original)

const Dash = () => <span className="text-sm text-muted-foreground">-</span>

// A group row shows View abstract when its documents all belong to one tenant. The button is enabled when
// any of them has an abstract. A single document row shows it only when that document has an abstract.
function AbstractCell({ docs, group, onView }: { docs: VaultDoc[]; group?: boolean; onView?: (tenant: string) => void }) {
  const tenant = docs[0]?.tenant
  if (!tenant || !docs.every(d => d.tenant === tenant)) return <Dash />
  const hasAbstract = Boolean(mostRecentAbstractDoc(docs)) && Boolean(leaseForVaultTenant(tenant))
  if (!hasAbstract && !group) return <Dash />
  return <div onClick={e => e.stopPropagation()}><Button variant="outline" size="sm" disabled={!hasAbstract} onClick={() => onView?.(tenant)}><Eye />View abstract</Button></div>
}

const head = (title: string, justifyEnd = false): ColumnDef<VaultDoc, unknown>["header"] =>
  ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className={justifyEnd ? "justify-end" : undefined} enableColumnPinning enableGrouping />

/** Mock download: builds a small text file with a Blob, since no real files exist. */
function downloadMock(filename: string) {
  const url = URL.createObjectURL(new Blob([`Mock copy of ${filename}`], { type: "text/plain" }))
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.rel = "noopener noreferrer"
  a.click()
  URL.revokeObjectURL(url)
}

// ─── Empty states ─────────────────────────────────────────────────────────────

const PLACEHOLDER = {
  no_documents: {
    heading: "Your lease data, organized and actionable.",
    description: { prefix: "This asset ", bold: "doesn't have any documents yet.", suffix: " Upload your leases and we will extract and abstract the critical information for you." },
    items: [
      { icon: ShieldCheck, title: "Human-verified accuracy", description: "Every data point is cross-checked by our experts to ensure reliability" },
      { icon: FolderOpen, title: "Centralized document vault", description: "Keep every version and amendment in one secure, searchable location" },
      { icon: Sparkles, title: "Find answers in seconds", description: "Skip the manual search and query your data instantly" },
    ],
  },
  not_enabled: {
    heading: "Stop digging through PDFs for answers.",
    description: { prefix: "Tired of searching through hundreds of pages for a single clause? ", bold: "Enable lease abstraction", suffix: " for this asset to turn messy documents into a searchable, structured database of dates, dollars, and obligations." },
    items: [
      { icon: Search, title: "Instant clause search", description: "Find specific language and terms without opening a single file" },
      { icon: ShieldCheck, title: "Verified source of truth", description: "Replace scattered PDFs with a single place to store your documents" },
      { icon: CircleCheck, title: "Accuracy at scale", description: "Ensure every date, dollar, and term is captured correctly" },
    ],
  },
} as const

function VaultPlaceholder({ type, canUpload = true, onUpload }: { type: keyof typeof PLACEHOLDER; /** The upload button shows only when the asset allows uploads. */ canUpload?: boolean; onUpload: () => void }) {
  const p = PLACEHOLDER[type]
  return (
    <div className={cardBase}>
      <Empty>
        <EmptyHeader>
          <EmptyTitle className="text-xl">{p.heading}</EmptyTitle>
          <EmptyDescription>{p.description.prefix}<strong className="font-semibold text-foreground">{p.description.bold}</strong>{p.description.suffix}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="max-w-xl items-stretch">
          {p.items.map(i => (
            <Item key={i.title} className="text-left">
              <ItemMedia variant="icon"><i.icon /></ItemMedia>
              <ItemContent>
                <ItemTitle>{i.title}</ItemTitle>
                <ItemDescription>{i.description}</ItemDescription>
              </ItemContent>
            </Item>
          ))}
          {type === "no_documents"
            ? canUpload && <Button className="self-center" onClick={onUpload}><Upload />Upload documents</Button>
            : <Button className="self-center" render={<a href={CONTACT_URL} target="_blank" rel="noopener noreferrer" />} nativeButton={false}>Contact your rep to enable this asset</Button>}
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><Lock className="h-3 w-3" />All documents are encrypted and stored securely</p>
        </EmptyContent>
      </Empty>
    </div>
  )
}

function BuildingDocumentsEmpty() {
  return (
    <div className={cardBase}>
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon"><FileText /></EmptyMedia>
          <EmptyTitle>You currently have no building documents uploaded</EmptyTitle>
          <EmptyDescription>Note: Building documents are documents that apply to the property as a whole and are not specific to any individual tenant or lease. These typically relate to the building's ownership, operations, physical specifications, or shared services such as loan documents, maintenance & service agreements, building specs & plans</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  )
}

// ─── Asset profile ────────────────────────────────────────────────────────────

interface AssetProfileProps {
  asset: VaultAsset
  displayName: string
  docs: VaultDoc[]
  groups: TenantGroupMeta[]
  assetsLoaded: boolean
  enabled: boolean
  outOfScopeFlag: boolean
  tenantId?: number
  onViewAbstract?: (tenant: string) => void
  onBackToList?: () => void
  /** Asset titles by asset id. When given, the table lists the documents of several assets and shows each one's asset. */
  assetTitles?: Record<string, string>
}

function AssetProfile({ asset, displayName, docs, groups, assetsLoaded, enabled, outOfScopeFlag, tenantId, onViewAbstract, onBackToList, assetTitles }: AssetProfileProps) {
  // The deep link groups the table by tenant and opens the linked tenant.
  const deepGroup = React.useMemo(() => (tenantId != null ? groups.find(g => g.tenantId === tenantId) : undefined), [groups, tenantId])
  const [search, setSearch] = React.useState("")
  const [query, setQuery] = React.useState("")
  const [active, setActive] = React.useState<Record<string, string[]>>({ type: ["tenant"] })
  const [viewing, setViewing] = React.useState<VaultDoc | null>(null)
  const [uploadOpen, setUploadOpen] = React.useState(false)
  const [grouping, setGrouping] = React.useState<string[]>(() => (deepGroup ? [...GROUP_BY] : []))
  const [deleting, setDeleting] = React.useState<VaultDoc | null>(null)
  // The deep link keeps every tenant in the list and opens only the linked tenant; categories stay closed.
  const deepExpanded = React.useMemo<Record<string, boolean> | undefined>(() => (deepGroup ? Object.fromEntries(groups.filter(g => g.tenantId === tenantId).map(g => [`tenant:${g.id}`, true])) : undefined), [deepGroup, groups, tenantId])
  const loading = asset.profileLoad === "loading"
  const failed = asset.profileLoad === "error"
  // A query that is loading or failed has no result yet, so it counts as zero documents.
  const loadedCount = loading || failed ? 0 : docs.length
  const [initialLoad, setInitialLoad] = React.useState<InitialLoadState>(() => nextInitialLoadState("pending", { isLoading: loading, hasError: failed, totalCount: loadedCount }))
  React.useEffect(() => { setInitialLoad(prev => nextInitialLoadState(prev, { isLoading: loading, hasError: failed, totalCount: loadedCount })) }, [loading, failed, loadedCount])

  // The query follows the typed search after a short pause, like the VTS app.
  React.useEffect(() => {
    if (search === query) return
    const t = window.setTimeout(() => setQuery(search), SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(t)
  }, [search, query])

  const searching = query.trim().length > 0
  const searched = React.useMemo(() => searchDocs(docs, query), [docs, query])
  const tenants = React.useMemo(() => Array.from(new Set(docs.filter(d => d.scope === "tenant").map(d => d.tenant!))).sort((a, b) => a.localeCompare(b)), [docs])
  const categories = React.useMemo(() => Array.from(new Set<string>([...ALL_CATEGORIES, ...docs.map(d => d.category).filter(Boolean)])), [docs])

  const filterDefs: FilterDef[] = [
    { key: "type", label: "Type", options: (Object.keys(TYPE_LABEL) as Scope[]).map(k => ({ label: `${TYPE_LABEL[k]} (${searched.filter(d => d.scope === k).length})`, value: k })) },
    { key: "tenant", label: "Tenant", options: tenants.map(t => ({ label: t, value: t })) },
    { key: "category", label: "Document type", options: categories.map(c => ({ label: c, value: c })) },
    { key: "status", label: "Status", options: DOCUMENT_STATUSES.map(s => ({ label: DOCUMENT_STATUS_LABEL[s], value: s })) },
  ]

  const rows = React.useMemo(() => searched.filter(d =>
    (active.type?.length ? active.type.includes(d.scope) : true) &&
    (active.tenant?.length ? active.tenant.includes(d.tenant ?? "") : true) &&
    (active.category?.length ? active.category.includes(d.category) : true) &&
    (active.status?.length ? active.status.includes(d.status ?? "") : true)
  ), [searched, active])

  // Searching groups the table by tenant and document type; clearing the search ungroups it.
  const firstRun = React.useRef(true)
  React.useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return }
    setGrouping(searching ? [...GROUP_BY] : [])
  }, [searching])

  const gate = profileGate({ assetsLoaded, asset: { docVaultEnabled: enabled }, initialLoadState: initialLoad, isLoading: loading, hasError: failed, totalCount: docs.length, hasSearch: searching })
  const body = gate === "working"
    ? prototypeBody({ enabled: true, totalDocs: docs.length, typeFilter: active.type, searching, buildingDocs: docs.filter(d => d.scope === "building").length })
    : null
  const canUpload = asset.docVaultCanUpload && enabled && !assetTitles

  // The viewer opens on the clicked document with its siblings in the selector: the tenant's documents for a
  // tenant document, the building's documents for a building document.
  const [lastViewed, setLastViewed] = React.useState<VaultDoc | null>(null)
  React.useEffect(() => { if (viewing) setLastViewed(viewing) }, [viewing])
  const viewerSource = viewing ?? lastViewed
  const viewerLease = viewerSource?.tenant ? leaseForVaultTenant(viewerSource.tenant, assetTitles?.[viewerSource.assetId] ?? displayName) : undefined
  const viewerDocs = React.useMemo<ViewerDoc[]>(() => viewerSource
    ? viewerDocsFor(viewerSource, docs).map(d => ({ id: d.id, filename: docFilename(d), category: categoryLabel(d), status: d.status, uploaded: d.uploaded ?? "", scope: d.scope }))
    : [], [docs, viewerSource])

  const download = React.useCallback((d: VaultDoc) => {
    const res = requestDownload(d.id)
    if (res.ok) downloadMock(res.value.filename)
    else toast.error(res.error)
  }, [])

  const columns = React.useMemo<ColumnDef<VaultDoc, unknown>[]>(() => [
    { id: "tenant", accessorFn: d => d.groupId ?? d.tenant ?? "", aggregatedCell: () => null, sortingFn: (a, b) => (a.original.tenant ?? "").localeCompare(b.original.tenant ?? "") || (!a.original.tenant && !b.original.tenant ? (b.original.uploaded ?? "").localeCompare(a.original.uploaded ?? "") : 0) || sortCategory(a, b), header: head("Tenant"), cell: ({ row }) => {
      const d = row.original
      if (!d.tenant) return <Dash />
      if (row.getIsGrouped()) {
        // A tenant group header carries the spaces and the document count.
        const leaves = leafDocs(row)
        const meta = groups.find(g => g.id === d.groupId)
        const subtitle = [meta ? spaceNamesText(meta.spaceNames) : d.spaces, docCountText(leaves.length)].filter(Boolean).join(" \u00b7 ")
        return (
          <div className="flex items-center gap-2.5 text-left">
            <TenantAvatar name={d.tenant} />
            <div className="flex min-w-0 flex-col"><span className="text-sm">{d.tenant}</span><span className="text-xs font-normal text-muted-foreground">{subtitle}</span></div>
          </div>
        )
      }
      return <div className="flex items-center gap-2.5"><TenantAvatar name={d.tenant} /><span className="text-sm">{d.tenant}</span></div>
    } },
    { accessorKey: "category", aggregatedCell: () => null, sortingFn: (a, b) => sortCategory(a, b), header: head("Document type"), cell: ({ row }) => <span className="text-sm">{categoryLabel(row.original)}</span> },
    { accessorKey: "filename", aggregatedCell: () => null, size: 220, header: head("Document"), cell: ({ row }) => <FileName name={docFilename(row.original)} /> },
    { id: "asset", aggregatedCell: () => null, accessorFn: d => assetTitles?.[d.assetId] ?? displayName, header: head("Asset"), cell: ({ row }) => <span className="text-sm">{assetTitles?.[row.original.assetId] ?? displayName}</span> },
    { id: "space", aggregatedCell: () => null, accessorFn: d => docSpaces(d), header: head("Space"), cell: ({ row }) => <span className="text-sm text-muted-foreground">{docSpaces(row.original)}</span> },
    { id: "type", aggregatedCell: () => null, accessorFn: d => TYPE_LABEL[d.scope], header: head("Type"), cell: ({ row }) => <Badge variant="outline" className="font-medium">{row.original.scope === "tenant" ? "Tenant" : "Building"}</Badge> },
    { id: "uploaded", accessorFn: d => d.uploaded ?? "", aggregatedCell: () => null, header: head("Modified"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{formatDocDate(row.original.uploaded)}</span> },
    { accessorKey: "status", header: head("Status"), cell: ({ row }) => <DocStatusPill doc={row.original} outOfScopeFlag={outOfScopeFlag} />,
      // A tenant row shows the status of its whole document set; category rows and building documents show none.
      aggregatedCell: ({ row }) => {
        const leaves = leafDocs(row)
        return row.depth === 0 && leaves.length > 0 && leaves.every(d => d.scope === "tenant") ? <DocSetStatusPill docs={leaves} /> : null
      } },
    { id: "abstract", enableSorting: false, meta: { label: "Abstract" }, header: () => null,
      cell: ({ row }) => <AbstractCell docs={[row.original]} onView={onViewAbstract} />,
      aggregatedCell: ({ row }) => (row.depth === 0 ? <AbstractCell docs={leafDocs(row)} group onView={onViewAbstract} /> : null) },
    { id: "actions", header: () => null, enableSorting: false, enableHiding: false, cell: ({ row }) => {
      const d = row.original
      // View and Download need a public id. Only building documents can be deleted.
      const actions = [
        ...(d.publicId ? [{ label: "View", onClick: (r: { original: VaultDoc }) => setViewing(r.original) }, { label: "Download", onClick: (r: { original: VaultDoc }) => download(r.original) }] : []),
        ...(d.scope === "building" ? [{ label: "Delete", variant: "destructive" as const, separator: Boolean(d.publicId), onClick: (r: { original: VaultDoc }) => setDeleting(r.original) }] : []),
      ]
      return actions.length === 0 ? null : <div className="flex justify-end"><DataTableRowActions row={row} actions={actions} /></div>
    } },
  ], [displayName, assetTitles, groups, onViewAbstract, outOfScopeFlag, download])

  const grouped = grouping.join() === GROUP_BY.join()

  const confirmDelete = () => {
    if (!deleting) return
    const res = deleteDocument(deleting.id)
    if (res.ok) toast(NOTIFICATIONS.deleteSuccess)
    else toast.error(res.error)
    setDeleting(null)
  }

  return (
    <div className="flex flex-col gap-4">
      {onBackToList && <PageBreadcrumb crumbs={[{ label: "Doc vault", onClick: onBackToList }, { label: displayName }]} />}
      {gate === "working" && <div className="flex flex-wrap items-center gap-2">
        <FilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search documents or tenants..."
          filters={filterDefs}
          active={active}
          onToggle={(k, v) => setActive(prev => toggleFilterValue(prev, k, v))}
          onClear={k => setActive(prev => clearFilterKey(prev, k))}
          onClearAll={() => setActive({})}
          visibleCount={4}
        />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button variant="outline" aria-pressed={grouped} className={cn(grouped && "bg-accent")} onClick={() => setGrouping(grouped ? [] : [...GROUP_BY])}>
            <Layers />Group by tenant and document type
          </Button>
          {canUpload && (
            <Button onClick={() => setUploadOpen(true)}>
              <Upload className="h-3.5 w-3.5" />Upload documents
            </Button>
          )}
        </div>
      </div>}

      {gate === "assets_loading" || gate === "pending" ? <div className={cn(cardBase, "flex justify-center py-20")}><Spinner className="size-8" /></div>
        : gate === "load_error" ? <div className={cardBase}><ErrorState title="Failed to load documents" description="Please try again." /></div>
        : gate === "not_enabled" ? <VaultPlaceholder type="not_enabled" canUpload={false} onUpload={() => setUploadOpen(true)} />
        : gate === "no_documents" ? <VaultPlaceholder type="no_documents" canUpload={canUpload} onUpload={() => setUploadOpen(true)} />
        : body === "building_empty" || (body === "no_documents" && active.type?.length === 1 && active.type[0] === "building") ? <BuildingDocumentsEmpty />
        : <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          // Searching groups the table by tenant and category and opens every folder, like the VTS app.
          key={searching ? "searching" : "browsing"}
          data={{ columns, rows, getRowId: d => d.id, initialSorting: [{ id: "tenant", desc: false }], state: { grouping }, initialState: searching ? { expanded: true } : deepExpanded ? { expanded: deepExpanded } : undefined, pageSize: 10, pageSizeOptions: [10, 25, 100], emptyMessage: searching ? "No documents match your search." : docs.length === 0 ? "No documents" : "No documents match these filters.", refreshing: search !== query, features: { globalFilter: false, columnFilters: false, columnPinning: true, grouping: true } }}
          onRowClick={setViewing}
          isRowClickable={d => d.publicId !== null}
          onStateChange={st => setGrouping(st.grouping)}
          getRowLabel={d => `Open ${docFilename(d)}`}
        />
      </div>}

      <DocumentViewer
        open={viewing !== null}
        onOpenChange={o => { if (!o) setViewing(null) }}
        lease={viewerLease}
        assetName={displayName}
        tenantName={viewing?.tenant}
        docs={viewerDocs}
        initialDocId={viewing?.id}
        onViewAbstract={onViewAbstract ? l => { setViewing(null); onViewAbstract(l.tenant) } : undefined}
      />
      <DocVaultUploadDialog open={uploadOpen} onOpenChange={setUploadOpen} assetId={asset.id} assetName={displayName} />

      <AlertDialog open={deleting !== null} onOpenChange={o => { if (!o) setDeleting(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete document?</AlertDialogTitle>
            <AlertDialogDescription>{deleteConfirmText(deleting ? docFilename(deleting) : null)}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export interface DocVaultPageProps {
  className?: string
  /** The asset whose profile opens first. */
  assetName?: string
  /** False when lease abstraction is not turned on for the asset. */
  enabled?: boolean
  onViewAbstract?: (tenant: string) => void
  /** Which view opens first. Defaults to the profile. Use "list" when zero or several assets are selected. */
  view?: "list" | "profile"
  /** The global asset filter: limits the asset list to these asset ids. */
  propertyIds?: string[]
  /** Deep link: opens the profile with this tenant id grouped and expanded, like the legacy tenant query. */
  tenantId?: number
  /** Called when an asset row is chosen in the list, so the shell can follow. */
  onSelectAsset?: (assetId: string) => void
  /** Out of scope override for sublease, commission and other documents that have no or processing status. */
  outOfScopeFlag?: boolean
}

export function DocVaultPage({ className, assetName = DEFAULT_ASSET, enabled = true, onViewAbstract, view = "profile", propertyIds, tenantId, outOfScopeFlag = true }: DocVaultPageProps) {
  const snap = React.useSyncExternalStore(subscribe, getSnapshot)
  // With zero or several assets selected the page shows the same documents table, across those assets.
  const multi = view === "list"

  const rows = React.useMemo(() => selectAssetRows(snap), [snap])
  const scoped = React.useMemo(() => rows.filter(a => !propertyIds || propertyIds.includes(a.id)), [rows, propertyIds])
  const shellAsset = selectAsset(snap, SHELL_NAME_TO_VAULT_ID[assetName] ?? assetName)
  const found = shellAsset
  // An asset that is not in the vault store has the vault turned off: it shows the not enabled placeholder, never another asset's documents.
  const single = found ?? ({ id: assetName, itemId: "", labelOne: null, labelOneFallback: "Asset profile", labelTwo: null, cityName: "", collectionId: "", collectionLabel: null, docVaultEnabled: false, docVaultCanUpload: false, profileLoad: "ready" } as VaultAsset)
  const asset = multi ? ({ ...single, id: "all-assets", docVaultEnabled: true, docVaultCanUpload: false, profileLoad: "ready" } as VaultAsset) : single

  // A tenant document without a category belongs to the Other folder; only building documents show a dash.
  const withCategory = (list: VaultDoc[]) => list.map(d => (d.scope === "tenant" && !d.category ? { ...d, category: "Other" } : d))
  const docs = React.useMemo(
    () => withCategory(multi ? scoped.flatMap(a => selectAssetDocs(snap, a.id) as VaultDoc[]) : (selectAssetDocs(snap, single.id) as VaultDoc[])),
    [snap, multi, scoped, single.id],
  )
  const groups = React.useMemo(() => {
    const ofAsset = (id: string) => selectTenantGroups(snap, id, docs.filter(d => d.assetId === id)).map(({ documents: _documents, ...g }) => g) as TenantGroupMeta[]
    return multi ? scoped.flatMap(a => ofAsset(a.id)) : ofAsset(single.id)
  }, [snap, multi, scoped, single.id, docs])
  const assetTitleById = React.useMemo(() => Object.fromEntries(scoped.map(a => [a.id, assetTitle(a)])), [scoped])

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <AssetProfile
        key={asset.id}
        asset={asset}
        displayName={multi ? "All assets" : !found ? "Asset profile" : !SHELL_NAME_TO_VAULT_ID[assetName] ? assetTitle(found) : assetName}
        docs={docs}
        groups={groups}
        assetsLoaded={snap.listLoad !== "loading"}
        enabled={multi ? enabled : enabled && asset.docVaultEnabled}
        outOfScopeFlag={outOfScopeFlag}
        tenantId={tenantId}
        onViewAbstract={onViewAbstract}
        assetTitles={multi ? assetTitleById : undefined}
      />
    </div>
  )
}
