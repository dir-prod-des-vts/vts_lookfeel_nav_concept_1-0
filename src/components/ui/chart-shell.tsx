// Synced from reimagined @ 6cb94c6e (design-system/src/ui/chart-shell.tsx). Edit only to fix imports.
// Source: VTS, added 2026-12-08. A frame around a Recharts chart; not from shadcn.
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ChartColumnIcon, TriangleAlertIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("chart_shell", {
  loading: "Loading chart",
  refreshing: "Refreshing chart",
  empty_title: "No data to chart",
  empty_description: "This chart has no data yet.",
  error_title: "Couldn't load this chart",
  error_description: "We couldn't get the data for this chart.",
  error_description_retry: "We couldn't get the data for this chart. You can try again.",
  retry: "Try again",
});

export type ChartShellState = "ready" | "refreshing" | "loading" | "empty" | "error";

export type ChartShellProps = Omit<ComponentProps<"section">, "children" | "aria-label"> & {
  /** Names the region for screen readers, e.g. "Net cash flow by month". */
  "aria-label": string;
  /** Defaults to `ready`. See the states below. */
  state?: ChartShellState;
  /** Series labels and colours, as `--chart-N` tokens. See `ChartConfig`. */
  config: ChartConfig;
  /** Copy for the `empty` state. It describes this chart's content, so the caller knows it best. */
  empty?: { title?: string; description?: string; action?: ReactNode };
  /** Shows a "Try again" button in the `error` state. Omit it and the button is hidden. */
  onRetry?: () => void;
  /**
   * Sizes the stage; every state follows it. The default is 16:9 with a 12rem minimum
   * (`aspect-video min-h-48`). Pass e.g. `h-72` for a fixed height, and `min-h-0` to go below
   * 12rem. `className` still goes to the section.
   */
  stageClassName?: string;
  /** Notes or a legend below the chart. Shows in every state. */
  footer?: ReactNode;
  /** The Recharts chart, e.g. a `BarChart`. The shell wraps it in `ChartContainer`. */
  children: ComponentProps<typeof ChartContainer>["children"];
};

/**
 * ChartShell is the frame around one Recharts chart: a named region, a stage that shows the right
 * view for `state`, and an optional footer. Recharts owns the chart: pass the chart as the only
 * child. There is no `type` prop, so any Recharts chart fits.
 *
 * It has no border, background, padding or header. The product area it lives in decides whether to
 * put it in a card, and what heading and controls go above it.
 *
 * STATES
 *
 * One stage holds every state at the same size, so the shell does not jump between them.
 *
 * - `ready`: the chart.
 * - `refreshing`: new data is coming. The same chart stays mounted and dims, so it keeps its
 *   hover, focus and animation state, and the region is marked busy. Use it for a refetch.
 * - `loading`: a skeleton, for the first load. The chart unmounts in every state except `ready`
 *   and `refreshing`, so it is built again, with its entry animation, when `ready` returns.
 * - `empty`: `empty` copy, naming what the chart will show.
 * - `error`: an alert, with a "Try again" button only when `onRetry` is passed.
 *
 * `state` is a single value, not derived from query flags: the block that uses the shell maps its
 * query to a state.
 *
 * BAR CHARTS
 *
 * Spread the presets from `ui/chart` (`chartBarProps`, `chartGridProps`, `chartXAxisProps`,
 * `chartYAxisProps`) onto the matching Recharts components, and set `accessibilityLayer` on the
 * chart. Format axis values with `Intl.NumberFormat` (`notation: "compact"`). Add `ReferenceLine
 * y={0}` when values can be negative. Use `ChartTooltip` with `ChartTooltipContent` (add
 * `hideIndicator` for one series), and `ChartLegend` only for two or more series.
 *
 * COLORS
 *
 * Colors come only from `config`, as tokens: `--chart-1` to `--chart-5` for series, and
 * `--chart-positive`, `--chart-negative` and `--chart-neutral` for meaning. Fill and stroke with
 * `var(--color-<key>)`, never a hex value. A color belongs to its series key, not its position. For
 * a different token in light and dark, give the config entry a `theme` instead of a `color`.
 *
 * SIZE
 *
 * The stage is 16:9 with a 12rem minimum. `stageClassName` sizes it, and `ready`, `loading`,
 * `empty` and `error` all follow it, so the height does not change between states.
 *
 * RESPONSIVE
 *
 * The shell fills the width it is given, and the chart resizes with it. It has no viewport
 * breakpoints.
 *
 * ACCESSIBILITY
 *
 * `aria-label` names the region. Tab focuses the chart, which shows a focus ring; with
 * `accessibilityLayer` the arrow keys move between points and open the tooltip. The loading view
 * sets `aria-busy` and is announced. The error view is an alert.
 */
export function ChartShell({
  state = "ready",
  config,
  empty,
  onRetry,
  footer,
  className,
  stageClassName,
  children,
  ...props
}: ChartShellProps) {
  const m = useMessages(MESSAGES);

  return (
    <section
      data-slot="chart-shell"
      data-state={state}
      aria-busy={state === "loading" || state === "refreshing" || undefined}
      className={cn("flex flex-col gap-4 text-sm", className)}
      {...props}
    >
      <div
        data-slot="chart-shell-stage"
        className={cn(
          "flex aspect-video min-h-48 w-full items-center justify-center",
          stageClassName,
        )}
      >
        {state === "ready" || state === "refreshing" ? (
          <ChartContainer
            config={config}
            className={cn(
              "aspect-auto size-full transition-opacity motion-reduce:transition-none",
              state === "refreshing" && "opacity-60",
            )}
          >
            {children}
          </ChartContainer>
        ) : null}
        {state === "refreshing" ? (
          <output data-slot="chart-shell-refreshing" className="sr-only">
            {m("refreshing")}
          </output>
        ) : null}
        {state === "loading" ? (
          <output data-slot="chart-shell-loading" className="block size-full">
            <Skeleton className="size-full rounded-lg" />
            <span className="sr-only">{m("loading")}</span>
          </output>
        ) : null}
        {state === "empty" ? (
          <Empty data-slot="chart-shell-empty" className="size-full">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ChartColumnIcon />
              </EmptyMedia>
              <EmptyTitle>{empty?.title ?? m("empty_title")}</EmptyTitle>
              <EmptyDescription>{empty?.description ?? m("empty_description")}</EmptyDescription>
            </EmptyHeader>
            {empty?.action}
          </Empty>
        ) : null}
        {state === "error" ? (
          <Alert data-slot="chart-shell-error" variant="destructive" className="max-w-md">
            <TriangleAlertIcon />
            <AlertTitle>{m("error_title")}</AlertTitle>
            <AlertDescription>
              {onRetry ? m("error_description_retry") : m("error_description")}
            </AlertDescription>
            {onRetry ? (
              <AlertAction>
                <Button variant="outline" size="xs" onClick={onRetry}>
                  {m("retry")}
                </Button>
              </AlertAction>
            ) : null}
          </Alert>
        ) : null}
      </div>

      {footer ? (
        <div
          data-slot="chart-shell-footer"
          className="text-muted-foreground flex items-center gap-2 text-sm"
        >
          {footer}
        </div>
      ) : null}
    </section>
  );
}
