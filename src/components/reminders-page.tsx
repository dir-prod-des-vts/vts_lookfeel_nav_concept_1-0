import * as React from "react"
import { DEALS } from "@/components/deals-page"
import { STAGE_TASKS } from "@/components/deal-tasks-page"
import { toast } from "sonner"
import { BellRing, Plus } from "lucide-react"
import { cn, cardBase } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { DataTable, DataTableColumnHeader, DataTableRowActions, type ColumnDef } from "@/components/ui/data-table"
import { Pick } from "@/components/deal-form"
import { fromMDY, toMDY } from "@/components/date-field"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ADDITIONAL_CRITICAL_DATES } from "@/lib/critical-dates-new"
import { LEASES } from "@/components/leases-page"
import { getThresholds } from "@/lib/thresholds"
import { RecordFormDialog, type RecordField, type RecordValues } from "@/components/record-form-dialog"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"

// Reminder shapes follow the legacy scheduled email reminder: message, recipients, a future send date,
// and which deal stage history the reminder covers. Inactive deal settings follow the legacy frequency,
// threshold and stage list.

// Reminders that fire on an event instead of a date. Each can be switched on and shows what it would catch today.
type EventKey = "notice" | "idle" | "expiry"
const EVENT_KEY = "vts-event-reminders"
function useEventReminders() {
  const [on, setOn] = React.useState<Record<EventKey, boolean>>(() => { try { return { notice: false, idle: false, expiry: false, ...JSON.parse(localStorage.getItem(EVENT_KEY) ?? "{}") } } catch { return { notice: false, idle: false, expiry: false } } })
  const toggle = (k: EventKey, v: boolean) => setOn(prev => { const next = { ...prev, [k]: v }; try { localStorage.setItem(EVENT_KEY, JSON.stringify(next)) } catch { /* ignore */ } return next })
  return [on, toggle] as const
}

