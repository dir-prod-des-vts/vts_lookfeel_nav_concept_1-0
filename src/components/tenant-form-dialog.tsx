import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FieldGroup } from "@/components/ui/field"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Pick, Row } from "@/components/deal-form"
import { INDUSTRIES } from "@/lib/tenant-meta"
import { LEASES } from "@/components/leases-page"
import { addTenant, setAddTenantOpen, useAddTenantOpen, useAddedTenants } from "@/lib/add-tenant"

// Add tenant form. Follows the legacy add company form: a required tenant name and an optional industry.
// The name is checked against existing tenants so the same company is not created twice.

const EXISTING = new Set(LEASES.map(l => l.tenant.trim().toLowerCase()))

export function TenantFormDialog({ open, onOpenChange, onSave, taken }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (tenant: { name: string; industry: string }) => void
  taken: Set<string>
}) {
  const [name, setName] = React.useState("")
  const [industry, setIndustry] = React.useState("")
  const [error, setError] = React.useState("")

  React.useEffect(() => {
    if (!open) return
    setName(""); setIndustry(""); setError("")
  }, [open])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) { setError("Tenant name is required"); return }
    if (EXISTING.has(trimmed.toLowerCase()) || taken.has(trimmed.toLowerCase())) { setError("A tenant with this name already exists"); return }
    onSave({ name: trimmed, industry: industry || "Other" })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add tenant</DialogTitle>
          <DialogDescription>Create a tenant to track before it has a lease. Fields marked with an asterisk are required.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-6">
          <FieldGroup className="grid grid-cols-1 gap-4">
            <Row id="tenant-name" label="Tenant name" required error={error}>
              <Input id="tenant-name" value={name} aria-invalid={error ? true : undefined} onChange={e => { setName(e.target.value); setError("") }} />
            </Row>
            <Row id="tenant-industry" label="Industry">
              <Pick id="tenant-industry" items={INDUSTRIES} value={industry} onChange={setIndustry} />
            </Row>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">Add tenant</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Mounted once in the app so any page can open it. */
export function GlobalTenantForm() {
  const open = useAddTenantOpen()
  const added = useAddedTenants()
  const taken = React.useMemo(() => new Set(added.map(t => t.name.toLowerCase())), [added])
  return <TenantFormDialog open={open} onOpenChange={setAddTenantOpen} onSave={addTenant} taken={taken} />
}
