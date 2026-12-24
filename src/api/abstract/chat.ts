import type { AbstractField, AbstractView, ChatAnswer, Citation, ViewerDocRef, ViewerPage } from "./ui-model"
import { allFields } from "./ui-model"
import { documentTypeLabel } from "@/data/abstraction"

// A rule based answerer over the loaded abstract and the document text. It is the mock of the viewer chat.
// MOCKED in live mode too: no chat endpoint exists in the verified API, so the same answers are built from the
// abstract the live API returned. Replace `answerQuestion` with a call when the backend ships one.

const STOPWORDS = new Set(["the", "does", "what", "when", "are", "any", "how", "much", "for", "this", "that", "there", "with", "and", "our", "lease", "tenant", "have", "has", "and", "from", "about", "tell", "give"])
// Compare words by their first five letters, so "expire" finds "expiration" and "options" finds "option".
const tokens = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 && !STOPWORDS.has(w)).map(w => w.slice(0, 5))
// Document categories read as sentence case in copy, except acronyms like SNDA.
const catLabel = (c: string) => (c === c.toUpperCase() ? c : c.toLowerCase())

/** Paths of the fields the "summarize" answer lists, in order. */
const SUMMARY_PATHS = ["overview.premises.suite", "overview.term.lease_commencement_date", "overview.term.expiration_date", "economics.base_rent.psf", "rights.options.renewal"]

export interface ChatContext {
  question: string
  doc: ViewerDocRef
  abstract?: AbstractView
  abstracted: boolean
  pages: ViewerPage[]
}

const paragraphCitation = (doc: ViewerDocRef, page: number, para: string, text: string): Citation => ({
  documentId: doc.id, page, boxes: [], paragraphId: para, paragraphText: text,
})

export function answerQuestion({ question: q, doc, abstract, abstracted, pages }: ChatContext): ChatAnswer {
  const fields: AbstractField[] = abstract ? allFields(abstract) : []
  const category = documentTypeLabel(doc.category)
  const qt = tokens(q)
  if (/summar|overview|key terms/i.test(q)) {
    if (abstracted) {
      const pick = SUMMARY_PATHS.map(p => fields.find(f => f.path === p)).filter((f): f is AbstractField => Boolean(f))
      return { content: `Here is the short version for **${abstract?.tenant.name ?? "this tenant"}**:\n${pick.map(f => `**${f.label}:** ${f.value}`).join("\n")}`, citations: pick.flatMap(f => (f.citation ? [f.citation] : [])).slice(0, 3) }
    }
    const first = pages[0]
    const par = first?.paragraphs.find(p => p.id === "body") ?? first?.paragraphs[0]
    return { content: `This ${catLabel(category)} is stored but not abstracted. In short: ${par?.text ?? ""}`, citations: [paragraphCitation(doc, 1, "body", par?.text ?? "")] }
  }
  if (abstracted) {
    const scored = fields
      .filter(f => !f.silent)
      .map(f => ({ f, score: tokens(f.label).filter(w => qt.includes(w)).length * 2 + tokens(f.value).filter(w => qt.includes(w)).length }))
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
    if (scored.length) {
      return {
        content: scored.map(x => `**${x.f.label}:** ${x.f.value}${x.f.history.length > 1 ? ` This value changed in the amendment. It was ${x.f.history[0].value}.` : ""}`).join("\n"),
        citations: scored.flatMap(x => (x.f.citation ? [x.f.citation] : [])),
      }
    }
    return { content: "I could not find that in the abstract for this lease. Try asking about rent, term, options, termination or assignment.", citations: [] }
  }
  const hit = pages.flatMap(p => p.paragraphs.map(par => ({ p: p.page, par, score: tokens(par.text).filter(w => qt.includes(w)).length })))
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score)[0]
  if (hit) return { content: `From this document: ${hit.par.text}`, citations: [paragraphCitation(doc, hit.p, hit.par.id, hit.par.text)] }
  return { content: "I could not find that in this document. This one is not abstracted, so I can only read its text.", citations: [] }
}
