import * as React from "react"
import { Bell, BellRing, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { DateField } from "@/components/date-field"
import { addDealReminder, removeDealReminder, useDealReminders } from "@/lib/deals-list-store"
import type { Deal } from "@/components/deals-page"

const TODAY = new Date(2026, 6, 16)
const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

/** The bell in a deal row. Opens a form to schedule a reminder and the list of ones already scheduled. */
export function ReminderPopover({ deal }: { deal: Deal }) {
  const list = useDealReminders()[deal.id] ?? []
  const [open, setOpen] = React.useState(false)
  const [title, setTitle] = React.useState("")
  const [date, setDate] = React.useState<Date | null>(null)
  const [note, setNote] = React.useState("")
  const [error, setError] = React.useState("")
  const has = list.length > 0

  function reset() { setTitle(""); setDate(null); setNote(""); setError("") }
  function save() {
    if (!title.trim()) { setError("Give the reminder a title."); return }
    if (!date) { setError("Pick a date."); return }
    if (date < TODAY) { setError("The date cannot be in the past."); return }
    addDealReminder(deal.id, { title: title.trim(), date: toIso(date), note: note.trim() })
    reset()
  }

  return (
    <Popover open={open} onOpenChange={o => { setOpen(o); if (!o) reset() }}>
      <PopoverTrigger render={<Button variant="ghost" size="icon" className={has ? "size-7 text-primary" : "size-7 text-muted-foreground"} aria-label={has ? `${list.length} reminders for ${deal.tenant}` : `Add a reminder for ${deal.tenant}`} />}>
        {has ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-80 flex-col gap-3 p-3">
        <p className="text-sm font-semibold text-foreground">Reminders</p>
        {has && (
          <ul className="flex max-h-40 flex-col gap-2 overflow-y-auto">
            {list.map(r => (
              <li key={r.id} className="flex items-start justify-between gap-2">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium text-foreground">{r.title}</span>
                  <span className="text-xs text-muted-foreground">{fmt(r.date)}</span>
                  {r.note && <span className="text-xs leading-snug text-muted-foreground">{r.note}</span>}
                </span>
                <Button variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`Delete reminder ${r.title}`} onClick={() => removeDealReminder(deal.id, r.id)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`rem-title-${deal.id}`}>Title</Label>
            <Input id={`rem-title-${deal.id}`} value={title} onChange={e => setTitle(e.target.value)} placeholder="Follow up on the proposal" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`rem-date-${deal.id}`}>Date</Label>
            <DateField id={`rem-date-${deal.id}`} label="Reminder date" value={date} onChange={d => setDate(d ?? null)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`rem-note-${deal.id}`}>Note</Label>
            <Textarea id={`rem-note-${deal.id}`} rows={2} value={note} onChange={e => setNote(e.target.value)} />
          </div>
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => { reset(); setOpen(false) }}>Close</Button>
          <Button size="sm" onClick={save}>Add reminder</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
