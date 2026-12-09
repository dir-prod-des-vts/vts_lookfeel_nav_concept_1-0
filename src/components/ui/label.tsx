// Synced from reimagined @ 149b3d52 (design-system/src/ui/label.tsx). Edit only to fix imports.
// Source: shadcn/ui "label" (base-nova), added 2026-10-26. Modified: none.
"use client";

import { cn } from "@/lib/utils";
import * as React from "react";

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Label };
