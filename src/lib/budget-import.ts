import { parseCsv } from "@/lib/parse-csv"

// Budgets AI import: the file types it accepts and what it reads from them.
// CSV exports are read for real (label and value rows). Other types use a placeholder read until the document service is connected.

export const BUDGET_IMPORT_ACCEPT = ".pdf,.doc,.docx,.xlsx,.xls,.csv,.aef"
export const BUDGET_IMPORT_TYPES_LABEL = "PDF, Word, Excel or Argus export (CSV or AEF)"

export type BudgetImportKind = "PDF" | "Word" | "Excel" | "Argus CSV" | "Argus AEF" | "CSV"

export function importKindOf(fileName: string): BudgetImportKind | null {
  const ext = fileName.toLowerCase().split(".").pop() ?? ""
  if (ext === "pdf") return "PDF"
  if (ext === "doc" || ext === "docx") return "Word"
  if (ext === "xlsx" || ext === "xls") return "Excel"
  if (ext === "aef") return "Argus AEF"
  if (ext === "csv") return /argus/i.test(fileName) ? "Argus CSV" : "CSV"
  return null
}

export interface ExtractedBudget {
  budgetYear: string
  rentableArea: string
  commencementDate: Date
  term: string
  rent: string
  escalation: string
  freeRent: string
  ti: string
  /** "parsed" when the values were read from the file, "placeholder" when the prototype supplied them. */
  source: "parsed" | "placeholder"
  /** Which fields were actually found in the file. */
  found: string[]
}

const PLACEHOLDER = { budgetYear: "2026", rentableArea: "12500", commencementDate: new Date(2026, 6, 1), term: "84", rent: "92", escalation: "3", freeRent: "6", ti: "85" }

const FIELD_PATTERNS: [keyof typeof PLACEHOLDER, RegExp][] = [
  ["rentableArea", /^(rentable (area|size)|rsf|area|size|sf|square feet)/i],
  ["term", /^(term|lease term|term months|term \(months\))/i],
  ["rent", /^(base rent|rent|starting rent|rent psf|rent \(\$\/sf)/i],
  ["escalation", /^(escalation|annual escalation|bumps?|rent growth)/i],
  ["freeRent", /^(free rent|abatement|free rent months)/i],
  ["ti", /^(ti|tenant improvements?|ti allowance|tia)/i],
  ["budgetYear", /^(budget year|year|fiscal year)/i],
]

const numeric = (s: string) => { const n = Number(s.replace(/[$,%\s]/g, "")); return s.trim() !== "" && Number.isFinite(n) ? String(n) : null }

/** Reads label and value pairs out of CSV text, either as rows (label, value) or as a header row with one data row. */
function readCsv(text: string): { values: Partial<Record<keyof typeof PLACEHOLDER, string>>; commencement: Date | null } {
  const rows = parseCsv(text)
  const values: Partial<Record<keyof typeof PLACEHOLDER, string>> = {}
  let commencement: Date | null = null
  const asDate = (s: string) => { const d = new Date(s); return Number.isNaN(d.getTime()) ? null : d }
  const take = (label: string, value: string) => {
    const l = label.trim()
    if (/commencement|start date/i.test(l)) { commencement = commencement ?? asDate(value.trim()); return }
    const hit = FIELD_PATTERNS.find(([, re]) => re.test(l))
    const n = numeric(value)
    if (hit && n !== null && !(hit[0] in values)) values[hit[0]] = n
  }
  rows.forEach(r => { if (r.length >= 2) take(r[0], r[1]) })
  if (rows.length >= 2) rows[0].forEach((h, i) => { if (rows[1][i] !== undefined) take(h, rows[1][i]) })
  return { values, commencement }
}

/** Reads what it can from the file. Always resolves, so the form can fill in and let the user review. */
export async function readBudgetFile(file: File): Promise<ExtractedBudget> {
  const kind = importKindOf(file.name)
  if (kind === "CSV" || kind === "Argus CSV") {
    try {
      const { values, commencement } = readCsv(await file.text())
      const found = [...Object.keys(values), ...(commencement ? ["commencementDate"] : [])]
      if (found.length) {
        return {
          budgetYear: values.budgetYear ?? "", rentableArea: values.rentableArea ?? "", commencementDate: commencement ?? PLACEHOLDER.commencementDate,
          term: values.term ?? "", rent: values.rent ?? "", escalation: values.escalation ?? "", freeRent: values.freeRent ?? "", ti: values.ti ?? "",
          source: "parsed", found,
        }
      }
    } catch { /* fall through to the placeholder */ }
  }
  return { ...PLACEHOLDER, source: "placeholder", found: [] }
}

/** The terms the file actually held, so a version never shows a value the file did not have. */
export function termsFound(f: ExtractedBudget) {
  const has = (k: string) => f.source === "placeholder" || f.found.includes(k)
  return {
    rentableArea: has("rentableArea") ? f.rentableArea : "", term: has("term") ? f.term : "", rent: has("rent") ? f.rent : "",
    escalation: has("escalation") ? f.escalation : "", freeRent: has("freeRent") ? f.freeRent : "", ti: has("ti") ? f.ti : "",
    source: f.source,
  }
}
