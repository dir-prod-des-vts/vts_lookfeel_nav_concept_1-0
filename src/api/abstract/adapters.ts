import { documentTypeLabel, normalizeCitationCoord, formatFieldValue, abstractExcelFilename } from "@/data/abstraction"
import type {
  WireAbstract, WireCitation, WireEntity, WireExcelExportRequest, WireExportCell, WireExportRow, WireExportClause, WireField,
  WireHistoryEntry, WireNode, WireTenantDocument, WireVisibilityNode, WireDocumentText, WireScalar,
} from "./wire"
import {
  SILENT_LABEL, formatIsoDate, parseDateToIso,
  type AbstractCategory, type AbstractDocument, type AbstractField, type AbstractSection, type AbstractTable, type AbstractView,
  type Citation, type CriticalDate, type DocumentStatus, type ExportOptions, type FieldFormat, type FieldVersion,
  type TableCell, type TableColumn, type TimelineEvent, type ViewerDocument,
} from "./ui-model"

// Wire -> UI model. Pure functions, no fetching. They run in mock and live mode, which is what keeps the mock honest.
//
// The real v2 payload (`lease_abstract`) is an entity graph:
//   category -> group (entity, singleton or array) -> fields `{ value, value_type?, history[] }`, child entities, `*_schedule` arrays.
// Order and visibility come from `field_visibility_config_v2.tree`. Labels are not in the payload: the legacy front end humanizes keys.

// ─── Small helpers ────────────────────────────────────────────────────────────

const WORD_OVERRIDES: Record<string, string> = {
  atm: "ATM", cam: "CAM", capex: "CapEx", dba: "DBA", esg: "ESG", gla: "GLA", hipaa: "HIPAA", id: "ID", pct: "(%)", phi: "PHI",
  po: "PO", reit: "REIT", ret: "RET", snda: "SNDA", ti: "TI", ups: "UPS", vts: "VTS", rofo: "ROFO", rofr: "ROFR", lxd: "LXD",
}

/** "lease_commencement_date" -> "Lease commencement date". Same rule as the legacy abstract-v2-mapping, sentence case. */
export const humanizeKey = (key: string): string =>
  key.split(/[_-]/).filter(Boolean).map((w, i) => {
    const lower = w.toLowerCase()
    return WORD_OVERRIDES[lower] ?? (i === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower)
  }).join(" ")

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)

/** A field envelope: `{ value, history[] }`. Structurally an entity, so this is how the two are told apart. */
export const isWireField = (v: unknown): v is WireField => isRecord(v) && "value" in v && Array.isArray((v as { history?: unknown }).history)

const isEntity = (v: WireNode | undefined): v is WireEntity => isRecord(v) && !isWireField(v)
const isEntityArray = (v: WireNode | undefined): v is WireEntity[] => Array.isArray(v) && v.length > 0 && v.every(x => isRecord(x))

/** Every schedule entity in the v2 schema is named `schedule` or `<something>_schedule`. They render as tables. */
export const isScheduleKey = (key: string) => key === "schedule" || key.endsWith("_schedule")

/** The extractor sends the string "Silent" for a field it could not resolve. It is never a value. */
export const isSilentValue = (v: unknown): boolean => v === null || v === undefined || v === "" || (typeof v === "string" && v.trim().toLowerCase() === "silent")

const FORMATS: FieldFormat[] = ["text", "currency", "date", "datetime", "number", "percentage", "boolean", "area"]
const AREA_KEYS = new Set(["total_rentable_area", "rentable_area", "leasable_area", "property_gla", "area"])

