// The abstract model the UI renders. It is independent of the Lease type and of the wire shape: adapters.ts
// builds it from the real v2 payload (or from the mock, which produces the same wire shape).
//
// Ids are strings. Dates are ISO strings ("2026-12-15") or null when unknown. Values are display ready strings.

export type DocumentStatus = "expert_verified" | "processing" | "do_not_process" | "invalid"
export type DocumentScope = "tenant" | "building"

// ─── Citations ────────────────────────────────────────────────────────────────

/** A highlight on a page. Fractions of the page, 0 to 1. `page` is 1 based. */
export interface CitationBox { page: number; left: number; top: number; width: number; height: number }

/**
 * Where a value was read from. The real API gives bounding boxes on a document; paragraph fields are filled
 * only while CAPABILITIES.citationParagraphs is on (mock mode), because the viewer then renders paragraphs.
 */
export interface Citation {
  documentId: string | null
  /** 1 based page of the first box, 1 when there are no boxes. */
  page: number
  boxes: CitationBox[]
  paragraphId?: string
  paragraphText?: string
}

// ─── Fields ───────────────────────────────────────────────────────────────────

export type FieldFormat = "text" | "currency" | "date" | "datetime" | "number" | "percentage" | "boolean" | "area"

/** One version of a value, read from one document. */
export interface FieldVersion {
  /** Display value. */
  value: string
  silent: boolean
  citation: Citation | null
  documentId: string | null
  /** The source document's name for the version, for example "Master lease" or "First amendment". */
  label: string
  /** Execution date of the source document, or the extraction date when the document has none. ISO. */
  date: string | null
}

export interface AbstractField {
  /** Unique within the abstract: `category.group.field`, with `.<n>` after the group for repeated instances. */
  path: string
  key: string
  label: string
  /** Display value ("Silent" when silent). */
  value: string
  rawValue: string | number | boolean | null
  format: FieldFormat
  /** The lease does not say anything about this field. */
  silent: boolean
  /** Where the current value was read from. */
  citation: Citation | null
  /** Oldest first, the last entry is the current value. Empty when the value has no source. Show history UI when length > 1. */
  history: FieldVersion[]
}

export interface TableColumn { key: string; label: string; align?: "right" }
/** Every cell of a schedule has its own value, source and history. */
export interface TableCell { value: string; silent: boolean; citation: Citation | null; history: FieldVersion[] }
export interface AbstractTable {
  path: string
  key: string
  label: string
  columns: TableColumn[]
  rows: Record<string, TableCell>[]
  /** The source of the table as a whole: the first cited cell. */
  citation: Citation | null
}

export interface AbstractSection {
  key: string
  label: string
  fields: AbstractField[]
  tables: AbstractTable[]
  /** Set when the group repeats (several suites, several ROFOs). 1 based. */
  instance?: number
  instanceCount?: number
}

export interface AbstractCategory { key: string; label: string; sections: AbstractSection[] }

// ─── Documents, timeline, critical dates ──────────────────────────────────────

export interface AbstractDocument {
  id: string
  /** Needed to view and download. Null disables both. */
  publicId: string | null
  filename: string
  /** Slug such as `original_lease`. */
  categorySlug: string
  /** Label such as "Master lease". */
  category: string
  status: DocumentStatus | null
  /** ISO date the file was uploaded. */
  uploadedAt: string | null
  /** ISO date of the document's execution (v2 only), null when unknown or unparseable. */
  documentDate: string | null
  scope: DocumentScope
  abstractId: string | null
}

export interface TimelineEvent {
  id: string
  documentId: string
  title: string
  category: string
  /** Execution date, newest first in the list. */
  date: string | null
}

/** One row of the fixed critical dates grid. `date` is null when the field is silent or missing. */
export interface CriticalDate {
  key: string
  label: string
  date: string | null
  /** Plain sentence from the server. The real API has none, so it is null in live mode. */
  note: string | null
  fieldPath: string | null
  citation: Citation | null
}

export interface AbstractFlags {
  /** Search and the hide silent fields switch. */
  silentFieldsToggle: boolean
  /** Non-abstractable documents read "Out of scope" while empty or processing. */
  outOfScopeStatus: boolean
}

export interface AbstractView {
  abstractId: string
  version: 1 | 2
  tenant: { id: number | null; name: string; logoUrl: string | null; industry: string | null }
  property: { id: number | null; name: string }
  /** ISO. */
  modifiedAt: string
  documents: AbstractDocument[]
  categories: AbstractCategory[]
  /** Newest first. */
  timeline: TimelineEvent[]
  criticalDates: CriticalDate[]
  canUpload: boolean
  flags: AbstractFlags
}

// ─── Viewer ───────────────────────────────────────────────────────────────────

export interface ViewerParagraph { id: string; heading?: string; text: string }
export interface ViewerPage { page: number; paragraphs: ViewerParagraph[] }

/** What the viewer needs to open a document. The caller builds it from an AbstractDocument or a doc vault row. */
export interface ViewerDocRef {
  id: string
  filename: string
  /** Slug or label, both are accepted. */
  category: string
  publicId?: string | null
  scope?: DocumentScope
  abstractId?: string | null
  /** MOCK ONLY: lets the mock find the lease whose text to show. Ignored in live mode. */
  leaseId?: string | null
  tenantName?: string | null
  assetName?: string | null
}

