import { usePageChat, type ChatCommand } from "@/contexts/chat-pattern"
import { usePageAnswer } from "@/api/assistant"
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
import {
  BUILDING_CATEGORY_OPTIONS, NOTIFICATIONS, SCOPE_LABEL, TENANT_CATEGORY_OPTIONS, SEARCH_DEBOUNCE_MS,
  categoryLabel, docCountText, docFilename, docSpaces, formatDocDate,
  nextInitialLoadState, profileGate, prototypeBody,
  spaceNamesText, deleteConfirmText, type FilterKey, type FilterOption, type InitialLoadState, type TenantGroupMeta, type VaultAsset, type VaultDoc,
} from "@/data/doc-vault"
import { CAPABILITIES } from "@/api/capabilities"
import {
  SHELL_NAME_TO_VAULT_ID, toViewerDocs, useDeleteDocument, useDocVaultProfile, useDocVaultScope, useDownloadDocument, useVaultTenantLease, useViewAbstractResolver,
  type DocVaultFilters, type ViewAbstractTarget,
} from "@/api/doc-vault"

// Doc vault, modeled on the VTS app's document vault. With several assets it lists them in office parks;
// with one asset it shows that asset's profile, where every document is a row in one table.
// Data comes from the hooks in src/api/doc-vault (mock store or the real API, depending on the mode).

const GROUP_BY = ["tenant", "category"] as const
const DEFAULT_ASSET = "VTS Tower Headquarters"
const CONTACT_URL = "https://www.vts.com/contact-us"
const TYPE_LABEL = SCOPE_LABEL
const NO_DOCS: VaultDoc[] = []
const NO_GROUPS: TenantGroupMeta[] = []
const NO_OPTIONS: FilterOption[] = []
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

/** Called with the tenant and the resolved target (abstract id and lease) so the shell can open the abstract without a lookup. */
type ViewAbstractHandler = (tenant: string, target?: ViewAbstractTarget) => void

const Dash = () => <span className="text-sm text-muted-foreground">-</span>

// A group row shows View abstract when its documents all belong to one tenant. The button is enabled when
// any of them has an abstract. A single document row shows it only when that document has an abstract.
function AbstractCell({ docs, group, onView }: { docs: VaultDoc[]; group?: boolean; onView?: ViewAbstractHandler }) {
  const resolveAbstract = useViewAbstractResolver()
  const tenant = docs[0]?.tenant
  if (!tenant || !docs.every(d => d.tenant === tenant)) return <Dash />
  const target = resolveAbstract(docs)
  if (!target && !group) return <Dash />
  return <div onClick={e => e.stopPropagation()}><Button variant="outline" size="sm" disabled={!target} onClick={() => target && onView?.(target.tenant, target)}><Eye />View abstract</Button></div>
}

const head = (title: string, justifyEnd = false): ColumnDef<VaultDoc, unknown>["header"] =>
  ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className={justifyEnd ? "justify-end" : undefined} enableColumnPinning enableGrouping />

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

type DocVaultChatCommand = { kind: "filter"; key: "status" | "type"; value: string } | { kind: "group" } | { kind: "clear" }
const DOC_VAULT_SUGGESTIONS = [
  { label: "How many documents are still processing?", prompt: "How many documents are still processing?" },
  { label: "Which tenants have no abstract yet?", prompt: "Which tenants have no abstract yet?" },
  { label: "What was uploaded most recently?", prompt: "What was uploaded most recently?" },
]
const DOC_VAULT_COMMANDS: ChatCommand[] = [
  { label: "How many documents are still processing?", reply: "", ask: "How many documents are still processing?" },
  { label: "Which tenants have no abstract yet?", reply: "", ask: "Which tenants have no abstract yet?" },
  { label: "What was uploaded most recently?", reply: "", ask: "What was uploaded most recently?" },
  { label: "Show documents still processing", reply: "The table now shows documents that are still processing.", cmd: { kind: "filter", key: "status", value: "processing" } satisfies DocVaultChatCommand },
  { label: "Show out of scope documents", reply: "The table now shows out of scope documents.", cmd: { kind: "filter", key: "status", value: "do_not_process" } satisfies DocVaultChatCommand },
  { label: "Show building documents", reply: "The table now shows building documents.", cmd: { kind: "filter", key: "type", value: "building" } satisfies DocVaultChatCommand },
  { label: "Group by tenant", reply: "The table is grouped by tenant and document type.", cmd: { kind: "group" } satisfies DocVaultChatCommand },
  { label: "Clear all filters", reply: "All filters are cleared.", cmd: { kind: "clear" } satisfies DocVaultChatCommand },
]

