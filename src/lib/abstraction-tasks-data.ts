import { LEASES, type Lease } from "@/components/leases-page"
import { docsForLease, type ViewerDoc } from "@/lib/abstract-data"

// Sample data for the abstraction management page. Every doc set is built from a real lease in the
// prototype and every task file is one of that lease's documents, so the viewer can open it.
// People, comments, dates and statuses are invented.

export type TaskStatus =
  | "submitted"
  | "work_in_progress"
  | "question_to_client"
  | "response_to_abg"
  | "approval_requested"
  | "abstract_completed"
  | "do_not_process"

/** Statuses shown in the status chart, in display order. Approval requested is left out of the chart. */
export const CHART_STATUSES: TaskStatus[] = ["submitted", "work_in_progress", "question_to_client", "response_to_abg", "abstract_completed", "do_not_process"]
export const ALL_STATUSES: TaskStatus[] = [...CHART_STATUSES.slice(0, 4), "approval_requested", "abstract_completed", "do_not_process"]

export const STATUS_LABEL: Record<TaskStatus, string> = {
  submitted: "Submitted",
  work_in_progress: "Work in progress",
  question_to_client: "Open questions",
  response_to_abg: "Responded",
  approval_requested: "Approval requested",
  abstract_completed: "Completed",
  do_not_process: "Do not process",
}

export const TASK_STATUS_TOOLTIP: Record<TaskStatus, string> = {
  submitted: "Task created but expert abstractor has not started abstraction yet",
  work_in_progress: "Expert abstractor is abstracting this document",
  question_to_client: "Document abstraction is blocked until a response to the expert abstractor question is provided",
  response_to_abg: "Expert abstractor is reviewing the response to the open question",
  approval_requested: "The abstract is ready for your review. Approve it to mark the task as completed, or decline with a comment to send it back.",
  abstract_completed: "Expert-verified document abstraction completed",
  do_not_process: "This document was flagged as out of scope and will not be abstracted.",
}

export const DOC_SET_STATUS_TOOLTIP: Partial<Record<TaskStatus, string>> = {
  submitted: "Document received and queued for abstraction. No action needed.",
  work_in_progress: "There are ongoing abstraction tasks for this document set",
  question_to_client: "Document set abstraction is blocked by a question from expert abstractor",
  response_to_abg: "Expert abstractor is reviewing the response to the open questions",
  abstract_completed: "Expert-verified abstraction completed for the document set",
}

export interface Person { id: string; name: string }

export const PEOPLE: Person[] = [
  { id: "p1", name: "Dana Fox" },
  { id: "p2", name: "Sam Ortiz" },
  { id: "p3", name: "Priya Nair" },
  { id: "p4", name: "Marcus Lee" },
  { id: "p5", name: "Elena Rossi" },
]

export const CURRENT_USER = "Dana Fox"

export interface TaskFile { id: string; docId: string; filename: string; category: string; uploaded: string }
export interface TaskComment { id: string; author: string; role: "VTS" | "Abstractor"; time: string; body: string }
export interface TaskActivity { id: string; text: string; time: string }

export interface AbstractionTask {
  id: string // e.g. "31", shown as TSK-0031
  docSetId: string
  status: TaskStatus
  documentType: string
  createdOn: string // ISO
  updatedOn: string // ISO
  files: TaskFile[]
  comments: TaskComment[]
  activity: TaskActivity[]
  lastNudged?: string // ISO
}

export interface DocSetMeta {
  id: string
  leaseId: string
  tenant: string
  asset: string
  country: string
  assigneeIds: string[]
  createdOn: string
}

export interface AbstractionData { docSets: DocSetMeta[]; tasks: AbstractionTask[] }

export const formatTaskId = (id: string) => `TSK-${id.padStart(4, "0")}`

/** The doc set's status comes from its tasks: open questions win, then responded, in progress, submitted, else completed. */
export function docSetStatus(tasks: Pick<AbstractionTask, "status">[]): TaskStatus {
  const has = (s: TaskStatus) => tasks.some(t => t.status === s)
  if (has("question_to_client")) return "question_to_client"
  if (has("response_to_abg")) return "response_to_abg"
  if (has("approval_requested")) return "approval_requested"
  if (has("work_in_progress")) return "work_in_progress"
  if (has("submitted")) return "submitted"
  return "abstract_completed"
}

// ─── Seed ─────────────────────────────────────────────────────────────────────

const DOC_INDEX: Record<string, number> = { lease: 0, amendment: 1, commencement: 2, snda: 3, estoppel: 4, coi: 5 }

