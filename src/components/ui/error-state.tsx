// Synced from reimagined @ 149b3d52 (design-system/src/ui/error-state.tsx). Edit only to fix imports.
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import { TriangleAlert } from "lucide-react";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("error_state", {
  title: "Something went wrong",
});

export interface ErrorStateProps {
  /** Defaults to a localized "Something went wrong". */
  title?: string;
  description: string;
  /** Merged onto the frame, e.g. to set its padding. */
  className?: string;
}

/** A failed load: a warning icon, a title and a description. Announced to screen readers. */
export function ErrorState({ title, description, className }: ErrorStateProps) {
  const m = useMessages(MESSAGES);

  return (
    <Empty role="alert" className={cn("border-none", className)}>
      <EmptyHeader>
        {/* Bare 24px icon, no tile: the design for every error state. */}
        <EmptyMedia
          variant="icon"
          className="text-destructive mb-0 size-6 bg-transparent [&_svg]:size-6!"
        >
          <TriangleAlert />
        </EmptyMedia>
        <EmptyTitle>{title ?? m("title")}</EmptyTitle>
        <EmptyDescription className="-mt-1">{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
