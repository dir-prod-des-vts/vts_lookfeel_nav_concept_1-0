"use no memo";
// TanStack Table keeps the same table, column and row objects while their state changes, so the
// React Compiler would cache these components and leave inputs and labels stale.

import type { Column, FilterFn, Table } from "@tanstack/react-table";
import { columnLabel } from "./column-label";
import { useDebouncedInput } from "./use-debounced-input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronDown } from "lucide-react";

const MESSAGES = {
  search: "Search",
  all: "All",
  min: "Min",
  max: "Max",
  filterBy: (column: string) => `Filter by ${column}`,
  // A trigger's name has to include the text it shows (WCAG 2.5.3), so it ends with the value.
  filterByValue: (column: string, value: string) => `Filter by ${column}: ${value}`,
  minOf: (column: string) => `Minimum ${column}`,
  maxOf: (column: string) => `Maximum ${column}`,
  fromOf: (column: string) => `${column} from`,
  toOf: (column: string) => `${column} to`,
  selected: (count: number) => `${count} selected`,
};

/** How a column is filtered. `text` is the default. */
export type DataTableFilterType = "text" | "select" | "multiSelect" | "range" | "date";

/** Optional per-column settings, read from `columnDef.meta`. */
export interface DataTableColumnMeta {
  /** Name shown in menus, for columns whose header isn't a plain string. */
  label?: string;
  /** Which filter control the column gets. */
  filter?: DataTableFilterType;
  /**
   * Choices for `select` and `multiSelect`. Defaults to the values found in the loaded rows, so a
   * server-driven table (`manual.filtering` or `manual.pagination`) should pass every value here:
   * it only has the current page, and would offer only the values on it.
   */
  options?: string[];
}

/** Matches rows whose value is any of the chosen values. */
export const multiSelectFilterFn: FilterFn<unknown> = (row, columnId, value: string[]) =>
  !value?.length || value.includes(String(row.getValue(columnId)));
multiSelectFilterFn.autoRemove = (value: string[]) => !value?.length;

/** Matches rows whose ISO date (`YYYY-MM-DD`) falls between `[from, to]`, either end optional. */
export const dateRangeFilterFn: FilterFn<unknown> = (row, columnId, value: [string?, string?]) => {
  const [from, to] = value ?? [];
  const cell = String(row.getValue(columnId) ?? "");
  if (!cell) return false;
  if (from && cell < from) return false;
  if (to && cell > to) return false;
  return true;
};
dateRangeFilterFn.autoRemove = (value: [string?, string?]) => !value?.[0] && !value?.[1];

/** The filterFn each filter type needs, when the column doesn't set its own. */
export function defaultFilterFn(type: DataTableFilterType | undefined) {
  if (type === "range") return "inNumberRange" as const;
  if (type === "multiSelect") return multiSelectFilterFn;
  if (type === "date") return dateRangeFilterFn;
  if (type === "select") return "equalsString" as const;
  return undefined;
}

interface Props<TData> {
  column: Column<TData, unknown>;
  table: Table<TData>;
  /** Value counts for the column, when faceting is on. */
  facets?: Map<unknown, number>;
  /** Wait this long after the last keystroke before filtering by text or a range. */
  debounceMs?: number;
}

const parse = (raw: string) => (raw === "" ? undefined : Number(raw));

function sortedText(values: string[]) {
  return values.toSorted((a, b) => a.localeCompare(b));
}

/** The values a select or multi-select filter offers: set by `meta.options`, else the facets, else the rows. */
function filterOptions<TData>(
  column: Column<TData, unknown>,
  table: Table<TData>,
  facets?: Map<unknown, number>,
) {
  const meta = column.columnDef.meta as DataTableColumnMeta | undefined;
  if (meta?.options) return meta.options;
  if (facets && facets.size > 0) return sortedText([...facets.keys()].map(String));
  const seen = new Set<string>();
  for (const row of table.getCoreRowModel().flatRows) {
    const value = row.getValue(column.id);
    if (value !== undefined && value !== null && value !== "") seen.add(String(value));
  }
  return sortedText([...seen]);
}

