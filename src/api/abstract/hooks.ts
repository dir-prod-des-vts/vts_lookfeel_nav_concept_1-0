import * as React from "react"
import { isLive } from "../client"
import { useApiMutation, useApiQuery, type QueryResult } from "../use-api"
import {
  abstractRefKey, askChat, awaitExport, downloadDocument, getViewerDocument, normalizeRef, searchDocuments, showAbstract, startExport, uploadToAbstract,
  type AbstractRef,
} from "./endpoints"
import { fieldHistory } from "./adapters"
import { subscribeMock } from "./mock"
import type {
  AbstractDocument, AbstractField, AbstractUploadFile, AbstractUploadResult, AbstractView, ChatAnswer, CriticalDate, DocumentMatch, ExportFile, ExportKind, ExportOptions,
  FieldVersion, TimelineEvent, ViewerDocRef, ViewerDocument,
} from "./ui-model"

// Hooks for the Abstract page and the document viewer. Reads return { data, isLoading, isFetching, error, refetch }.
// Writes return { mutate, isPending, error, reset }, and mutate never throws.

const ABSTRACT_KEY = "abstract"
const VIEWER_KEY = "abstract-viewer"

// A mock endpoint is synchronous and can throw before it returns a promise. Turn that into a rejection.
const safe = <T,>(f: () => Promise<T>) => (): Promise<T> => { try { return f() } catch (e) { return Promise.reject(e) } }

/** Refetch when the sample data changes (upload, flags, user). Mock only: live data refetches on invalidate. */
const mockSubscribe = isLive ? undefined : subscribeMock

// ─── Abstract ─────────────────────────────────────────────────────────────────

/**
 * The abstract: categories, sections and fields with status, history and citations, plus documents, timeline and
 * critical dates, in the UI model. Pass an abstract id, or `{ abstractId, leaseId, tenantName, assetName, canUpload }`.
 * Pass null to wait (the query stays idle).
 */
export function useAbstract(ref: AbstractRef | null | undefined): QueryResult<AbstractView> {
  const key = ref ? abstractRefKey(ref) : null
  return useApiQuery([ABSTRACT_KEY, key], safe(() => showAbstract(ref as AbstractRef)), { enabled: !!ref, subscribe: mockSubscribe })
}

const select = <T,>(q: QueryResult<AbstractView>, pick: (v: AbstractView) => T): QueryResult<T> => ({ ...q, data: q.data ? pick(q.data) : undefined })

/** The documents of the abstract, with their status. */
export function useAbstractDocuments(ref: AbstractRef | null | undefined): QueryResult<AbstractDocument[]> {
  return select(useAbstract(ref), v => v.documents)
}

/** Document timeline, newest first. The real API has no timeline: it is built from the documents' execution dates. */
export function useAbstractTimeline(ref: AbstractRef | null | undefined): QueryResult<TimelineEvent[]> {
  return select(useAbstract(ref), v => v.timeline)
}

/** The fixed critical dates grid. The real API's `critical_dates` is empty: the rows come from field values. */
export function useCriticalDates(ref: AbstractRef | null | undefined): QueryResult<CriticalDate[]> {
  return select(useAbstract(ref), v => v.criticalDates)
}

export interface FieldHistoryResult { field: AbstractField; versions: FieldVersion[] }

/**
 * The versions of one field across documents, newest first. In the real payload the history is embedded in the
 * field, so this reads it from an abstract you already loaded and makes no request.
 */
export function useFieldHistory(abstract: AbstractView | undefined, path: string | null | undefined): FieldHistoryResult | undefined {
  return React.useMemo(() => (abstract && path ? fieldHistory(abstract, path) : undefined), [abstract, path])
}

/** Adds documents to the abstract. On success the abstract is refetched. */
export function useUploadToAbstract(abstract: AbstractRef, tenantName: string) {
  return useApiMutation((files: AbstractUploadFile[]): Promise<AbstractUploadResult> => uploadToAbstract({ abstract, tenantName, files }), { invalidates: [[ABSTRACT_KEY]] })
}

// ─── Export and download ──────────────────────────────────────────────────────

export type ExportPhase = "idle" | "starting" | "waiting"

/**
 * PDF and Excel export. `mutate(view, kind, { hideSilent })` starts the server job, waits for the file and returns it
 * (`{ fileName, blob }` in mock mode, `{ fileName, url }` in live mode). Save it with `saveExportFile`. `phase` tells
 * whether the job is starting or the server is still building the file.
 */
export function useExportAbstract() {
  const [phase, setPhase] = React.useState<ExportPhase>("idle")
  const m = useApiMutation(async (view: AbstractView, kind: ExportKind, options: ExportOptions): Promise<ExportFile> => {
    setPhase("starting")
    try {
      const job = await startExport({ view, kind, options })
      setPhase("waiting")
      return await awaitExport(job)
    } finally { setPhase("idle") }
  })
  return { ...m, phase }
}

/** Download one document. Returns the file to save with `saveExportFile`. */
export function useDownloadDocument() {
  return useApiMutation((doc: ViewerDocRef): Promise<ExportFile> => downloadDocument(doc))
}

// ─── Viewer ───────────────────────────────────────────────────────────────────

/** What the viewer needs to show a document: the signed file URL (live) and the paragraph text (mock). Idle while `doc` is null. */
export function useViewerDocument(doc: ViewerDocRef | null | undefined): QueryResult<ViewerDocument> {
  const key = doc ? [doc.id, doc.publicId ?? null, doc.category, doc.abstractId ?? null, doc.leaseId ?? null, doc.tenantName ?? null] : null
  return useApiQuery([VIEWER_KEY, key], safe(() => getViewerDocument(doc as ViewerDocRef)), { enabled: !!doc, subscribe: mockSubscribe })
}

/** Text matches across the documents of the set. Idle while the query is empty. */
export function useDocumentSearch(docs: ViewerDocRef[], query: string): QueryResult<DocumentMatch[]> {
  const q = query.trim()
  return useApiQuery([VIEWER_KEY, "search", docs.map(d => d.id), q], safe(() => searchDocuments(docs, q)), { enabled: q.length > 0 })
}

/** Ask the viewer chat. `mutate(question)` resolves with the answer and its citations. */
export function useAskChat(abstract: AbstractRef, doc: ViewerDocRef, abstracted: boolean) {
  return useApiMutation((question: string): Promise<ChatAnswer> => askChat({ question, doc, abstract, abstracted }))
}

export { normalizeRef }
