// Synced from reimagined @ 149b3d52 (design-system/src/ui/collapsible.tsx). Edit only to fix imports.
// Source: shadcn/ui "collapsible" (base-nova), added 2026-10-26. Modified: tracking.
import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";
import {
  useTrackComponentInteraction,
  type TrackingProps,
} from "@/components/analytics/interaction-tracking";

function Collapsible({
  trackingId,
  onOpenChange,
  ...props
}: CollapsiblePrimitive.Root.Props & TrackingProps) {
  const trackComponentInteraction = useTrackComponentInteraction("Collapsible");

  return (
    <CollapsiblePrimitive.Root
      data-slot="collapsible"
      onOpenChange={(open, eventDetails) => {
        if (trackingId) {
          trackComponentInteraction(open ? "open" : "close", { trackingId });
        }
        onOpenChange?.(open, eventDetails);
      }}
      {...props}
    />
  );
}

function CollapsibleTrigger({ ...props }: CollapsiblePrimitive.Trigger.Props) {
  return <CollapsiblePrimitive.Trigger data-slot="collapsible-trigger" {...props} />;
}

function CollapsibleContent({ ...props }: CollapsiblePrimitive.Panel.Props) {
  return <CollapsiblePrimitive.Panel data-slot="collapsible-content" {...props} />;
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent };
