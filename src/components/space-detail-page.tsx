import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ChevronDown } from "lucide-react"
import { SpaceProfile } from "@/components/space-profile"

export interface SpaceRef {
  suite: string
  floor: string
  sf: number
  status: string
  tenant?: string
  rent?: number
  expiry?: string
  condition?: string
  assetName?: string
}

export type SpaceStatus = "Available" | "Occupied" | "Unavailable" | "Vacant" | "Archived"

const SPACE_STATUS_CONFIG: Record<SpaceStatus, { cls: string; dot: string }> = {
  "Available":   { cls: "text-success-text bg-success/10 border-success/20",           dot: "bg-success" },
  "Vacant":      { cls: "text-success-text bg-success/10 border-success/20",           dot: "bg-success" },
  "Occupied":    { cls: "text-primary bg-primary/10 border-primary/20",           dot: "bg-primary" },
  "Unavailable": { cls: "text-muted-foreground bg-muted border-border",           dot: "bg-muted-foreground" },
  "Archived":    { cls: "text-muted-foreground bg-muted border-border",           dot: "bg-muted-foreground" },
}

const ALL_STATUSES: SpaceStatus[] = ["Available", "Occupied", "Unavailable", "Vacant", "Archived"]

export function SpaceStatusBadge({ status, onChange }: { status: SpaceStatus; onChange: (s: SpaceStatus) => void }) {
  const [open, setOpen] = React.useState(false)
  const cfg = SPACE_STATUS_CONFIG[status] ?? SPACE_STATUS_CONFIG["Unavailable"]
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" className={cn("gap-1.5", cfg.cls)} />}>
        {status}
        <ChevronDown className="h-3 w-3 opacity-60" />
      </PopoverTrigger>
      <PopoverContent className="w-44 p-1" align="start">
        {ALL_STATUSES.map(opt => {
          const c = SPACE_STATUS_CONFIG[opt]
          return (
            <button
              key={opt}
              onClick={() => { onChange(opt); setOpen(false) }}
              className={cn(
                "w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-muted",
                opt === status && "bg-muted"
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", c.dot)} />
              {opt}
            </button>
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

interface SpaceDetailPageProps {
  space: SpaceRef
  onBack?: () => void
  status?: SpaceStatus
  onStatusChange?: (s: SpaceStatus) => void
}

export function SpaceDetailPage({ space, status, onStatusChange }: SpaceDetailPageProps) {
  return (
    <SpaceProfile
      spaceRef={space}
      className="flex-1"
      statusControl={status && onStatusChange ? <SpaceStatusBadge status={status} onChange={onStatusChange} /> : undefined}
    />
  )
}
