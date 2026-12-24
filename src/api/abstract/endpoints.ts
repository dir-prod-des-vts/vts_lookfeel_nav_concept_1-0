import { ApiError, endpoint, http } from "../client"
import { ROUTES } from "../routes"
import { documentTypeLabel, getSnapshot, simulateFailure, uploadSuccessMessage, UPLOAD_FAILED_COPY } from "@/data/abstraction"
import type { WireAbstract, WireDocumentUrl, WireExcelExportResponse, WirePdfExportRequest } from "./wire"
import { toAbstractView, toExcelRequest, toViewerDocument } from "./adapters"
import { answerQuestion } from "./chat"
import { buildMockExport } from "./mock-export"
import { addMockUploads, mockAbstractWire, mockDocumentText, resolveMock } from "./mock"
import type {
  AbstractUploadFile, AbstractUploadResult, AbstractView, ChatAnswer, DocumentMatch, ExportFile, ExportJob, ExportKind, ExportOptions, ViewerDocRef, ViewerDocument,
} from "./ui-model"

// One function per real route. In mock mode they read the sample data; in live mode they call the API routes.
// They return UI models (wire -> adapter runs inside), so hooks stay trivial.

/** How a caller names an abstract. In live mode only `abstractId` is used. The rest lets the mock find the sample lease. */
export type AbstractRef = string | { abstractId?: string | null; leaseId?: string | null; tenantName?: string | null; assetName?: string | null; canUpload?: boolean }

export const normalizeRef = (ref: AbstractRef): Exclude<AbstractRef, string> => (typeof ref === "string" ? { abstractId: ref } : ref)
export const abstractRefKey = (ref: AbstractRef) => { const r = normalizeRef(ref); return [r.abstractId ?? null, r.leaseId ?? null, r.tenantName ?? null, r.assetName ?? null] }


// ─── Abstract ─────────────────────────────────────────────────────────────────

// An armed failure is consumed once, but the same request repeated right away (React StrictMode runs query effects
// twice in dev) must fail too, otherwise the discarded first run would eat the failure and the error state never shows.
const FAIL_REPEAT_MS = 150
let lastFailure: { key: string; at: number } | null = null

/** GET abstractById */
export const showAbstract = endpoint<[AbstractRef], AbstractView>({
  mock: ref => {
    const snap = getSnapshot()
    const refKey = JSON.stringify(abstractRefKey(ref))
    const repeat = lastFailure !== null && lastFailure.key === refKey && Date.now() - lastFailure.at < FAIL_REPEAT_MS
    if (snap.failNext === "load_abstract" || repeat) {
      if (snap.failNext === "load_abstract") simulateFailure(null)
      lastFailure = { key: refKey, at: Date.now() }
      throw new ApiError("Unable to load abstract data.", 500)
    }
    const resolved = resolveMock(normalizeRef(ref))
    if (!resolved) throw new ApiError("Unable to load abstract data.", 404)
    return toAbstractView(mockAbstractWire(resolved))
  },
  live: async ref => {
    const r = normalizeRef(ref)
    // UNKNOWN: there is no lease id to abstract id lookup. The doc vault documents carry `abstract_id`, pass that.
    if (!r.abstractId) throw new ApiError("This lease has no abstract.", 404)
    const wire = await http<WireAbstract>("GET", ROUTES.abstractById(encodeURIComponent(r.abstractId)))
    return toAbstractView(wire, { canUpload: r.canUpload })
  },
})

// ─── Upload ───────────────────────────────────────────────────────────────────

export interface UploadToAbstractInput { abstract: AbstractRef; tenantName: string; files: AbstractUploadFile[] }

/**
 * Adds documents to the abstract. Mock: they join the lease as processing and the modified date moves.
 * MOCKED in live mode: the real flow uploads files to Cloudinary, then POSTs the metadata to the doc vault tenant
 * document route (which also starts the abstraction task server side). That flow lives in the doc vault data layer
 * (src/api/doc-vault). UNKNOWN: which route attaches documents to an existing abstract (the task drawer route,
 * POST taskDocuments, takes `files[]: { public_id, filename, document_type }`).
 */
