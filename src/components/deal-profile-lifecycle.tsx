import * as React from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { CheckCircle2, MoreHorizontal, Skull, Trash2 } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { useDealState } from "@/lib/deal-profile-store"

// Deal lifecycle state saved per deal: completed, dead (with reasons) or deleted.
export interface DealLifecycle {
  completedOn?: string
  completedSteps?: string[]
  dead?: { reasons: string[]; note: string; on: string }
  deleted?: boolean
}
const EMPTY: DealLifecycle = {}
export const useDealLifecycle = (dealId: string) => useDealState<DealLifecycle>(dealId, "lifecycle", EMPTY)

export const COMPLETE_STEPS = [
  { id: "rent-roll", label: "Add to the rent roll", hint: "The tenant appears on the asset's rent roll from the commencement date." },
  { id: "comps", label: "Add to comps", hint: "The final terms are saved as a lease comp." },
  { id: "requirement", label: "Update the requirement", hint: "The tenant's requirement is marked as satisfied." },
  { id: "marketplace", label: "Update the marketplace status", hint: "The listing for the space shows as leased." },
  { id: "availability", label: "Update space availability", hint: "The space leaves availability on the lease commencement date." },
  { id: "lease", label: "Create the lease", hint: "A lease is created from the agreed terms." },
] as const

export const DEAD_REASONS = [
  "Lost to a competing building", "Tenant renewed in place", "Rent too high", "Concessions too low",
  "Space not suitable", "Timing did not work", "Tenant requirement cancelled", "Tenant went out of business", "Other",
]

export function CompleteDealDialog({ open, onOpenChange, tenant, onConfirm }: {
  open: boolean
  onOpenChange: (o: boolean) => void
  tenant: string
  onConfirm: (steps: string[]) => void
}) {
  const [picked, setPicked] = React.useState<Set<string>>(() => new Set(COMPLETE_STEPS.map(s => s.id)))
  const toggle = (id: string) => setPicked(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Complete deal</DialogTitle>
          <DialogDescription>Completing the deal with {tenant} moves it to Executed and locks it. Choose what to update.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          {COMPLETE_STEPS.map(s => (
            <div key={s.id} className="flex items-start gap-2.5">
              <Checkbox id={`complete-${s.id}`} checked={picked.has(s.id)} onCheckedChange={() => toggle(s.id)} className="mt-0.5" />
              <div className="flex flex-col gap-0.5">
                <Label htmlFor={`complete-${s.id}`}>{s.label}</Label>
                <p className="text-xs text-muted-foreground">{s.hint}</p>
              </div>
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { onConfirm(COMPLETE_STEPS.filter(s => picked.has(s.id)).map(s => s.label)); onOpenChange(false) }}>Complete deal</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Marks a deal dead, or edits the reasons later. Reasons are required. */
export function DeadDealDialog({ open, onOpenChange, initial, onSave }: {
  open: boolean
  onOpenChange: (o: boolean) => void
  initial?: { reasons: string[]; note: string }
  onSave: (reasons: string[], note: string) => void
}) {
  const [reasons, setReasons] = React.useState<Set<string>>(() => new Set(initial?.reasons ?? []))
  const [note, setNote] = React.useState(initial?.note ?? "")
  React.useEffect(() => { if (open) { setReasons(new Set(initial?.reasons ?? [])); setNote(initial?.note ?? "") } }, [open, initial])
  const toggle = (r: string) => setReasons(prev => { const n = new Set(prev); if (n.has(r)) n.delete(r); else n.add(r); return n })
  const editing = Boolean(initial)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit dead deal reasons" : "Mark deal as dead"}</DialogTitle>
          <DialogDescription>Pick at least one reason. The reasons feed pipeline reporting.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {DEAD_REASONS.map(r => (
            <div key={r} className="flex items-center gap-2">
              <Checkbox id={`dead-${r}`} checked={reasons.has(r)} onCheckedChange={() => toggle(r)} />
              <Label htmlFor={`dead-${r}`}>{r}</Label>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="dead-note">Note</Label>
          <Textarea id="dead-note" rows={3} value={note} onChange={e => setNote(e.target.value)} placeholder="Add context for the team" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="destructive" disabled={reasons.size === 0} onClick={() => { onSave([...reasons], note.trim()); onOpenChange(false) }}>
            {editing ? "Save reasons" : "Mark as dead"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function DeleteDealDialog({ open, onOpenChange, tenant, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; tenant: string; onConfirm: () => void }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete the deal with {tenant}?</AlertDialogTitle>
          <AlertDialogDescription>The deal, its proposals, tasks and updates are removed from the pipeline. You can restore it from this page until you leave.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep deal</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>Delete deal</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function DeadDealBanner({ dead, onEdit, onReopen }: { dead: NonNullable<DealLifecycle["dead"]>; onEdit: () => void; onReopen: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertTitle className="flex items-center gap-2">Dead deal <Badge variant="destructive">{dead.on}</Badge></AlertTitle>
      <AlertDescription>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap gap-1.5">{dead.reasons.map(r => <Badge key={r} variant="neutral">{r}</Badge>)}</div>
            {dead.note && <p className="text-sm text-foreground">{dead.note}</p>}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={onEdit}>Edit reasons</Button>
            <Button size="sm" variant="outline" onClick={onReopen}>Reopen deal</Button>
          </div>
        </div>
      </AlertDescription>
    </Alert>
  )
}

/** Deal level actions and the prototype settings that gate parts of the profile. */
export function DealActionsMenu({ executed, dead, onComplete, onDead, onDelete, settings }: {
  executed: boolean
  dead: boolean
  onComplete: () => void
  onDead: () => void
  onDelete: () => void
  settings: { label: string; checked: boolean; onChange: (c: boolean) => void }[]
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="icon-sm" aria-label="More deal actions" />}><MoreHorizontal /></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuItem disabled={executed || dead} onClick={onComplete}><CheckCircle2 />Complete deal</DropdownMenuItem>
          <DropdownMenuItem disabled={executed || dead} onClick={onDead}><Skull />Mark as dead</DropdownMenuItem>
          <Tooltip>
            <TooltipTrigger render={<span className="block" tabIndex={executed ? 0 : undefined} />}>
              <DropdownMenuItem variant="destructive" disabled={executed} onClick={onDelete}><Trash2 />Delete deal</DropdownMenuItem>
            </TooltipTrigger>
            {executed && <TooltipContent side="left" className="max-w-64">Executed deals cannot be deleted. Your role does not allow it.</TooltipContent>}
          </Tooltip>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Prototype settings</DropdownMenuLabel>
          {settings.map(st => <DropdownMenuCheckboxItem key={st.label} checked={st.checked} onCheckedChange={st.onChange}>{st.label}</DropdownMenuCheckboxItem>)}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
