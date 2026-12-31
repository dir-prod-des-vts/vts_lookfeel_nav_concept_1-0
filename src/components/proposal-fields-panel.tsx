// The "KPIs and lines" tab of the compare settings: turn every KPI and line item on or off.
import * as React from "react"
import { Search } from "lucide-react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import {
  FIELDS, GROUPS, fieldsCustomized, isFieldOn, resetFields, setAllFields, setFieldOn, setGroupOn, setHideEmpty, useProposalFieldPrefs,
} from "@/lib/proposal-fields"

export function ProposalFieldsPanel() {
  const prefs = useProposalFieldPrefs()
  const [query, setQuery] = React.useState("")
  const q = query.trim().toLowerCase()
  const total = FIELDS.length
  const onCount = FIELDS.filter(d => isFieldOn(prefs, d.id)).length

  const groups = GROUPS.map(g => ({
    ...g,
    fields: FIELDS.filter(d => d.group === g.id && (!q || d.label.toLowerCase().includes(q) || g.label.toLowerCase().includes(q))),
  })).filter(g => g.fields.length > 0)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-col gap-2 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{onCount} of {total} turned on</p>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => setAllFields(true)}>Show all</Button>
            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => setAllFields(false)}>Hide all</Button>
            <Button variant="ghost" size="sm" className="h-7 px-2 text-muted-foreground" disabled={!fieldsCustomized(prefs)} onClick={resetFields}>Reset</Button>
          </div>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search KPIs and lines" aria-label="Search KPIs and lines" className="pl-8" />
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <span>
            <span className="block text-sm font-medium text-foreground">Hide lines with no data</span>
            <span className="block text-xs text-muted-foreground">Skip lines every proposal leaves blank</span>
          </span>
          <Switch size="sm" checked={prefs.hideEmpty} onCheckedChange={setHideEmpty} aria-label="Hide lines with no data" />
        </label>
      </div>
      <Separator />
      <ScrollArea className="min-h-0 flex-1">
        <Accordion multiple defaultValue={q ? groups.map(g => g.id) : ["metrics", "income"]} className="px-4">
          {groups.map(g => {
            const all = FIELDS.filter(d => d.group === g.id)
            const on = all.filter(d => isFieldOn(prefs, d.id)).length
            return (
              <AccordionItem key={g.id} value={g.id}>
                <AccordionTrigger>
                  <span className="flex flex-col items-start gap-0.5 text-left">
                    <span className="text-sm font-medium text-foreground">{g.label}</span>
                    <span className="text-xs font-normal text-muted-foreground">{on} of {all.length} on</span>
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <p className="pb-1 text-xs text-muted-foreground">{g.description}</p>
                  <label className="flex cursor-pointer items-center justify-between gap-3 border-b border-border/40 py-1.5">
                    <span className="text-sm font-medium text-foreground">Turn all on</span>
                    <Switch size="sm" checked={on === all.length} onCheckedChange={v => setGroupOn(g.id, v)} aria-label={`Turn all ${g.label} on or off`} />
                  </label>
                  <div className="flex flex-col gap-0.5 pb-2">
                    {g.fields.map(d => (
                      <label key={d.id} className="flex cursor-pointer items-center justify-between gap-3 py-1.5">
                        <span className="text-sm text-foreground">{d.label}</span>
                        <Switch size="sm" checked={isFieldOn(prefs, d.id)} onCheckedChange={v => setFieldOn(d.id, v)} aria-label={d.label} />
                      </label>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            )
          })}
        </Accordion>
        {groups.length === 0 && <p className="px-4 py-6 text-sm text-muted-foreground">Nothing matches that search.</p>}
      </ScrollArea>
    </div>
  )
}
