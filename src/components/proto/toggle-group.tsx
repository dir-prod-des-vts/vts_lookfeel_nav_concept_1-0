// Prototype wrapper over the synced design-system ToggleGroup. The prototype's pages use a
// single-value API (`value="x"`, `onValueChange(v: string)`, optional `type`); the design system's
// group takes Base UI's array API. Keeps that adapter out of the synced file.
import * as React from "react"
import {
  ToggleGroup as DsToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group"

type DsProps = React.ComponentProps<typeof DsToggleGroup>

type ToggleGroupProps = Omit<DsProps, "value" | "defaultValue" | "onValueChange"> & {
  type?: string
  value?: string | readonly string[]
  defaultValue?: string | readonly string[]
  onValueChange?: (value: string | string[], event?: React.MouseEvent) => void
}

function toArray(v: string | readonly string[] | undefined): readonly string[] | undefined {
  return v === undefined ? undefined : typeof v === "string" ? [v] : v
}

function ToggleGroup({ type: _type, value, defaultValue, onValueChange, ...props }: ToggleGroupProps) {
  return (
    <DsToggleGroup
      value={toArray(value) as string[] | undefined}
      defaultValue={toArray(defaultValue) as string[] | undefined}
      onValueChange={
        onValueChange ? (v) => onValueChange(v.length === 1 ? v[0] : v) : undefined
      }
      {...props}
    />
  )
}

export { ToggleGroup, ToggleGroupItem }
