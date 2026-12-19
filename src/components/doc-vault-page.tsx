import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { DataTable, DataTableColumnHeader, DataTableRowActions, type ColumnDef } from "@/components/ui/data-table"
import { FilterBar, toggleFilterValue, clearFilterKey, type FilterDef } from "@/components/filter-chip"
import { TenantAvatar } from "@/components/tenant-avatar"
import { DocStatusLabel, DocSetStatusLabel, DOC_STATUS_LABEL } from "@/components/doc-status-label"
import { Building2, CircleCheck, Eye, FileText, FolderOpen, Layers, Lock, Pencil, Plus, Search, ShieldCheck, Sparkles, Upload, Users, X } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@/components/ui/field"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { DocumentViewer } from "@/components/document-viewer"
import { leaseForTenant, type ViewerDoc, type ViewerDocStatus } from "@/lib/abstract-data"

// Doc vault, modeled on the VTS app's document vault asset profile. The app groups documents
// into tenant folders and category folders. Here every document is a row in one table.

type Scope = "tenant" | "building"
type DocStatus = ViewerDocStatus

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
const TYPE_LABEL: Record<Scope, string> = { tenant: "Tenant documents", building: "Building documents" }
export const TENANT_CATEGORIES = [
  "Master lease", "Amendment", "Commencement letter", "Commission agreement", "Construction work agreement", "Encumbrance notice",
  "Estoppel", "Exhibit", "License agreement", "Retail sales", "Security deposit / LOC", "SNDA", "Sublease", "Telecom antenna", "Other",
]
export const BUILDING_CATEGORIES = [
  "Brokerage agreement", "Building specs", "Financial model", "Floor plan", "Insurance", "Loan document",
  "Maintenance agreement", "Marketing document", "Rent roll", "Service agreement", "Other",
]
const ALL_CATEGORIES = Array.from(new Set([...TENANT_CATEGORIES, ...BUILDING_CATEGORIES]))

/** The master lease comes first, then the rest A to Z, like the VTS app. */
const categoryRank = (c: string) => (c === "Master lease" ? "" : c)
const sortCategory = (a: { original: VaultDoc }, b: { original: VaultDoc }) => categoryRank(a.original.category).localeCompare(categoryRank(b.original.category))

