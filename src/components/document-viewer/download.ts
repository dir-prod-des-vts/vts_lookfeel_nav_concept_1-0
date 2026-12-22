import { docPages, type ViewerDoc } from "@/lib/abstract-data"
import type { Lease } from "@/components/leases-page"

/** Mocked download: the document text is generated in the browser and saved as a text file. */
export function downloadDocument(doc: ViewerDoc, lease?: Lease, assetName?: string): string {
  const text = docPages(doc, lease, assetName)
    .map(p => `Page ${p.page}\n\n${p.paragraphs.map(par => `${par.heading ? `${par.heading}\n` : ""}${par.text}`).join("\n\n")}`)
    .join("\n\n----\n\n")
  const name = `${doc.filename.replace(/\.[a-z0-9]+$/i, "")}.txt`
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }))
  const a = document.createElement("a")
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return name
}
