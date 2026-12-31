import * as React from "react"
import { toast } from "sonner"
import { Plus } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { Pick, Row } from "@/components/deal-form"
import { setTenantOwners, useTenantOwners } from "@/lib/tenant-connections"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"

// Relationship owners follow the legacy tenant relationship owner: one team member per owner, with the leases they
// look after. An owner is required and the same person cannot be added twice.

export interface RelationshipOwner { name: string; leaseIds: string[] }
export interface OwnableLease { id: string; label: string }

const TEAM = ["Jordan Ellis", "Anita Rao", "Reggie Cole", "Cole Hart"]
const initialsOf = (name: string) => name.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase()

export const OWNER_TEAM = TEAM

export function RelationshipOwners({ leases, tenant = "" }: { leases: OwnableLease[]; tenant?: string }) {
  // Owners are stored per tenant so the Connections view can read them.
  const owners: RelationshipOwner[] = useTenantOwners(tenant)
  const setOwners = (update: (prev: RelationshipOwner[]) => RelationshipOwner[]) => setTenantOwners(tenant, update(owners))
  const [form, setForm] = React.useState<{ mode: "add" } | { mode: "edit"; owner: RelationshipOwner } | null>(null)
  const [toDelete, setToDelete] = React.useState<RelationshipOwner | null>(null)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Team members who own this relationship, and the leases they look after.</p>
        <Button size="sm" className="gap-1.5" onClick={() => setForm({ mode: "add" })}><Plus className="h-3.5 w-3.5" />Add owner</Button>
      </div>
      {owners.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">No relationship owners yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {owners.map(o => (
            <li key={o.name} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-3">
                <Avatar className="size-9"><AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">{initialsOf(o.name)}</AvatarFallback></Avatar>
                <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{o.name}</p>
                <Button size="sm" variant="ghost" onClick={() => setForm({ mode: "edit", owner: o })}>Edit</Button>
                <Button size="sm" variant="ghost" onClick={() => setToDelete(o)}>Delete</Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {o.leaseIds.length === 0
                  ? <span className="text-xs text-muted-foreground">No leases assigned</span>
                  : o.leaseIds.map(id => <Badge key={id} variant="outline" className="rounded-md font-normal">{leases.find(l => l.id === id)?.label ?? id}</Badge>)}
              </div>
            </li>
          ))}
        </ul>
      )}

      <OwnerForm
        form={form} leases={leases} taken={owners.map(o => o.name)}
        onClose={() => setForm(null)}
        onSave={(next, previous) => {
          setOwners(prev => previous ? prev.map(o => (o.name === previous.name ? next : o)) : [...prev, next])
          toast.success(previous ? "Relationship owner updated" : "Relationship owner added", { description: next.name })
        }}
      />
      <AlertDialog open={toDelete !== null} onOpenChange={o => { if (!o) setToDelete(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this owner?</AlertDialogTitle>
            <AlertDialogDescription>{toDelete?.name} will no longer own this relationship.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (toDelete) setOwners(prev => prev.filter(o => o.name !== toDelete.name)); setToDelete(null); toast.success("Relationship owner removed") }}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function OwnerForm({ form, leases, taken, onClose, onSave }: {
  form: { mode: "add" } | { mode: "edit"; owner: RelationshipOwner } | null
  leases: OwnableLease[]
  taken: string[]
  onClose: () => void
  onSave: (next: RelationshipOwner, previous?: RelationshipOwner) => void
}) {
  const previous = form?.mode === "edit" ? form.owner : undefined
  const [name, setName] = React.useState("")
  const [leaseIds, setLeaseIds] = React.useState<string[]>([])
  const [error, setError] = React.useState("")

  React.useEffect(() => {
    if (form === null) return
    setName(previous?.name ?? ""); setLeaseIds(previous?.leaseIds ?? []); setError("")
  }, [form, previous])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name) return setError("Owner is required")
    if (name !== previous?.name && taken.includes(name)) return setError("This owner already exists")
    onSave({ name, leaseIds }, previous)
    onClose()
  }

  return (
    <Dialog open={form !== null} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{previous ? "Edit relationship owner" : "Add relationship owner"}</DialogTitle>
          <DialogDescription>Choose the team member and the leases they look after.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertDescription>{error}.</AlertDescription></Alert>}
          <FieldGroup>
            <Row id="owner-name" label="Owner" required>
              <Pick id="owner-name" items={TEAM} value={name} onChange={setName} invalid={Boolean(error)} />
            </Row>
          </FieldGroup>
          {leases.length > 0 && (
            <div className="flex flex-col gap-2">
              <Label>Leases</Label>
              {leases.map(l => (
                <div key={l.id} className="flex items-center gap-2">
                  <Checkbox id={`owner-lease-${l.id}`} checked={leaseIds.includes(l.id)} onCheckedChange={c => setLeaseIds(prev => (c ? [...prev, l.id] : prev.filter(x => x !== l.id)))} />
                  <Label htmlFor={`owner-lease-${l.id}`}>{l.label}</Label>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit">{previous ? "Save" : "Add owner"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