interface AssetProfileProps {
  asset: VaultAsset
  displayName: string
  /** Property ids whose documents the table lists. Empty when the asset is missing or not enabled. */
  propertyIds: string[]
  /** True for the all assets table. */
  aggregate?: boolean
  assetsLoaded: boolean
  enabled: boolean
  outOfScopeFlag: boolean
  tenantId?: number
  onViewAbstract?: ViewAbstractHandler
  onBackToList?: () => void
  /** Asset titles by asset id. When given, the table lists the documents of several assets and shows each one's asset. */
  assetTitles?: Record<string, string>
}

function AssetProfile({ asset, displayName, propertyIds, aggregate, assetsLoaded, enabled, outOfScopeFlag, tenantId, onViewAbstract, onBackToList, assetTitles }: AssetProfileProps) {
  const [search, setSearch] = React.useState("")
  const [query, setQuery] = React.useState("")
  const [active, setActive] = React.useState<Record<string, string[]>>({ type: ["tenant"] })
  // Data: the hook returns final rows (search and filters applied) plus the unfiltered documents for the gates.
  const profileQuery = useDocVaultProfile(propertyIds, { keywords: query, ...active } as DocVaultFilters, { aggregate })
  const profile = profileQuery.data
  const docs = profile?.docs ?? NO_DOCS
  const groups: TenantGroupMeta[] = profile?.groups ?? NO_GROUPS
  // The deep link groups the table by tenant and opens the linked tenant.
  const deepGroup = React.useMemo(() => (tenantId != null ? groups.find(g => g.tenantId === tenantId) : undefined), [groups, tenantId])
  const [viewing, setViewing] = React.useState<VaultDoc | null>(null)
  const [uploadOpen, setUploadOpen] = React.useState(false)
  const [grouping, setGrouping] = React.useState<string[]>([])
  // The data loads after mount, so the deep link groups the table once the linked tenant arrives.
  const deepApplied = React.useRef(false)
  React.useEffect(() => { if (deepGroup && !deepApplied.current) { deepApplied.current = true; setGrouping([...GROUP_BY]) } }, [deepGroup])
  const [deleting, setDeleting] = React.useState<VaultDoc | null>(null)

  // The header chat knows this page: quick actions that change the table, and answers from the same data.
  const answer = usePageAnswer({ page: "doc-vault", propertyIds })
  usePageChat({
    label: "Doc vault",
    suggestions: DOC_VAULT_SUGGESTIONS,
    commandSuggestions: DOC_VAULT_COMMANDS,
    onCommand: cmd => {
      const c = cmd as DocVaultChatCommand
      if (c.kind === "filter") setActive(prev => ({ ...prev, [c.key]: [c.value] }))
      else if (c.kind === "group") setGrouping([...GROUP_BY])
      else setActive({})
    },
    answer,
  })
  // The deep link keeps every tenant in the list and opens only the linked tenant; categories stay closed.
  const deepExpanded = React.useMemo<Record<string, boolean> | undefined>(() => (deepGroup ? Object.fromEntries(groups.filter(g => g.tenantId === tenantId).map(g => [`tenant:${g.id}`, true])) : undefined), [deepGroup, groups, tenantId])
  // No data and no error yet counts as loading, so the gap between the asset list and the first fetch never reads as empty.
  const loading = profileQuery.isLoading || (propertyIds.length > 0 && !profile && !profileQuery.error)
  const failed = Boolean(profileQuery.error) && !profile
  // A query that is loading or failed has no result yet, so it counts as zero documents.
  const loadedCount = loading || failed ? 0 : docs.length
  // Until the asset list has loaded the property ids are unknown, so that gap is loading too, never an empty vault.
  const initLoading = loading || !assetsLoaded
  const [initialLoad, setInitialLoad] = React.useState<InitialLoadState>(() => nextInitialLoadState("pending", { isLoading: initLoading, hasError: failed, totalCount: loadedCount }))
  React.useEffect(() => { setInitialLoad(prev => nextInitialLoadState(prev, { isLoading: initLoading, hasError: failed, totalCount: loadedCount })) }, [initLoading, failed, loadedCount])

  // The query follows the typed search after a short pause, like the VTS app.
  React.useEffect(() => {
    if (search === query) return
    const t = window.setTimeout(() => setQuery(search), SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(t)
  }, [search, query])

  const searching = query.trim().length > 0
  const filterDefs: FilterDef[] = [
    { key: "type", label: "Type" },
    { key: "tenant", label: "Tenant" },
    { key: "category", label: "Document type" },
    { key: "status", label: "Status" },
  ].map(d => ({ ...d, options: profile?.filterOptions[d.key as FilterKey] ?? NO_OPTIONS }))
  const rows = profile?.rows ?? NO_DOCS

  // Searching groups the table by tenant and document type; clearing the search ungroups it.
  const firstRun = React.useRef(true)
  React.useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return }
    setGrouping(searching ? [...GROUP_BY] : [])
  }, [searching])

  const gate = profileGate({ assetsLoaded, asset: { docVaultEnabled: enabled }, initialLoadState: initialLoad, isLoading: loading, hasError: failed, totalCount: docs.length, hasSearch: searching })
  const body = gate === "working"
    ? prototypeBody({ enabled: true, totalDocs: docs.length, typeFilter: active.type, searching, buildingDocs: profile?.buildingDocs.length ?? 0 })
    : null
  const canUpload = asset.docVaultCanUpload && enabled && !assetTitles

  // The viewer opens on the clicked document with its siblings in the selector: the tenant's documents for a
  // tenant document, the building's documents for a building document.
  const [lastViewed, setLastViewed] = React.useState<VaultDoc | null>(null)
  React.useEffect(() => { if (viewing) setLastViewed(viewing) }, [viewing])
  const viewerSource = viewing ?? lastViewed
  const viewerLease = useVaultTenantLease(viewerSource?.tenant, viewerSource ? assetTitles?.[viewerSource.assetId] ?? displayName : undefined)
  const resolveAbstract = useViewAbstractResolver()
  const viewerDocs = React.useMemo(() => (viewerSource ? toViewerDocs(viewerSource, docs) : []), [docs, viewerSource])

  const { mutate: downloadDoc } = useDownloadDocument()
  const download = React.useCallback(async (d: VaultDoc) => {
    const res = await downloadDoc(d)
    if (!res.ok) toast.error(res.error.message)
  }, [downloadDoc])
  const { mutate: deleteDoc } = useDeleteDocument()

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
    ...(CAPABILITIES.documentSpaces ? [{ id: "space", aggregatedCell: () => null, accessorFn: (d: VaultDoc) => docSpaces(d), header: head("Space"), cell: ({ row }: { row: { original: VaultDoc } }) => <span className="text-sm text-muted-foreground">{docSpaces(row.original)}</span> }] : []),
    { id: "type", aggregatedCell: () => null, accessorFn: d => TYPE_LABEL[d.scope], header: head("Type"), cell: ({ row }) => <Badge variant="outline" className="font-medium">{row.original.scope === "tenant" ? "Tenant" : "Building"}</Badge> },
    // The live API only has the upload date, so without a modified date the column is "Uploaded".
    { id: "uploaded", accessorFn: d => d.uploaded ?? "", aggregatedCell: () => null, header: head(CAPABILITIES.documentModified ? "Modified" : "Uploaded"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{formatDocDate(row.original.uploaded)}</span> },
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

  const confirmDelete = async () => {
    if (!deleting) return
    const doc = deleting
    setDeleting(null)
    const res = await deleteDoc(doc)
    if (res.ok) toast(NOTIFICATIONS.deleteSuccess)
    else toast.error(res.error.message)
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
        onViewAbstract={onViewAbstract ? l => { setViewing(null); onViewAbstract(l.tenant, resolveAbstract(docs.filter(d => d.tenant === l.tenant), assetTitles?.[viewerSource?.assetId ?? ""] ?? displayName)) } : undefined}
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
  onViewAbstract?: ViewAbstractHandler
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
  // With zero or several assets selected the page shows the same documents table, across those assets.
  const multi = view === "list"
  const scope = useDocVaultScope({ assetName, view, propertyIds, enabled })
  const { asset, found } = scope

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <AssetProfile
        key={asset.id}
        asset={asset}
        displayName={multi ? "All assets" : !found ? "Asset profile" : !SHELL_NAME_TO_VAULT_ID[assetName] ? (asset.labelOne || asset.labelOneFallback) : assetName}
        propertyIds={scope.propertyIds}
        aggregate={multi}
        assetsLoaded={scope.assetsLoaded}
        enabled={multi ? enabled : enabled && asset.docVaultEnabled}
        outOfScopeFlag={outOfScopeFlag}
        tenantId={tenantId}
        onViewAbstract={onViewAbstract}
        assetTitles={multi ? scope.assetTitles : undefined}
      />
    </div>
  )
}
