import * as React from "react"

// Appraisal documents (PDFs attached to an appraisal) and who can see an appraisal. Document details are kept in this browser; the files themselves only last for the session.

export type AppraisalVisibility = "Everyone in the organization" | "Owners and asset managers only" | "Hidden from brokers and third parties"
export const APPRAISAL_VISIBILITY: AppraisalVisibility[] = ["Everyone in the organization", "Owners and asset managers only", "Hidden from brokers and third parties"]
export const DEFAULT_APPRAISAL_VISIBILITY: AppraisalVisibility = "Everyone in the organization"

export interface AppraisalDoc { id: string; name: string; bytes: number; addedOn: string }

const KEY = "vts-appraisal-docs"
let current: Record<string, AppraisalDoc[]> = (() => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") } catch { return {} }
})()
// The files for this session, so a document can be opened right after it is attached.
const files = new Map<string, File>()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const emit = () => {
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}

export function addAppraisalDoc(appraisalId: string, file: File) {
  const d = new Date()
  const doc: AppraisalDoc = {
    id: `adoc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: file.name, bytes: file.size,
    addedOn: `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`,
  }
  files.set(doc.id, file)
  current = { ...current, [appraisalId]: [...(current[appraisalId] ?? []), doc] }
  emit()
}
export function removeAppraisalDoc(appraisalId: string, docId: string) {
  files.delete(docId)
  current = { ...current, [appraisalId]: (current[appraisalId] ?? []).filter(d => d.id !== docId) }
  emit()
}
export const appraisalDocFile = (docId: string) => files.get(docId)

const EMPTY: AppraisalDoc[] = []
export const useAppraisalDocs = () => React.useSyncExternalStore(subscribe, () => current)
export const docsOf = (all: Record<string, AppraisalDoc[]>, id: string) => all[id] ?? EMPTY

export const fileSizeLabel = (bytes: number) => (bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)
