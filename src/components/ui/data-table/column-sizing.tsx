import type { Column, Table } from "@tanstack/react-table";

/**
 * Column widths and pinned offsets are numbers the user changes at runtime, by dragging a handle or
 * pinning a column. They are rendered as Tailwind classes, never inline styles: each size is
 * snapped to a step of 0.5rem and mapped to the matching `w-*`, `start-*` or `end-*` class. The
 * theme safelists those classes with `@source inline(...)`; keep the range there in step with
 * `MAX_UNITS` below.
 */
const STEP_PX = 8;
/** One Tailwind spacing unit is 0.25rem, which is 4px. */
const PX_PER_UNIT = 4;
/** Largest column width, in spacing units (800px). The theme safelists up to this. */
const MAX_UNITS = 200;
/** Largest pinned offset, in spacing units (1600px). The theme safelists up to this. */
const MAX_OFFSET_UNITS = 400;

/** A column's width rounded to the step grid, in pixels. */
export function snapWidth(size: number) {
  const snapped = Math.round(size / STEP_PX) * STEP_PX;
  return Math.min(Math.max(snapped, STEP_PX), MAX_UNITS * PX_PER_UNIT);
}

function units(px: number, max: number) {
  return Math.min(px / PX_PER_UNIT, max);
}

/** The space taken by the pinned columns on the near side of `column`, in snapped pixels. */
function pinnedOffset<TData>(
  table: Table<TData>,
  column: Column<TData, unknown>,
  side: "left" | "right",
) {
  const columns =
    side === "left" ? table.getLeftVisibleLeafColumns() : table.getRightVisibleLeafColumns();
  const index = columns.findIndex((c) => c.id === column.id);
  const nearer = side === "left" ? columns.slice(0, index) : columns.slice(index + 1);
  return nearer.reduce((sum, c) => sum + snapWidth(c.getSize()), 0);
}

/**
 * The classes that set a column's width and, when pinned, its sticky offset. A width is only set
 * when `sized` (column resizing is on) or the column is pinned, and never for a cell that spans
 * several columns (`width: false`): the spanned columns' own widths size it.
 */
export function columnClasses<TData>(
  table: Table<TData>,
  column: Column<TData, unknown>,
  sized: boolean,
  { width = true }: { width?: boolean } = {},
): string | undefined {
  const pinned = column.getIsPinned();
  if (!sized && !pinned) return undefined;
  const classes = width ? [`w-${units(snapWidth(column.getSize()), MAX_UNITS)}`] : [];
  if (pinned && width) {
    // An auto-layout table can squeeze a column below its width, which would leave a gap between
    // sticky columns whose offsets assume the full width. Pinned columns keep exactly their width.
    const u = units(snapWidth(column.getSize()), MAX_UNITS);
    classes.push(`min-w-${u}`, `max-w-${u}`);
  }
  if (pinned) {
    // TanStack's "left" pins are the first columns and "right" the last, which sit at the start
    // and end edges in either text direction. Logical offsets keep them stuck there in RTL too.
    const edge = pinned === "left" ? "start" : "end";
    classes.push(`${edge}-${units(pinnedOffset(table, column, pinned), MAX_OFFSET_UNITS)}`);
  }
  return classes.join(" ");
}

/** The step the arrow keys resize a column by. */
export const RESIZE_STEP = STEP_PX;

/**
 * The divider on a pinned column's inner edge. It is a pseudo-element, not a border: in a table
 * with collapsed borders a cell's border belongs to the grid and scrolls away from a sticky cell.
 */
export const PINNED_EDGE = {
  left: "after:absolute after:inset-y-0 after:end-0 after:w-0.5 after:bg-border",
  right: "after:absolute after:inset-y-0 after:start-0 after:w-0.5 after:bg-border",
} as const;

/**
 * The divider for a cell, drawn only where a pinned group meets the scrolling columns: after the
 * last left-pinned column and before the first right-pinned one. `columns` are the leaf columns
 * the cell covers, in order: one, or several for a cell that spans or a group header.
 */
export function pinnedEdge<TData>(columns: Column<TData, unknown>[]) {
  const first = columns[0];
  const last = columns.at(-1);
  if (last?.getIsPinned() === "left" && last.getIsLastColumn("left")) return PINNED_EDGE.left;
  if (first?.getIsPinned() === "right" && first.getIsFirstColumn("right")) return PINNED_EDGE.right;
  return undefined;
}
