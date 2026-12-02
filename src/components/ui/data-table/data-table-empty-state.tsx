import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";
import { SearchX } from "lucide-react";

const MESSAGES = {
  noData: "No data",
  noResults: "No results match your filters",
  adjustFilters: "Try adjusting your search or clearing filters",
};

interface DataTableEmptyStateProps {
  message?: string;
  isFiltered?: boolean;
}

export function DataTableEmptyState({ message, isFiltered }: DataTableEmptyStateProps) {
  return (
    <Empty className="border-none py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchX />
        </EmptyMedia>
        <EmptyTitle>{message ?? (isFiltered ? MESSAGES.noResults : MESSAGES.noData)}</EmptyTitle>
        {isFiltered && <EmptyDescription>{MESSAGES.adjustFilters}</EmptyDescription>}
      </EmptyHeader>
    </Empty>
  );
}
