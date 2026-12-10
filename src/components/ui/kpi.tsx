// Synced from reimagined @ 149b3d52 (design-system/src/ui/kpi.tsx). Edit only to fix imports.
// Source: VTS, added 2026-11-18. Modified: kpi-label uses the prototype eyebrow style (uppercase, tracked) to match card eyebrows.
// KPIs: one figure, a ruled strip of them, and a set of them that filters.
//
// `Kpi` is a single figure: a label, a value and optional context, including a breakdown.
// On its own it is a plain stack with no frame, so it sits anywhere. `KpiGroup` lays KPIs out as a
// ruled strip and styles them through child selectors, so a KPI never needs to know where it
// sits. `KpiFilter` is the same figures as a single-select toggle group of outlined tiles.
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { KpiBreakdown, type KpiBreakdownData } from "@/components/ui/kpi-breakdown";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { InfoIcon } from "lucide-react";
import { Children, type ComponentProps, type ReactNode } from "react";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("kpi", {
  more_info: "More information",
  loading: "Loading",
  no_data: "No data",
});

// Columns step up with the width of the nearest `@container` (each group wraps itself in one), so
// a group reflows by its own width, not the screen's: one column, then two from 18rem, three from
// 28rem and four from 36rem, which keeps every column at least 9rem wide. A group never uses more
// columns than it has KPIs, so a short group still fills its width, and five or six KPIs use three
// columns so wrapped rows come out even (3 + 2, 3 + 3) rather than leaving one KPI alone. Full
// class names, so Tailwind can find them.
const COLUMNS = {
  1: "grid grid-cols-1",
  2: "grid grid-cols-1 @2xs:grid-cols-2",
  3: "grid grid-cols-1 @2xs:grid-cols-2 @md:grid-cols-3",
  4: "grid grid-cols-1 @2xs:grid-cols-2 @md:grid-cols-3 @xl:grid-cols-4",
  // Skips three columns, so a multiple of four KPIs never wraps as 3 + 1: 2 × 2, then 4 across.
  even: "grid grid-cols-1 @2xs:grid-cols-2 @xl:grid-cols-4",
} as const;

function columns(count: number) {
  if (count <= 1) return COLUMNS[1];
  if (count === 2) return COLUMNS[2];
  if (count === 3 || count === 5 || count === 6) return COLUMNS[3];
  if (count % 4 === 0) return COLUMNS.even;
  return COLUMNS[4];
}

const valueVariants = cva("text-xl font-semibold tracking-tight tabular-nums", {
  variants: {
    tone: {
      default: "text-foreground",
      primary: "text-primary",
      success: "text-success",
      destructive: "text-destructive",
    },
  },
  defaultVariants: { tone: "default" },
});

type KpiContentProps = VariantProps<typeof valueVariants> & {
  label: string;
  /** Leave empty when there is no value yet. It renders a muted dash. */
  value?: ReactNode;
  /** A line under the value. Pass an empty string while loading to reserve the line. */
  subtext?: string;
};

export type KpiProps = Omit<ComponentProps<"div">, "children"> &
  KpiContentProps & {
    /** Tooltip content, shown from an info button beside the label. */
    info?: ReactNode;
    /** Turns the subtext into a link to this URL. */
    subtextHref?: string;
    /**
     * A popover table that explains the value. The value becomes the trigger, with a chevron. A
     * blank value has nothing to press, so it shows no breakdown.
     */
    breakdown?: KpiBreakdownData;
    /** Shows a skeleton in place of the value and subtext. */
    loading?: boolean;
  };

export function Kpi({
  label,
  value,
  tone,
  subtext,
  subtextHref,
  info,
  breakdown,
  loading = false,
  className,
  ...props
}: KpiProps) {
  const m = useMessages(MESSAGES);
  return (
    <div
      data-slot="kpi"
      className={cn("flex min-w-0 flex-col text-start *:not-first:mt-1", className)}
      {...props}
    >
      <KpiContent
        label={info ? <LabelWithInfo label={label} info={info} /> : label}
        value={
          breakdown && !isBlank(value) ? (
            <KpiBreakdown {...breakdown} label={label} value={value} />
          ) : (
            value
          )
        }
        tone={tone}
        subtext={
          subtextHref && subtext ? (
            <a
              href={subtextHref}
              className={cn(
                buttonVariants({ variant: "link", size: "sm" }),
                // `relative z-10` keeps it above a filter tile's toggle.
                "relative z-10 h-auto p-0 text-xs",
              )}
            >
              {subtext}
            </a>
          ) : (
            subtext
          )
        }
        loading={loading}
      />
      {/* Absolutely positioned, so it takes no row in a strip. */}
      {loading ? <span className="sr-only">{m("loading")}</span> : null}
    </div>
  );
}

