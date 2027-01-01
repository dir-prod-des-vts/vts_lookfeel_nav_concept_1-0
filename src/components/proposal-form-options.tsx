import { Textarea } from "@/components/ui/textarea"
import { Choice, EntryEditor, FormSection, Row } from "@/components/proposal-form-fields"
import {
  LEASE_INFO_KINDS, OPTION_KINDS, RENEWAL_OPTIONS, RISK_KINDS, blankEntry,
  type EntryListKey, type EntryRow, type ProposalValues,
} from "@/lib/proposal-form-model"

export function OptionsTab({ v, setField, addEntry, patchEntry, removeEntry, notesAi }: {
  v: ProposalValues
  setField: <K extends keyof ProposalValues>(key: K, value: ProposalValues[K]) => void
  addEntry: (list: EntryListKey, row: EntryRow) => void
  patchEntry: (list: EntryListKey, id: number, change: Partial<EntryRow>) => void
  removeEntry: (list: EntryListKey, id: number) => void
  notesAi: boolean
}) {
  return (
    <div className="flex flex-col gap-4">
      <FormSection title="Options and rights">
        <Row label="Renewal option" hint="A quick summary. Add a renewal option below for the full terms.">
          <Choice label="Renewal option" items={RENEWAL_OPTIONS} value={v.renewalOption} onChange={x => setField("renewalOption", x)} />
        </Row>
        <EntryEditor title="Option or right" kinds={OPTION_KINDS} items={v.options} listKey="options"
          onAdd={kind => addEntry("options", blankEntry(OPTION_KINDS, kind))} onRemove={id => removeEntry("options", id)} onChange={(id, c) => patchEntry("options", id, c)} />
      </FormSection>
      <FormSection title="Lease info">
        <EntryEditor title="Lease info entry" kinds={LEASE_INFO_KINDS} items={v.leaseInfo} listKey="leaseInfo"
          onAdd={kind => addEntry("leaseInfo", blankEntry(LEASE_INFO_KINDS, kind))} onRemove={id => removeEntry("leaseInfo", id)} onChange={(id, c) => patchEntry("leaseInfo", id, c)} />
      </FormSection>
      <FormSection title="Tenant risks">
        <EntryEditor title="Tenant risk" kinds={RISK_KINDS} items={v.risks} listKey="risks"
          onAdd={kind => addEntry("risks", blankEntry(RISK_KINDS, kind))} onRemove={id => removeEntry("risks", id)} onChange={(id, c) => patchEntry("risks", id, c)} />
      </FormSection>
      <FormSection title="Proposal notes">
        <Row label="Notes" htmlFor="p-notes" ai={notesAi}>
          <Textarea id="p-notes" rows={5} value={v.notes} onChange={e => setField("notes", e.target.value)} placeholder="Add context for anyone reviewing this proposal" />
        </Row>
      </FormSection>
    </div>
  )
}