/** The value_type when the payload has one, else the legacy inference from the key. */
export function inferFormat(key: string, valueType: string | null | undefined, value: unknown): FieldFormat {
  if (valueType && (FORMATS as string[]).includes(valueType)) return valueType as FieldFormat
  if (AREA_KEYS.has(key)) return "area"
  if (typeof value === "boolean") return "boolean"
  if (/_date$/.test(key)) return "date"
  if (typeof value === "number") {
    if (/(_pct|percentage)(_|$)/.test(key)) return "percentage"
    if (/(rent|amount|price|deposit|allowance|fee)(_|$)/.test(key)) return "currency"
    return "number"
  }
  return "text"
}

const scalarText = (v: WireScalar | WireScalar[]): string | number | boolean | null => (Array.isArray(v) ? v.filter(x => !isSilentValue(x)).join("; ") || null : v)

interface Ctx {
  docs: AbstractDocument[]
  labels: Record<string, string>
  currency?: string
  areaUnit?: "sf" | "sm"
  docLabel: Map<string, string>
}

function formatValue(raw: string | number | boolean | null, format: FieldFormat, ctx: Ctx): string {
  if (isSilentValue(raw)) return SILENT_LABEL
  if (format === "date" || format === "datetime") return formatIsoDate(String(raw))
  return formatFieldValue(raw, format, { currency: ctx.currency, areaUnit: ctx.areaUnit })
}

// ─── Documents ────────────────────────────────────────────────────────────────

const STATUSES: DocumentStatus[] = ["expert_verified", "processing", "do_not_process", "invalid"]
/** UNKNOWN: `out_of_scope` is not emitted by the list endpoint but is a legal status behind the lme.out-of-scope-document-status flag. */
const toStatus = (s: string | null | undefined): DocumentStatus | null => (s === "out_of_scope" ? "do_not_process" : STATUSES.includes(s as DocumentStatus) ? (s as DocumentStatus) : null)

export function toDocument(w: WireTenantDocument): AbstractDocument {
  return {
    id: String(w.id),
    publicId: w.public_id || null,
    filename: w.filename,
    categorySlug: w.category,
    category: documentTypeLabel(w.category),
    status: toStatus(w.status),
    uploadedAt: parseDateToIso(w.uploaded_date),
    documentDate: parseDateToIso(w.lease_document_date),
    scope: "tenant",
    abstractId: w.abstract_id,
  }
}

const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth"]
const docDate = (d: AbstractDocument) => d.documentDate ?? d.uploadedAt ?? ""

/** "Master lease", "First amendment", "Second amendment"... The name a value's version carries. */
function documentLabels(docs: AbstractDocument[]): Map<string, string> {
  const out = new Map<string, string>()
  const amendments = docs.filter(d => d.categorySlug === "amendment").sort((a, b) => docDate(a).localeCompare(docDate(b)) || Number(a.id) - Number(b.id))
  for (const d of docs) {
    const n = amendments.findIndex(a => a.id === d.id)
    out.set(d.id, n >= 0 ? (amendments.length === 1 || n < ORDINALS.length ? `${ORDINALS[n] ?? `Amendment ${n + 1}`} amendment` : `Amendment ${n + 1}`) : d.category)
  }
  return out
}

// ─── Citations and versions ───────────────────────────────────────────────────

function toCitation(c: WireCitation | null | undefined, fallbackDocId: string | number | null | undefined): Citation | null {
  if (!c) return null
  const raw = c.bounding_box ?? c.bounding_boxes ?? []
  const boxes = raw.map(b => ({ page: (Number.isFinite(b.pageIndex) ? b.pageIndex : 0) + 1, left: normalizeCitationCoord(b.left), top: normalizeCitationCoord(b.top), width: normalizeCitationCoord(b.width), height: normalizeCitationCoord(b.height) }))
  const docId = c.document_id ?? fallbackDocId
  const documentId = docId === null || docId === undefined ? null : String(docId)
  if (boxes.length === 0 && !documentId && !c.paragraph_id) return null
  return { documentId, page: boxes[0]?.page ?? 1, boxes, ...(c.paragraph_id ? { paragraphId: c.paragraph_id } : {}), ...(c.text ? { paragraphText: c.text } : {}) }
}

