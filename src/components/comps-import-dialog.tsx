import { parseCsv } from "@/lib/parse-csv"
import type { RecordValues } from "@/components/record-form-dialog"

// Reads comps from a CSV file for Comps AI. The columns match the comps export, so an exported file imports back in.

export const COMP_IMPORT_HEADER = ["Label", "Tenant", "Location", "Submarket", "Deal type", "Lease type", "SF", "Term (mo)", "Rent/SF/yr", "TI/SF", "Free rent (mo)", "Executed", "Commencement", "Suite", "Visibility"]

const FIELD_OF: Record<string, string> = {
  Label: "label", Tenant: "tenant", Location: "currentAddress", Submarket: "citySubmarket", "Deal type": "dealType", "Lease type": "leaseType",
  SF: "sf", "Term (mo)": "term", "Rent/SF/yr": "rent", "TI/SF": "ti", "Free rent (mo)": "freeRent", Executed: "executedDate", Commencement: "lcd", Suite: "suite", Visibility: "visibility",
}

/** Converts a file's text into form values, or the reasons rows were refused. */
export function readCompRows(text: string): { rows: RecordValues[]; errors: string[] } {
  const table = parseCsv(text)
  if (table.length < 2) return { rows: [], errors: ["The file has no data rows"] }
  const header = table[0].map(h => h.trim())
  const missing = ["Tenant", "SF", "Term (mo)", "Rent/SF/yr"].filter(h => !header.includes(h))
  if (missing.length) return { rows: [], errors: [`Missing columns: ${missing.join(", ")}`] }
  const rows: RecordValues[] = []
  const errors: string[] = []
  table.slice(1).forEach((cells, i) => {
    const v: RecordValues = { industry: "", escaType: "", escaValue: "", note: "" }
    header.forEach((h, c) => { const key = FIELD_OF[h]; if (key) v[key] = (cells[c] ?? "").trim() })
    const line = i + 2
    const positive = (k: string) => Number(v[k]) > 0
    if (!v.tenant) errors.push(`Row ${line}: tenant is required`)
    else if (!positive("sf") || !positive("term") || !positive("rent")) errors.push(`Row ${line}: size, term and rent must be above zero`)
    else rows.push({ ...v, leaseType: v.leaseType || "Full service", dealType: v.dealType || "New deal" })
  })
  return { rows, errors }
}
