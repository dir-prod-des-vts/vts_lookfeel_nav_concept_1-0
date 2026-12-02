"use no memo";
// TanStack Table keeps the same table, column and row objects while their state changes, so the
// React Compiler would cache these components and leave inputs and labels stale.

import type { Column, Table } from "@tanstack/react-table";
import {
  applyColumnOrder,
  reorderableIds,
} from "./column-order";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  EyeOff,
  AlignStartVertical,
  AlignEndVertical,
  PinOff,
  ChevronsLeft,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  X,
} from "lucide-react";

const MESSAGES = {
  asc: "Asc",
  clearSort: "Clear sort",
  desc: "Desc",
  ungroup: "Ungroup",
  groupBy: "Group by",
  unpin: "Unpin column",
  pinLeft: "Pin to left",
  pinRight: "Pin to right",
  moveToStart: "Move to start",
  moveLeft: "Move left",
  moveRight: "Move right",
  moveToEnd: "Move to end",
  hide: "Hide",
};

interface DataTableColumnHeaderProps<TData, TValue> {
  column: Column<TData, TValue>;
  table?: Table<TData>;
  title: string;
  className?: string;
  enableColumnPinning?: boolean;
  enableColumnOrdering?: boolean;
  enableGrouping?: boolean;
}

function moveColumn<TData>(
  table: Table<TData>,
  columnId: string,
  direction: "left" | "right" | "first" | "last",
) {
  const ids = reorderableIds(table);
  const idx = ids.indexOf(columnId);
  if (idx === -1) return;
  const newIds = [...ids];
  newIds.splice(idx, 1);
  if (direction === "first") newIds.unshift(columnId);
  else if (direction === "last") newIds.push(columnId);
  else if (direction === "left" && idx > 0) newIds.splice(idx - 1, 0, columnId);
  else if (direction === "right" && idx < ids.length - 1) newIds.splice(idx + 1, 0, columnId);
  else return;
  applyColumnOrder(table, newIds);
}

export function DataTableColumnHeader<TData, TValue>({
  column,
  table,
  title,
  className,
  enableColumnPinning = false,
  enableColumnOrdering = false,
  enableGrouping = false,
}: DataTableColumnHeaderProps<TData, TValue>) {
  if (!column.getCanSort()) {
    return <div className={cn("text-sm font-medium", className)}>{title}</div>;
  }

  const pinned = column.getIsPinned();
  // With several sorted columns, number them so the priority is clear.
  const sortOrder =
    table && table.getState().sorting.length > 1 && column.getSortIndex() >= 0
      ? column.getSortIndex() + 1
      : null;

  const unpinnedIds = table ? reorderableIds(table) : [];
  const colIdx = unpinnedIds.indexOf(column.id);
  const isFirst = colIdx === 0;
  const isLast = colIdx === unpinnedIds.length - 1;

  return (
    <div data-slot="data-table-column-header" className={cn("flex items-center gap-1", className)}>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className="data-[state=open]:bg-accent -ms-2 h-7 gap-1 px-2 text-sm font-medium"
            />
          }
        >
          {title}
          {column.getIsSorted() === "desc" && (
            <ArrowDown className="text-muted-foreground size-3.5" />
          )}
          {column.getIsSorted() === "asc" && <ArrowUp className="text-muted-foreground size-3.5" />}
          {sortOrder !== null && (
            <span className="text-muted-foreground text-xs tabular-nums">{sortOrder}</span>
          )}
          {!column.getIsSorted() && (
            <ArrowUpDown className="text-muted-foreground size-3.5 opacity-0 transition-opacity group-hover/button:opacity-100 group-focus-visible/button:opacity-100 group-aria-expanded/button:opacity-100" />
          )}
        </DropdownMenuTrigger>
        {/* The menu is as wide as the header button, which is narrower than "Unpin column" for short titles. */}
        <DropdownMenuContent align="start" className="min-w-44">
          <DropdownMenuItem onClick={(e) => column.toggleSorting(false, e.shiftKey)}>
            <ArrowUp className="text-muted-foreground size-3.5" />
            {MESSAGES.asc}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={(e) => column.toggleSorting(true, e.shiftKey)}>
            <ArrowDown className="text-muted-foreground size-3.5" />
            {MESSAGES.desc}
          </DropdownMenuItem>
          {column.getIsSorted() && (
            <DropdownMenuItem onClick={() => column.clearSorting()}>
              <X className="text-muted-foreground size-3.5" />
              {MESSAGES.clearSort}
            </DropdownMenuItem>
          )}

          {enableGrouping && column.getCanGroup() && (
            <>
              <DropdownMenuSeparator />
              {column.getIsGrouped() ? (
                <DropdownMenuItem onClick={() => column.toggleGrouping()}>
                  <X className="text-muted-foreground size-3.5" />
                  {MESSAGES.ungroup}
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => column.toggleGrouping()}>
                  <Layers className="text-muted-foreground size-3.5" />
                  {MESSAGES.groupBy}
                </DropdownMenuItem>
              )}
            </>
          )}

          {enableColumnPinning && (
            <>
              <DropdownMenuSeparator />
              {pinned !== "left" && (
                <DropdownMenuItem onClick={() => column.pin("left")}>
                  <AlignStartVertical className="text-muted-foreground size-3.5" />
                  {MESSAGES.pinLeft}
                </DropdownMenuItem>
              )}
              {pinned !== "right" && (
                <DropdownMenuItem onClick={() => column.pin("right")}>
                  <AlignEndVertical className="text-muted-foreground size-3.5" />
                  {MESSAGES.pinRight}
                </DropdownMenuItem>
              )}
              {pinned && (
                <DropdownMenuItem onClick={() => column.pin(false)}>
                  <PinOff className="text-muted-foreground size-3.5" />
                  {MESSAGES.unpin}
                </DropdownMenuItem>
              )}
            </>
          )}

          {enableColumnOrdering && table && !pinned && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={isFirst}
                onClick={() => moveColumn(table, column.id, "first")}
              >
                <ChevronsLeft className="text-muted-foreground size-3.5" />
                {MESSAGES.moveToStart}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={isFirst}
                onClick={() => moveColumn(table, column.id, "left")}
              >
                <ChevronLeft className="text-muted-foreground size-3.5" />
                {MESSAGES.moveLeft}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={isLast}
                onClick={() => moveColumn(table, column.id, "right")}
              >
                <ChevronRight className="text-muted-foreground size-3.5" />
                {MESSAGES.moveRight}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={isLast}
                onClick={() => moveColumn(table, column.id, "last")}
              >
                <ChevronsRight className="text-muted-foreground size-3.5" />
                {MESSAGES.moveToEnd}
              </DropdownMenuItem>
            </>
          )}

          {column.getCanHide() && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => column.toggleVisibility(false)}>
                <EyeOff className="text-muted-foreground size-3.5" />
                {MESSAGES.hide}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
