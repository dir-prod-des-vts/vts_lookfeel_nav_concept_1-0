// Exports for the deals list. Excel exports download a CSV that opens in Excel, and PDF exports open a page to print or save as PDF.
import { downloadCsv } from "@/lib/export-csv"
import type { Deal } from "@/components/deals-page"

type Kind = "leasing-activity" | "portfolio" | "tenancy" | "tour" | "approval" | "retail"

const HEADERS: Record<Kind, { file: string; title: string; header: string[]; row: (d: Deal) => (string | number)[] }> = {
  "leasing-activity": {
    file: "leasing-activity", title: "Leasing activity",
    header: ["Tenant", "Deal type", "Asset", "Space", "Size (sf)", "Stage", "NER ($/sf/yr)", "Budget NER ($/sf/yr)", "Term (mo)", "Last updated"],
    row: d => [d.tenant, d.dealType, d.asset, [d.floor, d.space].filter(Boolean).join(", "), d.sf, d.stage, d.ner || "", d.budgetNer, d.term ?? "", d.lastUpdated],
  },
  portfolio: {
    file: "portfolio-data", title: "Portfolio data",
    header: ["Asset", "Tenant", "Size (sf)", "Stage", "Status"],
    row: d => [d.asset, d.tenant, d.sf, d.stage, d.status],
  },
  tenancy: {
    file: "tenancy-schedule", title: "Tenancy schedule",
    header: ["Asset", "Space", "Tenant", "Size (sf)", "Term (mo)", "NER ($/sf/yr)"],
    row: d => [d.asset, [d.floor, d.space].filter(Boolean).join(", "), d.tenant, d.sf, d.term ?? "", d.ner || ""],
  },
  tour: {
    file: "tour-activity", title: "Tour activity",
    header: ["Tenant", "Asset", "Stage", "Last updated"],
    row: d => [d.tenant, d.asset, d.stage, d.lastUpdated],
  },
  approval: {
    file: "approval-audit", title: "Approval audit",
    header: ["Tenant", "Asset", "Stage", "NER ($/sf/yr)", "Budget NER ($/sf/yr)", "Last updated"],
    row: d => [d.tenant, d.asset, d.stage, d.ner || "", d.budgetNer, d.lastUpdated],
  },
  retail: {
    file: "retail-sales", title: "Retail sales",
    header: ["Tenant", "Asset", "Size (sf)", "NER ($/sf/yr)"],
    row: d => [d.tenant, d.asset, d.sf, d.ner || ""],
  },
}

export type DealsExportKind = Kind

export function exportDealsCsv(kind: Kind, deals: Deal[]) {
  const def = HEADERS[kind]
  downloadCsv(`${def.file}.csv`, def.header, deals.map(def.row))
}

const esc = (v: string | number) => String(v).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string))

/** Opens a plain page of the same rows, ready to print or save as PDF. */
export function exportDealsPrint(kind: Kind, deals: Deal[]) {
  const def = HEADERS[kind]
  const w = window.open("", "_blank")
  if (!w) return false
  const head = def.header.map(h => `<th>${esc(h)}</th>`).join("")
  const body = deals.map(d => `<tr>${def.row(d).map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")
  const css = "body{font:13px system-ui;margin:24px}h1{font-size:18px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px;text-align:left}"
  w.document.write(`<!doctype html><title>${esc(def.title)}</title><style>${css}</style><h1>${esc(def.title)}</h1><table><tr>${head}</tr>${body}</table>`)
  w.document.close()
  w.focus()
  w.print()
  return true
}
