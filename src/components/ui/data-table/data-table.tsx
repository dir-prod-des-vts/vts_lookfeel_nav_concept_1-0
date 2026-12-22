"use no memo";
// TanStack Table keeps the same table, column and row objects while their state changes, so the
// React Compiler would cache these components and leave inputs and labels stale.

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  getFacetedMinMaxValues,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getGroupedRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnPinningState,
  type FilterFnOption,
  type Row,
  type SortingState,
  type Table as TableInstance,
} from "@tanstack/react-table";
import { columnClasses, pinnedEdge } from "./column-sizing";
import {
  defaultFilterFn,
  type DataTableColumnMeta,
} from "./data-table-column-filter";
import { DataTableEmptyState } from "./data-table-empty-state";
import { DataTableErrorState } from "./data-table-error-state";
import { DataTableHeader } from "./data-table-header";
import { DataTableLoadingState } from "./data-table-loading-state";
import { DataTablePagination } from "./data-table-pagination";
import { DataTableToolbar } from "./data-table-toolbar";
import { FIXED_LEFT_COLUMN_IDS } from "./types";
import {
  useDataTableState,
  type DataTableState,
} from "./use-data-table-state";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight } from "lucide-react";
import * as React from "react";

const MESSAGES = {
  selectAll: "Select all",
  selectRow: "Select row",
  collapseRow: "Collapse row",
  expandRow: "Expand row",
  noFilter: "No filter for this column",
  expandColumn: "Expand",
  groupCount: (count: number) => `(${count})`,
  resizeColumn: "Resize column",
  scrollRegion: "Table",
};

// Padding for a tree row's expand cell by depth: 0.5rem, then 1.25rem more per level.
const INDENT = ["ps-2", "ps-7", "ps-12", "ps-17", "ps-22", "ps-27"];
const DEFAULT_FEATURES: DataTableFeatures = {};
const DEFAULT_SORTING: SortingState = [];
const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50];
const FIXED_LEFT: readonly string[] = FIXED_LEFT_COLUMN_IDS;

/** Warnings already shown this session, so each one appears once. */
const warned = new Set<string>();

/**
 * Development only. A server-driven table only has the loaded page, so a select or multi-select
 * filter with no `meta.options` would offer just that page's values. Names those columns.
 */
function useMissingOptionsWarning<TData>(columns: ColumnDef<TData, unknown>[], active: boolean) {
  const missing = import.meta.env.DEV && active ? columnsMissingOptions(columns) : "";
  React.useEffect(() => {
    if (!missing || warned.has(missing)) return;
    warned.add(missing);
    console.warn(
      `[DataTable] Server-driven table: select filters on ${missing} have no meta.options, so ` +
        "they offer only the values on the loaded page. Pass every value in meta.options.",
    );
  }, [missing]);
}

function columnsMissingOptions<TData>(columns: ColumnDef<TData, unknown>[]) {
  return columns
    .filter((column) => {
      const meta = column.meta as DataTableColumnMeta | undefined;
      const select = meta?.filter === "select" || meta?.filter === "multiSelect";
      return select && !meta?.options && column.enableColumnFilter !== false;
    })
    .map((column) => {
      const meta = column.meta as DataTableColumnMeta | undefined;
      const id = "accessorKey" in column ? String(column.accessorKey) : column.id;
      return `"${meta?.label ?? id}"`;
    })
    .join(", ");
}

/**
 * Left-pinned columns draw before everything else, so a column pinned left would push the
 * selection and expand columns aside and leave them to scroll away. While any column is pinned
 * left, pin those two first. Ids the table doesn't have are ignored by TanStack.
 *
 * With nothing else pinned left the pinning is returned as it was given, so an app can still pin
 * the selection column on its own.
 */
function pinFixedLeft(pinning: ColumnPinningState): ColumnPinningState {
  const others = (pinning.left ?? []).filter((id) => !FIXED_LEFT.includes(id));
  if (!others.length) return pinning;
  return { ...pinning, left: [...FIXED_LEFT, ...others] };
}

