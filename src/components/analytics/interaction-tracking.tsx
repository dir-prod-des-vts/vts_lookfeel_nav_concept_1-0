// Synced from reimagined @ 149b3d52 (design-system/src/analytics/interaction-tracking.tsx). Edit only to fix imports.
import { createContext, useCallback, useContext } from "react";

export type TrackingId = string;

export type InteractionAction = "click" | "open" | "close" | "select" | "toggle" | "sort";

export type InteractionMeta = Record<string, string | number | boolean | null>;

export type Interaction = {
  component: string;
  action: InteractionAction;
  trackingId: TrackingId;
  meta?: InteractionMeta;
};

export type TrackingProps = {
  trackingId?: TrackingId;
};

const InteractionContext = createContext<(interaction: Interaction) => void>(() => {});

export const InteractionTrackingProvider = InteractionContext.Provider;

export function useTrackComponentInteraction(component: string) {
  const onInteraction = useContext(InteractionContext);

  return useCallback(
    (action: InteractionAction, extra: { trackingId: TrackingId; meta?: InteractionMeta }) =>
      onInteraction({ component, action, ...extra }),
    [onInteraction, component],
  );
}

/**
 * The `value` meta for a component that reports what was chosen.
 *
 * Only plain values are reported: a string, number or boolean, or a list of
 * them joined by commas. A cleared selection (`null`) or an object item has no
 * plain form, so it reports `null` rather than "null" or "[object Object]".
 */
export function selectedValue(value: unknown): InteractionMeta {
  return { value: toMetaValue(value) };
}

function isPlain(value: unknown): value is string | number | boolean {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

function toMetaValue(value: unknown): string | null {
  if (isPlain(value)) return String(value);
  if (Array.isArray(value) && value.every(isPlain)) return value.join(",");
  return null;
}
