import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { formatIsoDate, type AbstractField, type Citation } from "@/api/abstract"
import { Clock } from "lucide-react"

// History viewer for an abstract field: a toggle badge with the version count and, once open, a
// timeline of each value with its source document. A value with a citation jumps to its text.

export interface FieldHistoryToggleProps extends Omit<React.ComponentProps<typeof Button>, "onClick"> {
  field: AbstractField
  expanded: boolean
  onToggle: () => void
}

export const FieldHistoryToggle = React.forwardRef<HTMLButtonElement, FieldHistoryToggleProps>(function FieldHistoryToggle(
  { field, expanded, onToggle, className, ...props }, ref,
) {
  const count = field.history.length
  return (
    <Button
      ref={ref}
      variant="ghost"
      size="xs"
      className={cn("text-primary", className)}
      aria-expanded={expanded}
      aria-label={`${expanded ? "Hide" : "Show"} history for ${field.label}, ${count} versions`}
      onClick={onToggle}
      {...props}
    >
      <Clock />{count}
    </Button>
  )
})

export interface FieldHistoryProps extends React.ComponentProps<"ol"> {
  field: AbstractField
  onCite: (c: Citation) => void
  /** Documents of the abstract, used to name the source document of each entry. */
  docs?: { id: string; filename: string }[]
}

export const FieldHistory = React.forwardRef<HTMLOListElement, FieldHistoryProps>(function FieldHistory(
  { field, onCite, docs, className, ...props }, ref,
) {
  const entries = [...field.history].reverse()
  return (
    <ol ref={ref} aria-label={`History of ${field.label}`} className={cn("ms-3 flex flex-col gap-2 border-s border-border ps-3", className)} {...props}>
      {entries.map((e, i) => {
        const source = docs?.find(d => d.id === e.documentId)
        const cite = e.citation
        return (
          <li key={`${e.documentId}-${i}`} className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-foreground">{source?.filename ?? e.label}</span>
            <span className="text-xs text-muted-foreground">{e.label}</span>
            {cite ? (
              <Button variant="ghost" size="xs" className="h-auto justify-start px-1 py-0.5 text-left text-sm whitespace-normal" onClick={() => onCite(cite)}>
                <span className="font-normal text-muted-foreground">{field.label}:</span> <span className="font-medium">{e.value}</span>
              </Button>
            ) : (
              <span className="px-1 py-0.5 text-sm"><span className="font-normal text-muted-foreground">{field.label}:</span> <span className="font-medium">{e.value}</span></span>
            )}
            <span className="text-xs text-muted-foreground">{formatIsoDate(e.date)}</span>
          </li>
        )
      })}
    </ol>
  )
})