// These take primitives, not the TanStack table/row objects: those keep their identity while their
// state changes, so a memoised component keyed on them would never re-render.
function SelectCheckbox({
  checked,
  disabled,
  onCheckedChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <Checkbox
      checked={checked}
      disabled={disabled}
      onCheckedChange={(value) => onCheckedChange(!!value)}
      aria-label={label}
      onClick={(e) => e.stopPropagation()}
    />
  );
}

function ExpandButton({ expanded, onToggle }: { expanded: boolean; onToggle: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-6"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-label={expanded ? MESSAGES.collapseRow : MESSAGES.expandRow}
    >
      {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
    </Button>
  );
}

function createSelectionColumn<TData>(
  acrossPages: boolean,
  disabledReason?: (row: TData) => string | undefined,
): ColumnDef<TData, unknown> {
  return {
    id: "__select__",
    header: ({ table }) => (
      <SelectCheckbox
        checked={acrossPages ? table.getIsAllRowsSelected() : table.getIsAllPageRowsSelected()}
        onCheckedChange={(value) =>
          acrossPages ? table.toggleAllRowsSelected(value) : table.toggleAllPageRowsSelected(value)
        }
        label={MESSAGES.selectAll}
      />
    ),
    cell: ({ row }) => {
      const canSelect = row.getCanSelect();
      const reason = canSelect ? undefined : disabledReason?.(row.original);
      const checkbox = (
        <SelectCheckbox
          checked={row.getIsSelected()}
          disabled={!canSelect}
          onCheckedChange={(value) => row.toggleSelected(value)}
          label={MESSAGES.selectRow}
        />
      );
      if (!reason) return checkbox;
      return (
        <Tooltip>
          <TooltipTrigger render={<span className="inline-flex" tabIndex={0} />}>{checkbox}</TooltipTrigger>
          <TooltipContent>{reason}</TooltipContent>
        </Tooltip>
      );
    },
    enableSorting: false,
    enableHiding: false,
    // Pinned along with the first left-pinned column (see `pinFixedLeft`), never on its own.
    enablePinning: false,
    size: 36,
  };
}

function createExpandColumn<TData>(): ColumnDef<TData, unknown> {
  return {
    id: "__expand__",
    header: () => <span className="sr-only">{MESSAGES.expandColumn}</span>,
    cell: ({ row }) =>
      row.getCanExpand() ? (
        <ExpandButton expanded={row.getIsExpanded()} onToggle={() => row.toggleExpanded()} />
      ) : null,
    enableSorting: false,
    enableHiding: false,
    // Pinned along with the first left-pinned column (see `pinFixedLeft`), never on its own.
    enablePinning: false,
    size: 36,
  };
}

/** `meta.colSpan` on a column: how many columns this column's cell spans in a given row. */
type ColSpanMeta<TData> = { colSpan?: (row: Row<TData>) => number };

/**
 * For one row: the span of each cell that spans more than one column, and the cells those spans
 * cover, which aren't rendered. A span is clamped to whole columns, and stops at the end of its
 * pin group (left-pinned, scrolling or right-pinned), so a sticky cell never covers columns that
 * scroll.
 */
function rowSpans<TData>(row: Row<TData>) {
  const spans = new Map<string, number>();
  const covered = new Set<string>();
  const groups = [
    row.getLeftVisibleCells(),
    row.getCenterVisibleCells(),
    row.getRightVisibleCells(),
  ];
  for (const group of groups) {
    for (let i = 0; i < group.length; i++) {
      const cell = group[i]!;
      if (covered.has(cell.id)) continue;
      const wanted = (cell.column.columnDef.meta as ColSpanMeta<TData> | undefined)?.colSpan?.(row);
      const span = Number.isFinite(wanted) ? Math.min(Math.floor(wanted!), group.length - i) : 1;
      if (span < 2) continue;
      spans.set(cell.id, span);
      for (let j = 1; j < span; j++) covered.add(group[i + j]!.id);
    }
  }
  return { spans, covered };
}

type CellKey = string; // `${rowId}:${colId}`

// Everything an app needs to type a table is re-exported here, so it imports from one place.
// Helper files in this folder are `.tsx` on purpose: `blocks/*` in package.json maps `.tsx` only,
// so a `.ts` file couldn't be imported by package path, from here or from an app.
export type { ColumnDef, Row, SortingState, TableInstance };
export type { DataTableState } from "./use-data-table-state";
export {
  DataTableColumnFilter,
  dateRangeFilterFn,
  multiSelectFilterFn,
  type DataTableColumnMeta,
  type DataTableFilterType,
} from "./data-table-column-filter";

/** Optional table capabilities. Everything defaults to off except search, column menu, sorting, filters, pagination, column pinning and grouping. */
export interface DataTableFeatures {
  // Row features
  rowSelection?: boolean;
  multiRowSelection?: boolean;
  /** Header checkbox selects every row across all pages, not just the current page. */
  selectAcrossPages?: boolean;
  /** Rows with sub-rows (see `getSubRows`) and detail panels can be expanded. */
  expanding?: boolean;
  rowPinning?: boolean;
  /** On by default, except when `faceting` is on. */
  grouping?: boolean;
  // Column features
  columnVisibility?: boolean;
  /** On by default. */
  columnPinning?: boolean;
  columnOrdering?: boolean;
  columnResizing?: boolean;
  columnFilters?: boolean;
  // Table features
  globalFilter?: boolean;
  pagination?: boolean;
  sorting?: boolean;
  /** Sort by several columns at once: shift-click an Asc or Desc item in the header menu. */
  multiSort?: boolean;
  faceting?: boolean;
  cellSelection?: boolean;
}

/** Turn these on when your server, not the browser, does the work. */
export interface DataTableManual {
  pagination?: boolean;
  sorting?: boolean;
  filtering?: boolean;
}

/** View-model for the table: what to show, and how. */
export interface DataTableData<TData> {
  columns: ColumnDef<TData, unknown>[];
  rows: TData[];
  /** Shown instead of the rows when set. */
  error?: string;
  /** Overrides the default empty-state title. */
  emptyMessage?: string;
  features?: DataTableFeatures;
  /**
   * A stable id for each row. Selection and pinned rows are keyed by it, so set it whenever rows
   * can reorder or reload. Without it, rows are keyed by their position in `rows`.
   */
  getRowId?: (row: TData, index: number) => string;
  /** Child rows, for tree data. Needs `features.expanding` to show the expand button. */
  getSubRows?: (row: TData, index: number) => TData[] | undefined;
  /** Which rows can be selected. Rows that return false get a disabled checkbox. */
  canSelectRow?: (row: TData) => boolean;
  /** Why a row can't be selected, shown as a tooltip on its disabled checkbox. */
  selectDisabledReason?: (row: TData) => string | undefined;

  /** Parts of the table's state you own. Each one you pass is controlled by you. */
  state?: Partial<DataTableState>;
  /** Where the table's own state starts. */
  initialState?: Partial<DataTableState>;
  /** Shorthand for `initialState.sorting`. */
  initialSorting?: SortingState;

  pageSize?: number;
  pageSizeOptions?: number[];
  /** Let your server sort, filter or page the rows. The table then shows `rows` as given. */
  manual?: DataTableManual;
  /** Total pages, when `manual.pagination` is on and you don't pass `rowCount`. */
  pageCount?: number;
  /** Total rows across all pages, when `manual.pagination` is on. */
  rowCount?: number;

  /** Overrides how the global search matches. Defaults to "includes text". */
  globalFilterFn?: FilterFnOption<TData>;
  /** Go back to page 1 when sorting or filters change. On unless you turn it off. */
  autoResetPageIndex?: boolean;
  /** Text direction, so column resizing drags the right way in right-to-left layouts. */
  direction?: "ltr" | "rtl";

  /**
   * New rows are on their way (a refetch, a page or filter change). The current rows stay, dimmed,
   * instead of being swapped for the skeleton.
   */
  refreshing?: boolean;
  /**
   * How long the search box and the text and range filters wait after the last keystroke before
   * applying. Defaults to 300ms when `manual.filtering` is on, so a server isn't asked on every
   * key, and 0 otherwise. Enter and Clear always apply at once.
   */
  filterDebounceMs?: number;
}

export interface DataTableProps<TData> {
  data: DataTableData<TData>;
  /** Called with the full state after every change, including the parts you control. */
  onStateChange?: (state: DataTableState) => void;
  /**
   * Called when the selection changes, with the ids of every selected row (from `getRowId`) and
   * the row objects of those that are loaded. On a server-driven table rows chosen on other pages
   * appear in `ids` only, so act on `ids`.
   */
  onRowSelectionChange?: (ids: string[], loadedRows: Row<TData>[]) => void;
  /** Rows are expandable only when `features.expanding` is on and this returns true. */
  getRowCanExpand?: (row: Row<TData>) => boolean;
  renderSubComponent?: (props: { row: Row<TData> }) => React.ReactNode;
  /** Slot rendered in the toolbar, after the built-in controls. */
  toolbar?: (table: TableInstance<TData>) => React.ReactNode;
  /** Prototype addition. Extra content at the bottom of the column menu, e.g. a Rent metric radio group. */
  columnMenuExtra?: React.ReactNode;
  /** Prototype addition. Makes rows open something on click or Enter. Clicks on buttons and links inside the row are ignored. */
  onRowClick?: (row: TData) => void;
  /** Prototype addition. Limits which rows are clickable when `onRowClick` is set. Defaults to all rows. */
  isRowClickable?: (row: TData) => boolean;
  /** Prototype addition. Accessible name for a clickable row, e.g. "Open Amazon deal at Willis Tower". */
  getRowLabel?: (row: TData) => string;
}

export function DataTable<TData>({
  data: view,
  onStateChange,
  onRowSelectionChange,
  getRowCanExpand,
  renderSubComponent,
  toolbar,
  columnMenuExtra,
  onRowClick,
  isRowClickable,
  getRowLabel,
}: DataTableProps<TData>) {
  const {
    columns,
    rows: data,
    error,
    emptyMessage,
    features = DEFAULT_FEATURES,
    getRowId,
    getSubRows,
    canSelectRow,
    selectDisabledReason,
    state: controlledState,
    initialState,
    initialSorting = DEFAULT_SORTING,
    pageSize: defaultPageSize = 10,
    pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
    manual,
    pageCount,
    rowCount,
    globalFilterFn = "includesString",
    autoResetPageIndex,
    direction,
    refreshing = false,
    filterDebounceMs = manual?.filtering ? 300 : 0,
  } = view;
  const {
    rowSelection: enableRowSelection = false,
    multiRowSelection: enableMultiRowSelection = true,
    selectAcrossPages = false,
    columnVisibility: enableColumnVisibility = true,
    globalFilter: enableGlobalFilter = true,
    pagination: enablePagination = true,
    sorting: enableSorting = true,
    multiSort: enableMultiSort = false,
    columnFilters: enableColumnFilters = true,
    expanding: enableExpanding = false,
    columnResizing: enableColumnResizing = false,
    columnPinning: enableColumnPinning = true,
    columnOrdering: enableColumnOrdering = false,
    rowPinning: enableRowPinning = false,
    // Faceting and grouping do not mix, so a table that asks for faceting keeps it and skips grouping.
    grouping: enableGrouping = !features.faceting,
    faceting: enableFaceting = false,
    cellSelection: enableCellSelection = false,
  } = features;

  useMissingOptionsWarning(
    columns,
    enableColumnFilters && !!(manual?.filtering || manual?.pagination),
  );

  const pageSize = initialState?.pagination?.pageSize ?? defaultPageSize;
  const { state, setters } = useDataTableState({
    initial: { sorting: initialSorting, ...initialState },
    pageSize,
    controlled: controlledState,
    onStateChange,
    autoResetPage: autoResetPageIndex,
  });
  const [selectedCells, setSelectedCells] = React.useState<Set<CellKey>>(new Set());
  // Where a shift-click range starts. Held by id, not position, so it still points at the same
  // cell after rows are pinned, sorted or paged.
  const [anchorCell, setAnchorCell] = React.useState<{ rowId: string; columnId: string } | null>(
    null,
  );

  const allColumns = React.useMemo<ColumnDef<TData, unknown>[]>(() => {
    const cols: ColumnDef<TData, unknown>[] = [];
    if (enableRowSelection) cols.push(createSelectionColumn<TData>(selectAcrossPages, selectDisabledReason));
    if (enableExpanding) cols.push(createExpandColumn<TData>());
    // A column that asks for a filter type gets the matching filter function unless it sets one.
    const withFilters = columns.map((column) => {
      const type = (column.meta as DataTableColumnMeta | undefined)?.filter;
      const filterFn = defaultFilterFn(type);
      const next = filterFn && !column.filterFn ? ({ ...column, filterFn } as ColumnDef<TData, unknown>) : column;
      // A group row leaves a column blank unless the column says how to summarise its rows.
      return enableGrouping && !next.aggregatedCell ? ({ ...next, aggregatedCell: () => null } as ColumnDef<TData, unknown>) : next;
    });
    return [...cols, ...withFilters];
  }, [columns, enableRowSelection, enableExpanding, selectAcrossPages, enableGrouping, selectDisabledReason]);

  // A new pinning object every render would make TanStack rebuild the headers and every row's cells.
  const columnPinning = React.useMemo(
    () => pinFixedLeft(state.columnPinning),
    [state.columnPinning],
  );

  // This component opts out of the React Compiler ("use no memo"), which is what the rule asks for.
  // oxlint-disable-next-line react/incompatible-library
  const table = useReactTable<TData>({
    data,
    columns: allColumns,
    state: { ...state, columnPinning },
    getRowId,
    getSubRows,
    enableRowPinning,
    enableRowSelection: canSelectRow ? (row) => canSelectRow(row.original) : enableRowSelection,
    enableMultiRowSelection,
    enableSorting,
    enableMultiSort,
    enableColumnFilters,
    enableColumnResizing,
    enableColumnPinning,
    enableGrouping,
    enableExpanding,
    // Off, `column.getCanHide()` is false everywhere, so no "Hide" item shows in a header menu.
    enableHiding: enableColumnVisibility,
    columnResizeMode: enableColumnResizing ? "onChange" : undefined,
    columnResizeDirection: direction,
    getRowCanExpand: getRowCanExpand as ((row: Row<TData>) => boolean) | undefined,
    manualPagination: manual?.pagination,
    manualSorting: manual?.sorting,
    manualFiltering: manual?.filtering,
    pageCount,
    rowCount,
    // The state hook resets the page on sort, filter and grouping changes. TanStack's own reset also
    // fires whenever `rows` is a new array, which an app mapping API data each render always passes.
    autoResetPageIndex: false,
    globalFilterFn,
    onSortingChange: setters.sorting,
    onColumnFiltersChange: setters.columnFilters,
    onGlobalFilterChange: setters.globalFilter,
    onColumnVisibilityChange: setters.columnVisibility,
    onColumnOrderChange: setters.columnOrder,
    onColumnPinningChange: setters.columnPinning,
    onColumnSizingChange: setters.columnSizing,
    onExpandedChange: setters.expanded,
    onGroupingChange: setters.grouping,
    onRowPinningChange: setters.rowPinning,
    onPaginationChange: setters.pagination,
    onRowSelectionChange: (updater) => {
      const next = typeof updater === "function" ? updater(state.rowSelection) : updater;
      setters.rowSelection(next);
      if (onRowSelectionChange) {
        const ids = Object.keys(next).filter((id) => next[id]);
        // Only loaded rows have a row object: on a server table, rows chosen on other pages don't.
        const { rowsById } = table.getCoreRowModel();
        const loaded = ids.map((id) => rowsById[id]).filter((row): row is Row<TData> => !!row);
        onRowSelectionChange(ids, loaded);
      }
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    ...(enableGrouping ? { getGroupedRowModel: getGroupedRowModel() } : {}),
    ...(enablePagination ? { getPaginationRowModel: getPaginationRowModel() } : {}),
    ...(enableFaceting && !enableGrouping
      ? {
          getFacetedRowModel: getFacetedRowModel(),
          getFacetedUniqueValues: getFacetedUniqueValues(),
          getFacetedMinMaxValues: getFacetedMinMaxValues(),
        }
      : {}),
  });

  // If the rows shrink (a refetch, a deleted row), the current page can end up past the last one.
  const totalPages = table.getPageCount();
  const pageIndex = state.pagination.pageIndex;
  React.useEffect(() => {
    if (enablePagination && totalPages > 0 && pageIndex > totalPages - 1) {
      table.setPageIndex(totalPages - 1);
    }
  }, [enablePagination, totalPages, pageIndex, table]);

  const isFiltered = state.columnFilters.length > 0 || !!state.globalFilter;

  const topRows = enableRowPinning ? (table.getTopRows() as Row<TData>[]) : ([] as Row<TData>[]);
  const bottomRows = enableRowPinning
    ? (table.getBottomRows() as Row<TData>[])
    : ([] as Row<TData>[]);
  const centerRows = enableRowPinning
    ? (table.getCenterRows() as Row<TData>[])
    : (table.getRowModel().rows as Row<TData>[]);
  // Rows in the order they're drawn. Cell selection numbers rows by this order, not by
  // `getRowModel()`, which keeps a pinned row at its unpinned position.
  const displayRows = [...topRows, ...centerRows, ...bottomRows];

  // Cell selection helpers
  function handleCellClick(e: React.MouseEvent, rowIdx: number, colIdx: number, cellKey: CellKey) {
    if (!enableCellSelection) return;
    const clicked = displayRows[rowIdx];
    const anchorRow = anchorCell ? displayRows.findIndex((r) => r.id === anchorCell.rowId) : -1;
    const anchorCol =
      anchorCell && clicked
        ? clicked.getVisibleCells().findIndex((c) => c.column.id === anchorCell.columnId)
        : -1;
    // A range needs its start still on screen; otherwise the click starts a new one.
    if (e.shiftKey && anchorRow !== -1 && anchorCol !== -1) {
      const minRow = Math.min(anchorRow, rowIdx);
      const maxRow = Math.max(anchorRow, rowIdx);
      const minCol = Math.min(anchorCol, colIdx);
      const maxCol = Math.max(anchorCol, colIdx);
      const newSelected = new Set<CellKey>();
      for (let r = minRow; r <= maxRow; r++) {
        const row = displayRows[r];
        if (!row) continue;
        const cells = row.getVisibleCells();
        for (let c = minCol; c <= maxCol; c++) {
          const cell = cells[c];
          if (cell) newSelected.add(`${row.id}:${cell.column.id}`);
        }
      }
      setSelectedCells(newSelected);
      return;
    }
    setSelectedCells(new Set([cellKey]));
    const column = clicked?.getVisibleCells()[colIdx]?.column;
    if (clicked && column) setAnchorCell({ rowId: clicked.id, columnId: column.id });
  }

  // Row render helpers for pinning
  /** `offset` is the number of rows drawn before these, so cell selection counts across groups. */
  function renderRows(rows: Row<TData>[], offset: number, extraClass?: string) {
    return rows.map((row, i) => {
      const rowIdx = offset + i;
      const { spans, covered } = rowSpans(row);
      const visibleCells = row.getVisibleCells();
      const clickable = Boolean(onRowClick) && (isRowClickable?.(row.original) ?? true);
      const open = (e: React.SyntheticEvent) => {
        if ((e.target as HTMLElement).closest("button, a, input, [role=checkbox], [role=menuitem]"))
          return;
        onRowClick?.(row.original);
      };
      return (
        <React.Fragment key={row.id}>
          <TableRow
            data-state={row.getIsSelected() ? "selected" : undefined}
            tabIndex={clickable ? 0 : undefined}
            aria-label={clickable ? getRowLabel?.(row.original) : undefined}
            onClick={clickable ? open : undefined}
            onKeyDown={
              clickable
                ? (e) => {
                    if (e.key === "Enter") open(e);
                  }
                : undefined
            }
            className={cn(
              "transition-colors",
              i > 0 || extraClass ? "border-t border-border/40" : "border-0",
              row.getIsSelected() && "bg-primary/5",
              clickable &&
                "cursor-pointer hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none",
              extraClass,
            )}
          >
            {visibleCells.map((cell, cIdx) => {
              // Covered by a spanning cell to its left. `cIdx` still counts it, so cell selection
              // keeps matching cells to their columns.
              if (covered.has(cell.id)) return null;
              const pinned = cell.column.getIsPinned();
              const cellKey: CellKey = `${row.id}:${cell.column.id}`;
              const isCellSelected = enableCellSelection && selectedCells.has(cellKey);

              const colSpan = spans.get(cell.id);

              return (
                <TableCell
                  key={cell.id}
                  colSpan={colSpan}
                  onClick={(e) => handleCellClick(e, rowIdx, cIdx, cellKey)}
                  className={cn(
                    "px-3 py-2.5 text-sm",
                    cell.column.id === "__select__" && "px-2",
                    cell.column.id === "__expand__" && [
                      "pe-2",
                      INDENT[Math.min(row.depth, INDENT.length - 1)],
                    ],
                    columnClasses(table, cell.column, enableColumnResizing, { width: !colSpan }),
                    pinned && "sticky z-10 bg-card",
                    // The pinned cell is opaque, so the row's hover tint is painted over it instead.
                    pinned &&
                      clickable &&
                      "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-muted/40 before:opacity-0 in-[tr:hover]:before:opacity-100 in-[tr:focus-visible]:before:opacity-100",
                    // A spanning cell is checked against every column it covers.
                    pinnedEdge(
                      visibleCells.slice(cIdx, cIdx + (colSpan ?? 1)).map((c) => c.column),
                    ),
                    isCellSelected && "bg-primary/10",
                    enableCellSelection && "cursor-pointer select-none",
                    // Grouped rows
                    cell.getIsGrouped() && "font-medium",
                    row.getIsGrouped() && cell.getIsAggregated() && "text-muted-foreground text-xs",
                    cell.getIsPlaceholder() && "opacity-0",
                  )}
                >
                  {cell.getIsGrouped() ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-auto gap-1 px-0 py-0 font-medium hover:bg-transparent"
                      onClick={(e) => {
                        e.stopPropagation();
                        row.toggleExpanded();
                      }}
                    >
                      {row.getIsExpanded() ? (
                        <ChevronDown className="size-3.5" />
                      ) : (
                        <ChevronRight className="size-3.5" />
                      )}
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      <span className="text-muted-foreground ms-1 text-xs">
                        {MESSAGES.groupCount(row.subRows.length)}
                      </span>
                    </Button>
                  ) : row.getIsGrouped() && cell.getIsAggregated() ? (
                    flexRender(
                      cell.column.columnDef.aggregatedCell ?? cell.column.columnDef.cell,
                      cell.getContext(),
                    )
                  ) : cell.getIsPlaceholder() ? null : (
                    flexRender(cell.column.columnDef.cell, cell.getContext())
                  )}
                </TableCell>
              );
            })}
          </TableRow>
          {row.getIsExpanded() && renderSubComponent && !row.getIsGrouped() && (
            <TableRow className="border-border/40 bg-muted/30 hover:bg-muted/30 border-t">
              <TableCell colSpan={row.getVisibleCells().length} className="px-6 py-3">
                {renderSubComponent({ row })}
              </TableCell>
            </TableRow>
          )}
        </React.Fragment>
      );
    });
  }

  const totalColSpan = allColumns.length;

  return (
    <div data-slot="data-table" className="flex flex-col gap-3">
      {(enableGlobalFilter || enableColumnVisibility || toolbar) && (
        <DataTableToolbar
          table={table}
          enableGlobalFilter={enableGlobalFilter}
          enableColumnVisibility={enableColumnVisibility}
          enableColumnPinning={enableColumnPinning}
          enableColumnOrdering={enableColumnOrdering}
          searchDebounceMs={filterDebounceMs}
          columnMenuExtra={columnMenuExtra}
        >
          {toolbar?.(table as import("@tanstack/react-table").Table<TData>)}
        </DataTableToolbar>
      )}

      <div className="border-border bg-card overflow-clip rounded-lg border">
        <Table
          className={cn(
            // Fill the card when few columns are shown; grow past it when the columns are wider.
            enableColumnResizing && "w-max min-w-full",
          )}
          // A table wider than the card scrolls sideways, and keyboard users need to focus it to
          // scroll. The card clips anything outside it, so the focus ring sits inside.
          containerProps={{
            tabIndex: 0,
            role: "region",
            "aria-label": MESSAGES.scrollRegion,
            className:
              "focus-visible:ring-ring/50 outline-none focus-visible:ring-2 focus-visible:ring-inset",
          }}
        >
          <DataTableHeader
            table={table}
            enableColumnResizing={enableColumnResizing}
            enableColumnFilters={enableColumnFilters}
            enableFaceting={enableFaceting}
            filterDebounceMs={filterDebounceMs}
          />
          <TableBody
            aria-busy={refreshing || undefined}
            className={cn("transition-opacity", refreshing && "opacity-50")}
          >
            {error ? (
              <TableRow className="border-0 hover:bg-transparent">
                <TableCell colSpan={totalColSpan} className="p-0">
                  <DataTableErrorState message={error} />
                </TableCell>
              </TableRow>
            ) : centerRows.length === 0 && topRows.length === 0 ? (
              <TableRow className="border-0 hover:bg-transparent">
                <TableCell colSpan={totalColSpan} className="p-0">
                  <DataTableEmptyState message={emptyMessage} isFiltered={isFiltered} />
                </TableCell>
              </TableRow>
            ) : (
              <>
                {topRows.length > 0 && (
                  <>
                    {renderRows(topRows, 0, "bg-primary/5 sticky top-0 z-1")}
                    <TableRow className="border-border/60 border-t hover:bg-transparent">
                      <TableCell colSpan={totalColSpan} className="h-0 p-0 py-0" />
                    </TableRow>
                  </>
                )}
                {renderRows(centerRows, topRows.length)}
                {bottomRows.length > 0 && (
                  <>
                    <TableRow className="border-border/60 border-t hover:bg-transparent">
                      <TableCell colSpan={totalColSpan} className="h-0 p-0 py-0" />
                    </TableRow>
                    {renderRows(
                      bottomRows,
                      topRows.length + centerRows.length,
                      "bg-muted/40 sticky bottom-0 z-1",
                    )}
                  </>
                )}
              </>
            )}
          </TableBody>
        </Table>
      </div>

      {enablePagination && <DataTablePagination table={table} pageSizeOptions={pageSizeOptions} />}
    </div>
  );
}

interface DataTableSkeletonProps {
  columns?: number;
  rows?: number;
}

function DataTableSkeleton({ columns, rows }: DataTableSkeletonProps) {
  return (
    <div
      data-slot="data-table-skeleton"
      className="border-border bg-card overflow-clip rounded-lg border"
    >
      <DataTableLoadingState columns={columns} rows={rows} />
    </div>
  );
}

DataTable.Skeleton = DataTableSkeleton;