export const uploadToAbstract = endpoint<[UploadToAbstractInput], AbstractUploadResult>({
  mock: ({ abstract, tenantName, files }) => {
    if (getSnapshot().failNext === "upload") { simulateFailure(null); throw new ApiError(UPLOAD_FAILED_COPY, 500) }
    const resolved = resolveMock(normalizeRef(abstract))
    if (!resolved) throw new ApiError("Unable to load abstract data.", 404)
    if (!resolved.canUpload) throw new ApiError("You have view-only access.", 403)
    if (!files.length) throw new ApiError(UPLOAD_FAILED_COPY, 422)
    const count = addMockUploads(resolved.lease.id, files)
    return { count, message: uploadSuccessMessage(count, tenantName) }
  },
  live: async ({ files }) => {
    // No confirmed route attaches documents to an existing abstract, so live mode fails honestly instead of reporting success.
    // Wire it with the vault upload (createProfileUploads in src/api/uploads) or the task route once the backend confirms which.
    if (!files.length) throw new ApiError(UPLOAD_FAILED_COPY, 422)
    throw new ApiError("Uploading to an abstract is not connected yet.", 501)
  },
})

// ─── Viewer ───────────────────────────────────────────────────────────────────

/** GET documentView. The signed URL expires in 90 seconds, so fetch it when the document is shown. */
const signedUrl = (publicId: string, download = false) => http<WireDocumentUrl>("GET", (download ? ROUTES.documentDownload : ROUTES.documentView)(encodeURI(publicId))).then(r => r.url)

/**
 * The file to render and, in mock mode, its paragraph text. In live mode `pages` is empty: the real API has no text
 * endpoint (CAPABILITIES.citationParagraphs), so the viewer draws the PDF and the citation boxes.
 */
export const getViewerDocument = endpoint<[ViewerDocRef], ViewerDocument>({
  mock: ref => toViewerDocument(ref.id, null, mockDocumentText(ref)),
  live: async ref => {
    if (!ref.publicId) throw new ApiError("Document not found", 404)
    return toViewerDocument(ref.id, await signedUrl(ref.publicId), undefined)
  },
})

const CONTEXT_CHARS = 40

/**
 * One match per occurrence of the query in the text of the given documents (case-insensitive).
 * MOCKED in live mode as an empty result: UNKNOWN, there is no verified full text search route. Field matches still work (they are client side).
 */
export const searchDocuments = endpoint<[ViewerDocRef[], string], DocumentMatch[]>({
  mock: (refs, query) => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return refs.flatMap(d => mockDocumentText(d).pages.flatMap(p => p.paragraphs.flatMap(par => {
      const lower = par.text.toLowerCase()
      const out: DocumentMatch[] = []
      let i = lower.indexOf(q)
      while (i !== -1) {
        const end = i + q.length
        out.push({
          docId: d.id, category: documentTypeLabel(d.category), filename: d.filename, page: p.page, para: par.id, text: par.text,
          contextBefore: par.text.slice(Math.max(0, i - CONTEXT_CHARS), i), matchedText: par.text.slice(i, end),
          contextAfter: par.text.slice(end, end + CONTEXT_CHARS), occurrence: out.length,
        })
        i = lower.indexOf(q, end)
      }
      return out
    })))
  },
  live: async () => [], // MOCKED: no full text search route is verified
})

export interface AskChatInput { question: string; doc: ViewerDocRef; abstract: AbstractRef; abstracted: boolean }

/**
 * The viewer chat. MOCKED in live mode too: no chat route is verified, so the answer is built from the abstract the
 * live API returned (a rule based answerer, see chat.ts). Swap the body for a request when the backend ships one.
 */
export const askChat = endpoint<[AskChatInput], ChatAnswer>({
  mock: i => answer(i, showMock(i.abstract)),
  live: async i => answer(i, await showAbstract(i.abstract).catch(() => undefined)),
})
function showMock(ref: AbstractRef): AbstractView | undefined {
  const resolved = resolveMock(normalizeRef(ref))
  return resolved ? toAbstractView(mockAbstractWire(resolved)) : undefined
}
function answer(i: AskChatInput, abstract: AbstractView | undefined): ChatAnswer {
  const pages = mockDocumentText(i.doc).pages // MOCKED in live mode: text for the non abstracted answers
  return answerQuestion({ question: i.question, doc: i.doc, abstract, abstracted: i.abstracted, pages })
}

