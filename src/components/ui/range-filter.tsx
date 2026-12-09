// Synced from reimagined @ 149b3d52 (design-system/src/ui/range-filter.tsx). Edit only to fix imports.
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { Field, FieldTitle } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Slider } from "@/components/ui/slider";
import { useId, useState } from "react";

const MESSAGES = defineMessages("range_filter", { minimum: "Minimum", maximum: "Maximum" });

export interface RangeFilterProps {
  min: number;
  max: number;
  step?: number;
  /** Relative bucket counts across [min, max], drawn above the slider. */
  histogram?: number[];
  /** Fixed prefix on the min/max inputs, e.g. "$". */
  unit?: string;
  value: [number, number];
  /** Fires on slider release or a typed bound's commit, not while dragging. */
  onValueCommit: (value: [number, number]) => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Plain SVG bars that stretch to the container width. */
function RangeHistogram({ counts }: { counts: number[] }) {
  const max = Math.max(...counts, 1);
  const barWidth = 100 / counts.length;
  // Baseline gets its own slice so it stays visible under empty buckets.
  const baselineY = 38;
  return (
    <svg
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="text-primary h-10 w-full"
    >
      {counts.map((count, index) => (
        <rect
          // oxlint-disable-next-line react/no-array-index-key -- `counts` is a fixed, non-reorderable set of histogram buckets.
          key={index}
          x={index * barWidth + barWidth * 0.15}
          y={baselineY - (count / max) * 34}
          width={barWidth * 0.7}
          height={(count / max) * 34}
          rx={1}
          fill="currentColor"
        />
      ))}
      <rect x={0} y={baselineY} width={100} height={1.5} fill="currentColor" />
    </svg>
  );
}

/** A histogram, a two-thumb slider, and typed min/max bounds. */
export function RangeFilter({
  min,
  max,
  step = 1,
  histogram,
  unit,
  value,
  onValueCommit,
}: RangeFilterProps) {
  const m = useMessages(MESSAGES);
  const [lo, hi] = value;
  const minLabelId = useId();
  const maxLabelId = useId();

  // Drag position stays local so only the commit re-renders the parent.
  // Resync during render, not in an effect, to avoid a one-frame stale thumb.
  const [live, setLive] = useState<[number, number]>([lo, hi]);
  const [synced, setSynced] = useState<[number, number]>([lo, hi]);
  if (synced[0] !== lo || synced[1] !== hi) {
    setSynced([lo, hi]);
    setLive([lo, hi]);
  }

  // Write the clamped value back into the input: a clamp that lands on the
  // current bound doesn't change `live`, so the keyed remount wouldn't fire.
  function commit(input: HTMLInputElement, bound: "min" | "max") {
    // An emptied input keeps its current bound; `Number("")` would read as 0.
    const parsed = input.value.trim() === "" ? Number.NaN : Number(input.value);
    const fallback = bound === "min" ? lo : hi;
    const clamped = Number.isFinite(parsed)
      ? bound === "min"
        ? clamp(parsed, min, hi)
        : clamp(parsed, lo, max)
      : fallback;
    input.value = String(clamped);
    onValueCommit(bound === "min" ? [clamped, hi] : [lo, clamped]);
  }

  const bounds = [
    { bound: "min", labelId: minLabelId, label: m("minimum"), current: live[0] },
    { bound: "max", labelId: maxLabelId, label: m("maximum"), current: live[1] },
  ] as const;

  return (
    <div className="flex w-full flex-col gap-3 p-3">
      {histogram && <RangeHistogram counts={histogram} />}
      <Slider
        min={min}
        max={max}
        step={step}
        value={live}
        onValueChange={(next) => setLive(next as [number, number])}
        onValueCommitted={(next) => onValueCommit(next as [number, number])}
      />
      <div className="flex items-center gap-2">
        {bounds.map(({ bound, labelId, label, current }) => (
          <Field key={bound}>
            <FieldTitle id={labelId} className="text-muted-foreground text-xs font-normal">
              {label}
            </FieldTitle>
            {/* Uncontrolled, keyed on the live position so a drag resets it. */}
            <InputGroup key={current}>
              {unit && <InputGroupAddon>{unit}</InputGroupAddon>}
              <InputGroupInput
                aria-labelledby={labelId}
                type="number"
                defaultValue={current}
                min={bound === "min" ? min : lo}
                max={bound === "min" ? hi : max}
                step={step}
                onBlur={(event) => commit(event.target, bound)}
                onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
              />
            </InputGroup>
          </Field>
        ))}
      </div>
    </div>
  );
}
