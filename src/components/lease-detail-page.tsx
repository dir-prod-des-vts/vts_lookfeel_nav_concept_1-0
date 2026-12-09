import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ChevronDown } from "lucide-react"
import { LeaseProfile } from "@/components/lease-profile"
import type { Lease } from "@/components/leases-page"

export type LeaseStatus = "Active" | "Expiring soon" | "Expired" | "Pending"

const LEASE_STATUS_CONFIG: Record<LeaseStatus, { cls: string; dot: string }> = {
  "Active":        { cls: "text-success-text bg-success/10 border-success/20",         dot: "bg-success" },
  "Expiring soon": { cls: "text-warning-text bg-warning/10 border-warning/20",         dot: "bg-warning" },
  "Expired":       { cls: "text-muted-foreground bg-muted border-border",         dot: "bg-muted-foreground" },
  "Pending":       { cls: "text-primary bg-primary/10 border-primary/20",         dot: "bg-primary" },
}

const ALL_STATUSES: LeaseStatus[] = ["Active", "Expiring soon", "Expired", "Pending"]

export function LeaseStatusBadge({ status, onChange }: { status: LeaseStatus; onChange: (s: LeaseStatus) => void }) {
  const [open, setOpen] = React.useState(false)
  const cfg = LEASE_STATUS_CONFIG[status] ?? LEASE_STATUS_CONFIG["Active"]
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" className={cn("gap-1.5", cfg.cls)} />}>
        {status}
        <ChevronDown className="h-3 w-3 opacity-60" />
      </PopoverTrigger>
      <PopoverContent className="w-44 p-1" align="start">
        {ALL_STATUSES.map(opt => {
          const c = LEASE_STATUS_CONFIG[opt]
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

interface LeaseDetailPageProps {
  lease: Lease
}

export function LeaseDetailPage({ lease }: LeaseDetailPageProps) {
  return <LeaseProfile lease={lease} className="flex-1" />
}
