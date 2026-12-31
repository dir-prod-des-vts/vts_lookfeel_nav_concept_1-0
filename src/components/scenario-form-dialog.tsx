import * as React from "react"
import { Plus, X } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FieldGroup } from "@/components/ui/field"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DateField } from "@/components/date-field"
import { GRID, Multi, Num, Pick, Row, Section } from "@/components/deal-form"
import { SPACES, type Space } from "@/components/spaces-page"
import { openBudgetFormWith, monthsFromTerm } from "@/lib/budget-prefill"
import { SPACE_TYPES, floorsOf, longDate, toYMD, type AssetRef } from "@/components/space-form-dialog"

// Add scenario form. A marketing scenario is a what-if set of hypothetical spaces for one asset, each tied to the
// real spaces it would come from. Fields, labels and validation follow the legacy marketing scenario form.

const AVAILABILITIES = ["Arranged", "Immediate", "Month to month", "Not available", "Specified date"]

interface HypotheticalSpace {
  key: number
  suite: string
  size: string
  availability: string
  availabilityDate: Date | null
  spaceType: string
  floor: string
  originating: string[]
}

interface FormValues {
  asset: string
  description: string
  effectiveOn: Date | null
  spaces: HypotheticalSpace[]
}

let nextKey = 1
const blankSpace = (): HypotheticalSpace => ({
  key: nextKey++, suite: "", size: "", availability: "Immediate", availabilityDate: null, spaceType: "Office", floor: "", originating: [],
})
const blank = (asset: string): FormValues => ({ asset, description: "", effectiveOn: null, spaces: [blankSpace()] })

type Errors = { asset?: string; description?: string; spaces?: string; byKey: Record<number, Partial<Record<string, string>>> }

function validate(v: FormValues): Errors {
  const e: Errors = { byKey: {} }
  if (!v.asset) e.asset = "Select asset"
  if (!v.description.trim()) e.description = "Description is required"
  if (v.asset && v.spaces.length === 0) e.spaces = "At least one hypothetical space is required"
  for (const s of v.spaces) {
    const se: Partial<Record<string, string>> = {}
    if (!s.suite.trim()) se.suite = "Unit required"
    if (s.size.trim() === "") se.size = "Space size is required"
    if (!s.floor) se.floor = "Please select a floor"
    if (s.originating.length === 0) se.originating = "At least one originating space is required"
    if (Object.keys(se).length) e.byKey[s.key] = se
  }
  return e
}

let created = 0

/** The spaces a scenario adds to the list: hypothetical, so they do not count toward asset metrics. */
let scenarioCount = 0

function toSpaces(v: FormValues, scenarioId = `scenario-${++scenarioCount}`): Space[] {
  return v.spaces.map(s => ({
    id: `new-scenario-${++created}`,
    asset: v.asset,
    status: s.availability === "Not available" ? "Unavailable" : "Available",
    floor: s.floor,
    floorNum: Number(s.floor.replace(/\D/g, "")) || 0,
    space: s.suite.trim(),
    sf: Number(s.size) || 0,
    listingSf: null,
    availability: s.availability === "Specified date" && s.availabilityDate ? longDate(s.availabilityDate) : s.availability,
    listingStatus: "Inactive",
    onMarketDate: toYMD(new Date()),
    askingRent: null,
    term: "TBD",
    condition: "Pre-existing",
    days: 0,
    docs: 0,
    archivedDate: null,
    hypothetical: true,
    scenario: {
      id: scenarioId, description: v.description.trim(), effectiveOn: v.effectiveOn ? toYMD(v.effectiveOn) : "",
      spaceType: s.spaceType, availabilityDate: s.availabilityDate ? toYMD(s.availabilityDate) : "", originating: s.originating,
    },
  }))
}

const ymd = (s: string) => { if (!s) return null; const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d) }

