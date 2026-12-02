"use no memo";
// TanStack Table keeps the same table, column and row objects while their state changes, so the
// React Compiler would cache these components and leave inputs and labels stale.

import type { Table } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 30, 50];

// Each message that shows a count takes it as an argument, so a translation can pick its own
// plural forms instead of gluing "s" onto English words.
const plural = new Intl.PluralRules("en-US");

const MESSAGES = {
  rowCount: (count: number) => (plural.select(count) === "one" ? `${count} row` : `${count} rows`),
  rowsSelected: (selected: number, total: number) =>
    plural.select(total) === "one"
      ? `${selected} of ${total} row selected`
      : `${selected} of ${total} rows selected`,
  // Server tables: rows chosen earlier may not be in the current results, so the two counts are
  // shown side by side rather than as "N of M".
  selectedAndRows: (selected: number, total: number) =>
    plural.select(total) === "one"
      ? `${selected} selected · ${total} row`
      : `${selected} selected · ${total} rows`,
  pageOf: (page: number, pages: number) => `Page ${page} of ${pages}`,
  rowsPerPage: "Rows per page",
  firstPage: "First page",
  previousPage: "Previous page",
  nextPage: "Next page",
  lastPage: "Last page",
};

interface DataTablePaginationProps<TData> {
  table: Table<TData>;
  pageSizeOptions?: number[];
}

export function DataTablePagination<TData>({
  table,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
}: DataTablePaginationProps<TData>) {
  const { pageIndex, pageSize } = table.getState().pagination;
  // With server-side paging only the current page is loaded, so count the selection itself; it
  // keeps rows chosen on other pages, which may not be in the current results.
  const serverSide = !!table.options.manualPagination;
  const selectedCount = serverSide
    ? Object.values(table.getState().rowSelection).filter(Boolean).length
    : table.getFilteredSelectedRowModel().rows.length;
  // `getRowCount` honours a server-supplied `rowCount`; otherwise it counts the filtered rows.
  const totalCount = table.getRowCount();

  return (
    <div
      data-slot="data-table-pagination"
      className="flex flex-wrap items-center justify-between gap-3 px-1 py-2"
    >
      <div className="text-muted-foreground text-sm">
        {selectedCount > 0 ? (
          <span>
            {serverSide
              ? MESSAGES.selectedAndRows(selectedCount, totalCount)
              : MESSAGES.rowsSelected(selectedCount, totalCount)}
          </span>
        ) : (
          <span>{MESSAGES.rowCount(totalCount)}</span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-sm whitespace-nowrap">
            {MESSAGES.rowsPerPage}
          </span>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => table.setPageSize(Number(value))}
          >
            <SelectTrigger className="w-16" aria-label={MESSAGES.rowsPerPage}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent side="top">
              {pageSizeOptions.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-muted-foreground text-sm whitespace-nowrap">
            {MESSAGES.pageOf(pageIndex + 1, table.getPageCount())}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            onClick={() => table.firstPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label={MESSAGES.firstPage}
          >
            <ChevronsLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label={MESSAGES.previousPage}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label={MESSAGES.nextPage}
          >
            <ChevronRight />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => table.lastPage()}
            disabled={!table.getCanNextPage()}
            aria-label={MESSAGES.lastPage}
          >
            <ChevronsRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