function toVersions(history: WireHistoryEntry[], format: FieldFormat, ctx: Ctx): FieldVersion[] {
  return history
    .map((h, i) => {
      const documentId = h.document_id === null || h.document_id === undefined ? (h.citation?.document_id == null ? null : String(h.citation.document_id)) : String(h.document_id)
      const doc = documentId ? ctx.docs.find(d => d.id === documentId) : undefined
      const raw = scalarText(h.value)
      const silent = isSilentValue(raw)
      const v: FieldVersion = {
        value: formatValue(raw, format, ctx),
        silent,
        citation: silent ? null : toCitation(h.citation, documentId),
        documentId,
        label: (documentId && ctx.docLabel.get(documentId)) || "Document",
        date: (doc && (doc.documentDate ?? doc.uploadedAt)) ?? parseDateToIso(h.created_at),
      }
      return { v, i }
    })
    // UNKNOWN: the order of `history` is not confirmed. Oldest document first, the last entry is the current value.
    .sort((a, b) => (a.v.date ?? "").localeCompare(b.v.date ?? "") || a.i - b.i)
    .map(x => x.v)
}

// ─── The entity graph ─────────────────────────────────────────────────────────

const stripIndexes = (path: string) => path.split(".").filter(s => !/^\d+$/.test(s)).join(".")
const labelFor = (ctx: Ctx, path: string, key: string) => ctx.labels[stripIndexes(path)] ?? humanizeKey(key)

/** Keys of an entity in tree order when the tree names them, else payload order. `undefined` tree children means everything below is visible. */
function orderedKeys(entity: WireEntity, tree: WireVisibilityNode[] | undefined): string[] {
  const keys = Object.keys(entity)
  if (!tree) return keys
  return tree.map(n => n.key).filter(k => k in entity)
}
const childTree = (tree: WireVisibilityNode[] | undefined, key: string): WireVisibilityNode[] | undefined => tree?.find(n => n.key === key)?.children

function mapField(path: string, key: string, f: WireField, ctx: Ctx): AbstractField {
  const raw = scalarText(f.value)
  const format = inferFormat(key, f.value_type, raw)
  const silent = isSilentValue(raw)
  const history = silent ? [] : toVersions(f.history, format, ctx)
  return {
    path, key, label: labelFor(ctx, path, key), value: formatValue(raw, format, ctx), rawValue: silent ? null : raw, format, silent,
    citation: silent ? null : history[history.length - 1]?.citation ?? null,
    history,
  }
}

const NUMERIC_TEXT = /^-?[$\u20ac\u00a3]?[\d,]+(\.\d+)?%?$/
const NUMERIC_FORMATS: FieldFormat[] = ["currency", "number", "percentage", "area"]

function mapTable(path: string, key: string, rows: WireEntity[], ctx: Ctx, tree: WireVisibilityNode[] | undefined): AbstractTable {
  // Columns are the field keys of the rows, in payload (or tree) order.
  const colKeys: string[] = []
  for (const r of rows) for (const k of orderedKeys(r, tree)) if (isWireField(r[k]) && !colKeys.includes(k)) colKeys.push(k)
  const mapped = rows.map((r, ri) => colKeys.map(k => {
    const f = r[k]
    return isWireField(f) ? mapField(`${path}.${ri + 1}.${k}`, k, f, ctx) : undefined
  }))
  const rowsOut = mapped.map(r => Object.fromEntries(colKeys.map((k, ci) => {
    const f = r[ci]
    const cell: TableCell = f ? { value: f.value, silent: f.silent, citation: f.citation, history: f.history } : { value: SILENT_LABEL, silent: true, citation: null, history: [] }
    return [k, cell]
  })))
  const columns: TableColumn[] = colKeys.map((k, ci) => {
    const col = mapped.map(r => r[ci]).filter((f): f is AbstractField => !!f && !f.silent)
    const numeric = col.some(f => NUMERIC_FORMATS.includes(f.format)) || (col.length > 0 && col.every(f => NUMERIC_TEXT.test(f.value)))
    return { key: k, label: ctx.labels[`${stripIndexes(path)}.${k}`] ?? humanizeKey(k), ...(numeric ? { align: "right" as const } : {}) }
  })
  // The table's source is the most recent one: the cell whose current version comes from the newest document.
  const newest = rowsOut.flatMap(r => Object.values(r)).filter(c => c.citation).sort((a, b) => (b.history[b.history.length - 1]?.date ?? "").localeCompare(a.history[a.history.length - 1]?.date ?? ""))[0]
  const citation = newest?.citation ?? null
  return { path, key, label: labelFor(ctx, path, key), columns, rows: rowsOut, citation }
}