// One entry per doc set: which lease, its assignees and its tasks as [document, status].
const SEED: { lease: { id?: string; asset?: string }; country?: string; assignees: string[]; tasks: [keyof typeof DOC_INDEX, TaskStatus][] }[] = [
  { lease: { id: "l01" }, assignees: ["p1", "p2"], tasks: [["lease", "abstract_completed"], ["amendment", "approval_requested"]] },
  { lease: { id: "l03" }, assignees: ["p3"], tasks: [["lease", "work_in_progress"], ["amendment", "submitted"]] },
  { lease: { id: "l04" }, assignees: ["p2", "p4"], tasks: [["lease", "question_to_client"], ["estoppel", "submitted"]] },
  { lease: { id: "l06" }, assignees: ["p1"], tasks: [["lease", "abstract_completed"], ["amendment", "abstract_completed"], ["snda", "do_not_process"]] },
  { lease: { id: "l08" }, assignees: ["p5", "p3"], tasks: [["lease", "approval_requested"], ["amendment", "abstract_completed"]] },
  { lease: { id: "l09" }, assignees: ["p4"], tasks: [["lease", "response_to_abg"], ["amendment", "work_in_progress"]] },
  { lease: { asset: "Willis Tower" }, assignees: ["p2"], tasks: [["lease", "question_to_client"], ["amendment", "submitted"]] },
  { lease: { asset: "Salesforce Tower" }, assignees: ["p1", "p5"], tasks: [["lease", "abstract_completed"], ["coi", "do_not_process"]] },
  { lease: { asset: "Lakeshore Village" }, assignees: ["p3"], tasks: [["lease", "submitted"], ["estoppel", "work_in_progress"]] },
  { lease: { asset: "Cedar Grove Power Center" }, assignees: ["p4", "p2"], tasks: [["lease", "work_in_progress"], ["amendment", "question_to_client"]] },
  { lease: { asset: "Harbor Square Mall" }, assignees: ["p5"], tasks: [["lease", "abstract_completed"], ["amendment", "work_in_progress"]] },
  { lease: { asset: "Sunset Plaza" }, assignees: ["p1"], tasks: [["lease", "response_to_abg"]] },
  { lease: { asset: "Two Union Square" }, country: "Canada", assignees: ["p3", "p4"], tasks: [["lease", "abstract_completed"], ["amendment", "abstract_completed"]] },
  { lease: { asset: "30 Hudson Yards" }, assignees: ["p2"], tasks: [["lease", "submitted"], ["amendment", "submitted"]] },
  // More VTS Tower doc sets waiting on an answer, so the Open questions count has real volume (12 with l04).
  { lease: { id: "l02" }, assignees: ["p1"], tasks: [["lease", "question_to_client"], ["amendment", "work_in_progress"]] },
  { lease: { id: "l05" }, assignees: ["p2", "p3"], tasks: [["lease", "question_to_client"]] },
  { lease: { id: "l07" }, assignees: ["p4"], tasks: [["amendment", "question_to_client"], ["lease", "abstract_completed"]] },
  { lease: { id: "l10" }, assignees: ["p5"], tasks: [["lease", "question_to_client"], ["estoppel", "submitted"]] },
  { lease: { id: "l11" }, assignees: ["p3", "p1"], tasks: [["lease", "question_to_client"], ["amendment", "question_to_client"]] },
  { lease: { id: "l12" }, assignees: ["p2"], tasks: [["lease", "question_to_client"]] },
  { lease: { id: "l13" }, assignees: ["p4", "p5"], tasks: [["lease", "abstract_completed"], ["amendment", "question_to_client"]] },
  { lease: { id: "l14" }, assignees: ["p1"], tasks: [["lease", "question_to_client"], ["snda", "do_not_process"]] },
  { lease: { id: "l15" }, assignees: ["p3"], tasks: [["lease", "question_to_client"], ["amendment", "approval_requested"]] },
  { lease: { id: "l16" }, assignees: ["p5", "p2"], tasks: [["lease", "question_to_client"]] },
  { lease: { id: "l17" }, assignees: ["p4"], tasks: [["lease", "question_to_client"], ["amendment", "submitted"]] },
]