export interface ViewerDocument {
  id: string
  /** Signed URL of the file (live). Null in mock mode. */
  url: string | null
  /** Paragraph text of the document. Empty in live mode until a text source exists (CAPABILITIES.citationParagraphs). */
  pages: ViewerPage[]
}

export interface DocumentMatch {
  docId: string; category: string; filename: string; page: number; para: string; text: string
  contextBefore: string; matchedText: string; contextAfter: string; occurrence: number
}

export interface ChatAnswer { content: string; citations: Citation[] }

// ─── Exports ──────────────────────────────────────────────────────────────────

export type ExportKind = "pdf" | "excel"
export interface ExportOptions { hideSilent: boolean }
/** Step one of an export: the job has started on the server. */
export interface ExportJob { id: string; kind: ExportKind; requestId: string; options: ExportOptions }
/** Step two: the file is ready. Mock mode returns a Blob, live mode returns the download URL. */
export interface ExportFile { fileName: string; blob?: Blob; url?: string }

// ─── Upload ───────────────────────────────────────────────────────────────────

export interface AbstractUploadFile { filename: string; category: string; publicId?: string }
export interface AbstractUploadResult { count: number; message: string }

// ─── Pure helpers ─────────────────────────────────────────────────────────────

export const SILENT_LABEL = "Silent"

/** The category slugs the abstraction reads. Others are only stored. */
export const ABSTRACTED_SLUGS = ["original_lease", "amendment"]

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** ISO ("2026-12-15", with or without time) or "M/D/YYYY" to ISO date. Null when it does not parse. */
export function parseDateToIso(s: string | null | undefined): string | null {
  if (!s) return null
  const t = s.trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(t)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t)
  if (us) return `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`
  return null
}

/** "Mar 1, 2024". Same output as fmtDate in lib/abstract-data. Unparseable input is returned as is. */
export function formatIsoDate(s: string | null | undefined): string {
  const iso = parseDateToIso(s)
  if (!iso) return s ?? ""
  const [y, m, d] = iso.split("-").map(Number)
  return `${MONTHS[m - 1]} ${d}, ${y}`
}

export const isAbstractedSlug = (slug: string) => ABSTRACTED_SLUGS.includes(slug)

/** Every field of the abstract, flattened. For search and for finding the field behind a citation. */
export function allFields(a: Pick<AbstractView, "categories">): AbstractField[] {
  return a.categories.flatMap(c => c.sections.flatMap(s => s.fields))
}

export const sameCitation = (a: Citation | null | undefined, b: Citation | null | undefined): boolean => {
  if (!a || !b) return false
  if (a.documentId !== b.documentId) return false
  if (a.paragraphId || b.paragraphId) return a.paragraphId === b.paragraphId && a.page === b.page
  const ba = a.boxes[0]; const bb = b.boxes[0]
  return a.page === b.page && (!ba || !bb || (ba.top === bb.top && ba.left === bb.left))
}

/** The fields whose current value or an earlier version was read from this citation. */
export function fieldsCiting(a: Pick<AbstractView, "categories">, c: Citation): AbstractField[] {
  return allFields(a).filter(f => sameCitation(f.citation, c) || f.history.some(h => sameCitation(h.citation, c)))
}

/** The distinct sources of a field, current first. For stepping through them in the viewer. */
export function fieldSources(f: AbstractField): Citation[] {
  const out: Citation[] = []
  for (const c of [f.citation, ...[...f.history].reverse().map(h => h.citation)]) if (c && !out.some(x => sameCitation(x, c))) out.push(c)
  return out
}

/** The document a citation points at. */
export const documentForCitation = (docs: AbstractDocument[], c: Citation | null | undefined) => (c?.documentId ? docs.find(d => d.id === c.documentId) : undefined)

/** A snapshot of a table as one document left it. */
export interface TableMilestone { documentId: string; label: string; filename: string; date: string | null; rows: Record<string, TableCell>[] }

/**
 * A table's state after each document that touched it, oldest first. A cell keeps its earlier value until a later
 * document changes it. Built from the per cell history, so it works for any payload.
 */
export function tableMilestones(table: AbstractTable, docs: AbstractDocument[]): TableMilestone[] {
  const ids = new Set<string>()
  for (const row of table.rows) for (const cell of Object.values(row)) for (const h of cell.history) if (h.documentId) ids.add(h.documentId)
  const ordered = [...ids]
    .map(id => ({ id, doc: docs.find(d => d.id === id), date: docs.find(d => d.id === id)?.documentDate ?? docs.find(d => d.id === id)?.uploadedAt ?? "" }))
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""))
  return ordered.map(({ id, doc }, i) => ({
    documentId: id,
    label: doc?.category ?? "Document",
    filename: doc?.filename ?? "",
    date: doc?.documentDate ?? doc?.uploadedAt ?? null,
    rows: table.rows.map(row => Object.fromEntries(Object.entries(row).map(([key, cell]) => {
      // The latest version from this document or any earlier one.
      const upto = new Set(ordered.slice(0, i + 1).map(o => o.id))
      const versions = cell.history.filter(h => h.documentId && upto.has(h.documentId))
      const last = versions[versions.length - 1]
      const out: TableCell = last ? { ...cell, value: last.value, silent: last.silent, citation: last.citation, history: versions } : { value: "", silent: true, citation: null, history: [] }
      return [key, out]
    }))),
  }))
}

/** Legacy rule for a document that carries an abstract id: the abstract shows next to it. */
export const isDocumentAbstracted = (d: Pick<AbstractDocument, "abstractId">) => Boolean(d.abstractId)
