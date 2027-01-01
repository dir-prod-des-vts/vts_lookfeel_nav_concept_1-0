// Synced from reimagined @ 6cb94c6e (design-system/src/ui/form/required-fields.tsx). Edit only to fix imports.
// Source: VTS, added 2026-12-22.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

interface RequiredFieldsValue {
  /** How many required fields are mounted in this form. */
  count: number;
  /** Counts one required field until the returned function runs. */
  register: () => () => void;
}

const RequiredFieldsContext = createContext<RequiredFieldsValue | null>(null);

/**
 * Keeps count of the required fields mounted inside it, so `RequiredNote` shows only when the
 * form has one. `FormTabs` provides it; wrap a form without tabs in it to get the same.
 */
export function RequiredFieldsProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  const value = useMemo(
    () => ({
      count,
      register: () => {
        setCount((current) => current + 1);
        return () => setCount((current) => current - 1);
      },
    }),
    [count],
  );

  return <RequiredFieldsContext value={value}>{children}</RequiredFieldsContext>;
}

/** Called by every field: reports itself while it is mounted and required. */
export function useRegisterRequired(required: boolean | undefined) {
  const context = useContext(RequiredFieldsContext);
  const register = context?.register;
  useEffect(() => (required ? register?.() : undefined), [required, register]);
}

/**
 * Whether the note should show. Outside a `RequiredFieldsProvider` nothing is counted, so it
 * always shows.
 */
export function useHasRequiredFields() {
  const context = useContext(RequiredFieldsContext);
  return context ? context.count > 0 : true;
}
