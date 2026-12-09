// Synced from reimagined @ 149b3d52 (design-system/src/ui/create-view-dialog.tsx). Edit only to fix imports.
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldTitle } from "@/components/ui/field";
import { CloseChip } from "@/components/ui/full-screen-dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { useId, useState } from "react";

const MESSAGES = defineMessages("create_view_dialog", {
  title: "Create view",
  description: "Save the applied filters as a view you can reapply later.",
  close: "Close",
  filters_applied: "Filters applied",
  name: "Saved view name",
  name_placeholder: "e.g. Pending review",
  cancel: "Cancel",
  save: "Save view",
});

export interface CreateViewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The filters the view will save. `key` must be unique; `label` may repeat across fields. */
  appliedFilters: { key: string; label: string }[];
  /** Receives the labels of the filters that weren't dismissed. */
  onSave: (name: string, filters: string[]) => void;
}

/** Names a saved view. A centered card from md up, full screen below. */
export function CreateViewDialog({
  open,
  onOpenChange,
  appliedFilters,
  onSave,
}: CreateViewDialogProps) {
  const m = useMessages(MESSAGES);
  const [name, setName] = useState("");
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const nameLabelId = useId();

  function handleOpenChange(next: boolean) {
    if (!next) {
      setName("");
      setDismissed(new Set());
    }
    onOpenChange(next);
  }

  function save() {
    const trimmed = name.trim();
    if (!trimmed) return;
    const remaining = appliedFilters.filter((f) => !dismissed.has(f.key));
    onSave(
      trimmed,
      remaining.map((f) => f.label),
    );
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "bg-card inset-0 flex size-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 ring-0 sm:max-w-none",
          // Physical left: centering with translate-x is direction-independent.
          "md:inset-auto md:top-1/2 md:left-1/2 md:h-auto md:max-h-none md:w-full md:max-w-md md:-translate-x-1/2 md:-translate-y-1/2 md:gap-4 md:rounded-xl md:border md:border-border md:bg-card md:p-4 md:shadow-md",
          "data-open:fade-in-100 data-open:zoom-in-100",
        )}
      >
        <div className="flex shrink-0 items-center gap-2 px-4 py-2 md:px-0 md:py-0">
          <DialogTitle className="text-foreground flex-1 truncate text-base leading-6 font-semibold">
            {m("title")}
          </DialogTitle>
          <CloseChip
            label={m("close")}
            onClick={() => handleOpenChange(false)}
            className="shrink-0 md:hidden"
          />
        </div>
        <DialogDescription className="sr-only">{m("description")}</DialogDescription>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4 md:flex-none md:overflow-visible md:p-0"
        >
          <div className="flex flex-col gap-4">
            {appliedFilters.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <p className="text-foreground text-sm font-medium">{m("filters_applied")}</p>
                <ul className="flex flex-wrap gap-2">
                  {appliedFilters
                    .filter((f) => !dismissed.has(f.key))
                    .map((filter) => (
                      <li key={filter.key}>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setDismissed((prev) => new Set([...prev, filter.key]))}
                          className="bg-primary/10"
                        >
                          {filter.label}
                          <X data-icon="inline-end" className="size-3" />
                        </Button>
                      </li>
                    ))}
                </ul>
              </div>
            )}

            <Field>
              <FieldTitle id={nameLabelId}>{m("name")}</FieldTitle>
              <Input
                aria-labelledby={nameLabelId}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={m("name_placeholder")}
                className="text-sm"
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2">
            <DialogClose render={<Button type="button" variant="ghost" />}>
              {m("cancel")}
            </DialogClose>
            <Button type="submit" disabled={!name.trim()}>
              {m("save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
