// Synced from reimagined @ 6cb94c6e (design-system/src/blocks/data-table/data-table-truncated-cell.tsx). Edit only to fix imports.
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import * as React from "react";

/** The widest a truncating column grows, in pixels, when it has no resized width. */
export const DEFAULT_TRUNCATE_MAX_WIDTH = 220;

/** `meta.truncate` on a column. `true` is one line, capped at `DEFAULT_TRUNCATE_MAX_WIDTH`. */
export type DataTableTruncate = boolean | { maxWidth?: number; lines?: 1 | 2 | 3 };

const LINE_CLAMP = { 2: "line-clamp-2", 3: "line-clamp-3" } as const;

const cut = (node: HTMLElement) =>
  node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight;

/**
 * The text that is cut off, or null if nothing is. It comes from the innermost cut elements, so
 * the avatar initials beside a clipped name stay out of the tooltip.
 */
function clippedText(el: HTMLElement) {
  const nodes = [el, ...Array.from(el.querySelectorAll<HTMLElement>("*"))].filter(cut);
  if (nodes.length === 0) return null;
  const innermost = nodes.filter((n) => !nodes.some((other) => other !== n && n.contains(other)));
  return innermost
    .map((n) => n.textContent?.trim())
    .filter(Boolean)
    .join(" ");
}

/**
 * Cuts a cell that runs too long with an ellipsis, and shows the full text in a tooltip, only
 * while something is cut off. The text stays in the DOM, so screen readers read all of it.
 *
 * With `sized` (column resizing, or a pinned column) the cap follows the column's width, from the
 * `--col-size` variable on the cell. Without it the cap is `maxWidth`.
 */
export function DataTableTruncatedCell({
  truncate,
  sized,
  children,
}: {
  truncate: true | { maxWidth?: number; lines?: 1 | 2 | 3 };
  sized: boolean;
  children: React.ReactNode;
}) {
  const { maxWidth = DEFAULT_TRUNCATE_MAX_WIDTH, lines = 1 } = truncate === true ? {} : truncate;
  const ref = React.useRef<HTMLDivElement>(null);
  const [text, setText] = React.useState<string | null>(null);

  const measure = React.useCallback(() => {
    if (ref.current) setText(clippedText(ref.current) || null);
  }, []);

  // After every render, so a change of content is re-measured; setting the same text is a no-op.
  React.useLayoutEffect(measure);

  // A resized column or window changes what is cut without a render.
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  return (
    <Tooltip disabled={!text}>
      <TooltipTrigger
        render={
          <div
            ref={ref}
            data-slot="data-table-truncated-cell"
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the trigger opens a tooltip, and is reachable by keyboard only while there is cut text to read.
            tabIndex={text ? 0 : undefined}
            style={{ "--truncate-max": `${maxWidth}px` } as React.CSSProperties}
            className={cn(
              "min-w-0",
              // 1.5rem is the cell's horizontal padding (px-3 in data-table.tsx).
              sized ? "max-w-[calc(var(--col-size)-1.5rem)]" : "max-w-(--truncate-max)",
              lines === 1 ? "truncate" : LINE_CLAMP[lines],
            )}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}
