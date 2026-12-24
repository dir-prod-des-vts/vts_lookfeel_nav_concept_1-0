import { LEASES, type Lease } from "@/components/leases-page"
import {
  buildAbstract, docPages, docsForLease, isAbstracted, leaseForVaultTenant,
  type AbstractField as LegacyField, type Citation as LegacyCitation, type ViewerDoc,
} from "@/lib/abstract-data"
import { documentTypeLabel, documentTypeSlug, getSnapshot, selectCurrentUser, subscribe as subscribeStore, TODAY } from "@/data/abstraction"
import type { WireAbstract, WireCitation, WireDocumentText, WireEntity, WireField, WireHistoryEntry, WireTenantDocument } from "./wire"
import type { AbstractUploadFile, ViewerDocRef } from "./ui-model"

// MOCK ONLY. Builds the wire shapes of wire.ts from the in-memory sample data (lib/abstract-data and the abstraction
// store). Nothing outside src/api/abstract imports this file. The sample abstract is a flat tree of invented
// categories, so this file is the only place that knows about it: it re-expresses it as the real v2 entity graph.

// ─── Resolving a lease ────────────────────────────────────────────────────────

export interface MockRef { abstractId?: string | null; leaseId?: string | null; tenantName?: string | null; assetName?: string | null }
export interface MockResolved { lease: Lease; abstractId: string; canUpload: boolean }

const LEASE_PREFIX = "lease-"

/** The abstract id of a lease: the one on its tasks in the store, else a stand in. */
function abstractIdForLease(leaseId: string): string {
  const snap = getSnapshot()
  const set = snap.docSets.find(d => d.leaseId === leaseId)
  return (set ? snap.tasks.find(t => t.docSetId === set.id && t.abstractId)?.abstractId : null) ?? `${LEASE_PREFIX}${leaseId}`
}

/** Finds the lease behind a lease id, an abstract id, or a doc vault tenant name. */
export function resolveMock(ref: MockRef): MockResolved | undefined {
  const snap = getSnapshot()
  let lease: Lease | undefined
  if (ref.leaseId) lease = LEASES.find(l => l.id === ref.leaseId)
  if (!lease && ref.abstractId) {
    const id = ref.abstractId
    if (id.startsWith(LEASE_PREFIX)) lease = LEASES.find(l => l.id === id.slice(LEASE_PREFIX.length))
    if (!lease) {
      const task = snap.tasks.find(t => t.abstractId === id)
      const leaseId = task ? snap.docSets.find(d => d.id === task.docSetId)?.leaseId : null
      lease = LEASES.find(l => l.id === leaseId)
    }
    // A lease id is also accepted where an abstract id is expected.
    if (!lease) lease = LEASES.find(l => l.id === id)
  }
  if (!lease && ref.tenantName) lease = leaseForVaultTenant(ref.tenantName, ref.assetName ?? undefined)
  if (!lease) return undefined
  const abstractId = ref.abstractId && !LEASES.some(l => l.id === ref.abstractId) ? ref.abstractId : abstractIdForLease(lease.id)
  const profile = snap.profiles[abstractId]
  return { lease, abstractId, canUpload: (profile?.canUpload ?? true) && selectCurrentUser(snap).role !== "viewer" }
}

// ─── Uploads (session scoped) ─────────────────────────────────────────────────

interface MockUpload { n: number; filename: string; category: string; uploaded: string }
const uploads = new Map<string, MockUpload[]>()
const modifiedOverride = new Map<string, string>()

export function addMockUploads(leaseId: string, files: AbstractUploadFile[]): number {
  const list = uploads.get(leaseId) ?? []
  files.forEach((f, i) => list.push({ n: list.length + i + 1, filename: f.filename, category: documentTypeLabel(f.category), uploaded: TODAY }))
  // Renumber so ids stay unique after several batches.
  uploads.set(leaseId, list.map((u, i) => ({ ...u, n: i + 1 })))
  modifiedOverride.set(leaseId, TODAY)
  listeners.forEach(l => l())
  return files.length
}

// ─── Change notifications ─────────────────────────────────────────────────────

const listeners = new Set<() => void>()

/**
 * Lets a mock backed query refetch when the sample data changes: an upload, a feature flag, the signed in user or an
 * abstract profile. Armed failures (simulateFailure) are deliberately not a change, or an armed error would refetch away.
 */
export function subscribeMock(cb: () => void): () => void {
  const pick = () => { const s = getSnapshot(); return [s.flags, s.profiles, s.users, s.currentUserId] as const }
  let last = pick()
  listeners.add(cb)
  const off = subscribeStore(() => { const next = pick(); const changed = next.some((v, i) => v !== last[i]); last = next; if (changed) cb() })
  return () => { listeners.delete(cb); off() }
}

