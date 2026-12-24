import * as React from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateDocSet, useCreateTask } from "@/api/uploads"
import { COUNTRIES, DOCUMENT_TYPES, DOCUMENT_TYPE_LABEL, formatTaskId, type DocSet } from "@/data/abstraction"

// Create flows through the upload hooks. The legacy page has no create controls, so these are a prototype
// addition that lets every table state be reached without a backend (MOCKED in live mode, see src/api/uploads).

type HookResult<T> = { ok: true; value: T } | { ok: false; error: { message: string } }
const result = <T,>(r: HookResult<T>, id: (v: T) => string, done: (id: string) => void, label: (id: string) => string) => {
  if (r.ok) { const made = id(r.value); toast(label(made)); done(made) } else toast.error(r.error.message)
}

export interface NewTaskDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  docSets: DocSet[]
  onCreated?: (taskId: string) => void
}

export function NewTaskDialog({ open, onOpenChange, docSets, onCreated }: NewTaskDialogProps) {
  const [docSetId, setDocSetId] = React.useState<string | null>(null)
  const [type, setType] = React.useState<string | null>(null)
  const createTask = useCreateTask()
  React.useEffect(() => { if (!open) { setDocSetId(null); setType(null) } }, [open])
  const setItems = docSets.map(d => ({ label: `${d.tenantName ?? "No tenant"}, ${d.property.name} (${d.documentSetId})`, value: d.documentSetId }))
  const typeItems = DOCUMENT_TYPES.map(t => ({ label: DOCUMENT_TYPE_LABEL[t], value: t as string }))
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New task</DialogTitle>
          <DialogDescription>Add an abstraction task to a doc set. It starts as Submitted.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="new-task-docset">Doc set</FieldLabel>
            <Select items={setItems} value={docSetId} onValueChange={v => setDocSetId(v as string | null)}>
              <SelectTrigger id="new-task-docset" className="w-full"><SelectValue placeholder="Select a doc set" /></SelectTrigger>
              <SelectContent>{setItems.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="new-task-type">Document type</FieldLabel>
            <Select items={typeItems} value={type} onValueChange={v => setType(v as string | null)}>
              <SelectTrigger id="new-task-type" className="w-full"><SelectValue placeholder="Select a document type" /></SelectTrigger>
              <SelectContent>{typeItems.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={!docSetId || !type || createTask.isPending}
            onClick={async () => result(await createTask.mutate({ docSetId: docSetId!, documentType: type! }), v => v.taskId, id => { onOpenChange(false); onCreated?.(id) }, id => `Task ${formatTaskId(id)} created.`)}
          >Create task</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export interface NewDocSetDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Assets the new doc set can belong to. */
  assets: { name: string; country: string | null }[]
}

export function NewDocSetDialog({ open, onOpenChange, assets }: NewDocSetDialogProps) {
  const [tenant, setTenant] = React.useState("")
  const [asset, setAsset] = React.useState<string | null>(null)
  const [type, setType] = React.useState<string | null>(null)
  const createDocSet = useCreateDocSet()
  React.useEffect(() => { if (!open) { setTenant(""); setAsset(null); setType(null) } }, [open])
  const items = assets.map(a => ({ label: a.name, value: a.name }))
  const typeItems = DOCUMENT_TYPES.map(t => ({ label: DOCUMENT_TYPE_LABEL[t], value: t as string }))
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New doc set</DialogTitle>
          <DialogDescription>A doc set groups the documents of a single tenant lease. It starts with one task so it shows in the tables.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="new-docset-tenant">Tenant</FieldLabel>
            <Input id="new-docset-tenant" value={tenant} onChange={e => setTenant(e.target.value)} placeholder="Tenant name" />
          </Field>
          <Field>
            <FieldLabel htmlFor="new-docset-asset">Asset</FieldLabel>
            <Select items={items} value={asset} onValueChange={v => setAsset(v as string | null)}>
              <SelectTrigger id="new-docset-asset" className="w-full"><SelectValue placeholder="Select an asset" /></SelectTrigger>
              <SelectContent>{items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="new-docset-type">First document type</FieldLabel>
            <Select items={typeItems} value={type} onValueChange={v => setType(v as string | null)}>
              <SelectTrigger id="new-docset-type" className="w-full"><SelectValue placeholder="Select a document type" /></SelectTrigger>
              <SelectContent>{typeItems.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </FieldGroup>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={!tenant.trim() || !asset || !type || createDocSet.isPending}
            onClick={async () => {
              const a = assets.find(x => x.name === asset)
              const country = a?.country ?? COUNTRIES[0].name
              const made = await createDocSet.mutate({ tenantName: tenant.trim(), propertyName: asset!, country, firstDocumentType: type! })
              result(made, v => v.docSetId, () => onOpenChange(false), id => `Doc set ${id} created.`)
            }}
          >Create doc set</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
