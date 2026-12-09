// Synced from reimagined @ 149b3d52 (design-system/src/ui/full-screen-dialog.tsx). Edit only to fix imports.
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { ArrowLeft, X } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

/** The plain grey close "x" in a full-screen dialog's corner. */
export function CloseChip({
  label,
  onClick,
  className,
}: {
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      onClick={onClick}
      className={cn("text-muted-foreground size-7.5", className)}
    >
      <X className="size-3.5" />
    </Button>
  );
}

export function BackArrow({
  label,
  onClick,
  className,
}: {
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "text-foreground hover:text-foreground size-auto p-0 hover:bg-transparent",
        className,
      )}
    >
      <ArrowLeft className="size-4 rtl:rotate-180" />
    </Button>
  );
}

export interface FullScreenDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactElement;
  closeLabel: string;
  /** Before the title, e.g. a BackArrow. */
  leading?: ReactNode;
  title: ReactNode;
  /** After the title, e.g. a Clear action. */
  trailing?: ReactNode;
  children: ReactNode;
}

/** A mobile takeover: title row, corner close chip, and content on a card. */
export function FullScreenDialog({
  open,
  onOpenChange,
  trigger,
  closeLabel,
  leading,
  title,
  trailing,
  children,
}: FullScreenDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={trigger} />
      <DialogContent
        showCloseButton={false}
        className={cn(
          "bg-card inset-0 flex size-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 ring-0 sm:max-w-none",
          // Inside the mobile nav's dialog the entrance animation can stall
          // invisible, so skip it; the exit stays so the dialog can close.
          "data-open:fade-in-100 data-open:zoom-in-100",
        )}
      >
        <div className="flex shrink-0 items-center gap-2 px-4 py-2">
          {leading}
          <DialogTitle className="text-foreground flex-1 truncate font-sans text-base leading-6 font-semibold">
            {title}
          </DialogTitle>
          {trailing}
          <CloseChip label={closeLabel} onClick={() => onOpenChange(false)} className="shrink-0" />
        </div>

        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          <div className="flex flex-col gap-2 pt-1">{children}</div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