/** A number range: two inputs, each committed after a pause in typing. */
function RangeFilter<TData>({
  column,
  debounceMs,
}: {
  column: Column<TData, unknown>;
  debounceMs: number;
}) {
  const current = () => (column.getFilterValue() as [number?, number?] | undefined) ?? [];
  const [min, max] = current();
  const bounds = column.getFacetedMinMaxValues?.();
  const set = (next: [number | undefined, number | undefined]) =>
    column.setFilterValue(next[0] === undefined && next[1] === undefined ? undefined : next);
  // Each side reads the other's latest value when it commits, so typing in both stays in step.
  const minInput = useDebouncedInput(
    min === undefined ? "" : String(min),
    (next) => set([parse(next), current()[1]]),
    debounceMs,
  );
  const maxInput = useDebouncedInput(
    max === undefined ? "" : String(max),
    (next) => set([current()[0], parse(next)]),
    debounceMs,
  );
  return (
    <div className="flex gap-1">
      <Input
        type="number"
        inputMode="numeric"
        value={minInput.draft}
        placeholder={bounds ? String(bounds[0]) : MESSAGES.min}
        onChange={(e) => minInput.onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") minInput.flush();
        }}
        className="h-7 min-w-14 text-xs"
        aria-label={MESSAGES.minOf(columnLabel(column))}
      />
      <Input
        type="number"
        inputMode="numeric"
        value={maxInput.draft}
        placeholder={bounds ? String(bounds[1]) : MESSAGES.max}
        onChange={(e) => maxInput.onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") maxInput.flush();
        }}
        className="h-7 min-w-14 text-xs"
        aria-label={MESSAGES.maxOf(columnLabel(column))}
      />
    </div>
  );
}

/** Free text, committed after a pause in typing. */
function TextFilter<TData>({
  column,
  label,
  debounceMs,
}: {
  column: Column<TData, unknown>;
  label: string;
  debounceMs: number;
}) {
  const input = useDebouncedInput(
    (column.getFilterValue() as string) ?? "",
    (next) => column.setFilterValue(next || undefined),
    debounceMs,
  );
  return (
    <Input
      placeholder={MESSAGES.search}
      value={input.draft}
      onChange={(e) => input.onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") input.flush();
      }}
      className="h-7 text-xs"
      aria-label={label}
    />
  );
}

export function DataTableColumnFilter<TData>({
  column,
  table,
  facets,
  debounceMs = 0,
}: Props<TData>) {
  const meta = column.columnDef.meta as DataTableColumnMeta | undefined;
  const name = columnLabel(column);
  const label = MESSAGES.filterBy(name);

  if (meta?.filter === "range") return <RangeFilter column={column} debounceMs={debounceMs} />;

  if (meta?.filter === "date") {
    const [from, to] = (column.getFilterValue() as [string?, string?] | undefined) ?? [];
    const set = (next: [string | undefined, string | undefined]) =>
      column.setFilterValue(!next[0] && !next[1] ? undefined : next);
    return (
      <div className="flex gap-1">
        <Input
          type="date"
          value={from ?? ""}
          onChange={(e) => set([e.target.value || undefined, to])}
          className="h-7 min-w-28 text-xs"
          aria-label={MESSAGES.fromOf(columnLabel(column))}
        />
        <Input
          type="date"
          value={to ?? ""}
          onChange={(e) => set([from, e.target.value || undefined])}
          className="h-7 min-w-28 text-xs"
          aria-label={MESSAGES.toOf(columnLabel(column))}
        />
      </div>
    );
  }

  if (meta?.filter === "multiSelect") {
    const options = filterOptions(column, table, facets);
    const chosen = (column.getFilterValue() as string[] | undefined) ?? [];
    const shown = chosen.length ? MESSAGES.selected(chosen.length) : MESSAGES.all;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              className="h-7 w-full justify-between px-2 text-xs font-normal"
              aria-label={MESSAGES.filterByValue(name, shown)}
            />
          }
        >
          {shown}
          <ChevronDown className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {options.map((option) => (
            <DropdownMenuCheckboxItem
              key={option}
              checked={chosen.includes(option)}
              onCheckedChange={(checked) => {
                const next = checked ? [...chosen, option] : chosen.filter((v) => v !== option);
                column.setFilterValue(next.length ? next : undefined);
              }}
            >
              {option}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  const value = (column.getFilterValue() as string) ?? "";
  const useSelect =
    meta?.filter === "select" || (!meta?.filter && facets && facets.size > 0 && facets.size <= 10);

  if (useSelect) {
    const options = filterOptions(column, table, facets);
    return (
      <Select
        value={value || "__all__"}
        onValueChange={(next) => column.setFilterValue(next === "__all__" ? undefined : next)}
      >
        <SelectTrigger
          className="h-7 w-full text-xs"
          aria-label={MESSAGES.filterByValue(name, value || MESSAGES.all)}
        >
          <SelectValue>{value || MESSAGES.all}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__all__">{MESSAGES.all}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
              {facets?.get(option) !== undefined && ` (${facets.get(option)})`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return <TextFilter column={column} label={label} debounceMs={debounceMs} />;
}