/** Download a document. Mock: the text of the document as a .txt file. Live: the signed download URL. */
export const downloadDocument = endpoint<[ViewerDocRef], ExportFile>({
  mock: ref => {
    const text = mockDocumentText(ref).pages
      .map(p => `Page ${p.page}\n\n${p.paragraphs.map(par => `${par.heading ? `${par.heading}\n` : ""}${par.text}`).join("\n\n")}`)
      .join("\n\n----\n\n")
    return { fileName: `${ref.filename.replace(/\.[a-z0-9]+$/i, "")}.txt`, blob: new Blob([text], { type: "text/plain" }) }
  },
  live: async ref => {
    if (!ref.publicId) throw new ApiError("Document not found", 404)
    return { fileName: ref.filename, url: await signedUrl(ref.publicId, true) }
  },
})

// ─── Exports (PDF and Excel) ──────────────────────────────────────────────────

// Both exports are server jobs. Step one (startExport) starts the job. Step two (awaitExport) resolves when the file
// is ready. Mock mode builds the file in the browser, so step two resolves at once.

export interface StartExportInput { view: AbstractView; kind: ExportKind; options: ExportOptions }

const requestId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `req-${Date.now()}-${Math.round(Math.random() * 1e6)}`)
const today = () => new Date().toISOString().slice(0, 10)

const mockFiles = new Map<string, ExportFile>()

/**
 * PDF: POST pdfExport (200, empty body, the file follows on a websocket).
 * Excel: POST excelExport (200 `{ id }`, the file follows on the report channel).
 * 403 without access, 422 when the Excel payload is over the caps (10000 rows).
 */
export const startExport = endpoint<[StartExportInput], ExportJob>({
  mock: ({ view, kind, options }) => {
    if (getSnapshot().failNext === "export") { simulateFailure(null); throw new ApiError("Unable to download abstract. Please try again.", 500) }
    const job: ExportJob = { id: requestId(), kind, requestId: requestId(), options }
    mockFiles.set(job.id, buildMockExport(kind, view, options))
    return job
  },
  live: async ({ view, kind, options }) => {
    const rid = requestId()
    if (kind === "pdf") {
      const body: WirePdfExportRequest = { abstract_id: view.abstractId, original_request_id: rid, hide_silent_fields: options.hideSilent }
      await http<void>("POST", ROUTES.pdfExport, { body })
      return { id: rid, kind, requestId: rid, options }
    }
    const res = await http<WireExcelExportResponse>("POST", ROUTES.excelExport, { body: toExcelRequest(view, options, rid, today()) })
    return { id: String(res.id), kind, requestId: rid, options }
  },
})

interface Waiter { resolve: (f: ExportFile) => void; reject: (e: ApiError) => void; timer: ReturnType<typeof setTimeout> }
const waiters = new Map<string, Waiter>()
const EXPORT_TIMEOUT_MS = 5 * 60 * 1000

/**
 * Called by whatever listens to the real completion signal: the websocket event (`url_to_pdf`, `finished`) for PDF and
 * the report channel for Excel. Pass the `requestId` of the job. UNKNOWN: the payload shapes of
 * both channels, so nothing in this repo calls it yet. For Excel the file can be fetched at exportDownload.
 */
export function completeExport(requestId: string, result: ExportFile | ApiError) {
  const w = waiters.get(requestId)
  if (!w) return
  clearTimeout(w.timer)
  waiters.delete(requestId)
  if (result instanceof ApiError) w.reject(result)
  else w.resolve(result)
}

/** Resolves with the file once it is ready. */
export const awaitExport = endpoint<[ExportJob], ExportFile>({
  mock: job => {
    const file = mockFiles.get(job.id)
    mockFiles.delete(job.id)
    if (!file) throw new ApiError("Unable to download abstract. Please try again.", 500)
    return file
  },
  live: job => new Promise<ExportFile>((resolve, reject) => {
    const timer = setTimeout(() => { waiters.delete(job.requestId); reject(new ApiError("Unable to download abstract. Please try again.", 504)) }, EXPORT_TIMEOUT_MS)
    waiters.set(job.requestId, { resolve, reject, timer })
  }),
})
