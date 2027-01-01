// Synced from reimagined @ 6cb94c6e (design-system/src/ui/form/required-note.tsx). Edit only to fix imports.
// Source: VTS, added 2026-12-11.
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { useHasRequiredFields } from "@/components/ui/form/required-fields";
import { cn } from "@/lib/utils";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("required_note", {
  required: "Required",
});

/**
 * Explains the asterisk on required fields. `FormTabs` shows it in its tab row by itself. In a
 * form without tabs, put it at the top inside a `RequiredFieldsProvider` so it only shows when
 * a field is required.
 */
export function RequiredNote({ className }: { className?: string }) {
  const m = useMessages(MESSAGES);
  const hasRequired = useHasRequiredFields();

  if (!hasRequired) return null;

  return (
    <div className={cn("-mb-4 flex justify-end", className)}>
      <p className="text-muted-foreground flex items-center gap-0.5 text-sm">
        <span aria-hidden="true" className="text-warning">
          *
        </span>
        {m("required")}
      </p>
    </div>
  );
}
