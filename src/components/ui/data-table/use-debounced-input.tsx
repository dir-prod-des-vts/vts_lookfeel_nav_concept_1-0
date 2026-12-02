import * as React from "react";

/**
 * Lets a text input show what the user types straight away while it passes the value on
 * (`commit`) only once they pause for `delayMs`. `flush` commits straight away, for Enter; `set`
 * commits a value straight away, for Clear.
 *
 * The input shows the typed text only while a commit is waiting; the rest of the time it shows
 * `value`, so a controlled value the parent doesn't change stays put. With `delayMs` of 0 nothing
 * waits, and every change is committed as it happens.
 *
 * If `value` changes from outside while a commit is waiting (a restored view, Clear elsewhere),
 * the outside value wins and the waiting commit is dropped. Our own commit coming back as `value`
 * doesn't count as outside.
 */
export function useDebouncedInput(value: string, commit: (next: string) => void, delayMs: number) {
  const [pending, setPending] = React.useState<string | null>(null);
  const lastCommitted = React.useRef(value);
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  React.useEffect(() => {
    if (value === lastCommitted.current) return;
    lastCommitted.current = value;
    clearTimeout(timer.current);
    setPending(null);
  }, [value]);

  React.useEffect(() => () => clearTimeout(timer.current), []);

  function commitNow(next: string) {
    clearTimeout(timer.current);
    lastCommitted.current = next;
    setPending(null);
    commit(next);
  }

  function onChange(next: string) {
    if (delayMs <= 0) {
      commitNow(next);
      return;
    }
    setPending(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => commitNow(next), delayMs);
  }

  const draft = pending ?? value;
  return { draft, onChange, flush: () => commitNow(draft), set: commitNow };
}