function EventReminders() {
  const [on, toggle] = useEventReminders()
  const now = Date.now()
  const day = 86_400_000
  const rows: { key: EventKey; label: string; hint: string; hits: string[] }[] = [
    { key: "notice", label: "A notice or option date is within 30 days", hint: "Reminds you before a right has to be exercised or waived.",
      hits: ADDITIONAL_CRITICAL_DATES.filter(c => c.dateType !== "Expiring" && new Date(c.date).getTime() >= now && new Date(c.date).getTime() <= now + 30 * day).map(c => `${c.tenant}, ${c.suite}`) },
    { key: "idle", label: `A deal has had no update for ${getThresholds().idleDealDays} days`, hint: "Uses the idle limit from Prototype settings.",
      hits: DEALS.filter(d => d.status !== "executed" && d.stage !== "Executed" && (now - new Date(d.lastUpdated).getTime()) / day >= getThresholds().idleDealDays).map(d => d.tenant) },
    { key: "expiry", label: "A lease expires within 6 months", hint: "Reminds you to start the renewal conversation.",
      hits: LEASES.filter(l => l.leaseStatus === "In Place" && l.remaining >= 0 && l.remaining <= 6).map(l => `${l.tenant}, ${l.suite}`) },
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle>Remind me when</CardTitle>
        <CardDescription>These fire when something happens, not on a date. Each count shows what it would catch today.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {rows.map(r => (
          <div key={r.key} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Label htmlFor={`ev-${r.key}`} className="font-medium">{r.label}</Label>
              <p className="text-xs text-muted-foreground">{r.hint}</p>
              {on[r.key] && r.hits.length > 0 && <p className="mt-1 truncate text-xs text-foreground">{r.hits.slice(0, 4).join("; ")}{r.hits.length > 4 ? `; and ${r.hits.length - 4} more` : ""}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Badge variant={r.hits.length > 0 ? "warning" : "neutral"} className="tabular-nums">{r.hits.length}</Badge>
              <Switch id={`ev-${r.key}`} size="sm" checked={on[r.key]} onCheckedChange={c => toggle(r.key, Boolean(c))} />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export interface Reminder {
  id: string
  message: string
  recipients: string
  scheduledAt: string
  history: "Current stage" | "All stages"
  sent: boolean
}

const HISTORIES = ["Current stage", "All stages"]
const FREQUENCIES = ["Every week", "Every two weeks", "Every four weeks", "Never"]
const THRESHOLDS = ["One week", "Two weeks", "One month", "Three months", "Six months", "One year"]
const STAGES = ["Inquiry", "Touring", "Proposal", "LOI", "Legal", "Lease out"]

const SEED: Reminder[] = [
  { id: "r1", message: "Follow up on the signed proposal and confirm the commencement date.", recipients: "Leasing team", scheduledAt: "06/15/2027", history: "Current stage", sent: false },
  { id: "r2", message: "Send the updated lease draft to the tenant's counsel.", recipients: "Asset manager, Legal", scheduledAt: "07/01/2027", history: "All stages", sent: false },
  { id: "r3", message: "Review open tours ahead of the quarterly leasing meeting.", recipients: "Leasing team", scheduledAt: "01/10/2026", history: "Current stage", sent: true },
]

const fields: RecordField[] = [
  { key: "message", label: "Message", section: "Reminder", type: "textarea", required: true, span: true },
  { key: "recipients", label: "Recipients", section: "Reminder", type: "text", required: true, hint: "Separate names with commas." },
  { key: "scheduledAt", label: "Send on", section: "Schedule", type: "date", required: true },
  { key: "history", label: "Deal stage history", section: "Schedule", type: "select", options: HISTORIES },
]

function header(title: string): ColumnDef<Reminder>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}

function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d }

let reminderCount = 0

export function RemindersPage() {
  const [reminders, setReminders] = React.useState<Reminder[]>(SEED)
  const [form, setForm] = React.useState<{ mode: "add" } | { mode: "edit"; reminder: Reminder } | null>(null)
  const [confirmDelete, setConfirmDelete] = React.useState<Reminder | null>(null)

  const [frequency, setFrequency] = React.useState("Every two weeks")
  const [threshold, setThreshold] = React.useState("One month")
  const [stages, setStages] = React.useState<string[]>(["Inquiry", "Touring", "Proposal"])
  const [enabled, setEnabled] = React.useState(true)

  const openTasks = React.useMemo(() => DEALS.filter(d => d.status !== "executed" && d.stage !== "Executed").map(d => {
    const todo = (STAGE_TASKS[d.stage as keyof typeof STAGE_TASKS] ?? []).filter(t => !t.done)
    return { id: d.id, tenant: d.tenant, asset: d.asset, stage: d.stage, required: todo.filter(t => t.required).length, total: todo.length }
  }).filter(t => t.total > 0).sort((a, b) => b.required - a.required), [])

  const allDates = React.useMemo(() => {
    const items = [
      ...reminders.filter(r => !r.sent).map(r => ({ id: r.id, when: fromMDY(r.scheduledAt)?.getTime() ?? 0, kind: "Reminder", what: r.message, where: r.recipients })),
      ...ADDITIONAL_CRITICAL_DATES.map(c => ({ id: c.id, when: new Date(c.date).getTime(), kind: c.dateType === "Expiring" ? "Lease expiry" : `Critical date, ${c.dateType.toLowerCase()}`, what: `${c.tenant}, ${c.suite}`, where: c.asset })),
    ]
    return items.filter(i => Number.isFinite(i.when)).sort((a, b) => a.when - b.when)
  }, [reminders])

  const initial = React.useMemo<RecordValues>(
    () => {
      if (form?.mode === "edit") return { message: form.reminder.message, recipients: form.reminder.recipients, scheduledAt: form.reminder.scheduledAt, history: form.reminder.history }
      return { message: "", recipients: "", scheduledAt: "", history: "Current stage" }
    },
    [form],
  )

  const columns = React.useMemo<ColumnDef<Reminder>[]>(() => [
    {
      id: "status", accessorFn: r => (r.sent ? "Sent" : "Scheduled"), header: header("Status"), meta: { label: "Status" },
      cell: ({ row }) => <Badge variant={row.original.sent ? "neutral" : "info"}>{row.original.sent ? "Sent" : "Scheduled"}</Badge>,
    },
    { accessorKey: "message", header: header("Message"), meta: { label: "Message" }, cell: ({ row }) => <span className="block max-w-md truncate text-sm text-foreground">{row.original.message}</span> },
    { accessorKey: "recipients", header: header("Recipients"), meta: { label: "Recipients" }, cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.recipients}</span> },
    { accessorKey: "scheduledAt", header: header("Send on"), meta: { label: "Send on" }, cell: ({ row }) => <span className="text-sm whitespace-nowrap text-muted-foreground">{row.original.scheduledAt}</span> },
    { accessorKey: "history", header: header("Deal stage history"), meta: { label: "Deal stage history" }, cell: ({ row }) => <span className="text-sm whitespace-nowrap text-muted-foreground">{row.original.history}</span> },
    {
      id: "actions", enableSorting: false, header: () => null,
      cell: ({ row }) => {
        const r = row.original
        return (
          <DataTableRowActions row={row} actions={[
            ...(r.sent ? [] : [{ label: "Edit", onClick: () => setForm({ mode: "edit", reminder: r }) }, { label: "Snooze one week", onClick: () => snooze(r) }]),
            { label: "Delete", onClick: () => setConfirmDelete(r) },
          ]} />
        )
      },
    },
  ], [])

  function snooze(r: Reminder) {
    const d = fromMDY(r.scheduledAt) ?? new Date()
    d.setDate(d.getDate() + 7)
    setReminders(prev => prev.map(x => x.id === r.id ? { ...x, scheduledAt: toMDY(d) } : x))
    toast.success("Reminder snoozed", { description: `Now sends on ${toMDY(d)}.` })
  }

  function save(v: RecordValues) {
    if (form?.mode === "edit") {
      const id = form.reminder.id
      setReminders(prev => prev.map(r => r.id === id ? { ...r, message: v.message.trim(), recipients: v.recipients.trim(), scheduledAt: v.scheduledAt, history: v.history as Reminder["history"] } : r))
      toast.success("Reminder updated")
    } else {
      setReminders(prev => [{ id: `new-reminder-${++reminderCount}`, message: v.message.trim(), recipients: v.recipients.trim(), scheduledAt: v.scheduledAt, history: (v.history || "Current stage") as Reminder["history"], sent: false }, ...prev])
      toast.success("Reminder scheduled")
    }
  }

  function toggleStage(stage: string, on: boolean) {
    setStages(prev => on ? [...prev, stage] : prev.filter(s => s !== stage))
  }

  return (
    <div className="space-y-4">
      <Tabs defaultValue="scheduled">
        <div className="flex flex-wrap items-center gap-2">
        <TabsList className="max-w-full justify-start overflow-x-auto">
          <TabsTrigger value="scheduled">Scheduled reminders</TabsTrigger>
          <TabsTrigger value="events">Event reminders</TabsTrigger>
          <TabsTrigger value="all">All dates</TabsTrigger>
          <TabsTrigger value="inactive">Inactive deal reminders</TabsTrigger>
        </TabsList>
          <Button className="ml-auto" onClick={() => setForm({ mode: "add" })}><Plus className="h-3.5 w-3.5" />Add reminder</Button>
        </div>

        <TabsContent value="scheduled">
          <div className={cn(cardBase, "min-w-0")}>
            <DataTable
              data={{
                columns,
                rows: reminders,
                getRowId: r => r.id,
                initialSorting: [{ id: "scheduledAt", desc: false }],
                pageSize: 10,
                pageSizeOptions: [10, 25, 100],
                emptyMessage: "No reminders yet.",
                features: { globalFilter: false, rowSelection: false, columnFilters: false, columnOrdering: false },
              }}
            />
          </div>
        </TabsContent>

        <TabsContent value="events">
          <EventReminders />
        </TabsContent>

        <TabsContent value="all">
          <div className={cn(cardBase, "min-w-0")}>
            <p className="mb-3 text-sm text-muted-foreground">Scheduled reminders, lease expiries and rights notice dates in one list, soonest first. Open deal tasks follow.</p>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Item</TableHead><TableHead>Where</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {allDates.map(i => (
                  <TableRow key={i.id}>
                    <TableCell className="whitespace-nowrap">{new Date(i.when).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</TableCell>
                    <TableCell><Badge variant={i.kind === "Reminder" ? "info" : "neutral"}>{i.kind}</Badge></TableCell>
                    <TableCell className="max-w-md truncate">{i.what}</TableCell>
                    <TableCell className="text-muted-foreground">{i.where}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="mb-3 mt-6 text-sm font-semibold text-foreground">Open deal tasks</p>
            <p className="mb-3 text-sm text-muted-foreground">Tasks do not have due dates yet, so they are listed by how many required tasks are open.</p>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Deal</TableHead><TableHead>Stage</TableHead><TableHead>Required open</TableHead><TableHead>All open</TableHead><TableHead>Where</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {openTasks.map(t => (
                  <TableRow key={t.id}>
                    <TableCell>{t.tenant}</TableCell>
                    <TableCell><Badge variant="secondary">{t.stage}</Badge></TableCell>
                    <TableCell className="tabular-nums">{t.required}</TableCell>
                    <TableCell className="tabular-nums">{t.total}</TableCell>
                    <TableCell className="text-muted-foreground">{t.asset}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="inactive">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><BellRing className="h-4 w-4" />Inactive deal reminders</CardTitle>
              <CardDescription>Remind deal owners by email when a deal has had no activity for the chosen time.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-6">
              <div className="flex items-center gap-3">
                <Switch id="idle-enabled" checked={enabled} onCheckedChange={setEnabled} />
                <Label htmlFor="idle-enabled">Send inactive deal reminders</Label>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="idle-frequency">Reminder frequency</Label>
                  <Pick id="idle-frequency" items={FREQUENCIES} value={frequency} onChange={setFrequency} />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="idle-threshold">Inactive after</Label>
                  <Pick id="idle-threshold" items={THRESHOLDS} value={threshold} onChange={setThreshold} />
                </div>
              </div>
              <div className="flex flex-col gap-3">
                <Label>Deal stages</Label>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {STAGES.map(stage => (
                    <div key={stage} className="flex items-center gap-2">
                      <Checkbox id={`idle-stage-${stage}`} checked={stages.includes(stage)} onCheckedChange={c => toggleStage(stage, Boolean(c))} />
                      <Label htmlFor={`idle-stage-${stage}`}>{stage}</Label>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <Button onClick={() => toast.success("Inactive deal reminder settings saved")}>Save settings</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <RecordFormDialog
        open={form !== null} onOpenChange={o => { if (!o) setForm(null) }} idPrefix="reminder"
        title={form?.mode === "edit" ? "Edit reminder" : "Add reminder"}
        description="Send an email reminder to your team on a future date. Fields marked with an asterisk are required."
        submitLabel={form?.mode === "edit" ? "Save" : "Schedule reminder"} fields={fields} initial={initial}
        check={v => {
          const e: Record<string, string> = {}
          const d = fromMDY(v.scheduledAt)
          if (d && d < startOfToday()) e.scheduledAt = "Send on must be today or later"
          return e
        }}
        onSave={save}
      />
      <AlertDialog open={confirmDelete !== null} onOpenChange={o => { if (!o) setConfirmDelete(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this reminder?</AlertDialogTitle>
            <AlertDialogDescription>This reminder will no longer be sent. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (confirmDelete) setReminders(prev => prev.filter(r => r.id !== confirmDelete.id)); setConfirmDelete(null); toast.success("Reminder deleted") }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
