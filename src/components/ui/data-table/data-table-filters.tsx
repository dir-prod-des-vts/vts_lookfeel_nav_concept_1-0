"use no memo";
// TanStack Table keeps the same table, column and row objects while their state changes, so the
// React Compiler would cache these components and leave inputs and labels stale.

import type { Table } from "@tanstack/react-table";
import { useDebouncedInput } from "./use-debounced-input";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Search, X } from "lucide-react";

const MESSAGES = { search: "Search...", clear: "Clear" };

interface DataTableFiltersProps<TData> {
  table: Table<TData>;
  placeholder?: string;
  /** Wait this long after the last keystroke before searching. 0 searches on every keystroke. */
  debounceMs?: number;
}

export function DataTableFilters<TData>({
  table,
  placeholder = MESSAGES.search,
  debounceMs = 0,
}: DataTableFiltersProps<TData>) {
  const globalFilter = table.getState().globalFilter as string | undefined;
  const search = useDebouncedInput(
    globalFilter ?? "",
    (next) => table.setGlobalFilter(next),
    debounceMs,
  );
  const isFiltered = table.getState().columnFilters.length > 0 || !!search.draft;

  return (
    <div data-slot="data-table-filters" className="flex items-center gap-2">
      <InputGroup className="w-48">
        <InputGroupAddon align="inline-start">
          <Search className="size-3.5" />
        </InputGroupAddon>
        <InputGroupInput
          placeholder={placeholder}
          value={search.draft}
          onChange={(e) => search.onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") search.flush();
          }}
          className="text-sm"
        />
      </InputGroup>
      {isFiltered && (
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground h-8 gap-1.5 px-2 text-sm font-medium"
          onClick={() => {
            table.resetColumnFilters();
            search.set("");
          }}
        >
          <X className="size-3.5" />
          {MESSAGES.clear}
        </Button>
      )}
    </div>
  );
}
