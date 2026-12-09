// Synced from reimagined @ 149b3d52 (design-system/src/ui/aspect-ratio.tsx). Edit only to fix imports.
// Source: shadcn/ui "aspect-ratio" (base-nova), added 2026-10-26. Modified: none.
import { cn } from "@/lib/utils";

function AspectRatio({
  ratio,
  className,
  ...props
}: React.ComponentProps<"div"> & { ratio: number }) {
  return (
    <div
      data-slot="aspect-ratio"
      style={
        {
          "--ratio": ratio,
        } as React.CSSProperties
      }
      className={cn("relative aspect-(--ratio)", className)}
      {...props}
    />
  );
}

export { AspectRatio };