// ─── Documents ────────────────────────────────────────────────────────────────

const leaseNo = (lease: Lease) => Number(lease.id.replace(/\D/g, "") || 0)
const docNo = (lease: Lease, k: number) => leaseNo(lease) * 100 + k
const UPLOAD_OFFSET = 50

interface MockDoc { wire: WireTenantDocument; legacy: ViewerDoc }

function mockDocs(lease: Lease, abstractId: string): MockDoc[] {
  const base = docsForLease(lease).map(d => {
    const k = Number(d.id.split("-d")[1])
    const abstracted = isAbstracted(d) && d.status === "expert_verified"
    return { wire: { id: docNo(lease, k), public_id: `pub-${lease.id}-d${k}`, filename: d.filename, category: documentTypeSlug(d.category), status: d.status ?? null, uploaded_date: d.uploaded, abstract_id: abstracted ? abstractId : null, lease_document_date: d.uploaded }, legacy: d }
  })
  const extra = (uploads.get(lease.id) ?? []).map(u => ({
    wire: { id: docNo(lease, UPLOAD_OFFSET + u.n), public_id: `pub-${lease.id}-u${u.n}`, filename: u.filename, category: documentTypeSlug(u.category), status: "processing", uploaded_date: u.uploaded, abstract_id: null, lease_document_date: null } satisfies WireTenantDocument,
    legacy: { id: `${lease.id}-u${u.n}`, filename: u.filename, category: u.category, status: "processing" as const, uploaded: u.uploaded, scope: "tenant" as const },
  }))
  return [...base, ...extra]
}

// ─── Citations ────────────────────────────────────────────────────────────────

const BOX = { left: 0.08, width: 0.84, height: 0.1, firstTop: 0.06, step: 0.12 }

/** A citation of the sample data as the real shape: a bounding box on the page, plus the paragraph (mock only). */
function wireCite(c: LegacyCitation, lease: Lease, docs: MockDoc[]): WireCitation {
  const doc = docs.find(d => d.legacy.category === c.category) ?? docs[0]
  const pages = docPages(doc.legacy, lease)
  const page = pages.find(p => p.page === c.page)
  const idx = Math.max(0, page?.paragraphs.findIndex(p => p.id === c.para) ?? 0)
  return {
    bounding_box: [{ left: BOX.left, top: BOX.firstTop + idx * BOX.step, width: BOX.width, height: BOX.height, pageIndex: c.page - 1 }],
    document_id: doc.wire.id,
    paragraph_id: c.para,
    text: page?.paragraphs.find(p => p.id === c.para)?.text,
  }
}

const DATE_TEXT = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
/** Dates in the sample are preformatted. The real API sends ISO dates with value_type date, so send them that way. */
function typed(value: string): { value: string; value_type: "text" | "date" } {
  const m = DATE_TEXT.exec(value)
  const mi = m ? MONTHS.indexOf(m[1]) : -1
  if (!m || mi < 0) return { value, value_type: "text" }
  return { value: `${m[3]}-${String(mi + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`, value_type: "date" }
}

// ─── The abstract ─────────────────────────────────────────────────────────────

/** Wire keys that match the real schema where the UI depends on them (the critical dates grid reads `term.*`). */
const SECTION_KEY: Record<string, string> = { "overview.dates": "overview.term" }
const FIELD_KEY: Record<string, string> = {
  "overview.dates.execution": "execution_date",
  "overview.dates.commencement": "lease_commencement_date",
  "overview.dates.rent_commencement": "rent_commencement_date",
  "overview.dates.expiration": "expiration_date",
  "overview.dates.term": "term_length",
}

const CRITICAL_NOTE_KEY: Record<string, string> = { "cd-lcd": "term.lease_commencement_date", "cd-rcd": "term.rent_commencement_date", "cd-lxd": "term.expiration_date" }

