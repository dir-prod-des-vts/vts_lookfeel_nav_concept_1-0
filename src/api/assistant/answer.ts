import { getTenantDocumentGroups, getBuildingDocuments } from "../doc-vault/endpoints"
import { listTasks, listDocSets } from "../abstraction/endpoints"
import { showAbstract, type AbstractRef } from "../abstract/endpoints"
import { answerQuestion } from "../abstract/chat"
import { STATUS_LABEL, type LabeledStatus } from "@/data/abstraction"
import { DOCUMENT_STATUS_LABEL, type DocumentStatus } from "@/data/doc-vault"

// The header chat on Doc vault, Abstraction and the abstract page. There is no chat endpoint in the verified API, so
// the answers are built here by rules, from the data the same endpoints return (so they follow the page's data in mock
// and live mode). MOCKED: replace `answerPageQuestion` with a call when the backend ships a chat route.
// Every figure comes from the data. Nothing is made up.

export type AssistantScope =
  | { page: "doc-vault"; propertyIds: string[] }
  | { page: "abstraction"; assetNames?: string[] }
  | { page: "abstract"; ref: AbstractRef }

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const list = (names: string[], max = 5) => (names.length <= max ? names.join(", ") : `${names.slice(0, max).join(", ")} and ${names.length - max} more`)

const HINT_DV = "Try asking how many documents are processing, which tenants have no abstract, or what was uploaded most recently."
const HINT_AB = "Try asking how many tasks are waiting on the client, which status has the most tasks, or how many doc sets there are."

async function docVaultAnswer(q: string, propertyIds: string[]): Promise<string> {
  if (!propertyIds.length) return "There is no Doc vault asset selected, so I have nothing to look at."
  const per = await Promise.all(propertyIds.map(async id => ({ groups: await getTenantDocumentGroups({ property_id: id }), building: await getBuildingDocuments({ property_id: id }) })))
  const groups = per.flatMap(p => p.groups)
  const tenantDocs = groups.flatMap(g => g.documents.map(d => ({ ...d, tenant: g.name })))
  const buildingCount = per.reduce((n, p) => n + p.building.length, 0)
  const tenants = new Set(groups.map(g => g.tenant_id)).size
  const byStatus = (s: DocumentStatus) => tenantDocs.filter(d => d.status === s)
  const statusLine = (s: DocumentStatus) => {
    const docs = byStatus(s)
    const who = [...new Set(docs.map(d => d.tenant))]
    return docs.length === 0 ? `No tenant documents are ${DOCUMENT_STATUS_LABEL[s].toLowerCase()}.` : `${plural(docs.length, "tenant document")} ${docs.length === 1 ? "is" : "are"} ${DOCUMENT_STATUS_LABEL[s].toLowerCase()}, across ${plural(who.length, "tenant")}: ${list(who)}.`
  }
  if (/process/i.test(q)) return statusLine("processing")
  if (/out of scope|do not process|not processed/i.test(q)) return statusLine("do_not_process")
  if (/invalid/i.test(q)) return statusLine("invalid")
  if (/verified/i.test(q)) return statusLine("expert_verified")
  if (/(no|without|missing|yet).*abstract|abstract.*(missing|yet)|not abstracted/i.test(q)) {
    const without = [...new Set(groups.filter(g => g.documents.length > 0 && g.documents.every(d => !d.abstract_id)).map(g => g.name))]
    return without.length === 0 ? "Every tenant with documents has an abstract." : `${plural(without.length, "tenant")} ${without.length === 1 ? "has" : "have"} no abstract yet: ${list(without)}.`
  }
  if (/recent|latest|last|newest/i.test(q)) {
    const dated = tenantDocs.filter(d => d.uploaded_date).sort((a, b) => String(b.uploaded_date).localeCompare(String(a.uploaded_date)))[0]
    return dated ? `The most recent tenant document is ${dated.filename ?? "an unnamed file"} for ${dated.tenant}, uploaded ${dated.uploaded_date}.` : "No tenant documents have an upload date."
  }
  if (/how many|total|count|number/i.test(q) || /tenants?/i.test(q)) {
    return `There ${tenantDocs.length === 1 ? "is" : "are"} ${plural(tenantDocs.length, "tenant document")} from ${plural(tenants, "tenant")} and ${plural(buildingCount, "building document")}.`
  }
  return `This view has ${plural(tenantDocs.length, "tenant document")} from ${plural(tenants, "tenant")} and ${plural(buildingCount, "building document")}. ${HINT_DV}`
}

async function abstractionAnswer(q: string, assetNames?: string[]): Promise<string> {
  const params = { page: 1, page_size: 1, ...(assetNames?.length ? { asset_names: assetNames } : {}) }
  const [tasks, sets] = await Promise.all([listTasks(params), listDocSets(params)])
  const counts = tasks.data.status_counts
  const label = (k: string) => (STATUS_LABEL[k as LabeledStatus] ?? k).toLowerCase()
  const n = (k: string) => counts[k] ?? 0
  if (/client|question/i.test(q)) return `${plural(n("question_to_client"), "task")} ${n("question_to_client") === 1 ? "is" : "are"} waiting on a response from the client.`
  if (/work in progress|in progress|wip/i.test(q)) return `${plural(n("work_in_progress"), "task")} ${n("work_in_progress") === 1 ? "is" : "are"} in progress.`
  if (/complete|done|finished/i.test(q)) return `${plural(n("abstract_completed"), "task")} ${n("abstract_completed") === 1 ? "has" : "have"} a completed abstract.`
  if (/submitted|new\b/i.test(q)) return `${plural(n("submitted"), "task")} ${n("submitted") === 1 ? "is" : "are"} submitted and not started.`
  if (/doc(ument)?[ -]?sets?/i.test(q)) return `There ${sets.total_count === 1 ? "is" : "are"} ${plural(sets.total_count, "document set")} in this view.`
  if (/most|largest|busiest|biggest/i.test(q)) {
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
    return top && top[1] > 0 ? `Most tasks are ${label(top[0])}: ${top[1]} of ${tasks.total}.` : "There are no tasks in this view."
  }
  if (/how many|total|count|number/i.test(q)) return `There ${tasks.total === 1 ? "is" : "are"} ${plural(tasks.total, "task")} across ${plural(sets.total_count, "document set")}.`
  const parts = Object.entries(counts).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${label(k)}`)
  return `There ${tasks.total === 1 ? "is" : "are"} ${plural(tasks.total, "task")} across ${plural(sets.total_count, "document set")}${parts.length ? `: ${parts.join(", ")}` : ""}. ${HINT_AB}`
}

async function abstractAnswer(q: string, ref: AbstractRef): Promise<string> {
  const abstract = await showAbstract(ref)
  const doc = { id: "abstract", filename: "Lease abstract", category: "master_lease" }
  return answerQuestion({ question: q, doc, abstract, abstracted: true, pages: [] }).content
}

export async function answerPageQuestion(scope: AssistantScope, question: string): Promise<string> {
  switch (scope.page) {
    case "doc-vault": return docVaultAnswer(question, scope.propertyIds)
    case "abstraction": return abstractionAnswer(question, scope.assetNames)
    case "abstract": return abstractAnswer(question, scope.ref)
  }
}
