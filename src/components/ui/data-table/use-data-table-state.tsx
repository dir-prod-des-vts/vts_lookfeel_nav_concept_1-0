import type {
  ColumnFiltersState,
  ColumnOrderState,
  ColumnPinningState,
  ColumnSizingState,
  ExpandedState,
  GroupingState,
  OnChangeFn,
  PaginationState,
  RowPinningState,
  RowSelectionState,
  SortingState,
  VisibilityState,
} from "@tanstack/react-table";
import { FIXED_LEFT_COLUMN_IDS } from "./types";
import * as React from "react";

/** Everything a user can change in the table. Pass any part of it back in to control it. */
export interface DataTableState {
  sorting: SortingState;
  columnFilters: ColumnFiltersState;
  globalFilter: string;
  columnVisibility: VisibilityState;
  columnOrder: ColumnOrderState;
  columnPinning: ColumnPinningState;
  columnSizing: ColumnSizingState;
  rowSelection: RowSelectionState;
  expanded: ExpandedState;
  grouping: GroupingState;
  rowPinning: RowPinningState;
  pagination: PaginationState;
}

type Setters = { [K in keyof DataTableState]: OnChangeFn<DataTableState[K]> };

const FIXED_LEFT: readonly string[] = FIXED_LEFT_COLUMN_IDS;

export function defaultDataTableState(pageSize: number): DataTableState {
  return {
    sorting: [],
    columnFilters: [],
    globalFilter: "",
    columnVisibility: {},
    columnOrder: [],
    columnPinning: { left: [], right: [] },
    columnSizing: {},
    rowSelection: {},
    expanded: {},
    grouping: [],
    rowPinning: { top: [], bottom: [] },
    pagination: { pageIndex: 0, pageSize },
  };
}

interface Options {
  /** Where uncontrolled state starts. */
  initial: Partial<DataTableState>;
  pageSize: number;
  /** Parts of the state the caller owns. Each key present here wins over the internal value. */
  controlled?: Partial<DataTableState>;
  /** Called with the full next state after every change, controlled or not. */
  onStateChange?: (state: DataTableState) => void;
  /** Return to the first page when sorting or filters change. On unless set to false. */
  autoResetPage?: boolean;
}

/** Changing any of these can leave the current page past the end of the results. */
const RESETS_PAGE = new Set<keyof DataTableState>([
  "sorting",
  "columnFilters",
  "globalFilter",
  "grouping",
]);

/**
 * Holds the table's state. A key passed in `controlled` is owned by the caller: the table shows
 * it and reports changes through `onStateChange`, but doesn't keep its own copy.
 */
export function useDataTableState({
  initial,
  pageSize,
  controlled,
  onStateChange,
  autoResetPage = true,
}: Options) {
  const [internal, setInternal] = React.useState<DataTableState>(() => ({
    ...defaultDataTableState(pageSize),
    ...initial,
  }));

  const state: DataTableState = { ...internal };
  if (controlled) {
    for (const key of Object.keys(controlled) as (keyof DataTableState)[]) {
      if (controlled[key] !== undefined) Object.assign(state, { [key]: controlled[key] });
    }
  }

  // State changes made earlier in the same event, not yet rendered. Clear, for example, resets the
  // column filters and then the search: the second change has to build on the first, or it would
  // report the old filters back.
  const pending = React.useRef<DataTableState | null>(null);

  function setter<K extends keyof DataTableState>(
    key: K,
    normalise?: (next: DataTableState[K]) => DataTableState[K],
  ): OnChangeFn<DataTableState[K]> {
    return (updater) => {
      const base = pending.current ?? state;
      const resolved = typeof updater === "function" ? updater(base[key]) : updater;
      const next = normalise ? normalise(resolved) : resolved;
      // Server-driven tables don't reset the page themselves, so a search could land past the end.
      const resetPage = autoResetPage && RESETS_PAGE.has(key) && base.pagination.pageIndex !== 0;
      const patch: Partial<DataTableState> = { [key]: next };
      if (resetPage) patch.pagination = { ...base.pagination, pageIndex: 0 };
      if (!pending.current) {
        // Forget the pending state once this event's code has run; the render that follows
        // carries it from there.
        queueMicrotask(() => {
          pending.current = null;
        });
      }
      pending.current = { ...base, ...patch };
      setInternal((prev) => ({ ...prev, ...patch }));
      onStateChange?.(pending.current);
    };
  }

  const setters: Setters = {
    sorting: setter("sorting"),
    columnFilters: setter("columnFilters"),
    globalFilter: setter("globalFilter"),
    columnVisibility: setter("columnVisibility"),
    // Selection and expand columns always stay at the left, however the rest is reordered. Each id
    // appears once.
    columnOrder: setter("columnOrder", (next) => [
      ...new Set([
        ...next.filter((id) => FIXED_LEFT.includes(id)),
        ...next.filter((id) => !FIXED_LEFT.includes(id)),
      ]),
    ]),
    columnPinning: setter("columnPinning"),
    columnSizing: setter("columnSizing"),
    rowSelection: setter("rowSelection"),
    expanded: setter("expanded"),
    grouping: setter("grouping"),
    rowPinning: setter("rowPinning"),
    pagination: setter("pagination"),
  };

  return { state, setters };
}
