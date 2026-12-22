"use no memo";
// TanStack Table keeps the same table, column and row objects while their state changes, so the
// React Compiler would cache these components and leave inputs and labels stale.

import type { Table } from "@tanstack/react-table";
import { columnLabel } from "./column-label";
import {
  applyColumnOrder,
  reorderableIds,
} from "./column-order";
import { FIXED_LEFT_COLUMN_IDS } from "./types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Item, ItemActions, ItemContent, ItemGroup, ItemMedia } from "@/components/ui/item";
import { cn } from "@/lib/utils";
import { AlignStartVertical, AlignEndVertical, Columns3, GripVertical, PinOff } from "lucide-react";
import * as React from "react";

const MESSAGES = {
  columns: "Columns",
  showAll: "Show all",
  hideAll: "Hide all",
  unpin: "Unpin column",
  pinLeft: "Pin to left",
  pinRight: "Pin to right",
  unpinAllColumns: "Unpin all columns",
  reorder: (column: string) => `Reorder ${column}`,
  reorderHint: "Drag, or use the up and down arrow keys",
};

const FIXED: readonly string[] = FIXED_LEFT_COLUMN_IDS;

/** Drag and drop: put `sourceId` where `targetId` is. */
function moveColumnTo<TData>(table: Table<TData>, sourceId: string, targetId: string) {
  const ids = reorderableIds(table);
  const from = ids.indexOf(sourceId);
  const to = ids.indexOf(targetId);
  if (from === -1 || to === -1 || from === to) return;
  const next = [...ids];
  next.splice(from, 1);
  // After removing `from`, every index past it shifts left by one.
  next.splice(to > from ? to - 1 : to, 0, sourceId);
  applyColumnOrder(table, next);
}

/** Keyboard: move a column one place up (-1) or down (+1). Returns whether it moved. */
function moveColumnBy<TData>(table: Table<TData>, id: string, delta: -1 | 1) {
  const ids = reorderableIds(table);
  const from = ids.indexOf(id);
  const to = from + delta;
  if (from === -1 || to < 0 || to >= ids.length) return false;
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, id);
  applyColumnOrder(table, next);
  return true;
}

interface DataTableColumnVisibilityProps<TData> {
  table: Table<TData>;
  enableColumnPinning?: boolean;
  enableColumnOrdering?: boolean;
  /** Prototype addition. Extra menu content under the column list, e.g. a radio group such as Rent metric. */
  extra?: React.ReactNode;
}