/** An entity becomes a section (its own fields and schedules) followed by a section for each child entity. */
function entitySections(path: string, key: string, entity: WireEntity, ctx: Ctx, tree: WireVisibilityNode[] | undefined, instance?: number, count?: number): AbstractSection[] {
  const fields: AbstractField[] = []
  const tables: AbstractTable[] = []
  const children: AbstractSection[] = []
  for (const k of orderedKeys(entity, tree)) {
    const v = entity[k]
    // Identity (`*_id`) and `spatial_scope` entries are bare values and are not citable: they are not rendered.
    if (isWireField(v)) fields.push(mapField(`${path}.${k}`, k, v, ctx))
    else if (isEntityArray(v)) {
      if (isScheduleKey(k)) tables.push(mapTable(`${path}.${k}`, k, v, ctx, childTree(tree, k)))
      else v.forEach((e, i) => children.push(...entitySections(`${path}.${k}.${i + 1}`, k, e, ctx, childTree(tree, k), i + 1, v.length)))
    } else if (isEntity(v)) children.push(...entitySections(`${path}.${k}`, k, v, ctx, childTree(tree, k)))
  }
  const own: AbstractSection[] = fields.length || tables.length
    ? [{ key, label: labelFor(ctx, path, key), fields, tables, ...(instance !== undefined ? { instance, instanceCount: count } : {}) }]
    : []
  return [...own, ...children]
}

function mapCategories(graph: WireEntity | null, tree: WireVisibilityNode[] | undefined, ctx: Ctx): AbstractCategory[] {
  if (!graph) return []
  const out: AbstractCategory[] = []
  for (const cat of orderedKeys(graph, tree)) {
    const body = graph[cat]
    if (!isEntity(body)) continue
    const catTree = childTree(tree, cat)
    const sections: AbstractSection[] = []
    const loose: AbstractField[] = []
    for (const group of orderedKeys(body, catTree)) {
      const g = body[group]
      const gTree = childTree(catTree, group)
      if (isWireField(g)) loose.push(mapField(`${cat}.${group}`, group, g, ctx))
      else if (isEntityArray(g)) g.forEach((e, i) => sections.push(...entitySections(`${cat}.${group}.${i + 1}`, group, e, ctx, gTree, i + 1, g.length)))
      else if (isEntity(g)) sections.push(...entitySections(`${cat}.${group}`, group, g, ctx, gTree))
    }
    if (loose.length) sections.unshift({ key: "general", label: "General", fields: loose, tables: [] })
    if (sections.length) out.push({ key: cat, label: ctx.labels[cat] ?? humanizeKey(cat), sections })
  }
  return out
}

// ─── Critical dates and timeline ──────────────────────────────────────────────