const SEED: VaultDoc[] = [
  { id: "t1",  scope: "tenant", tenant: "Blackstone Group",      spaces: "Suites 1300, 1400", category: "Master lease",       status: "expert_verified", filename: "Blackstone Lease 2020.pdf",              uploaded: "2026-09-14", modified: "2026-09-14", uploadedBy: "Ryan Chen",      size: "4.2 MB" },
  { id: "t2",  scope: "tenant", tenant: "Blackstone Group",      spaces: "Suites 1300, 1400", category: "Amendment",            status: "expert_verified", filename: "Blackstone First Amendment.pdf",         uploaded: "2026-09-14", modified: "2026-09-14", uploadedBy: "Ryan Chen",      size: "1.1 MB" },
  { id: "t3",  scope: "tenant", tenant: "Blackstone Group",      spaces: "Suites 1300, 1400", category: "Estoppel",             status: "processing",      filename: "Blackstone Estoppel Certificate.pdf",     uploaded: "2026-11-21", modified: "2026-12-02", uploadedBy: "Jessica Lee",    size: "640 KB" },
  { id: "t4",  scope: "tenant", tenant: "Vantage Point Capital", spaces: "Suite 1200",        category: "Master lease",       status: "expert_verified", filename: "Vantage Point Lease.pdf",                 uploaded: "2026-08-02", modified: "2026-08-02", uploadedBy: "Derek Chan",     size: "3.8 MB" },
  { id: "t5",  scope: "tenant", tenant: "Vantage Point Capital", spaces: "Suite 1200",        category: "Commencement letter",  status: "expert_verified", filename: "Vantage Point Commencement Letter.pdf",   uploaded: "2026-08-02", modified: "2026-08-02", uploadedBy: "Derek Chan",     size: "210 KB" },
  { id: "t6",  scope: "tenant", tenant: "Amazon MGM Studios",    spaces: "Suites 1000, 1100", category: "Master lease",       status: "expert_verified", filename: "Amazon MGM Lease.pdf",                    uploaded: "2026-07-19", modified: "2026-07-19", uploadedBy: "Sandra Li",      size: "5.4 MB" },
  { id: "t7",  scope: "tenant", tenant: "Amazon MGM Studios",    spaces: "Suites 1000, 1100", category: "Amendment",            status: "expert_verified", filename: "Amazon MGM Second Amendment.pdf",         uploaded: "2026-10-03", modified: "2026-10-21", uploadedBy: "Sandra Li",      size: "1.6 MB" },
  { id: "t8",  scope: "tenant", tenant: "Amazon MGM Studios",    spaces: "Suites 1000, 1100", category: "Other", status: "do_not_process",  filename: "Amazon MGM COI 2026.pdf",                 uploaded: "2026-11-04", modified: "2026-11-04", uploadedBy: "Mark Torres",    size: "380 KB" },
  { id: "t9",  scope: "tenant", tenant: "Sullivan & Cromwell",   spaces: "Suite 0700",        category: "Master lease",       status: "expert_verified", filename: "Sullivan Cromwell Lease.pdf",             uploaded: "2026-06-11", modified: "2026-06-11", uploadedBy: "Luis Garcia",    size: "6.0 MB" },
  { id: "t10", scope: "tenant", tenant: "Sullivan & Cromwell",   spaces: "Suite 0700",        category: "SNDA",                 status: "processing",      filename: "Sullivan Cromwell SNDA.pdf",              uploaded: "2026-11-25", modified: "2026-12-04", uploadedBy: "Luis Garcia",    size: "520 KB" },
  { id: "t11", scope: "tenant", tenant: "Arthur & Brennan LLP",  spaces: "Suite 0400",        category: "Master lease",       status: "expert_verified", filename: "Arthur Brennan Lease.pdf",                uploaded: "2026-05-27", modified: "2026-05-27", uploadedBy: "Adam Chen",      size: "3.1 MB" },
  { id: "t12", scope: "tenant", tenant: "Arthur & Brennan LLP",  spaces: "Suite 0400",        category: "Other",                status: "do_not_process",   filename: "Renewal discussion emails.pdf",           uploaded: "2026-10-30", modified: "2026-10-30", uploadedBy: "Adam Chen",      size: "910 KB" },
  { id: "t13", scope: "tenant", tenant: "Sullivan & Cromwell",   spaces: "Suite 0700",        category: "Exhibit",              status: "invalid",         filename: "Sullivan Cromwell Exhibit B scan.pdf", uploaded: "2026-10-02", modified: "2026-10-04", uploadedBy: "Dana Fox", size: "2.2 MB" },
  { id: "b1",  scope: "building", category: "Floor plan",              filename: "Typical floor plan 9 to 15.pdf",  uploaded: "2026-04-18", modified: "2026-04-18", uploadedBy: "Marcus Lee",  size: "2.3 MB" },
  { id: "b2",  scope: "building", category: "Building specs",          filename: "Rules and regulations 2026.pdf",  uploaded: "2026-03-02", modified: "2026-09-15", uploadedBy: "Dana Fox",    size: "780 KB" },
  { id: "b3",  scope: "building", category: "Other",                    filename: "Certificate of occupancy.pdf",    uploaded: "2025-12-12", modified: "2025-12-12", uploadedBy: "Dana Fox",    size: "420 KB" },
  { id: "b4",  scope: "building", category: "Rent roll",               filename: "Rent roll November 2026.xlsx",    uploaded: "2026-11-28", modified: "2026-12-01", uploadedBy: "Sarah Chen",  size: "96 KB" },
  { id: "b5",  scope: "building", category: "Marketing document",      filename: "Leasing brochure.pdf",            uploaded: "2026-08-09", modified: "2026-08-09", uploadedBy: "Sarah Chen",  size: "8.7 MB" },
]

const fmtDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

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
const ABSTRACT_CATEGORIES = ["Master lease", "Amendment"]

