"use no memo";
// TanStack Table keeps the same table, column and row objects while their state changes, so the
// React Compiler would cache these components and leave inputs and labels stale.

import { flexRender, type Header, type Table } from "@tanstack/react-table";
import {
  columnClasses,
  pinnedEdge,
  RESIZE_STEP,
} from "./column-sizing";
import { DataTableColumnFilter } from "./data-table-column-filter";
import { Button } from "@/components/ui/button";
import { TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import * as React from "react";

const MESSAGES = {
  noFilter: "No filter for this column",
  resizeColumn: "Resize column",
};

interface DataTableHeaderProps<TData> {
  table: Table<TData>;
  enableColumnResizing: boolean;
  enableColumnFilters: boolean;
  enableFaceting: boolean;
  /** Passed to text and range column filters. */
  filterDebounceMs?: number;
}

/**
 * The leaf columns under a header, in order: just its own column, or for a group header the
 * columns it spans. A group header can span pinned and unpinned columns (TanStack doesn't split it
 * at the pin edge); it then gets no divider, since neither of its ends sits on the edge alone.
 */
function leafColumns<TData>(header: Header<TData, unknown>) {
  return header
    .getLeafHeaders()
    .filter((leaf) => leaf.subHeaders.length === 0)
    .map((leaf) => leaf.column);
}

/** The header rows: column titles with their resize handles, then the per-column filter row. */
export function DataTableHeader<TData>({
  table,
  enableColumnResizing,
  enableColumnFilters,
  enableFaceting,
  filterDebounceMs = 0,
}: DataTableHeaderProps<TData>) {
  return (
    <TableHeader>
      {table.getHeaderGroups().map((headerGroup) => (
        <React.Fragment key={headerGroup.id}>
          <TableRow className="border-border/60 bg-muted/40 border-b hover:bg-transparent">
            {headerGroup.headers.map((header) => {
              const pinned = header.column.getIsPinned();
              return (
                <TableHead
                  key={header.id}
                  colSpan={header.colSpan}
                  className={cn(
                    "relative h-10 px-3 text-xs font-medium text-muted-foreground",
                    header.column.id === "__select__" && "w-9 px-2",
                    header.column.id === "__expand__" && "w-9 px-2",
                    columnClasses(table, header.column, enableColumnResizing),
                    pinned && "sticky z-10 bg-pinned-header",
                    pinnedEdge(leafColumns(header)),
                  )}
                >
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                  {enableColumnResizing && header.column.getCanResize() && (
                    <Button
                      variant="ghost"
                      onMouseDown={header.getResizeHandler()}
                      onTouchStart={header.getResizeHandler()}
                      onKeyDown={(e) => {
                        const step =
                          e.key === "ArrowLeft"
                            ? -RESIZE_STEP
                            : e.key === "ArrowRight"
                              ? RESIZE_STEP
                              : 0;
                        if (!step) return;
                        e.preventDefault();
                        const { id, columnDef } = header.column;
                        const next = Math.max(
                          columnDef.minSize ?? 20,
                          header.column.getSize() + step,
                        );
                        table.setColumnSizing((old) => ({ ...old, [id]: next }));
                      }}
                      aria-label={MESSAGES.resizeColumn}
                      className="group/resizer absolute end-0 top-0 h-full w-4 cursor-col-resize touch-none rounded-none border-0 px-0 select-none hover:bg-transparent focus-visible:ring-0"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "bg-border h-4/5 w-px opacity-0 transition-opacity group-hover/resizer:opacity-100 group-focus-visible/resizer:opacity-100",
                          header.column.getIsResizing() && "bg-primary w-0.5 opacity-100",
                        )}
                      />
                    </Button>
                  )}
                </TableHead>
              );
            })}
          </TableRow>
          {/* Per-column filter row */}
          {enableColumnFilters && (
            <TableRow className="border-border/40 border-b hover:bg-transparent">
              {headerGroup.headers.map((header) => {
                const canFilter = header.column.getCanFilter();
                const facets = (() => {
                  if (!enableFaceting) return undefined;
                  try {
                    const f = header.column.getFacetedUniqueValues?.();
                    return f instanceof Map ? f : undefined;
                  } catch {
                    return undefined;
                  }
                })();
                const filterPinned = header.column.getIsPinned();
                return (
                  <TableHead
                    key={`filter-${header.id}`}
                    className={cn(
                      "px-2 py-1 h-9",
                      columnClasses(table, header.column, false),
                      filterPinned && "sticky z-10 bg-pinned-header",
                      pinnedEdge(leafColumns(header)),
                    )}
                  >
                    {canFilter &&
                    !header.isPlaceholder &&
                    header.column.id !== "__select__" &&
                    header.column.id !== "__expand__" ? (
                      <DataTableColumnFilter
                        column={header.column}
                        table={table}
                        facets={facets}
                        debounceMs={filterDebounceMs}
                      />
                    ) : (
                      <span className="sr-only">{MESSAGES.noFilter}</span>
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          )}
        </React.Fragment>
      ))}
    </TableHeader>
  );
}