/** The fixed nine row grid of the legacy v2 critical dates tab. The server's `critical_dates` is always empty. */
export const CRITICAL_DATE_ROWS: { group: string; field: string; label: string }[] = [
  { group: "term", field: "lease_commencement_date", label: "Commencement date" },
  { group: "term", field: "expiration_date", label: "Expiration date" },
  { group: "term", field: "possession_date", label: "Possession date" },
  { group: "term", field: "rent_commencement_date", label: "Rent commencement date" },
  { group: "term", field: "business_opening_date", label: "Business opening date" },
  { group: "co_tenancy", field: "expiration_date", label: "Co-tenancy expiration date" },
  { group: "contraction_option", field: "latest_notice_date", label: "Contraction latest notice date" },
  { group: "right_of_first_offer", field: "latest_notice_date", label: "ROFO latest notice date" },
  { group: "landlord_relocation_option", field: "latest_notice_date", label: "Landlord relocation option latest notice date" },
]

function criticalDates(categories: AbstractCategory[], notes: Record<string, string> | undefined): CriticalDate[] {
  // The first instance in tree order wins, as in the legacy grid.
  const index = new Map<string, AbstractField>()
  for (const c of categories) for (const s of c.sections) for (const f of s.fields) { const k = `${s.key}.${f.key}`; if (!index.has(k)) index.set(k, f) }
  return CRITICAL_DATE_ROWS.map(r => {
    const key = `${r.group}.${r.field}`
    const f = index.get(key)
    const date = f && !f.silent ? parseDateToIso(String(f.rawValue)) : null
    return { key, label: r.label, date, note: (date && notes?.[key]) || null, fieldPath: f?.path ?? null, citation: date ? f?.citation ?? null : null }
  })
}

function timeline(docs: AbstractDocument[]): TimelineEvent[] {
  return docs
    .map(d => ({ id: `tl-${d.id}`, documentId: d.id, title: d.filename, category: d.category, date: d.documentDate ?? d.uploadedAt }))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
}

// ─── Entry point ──────────────────────────────────────────────────────────────

export interface ToViewOptions {
  /** Upload permission when the payload does not say (the real payload does not). Defaults to true: the backend gates by property access. */
  canUpload?: boolean
}

const DEFAULT_FLAGS = { silentFieldsToggle: true, outOfScopeStatus: true }

/** Identity scalars live in a synthetic `overview.lease_abstract` entity. */
function identity(graph: WireEntity | null, key: string): string | undefined {
  const ov = graph?.overview
  const id = isEntity(ov) ? ov.lease_abstract : undefined
  const f = isEntity(id) ? id[key] : undefined
  const v = isWireField(f) ? scalarText(f.value) : undefined
  return typeof v === "string" && v ? v : undefined
}

/**
 * The abstract for the page. Only v2 abstracts render (`lease_abstract` is set).
 * UNKNOWN: v1 abstracts (`abstract_data` plus `field_visibility_config`) are not mapped, they come out with no categories. Add a v1 mapper only if v1 must be supported.
 */
export function toAbstractView(w: WireAbstract, opts: ToViewOptions = {}): AbstractView {
  const documents = w.documents.map(toDocument)
  const area = identity(w.lease_abstract, "area_unit")
  const ctx: Ctx = {
    docs: documents,
    labels: w.ui_labels ?? {},
    currency: identity(w.lease_abstract, "currency"),
    areaUnit: area === "sm" ? "sm" : "sf",
    docLabel: documentLabels(documents),
  }
  const categories = mapCategories(w.lease_abstract, w.field_visibility_config_v2?.tree, ctx)
  return {
    abstractId: w.abstract_id,
    version: w.version === 1 ? 1 : 2,
    tenant: { id: w.tenant.id, name: w.tenant.name, logoUrl: w.tenant.logo_url ?? null, industry: w.tenant.industry ?? null },
    property: { id: w.property.id, name: w.property.name },
    modifiedAt: parseDateToIso(w.modified_at) ?? w.modified_at,
    documents,
    categories,
    timeline: timeline(documents),
    criticalDates: criticalDates(categories, w.ui_notes),
    canUpload: w.ui_context?.can_upload ?? opts.canUpload ?? true,
    flags: w.ui_context ? { silentFieldsToggle: w.ui_context.flags.silent_fields_toggle, outOfScopeStatus: w.ui_context.flags.out_of_scope_status } : DEFAULT_FLAGS,
  }
}