function AbstractCell({ docs, onView }: { docs: VaultDoc[]; onView?: (tenant: string) => void }) {
  const tenant = docs[0]?.tenant
  const eligible = tenant && docs.every(d => d.tenant === tenant) && docs.some(d => ABSTRACT_CATEGORIES.includes(d.category))
  if (!eligible) return <span className="text-sm text-muted-foreground">—</span>
  return <div onClick={e => e.stopPropagation()}><Button variant="outline" size="sm" onClick={() => onView?.(tenant)}><Eye />View abstract</Button></div>
}

const head = (title: string, justifyEnd = false): ColumnDef<VaultDoc, unknown>["header"] =>
  ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className={justifyEnd ? "justify-end" : undefined} enableColumnPinning enableGrouping />

// ─── Empty states ─────────────────────────────────────────────────────────────

const PLACEHOLDER = {
  no_documents: {
    heading: "Your lease data, organized and actionable.",
    description: "This asset doesn't have any documents yet. Upload your leases and we will extract and abstract the critical information for you.",
    items: [
      { icon: ShieldCheck, title: "Human-verified accuracy", description: "Every data point is cross-checked by our experts to ensure reliability" },
      { icon: FolderOpen, title: "Centralized document vault", description: "Keep every version and amendment in one secure, searchable location" },
      { icon: Sparkles, title: "Find answers in seconds", description: "Skip the manual search and query your data instantly" },
    ],
  },
  not_enabled: {
    heading: "Stop digging through PDFs for answers.",
    description: "Tired of searching through hundreds of pages for a single clause? Enable lease abstraction for this asset to turn messy documents into a searchable, structured database of dates, dollars, and obligations.",
    items: [
      { icon: Search, title: "Instant clause search", description: "Find specific language and terms without opening a single file" },
      { icon: ShieldCheck, title: "Verified source of truth", description: "Replace scattered PDFs with a single place to store your documents" },
      { icon: CircleCheck, title: "Accuracy at scale", description: "Ensure every date, dollar, and term is captured correctly" },
    ],
  },
} as const

function VaultPlaceholder({ type, onUpload }: { type: keyof typeof PLACEHOLDER; onUpload: () => void }) {
  const p = PLACEHOLDER[type]
  return (
    <div className={cardBase}>
      <Empty>
        <EmptyHeader>
          <EmptyTitle className="text-xl">{p.heading}</EmptyTitle>
          <EmptyDescription>{p.description}</EmptyDescription>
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
            ? <Button className="self-center" onClick={onUpload}><Upload />Upload documents</Button>
            : <Button className="self-center" render={<a href="about:blank" target="_blank" rel="noreferrer" />} nativeButton={false}>Contact your rep to enable this asset</Button>}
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
          <EmptyDescription>Building documents apply to the property as a whole and are not specific to any individual tenant or lease. They typically relate to the building's ownership, operations, physical specifications, or shared services, such as loan documents, maintenance and service agreements, and building specs and plans.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  )
}

// ─── Upload dialog ─────────────────────────────────────────────────────────────
// Three steps like the VTS app: scope, upload, review. A tenant upload can add up to three tenants.

const MAX_FILES = 5
const MAX_TENANTS = 3
const MAX_FILE_MB = 50

type UploadStep = "scope" | "upload" | "review"
interface UploadFile { id: string; name: string; size: number; category: string }
interface UploadEntry { tenant?: string; files: UploadFile[] }

const STEPS: { id: UploadStep; label: string }[] = [{ id: "scope", label: "Scope" }, { id: "upload", label: "Upload" }, { id: "review", label: "Review" }]
const SCOPES: { value: Scope; title: string; description: string; icon: typeof Users }[] = [
  { value: "tenant", title: "Tenant documents", description: "Leases, amendments, and tenant-specific agreements", icon: Users },
  { value: "building", title: "Building documents", description: "Insurance, permits, and whole-property contracts", icon: Building2 },
]
const REVIEW_NOTICE: Record<Scope, string> = {
  tenant: "VTS experts will extract details from tenant documents to create a verified abstraction. These documents will be available for the AI chat experience once uploaded.",
  building: "Building documents will not be abstracted by VTS and will not be available for the AI chat experience.",
}

const fmtSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

