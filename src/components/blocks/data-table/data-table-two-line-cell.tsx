// Synced from reimagined @ 6cb94c6e (design-system/src/blocks/data-table/data-table-two-line-cell.tsx). Edit only to fix imports.
import { cn } from "@/lib/utils";

/**
 * A cell with a primary value over a smaller secondary line, e.g. base rent over its
 * escalated rate. Inherits the table's gray text; `align="end"` right-aligns numeric columns.
 */
export function DataTableTwoLineCell({
  primary,
  secondary,
  align = "start",
  className,
}: {
  primary: React.ReactNode;
  secondary: React.ReactNode;
  align?: "start" | "end";
  className?: string;
}) {
  return (
    <span
      className={cn("block tabular-nums", align === "end" && "text-end", className)}
      data-slot="data-table-two-line-cell"
    >
      <span className="block">{primary}</span>
      <span className="text-muted-foreground block text-xs">{secondary}</span>
    </span>
  );
}
