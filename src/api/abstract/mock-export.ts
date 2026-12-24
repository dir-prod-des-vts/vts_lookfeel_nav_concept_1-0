import { abstractExcelFilename, TODAY } from "@/data/abstraction"
import { SILENT_LABEL, type AbstractCategory, type AbstractTable, type AbstractView, type ExportFile, type ExportKind, type ExportOptions } from "./ui-model"

// MOCK ONLY. In live mode PDF and Excel are server jobs (see endpoints.ts). Here the file is built in the browser so
// the download works with no backend: a SpreadsheetML workbook for Excel, a minimal text PDF.
// The structure follows the legacy export: a Lease Summary sheet, a Base Rent Schedule sheet and a Base Rent Escalations sheet.

const visibleFields = (fields: AbstractView["categories"][number]["sections"][number]["fields"], hideSilent: boolean) => fields.filter(f => !(hideSilent && f.silent))

/** The categories an export includes: silent fields are dropped when the switch is on, empty groups with them. */
export function exportCategories(abstract: Pick<AbstractView, "categories">, { hideSilent }: ExportOptions): AbstractCategory[] {
  return abstract.categories
    .map(c => ({ ...c, sections: c.sections.map(s => ({ ...s, fields: visibleFields(s.fields, hideSilent) })).filter(s => s.fields.length > 0 || s.tables.length > 0) }))
    .filter(c => c.sections.length > 0)
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const cell = (v: string) => `<Cell><Data ss:Type="String">${xml(v)}</Data></Cell>`
const row = (cells: string[]) => `<Row>${cells.map(cell).join("")}</Row>`
const sheet = (name: string, rows: string[][]) => `<Worksheet ss:Name="${xml(name)}"><Table>${rows.map(row).join("")}</Table></Worksheet>`

function buildExcel(abstract: AbstractView, opts: ExportOptions): ExportFile {
  const cats = exportCategories(abstract, opts)
  const summary: string[][] = [["Category", "Section", "Field", "Value", "Source"]]
  const escalations: string[][] = [["Field", "Value"]]
  let schedule: AbstractTable | undefined
  const source = (documentId: string | null | undefined, page: number) => {
    const d = abstract.documents.find(x => x.id === documentId)
    return d ? `${d.category}, page ${page}` : ""
  }
  for (const c of cats) for (const s of c.sections) {
    for (const f of s.fields) {
      summary.push([c.label, s.label, f.label, f.value, f.citation ? source(f.citation.documentId, f.citation.page) : ""])
      if (s.key === "base_rent") escalations.push([f.label, f.value])
    }
    schedule ??= s.tables.find(t => t.key.endsWith("schedule"))
  }
  const scheduleRows: string[][] = schedule ? [schedule.columns.map(c => c.label), ...schedule.rows.map(r => schedule!.columns.map(c => (r[c.key]?.silent ? "" : r[c.key]?.value ?? "")))] : [["No schedule in this abstract"]]
  const body = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheet("Lease Summary", summary)}${sheet("Base Rent Schedule", scheduleRows)}${sheet("Base Rent Escalations", escalations)}</Workbook>`
  return { fileName: `${abstractExcelFilename(abstract.property.name, abstract.tenant.name, opts.hideSilent, TODAY)}.xls`, blob: new Blob([body], { type: "application/vnd.ms-excel" }) }
}

const pdfEscape = (s: string) => s.replace(/[^\x20-\x7e]/g, "?").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)")

function pdfFromLines(lines: string[]): Blob {
  const perPage = 48
  const pages: string[][] = []
  for (let i = 0; i < lines.length; i += perPage) pages.push(lines.slice(i, i + perPage))
  if (pages.length === 0) pages.push([""])
  const objs: string[] = []
  const pageIds = pages.map((_, i) => 4 + i * 2)
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>"
  objs[2] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`
  objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
  pages.forEach((p, i) => {
    const stream = `BT /F1 10 Tf 14 TL 48 750 Td ${p.map(l => `(${pdfEscape(l.slice(0, 110))}) Tj T*`).join(" ")} ET`
    objs[4 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${5 + i * 2} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`
    objs[5 + i * 2] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
  })
  let out = "%PDF-1.4\n"
  const offsets: number[] = []
  for (let i = 1; i < objs.length; i++) { offsets[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n` }
  const xref = out.length
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n${offsets.slice(1).map(o => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new Blob([out], { type: "application/pdf" })
}

function buildPdf(abstract: AbstractView, opts: ExportOptions): ExportFile {
  const lines = [`Lease abstract: ${abstract.tenant.name}`, abstract.property.name, `Silent fields ${opts.hideSilent ? "excluded" : "included"}`, ""]
  for (const c of exportCategories(abstract, opts)) {
    lines.push(c.label.toUpperCase())
    for (const s of c.sections) {
      lines.push(`  ${s.label}`)
      for (const f of s.fields) lines.push(`    ${f.label}: ${f.silent ? SILENT_LABEL : f.value}`)
      for (const t of s.tables) {
        lines.push(`    ${t.label}`)
        lines.push(`      ${t.columns.map(col => col.label).join(" | ")}`)
        for (const r of t.rows) lines.push(`      ${t.columns.map(col => (r[col.key]?.silent ? "" : r[col.key]?.value ?? "")).join(" | ")}`)
      }
    }
    lines.push("")
  }
  return { fileName: `${abstractExcelFilename(abstract.property.name, abstract.tenant.name, opts.hideSilent, TODAY)}.pdf`, blob: pdfFromLines(lines) }
}

export const buildMockExport = (kind: ExportKind, abstract: AbstractView, opts: ExportOptions): ExportFile => (kind === "pdf" ? buildPdf(abstract, opts) : buildExcel(abstract, opts))
