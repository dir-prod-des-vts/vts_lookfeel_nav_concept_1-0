import type { Column } from "@tanstack/react-table";

/** "inPlaceLeases" becomes "In place leases". Prototype addition, for columns whose header is a component. */
function humanize(id: string) {
  const words = id.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Menu label for a column: `meta.label`, else a plain-string header, else the column id made readable. */
export function columnLabel<TData>(column: Column<TData, unknown>): string {
  const meta = column.columnDef.meta as { label?: string } | undefined;
  if (meta?.label) return meta.label;
  const { header } = column.columnDef;
  return typeof header === "string" ? header : humanize(column.id);
}
