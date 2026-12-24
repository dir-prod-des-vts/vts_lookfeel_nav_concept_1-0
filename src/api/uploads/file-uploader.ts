// The one place the host app plugs in file storage. The real flow sends the file bytes straight from the browser to
// Cloudinary (tag `document_vault`, signed by the app's CloudinaryService), then posts the returned metadata to the API.
// This prototype has no signing contract, so the host registers its own uploader once at startup:
//
//   configureFileUploader({ upload: ({ file, onProgress, signal }) => reimaginedCloudinary.upload(file, { onProgress, signal }) })
//
// Mock mode ignores it and simulates the transfer. Live mode refuses to upload until one is registered.
import type { CloudinaryFileWire } from "./wire"

export interface FileUploadRequest {
  file: File
  /** 0 to 100. */
  onProgress: (percent: number) => void
}

export interface FileUploader {
  /** Resolves with the storage metadata the API needs (`public_id`, `resource_type`, `format`, `version`, `filename`). Rejects on failure; the caller retries. */
  upload: (req: FileUploadRequest) => Promise<CloudinaryFileWire>
}

let current: FileUploader | null = null

/** Registers the host's uploader. Call once at app startup in live mode. */
export const configureFileUploader = (uploader: FileUploader | null) => { current = uploader }
export const getFileUploader = () => current
export const hasFileUploader = () => current !== null
