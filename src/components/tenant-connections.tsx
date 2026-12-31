import * as React from "react"
import { toast } from "sonner"
import { Plus, Search, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Pick, Row } from "@/components/deal-form"
import { OWNER_TEAM } from "@/components/tenant-relationship-owners"
import { type Lease } from "@/components/leases-page"
import { type Deal } from "@/components/deals-page"
import { type Contact } from "@/lib/tenant-profile-data"
import { ASSET_MANAGER } from "@/lib/tenants-data"
import { addConnection, removeConnection, useConnections, useTenantOwners } from "@/lib/tenant-connections"

// "Who knows this tenant": people on our side and how each is connected, derived from lease owners, deal assets and
// contacts, plus connections recorded by hand.

interface ConnectionRow {
  key: string
  person: string
  how: "Lease owner" | "Asset manager on a deal" | "Contact on the tenant" | "Recorded by hand"
  detail: string
  tenantContact: string
  manualId?: string
}

export function TenantConnections({ tenant, leases, deals, contacts }: { tenant: string; leases: Lease[]; deals: Deal[]; contacts: Contact[] }) {
  const owners = useTenantOwners(tenant)
  const manual = useConnections().filter(c => c.tenant === tenant)
  const [query, setQuery] = React.useState("")
  const [formOpen, setFormOpen] = React.useState(false)

  const tenantSide = contacts.filter(c => c.group !== "internal")

  const rows = React.useMemo(() => {
    const out: ConnectionRow[] = []
    for (const o of owners) {
      const labels = o.leaseIds.map(id => leases.find(l => l.id === id)).filter((l): l is Lease => Boolean(l)).map(l => `${l.asset}, suite ${l.suite}`)
      out.push({ key: `owner-${o.name}`, person: o.name, how: "Lease owner", detail: labels.length ? labels.join("; ") : "Relationship owner, no leases assigned", tenantContact: "Not recorded" })
    }
    const seen = new Set<string>()
    for (const d of deals) {
      const lead = ASSET_MANAGER[d.asset]
      if (!lead || seen.has(`${lead}|${d.id}`)) continue
      seen.add(`${lead}|${d.id}`)
      out.push({ key: `deal-${d.id}`, person: lead, how: "Asset manager on a deal", detail: `${d.dealType} at ${d.asset}, ${d.stage}`, tenantContact: d.contact?.split(" · ")[0] ?? "Not recorded" })
    }
    for (const c of contacts.filter(c => c.group === "internal")) {
      out.push({ key: `contact-${c.name}`, person: c.name, how: "Contact on the tenant", detail: `${c.title}, ${c.touchpoints} touchpoints`, tenantContact: tenantSide[0]?.name ?? "Not recorded" })
    }
    for (const m of manual) {
      out.push({ key: m.id, manualId: m.id, person: m.teamMember, how: "Recorded by hand", detail: m.note || "No note", tenantContact: m.contact })
    }
    return out
  }, [owners, leases, deals, contacts, manual, tenantSide])

  const q = query.trim().toLowerCase()
  const shown = q ? rows.filter(r => `${r.person} ${r.how} ${r.detail} ${r.tenantContact}`.toLowerCase().includes(q)) : rows
  const people = new Set(rows.map(r => r.person)).size

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-semibold text-foreground">Who knows {tenant}?</h3>
          <p className="text-sm text-muted-foreground">
            {rows.length === 0 ? "No connections yet." : `${people} ${people === 1 ? "person" : "people"} on our team with ${rows.length} ${rows.length === 1 ? "connection" : "connections"}.`}
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setFormOpen(true)}><Plus className="h-3.5 w-3.5" />Record connection</Button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-8" placeholder="Search people, leases or deals" aria-label={`Who knows ${tenant}`} value={query} onChange={e => setQuery(e.target.value)} />
      </div>

      {shown.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{rows.length === 0 ? "Assign a relationship owner or record a connection to see who knows this tenant." : "No matches."}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Our team</TableHead>
              <TableHead>How connected</TableHead>
              <TableHead>Detail</TableHead>
              <TableHead>Tenant contact</TableHead>
              <TableHead className="w-10"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map(r => (
              <TableRow key={r.key}>
                <TableCell className="font-medium">{r.person}</TableCell>
                <TableCell><Badge variant="outline">{r.how}</Badge></TableCell>
                <TableCell className="whitespace-normal text-muted-foreground">{r.detail}</TableCell>
                <TableCell>{r.tenantContact}</TableCell>
                <TableCell>
                  {r.manualId && (
                    <Button size="icon-sm" variant="ghost" aria-label="Remove connection" onClick={() => { removeConnection(r.manualId!); toast.success("Connection removed") }}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <ConnectionForm open={formOpen} onClose={() => setFormOpen(false)} tenant={tenant} contacts={tenantSide} />
    </div>
  )
}

function ConnectionForm({ open, onClose, tenant, contacts }: { open: boolean; onClose: () => void; tenant: string; contacts: Contact[] }) {
  const [teamMember, setTeamMember] = React.useState("")
  const [contact, setContact] = React.useState("")
  const [note, setNote] = React.useState("")
  const [error, setError] = React.useState("")

  React.useEffect(() => { if (open) { setTeamMember(""); setContact(""); setNote(""); setError("") } }, [open])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!teamMember) return setError("Choose a person on our team")
    if (!contact) return setError("Choose a tenant contact")
    addConnection({ tenant, teamMember, contact, note: note.trim() })
    toast.success("Connection recorded", { description: `${teamMember} knows ${contact}` })
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Record a connection</DialogTitle>
          <DialogDescription>Note who on our team knows someone at {tenant}, and how.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertDescription>{error}.</AlertDescription></Alert>}
          <FieldGroup>
            <Row id="conn-team" label="Person on our team" required>
              <Pick id="conn-team" items={OWNER_TEAM} value={teamMember} onChange={setTeamMember} />
            </Row>
            <Row id="conn-contact" label="Tenant contact" required>
              <Pick id="conn-contact" items={contacts.map(c => c.name)} value={contact} onChange={setContact} />
            </Row>
            <Row id="conn-note" label="Note">
              <Textarea id="conn-note" value={note} onChange={e => setNote(e.target.value)} placeholder="Worked together at a previous firm" />
            </Row>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit">Save connection</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
