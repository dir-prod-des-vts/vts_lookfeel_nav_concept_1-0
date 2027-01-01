import * as React from "react"
import { Sparkle } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

/** An AI entry point, styled like the Ask VTS button, with the same glow and tooltip on hover as the agent buttons. Disabled with a reason while locked. */
export function AiActionButton({ label, tooltip, onClick, lockReason, variant, size, className }: { label: string; tooltip: string; onClick: () => void; lockReason?: string | null; variant?: React.ComponentProps<typeof Button>["variant"]; size?: React.ComponentProps<typeof Button>["size"]; className?: string }) {
  const [hovered, setHovered] = React.useState(false)
  const active = hovered && !lockReason
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span className="inline-flex" tabIndex={lockReason ? 0 : undefined} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} />}
      >
        <Button
          variant={variant}
          size={size}
          className={cn("relative gap-1.5 overflow-visible transition-all duration-300 active:scale-95", active && "scale-105", className)}
          disabled={Boolean(lockReason)}
          onClick={onClick}
        >
          {/* Soft outer glow that blooms behind the button on hover */}
          <span className={cn(
            "pointer-events-none absolute inset-[-5px] rounded-full bg-gradient-to-br from-primary/80 via-primary to-primary/70 opacity-0 blur-[8px] transition-opacity duration-400",
            active && "opacity-40",
          )} />
          {active && <span className="pointer-events-none absolute inset-0 rounded-[inherit] bg-primary/40 animate-sparkle-ping" />}
          <Sparkle className={cn("relative z-10 h-3.5 w-3.5 transition-transform duration-300", active && "scale-105")} />
          <span className="relative z-10">{label}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" className={lockReason ? "max-w-64" : undefined}>
        {lockReason ?? (
          <div className="flex items-center gap-1.5">
            <Sparkle className="h-3 w-3" />
            {tooltip}
          </div>
        )}
      </TooltipContent>
    </Tooltip>
  )
}
