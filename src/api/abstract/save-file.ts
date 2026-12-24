import type { ExportFile } from "./ui-model"

/** Hands a finished export or download to the browser: a Blob is saved under its name, a URL is opened. */
export function saveExportFile(file: ExportFile) {
  if (file.blob) {
    const url = URL.createObjectURL(file.blob)
    const a = document.createElement("a")
    a.href = url
    a.download = file.fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } else if (file.url) {
    const a = document.createElement("a")
    a.href = file.url
    a.download = file.fileName
    a.rel = "noopener"
    document.body.appendChild(a)
    a.click()
    a.remove()
  }
}