function FileDropzone({ files, categories, onAdd, onCategory, onRemove, onRemoveAll }: {
  files: UploadFile[]
  categories: string[]
  onAdd: (list: File[]) => void
  onCategory: (id: string, category: string) => void
  onRemove: (id: string) => void
  onRemoveAll: () => void
}) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = React.useState(false)
  const items = categories.map(c => ({ label: c, value: c }))
  return (
    <div className="flex flex-col gap-3">
      <input ref={inputRef} type="file" accept=".pdf,application/pdf" multiple className="hidden"
        onChange={e => { onAdd(Array.from(e.target.files ?? [])); e.target.value = "" }} />
      {files.length === 0 ? (
        <Empty
          className={cn("border border-dashed border-border", dragging && "border-primary bg-primary/5")}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={e => { e.preventDefault(); setDragging(false); onAdd(Array.from(e.dataTransfer.files)) }}
        >
          <EmptyHeader>
            <EmptyMedia variant="icon"><Upload /></EmptyMedia>
            <EmptyTitle>Drag and drop documents here, or</EmptyTitle>
            <EmptyDescription>PDF · Max {MAX_FILE_MB} MB · Up to {MAX_FILES} files</EmptyDescription>
          </EmptyHeader>
          <EmptyContent><Button variant="outline" onClick={() => inputRef.current?.click()}>Browse files</Button></EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">Select the relevant document type:</p>
          {files.map(f => (
            <Item key={f.id} variant="outline" size="sm">
              <ItemMedia variant="icon"><FileText /></ItemMedia>
              <ItemContent>
                <ItemTitle className="break-all">{f.name}</ItemTitle>
                <ItemDescription>{fmtSize(f.size)}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <Select items={items} value={f.category} onValueChange={v => { if (v) onCategory(f.id, v as string) }}>
                  <SelectTrigger className="w-52" aria-label={`Document type for ${f.name}`}><SelectValue /></SelectTrigger>
                  <SelectContent>{items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
                </Select>
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${f.name}`} onClick={() => onRemove(f.id)}><X /></Button>
              </ItemActions>
            </Item>
          ))}
          <div className="flex items-center justify-between">
            <Button variant="outline" size="sm" disabled={files.length >= MAX_FILES} onClick={() => inputRef.current?.click()}><Plus />Upload more files</Button>
            <Button variant="ghost" size="sm" onClick={onRemoveAll}>Remove all files</Button>
          </div>
        </div>
      )}
    </div>
  )
}

function UploadDialog({ open, onOpenChange, tenants, spacesOf, assetName, onUpload }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  tenants: string[]
  spacesOf: Record<string, string | undefined>
  assetName: string
  onUpload: (docs: VaultDoc[]) => void
}) {
  const [step, setStep] = React.useState<UploadStep>("scope")
  const [scope, setScope] = React.useState<Scope | null>(null)
  const [committed, setCommitted] = React.useState<UploadEntry[]>([])
  const [tenant, setTenant] = React.useState<string | null>(null)
  const [files, setFiles] = React.useState<UploadFile[]>([])

  const categories = scope === "building" ? BUILDING_CATEGORIES : TENANT_CATEGORIES
  const reset = () => { setStep("scope"); setScope(null); setCommitted([]); setTenant(null); setFiles([]) }
  const close = (o: boolean) => { if (!o) reset(); onOpenChange(o) }

  const addFiles = (list: File[]) => {
    const accepted: UploadFile[] = []
    const dropped: string[] = []
    for (const f of list) {
      if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") { toast.error(`${f.name} is not a supported file type.`); continue }
      if (f.size > MAX_FILE_MB * 1024 * 1024) { toast.error(`${f.name} is too large. Maximum size is ${MAX_FILE_MB} MB.`); continue }
      if (files.length + accepted.length >= MAX_FILES) { dropped.push(f.name); continue }
      accepted.push({ id: `${Date.now()}-${f.name}-${accepted.length}`, name: f.name, size: f.size, category: categories[0] })
    }
    if (dropped.length) toast.error(`You can upload up to ${MAX_FILES} files only. The following ${plural(dropped.length, "file")} were not added: ${dropped.join(", ")}`)
    if (accepted.length) setFiles(prev => [...prev, ...accepted])
  }

  const activeReady = scope === "building" ? files.length > 0 : Boolean(tenant) && files.length > 0
  const entries: UploadEntry[] = activeReady ? [...committed, { tenant: tenant ?? undefined, files }] : committed
  const tenantsLeft = tenants.filter(t => !committed.some(c => c.tenant === t))
  const canAddTenant = scope === "tenant" && activeReady && committed.length + 1 < MAX_TENANTS && tenantsLeft.length > 1

  const addAnotherTenant = () => { setCommitted(prev => [...prev, { tenant: tenant!, files }]); setTenant(null); setFiles([]) }
  const editEntry = (i: number) => {
    if (activeReady) { toast.error("Finish or clear the current tenant before editing another tenant."); return }
    const e = entries[i]
    setCommitted(prev => prev.filter((_, j) => j !== i)); setTenant(e.tenant ?? null); setFiles(e.files); setStep("upload")
  }

  const submit = () => {
    if (!scope) return
    const docs: VaultDoc[] = entries.flatMap(e => e.files.map((f, i) => ({
      id: `u${Date.now()}-${e.tenant ?? "b"}-${i}-${f.id}`, scope, category: f.category, filename: f.name,
      tenant: scope === "tenant" ? e.tenant : undefined,
      spaces: e.tenant ? spacesOf[e.tenant] : undefined,
      status: scope === "tenant" ? ("processing" as const) : undefined,
      uploaded: "2026-11-30", modified: "2026-11-30", uploadedBy: "You", size: fmtSize(f.size),
    })))
    onUpload(docs)
    const summary = scope === "tenant"
      ? entries.map(e => `${plural(e.files.length, "document")} for ${e.tenant}`).join(", ")
      : plural(docs.length, "document")
    toast(`You've successfully uploaded ${summary}.`)
    close(false)
  }

  const title = scope === "tenant" ? "Upload tenant documents" : scope === "building" ? "Upload building documents" : "Upload tenant or building documents"
  const stepIndex = STEPS.findIndex(s => s.id === step)

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Step {stepIndex + 1} of {STEPS.length}: {STEPS[stepIndex].label}</DialogDescription>
        </DialogHeader>

        <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto">
          <Item variant="muted" size="sm">
            <ItemMedia variant="icon"><Building2 /></ItemMedia>
            <ItemContent>
              <ItemDescription>Asset</ItemDescription>
              <ItemTitle>{assetName}</ItemTitle>
            </ItemContent>
            {step === "review" && scope && <ItemActions><Badge variant="secondary">{scope === "tenant" ? "Tenant docs" : "Building docs"}</Badge></ItemActions>}
          </Item>

          {step === "scope" && (
            <div className="flex flex-col gap-3">
              <div>
                <h3 className="text-sm font-medium">What are you uploading?</h3>
                <p className="text-sm text-muted-foreground">Choose the type of documents you're adding to this property.</p>
              </div>
              <RadioGroup value={scope ?? ""} onValueChange={v => { setScope(v as Scope); setFiles([]); setTenant(null); setCommitted([]) }} className="grid grid-cols-2 gap-3">
                {SCOPES.map(o => (
                  <FieldLabel key={o.value} htmlFor={`scope-${o.value}`}>
                    <Field orientation="horizontal">
                      <FieldContent>
                        <o.icon className="mb-1 h-5 w-5 text-muted-foreground" />
                        <FieldTitle>{o.title}</FieldTitle>
                        <FieldDescription>{o.description}</FieldDescription>
                      </FieldContent>
                      <RadioGroupItem value={o.value} id={`scope-${o.value}`} />
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
            </div>
          )}

          {step === "upload" && scope && (
            <div className="flex flex-col gap-4">
              {scope === "tenant" && committed.length > 0 && (
                <div className="flex flex-col gap-2">
                  <p className="text-sm font-medium">Added tenants</p>
                  {committed.map((c, i) => (
                    <Item key={c.tenant} variant="outline" size="sm">
                      <ItemMedia><TenantAvatar name={c.tenant!} /></ItemMedia>
                      <ItemContent><ItemTitle>{c.tenant}</ItemTitle><ItemDescription>{plural(c.files.length, "doc")}</ItemDescription></ItemContent>
                      <ItemActions><Button variant="ghost" size="sm" onClick={() => editEntry(i)}><Pencil />Edit</Button></ItemActions>
                    </Item>
                  ))}
                </div>
              )}
              {scope === "tenant" && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium" htmlFor="vault-tenant">{committed.length === 0 ? "Select a tenant" : "Add another tenant"}</label>
                  <Select items={tenantsLeft.map(t => ({ label: t, value: t }))} value={tenant} onValueChange={v => { if (v) setTenant(v as string) }}>
                    <SelectTrigger id="vault-tenant" className="w-full"><SelectValue placeholder="Select a tenant" /></SelectTrigger>
                    <SelectContent>{tenantsLeft.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              )}
              {scope === "tenant" && !tenant ? (
                <Alert><Users /><AlertDescription>Select a tenant above to start uploading their documents.</AlertDescription></Alert>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <p className="text-sm font-medium">{scope === "tenant" ? `Documents for ${tenant}` : "Building documents"}</p>
                  <FileDropzone files={files} categories={categories} onAdd={addFiles}
                    onCategory={(id, category) => setFiles(prev => prev.map(f => f.id === id ? { ...f, category } : f))}
                    onRemove={id => setFiles(prev => prev.filter(f => f.id !== id))}
                    onRemoveAll={() => setFiles([])} />
                </div>
              )}
              {canAddTenant && <Button variant="outline" className="self-start" onClick={addAnotherTenant}><Plus />Add another tenant</Button>}
            </div>
          )}

          {step === "review" && scope && (
            <div className="flex flex-col gap-3">
              <p className="text-sm font-medium">
                {scope === "tenant"
                  ? `Upload summary: ${plural(entries.length, "tenant")}`
                  : `Upload summary: ${plural(entries[0]?.files.length ?? 0, "document")}`}
              </p>
              {entries.map((e, i) => (
                <div key={e.tenant ?? "building"} className="flex flex-col gap-2">
                  {scope === "tenant" && (
                    <Item variant="outline" size="sm">
                      <ItemMedia><TenantAvatar name={e.tenant!} /></ItemMedia>
                      <ItemContent><ItemTitle>{e.tenant}</ItemTitle><ItemDescription>{plural(e.files.length, "document")}</ItemDescription></ItemContent>
                      <ItemActions><Button variant="ghost" size="sm" onClick={() => editEntry(i)}><Pencil />Edit</Button></ItemActions>
                    </Item>
                  )}
                  {e.files.map(f => (
                    <Item key={f.id} variant="muted" size="sm">
                      <ItemMedia variant="icon"><FileText /></ItemMedia>
                      <ItemContent><ItemTitle className="break-all">{f.name}</ItemTitle><ItemDescription>{f.category} · {fmtSize(f.size)}</ItemDescription></ItemContent>
                    </Item>
                  ))}
                </div>
              ))}
              <Alert><Sparkles /><AlertDescription>{REVIEW_NOTICE[scope]}</AlertDescription></Alert>
            </div>
          )}
        </div>

        <DialogFooter>
          {step === "scope" && (
            <>
              <Button variant="ghost" onClick={() => close(false)}>Cancel</Button>
              <Button disabled={!scope} onClick={() => setStep("upload")}>Continue</Button>
            </>
          )}
          {step === "upload" && (
            <>
              <Button variant="outline" onClick={() => setStep("scope")}>Back</Button>
              <Button disabled={entries.length === 0} onClick={() => setStep("review")}>Review</Button>
            </>
          )}
          {step === "review" && (
            <>
              <Button variant="outline" onClick={() => setStep("upload")}>Back</Button>
              <Button onClick={submit}><Upload />{scope === "tenant" ? "Upload to start" : "Upload"}</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function DocVaultPage({ className, assetName = DEFAULT_ASSET, enabled = true, onViewAbstract }: { className?: string; assetName?: string; /** False when lease abstraction is not turned on for the asset. */ enabled?: boolean; onViewAbstract?: (tenant: string) => void }) {
  const [docs, setDocs] = React.useState<VaultDoc[]>(SEED)
  const [search, setSearch] = React.useState("")
  const [active, setActive] = React.useState<Record<string, string[]>>({})
  const [viewing, setViewing] = React.useState<VaultDoc | null>(null)
  const [uploadOpen, setUploadOpen] = React.useState(false)
  const [grouping, setGrouping] = React.useState<string[]>([])
  const [deleting, setDeleting] = React.useState<VaultDoc | null>(null)

  const tenantDocs = docs.filter(d => d.scope === "tenant")
  const tenants = React.useMemo(() => Array.from(new Set(tenantDocs.map(d => d.tenant!))).sort(), [tenantDocs])

  const filterDefs: FilterDef[] = [
    { key: "type", label: "Type", options: (Object.keys(TYPE_LABEL) as Scope[]).map(k => ({ label: `${TYPE_LABEL[k]} (${docs.filter(d => d.scope === k).length})`, value: k })) },
    { key: "tenant", label: "Tenant", options: tenants.map(t => ({ label: t, value: t })) },
    { key: "category", label: "Document type", options: ALL_CATEGORIES.map(c => ({ label: c, value: c })) },
    { key: "status", label: "Status", options: (Object.keys(DOC_STATUS_LABEL) as DocStatus[]).map(s => ({ label: DOC_STATUS_LABEL[s], value: s })) },
  ]

  const rows = React.useMemo(() => docs.filter(d =>
    (active.type?.length ? active.type.includes(d.scope) : true) &&
    (active.tenant?.length ? active.tenant.includes(d.tenant ?? "") : true) &&
    (active.category?.length ? active.category.includes(d.category) : true) &&
    (active.status?.length ? active.status.includes(d.status ?? "") : true) &&
    matchesSearch(d, search)
  ), [docs, active, search])

  const spacesOf = React.useMemo(() => Object.fromEntries(tenantDocs.map(d => [d.tenant!, d.spaces])), [tenantDocs])
  const searching = search.trim().length > 0
  // Searching groups the table by tenant and document type; clearing the search ungroups it.
  React.useEffect(() => { setGrouping(searching ? [...GROUP_BY] : []) }, [searching])
  const buildingOnly = active.type?.length === 1 && active.type[0] === "building"
  const placeholder = !enabled ? <VaultPlaceholder type="not_enabled" onUpload={() => setUploadOpen(true)} />
    : docs.length === 0 ? <VaultPlaceholder type="no_documents" onUpload={() => setUploadOpen(true)} />
    : buildingOnly && !searching && !docs.some(d => d.scope === "building") ? <BuildingDocumentsEmpty />
    : null

  // The viewer opens on the clicked document with its siblings in the selector: the tenant's documents for a
  // tenant document, the building's documents for a building document.
  const [lastViewed, setLastViewed] = React.useState<VaultDoc | null>(null)
  React.useEffect(() => { if (viewing) setLastViewed(viewing) }, [viewing])
  const viewerSource = viewing ?? lastViewed
  const viewerLease = viewerSource?.tenant ? leaseForTenant(viewerSource.tenant, assetName) : undefined
  const viewerDocs = React.useMemo<ViewerDoc[]>(() => viewerSource
    ? docs.filter(d => (viewerSource.scope === "tenant" ? d.tenant === viewerSource.tenant : d.scope === "building"))
        .map(d => ({ id: d.id, filename: d.filename, category: d.category, status: d.status, uploaded: d.uploaded, scope: d.scope }))
    : [], [docs, viewerSource])

  const columns = React.useMemo<ColumnDef<VaultDoc, unknown>[]>(() => [
    { accessorKey: "tenant", aggregatedCell: () => null, sortingFn: (a, b) => (a.original.tenant ?? "").localeCompare(b.original.tenant ?? "") || sortCategory(a, b), header: head("Tenant"), cell: ({ row }) => row.original.tenant ? (
      <div className="flex items-center gap-2.5"><TenantAvatar name={row.original.tenant} /><span className="text-sm">{row.original.tenant}</span></div>
    ) : <span className="text-sm text-muted-foreground">—</span> },
    { accessorKey: "category", aggregatedCell: () => null, sortingFn: (a, b) => sortCategory(a, b), header: head("Document type"), cell: ({ row }) => <span className="text-sm">{row.original.category}</span> },
    { accessorKey: "filename", aggregatedCell: () => null, size: 220, header: head("Document"), cell: ({ row }) => <FileName name={row.original.filename} /> },
    { id: "asset", aggregatedCell: () => null, accessorFn: () => assetName, header: head("Asset"), cell: () => <span className="text-sm">{assetName}</span> },
    { id: "space", aggregatedCell: () => null, accessorFn: d => d.spaces ?? "Whole building", header: head("Space"), cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.spaces ?? "Whole building"}</span> },
    { id: "type", aggregatedCell: () => null, accessorFn: d => TYPE_LABEL[d.scope], header: head("Type"), cell: ({ row }) => <Badge variant="outline" className="font-medium">{row.original.scope === "tenant" ? "Tenant" : "Building"}</Badge> },
    { accessorKey: "modified", aggregatedCell: () => null, header: head("Modified"), cell: ({ row }) => <span className="whitespace-nowrap text-sm">{fmtDate(row.original.modified)}</span> },
    { accessorKey: "status", header: head("Status"), cell: ({ row }) => <DocStatusLabel status={row.original.status} />,
      // A tenant row shows the status of its whole document set; category rows and building documents show none.
      aggregatedCell: ({ row }) => {
        const leaves = row.getLeafRows().map(r => r.original)
        return row.depth === 0 && leaves.length > 0 && leaves.every(d => d.scope === "tenant") ? <DocSetStatusLabel docs={leaves} /> : null
      } },
    { id: "abstract", enableSorting: false, meta: { label: "Abstract" }, header: () => null,
      cell: ({ row }) => <AbstractCell docs={[row.original]} onView={onViewAbstract} />,
      aggregatedCell: ({ row }) => <AbstractCell docs={row.getLeafRows().map(r => r.original)} onView={onViewAbstract} /> },
    { id: "actions", header: () => null, enableSorting: false, enableHiding: false, cell: ({ row }) => (
      <div className="flex justify-end">
        <DataTableRowActions row={row} actions={[
          { label: "View document", onClick: r => setViewing(r.original) },
          { label: "Download", onClick: () => undefined },
          ...(row.original.scope === "building" ? [{ label: "Delete", variant: "destructive" as const, separator: true, onClick: (r: { original: VaultDoc }) => setDeleting(r.original) }] : []),
        ]} />
      </div>
    ) },
  ], [assetName, onViewAbstract])

  const grouped = grouping.join() === GROUP_BY.join()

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
          <Button variant="outline" aria-pressed={grouped} className={cn(grouped && "bg-accent")} onClick={() => setGrouping(grouped ? [] : [...GROUP_BY])}>
            <Layers />Group by tenant and document type
          </Button>
          <Button onClick={() => setUploadOpen(true)}>
            <Upload className="h-3.5 w-3.5" />Upload
          </Button>
        </div>
      </div>

      {placeholder ?? <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          // Searching groups the table by tenant and category and opens every folder, like the VTS app.
          key={searching ? "searching" : "browsing"}
          data={{ columns, rows, initialSorting: [{ id: "tenant", desc: false }], state: { grouping }, initialState: searching ? { expanded: true } : undefined, pageSize: 10, pageSizeOptions: [10, 25, 100], emptyMessage: searching ? "No documents match your search." : "No documents match these filters.", features: { globalFilter: false, columnFilters: false, columnPinning: true, grouping: true } }}
          onRowClick={setViewing}
          onStateChange={st => setGrouping(st.grouping)}
          getRowLabel={d => `Open ${d.filename}`}
        />
      </div>}

      <DocumentViewer
        open={viewing !== null}
        onOpenChange={o => { if (!o) setViewing(null) }}
        lease={viewerLease}
        assetName={assetName}
        docs={viewerDocs}
        initialDocId={viewing?.id}
        onViewAbstract={onViewAbstract ? l => { setViewing(null); onViewAbstract(l.tenant) } : undefined}
      />
      <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} tenants={tenants} spacesOf={spacesOf} assetName={assetName} onUpload={added => setDocs(prev => [...added, ...prev])} />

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
