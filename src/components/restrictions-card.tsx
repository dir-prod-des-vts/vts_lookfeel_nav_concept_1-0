import * as React from "react"
import { Plus, ShieldAlert, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { RecordFormDialog, type RecordValues } from "@/components/record-form-dialog"
import { RESTRICTION_TYPES, addRestriction, removeRestriction, restrictionsFor, useRestrictions } from "@/lib/restrictions"

// Exclusive uses, covenants and fund restrictions that apply to a deal's space or asset, with a way to add and remove them.
export function RestrictionsCard({ asset, suite }: { asset: string; suite?: string }) {
  const all = useRestrictions()
  const rows = restrictionsFor(all, asset, suite)
  const [open, setOpen] = React.useState(false)
  const save = (v: RecordValues) => {
    addRestriction({ type: v.type as (typeof RESTRICTION_TYPES)[number], asset, suite: v.wholeAsset === "Whole asset" ? "" : (suite ?? "").replace(/^Suite\s+/i, ""), holder: v.holder ?? "", description: v.description })
    setOpen(false)
  }
  return (
    <div className="flex flex-col">
      <div className="mt-4 mb-1 flex min-h-8 items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">Exclusives and restrictions</p>
        <Button variant="outline" size="xs" className="h-7 px-2.5" onClick={() => setOpen(true)}><Plus data-icon="inline-start" />Add</Button>
      </div>
      {rows.length === 0 && <p className="py-1.5 text-sm text-muted-foreground">None recorded for this space or asset.</p>}
      <ul className="flex flex-col gap-2 py-1.5">
        {rows.map(r => (
          <li key={r.id} className="flex items-start gap-2 rounded-lg border border-border p-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="warning">{r.type}</Badge>
                <span className="text-xs text-muted-foreground">{r.suite ? `Suite ${r.suite}` : "Whole asset"}{r.holder ? `, ${r.holder}` : ""}</span>
              </div>
              <p className="mt-1 text-sm text-foreground">{r.description}</p>
            </div>
            <Button variant="ghost" size="icon-xs" aria-label="Remove restriction" onClick={() => removeRestriction(r.id)}><Trash2 /></Button>
          </li>
        ))}
      </ul>
      <RecordFormDialog
        open={open}
        onOpenChange={setOpen}
        title="Add exclusive or restriction"
        description={`Applies to ${asset}${suite ? `, ${suite}` : ""}. Deals and spaces there will show it.`}
        submitLabel="Add restriction"
        idPrefix="restriction"
        fields={[
          { key: "type", label: "Type", section: "Restriction", type: "select", required: true, options: [...RESTRICTION_TYPES] },
          { key: "wholeAsset", label: "Applies to", section: "Restriction", type: "select", options: suite ? ["This space", "Whole asset"] : ["Whole asset"] },
          { key: "holder", label: "Held by", section: "Restriction", type: "text", hint: "Tenant, lender or fund that holds the right" },
          { key: "description", label: "Description", section: "Restriction", type: "textarea", required: true, span: true },
        ]}
        initial={{ type: RESTRICTION_TYPES[0], wholeAsset: suite ? "This space" : "Whole asset", holder: "", description: "" }}
        onSave={save}
      />
    </div>
  )
}

/** Count of restrictions on a space, for tables. */
export function RestrictionCount({ asset, suite }: { asset: string; suite: string }) {
  const n = restrictionsFor(useRestrictions(), asset, suite).length
  return n === 0 ? <span className="text-muted-foreground">–</span> : <Badge variant="warning" className="min-w-6 tabular-nums">{n}</Badge>
}
