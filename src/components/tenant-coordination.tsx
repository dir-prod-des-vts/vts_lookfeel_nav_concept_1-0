import * as React from "react"
import { toast } from "sonner"
import { FileText, Plus, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { DocUploadDialog } from "@/components/doc-upload-dialog"

// Tenant coordination on a deal, after the legacy app: start it with a milestone setting, then track milestones
// by category against the rent commencement date (RCD).

type Unit = "day" | "week" | "month"
interface Rule { value: number; unit: Unit; anchor: string }
export interface Milestone {
  id: number
  description: string
  /** Date set by hand when there is no rule. */
  date: string | null
  rule: Rule | null
  completedAt: string | null
  docs: string[]
  notes: string
}
export interface MilestoneCategory { id: number; description: string; milestones: Milestone[] }
export interface CoordinationProject {
  setting: string
  leaseExecuted: string
  targetRcd: string | null
  currentRcd: string | null
  categories: MilestoneCategory[]
}

const LEASE_EXECUTED = "lease_executed"
const DAY = 86_400_000
const iso = (d: Date) => d.toISOString().slice(0, 10)
const at = (s: string) => new Date(`${s}T12:00:00`)
const addDays = (s: string, n: number) => iso(new Date(at(s).getTime() + n * DAY))
export const fmt = (s: string) => at(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
const todayIso = () => iso(new Date())
const diffDays = (a: string, b: string) => Math.round((at(a).getTime() - at(b).getTime()) / DAY)
const UNIT_DAYS: Record<Unit, number> = { day: 1, week: 7, month: 30 }

// Milestone settings are set up per account in Account manager.
type Seed = [string, string, number, Unit, string?]
const SETTINGS: Record<string, { category: string; items: Seed[] }[]> = {
  "Office buildout": [
    { category: "Design", items: [
      ["Space plan approved", "", 2, "week"],
      ["Construction drawings submitted", "Space plan approved", 4, "week"],
      ["Permit application filed", "Construction drawings submitted", 1, "week"],
    ] },
    { category: "Construction", items: [
      ["Landlord work letter agreed", "", 3, "week"],
      ["Construction start", "Permit application filed", 3, "week"],
      ["Substantial completion", "Construction start", 4, "month"],
    ] },
    { category: "Move in", items: [
      ["Certificate of occupancy", "Substantial completion", 2, "week"],
      ["Tenant access for fixtures", "Certificate of occupancy", 1, "week"],
      ["Move in", "Tenant access for fixtures", 3, "week"],
    ] },
  ],
  "Retail buildout": [
    { category: "Design", items: [
      ["Storefront drawings approved", "", 3, "week"],
      ["Signage package approved", "Storefront drawings approved", 2, "week"],
    ] },
    { category: "Construction", items: [
      ["Permit issued", "Signage package approved", 4, "week"],
      ["Tenant improvement work starts", "Permit issued", 1, "week"],
      ["Opening inspection", "Tenant improvement work starts", 3, "month"],
    ] },
    { category: "Opening", items: [
      ["Utilities transferred", "Opening inspection", 1, "week"],
      ["Grand opening", "Utilities transferred", 2, "week"],
    ] },
  ],
}
export const MILESTONE_SETTINGS = Object.keys(SETTINGS)

/** Creates a project from a milestone setting. The lease is treated as executed two weeks ago. */
export const BLANK_TEMPLATE = "Blank project"
export function startProject(setting: string): CoordinationProject {
  let id = 1
  const categories = (SETTINGS[setting] ?? [{ category: "General", items: [] }]).map((c, ci) => ({
    id: ci + 1,
    description: c.category,
    milestones: c.items.map(([description, anchor, value, unit]): Milestone => ({
      id: id++,
      description,
      date: null,
      rule: { value, unit, anchor: anchor || LEASE_EXECUTED },
      completedAt: null,
      docs: [],
      notes: "",
    })),
  }))
  return { setting, leaseExecuted: addDays(todayIso(), -14), targetRcd: null, currentRcd: null, categories }
}

export const allMilestones = (p: CoordinationProject) => p.categories.flatMap(c => c.milestones)

/** Target date from the milestone's rule, which can follow another milestone's date. */
export function targetDate(p: CoordinationProject, m: Milestone, depth = 0): string | null {
  if (!m.rule) return m.date
  const days = m.rule.value * UNIT_DAYS[m.rule.unit]
  if (m.rule.anchor === LEASE_EXECUTED) return addDays(p.leaseExecuted, days)
  const anchor = allMilestones(p).find(x => x.description === m.rule!.anchor)
  if (!anchor || depth > 12) return null
  const base = anchor.completedAt ?? targetDate(p, anchor, depth + 1)
  return base ? addDays(base, days) : null
}

export type CoordinationStatus = "none" | "on_track" | "delayed" | "rent_started"
export function projectStatus(p: CoordinationProject): { status: CoordinationStatus; days: number } {
  if (!p.targetRcd && !p.currentRcd) return { status: "none", days: 0 }
  const current = p.currentRcd ?? p.targetRcd!
  const target = p.targetRcd ?? current
  if (diffDays(todayIso(), current) >= 0 && allMilestones(p).every(m => m.completedAt)) return { status: "rent_started", days: 0 }
  const late = diffDays(current, target)
  return late > 0 ? { status: "delayed", days: late } : { status: "on_track", days: 0 }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

// ─── Start dialog ─────────────────────────────────────────────────────────────

export function StartTenantCoordinationDialog({ open, onOpenChange, onStart }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onStart: (project: CoordinationProject) => void
}) {
  const [setting, setSetting] = React.useState(MILESTONE_SETTINGS[0])
  const items = [...MILESTONE_SETTINGS, BLANK_TEMPLATE].map(s => ({ label: s, value: s }))
  const preview = SETTINGS[setting] ?? [{ category: "General", items: [] }]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Start tenant coordination</DialogTitle>
          <DialogDescription>Start from a template, or from a blank project. You can add, change and remove milestones after it starts.</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel>Template</FieldLabel>
          <Select items={items} value={setting} onValueChange={v => { if (v) setSetting(v as string) }}>
            <SelectTrigger aria-label="Template"><SelectValue /></SelectTrigger>
            <SelectContent>{items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Table>
          <TableHeader>
            <TableRow><TableHead>Category</TableHead><TableHead className="text-right">Milestones</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {preview.map(c => (
              <TableRow key={c.category}><TableCell>{c.category}</TableCell><TableCell className="text-right">{c.items.length}</TableCell></TableRow>
            ))}
          </TableBody>
        </Table>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { onStart(startProject(setting)); onOpenChange(false) }}>Start</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Milestone dialog ─────────────────────────────────────────────────────────

const DATE_TYPES = [{ label: "Specific date", value: "specific" }, { label: "After another date", value: "duration" }]
const UNITS = [{ label: "Days", value: "day" }, { label: "Weeks", value: "week" }, { label: "Months", value: "month" }]

function MilestoneDialog({ project, milestone, onSave, onClose }: {
  project: CoordinationProject
  /** A milestone to edit, or null to add one to the chosen category. */
  milestone: Milestone | null
  onSave: (m: Milestone) => void
  onClose: () => void
}) {
  const [description, setDescription] = React.useState(milestone?.description ?? "")
  const [dateType, setDateType] = React.useState(milestone?.rule ? "duration" : "specific")
  const [date, setDate] = React.useState(milestone?.date ?? "")
  const [value, setValue] = React.useState(String(milestone?.rule?.value ?? 1))
  const [unit, setUnit] = React.useState<Unit>(milestone?.rule?.unit ?? "week")
  const [anchor, setAnchor] = React.useState(milestone?.rule?.anchor ?? LEASE_EXECUTED)
  const [completedAt, setCompletedAt] = React.useState(milestone?.completedAt ?? "")
  const [notes, setNotes] = React.useState(milestone?.notes ?? "")
  const [docs, setDocs] = React.useState<string[]>(milestone?.docs ?? [])
  const [uploadOpen, setUploadOpen] = React.useState(false)

  const anchors = [
    { label: "Lease executed", value: LEASE_EXECUTED },
    ...allMilestones(project).filter(m => m.id !== milestone?.id).map(m => ({ label: m.description, value: m.description })),
  ]
  const valid = description.trim().length > 0 && (dateType === "specific" || Number(value) > 0)

  const save = () => onSave({
    id: milestone?.id ?? Date.now(),
    description: description.trim(),
    date: dateType === "specific" ? date || null : null,
    rule: dateType === "duration" ? { value: Number(value), unit, anchor } : null,
    completedAt: completedAt || null,
    docs,
    notes,
  })

  return (
    <>
      <Dialog open onOpenChange={o => { if (!o) onClose() }}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{milestone ? "Edit milestone" : "Add milestone"}</DialogTitle>
            <DialogDescription>Set when it is due, then record when it was completed.</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="tc-description">Milestone</FieldLabel>
              <Input id="tc-description" value={description} onChange={e => setDescription(e.target.value)} />
            </Field>
            <Field>
              <FieldLabel>Target date</FieldLabel>
              <Select items={DATE_TYPES} value={dateType} onValueChange={v => { if (v) setDateType(v as string) }}>
                <SelectTrigger aria-label="Target date type"><SelectValue /></SelectTrigger>
                <SelectContent>{DATE_TYPES.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            {dateType === "specific" ? (
              <Field>
                <FieldLabel htmlFor="tc-date">Date</FieldLabel>
                <Input id="tc-date" type="date" value={date} onChange={e => setDate(e.target.value)} />
              </Field>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                <Field>
                  <FieldLabel htmlFor="tc-value">Amount</FieldLabel>
                  <Input id="tc-value" type="number" min={1} value={value} onChange={e => setValue(e.target.value)} />
                </Field>
                <Field>
                  <FieldLabel>Unit</FieldLabel>
                  <Select items={UNITS} value={unit} onValueChange={v => { if (v) setUnit(v as Unit) }}>
                    <SelectTrigger aria-label="Unit"><SelectValue /></SelectTrigger>
                    <SelectContent>{UNITS.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel>After</FieldLabel>
                  <Select items={anchors} value={anchor} onValueChange={v => { if (v) setAnchor(v as string) }}>
                    <SelectTrigger aria-label="After"><SelectValue /></SelectTrigger>
                    <SelectContent>{anchors.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
              </div>
            )}
            <Field>
              <FieldLabel htmlFor="tc-completed">Completion date</FieldLabel>
              <Input id="tc-completed" type="date" value={completedAt} onChange={e => setCompletedAt(e.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="tc-notes">Notes</FieldLabel>
              <Textarea id="tc-notes" rows={4} value={notes} onChange={e => setNotes(e.target.value)} />
            </Field>
            <Field>
              <FieldLabel>Documents</FieldLabel>
              <div className="flex flex-wrap items-center gap-2">
                {docs.map(d => <Badge key={d} variant="outline"><FileText />{d}</Badge>)}
                <Button variant="outline" size="sm" onClick={() => setUploadOpen(true)}><Plus />Add documents</Button>
              </div>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button disabled={!valid} onClick={save}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DocUploadDialog open={uploadOpen} onOpenChange={setUploadOpen} onUpload={added => setDocs(prev => [...prev, ...added.map(a => a.name)])} />
    </>
  )
}

// ─── RCD dialog ───────────────────────────────────────────────────────────────

function RcdDialog({ project, onSave, onClose }: {
  project: CoordinationProject
  onSave: (targetRcd: string | null, currentRcd: string | null) => void
  onClose: () => void
}) {
  const [target, setTarget] = React.useState(project.targetRcd ?? "")
  const [current, setCurrent] = React.useState(project.currentRcd ?? "")
  return (
    <Dialog open onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rent commencement date</DialogTitle>
          <DialogDescription>The target is the date in the lease. The current date moves as milestones slip.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="tc-target-rcd">Target RCD</FieldLabel>
            <Input id="tc-target-rcd" type="date" value={target} onChange={e => setTarget(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="tc-current-rcd">Current RCD</FieldLabel>
            <Input id="tc-current-rcd" type="date" value={current} onChange={e => setCurrent(e.target.value)} />
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!target && !current} onClick={() => onSave(target || null, current || target || null)}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Tab ──────────────────────────────────────────────────────────────────────

export function TenantCoordinationTab({ project, onChange, onComplete, onDelete, onLog }: {
  project: CoordinationProject
  onChange: (next: CoordinationProject) => void
  onComplete: () => void
  /** Removes the project without completing it. */
  onDelete?: () => void
  onLog?: (message: string) => void
}) {
  const [editing, setEditing] = React.useState<{ categoryId: number; milestone: Milestone | null } | null>(null)
  const [rcdOpen, setRcdOpen] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)

  const milestones = allMilestones(project)
  const done = milestones.filter(m => m.completedAt).length
  const progress = milestones.length ? Math.round((done / milestones.length) * 100) : 0
  const { status, days } = projectStatus(project)

  const update = (categoryId: number, fn: (list: Milestone[]) => Milestone[]) =>
    onChange({ ...project, categories: project.categories.map(c => (c.id === categoryId ? { ...c, milestones: fn(c.milestones) } : c)) })

  const toggle = (categoryId: number, m: Milestone) => {
    const completedAt = m.completedAt ? null : todayIso()
    update(categoryId, list => list.map(x => (x.id === m.id ? { ...x, completedAt } : x)))
    onLog?.(`${completedAt ? "Completed" : "Reopened"} milestone: ${m.description}.`)
  }

  const save = (saved: Milestone) => {
    if (!editing) return
    const isNew = !editing.milestone
    update(editing.categoryId, list => (isNew ? [...list, saved] : list.map(x => (x.id === saved.id ? saved : x))))
    onLog?.(`${isNew ? "Added" : "Updated"} milestone: ${saved.description}.`)
    toast.success(isNew ? "Milestone added" : "Milestone updated")
    setEditing(null)
  }

  const statusText = status === "rent_started" ? "Rent started" : status === "delayed" ? `Delayed by ${plural(days, "day")}` : "On track"

  return (
    <div className="flex flex-col gap-4">
      <Card size="sm">
        <CardHeader>
          <CardTitle>{status === "none" ? "Set the rent commencement date" : statusText}</CardTitle>
          <CardAction className="flex items-center gap-2">
            {status === "none" && <Button size="sm" onClick={() => setRcdOpen(true)}>Set RCD</Button>}
            <Button size="sm" variant="outline" onClick={onComplete}>Complete project</Button>
            {onDelete && <Button size="sm" variant="outline" onClick={() => setDeleteOpen(true)}><Trash2 />Delete project</Button>}
          </CardAction>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 flex flex-col gap-1.5">
              <span className="text-xs text-muted-foreground">Progress</span>
              <Progress value={progress} />
              <span className="text-xs text-muted-foreground">{done} of {milestones.length} milestones</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Target RCD</span>
              <Button variant="link" className="justify-start px-0" onClick={() => setRcdOpen(true)}>{project.targetRcd ? fmt(project.targetRcd) : "Add"}</Button>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Current RCD</span>
              <Button variant="link" className="justify-start px-0" onClick={() => setRcdOpen(true)}>{project.currentRcd ? fmt(project.currentRcd) : "Add"}</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {project.categories.map(c => (
        <Card key={c.id} size="sm">
          <CardHeader>
            <CardTitle>{c.description}</CardTitle>
            <CardAction>
              <Button size="sm" variant="outline" onClick={() => setEditing({ categoryId: c.id, milestone: null })}><Plus />Add milestone</Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8"><span className="sr-only">Done</span></TableHead>
                  <TableHead>Milestone</TableHead>
                  <TableHead>Target date</TableHead>
                  <TableHead>Completion date</TableHead>
                  <TableHead className="hidden xl:table-cell">Documents</TableHead>
                  <TableHead className="hidden xl:table-cell">Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {c.milestones.length === 0 && (
                  <TableRow><TableCell colSpan={4} className="text-muted-foreground">No milestones in this category.</TableCell></TableRow>
                )}
                {c.milestones.map(m => {
                  const target = targetDate(project, m)
                  const until = target ? diffDays(target, todayIso()) : null
                  const late = m.completedAt && target ? diffDays(m.completedAt, target) : 0
                  const anchorLabel = m.rule?.anchor === LEASE_EXECUTED ? "lease executed" : m.rule?.anchor.toLowerCase()
                  return (
                    <TableRow key={m.id} className="cursor-pointer" onClick={() => setEditing({ categoryId: c.id, milestone: m })}>
                      <TableCell onClick={e => e.stopPropagation()}>
                        <Checkbox checked={Boolean(m.completedAt)} onCheckedChange={() => toggle(c.id, m)} aria-label={`Mark ${m.description} complete`} />
                      </TableCell>
                      <TableCell>
                        <div className={cn(m.completedAt && "line-through text-muted-foreground")}>{m.description}</div>
                        {m.rule && <div className="text-xs text-muted-foreground">{plural(m.rule.value, m.rule.unit)} after {anchorLabel}</div>}
                      </TableCell>
                      <TableCell>
                        <div>{target ? fmt(target) : "None"}</div>
                        {!m.completedAt && until !== null && until < 0 && <div className="text-xs text-destructive">{plural(-until, "day")} overdue</div>}
                        {!m.completedAt && until === 0 && <div className="text-xs text-warning-text">Due today</div>}
                        {!m.completedAt && until !== null && until > 0 && until <= 7 && <div className="text-xs text-warning-text">In {plural(until, "day")}</div>}
                      </TableCell>
                      <TableCell>
                        <div>{m.completedAt ? fmt(m.completedAt) : "None"}</div>
                        {late > 0 && <div className="text-xs text-muted-foreground">{plural(late, "day")} late</div>}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">{m.docs.length > 0 ? <span className="inline-flex items-center gap-1"><FileText className="size-3.5" />{m.docs.length}</span> : <span className="text-muted-foreground">Add</span>}</TableCell>
                      <TableCell className="hidden xl:table-cell max-w-48"><span className={cn("line-clamp-2", !m.notes && "text-muted-foreground")}>{m.notes || "Add"}</span></TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this project?</AlertDialogTitle>
            <AlertDialogDescription>All milestones, dates and notes are removed. This does not complete the project.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep project</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => onDelete?.()}>Delete project</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {editing && <MilestoneDialog project={project} milestone={editing.milestone} onSave={save} onClose={() => setEditing(null)} />}
      {rcdOpen && (
        <RcdDialog
          project={project}
          onClose={() => setRcdOpen(false)}
          onSave={(targetRcd, currentRcd) => {
            onChange({ ...project, targetRcd, currentRcd })
            onLog?.(`Rent commencement date set. Target ${targetRcd ? fmt(targetRcd) : "none"}, current ${currentRcd ? fmt(currentRcd) : "none"}.`)
            setRcdOpen(false)
          }}
        />
      )}
    </div>
  )
}
