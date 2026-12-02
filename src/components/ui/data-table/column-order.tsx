import type { Table } from "@tanstack/react-table";
import { FIXED_LEFT_COLUMN_IDS } from "./types";

const FIXED: readonly string[] = FIXED_LEFT_COLUMN_IDS;

/** Columns the user can reorder: not pinned, and not the selection or expand column. */
export function reorderableIds<TData>(table: Table<TData>) {
  return table
    .getAllLeafColumns()
    .filter((c) => !c.getIsPinned() && !FIXED.includes(c.id))
    .map((c) => c.id);
}

/**
 * Sets the column order from the new order of the reorderable columns: the selection and expand
 * columns first (only those the table has), then the left-pinned columns, `ids`, and the
 * right-pinned columns. The table pins the fixed columns itself while anything is pinned left, so
 * they're taken out of the pinned list here rather than listed twice.
 */
export function applyColumnOrder<TData>(table: Table<TData>, ids: string[]) {
  const pinned = table.getState().columnPinning;
  const fixed = table
    .getAllLeafColumns()
    .filter((c) => FIXED.includes(c.id))
    .map((c) => c.id);
  const left = (pinned.left ?? []).filter((id) => !FIXED.includes(id));
  table.setColumnOrder([...new Set([...fixed, ...left, ...ids, ...(pinned.right ?? [])])]);
}
