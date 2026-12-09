// Synced from reimagined @ 149b3d52 (design-system/src/ui/spinner.tsx). Edit only to fix imports.
// Source: shadcn/ui "spinner" (base-nova), added 2026-10-26. Modified: localized copy via VtsProvider.
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { cn } from "@/lib/utils";
import { Loader2Icon } from "lucide-react";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("spinner", {
  loading: "Loading",
});

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  const m = useMessages(MESSAGES);
  return (
    <Loader2Icon
      data-slot="spinner"
      role="status"
      aria-label={m("loading")}
      className={cn("size-4 animate-spin", className)}
      {...props}
    />
  );
}

export { Spinner };