// The label, value and subtext rows. While loading, a skeleton takes the place of the value and
// subtext rows instead of sitting inside them.
function KpiContent({
  label,
  value,
  tone,
  subtext,
  loading = false,
}: Omit<KpiContentProps, "label" | "subtext"> & {
  label: ReactNode;
  subtext?: ReactNode;
  loading?: boolean;
}) {
  return (
    <>
      <span
        data-slot="kpi-label"
        className="eyebrow text-muted-foreground flex min-h-6 items-center gap-1 text-xs"
      >
        {label}
      </span>
      {loading ? (
        <Skeleton className="h-7 w-24" />
      ) : (
        <span data-slot="kpi-value" className={valueVariants({ tone })}>
          <ValueContent value={value} />
        </span>
      )}
      {subtext !== undefined && loading ? <Skeleton className="h-4 w-16" /> : null}
      {subtext !== undefined && !loading ? (
        <span data-slot="kpi-subtext" className="text-muted-foreground text-xs tabular-nums">
          {subtext}
        </span>
      ) : null}
    </>
  );
}

// A blank value renders a muted dash, read as "No data" by screen readers.
function isBlank(value: ReactNode) {
  return value === undefined || value === null || value === "";
}

function ValueContent({ value }: { value: ReactNode }) {
  const m = useMessages(MESSAGES);
  if (isBlank(value)) {
    return (
      <>
        <span aria-hidden="true" className="text-muted-foreground">
          —
        </span>
        <span className="sr-only">{m("no_data")}</span>
      </>
    );
  }

  return value;
}

// The label with an info button beside it. The button is the icon's own size, so the label's
// `gap-1` puts 4px between the label and the icon; a larger, invisible hit area (`after:`) keeps it
// easy to press.
function LabelWithInfo({ label, info }: { label: string; info: ReactNode }) {
  const m = useMessages(MESSAGES);
  return (
    <>
      <span>{label}</span>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={m("more_info")}
              // `z-10` keeps it above a filter tile's toggle.
              className="text-muted-foreground relative z-10 size-3 rounded-sm after:absolute after:-inset-1.5"
            />
          }
        >
          <InfoIcon />
        </TooltipTrigger>
        <TooltipContent className="max-w-60">{info}</TooltipContent>
      </Tooltip>
    </>
  );
}

// The strip's styles, set on each `Kpi` by the group (`*:data-[slot=kpi]:`), so a KPI never needs
// to know where it sits.
// Each KPI spans three rows (label, value, subtext) through a subgrid, so the rows line up across
// a wrapped strip.
const STRIP_ROWS =
  "*:data-[slot=kpi]:row-span-3 *:data-[slot=kpi]:grid *:data-[slot=kpi]:grid-rows-subgrid";
// The rules. The group clips anything outside it, so rules show only between KPIs, never on the
// outer edge:
// - Vertical: each KPI draws a rule on its start edge and is pulled 1px over it.
// - Horizontal: each KPI draws a line just above itself from its start edge to past the group's
//   end, so the first KPI of a wrapped row draws one divider across the whole group, however many
//   KPIs that row holds. The top row's lines sit outside the group and are clipped.
const STRIP_RULES =
  "overflow-hidden *:data-[slot=kpi]:relative *:data-[slot=kpi]:-ms-px *:data-[slot=kpi]:border-s *:data-[slot=kpi]:before:absolute *:data-[slot=kpi]:before:-top-px *:data-[slot=kpi]:before:start-0 *:data-[slot=kpi]:before:h-px *:data-[slot=kpi]:before:w-screen *:data-[slot=kpi]:before:bg-border";
