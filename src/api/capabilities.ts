import { isLive } from "./client"

// Fields and features the prototype shows that the real API does not provide yet (see the handoff docs).
// In mock mode they stay on, so the designs are unchanged. In live mode they turn off until the backend adds them,
// and the UI hides them instead of showing empty cells. Flip a flag to true when the field ships.
const mockOnly = (shipped: boolean) => !isLive || shipped

export const CAPABILITIES = {
  /** Per document modified date. The API only has the uploaded date. */
  documentModified: mockOnly(false),
  /** Per document uploader name. */
  documentUploader: mockOnly(false),
  /** Per document file size. */
  documentSize: mockOnly(false),
  /** Spaces on each document row. The API has spaces per tenant group only. */
  documentSpaces: mockOnly(false),
  /** Approve and decline on a task. Backend stubs, and the approval_requested status does not exist there. */
  taskApproval: mockOnly(false),
  /** Citation highlights with category, page and paragraph. The API returns bounding boxes. */
  citationParagraphs: mockOnly(false),
  /** Uploading real file bytes. The live flow posts Cloudinary metadata, which is not wired yet. */
  cloudinaryUpload: mockOnly(false), // becomes true when the host registers a FileUploader (src/api/uploads/file-uploader.ts); use hasFileUploader() for the live check
  /** New task and New doc set. The legacy page has no create controls: tasks come from vault uploads. */
  createTaskAndDocSet: mockOnly(false),
  /** Full text search inside documents. Field search is client side and always works. */
  documentTextSearch: mockOnly(false),
  /** Notes on critical dates. The API has none. */
  criticalDateNotes: mockOnly(false),
} as const

export type Capability = keyof typeof CAPABILITIES
