// Synced from reimagined @ 149b3d52 (design-system/src/ui/skeleton.tsx). Edit only to fix imports.
// Source: shadcn/ui "skeleton" (base-nova), added 2026-10-26. Modified: none.
import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-muted", className)}
      {...props}
    />
  );
}

export { Skeleton };