const STRIP_PADDING = "*:data-[slot=kpi]:px-4 *:data-[slot=kpi]:py-3";

export type KpiGroupProps = Omit<ComponentProps<"div">, "role"> & {
  /** Sets `aria-busy` while the KPIs inside are loading. */
  loading?: boolean;
};

/**
 * Lays out `Kpi`s as a ruled strip whose column count steps up with its own width, up to the
 * number of KPIs it holds.
 *
 * The group styles its direct children marked `data-slot="kpi"`, which every `Kpi` is. Put each
 * `Kpi` directly inside the group: a `Kpi` wrapped in another element loses the strip styling.
 */
export function KpiGroup({ loading = false, className, children, ...props }: KpiGroupProps) {
  return (
    // The wrapper is the size container that the column classes measure.
    <div className="@container">
      <div
        {...props}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- `<fieldset>` brings its own box and sizing, which breaks the grid and subgrid rows this group lays out.
        role="group"
        aria-busy={loading || undefined}
        data-slot="kpi-group"
        className={cn(
          // `toArray` skips null and false, so conditionally rendered KPIs count correctly.
          columns(Children.toArray(children).length),
          STRIP_ROWS,
          STRIP_RULES,
          STRIP_PADDING,
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export type KpiFilterItem = Pick<
  KpiProps,
  "label" | "value" | "tone" | "subtext" | "subtextHref" | "info"
> & {
  id: string;
  /** Disables the tile, e.g. when there is nothing to filter by. */
  disabled?: boolean;
};

export interface KpiFilterProps {
  "aria-label": string;
  items: KpiFilterItem[];
  /** The id of the selected tile, or `null` when none is. */
  selectedId?: string | null;
  /** Called with the id to select, or `null` when the selected tile is pressed again. */
  onSelectionChange: (id: string | null) => void;
  /** Shows skeletons in every tile, disables them and marks the group busy. */
  loading?: boolean;
  className?: string;
}

// A tile is an outlined `Kpi` with its toggle stretched over it, rather than a `Kpi` inside a
// button: a button can't hold the info button or the subtext link, so those sit above the toggle
// and stay separately pressable. The tile reads its states from the toggle inside it.
const FILTER_TILE =
  "relative min-w-0 rounded-lg border p-4 text-card-foreground transition-colors hover:bg-accent has-aria-pressed:border-primary has-aria-pressed:bg-accent/50 has-disabled:opacity-50";
// The toggle covers the whole tile and draws only the focus ring; the tile draws the rest.
const FILTER_TOGGLE =
  "absolute inset-0 h-auto min-w-0 cursor-pointer rounded-lg bg-transparent p-0 hover:bg-transparent aria-pressed:bg-transparent disabled:opacity-100";

/**
 * KPIs that filter: a single-select toggle group, so arrow keys move between tiles and the group
 * is one tab stop. A tile's info button and subtext link are separate tab stops.
 */
export function KpiFilter({
  items,
  selectedId = null,
  onSelectionChange,
  loading = false,
  className,
  ...props
}: KpiFilterProps) {
  return (
    // The wrapper is the size container that the column classes measure. `gap-3` replaces the
    // toggle group's own spacing.
    <div className="@container">
      <ToggleGroup
        {...props}
        data-slot="kpi-filter"
        disabled={loading}
        aria-busy={loading || undefined}
        value={selectedId === null ? [] : [selectedId]}
        onValueChange={(value) => onSelectionChange(value[0] ?? null)}
        className={cn(columns(items.length), "w-full items-stretch gap-3", className)}
      >
        {items.map(({ id, disabled, ...item }) => (
          <div key={id} data-slot="kpi-filter-tile" className={FILTER_TILE}>
            <Kpi {...item} loading={loading} />
            <ToggleGroupItem value={id} disabled={disabled} className={FILTER_TOGGLE}>
              {/* The toggle's name: the label, then the value when there is one. */}
              <span className="sr-only">
                {item.label}
                {isBlank(item.value) ? null : <>, {item.value}</>}
              </span>
            </ToggleGroupItem>
          </div>
        ))}
      </ToggleGroup>
    </div>
  );
}
