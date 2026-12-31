import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { LEASES } from "@/components/leases-page"
import { AgentInsight, EmailCard, EmailPreviewPage } from "@/components/deal-steward-emails"
import { buildDigest, fmtDate, latestHeadline, useNewsSnapshot } from "@/components/tenant-digest"
import { setDigestPref, useDigestPrefs } from "@/lib/digest-prefs"
import { type NewsStory } from "@/lib/tenant-intelligence"

// Weekly tenant digest, shown as the email it would send. Built from leases, deals and the saved news snapshot.
// Nothing is sent from the prototype.

const MAX_ROWS = 5
const longDate = (d: Date) => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })
const shortDate = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

export function TenantDigestEmailPage() {
  const prefs = useDigestPrefs()
  const now = React.useMemo(() => new Date(), [])
  const { flags, expansions } = React.useMemo(() => buildDigest(LEASES, now), [now])
  const snap = useNewsSnapshot(true)

  const shownFlags = flags.slice(0, MAX_ROWS)
  const shownExpansions = prefs.expansion ? expansions.slice(0, MAX_ROWS) : []
  const newsTenants = [...new Set([...flags.map(f => f.tenant), ...(prefs.expansion ? expansions.map(e => e.tenant) : [])])]
  const headlines = newsTenants
    .map(t => ({ tenant: t, story: latestHeadline(snap, t) }))
    .filter((h): h is { tenant: string; story: NewsStory } => Boolean(h.story))
    .slice(0, MAX_ROWS)

  const soonest = flags[0]
  const insight = flags.length === 0
    ? "No tenant has a lease ending in the next 12 months without an open deal."
    : `${flags.length} ${flags.length === 1 ? "tenant has" : "tenants have"} a lease ending in the next 12 months and no open deal. ${soonest.tenant} is first, on ${fmtDate(soonest.expiry)}.${prefs.expansion && expansions.length > 0 ? ` ${expansions.length} ${expansions.length === 1 ? "tenant is" : "tenants are"} in active deals at more than one asset.` : ""}`

  const switches = (
    <div className="flex items-center gap-4">
      <div className="flex items-center gap-2">
        <Switch id="digest-on" size="sm" checked={prefs.digest} onCheckedChange={c => setDigestPref("digest", Boolean(c))} />
        <Label htmlFor="digest-on" className="font-normal">Weekly digest</Label>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="digest-expansion" size="sm" checked={prefs.expansion} disabled={!prefs.digest} onCheckedChange={c => setDigestPref("expansion", Boolean(c))} />
        <Label htmlFor="digest-expansion" className="font-normal">Expansion alerts</Label>
      </div>
    </div>
  )

  return (
    <EmailPreviewPage title="Tenant digest" agent="Tenant digest" agentHash="#/ai" actions={switches}>
      {!prefs.digest ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          The weekly digest is off, so no email is sent. Turn it on above to preview it.
        </div>
      ) : (
        <EmailCard
          actionLabel="Weekly digest"
          sender="VTS Tenant Digest"
          from="VTS Tenant Digest <no-reply@example.com>"
          recipients="Asset management team"
          subject={`Tenant digest: ${flags.length} red ${flags.length === 1 ? "flag" : "flags"} | ${shortDate(now)}`}
          date={longDate(now)}
          asset="All assets"
        >
          <div className="space-y-1.5">
            <p className="text-xxs font-semibold uppercase tracking-[0.12em] text-primary">Tenant digest</p>
            <h3 className="text-2xl font-semibold tracking-tight text-gray-900">Week of {shortDate(now)}</h3>
            <p className="text-sm text-gray-500">Red flags, expansion signals and headlines across your tenants</p>
          </div>

          <AgentInsight agent="Tenant digest">{insight}</AgentInsight>

          <div className="grid grid-cols-3 gap-3">
            {[
              { value: String(flags.length), label: "Red flags", highlight: flags.length > 0 },
              { value: prefs.expansion ? String(expansions.length) : "Off", label: "Expansion signals" },
              { value: String(headlines.length), label: "Headlines" },
            ].map(({ value, label, highlight }) => (
              <div key={label} className="rounded-xl border border-border p-3 text-center">
                <div className={`text-lg font-bold ${highlight ? "text-red-600" : "text-gray-900"}`}>{value}</div>
                <div className="text-xs text-gray-500 mt-0.5">{label}</div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-gray-900">Red flags</h4>
            <p className="text-xs text-gray-500">Lease expires within 12 months and no open deal</p>
            {shownFlags.length === 0 ? (
              <p className="text-sm text-gray-500">No expiring leases without a deal.</p>
            ) : (
              <div className="rounded-xl border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tenant</TableHead>
                      <TableHead>Expires</TableHead>
                      <TableHead className="text-right">Size</TableHead>
                      <TableHead>Time left</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shownFlags.map(f => (
                      <TableRow key={f.tenant}>
                        <TableCell className="font-medium">{f.tenant}</TableCell>
                        <TableCell>{fmtDate(f.expiry)}</TableCell>
                        <TableCell className="text-right tabular-nums">{f.sf.toLocaleString()} sf</TableCell>
                        <TableCell><Badge variant={f.months < 6 ? "destructive" : "warning"}>{f.months < 1 ? "Under 1 mo" : `${f.months} mo`}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            {flags.length > MAX_ROWS && <p className="text-xs text-gray-500">And {flags.length - MAX_ROWS} more in VTS.</p>}
          </div>

          {prefs.expansion && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-gray-900">Expansion signals</h4>
              <p className="text-xs text-gray-500">Active deals across more than one asset</p>
              {shownExpansions.length === 0 ? (
                <p className="text-sm text-gray-500">No tenants with deals at more than one asset.</p>
              ) : (
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {shownExpansions.map(e => (
                    <li key={e.tenant} className="flex items-start justify-between gap-3 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900">{e.tenant}</p>
                        <p className="text-xs text-gray-500">{e.assets.join(", ")}</p>
                      </div>
                      <Badge variant="info" className="shrink-0">{e.assets.length} assets</Badge>
                    </li>
                  ))}
                </ul>
              )}
              {expansions.length > MAX_ROWS && <p className="text-xs text-gray-500">And {expansions.length - MAX_ROWS} more in VTS.</p>}
            </div>
          )}

          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-gray-900">Headlines</h4>
            <p className="text-xs text-gray-500">Latest saved headline for the tenants above</p>
            {headlines.length === 0 ? (
              <p className="text-sm text-gray-500">{snap ? "No saved headlines for these tenants." : "Loading headlines."}</p>
            ) : (
              <ul className="space-y-2.5">
                {headlines.map(h => (
                  <li key={h.tenant}>
                    <a href={h.story.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary hover:underline">{h.story.title}</a>
                    <p className="text-xs text-gray-500">{h.tenant}, {h.story.source}, {fmtDate(h.story.published.slice(0, 10))}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <Button size="sm" onClick={() => { window.location.hash = "#/tenants" }}>Open tenants</Button>
          </div>
        </EmailCard>
      )}
    </EmailPreviewPage>
  )
}
