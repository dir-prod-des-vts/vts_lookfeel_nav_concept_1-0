// Synced from reimagined @ 149b3d52 (design-system/src/ui/kpi-breakdown.tsx). Edit only to fix imports.
// Source: VTS, added 2026-11-18. Modified: the table scrolls sideways only on mobile (md:overflow-visible).
// A KPI value that opens a popover table explaining it. `Kpi` renders it in place of the value
// when it has a `breakdown`, passing its own label and value.
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("kpi_breakdown", { break_down: "Break down {{ label }}" });

export interface KpiBreakdownRow {
  label: string;
  /** One entry per value column, already formatted. */
  values: string[];
}

/** What a `Kpi` takes as its `breakdown` prop. */
export interface KpiBreakdownData {
  /** The popover title. */
  title: string;
  /** Column headings: the label column first, then one per value. Omit for a plain list. */
  columns?: string[];
  rows: KpiBreakdownRow[];
  /** An emphasized last row, e.g. a total. */
  total?: KpiBreakdownRow;
}

export interface KpiBreakdownProps extends KpiBreakdownData {
  /** The KPI's label; it names the trigger for assistive technology. */
  label: string;
  /** The KPI's value, shown as the trigger. */
  value: ReactNode;
}

/**
 * The value with a chevron; pressing it opens a popover table that explains the KPI, e.g. a split
 * by category or the parts of a total. The popover always opens below the value.
 */
export function KpiBreakdown({ label, value, title, columns, rows, total }: KpiBreakdownProps) {
  const m = useMessages(MESSAGES);
  return (
    <Popover>
      <PopoverTrigger
        render={
          // The ghost button as it is: pill shape, light indigo tint and indigo text on hover and
          // while open. At rest the text keeps the value's size, weight and tone. Negative margins
          // cancel the padding, and the button's transparent border is dropped (the focus ring is a
          // ring, not a border), so the trigger takes exactly the space of the plain value and the
          // label and subtext don't move.
          <Button
            variant="ghost"
            className="-mx-1.5 -my-0.5 flex h-auto w-fit gap-1 border-0 px-1.5 py-0.5 text-xl font-semibold tracking-tight text-inherit tabular-nums has-data-[icon=inline-end]:pe-1.5"
          />
        }
      >
        {value}
        <ChevronDownIcon
          data-icon="inline-end"
          className="text-muted-foreground group-hover/button:text-primary group-aria-expanded/button:text-primary"
        />
        {/* Leading space keeps the value and this text apart in the accessible name. */}
        <span className="sr-only"> {m("break_down", { label })}</span>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionAvoidance={{ side: "none", align: "shift" }}
        className="w-80"
      >
        <PopoverHeader>
          <PopoverTitle>{title}</PopoverTitle>
        </PopoverHeader>
        <Table containerProps={{ className: "md:overflow-visible" }}>
          {columns ? (
            <TableHeader>
              <TableRow>
                {columns.map((column, index) => (
                  <TableHead key={column} className={index > 0 ? "text-end" : undefined}>
                    {column}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
          ) : null}
          <TableBody>
            {rows.map((row) => (
              <BreakdownRow key={row.label} row={row} />
            ))}
          </TableBody>
          {total ? (
            <TableFooter>
              <BreakdownRow row={total} />
            </TableFooter>
          ) : null}
        </Table>
      </PopoverContent>
    </Popover>
  );
}

function BreakdownRow({ row }: { row: KpiBreakdownRow }) {
  return (
    <TableRow>
      <TableCell>{row.label}</TableCell>
      {row.values.map((value, index) => (
        // oxlint-disable-next-line react/no-array-index-key -- cells are positional, one per column, and never reorder.
        <TableCell key={index} className="text-end tabular-nums">
          {value}
        </TableCell>
      ))}
    </TableRow>
  );
}
