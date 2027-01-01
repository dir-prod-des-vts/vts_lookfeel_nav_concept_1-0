import * as React from "react"
import { Waypoints } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TenantAvatar } from "@/components/tenant-avatar"
import { DEALS, type Deal } from "@/components/deals-page"
import { LEASES } from "@/components/leases-page"
import { openTenant } from "@/lib/route-state"
import { standardizedTenantName } from "@/lib/deals-meta"
import { tenantMeta } from "@/lib/tenant-meta"

// The tenant relationship popover, after the legacy deals list: a link with the connect icon opens a card with how
// long the relationship has run, the space and revenue, and a row per company in the tenant's family with its deal and
// lease counts. It only appears when the family has other deals or leases to show.

const EM = "—"

interface FamilyRow { name: string; parent: boolean; deals: number; activeDeals: number; leases: number; inPlace: number }

export interface RelationshipData {
  parent: string
  rows: FamilyRow[]
  length: string
  size: string
  revenue: string
  /** Deals and leases across the family, not counting the deal the link sits on. */
  others: number
}

const parseDate = (s: string) => { const [m, d, y] = s.split("/").map(Number); return new Date(y, m - 1, d) }

function compact(n: number, unit: string) {
  if (n <= 0) return EM
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M${unit}`
  if (n >= 1_000) return `${Math.round(n / 1_000)}K${unit}`
  return `${n}${unit}`
}

function duration(from: Date | null) {
  if (!from) return EM
  const months = Math.max(0, Math.round((Date.now() - from.getTime()) / (30.44 * 86_400_000)))
  const y = Math.floor(months / 12), m = months % 12
  return [y ? `${y} ${y === 1 ? "yr" : "yrs"}` : "", m ? `${m} ${m === 1 ? "mo" : "mos"}` : ""].filter(Boolean).join(" ") || "Under 1 mo"
}

export function relationshipFor(deal: Deal): RelationshipData {
  // Lookups run at render time, not module load, so the deals and leases modules are free to import this file.
  const parentOf = (t: string) => standardizedTenantName(t) ?? tenantMeta(t).parent
  const parent = parentOf(deal.tenant)
  const all = new Set([...DEALS.map(d => d.tenant), ...LEASES.map(l => l.tenant)])
  const names = [...new Set([deal.tenant, ...[...all].filter(t => parentOf(t) === parent)])]
  const family = { parent }
  const rows: FamilyRow[] = [...new Set([...names, family.parent])].map(name => {
    const deals = DEALS.filter(d => d.tenant === name)
    const leases = LEASES.filter(l => l.tenant === name)
    return {
      name, parent: name === family.parent,
      deals: deals.length, activeDeals: deals.filter(d => d.stage !== "Executed").length,
      leases: leases.length, inPlace: leases.filter(l => l.leaseStatus === "In Place").length,
    }
  }).sort((a, b) => Number(a.parent) - Number(b.parent) || b.leases + b.deals - (a.leases + a.deals))
  const leases = LEASES.filter(l => names.includes(l.tenant))
  const first = leases.map(l => parseDate(l.lcd)).filter(d => !Number.isNaN(d.getTime())).sort((a, b) => a.getTime() - b.getTime())[0] ?? null
  const others = rows.reduce((n, r) => n + r.deals + r.leases, 0) - 1
  return {
    parent: family.parent, rows, length: duration(first),
    size: compact(leases.reduce((n, l) => n + l.sf, 0), " sf"),
    revenue: compact(leases.reduce((n, l) => n + l.annualRent, 0), "").replace(/^(?!—)/, "$"),
    others,
  }
}

function Count({ total, note }: { total: number; note: string }) {
  if (!total) return <span className="text-muted-foreground">{EM}</span>
  return <div className="flex flex-col"><span>{total}</span><span className="text-xs text-muted-foreground">{note}</span></div>
}

export function TenantRelationshipCard({ deal }: { deal: Deal }) {
  const data = React.useMemo(() => relationshipFor(deal), [deal])
  const metrics = [["Relationship length", data.length], ["Size", data.size], ["Total revenue", data.revenue]]
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2 rounded-t-lg bg-primary px-4 py-3 text-primary-foreground">
        <Waypoints className="size-4" aria-hidden />
        <p className="text-sm font-semibold">Tenant relationship</p>
      </div>
      <dl className="grid grid-cols-3 gap-3 px-4 py-3">
        {metrics.map(([label, value]) => (
          <div key={label} className="flex flex-col">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm font-semibold tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <Table>
        <TableHeader>
          <TableRow><TableHead>Company</TableHead><TableHead>Deals</TableHead><TableHead>Leases</TableHead></TableRow>
        </TableHeader>
        <TableBody>
          {data.rows.map(r => (
            <TableRow key={r.name}>
              <TableCell>
                <div className="flex items-center gap-2">
                  <TenantAvatar name={r.name} />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm text-foreground">{r.name}</span>
                    {r.parent && <span className="text-xs text-muted-foreground">Parent company</span>}
                  </div>
                </div>
              </TableCell>
              <TableCell><Count total={r.deals} note={`${r.activeDeals} active`} /></TableCell>
              <TableCell><Count total={r.leases} note={`${r.inPlace} in place`} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="flex justify-center border-t border-border py-2">
        <Button variant="link" onClick={() => openTenant(data.parent)}>View tenant profile</Button>
      </div>
    </div>
  )
}

/** The trigger for a deal row: the connect icon and "Tenant relationship", or nothing when there is no relationship. */
export function TenantRelationshipLink({ deal }: { deal: Deal }) {
  const has = React.useMemo(() => relationshipFor(deal).others > 0, [deal])
  if (!has) return <span className="text-muted-foreground">{EM}</span>
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="link" size="sm" className="h-auto px-0" onClick={e => e.stopPropagation()} />}>
        <Waypoints data-icon="inline-start" />Tenant relationship
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[28rem] gap-0 p-0">
        <TenantRelationshipCard deal={deal} />
      </PopoverContent>
    </Popover>
  )
}

/** The standardized company a tenant is linked to, or null when VTS does not recognize the tenant. */
export function standardizedFor(tenant: string): string | null {
  const mapped = standardizedTenantName(tenant)
  if (mapped) return mapped
  return LEASES.some(l => l.tenant === tenant) ? tenantMeta(tenant).parent : null
}
