import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { Lease } from "@/components/leases-page"
import { docPages, fmtDate, type AbstractField, type Citation, type ViewerDoc } from "@/lib/abstract-data"
import { Clock, FileText } from "lucide-react"

// Search results for the viewer navigation panel: abstract field matches and matches inside the
// text of every document in the set. Pure matching lives in the helpers below.

export interface PdfMatch {
  docId: string; category: string; filename: string; page: number; para: string; text: string
  /** Text around the occurrence, and the occurrence itself, for the result snippet. */
  contextBefore: string; matchedText: string; contextAfter: string; occurrence: number
}

const CONTEXT_CHARS = 40

/** One result per occurrence of the query in the text of every document (case-insensitive). */
export function findDocumentMatches(query: string, docs: ViewerDoc[], lease?: Lease, assetName?: string): PdfMatch[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return docs.flatMap(d =>
    docPages(d, lease, assetName).flatMap(p =>
      p.paragraphs.flatMap(par => {
        const lower = par.text.toLowerCase()
        const out: PdfMatch[] = []
        let i = lower.indexOf(q)
        while (i !== -1) {
          const end = i + q.length
          out.push({
            docId: d.id, category: d.category, filename: d.filename, page: p.page, para: par.id, text: par.text,
            contextBefore: par.text.slice(Math.max(0, i - CONTEXT_CHARS), i), matchedText: par.text.slice(i, end),
            contextAfter: par.text.slice(end, end + CONTEXT_CHARS), occurrence: out.length,
          })
          i = lower.indexOf(q, end)
        }
        return out
      }),
    ),
  )
}

/** What the viewer shows for a field value: silent fields read 'Silent'. */
export const fieldDisplayValue = (f: AbstractField) => (f.silent ? "Silent" : f.value)

/** Abstract fields whose label or value contains the query. */
export function findFieldMatches(query: string, fields: AbstractField[], hideSilent: boolean): AbstractField[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return fields.filter(f => (!hideSilent || !f.silent) && `${f.label} ${fieldDisplayValue(f)}`.toLowerCase().includes(q))
}

export const resultsCountText = (n: number) => `${n} result(s) found`

/** Wraps each occurrence of the query in a mark element. */
export function HighlightedText({ text, query, className, activeOccurrence, activeId }: { text: string; query: string; className?: string; activeOccurrence?: number; activeId?: string }) {
  const q = query.trim()
  if (!q) return <span className={className}>{text}</span>
  const lower = text.toLowerCase()
  const needle = q.toLowerCase()
  const parts: React.ReactNode[] = []
  let from = 0
  let i = lower.indexOf(needle)
  let k = 0
  while (i !== -1) {
    if (i > from) parts.push(text.slice(from, i))
    const isActive = k === activeOccurrence
    parts.push(<mark key={k} id={isActive ? activeId : undefined} data-active-match={isActive ? "true" : undefined} className={cn("rounded-sm", isActive ? "bg-primary text-primary-foreground" : "bg-primary/20 text-foreground")}>{text.slice(i, i + needle.length)}</mark>)
    k++
    from = i + needle.length
    i = lower.indexOf(needle, from)
  }
  if (from < text.length) parts.push(text.slice(from))
  return <span className={className}>{parts}</span>
}

export interface ViewerSearchResultsProps extends React.ComponentProps<"div"> {
  query: string
  fieldMatches: AbstractField[]
  pdfMatches: PdfMatch[]
  /** Field matches that are listed elsewhere (filtered in the abstract tree) still count toward the total. */
  extraCount?: number
  onOpenField: (f: AbstractField) => void
  onOpenMatch: (m: PdfMatch) => void
}

export const ViewerSearchResults = React.forwardRef<HTMLDivElement, ViewerSearchResultsProps>(function ViewerSearchResults(
  { query, fieldMatches, pdfMatches, extraCount = 0, onOpenField, onOpenMatch, className, ...props }, ref,
) {
  const total = fieldMatches.length + pdfMatches.length + extraCount
  // Grouped by document, then by page.
  const docGroups = new Map<string, { category: string; filename: string; pages: Map<number, PdfMatch[]> }>()
  for (const m of pdfMatches) {
    const g = docGroups.get(m.docId) ?? { category: m.category, filename: m.filename, pages: new Map<number, PdfMatch[]>() }
    g.pages.set(m.page, [...(g.pages.get(m.page) ?? []), m])
    docGroups.set(m.docId, g)
  }
  return (
    <div ref={ref} className={cn("flex flex-col gap-4 py-3", className)} {...props}>
      <p role="status" className="text-sm font-medium text-foreground">{resultsCountText(total)}</p>
      {total === 0 && <p className="text-sm text-muted-foreground">No matches found</p>}
      {fieldMatches.length > 0 && (
        <section aria-label="Abstract fields" className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold text-foreground">Abstract fields</h3>
          <ul className="flex flex-col gap-1">
            {fieldMatches.map(f => (
              <li key={f.path}>
                <Button variant="outline" className="h-auto w-full flex-col items-start gap-0.5 px-2.5 py-1.5 text-left whitespace-normal" onClick={() => onOpenField(f)}>
                  <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
                    <HighlightedText text={f.label} query={query} />
                    {f.history && f.history.length > 1 && <Clock className="size-3 text-primary" aria-label={`${f.history.length} versions`} />}
                  </span>
                  <span className="text-sm"><HighlightedText text={fieldDisplayValue(f)} query={query} /></span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {pdfMatches.length > 0 && (
        <section aria-label="Document" className="flex flex-col gap-1.5">
          <h3 className="text-xs font-semibold text-foreground">Document (PDF)</h3>
          {Array.from(docGroups.entries()).map(([docId, g]) => (
            <div key={docId} className="flex flex-col gap-1">
              <div className="flex flex-col">
                <p className="flex items-center gap-1 text-xs font-medium text-foreground"><FileText className="size-3" />{g.category}</p>
                <p className="text-xs text-muted-foreground">{g.filename}</p>
              </div>
              {Array.from(g.pages.entries()).map(([page, matches]) => (
                <div key={page} className="flex flex-col gap-1">
                  <h4 className="text-xs font-medium text-muted-foreground">Page {page}</h4>
                  <ul className="flex flex-col gap-1">
                    {matches.map(m => (
                      <li key={`${m.docId}-${m.page}-${m.para}-${m.occurrence}`}>
                        <Button variant="outline" className="h-auto w-full items-start px-2.5 py-1.5 text-left whitespace-normal" onClick={() => onOpenMatch(m)}>
                          <span className="text-xs font-normal">
                            ...{m.contextBefore}<mark className="rounded-sm bg-primary/20 text-foreground">{m.matchedText}</mark>{m.contextAfter}...
                          </span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </section>
      )}
    </div>
  )
})

export const matchCitation = (m: PdfMatch): Citation => ({ category: m.category, page: m.page, para: m.para })
export const docLabel = (d: ViewerDoc) => `${d.category}, ${d.filename}, ${fmtDate(d.uploaded)}`