function valuesFromScenario(spaces: Space[]): FormValues {
  const first = spaces[0]
  return {
    asset: first.asset, description: first.scenario?.description ?? "", effectiveOn: ymd(first.scenario?.effectiveOn ?? ""),
    spaces: spaces.map(sp => ({
      key: nextKey++, suite: sp.space, size: String(sp.sf),
      availability: sp.scenario?.availabilityDate ? "Specified date" : sp.status === "Unavailable" ? "Not available" : sp.availability,
      availabilityDate: ymd(sp.scenario?.availabilityDate ?? ""), spaceType: sp.scenario?.spaceType ?? "Office", floor: sp.floor, originating: sp.scenario?.originating ?? [],
    })),
  }
}

const originLabel = (s: Space) => `${s.floor}, ${s.space} (${s.sf.toLocaleString()} sf)`

export function ScenarioFormDialog({ open, onOpenChange, assets, defaultAsset, scenarioSpaces, onSave }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  assets: AssetRef[]
  defaultAsset?: string
  /** Edit mode: the spaces of the scenario being changed. */
  scenarioSpaces?: Space[] | null
  onSave: (spaces: Space[], editingScenarioId?: string) => void
}) {
  const [v, setV] = React.useState<FormValues>(() => blank(""))
  const [errors, setErrors] = React.useState<Errors | null>(null)

  React.useEffect(() => {
    if (!open) return
    setV(scenarioSpaces?.length ? valuesFromScenario(scenarioSpaces) : blank(defaultAsset ?? ""))
    setErrors(null)
  }, [open, defaultAsset, scenarioSpaces])

  const floors = React.useMemo(() => floorsOf(v.asset), [v.asset])
  const assetSpaces = React.useMemo(() => SPACES.filter(s => s.asset === v.asset && s.status !== "Archived"), [v.asset])
  const originOptions = React.useMemo(() => assetSpaces.map(originLabel), [assetSpaces])

  const patch = (key: number, next: Partial<HypotheticalSpace>) => setV(prev => ({ ...prev, spaces: prev.spaces.map(s => (s.key === key ? { ...s, ...next } : s)) }))

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const next = validate(v)
    setErrors(next)
    if (next.asset || next.description || next.spaces || Object.keys(next.byKey).length) return
    const editingId = scenarioSpaces?.[0]?.scenario?.id
    onSave(toSpaces(v, editingId), editingId)
    onOpenChange(false)
  }

  const messages = errors ? [errors.asset, errors.description, errors.spaces, ...Object.values(errors.byKey).flatMap(e => Object.values(e))].filter(Boolean) : []

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border/60 p-5">
          <DialogTitle>{scenarioSpaces?.length ? "Edit scenario" : "New scenario"}</DialogTitle>
          <DialogDescription>Plan hypothetical spaces for an asset. They show in the spaces list but do not affect asset metrics.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-1 flex-col gap-8 overflow-y-auto p-5">
            {messages.length > 0 && (
              <Alert variant="destructive">
                <AlertTitle>{messages.length === 1 ? "1 field needs attention" : `${messages.length} fields need attention`}</AlertTitle>
                <AlertDescription>{[...new Set(messages)].join(". ")}.</AlertDescription>
              </Alert>
            )}

            <Section title="Scenario details">
              <FieldGroup className={GRID}>
                <Row id="scenario-asset" label="Asset" required error={errors?.asset} className="sm:col-span-2">
                  <Pick
                    id="scenario-asset" items={assets.map(a => a.name)} value={v.asset}
                    onChange={asset => setV(prev => ({ ...prev, asset, spaces: [blankSpace()] }))} invalid={Boolean(errors?.asset)}
                  />
                </Row>
                <Row id="scenario-description" label="Description" required error={errors?.description}>
                  <Input
                    id="scenario-description" value={v.description} aria-invalid={errors?.description ? true : undefined}
                    onChange={e => setV(prev => ({ ...prev, description: e.target.value }))}
                  />
                </Row>
                <Row id="scenario-effective" label="Effective date">
                  <DateField id="scenario-effective" label="Effective date" value={v.effectiveOn} onChange={d => setV(prev => ({ ...prev, effectiveOn: d ?? null }))} />
                </Row>
              </FieldGroup>
            </Section>

            {v.asset && (
              <Section title="Hypothetical spaces">
                <div className="flex flex-col gap-4">
                  {v.spaces.map((s, i) => {
                    const se = errors?.byKey[s.key] ?? {}
                    return (
                      <Card key={s.key}>
                        <CardHeader>
                          <CardTitle>Space {i + 1}</CardTitle>
                          <CardAction>
                            <Button type="button" variant="ghost" size="sm" aria-label={`Remove space ${i + 1}`} onClick={() => setV(prev => ({ ...prev, spaces: prev.spaces.filter(x => x.key !== s.key) }))}>
                              <X />Remove
                            </Button>
                          </CardAction>
                        </CardHeader>
                        <CardContent>
                          <FieldGroup className={GRID}>
                            <Row id={`scenario-suite-${s.key}`} label="Space" required error={se.suite}>
                              <Input id={`scenario-suite-${s.key}`} value={s.suite} aria-invalid={se.suite ? true : undefined} onChange={e => patch(s.key, { suite: e.target.value })} />
                            </Row>
                            <Row id={`scenario-size-${s.key}`} label="Size" required error={se.size}>
                              <Num id={`scenario-size-${s.key}`} value={s.size} onChange={x => patch(s.key, { size: x })} suffix="sf" invalid={Boolean(se.size)} />
                            </Row>
                            <Row id={`scenario-availability-${s.key}`} label="Availability" required>
                              <Pick
                                id={`scenario-availability-${s.key}`} items={AVAILABILITIES} value={s.availability}
                                onChange={availability => patch(s.key, { availability, availabilityDate: availability === "Specified date" ? s.availabilityDate : null })}
                              />
                            </Row>
                            {s.availability === "Specified date" && (
                              <Row id={`scenario-date-${s.key}`} label="Available date">
                                <DateField id={`scenario-date-${s.key}`} label="Available date" value={s.availabilityDate} onChange={d => patch(s.key, { availabilityDate: d ?? null })} />
                              </Row>
                            )}
                            <Row id={`scenario-type-${s.key}`} label="Space type">
                              <Pick id={`scenario-type-${s.key}`} items={SPACE_TYPES} value={s.spaceType} onChange={spaceType => patch(s.key, { spaceType })} />
                            </Row>
                            <Row id={`scenario-floor-${s.key}`} label="Floor" required error={se.floor}>
                              <Pick id={`scenario-floor-${s.key}`} items={floors} value={s.floor} onChange={floor => patch(s.key, { floor })} invalid={Boolean(se.floor)} />
                            </Row>
                            <Row id={`scenario-origin-${s.key}`} label="Originating spaces" required error={se.originating} className="sm:col-span-2">
                              <Multi
                                id={`scenario-origin-${s.key}`} items={originOptions} value={s.originating} placeholder="Select spaces"
                                invalid={Boolean(se.originating)} onChange={originating => patch(s.key, { originating })}
                              />
                            </Row>
                          </FieldGroup>
                        </CardContent>
                      </Card>
                    )
                  })}
                  <Button type="button" variant="outline" className="w-full" onClick={() => setV(prev => ({ ...prev, spaces: [...prev.spaces, blankSpace()] }))}>
                    <Plus />Add space
                  </Button>
                </div>
              </Section>
            )}
          </div>
          <DialogFooter className="mx-0 mb-0 border-t border-border/60 p-4">
            {scenarioSpaces?.length ? (
              <Button type="button" variant="outline" className="sm:mr-auto" onClick={() => {
                const first = scenarioSpaces[0]
                onOpenChange(false)
                openBudgetFormWith({
                  source: `scenario ${first.scenario?.description ?? ""}`.trim(), label: first.scenario?.description, asset: first.asset,
                  floor: first.floor, suite: first.space, size: first.sf || undefined,
                  rent: first.askingRent ?? undefined, term: monthsFromTerm(first.term),
                })
              }}>Create budget</Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