export function mockAbstractWire(r: MockResolved): WireAbstract {
  const { lease, abstractId } = r
  const snap = getSnapshot()
  const legacy = buildAbstract(lease)
  const docs = mockDocs(lease, abstractId)
  const master = docs[0]
  const labels: Record<string, string> = {}
  const graph: WireEntity = {}

  const entry = (value: string, cite: LegacyCitation | undefined, date: string, docId?: number): WireHistoryEntry => {
    const c = cite ? wireCite(cite, lease, docs) : null
    return { value: typed(value).value, created_at: date, document_id: c?.document_id ?? docId ?? null, citation: c }
  }

  const fieldOf = (f: LegacyField): WireField => {
    if (f.silent) return { value: "Silent", value_type: "text", history: [] }
    const t = typed(f.value)
    const history = f.history
      ? f.history.map(h => entry(h.value, h.citation, h.date))
      : f.citation ? [entry(f.value, f.citation, docs.find(d => d.legacy.category === f.citation!.category)?.legacy.uploaded ?? master.legacy.uploaded)] : []
    return { value: t.value, value_type: t.value_type, history }
  }

  for (const c of legacy.categories) {
    labels[c.key] = c.label
    const cat: WireEntity = (graph[c.key] = {})
    for (const s of c.sections) {
      const secKey = (SECTION_KEY[`${c.key}.${s.key}`] ?? `${c.key}.${s.key}`).split(".")[1]
      labels[`${c.key}.${secKey}`] = s.label
      const sec: WireEntity = (cat[secKey] = {})
      for (const f of s.fields) {
        const key = FIELD_KEY[f.path] ?? f.path.split(".").pop()!
        labels[`${c.key}.${secKey}.${key}`] = f.label
        sec[key] = fieldOf(f)
      }
      for (const t of s.tables ?? []) {
        const tKey = t.path.split(".").pop()!
        labels[`${c.key}.${secKey}.${tKey}`] = t.label
        t.columns.forEach(col => { labels[`${c.key}.${secKey}.${tKey}.${col.key}`] = col.label })
        const amend = docs.find(d => d.legacy.category === "Amendment") ?? master
        sec[tKey] = t.rows.map(row => Object.fromEntries(t.columns.map(col => {
          const v = row[col.key] ?? ""
          const cite = (doc: MockDoc): WireCitation | null => (t.citation ? { ...wireCite(t.citation, lease, docs), document_id: doc.wire.id } : null)
          const parse = (s: string) => Number(s.replace(/[^0-9.-]/g, ""))
          // Rent and annual rent changed with the amendment: 2.5 percent below the current value in the master lease.
          const changed = col.key === "rent" || col.key === "annual"
          const digits = col.key === "rent" ? 2 : 0
          const before = changed ? `$${(parse(v) / 1.025).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}` : v
          const history: WireHistoryEntry[] = !v ? [] : changed
            ? [{ value: before, created_at: master.legacy.uploaded, document_id: master.wire.id, citation: cite(master) }, { value: v, created_at: amend.legacy.uploaded, document_id: amend.wire.id, citation: cite(amend) }]
            : [{ value: v, created_at: master.legacy.uploaded, document_id: master.wire.id, citation: cite(master) }]
          return [col.key, { value: v || "Silent", value_type: "text", history } satisfies WireField]
        })))
      }
    }
  }

  const notes: Record<string, string> = {}
  for (const cd of legacy.criticalDates) if (CRITICAL_NOTE_KEY[cd.id]) notes[CRITICAL_NOTE_KEY[cd.id]] = cd.note

  const idx = LEASES.indexOf(lease)
  const assets = Array.from(new Set(LEASES.map(l => l.asset)))
  return {
    abstract_id: abstractId,
    version: 2,
    tenant: { id: 1000 + idx, name: lease.tenant, logo_url: null, industry: null },
    property: { id: 2000 + assets.indexOf(lease.asset), name: lease.asset },
    modified_at: `${modifiedOverride.get(lease.id) ?? legacy.modified}T12:00:00Z`,
    abstract_data: {},
    lease_abstract: graph,
    field_visibility_config_v2: null,
    timeline: [],
    critical_dates: [],
    documents: docs.map(d => d.wire),
    ui_labels: labels,
    ui_notes: notes,
    ui_context: { can_upload: r.canUpload, flags: { silent_fields_toggle: snap.flags.silentFieldsToggle, out_of_scope_status: snap.flags.outOfScopeStatus } },
  }
}

// ─── Viewer text ──────────────────────────────────────────────────────────────

/** The paragraphs of a document, split into pages. The viewer renders them in place of the PDF. */
export function mockDocumentText(ref: ViewerDocRef): WireDocumentText {
  const resolved = resolveMock({ leaseId: ref.leaseId, abstractId: ref.abstractId, tenantName: ref.tenantName, assetName: ref.assetName })
  const pages = docPages({ category: documentTypeLabel(ref.category), filename: ref.filename }, resolved?.lease, ref.assetName ?? undefined)
  return { document_id: Number(ref.id.replace(/\D/g, "")) || 0, pages }
}
