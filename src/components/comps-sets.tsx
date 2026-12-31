import * as React from "react"
import { Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { addCompSet, assignComps, removeCompSet, useCompExtras } from "@/lib/comp-extras"

// Comp sets: create named sets and put comps in them. The comps table filters by set.

export function CompSetsDialog({ open, onOpenChange, countBySet }: { open: boolean; onOpenChange: (o: boolean) => void; countBySet: Record<string, number> }) {
  const { sets } = useCompExtras()
  const [name, setName] = React.useState("")
  React.useEffect(() => { if (open) setName("") }, [open])

  function add(e: React.FormEvent) {
    e.preventDefault()
    const made = addCompSet(name)
    if (!made) return
    setName("")
    toast.success(`Set ${made.name} is ready`)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Comp sets</DialogTitle>
          <DialogDescription>Group comps by submarket, competitive set or any list you track. Add comps to a set from the table.</DialogDescription>
        </DialogHeader>
        <form onSubmit={add} className="flex items-end gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Label htmlFor="comp-set-name">New set name</Label>
            <Input id="comp-set-name" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <Button type="submit" disabled={!name.trim()}><Plus />Create set</Button>
        </form>
        {sets.length === 0 ? <p className="text-sm text-muted-foreground">No sets yet.</p> : (
          <ul className="flex flex-col divide-y divide-border/60">
            {sets.map(s => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{countBySet[s.id] ?? 0} {(countBySet[s.id] ?? 0) === 1 ? "comp" : "comps"}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => { removeCompSet(s.id); toast.success(`Set ${s.name} deleted`, { description: "The comps stay in your database." }) }}><Trash2 />Delete</Button>
              </li>
            ))}
          </ul>
        )}
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Done</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function CompSetAssignDialog({ compIds, onClose, onManage }: { compIds: string[] | null; onClose: () => void; onManage: () => void }) {
  const { sets } = useCompExtras()
  const [setId, setSetId] = React.useState("")
  React.useEffect(() => { if (compIds) setSetId("") }, [compIds])
  const count = compIds?.length ?? 0
  const chosen = sets.find(s => s.id === setId)

  function apply(member: boolean) {
    if (!compIds || !chosen) return
    assignComps(compIds, chosen.id, member)
    toast.success(member ? `${count} ${count === 1 ? "comp" : "comps"} added to ${chosen.name}` : `${count} ${count === 1 ? "comp" : "comps"} removed from ${chosen.name}`)
    onClose()
  }

  return (
    <Dialog open={compIds !== null} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Add to a comp set</DialogTitle>
          <DialogDescription>{count} {count === 1 ? "comp" : "comps"} selected.</DialogDescription>
        </DialogHeader>
        {sets.length === 0 ? (
          <div className="flex flex-col items-start gap-2">
            <p className="text-sm text-muted-foreground">Create a set first, then add comps to it.</p>
            <Button variant="outline" onClick={() => { onClose(); onManage() }}>Create a set</Button>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <p className="text-sm text-muted-foreground">Comp set</p>
            <Select items={sets.map(s => ({ value: s.id, label: s.name }))} value={setId || null} onValueChange={x => x && setSetId(x as string)}>
              <SelectTrigger className="w-full" aria-label="Comp set"><SelectValue placeholder="Select a set" /></SelectTrigger>
              <SelectContent>{sets.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="outline" disabled={!chosen} onClick={() => apply(false)}>Remove from set</Button>
          <Button disabled={!chosen} onClick={() => apply(true)}>Add to set</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
