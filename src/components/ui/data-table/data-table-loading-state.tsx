import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface DataTableLoadingStateProps {
  columns?: number;
  rows?: number;
}

// Stagger widths so skeletons don't look like a uniform grid
const FILL_WIDTHS = ["w-3/4", "w-3/5", "w-5/6", "w-1/2", "w-2/3", "w-4/5", "w-7/12", "w-8/12"];

export function DataTableLoadingState({ columns = 5, rows = 8 }: DataTableLoadingStateProps) {
  return (
    <div data-slot="data-table-loading-state" className="w-full">
      {/* Header skeleton */}
      <div className="border-border bg-muted/40 flex border-b px-3 py-2.5">
        {Array.from({ length: columns }, (_, j) => (
          <div key={`head-${j}`} className="flex-1 px-2">
            <Skeleton className="h-3.5 w-20" />
          </div>
        ))}
      </div>
      {/* Body row skeletons */}
      {Array.from({ length: rows }, (_row, i) => (
        <div
          key={`row-${i}`}
          className="border-border flex items-center border-b px-3 py-3 last:border-0"
        >
          {Array.from({ length: columns }, (_, j) => (
            <div key={`cell-${i}-${j}`} className="flex-1 px-2">
              <Skeleton
                className={cn("h-3.5", FILL_WIDTHS[(i * columns + j) % FILL_WIDTHS.length])}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
