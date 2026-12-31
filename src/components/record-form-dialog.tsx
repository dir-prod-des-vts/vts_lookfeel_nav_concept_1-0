import * as React from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { FieldGroup } from "@/components/ui/field"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DateField, fromMDY, toMDY } from "@/components/date-field"
import { GRID, Num, Pick, Row, Section } from "@/components/deal-form"

// A create and edit form built from a field list, used by the appraisal and comp forms so both validate and lay out the same way.
export type RecordField = {
  key: string
  label: string
  section: string
  type: "text" | "number" | "select" | "date" | "textarea"
  required?: boolean
  options?: string[]
  suffix?: string
  /** Number fields: the value must be above zero when set. */
  positive?: boolean
  span?: boolean
  hint?: string
}

export type RecordValues = Record<string, string>

function validate(fields: RecordField[], v: RecordValues) {
  const e: Record<string, string> = {}
  for (const f of fields) {
    const value = (v[f.key] ?? "").trim()
    if (f.required && !value) { e[f.key] = `${f.label} is required`; continue }
    if (f.type === "number" && value && Number.isNaN(Number(value))) e[f.key] = `${f.label} must be a number`
    else if (f.type === "number" && value && f.positive && Number(value) <= 0) e[f.key] = `${f.label} must be above zero`
    else if (f.type === "number" && value && Number(value) < 0) e[f.key] = `${f.label} must be positive`
    if (f.type === "date" && value && !fromMDY(value)) e[f.key] = `${f.label} must be a valid date`
  }
  return e
}

export function RecordFormDialog({ open, onOpenChange, title, description, submitLabel, idPrefix, fields, initial, check, onSave }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  submitLabel: string
  idPrefix: string
  fields: RecordField[]
  initial: RecordValues
  /** Extra cross-field rules, run after the field rules. */
  check?: (v: RecordValues) => Record<string, string>
  onSave: (v: RecordValues) => void
}) {
  const [v, setV] = React.useState<RecordValues>(initial)
  const [errors, setErrors] = React.useState<Record<string, string>>({})

  React.useEffect(() => {
    if (!open) return
    setV(initial); setErrors({})
  }, [open, initial])

  const set = (key: string, value: string) => setV(prev => ({ ...prev, [key]: value }))
  const sections = [...new Set(fields.map(f => f.section))]

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const next = { ...validate(fields, v) }
    if (!Object.keys(next).length && check) Object.assign(next, check(v))
    setErrors(next)
    if (Object.keys(next).length) return
    onSave(v)
    onOpenChange(false)
  }

  const errorCount = Object.keys(errors).length

  function control(f: RecordField) {
    const id = `${idPrefix}-${f.key}`
    const value = v[f.key] ?? ""
    const invalid = Boolean(errors[f.key])
    if (f.type === "select") return <Pick id={id} items={f.options ?? []} value={value} onChange={x => set(f.key, x)} invalid={invalid} />
    if (f.type === "number") return <Num id={id} value={value} onChange={x => set(f.key, x)} suffix={f.suffix} invalid={invalid} />
    if (f.type === "date") return <DateField id={id} label={f.label} value={fromMDY(value)} onChange={d => set(f.key, d ? toMDY(d) : "")} />
    if (f.type === "textarea") return <Textarea id={id} value={value} onChange={e => set(f.key, e.target.value)} />
    return <Input id={id} value={value} aria-invalid={invalid || undefined} onChange={e => set(f.key, e.target.value)} />
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-border/60 p-5">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-1 flex-col gap-8 overflow-y-auto p-5">
            {errorCount > 0 && (
              <Alert variant="destructive">
                <AlertTitle>{errorCount === 1 ? "1 field needs attention" : `${errorCount} fields need attention`}</AlertTitle>
                <AlertDescription>{Object.values(errors).join(". ")}.</AlertDescription>
              </Alert>
            )}
            {sections.map(section => (
              <Section key={section} title={section}>
                <FieldGroup className={GRID}>
                  {fields.filter(f => f.section === section).map(f => (
                    <Row key={f.key} id={`${idPrefix}-${f.key}`} label={f.label} required={f.required} error={errors[f.key]} hint={f.hint} className={f.span ? "sm:col-span-2" : undefined}>
                      {control(f)}
                    </Row>
                  ))}
                </FieldGroup>
              </Section>
            ))}
          </div>
          <DialogFooter className="mx-0 mb-0 border-t border-border/60 p-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">{submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
