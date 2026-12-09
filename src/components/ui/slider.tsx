// Synced from reimagined @ 149b3d52 (design-system/src/ui/slider.tsx). Edit only to fix imports.
// Source: shadcn/ui "slider" (base-nova), added 2026-10-26. Modified: tracking;
// thumb's resting border/shadow, per design feedback.
import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import {
  selectedValue,
  useTrackComponentInteraction,
  type TrackingProps,
} from "@/components/analytics/interaction-tracking";
import { cn } from "@/lib/utils";

function Slider({
  trackingId,
  onValueCommitted,
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  ...props
}: SliderPrimitive.Root.Props & TrackingProps) {
  const trackComponentInteraction = useTrackComponentInteraction("Slider");
  const _values = Array.isArray(value)
    ? value
    : Array.isArray(defaultValue)
      ? defaultValue
      : [min, max];

  return (
    <SliderPrimitive.Root
      className={cn("data-horizontal:w-full data-vertical:h-full", className)}
      data-slot="slider"
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      thumbAlignment="edge"
      onValueCommitted={(committedValue, event) => {
        if (trackingId) {
          trackComponentInteraction("select", {
            trackingId,
            meta: selectedValue(committedValue),
          });
        }
        onValueCommitted?.(committedValue, event);
      }}
      {...props}
    >
      <SliderPrimitive.Control className="relative flex w-full touch-none items-center select-none data-disabled:opacity-50 data-vertical:h-full data-vertical:min-h-40 data-vertical:w-auto data-vertical:flex-col">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="bg-muted relative grow overflow-hidden rounded-full select-none data-horizontal:h-1 data-horizontal:w-full data-vertical:h-full data-vertical:w-1"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="bg-primary select-none data-horizontal:h-full data-vertical:w-full"
          />
        </SliderPrimitive.Track>
        {Array.from({ length: _values.length }, (_, index) => (
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            key={index}
            className="border-muted-foreground ring-ring/50 hover:border-ring focus-visible:border-ring active:border-ring relative block size-3 shrink-0 rounded-full border bg-white shadow-sm transition-[color,box-shadow,border-color] select-none after:absolute after:-inset-2 hover:ring-3 focus-visible:ring-3 focus-visible:outline-hidden active:ring-3 disabled:pointer-events-none disabled:opacity-50"
          />
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
