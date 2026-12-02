"use no memo";
// TanStack Table keeps the same table, column and row objects while their state changes, so the
// React Compiler would cache these components and leave inputs and labels stale.

import type { Row } from "@tanstack/react-table";
import { columnLabel } from "./column-label";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Layers, MoreHorizontal, Pin, PinOff, X } from "lucide-react";
import * as React from "react";

const MESSAGES = {
  rowActions: "Row actions",
  pinToTop: "Pin to top",
  pinToBottom: "Pin to bottom",
  unpinRow: "Unpin row",
  groupBy: (column: string) => `Group by ${column}`,
  ungroup: (column: string) => `Ungroup ${column}`,
};

export interface RowAction<TData> {
  label: string;
  onClick: (row: Row<TData>) => void;
  variant?: "default" | "destructive";
  separator?: boolean;
}

interface DataTableRowActionsProps<TData> {
  row: Row<TData>;
  /** Your own actions. Pin and group items are added below them when the table allows it. */
  actions?: RowAction<TData>[];
}

const NO_ACTIONS: never[] = [];

export function DataTableRowActions<TData>({
  row,
  actions = NO_ACTIONS,
}: DataTableRowActionsProps<TData>) {
  // Group rows summarise other rows, so they can't be pinned or grouped themselves.
  const isGroupRow = row.getIsGrouped();
  const canPin = !isGroupRow && row.getCanPin();
  const pinned = row.getIsPinned();
  const groupableColumns = isGroupRow
    ? []
    : row
        .getAllCells()
        .map((cell) => cell.column)
        .filter((column) => column.getCanGroup());

  if (isGroupRow || (actions.length === 0 && !canPin && groupableColumns.length === 0)) {
    return null;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="data-[state=open]:bg-muted size-7"
            aria-label={MESSAGES.rowActions}
          />
        }
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {actions.map((action, i) => (
          <React.Fragment key={action.label}>
            {action.separator && i > 0 && <DropdownMenuSeparator />}
            <DropdownMenuItem
              variant={action.variant === "destructive" ? "destructive" : "default"}
              onClick={() => action.onClick(row)}
            >
              {action.label}
            </DropdownMenuItem>
          </React.Fragment>
        ))}

        {canPin && (
          <>
            {actions.length > 0 && <DropdownMenuSeparator />}
            {pinned !== "top" && (
              <DropdownMenuItem onClick={() => row.pin("top")}>
                <Pin className="text-muted-foreground size-3.5" />
                {MESSAGES.pinToTop}
              </DropdownMenuItem>
            )}
            {pinned !== "bottom" && (
              <DropdownMenuItem onClick={() => row.pin("bottom")}>
                <Pin className="text-muted-foreground size-3.5 rotate-180" />
                {MESSAGES.pinToBottom}
              </DropdownMenuItem>
            )}
            {pinned && (
              <DropdownMenuItem onClick={() => row.pin(false)}>
                <PinOff className="text-muted-foreground size-3.5" />
                {MESSAGES.unpinRow}
              </DropdownMenuItem>
            )}
          </>
        )}

        {groupableColumns.length > 0 && (
          <>
            {(actions.length > 0 || canPin) && <DropdownMenuSeparator />}
            {groupableColumns.map((column) => {
              const label = columnLabel(column);
              return (
                <DropdownMenuItem key={column.id} onClick={() => column.toggleGrouping()}>
                  {column.getIsGrouped() ? (
                    <X className="text-muted-foreground size-3.5" />
                  ) : (
                    <Layers className="text-muted-foreground size-3.5" />
                  )}
                  {column.getIsGrouped() ? MESSAGES.ungroup(label) : MESSAGES.groupBy(label)}
                </DropdownMenuItem>
              );
            })}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