const pad = (n: number) => String(n).padStart(2, "0")
const day = (offset: number) => { const d = new Date(2026, 8, 8 + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

const QUESTIONS = [
  "The rent schedule on page 2 lists two different step dates. Which one is correct?",
  "Exhibit C is referenced for the renewal terms but is not attached. Can you upload it?",
  "The amendment refers to a second expansion suite that is not named. Please confirm the suite.",
  "The commencement date in the lease differs from the date in the amendment. Which date should we abstract?",
  "The signature page is missing for the guarantor. Can you upload the executed copy?",
  "The operating expense base year is unclear in section 4. Is it the first full calendar year?",
  "The termination option notice period is given as both 6 and 9 months. Which one applies?",
  "Page 14 is illegible in the scan. Can you upload a clearer copy?",
  "The parking allocation is mentioned but no ratio is stated. Please confirm the ratio.",
]

function commentsFor(status: TaskStatus, documentType: string, createdOn: string, qIndex: number): TaskComment[] {
  const at = (iso: string, t: string) => `${iso}T${t}`
  if (status === "question_to_client") {
    return [
      { id: "c1", author: "Jordan Pike", role: "Abstractor", time: at(createdOn, "10:15"), body: QUESTIONS[qIndex % QUESTIONS.length] },
    ]
  }
  if (status === "response_to_abg") {
    return [
      { id: "c1", author: "Jordan Pike", role: "Abstractor", time: at(createdOn, "10:15"), body: QUESTIONS[qIndex % QUESTIONS.length] },
      { id: "c2", author: CURRENT_USER, role: "VTS", time: at(day(40), "14:20"), body: "Uploaded the missing pages. The later date is correct." },
    ]
  }
  if (status === "approval_requested") {
    return [{ id: "c1", author: "Jordan Pike", role: "Abstractor", time: at(createdOn, "16:40"), body: `The ${documentType.toLowerCase()} abstract is ready for your review.` }]
  }
  return []
}

// Newest-first rank for each seed entry: doc sets with an open question and those without alternate in a
// repeating pattern, so sorting by date mixes the statuses.
const POS: number[] = (() => {
  const isOpen = SEED.map(s => s.tasks.some(([, st]) => st === "question_to_client"))
  const rest = isOpen.filter(Boolean).length
  const others = SEED.length - rest
  const step = Math.max(2, Math.floor(SEED.length / Math.max(1, others)))
  const rank: number[] = []
  let o = 0, q = 0
  for (let r = 0; r < SEED.length; r++) {
    const wantOther = o < others && r % step === 1
    if (wantOther || q >= rest) { rank.push(0); o++ } else { rank.push(1); q++ }
  }
  let a = 0, b = 0
  const slotFor = (kind: number) => { let c = -1; for (let r = 0; r < rank.length; r++) { if (rank[r] === kind) { c++; if (c === (kind ? b : a)) { if (kind) b++; else a++; return r } } } return -1 }
  return SEED.map((_, i) => SEED.length - 1 - slotFor(isOpen[i] ? 1 : 0))
})()

export function buildAbstractionData(): AbstractionData {
  const docSets: DocSetMeta[] = []
  const tasks: AbstractionTask[] = []
  let taskNo = 31
  let q = 0
  SEED.forEach((s, i) => {
    const lease: Lease | undefined = s.lease.id ? LEASES.find(l => l.id === s.lease.id) : LEASES.find(l => l.asset === s.lease.asset)
    if (!lease) return
    const docs: ViewerDoc[] = docsForLease(lease)
    const docSetId = `DS-${2040 + i}`
    // Dates follow a stepped position, not the seed order, so statuses are mixed through the list when it is
    // sorted by date instead of the open questions sitting together.
    const pos = POS[i]
    const createdOn = day(pos * 3)
    docSets.push({ id: docSetId, leaseId: lease.id, tenant: lease.tenant, asset: lease.asset, country: s.country ?? "United States", assigneeIds: s.assignees, createdOn })
    s.tasks.forEach(([key, status], j) => {
      const doc = docs[DOC_INDEX[key]]
      const files = [doc, ...(j % 2 === 1 && key !== "lease" ? [docs[0]] : [])].map(d => ({ id: `${d.id}-f`, docId: d.id, filename: d.filename, category: d.category, uploaded: d.uploaded }))
      const created = day(pos * 3 + j)
      const updated = day(Math.min(90, pos * 3 + j + 14 + (taskNo % 7)))
      const names = s.assignees.map(id => PEOPLE.find(p => p.id === id)!.name)
      const task: AbstractionTask = {
        id: String(taskNo), docSetId, status, documentType: doc.category, createdOn: created, updatedOn: updated,
        files,
        comments: commentsFor(status, doc.category, created, q),
        activity: [
          { id: "a1", text: `System assigned ${names.join(", ")}`, time: `${created}T09:00` },
          ...(status === "question_to_client" || status === "response_to_abg" ? [{ id: "a2", text: `${CURRENT_USER} sent a nudge to ${names[0]}`, time: `${updated}T11:30` }] : []),
        ],
        lastNudged: status === "question_to_client" || status === "response_to_abg" ? updated : undefined,
      }
      if (status === "question_to_client" || status === "response_to_abg") q += 1
      tasks.push(task)
      taskNo += 1
    })
  })
  return { docSets, tasks }
}

export const COUNTRIES = ["United States", "Canada"]