/** The versions of one field across documents, newest first. The history is embedded in the field, so no request is needed. */
export function fieldHistory(view: Pick<AbstractView, "categories">, path: string): { field: AbstractField; versions: FieldVersion[] } | undefined {
  for (const c of view.categories) for (const s of c.sections) {
    const field = s.fields.find(f => f.path === path)
    if (field) return { field, versions: [...field.history].reverse() }
  }
  return undefined
}

export function toViewerDocument(id: string, url: string | null, text: WireDocumentText | undefined): ViewerDocument {
  return { id, url, pages: (text?.pages ?? []).map(p => ({ page: p.page, paragraphs: p.paragraphs.map(par => ({ ...par })) })) }
}

// ─── Exports ──────────────────────────────────────────────────────────────────

const SCHEDULE_SHEETS: Record<string, string> = {
  base_rent: "Base Rent", percentage_rent: "Percentage Rent", free_rent: "Free Rent", renewal_option: "Renewal Rent",
  cam_operating_expenses: "CAM Expense", marketing_promotional_fund: "Marketing Fund",
}

const exportCell = (f: { value: string; rawValue: string | number | boolean | null; format: FieldFormat; silent: boolean }): WireExportCell => {
  if (f.silent) return { value: null, format: "text", per_area: false, silent: true }
  if (f.format === "currency" || f.format === "number" || f.format === "percentage" || f.format === "area") {
    const n = Number(String(f.rawValue).replace(/,/g, ""))
    if (!Number.isNaN(n)) return { value: n, format: f.format === "area" ? "number" : f.format, per_area: false, silent: false }
  }
  if (f.format === "date" || f.format === "datetime") { const d = parseDateToIso(String(f.rawValue)); if (d) return { value: d, format: "date", per_area: false, silent: false } }
  return { value: f.value, format: "text", per_area: false, silent: false }
}

/**
 * The resolved rows the Excel endpoint writes (it re-derives nothing). UNKNOWN: `section` and `field_group` naming
 * beyond what abstract-export-v2.ts shows, and the exact schedule sheet naming for keys not in SCHEDULE_SHEETS.
 */
export function toExcelRequest(view: AbstractView, opts: ExportOptions, requestId: string, today: string): WireExcelExportRequest {
  const rows: WireExportRow[] = []
  const schedules: Record<string, WireExportClause[]> = {}
  const schedule_columns: Record<string, string[]> = {}
  for (const c of view.categories) for (const s of c.sections) {
    for (const f of s.fields) {
      if (opts.hideSilent && f.silent) continue
      rows.push({ section: c.key, field_group: s.key, subfield: f.key, instance: s.instance ?? 1, parent_field_group: null, parent_instance: null, ...exportCell(f) })
    }
    for (const t of s.tables) {
      const sheet = SCHEDULE_SHEETS[s.key] ?? t.label
      const cols = opts.hideSilent ? t.columns.filter(col => t.rows.some(r => !r[col.key]?.silent)) : t.columns
      schedule_columns[sheet] = cols.map(col => col.label)
      ;(schedules[sheet] ??= []).push({
        instance: s.instance ?? 1, applies_to: null, property: view.property.name, floor: null, space: null,
        periods: t.rows.map(r => cols.map(col => ({ label: col.label, cell: exportCell({ value: r[col.key].value, rawValue: r[col.key].value, format: "text", silent: r[col.key].silent }) }))),
      })
    }
  }
  return {
    abstract_id: view.abstractId, original_request_id: requestId, version: 2,
    filename: abstractExcelFilename(view.property.name, view.tenant.name, opts.hideSilent, today),
    tenant_name: view.tenant.name, hide_silent: opts.hideSilent, area_unit: "sf", abstract_rows: rows, schedules, schedule_columns,
  }
}
