// Synced from reimagined @ 6cb94c6e (design-system/src/ui/step-list.tsx). Edit only to fix imports.
// Source: VTS, added 2026-12-09.
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { cn } from "@/lib/utils";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("step_list", {
  range_value: "{{ range }}: {{ value }}",
});

export interface StepListItem {
  /** Months or dates the step covers, e.g. "13 - 60". Unique within the list. Omit for a lone step. */
  range?: string | null;
  /** The formatted amount for the step, e.g. "$10.00" or "3%/yr". */
  value: string;
}

export interface StepListProps extends React.ComponentProps<"ul"> {
  steps: StepListItem[];
}

/** One line per step of a schedule, such as base rent or escalation steps in a table cell. */
export function StepList({ steps, className, ...props }: StepListProps) {
  const m = useMessages(MESSAGES);

  return (
    <ul className={cn("flex flex-col", className)} {...props}>
      {steps.map(({ range, value }) => (
        <li key={range ?? "single"} className="whitespace-nowrap tabular-nums">
          {range ? m("range_value", { range, value }) : value}
        </li>
      ))}
    </ul>
  );
}
