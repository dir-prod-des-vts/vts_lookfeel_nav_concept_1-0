import * as React from "react"
import { ChevronDown, Plus, Sparkle, Trash2, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { DateField as DatePick } from "@/components/date-field"
import { fromIso, isoDate, type EntryField, type EntryRow, type Opt } from "@/lib/proposal-form-model"

// Small building blocks of the proposal form: a labelled row, unit inputs, repeatable groups and the generic entry editor.

export const subCard = "rounded-xl border border-border bg-card p-4"

/** Messages to show under fields, by key. The form fills it for the selected term. */
/** The currency symbol of the primary term, for amounts that belong to the whole proposal. */
export const SymbolContext = React.createContext("$")
export const FormErrorsContext = React.createContext<Record<string, string[]>>({})

export function ErrorList({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null
  return <div className="flex flex-col gap-0.5">{messages.map(m => <p key={m} role="alert" className="text-xs text-destructive">{m}</p>)}</div>
}

export function FormSection({ title, children, defaultOpen = true, aside }: { title: string; children: React.ReactNode; defaultOpen?: boolean; aside?: React.ReactNode }) {
  const [open, setOpen] = React.useState(defaultOpen)
  return (
    <Collapsible open={open} onOpenChange={setOpen} className={cn(subCard, "flex flex-col gap-4")}>
      <div className="flex items-center gap-2">
        <CollapsibleTrigger className="flex flex-1 items-center justify-between text-left">
          <span className="text-base font-semibold text-foreground">{title}</span>
          <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
        </CollapsibleTrigger>
        {aside}
      </div>
      <CollapsibleContent className="flex flex-col gap-3">{children}</CollapsibleContent>
    </Collapsible>
  )
}

/** Marks a field Proposal AI filled in: a small sparkle by the label and a soft tint on the control. It goes away once the value is edited. */
export const AI_FIELD = "[&_[data-slot=input]]:border-primary/40 [&_[data-slot=input]]:bg-primary/5 [&_[data-slot=input-group]]:border-primary/40 [&_[data-slot=input-group]]:bg-primary/5 [&_[data-slot=select-trigger]]:border-primary/40 [&_[data-slot=select-trigger]]:bg-primary/5 [&_[data-slot=textarea]]:border-primary/40 [&_[data-slot=textarea]]:bg-primary/5"

/** Label on the left, control on the right, like the VTS form's horizontal labels. Stacks in narrow columns. */
export function Row({ label, required, htmlFor, hint, ai, errorKey, children }: {
  label: string; required?: boolean; htmlFor?: string; hint?: string; ai?: boolean; errorKey?: string; children: React.ReactNode
}) {
  const errors = React.useContext(FormErrorsContext)
  return (
    <div className="flex flex-col gap-1.5 @md:flex-row @md:items-start @md:gap-4">
      <Label htmlFor={htmlFor} className="shrink-0 @md:w-2/5 @md:pt-2 font-normal text-muted-foreground">
        {label}{required && <span className="text-destructive">*</span>}
        {ai && (
          <Tooltip>
            <TooltipTrigger render={<span tabIndex={0} aria-label="Filled in by Proposal AI" className="inline-flex rounded-sm text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring" />}>
              <Sparkle className="h-3 w-3" />
            </TooltipTrigger>
            <TooltipContent className="max-w-56">Filled in by Proposal AI. Edit it to confirm.</TooltipContent>
          </Tooltip>
        )}
      </Label>
      <div className={cn("flex min-w-0 flex-1 flex-col gap-1", ai && AI_FIELD)}>
        {children}
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        {errorKey && <ErrorList messages={errors[errorKey]} />}
      </div>
    </div>
  )
}

/** A repeatable group: title with an add button when empty, a remove button per item, and add another after the last. */
export function Repeatable<T extends { id: number }>({ title, items, required, listKey, max, onAdd, onRemove, children }: {
  title: string; items: T[]; required?: boolean; listKey?: string; max?: number; onAdd: () => void; onRemove: (id: number) => void; children: (item: T, index: number) => React.ReactNode
}) {
  const errors = React.useContext(FormErrorsContext)
  const full = max !== undefined && items.length >= max
  if (!items.length) {
    return (
      <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-3 first:border-t-0 first:pt-0">
        <h4 className="text-sm font-semibold text-foreground">{title}</h4>
        <Button variant="outline" size="icon-sm" aria-label={`Add ${title.toLowerCase()}`} onClick={onAdd}><Plus /></Button>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3 border-t border-border/60 pt-3 first:border-t-0 first:pt-0">
      {items.map((item, i) => (
        <div key={item.id} className={cn("flex flex-col gap-3", i > 0 && "border-t border-border/60 pt-3")}>
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-sm font-semibold text-foreground">{title}</h4>
            {!(required && i === 0) && (
              <Button variant="ghost" size="icon-sm" aria-label={`Remove ${title.toLowerCase()}`} onClick={() => onRemove(item.id)}><Trash2 /></Button>
            )}
          </div>
          {listKey && <ErrorList messages={errors[`${listKey}.${item.id}`]} />}
          {children(item, i)}
        </div>
      ))}
      {!full && <Button variant="outline" size="xs" className="self-end" onClick={onAdd}><Plus />Add another {title.toLowerCase()}</Button>}
    </div>
  )
}

export function Unit({ id, unit, prefix, value, onChange }: { id: string; unit: string; prefix?: string; value: string; onChange: (v: string) => void }) {
  return (
    <InputGroup>
      {prefix && <InputGroupAddon><InputGroupText>{prefix}</InputGroupText></InputGroupAddon>}
      <InputGroupInput id={id} inputMode="decimal" value={value} onChange={e => onChange(e.target.value.replace(/,/g, ""))} />
      {unit && <InputGroupAddon align="inline-end"><InputGroupText>{unit}</InputGroupText></InputGroupAddon>}
    </InputGroup>
  )
}

/** A number with a unit picker beside it, like the VTS NumericInputWithUnits. */
export function AmountWithUnit({ id, label, value, onChange, unit, units, onUnit }: {
  id: string; label: string; value: string; onChange: (v: string) => void; unit: string; units: Opt[]; onUnit: (v: string) => void
}) {
  return (
    <div className="flex gap-2">
      <Input id={id} inputMode="decimal" className="min-w-0 flex-1" value={value} onChange={e => onChange(e.target.value.replace(/,/g, ""))} />
      <Select items={units} value={unit} onValueChange={x => x && onUnit(x as string)}>
        <SelectTrigger className={cn("shrink-0", units.some(u => u.label.length > 10) ? "w-48" : "w-32")} aria-label={`${label} unit`}><SelectValue /></SelectTrigger>
        <SelectContent>{units.map(u => <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  )
}

export function Choice({ label, items, value, onChange, placeholder, disabled }: { label: string; items: Opt[]; value: string; onChange: (v: string) => void; placeholder?: string; disabled?: boolean }) {
  return (
    <Select items={items} value={value || null} onValueChange={x => x && onChange(x as string)} disabled={disabled}>
      <SelectTrigger className="w-full" aria-label={label}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>{items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
    </Select>
  )
}

/** "Add description" link that reveals a text field, like the VTS form. */
export function Description({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = React.useState(Boolean(value))
  if (!open) {
    return <Button variant="link" size="sm" className="h-auto self-start p-0" onClick={() => setOpen(true)}><Plus className="h-3.5 w-3.5" />Add description</Button>
  }
  return (
    <Row label="Description" htmlFor={id}>
      <div className="flex gap-2">
        <Input id={id} className="min-w-0 flex-1" value={value} onChange={e => onChange(e.target.value)} />
        <Button variant="ghost" size="icon" aria-label="Remove description" onClick={() => { onChange(""); setOpen(false) }}><X /></Button>
      </div>
    </Row>
  )
}

/** One field of a generic entry, picked by its type. */
export function EntryFieldInput({ id, field, value, onChange }: { id: string; field: EntryField; value: string; onChange: (v: string) => void }) {
  const sym = React.useContext(SymbolContext)
  if (field.type === "select") return <Choice label={field.label} items={field.options ?? []} value={value} onChange={onChange} placeholder="Select" />
  if (field.type === "date") return <DatePick id={id} label={field.label} value={fromIso(value)} onChange={d => onChange(d ? isoDate(d) : "")} />
  if (field.type === "text") return <Input id={id} value={value} onChange={e => onChange(e.target.value)} />
  return <Unit id={id} prefix={field.type === "money" ? sym : undefined} unit={field.unit ?? ""} value={value} onChange={onChange} />
}

export type EntryEditorProps = {
  title: string
  kinds: { value: string; label: string; fields: EntryField[] }[]
  items: EntryRow[]
  listKey: string
  onAdd: (kind: string) => void
  onRemove: (id: number) => void
  onChange: (id: number, change: Partial<EntryRow>) => void
}

/** A list of typed entries: each has a kind, the fields that kind needs, and a description. */
export function EntryEditor({ title, kinds, items, listKey, onAdd, onRemove, onChange }: EntryEditorProps) {
  const errors = React.useContext(FormErrorsContext)
  const kindItems = kinds.map(k => ({ value: k.value, label: k.label }))
  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 && <p className="text-sm text-muted-foreground">No {title.toLowerCase()} entered.</p>}
      {items.map((item, i) => {
        const kind = kinds.find(k => k.value === item.kind) ?? kinds[0]
        return (
          <div key={item.id} className={cn("flex flex-col gap-3 rounded-lg border border-border/60 p-3")}>
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-sm font-semibold text-foreground">{kind.label}</h4>
              <Button variant="ghost" size="icon-sm" aria-label={`Remove ${kind.label.toLowerCase()}`} onClick={() => onRemove(item.id)}><Trash2 /></Button>
            </div>
            <ErrorList messages={errors[`${listKey}.${item.id}`]} />
            <Row label="Type"><Choice label={`${title} type ${i + 1}`} items={kindItems} value={item.kind} onChange={x => onChange(item.id, { kind: x, values: {} })} /></Row>
            {kind.fields.map(f => (
              <Row key={f.key} label={f.label} htmlFor={`${listKey}-${item.id}-${f.key}`} hint={f.hint}>
                <EntryFieldInput id={`${listKey}-${item.id}-${f.key}`} field={f} value={item.values[f.key] ?? ""} onChange={x => onChange(item.id, { values: { ...item.values, [f.key]: x } })} />
              </Row>
            ))}
            <Description id={`${listKey}-${item.id}-desc`} value={item.description} onChange={x => onChange(item.id, { description: x })} />
          </div>
        )
      })}
      <Button variant="outline" size="xs" className="self-end" onClick={() => onAdd(kinds[0].value)}><Plus />Add {title.toLowerCase()}</Button>
    </div>
  )
}