export function DataTableColumnVisibility<TData>({
  table,
  enableColumnPinning = false,
  enableColumnOrdering = false,
  extra,
}: DataTableColumnVisibilityProps<TData>) {
  const dragOverId = React.useRef<string | null>(null);
  const [dragOver, setDragOver] = React.useState<string | null>(null);
  const handleRefs = React.useRef(new Map<string, HTMLButtonElement>());

  // Get columns in current table order (getAllLeafColumns respects columnOrder state)
  const hidableColumns = table.getAllLeafColumns().filter((col) => col.getCanHide());
  const allVisible = hidableColumns.every((col) => col.getIsVisible());
  const allHidden = hidableColumns.every((col) => !col.getIsVisible());
  const anyPinned = enableColumnPinning && hidableColumns.some((col) => col.getIsPinned());

  function handleDragOver(e: React.DragEvent, colId: string) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverId.current !== colId) {
      dragOverId.current = colId;
      setDragOver(colId);
    }
  }

  function handleDrop(e: React.DragEvent, targetId: string) {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData("text/plain");
    if (sourceId && sourceId !== targetId) moveColumnTo(table, sourceId, targetId);
    handleDragEnd();
  }

  function handleDragEnd() {
    setDragOver(null);
    dragOverId.current = null;
  }

  function handleHandleKeyDown(e: React.KeyboardEvent, colId: string) {
    const delta = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (!delta) return;
    e.preventDefault();
    if (moveColumnBy(table, colId, delta)) {
      // The row moves in the DOM; give the handle focus back once it has.
      requestAnimationFrame(() => handleRefs.current.get(colId)?.focus());
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" />}
      >
        <Columns3 className="size-3.5" />
        {MESSAGES.columns}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64 p-0">
        {/* Header */}
        <DropdownMenuGroup>
          <div className="flex items-center justify-between px-3 pt-3 pb-2">
            <DropdownMenuLabel className="text-foreground p-0 text-sm font-medium">
              {MESSAGES.columns}
            </DropdownMenuLabel>
            <div className="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  "h-auto px-1.5 py-0.5 text-xs",
                  allVisible ? "text-muted-foreground/40" : "text-muted-foreground",
                )}
                onClick={() => table.toggleAllColumnsVisible(true)}
                disabled={allVisible}
              >
                {MESSAGES.showAll}
              </Button>
              <span className="text-muted-foreground/30 text-xs select-none">·</span>
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  "h-auto px-1.5 py-0.5 text-xs",
                  allHidden ? "text-muted-foreground/40" : "text-muted-foreground",
                )}
                onClick={() => table.toggleAllColumnsVisible(false)}
                disabled={allHidden}
              >
                {MESSAGES.hideAll}
              </Button>
            </div>
          </div>
        </DropdownMenuGroup>

        <DropdownMenuSeparator className="mx-0 my-0" />

        {/* Column list */}
        <DropdownMenuGroup>
          <ItemGroup className="max-h-72 gap-0 overflow-y-auto py-1.5">
            {hidableColumns.map((col) => {
              const label = columnLabel(col);
              const isVisible = col.getIsVisible();
              const pinned = col.getIsPinned();
              const isDragTarget = dragOver === col.id;

              return (
                <Item
                  key={col.id}
                  size="sm"
                  onDragOver={(e) => handleDragOver(e, col.id)}
                  onDragLeave={() => {
                    dragOverId.current = null;
                    setDragOver(null);
                  }}
                  onDrop={(e) => handleDrop(e, col.id)}
                  className={cn(
                    "mx-1 w-auto flex-nowrap gap-2 rounded-md px-2 py-1 select-none hover:bg-accent",
                    pinned && "bg-primary/5",
                    isDragTarget && "border-t-2 border-primary",
                  )}
                >
                  {enableColumnOrdering && (
                    <ItemMedia>
                      <Button
                        variant="ghost"
                        size="icon"
                        ref={(el) => {
                          if (el) handleRefs.current.set(col.id, el);
                          else handleRefs.current.delete(col.id);
                        }}
                        draggable={!pinned}
                        disabled={!!pinned || FIXED.includes(col.id)}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", col.id);
                          e.dataTransfer.effectAllowed = "move";
                          const row = e.currentTarget.closest('[data-slot="item"]');
                          if (row) e.dataTransfer.setDragImage(row, 0, 0);
                        }}
                        onDragEnd={handleDragEnd}
                        onKeyDown={(e) => handleHandleKeyDown(e, col.id)}
                        className="text-muted-foreground size-5 cursor-grab active:cursor-grabbing"
                        aria-label={MESSAGES.reorder(label)}
                        title={MESSAGES.reorderHint}
                      >
                        <GripVertical className="size-3.5" />
                      </Button>
                    </ItemMedia>
                  )}

                  <ItemMedia>
                    <Checkbox
                      checked={isVisible}
                      onCheckedChange={(checked) => col.toggleVisibility(!!checked)}
                      aria-label={label}
                      className="size-4 shrink-0"
                    />
                  </ItemMedia>

                  <ItemContent className="min-w-0 flex-1">
                    <Button
                      variant="ghost"
                      className={cn(
                        "h-auto min-w-0 justify-start truncate px-0 py-0 text-start text-sm font-normal hover:bg-transparent",
                        isVisible ? "text-foreground" : "text-muted-foreground",
                      )}
                      onClick={() => col.toggleVisibility(!isVisible)}
                    >
                      {label}
                    </Button>
                  </ItemContent>

                  {enableColumnPinning && (
                    <ItemActions className="gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        className={cn(
                          "size-5",
                          pinned === "left"
                            ? "text-primary bg-primary/10 hover:bg-primary/20"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                        onClick={() => col.pin(pinned === "left" ? false : "left")}
                        title={pinned === "left" ? MESSAGES.unpin : MESSAGES.pinLeft}
                        aria-label={pinned === "left" ? MESSAGES.unpin : MESSAGES.pinLeft}
                      >
                        {pinned === "left" ? (
                          <PinOff className="size-3" />
                        ) : (
                          <AlignStartVertical className="size-3" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={cn(
                          "size-5",
                          pinned === "right"
                            ? "text-primary bg-primary/10 hover:bg-primary/20"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                        onClick={() => col.pin(pinned === "right" ? false : "right")}
                        title={pinned === "right" ? MESSAGES.unpin : MESSAGES.pinRight}
                        aria-label={pinned === "right" ? MESSAGES.unpin : MESSAGES.pinRight}
                      >
                        {pinned === "right" ? (
                          <PinOff className="size-3" />
                        ) : (
                          <AlignEndVertical className="size-3" />
                        )}
                      </Button>
                    </ItemActions>
                  )}
                </Item>
              );
            })}
          </ItemGroup>
        </DropdownMenuGroup>

        {extra && (
          <>
            <DropdownMenuSeparator className="mx-0 my-0" />
            {extra}
          </>
        )}

        {/* Footer actions */}
        {anyPinned && (
          <>
            <DropdownMenuSeparator className="mx-0 my-0" />
            <div className="px-2 py-1.5">
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-foreground h-auto w-full justify-start px-2 py-1 text-xs"
                onClick={() => table.resetColumnPinning()}
              >
                <PinOff className="size-3" />
                {MESSAGES.unpinAllColumns}
              </Button>
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
