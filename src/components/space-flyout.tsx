import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { TenantMark } from "@/components/tenant-mark"
import { Input } from "@/components/ui/input"
import { clearTenantLogo, readLogoFile, setTenantLogo, useTenantLogo } from "@/lib/tenant-logos"
import { ClearingPanel, clearablesFor, spaceScope, type Clearing } from "@/components/encumbrance-clearing"
import type { Space } from "@/components/stacking-plan"
import { setAddDealOpen } from "@/lib/add-deal"
import { setAddLeaseOpen } from "@/lib/add-lease"
import { Building2, ExternalLink, FileText, ShieldCheck, Handshake, StickyNote } from "lucide-react"

// Space detail flyout for the stacking plan. Modeled on the Preview flyout in the VTS app
// (SpacePreview): header, key metrics, then lease, sublease, deal and option cards.

const usd = (n?: number) => (n ? `$${n.toFixed(2)}` : "Not set")

function Section({ icon: Icon, title, action, children }: { icon: React.ElementType; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex shrink-0 flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {children}
    </section>
  )
}

function Rows({ rows }: { rows: { label: string; value?: React.ReactNode }[] }) {
  const shown = rows.filter(r => r.value !== undefined && r.value !== "")
  return (
    <dl className="flex flex-col divide-y divide-border/60">
      {shown.map(r => (
        <div key={r.label} className="flex items-baseline justify-between gap-4 py-2 first:pt-0 last:pb-0">
          <dt className="text-sm text-muted-foreground">{r.label}</dt>
          <dd className="text-right text-sm font-medium text-foreground">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

// Lets a user upload a logo for the tenant. An uploaded logo replaces the initials mark on the plans.
function LogoUpload({ tenant }: { tenant: string }) {
  const uploaded = useTenantLogo(tenant)
  const [error, setError] = React.useState<string | null>(null)
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    try { setTenantLogo(tenant, await readLogoFile(file)); setError(null) } catch (err) { setError(err instanceof Error ? err.message : "Upload failed.") }
  }
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm text-muted-foreground" htmlFor={`logo-${tenant}`}>Tenant logo</label>
      <div className="flex items-center gap-2">
        <Input id={`logo-${tenant}`} type="file" accept="image/*" onChange={onFile} className="h-8 text-xs" />
        {uploaded && <Button variant="outline" size="sm" onClick={() => clearTenantLogo(tenant)}>Remove</Button>}
      </div>
      <p className="text-xs text-muted-foreground">{error ?? (uploaded ? "Uploaded logo is used on the plans." : "No logo uploaded. Plans show an initials placeholder.")}</p>
    </div>
  )
}

type OptionInfo = { description: string; fields: { label: string; value: string }[]; legalSnippet: string }

export function SpaceFlyout({ space, floor, locationLabel, optionDetails, clearing, onClose, onOpenProfile, onOpenLease, onOpenDeals }: {
  space: Space | null
  floor: number | null
  /** Replaces "Floor N" for plans that are not stacked, such as a site plan. */
  locationLabel?: string
  optionDetails: Record<string, OptionInfo>
  clearing: Clearing
  onClose: () => void
  onOpenProfile?: () => void
  onOpenLease?: (tenant: string) => void
  onOpenDeals?: (tenant?: string) => void
}) {
  // Keep the last space while the sheet animates closed
  const [shown, setShown] = React.useState<{ space: Space; floor: number } | null>(null)
  React.useEffect(() => {
    if (space && floor !== null) setShown({ space, floor })
  }, [space, floor])
  const s = shown?.space
  if (!s || !shown) return null

  const occupied = Boolean(s.tenant)
  // Rights that need clearing are the same list the stacking plan popover shows. The renewal moves there from the options list.
  const clearables = clearablesFor(s, shown.floor, optionDetails, locationLabel)
  const scope = spaceScope(shown.floor, s.suite)
  const otherOptions = (s.leaseOptions ?? []).filter(o => o !== "Renewal Option" || !s.tenant)
  const tenantLabel = s.dba && s.dba !== s.tenant ? `${s.tenant}, ${s.dba}` : s.tenant

  const kpis = occupied
    ? [
        { label: "Size", value: `${s.sf.toLocaleString()} sf` },
        { label: "Base rent", value: usd(s.baseRent), sub: "per sf per year" },
        { label: "Gross rent", value: usd(s.grossRent), sub: "per sf per year" },
        { label: "Expires", value: s.lxd ?? "Not set", sub: s.expBucket === "m2m" ? "Month to month" : undefined },
      ]
    : [
        { label: "Size", value: `${s.sf.toLocaleString()} sf` },
        { label: "Days vacant", value: s.daysVacant !== undefined ? String(s.daysVacant) : "Not set" },
        { label: "Days listed", value: s.daysListed !== undefined ? String(s.daysListed) : s.listed ? "Listed" : "Not listed" },
        { label: "Deals", value: String(s.deals ?? 0) },
      ]

  return (
    <Sheet open={space !== null} onOpenChange={open => { if (!open) onClose() }}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="gap-1 border-b border-border/60 p-5 pr-12">
          <p className="eyebrow text-xs text-muted-foreground">{locationLabel ?? `Floor ${shown.floor}`}</p>
          <SheetTitle className="text-xl font-semibold">Suite {s.suite}</SheetTitle>
          <SheetDescription className="sr-only">Space details for suite {s.suite} at {locationLabel ?? `floor ${shown.floor}`}</SheetDescription>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge variant={occupied ? "secondary" : "outline"}>{occupied ? "Occupied" : "Vacant"}</Badge>
            {s.listed && <Badge variant="outline">Listed</Badge>}
            {s.sublease && <Badge variant="outline">Sublease</Badge>}
            {s.committedLease && <Badge variant="outline">Committed lease</Badge>}
          </div>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          <div className="grid shrink-0 grid-cols-2 divide-x divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-card [&>*:nth-child(-n+2)]:border-t-0">
            {kpis.map(k => (
              <div key={k.label} className="px-4 py-3">
                <p className="mb-1 eyebrow text-xs text-muted-foreground">{k.label}</p>
                <p className="text-xl font-medium tabular-nums text-foreground">{k.value}</p>
                {k.sub && <p className="mt-1 text-xs text-muted-foreground">{k.sub}</p>}
              </div>
            ))}
          </div>

          {occupied && s.tenant && (
            <Section icon={Building2} title="In-place lease" action={onOpenLease && <Button variant="link" size="sm" className="h-auto gap-1 px-0" onClick={() => onOpenLease(s.tenant!)}>View lease<ExternalLink className="h-3 w-3" /></Button>}>
              <div className="flex items-center gap-3">
                <TenantMark name={s.tenant} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{tenantLabel}</p>
                  {s.industry && <p className="truncate text-xs text-muted-foreground">{s.industry}</p>}
                </div>
              </div>
              <Rows rows={[
                { label: "Standardized tenant", value: s.standardizedTenant },
                { label: "Commencement", value: s.lcd },
                { label: "Expiration", value: s.lxd },
                { label: "Base rent", value: s.baseRent ? `${usd(s.baseRent)}/sf` : undefined },
                { label: "Gross rent", value: s.grossRent ? `${usd(s.grossRent)}/sf` : undefined },
                { label: "In-place rent", value: s.inPlaceRent ? `${usd(s.inPlaceRent)}/sf` : undefined },
              ]} />
              <LogoUpload tenant={s.tenant} />
            </Section>
          )}

          {s.committedLease && (
            <Section icon={FileText} title="Committed lease" action={onOpenLease && s.committedTenant && <Button variant="link" size="sm" className="h-auto gap-1 px-0" onClick={() => onOpenLease(s.committedTenant!)}>View lease<ExternalLink className="h-3 w-3" /></Button>}>
              <Rows rows={[
                { label: "Tenant", value: s.committedTenant },
                { label: "Commencement", value: s.committedLcd },
                { label: "Expiration", value: s.committedLxd },
              ]} />
            </Section>
          )}

          {(s.deals ?? 0) > 0 && (
            <Section icon={Handshake} title="Deals" action={onOpenDeals && <Button variant="link" size="sm" className="h-auto gap-1 px-0" onClick={() => onOpenDeals(s.dealNote?.split("|")[0]?.trim() || s.committedTenant)}>View deals<ExternalLink className="h-3 w-3" /></Button>}>
              <Rows rows={[
                { label: "Active deals", value: String(s.deals) },
                { label: "Latest note", value: s.dealNote },
              ]} />
            </Section>
          )}

          {(clearables.length > 0 || otherOptions.length > 0) && (
            <Section icon={ShieldCheck} title="Options and rights">
              <Accordion multiple defaultValue={clearables.length > 0 ? ["encumbrances"] : []} className="flex flex-col">
                {clearables.length > 0 && (
                  <AccordionItem value="encumbrances" className="border-b border-border/60 last:border-b-0">
                    <AccordionTrigger>Encumbrances</AccordionTrigger>
                    <AccordionContent className="[&_p:not(:last-child)]:mb-0">
                      <ClearingPanel scope={scope} items={clearables} clearing={clearing} compact />
                    </AccordionContent>
                  </AccordionItem>
                )}
                {otherOptions.map(opt => {
                  const detail = optionDetails[opt]
                  return (
                    <AccordionItem key={opt} value={opt} className="border-b border-border/60 last:border-b-0">
                      <AccordionTrigger>{opt}</AccordionTrigger>
                      <AccordionContent>
                        {detail ? (
                          <div className="flex flex-col gap-3">
                            <p className="text-sm text-muted-foreground">{detail.description}</p>
                            <Rows rows={detail.fields} />
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">No abstract details yet.</p>
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  )
                })}
              </Accordion>
            </Section>
          )}

          {s.internalNote && (
            <Section icon={StickyNote} title="Internal note">
              <p className="text-sm leading-relaxed text-foreground">{s.internalNote}</p>
            </Section>
          )}
        </div>

        <SheetFooter className="flex-row flex-wrap justify-end border-t border-border/60 p-4">
          {!occupied && <Button variant="outline" onClick={() => setAddDealOpen(true)}>Add deal</Button>}
          {!occupied && <Button variant="outline" onClick={() => setAddLeaseOpen(true, { space: `Suite ${s.suite}` })}>Add lease</Button>}
          {onOpenProfile && (
            <Button onClick={onOpenProfile}>
              Open space profile
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
