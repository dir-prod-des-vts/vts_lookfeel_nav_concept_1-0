import * as React from "react"
import { CalendarIcon } from "lucide-react"
import { Calendar } from "@/components/ui/calendar"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

export const toMDY = (d: Date) => `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`
export const fromMDY = (text: string) => {
  const m = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (!m) return null
  const d = new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2]))
  return d.getMonth() === Number(m[1]) - 1 && d.getDate() === Number(m[2]) ? d : null
}

/** A typeable MM/DD/YYYY field with a calendar button inside it, styled like the other inputs. */
export function DateField({ id, label, value, onChange }: { id?: string; label: string; value: Date | null; onChange: (d: Date | undefined) => void }) {
  const [open, setOpen] = React.useState(false)
  const [text, setText] = React.useState(value ? toMDY(value) : "")
  React.useEffect(() => { setText(value ? toMDY(value) : "") }, [value])
  const invalid = text.trim() !== "" && !fromMDY(text)
  return (
    <InputGroup>
      <InputGroupInput
        id={id} aria-label={label} placeholder="MM/DD/YYYY" inputMode="numeric" value={text} aria-invalid={invalid || undefined}
        onChange={e => {
          setText(e.target.value)
          const d = fromMDY(e.target.value)
          if (d) onChange(d)
          else if (!e.target.value.trim()) onChange(undefined)
        }}
        onBlur={() => { if (invalid) setText(value ? toMDY(value) : "") }}
      />
      <InputGroupAddon align="inline-end">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger render={<InputGroupButton size="icon-xs" aria-label={`Pick ${label.toLowerCase()} from a calendar`} />}>
            <CalendarIcon />
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-0">
            <Calendar mode="single" selected={value ?? undefined} defaultMonth={value ?? undefined} onSelect={d => { onChange(d); setOpen(false) }} />
          </PopoverContent>
        </Popover>
      </InputGroupAddon>
    </InputGroup>
  )
}

