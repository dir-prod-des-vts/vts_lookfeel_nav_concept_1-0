"use no memo";
// TanStack Table keeps the same table, column and row objects while their state changes, so the
// React Compiler would cache these components and leave inputs and labels stale.

import type { Table } from "@tanstack/react-table";
import { DataTableColumnVisibility } from "./data-table-column-visibility";
import { DataTableFilters } from "./data-table-filters";
import * as React from "react";

interface DataTableToolbarProps<TData> {
  table: Table<TData>;
  enableGlobalFilter?: boolean;
  enableColumnVisibility?: boolean;
  enableColumnPinning?: boolean;
  enableColumnOrdering?: boolean;
  searchPlaceholder?: string;
  /** Passed to the search box; see `DataTableFilters`. */
  searchDebounceMs?: number;
  children?: React.ReactNode;
  /** Prototype addition. Passed to the column menu; see `DataTableColumnVisibility`. */
  columnMenuExtra?: React.ReactNode;
}

export function DataTableToolbar<TData>({
  table,
  enableGlobalFilter = true,
  enableColumnVisibility = true,
  enableColumnPinning = false,
  enableColumnOrdering = false,
  searchPlaceholder,
  searchDebounceMs,
  children,
  columnMenuExtra,
}: DataTableToolbarProps<TData>) {
  return (
    <div
      data-slot="data-table-toolbar"
      className="flex flex-wrap items-center justify-between gap-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        {enableGlobalFilter && (
          <DataTableFilters
            table={table}
            placeholder={searchPlaceholder}
            debounceMs={searchDebounceMs}
          />
        )}
        {children}
      </div>
      <div className="flex items-center gap-2">
        {enableColumnVisibility && (
          <DataTableColumnVisibility
            table={table}
            enableColumnPinning={enableColumnPinning}
            enableColumnOrdering={enableColumnOrdering}
            extra={columnMenuExtra}
          />
        )}
      </div>
    </div>
  );
}
