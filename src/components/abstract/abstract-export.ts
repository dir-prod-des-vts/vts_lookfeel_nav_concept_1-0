import type { AbstractCategory, AbstractField, AbstractTable, LeaseAbstract } from "@/lib/abstract-data"
import { abstractExcelFilename, TODAY } from "@/data/abstraction"

// Mocked abstract exports. There is no backend, so the PDF and Excel files are generated in the browser
// and handed to the user as Blob downloads. The structure follows the legacy export: a Lease Summary
// sheet, a Base Rent Schedule sheet and a Base Rent Escalations sheet.

export const EXPORT_FAILED_COPY = "Unable to download abstract. Please try again."

export interface ExportOptions { hideSilent: boolean }

const visibleFields = (fields: AbstractField[], hideSilent: boolean) => fields.filter(f => !(hideSilent && f.silent))
const displayValue = (f: AbstractField) => (f.silent ? "Silent" : f.value)

/** The categories an export includes: silent fields are dropped when the switch is on, empty groups with them. */
export function exportCategories(abstract: LeaseAbstract, { hideSilent }: ExportOptions): AbstractCategory[] {
  return abstract.categories
    .map(c => ({ ...c, sections: c.sections.map(s => ({ ...s, fields: visibleFields(s.fields, hideSilent) })).filter(s => s.fields.length > 0 || (s.tables?.length ?? 0) > 0) }))
    .filter(c => c.sections.length > 0)
}

export const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// ─── Excel (SpreadsheetML, opens in Excel) ────────────────────────────────────

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const cell = (v: string) => `<Cell><Data ss:Type="String">${xml(v)}</Data></Cell>`
const row = (cells: string[]) => `<Row>${cells.map(cell).join("")}</Row>`
const sheet = (name: string, rows: string[][]) => `<Worksheet ss:Name="${xml(name)}"><Table>${rows.map(row).join("")}</Table></Worksheet>`

export function buildExcel(abstract: LeaseAbstract, opts: ExportOptions): { fileName: string; blob: Blob } {
  const cats = exportCategories(abstract, opts)
  const summary: string[][] = [["Category", "Section", "Field", "Value", "Source"]]
  const escalations: string[][] = [["Field", "Value"]]
  let schedule: AbstractTable | undefined
  for (const c of cats) for (const s of c.sections) {
    for (const f of s.fields) {
      summary.push([c.label, s.label, f.label, displayValue(f), f.citation ? `${f.citation.category}, page ${f.citation.page}` : ""])
      if (s.key === "base_rent") escalations.push([f.label, displayValue(f)])
    }
    schedule ??= s.tables?.find(t => t.path.endsWith("schedule"))
  }
  const scheduleRows: string[][] = schedule ? [schedule.columns.map(c => c.label), ...schedule.rows.map(r => schedule!.columns.map(c => r[c.key] ?? ""))] : [["No schedule in this abstract"]]
  const body = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheet("Lease Summary", summary)}${sheet("Base Rent Schedule", scheduleRows)}${sheet("Base Rent Escalations", escalations)}</Workbook>`
  return { fileName: `${abstractExcelFilename(abstract.asset, abstract.tenant, opts.hideSilent, TODAY)}.xls`, blob: new Blob([body], { type: "application/vnd.ms-excel" }) }
}

// ─── PDF (minimal text document) ──────────────────────────────────────────────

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

export function buildPdf(abstract: LeaseAbstract, opts: ExportOptions): { fileName: string; blob: Blob } {
  const lines = [`Lease abstract: ${abstract.tenant}`, `${abstract.asset}, ${abstract.sf.toLocaleString()} sf`, `Silent fields ${opts.hideSilent ? "excluded" : "included"}`, ""]
  for (const c of exportCategories(abstract, opts)) {
    lines.push(c.label.toUpperCase())
    for (const s of c.sections) {
      lines.push(`  ${s.label}`)
      for (const f of s.fields) lines.push(`    ${f.label}: ${displayValue(f)}`)
      for (const t of s.tables ?? []) {
        lines.push(`    ${t.label}`)
        lines.push(`      ${t.columns.map(col => col.label).join(" | ")}`)
        for (const r of t.rows) lines.push(`      ${t.columns.map(col => r[col.key] ?? "").join(" | ")}`)
      }
    }
    lines.push("")
  }
  return { fileName: `${abstractExcelFilename(abstract.asset, abstract.tenant, opts.hideSilent, TODAY)}.pdf`, blob: pdfFromLines(lines) }
}
