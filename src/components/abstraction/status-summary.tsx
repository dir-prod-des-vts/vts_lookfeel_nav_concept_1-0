import * as React from "react"
import { PieChart, Pie, Cell } from "recharts"
import { CircleCheck, HelpCircle, Hourglass, Inbox, MessageSquare, PenLine, Settings } from "lucide-react"
import { cn, cardBase } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Progress } from "@/components/ui/progress"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  STATUS_LABEL, TASK_STATUS_TOOLTIP, chartTooltipCount,
  type PageView, type StatusCounts, type TaskStatus,
} from "@/data/abstraction"

// One card of six clickable status cells. Three switchable styles (vertical bars, horizontal bars, rings),
// a "{n}% completed" figure, and a tooltip per cell. Click a cell to filter the table, click again to clear.

type ChartStyle = "ring" | "bar" | "vbar"

const PIPELINE: { status: TaskStatus; icon: React.ElementType; tone: string; ring: string; bar: string; fill: string }[] = [
  { status: "submitted", icon: Inbox, tone: "bg-muted-foreground/10 text-muted-foreground", ring: "fill-muted-foreground/40", bar: "**:data-[slot=progress-indicator]:bg-muted-foreground/40", fill: "bg-muted-foreground/40" },
  { status: "work_in_progress", icon: PenLine, tone: "bg-chart-1/10 text-chart-1", ring: "fill-chart-1", bar: "**:data-[slot=progress-indicator]:bg-chart-1", fill: "bg-chart-1" },
  { status: "question_to_client", icon: HelpCircle, tone: "bg-warning/10 text-warning-text", ring: "fill-warning", bar: "**:data-[slot=progress-indicator]:bg-warning", fill: "bg-warning" },
  { status: "response_to_abg", icon: MessageSquare, tone: "bg-chart-2/10 text-chart-2", ring: "fill-chart-2", bar: "**:data-[slot=progress-indicator]:bg-chart-2", fill: "bg-chart-2" },
  { status: "approval_requested", icon: Hourglass, tone: "bg-chart-3/10 text-chart-3", ring: "fill-chart-3", bar: "**:data-[slot=progress-indicator]:bg-chart-3", fill: "bg-chart-3" },
  { status: "abstract_completed", icon: CircleCheck, tone: "bg-success/10 text-success-text", ring: "fill-success", bar: "**:data-[slot=progress-indicator]:bg-success", fill: "bg-success" },
]

// Vertical bar: the fill height follows the share, in 1/20ths. Tailwind needs whole class names, so the
// sizes are looked up here instead of being set with an inline style.
const GROW = [
  "grow-0", "grow-1", "grow-2", "grow-3", "grow-4", "grow-5", "grow-6", "grow-7", "grow-8", "grow-9", "grow-10",
  "grow-11", "grow-12", "grow-13", "grow-14", "grow-15", "grow-16", "grow-17", "grow-18", "grow-19", "grow-20",
]

function StatusColumn({ share, fill }: { share: number; fill: string }) {
  const n = Math.min(20, Math.max(share > 0 ? 1 : 0, Math.round(share * 20)))
  return (
    <span className="flex h-9 w-2 shrink-0 flex-col justify-end overflow-hidden rounded-full bg-muted" aria-hidden="true">
      <span className={cn("basis-0", GROW[20 - n])} />
      <span className={cn("basis-0 rounded-full", GROW[n], fill)} />
    </span>
  )
}

// A ring per cell: the share of all items that sit in that status.
function StatusRing({ share, ring, children }: { share: number; ring: string; children: React.ReactNode }) {
  const data = [{ name: "share", value: share }, { name: "rest", value: Math.max(0, 1 - share) }]
  return (
    <span className="relative flex size-11 shrink-0 items-center justify-center" aria-hidden="true">
      <PieChart width={44} height={44}>
        <Pie data={data} dataKey="value" innerRadius={17} outerRadius={21} startAngle={90} endAngle={-270} stroke="none" isAnimationActive={false}>
          <Cell className={share > 0 ? ring : "fill-muted"} />
          <Cell className="fill-muted" />
        </Pie>
      </PieChart>
      <span className="absolute inset-0 flex items-center justify-center">{children}</span>
    </span>
  )
}

export interface StatusSummaryProps extends Omit<React.ComponentProps<"div">, "onSelect"> {
  counts: StatusCounts
  view: PageView
  selected: TaskStatus[]
  onSelect: (status: TaskStatus) => void
}

export function StatusSummary({ counts, view, selected, onSelect, className, ...props }: StatusSummaryProps) {
  const total = PIPELINE.reduce((sum, p) => sum + (counts[p.status] ?? 0), 0)
  // Hovering a cell lights it. When one is selected the others fade.
  const [hovered, setHovered] = React.useState<TaskStatus | null>(null)
  const [chart, setChart] = React.useState<ChartStyle>("vbar")
  return (
    <div className={cn(cardBase, "flex flex-col overflow-hidden !p-0", className)} {...props}>
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <h2 className="text-xl font-semibold text-foreground">Abstraction status</h2>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">{total ? Math.round(((counts.abstract_completed ?? 0) / total) * 100) : 0}% completed</span>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="Summary display" />}>
              <Settings />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuRadioGroup value={chart} onValueChange={v => setChart(v as ChartStyle)}>
                <DropdownMenuRadioItem value="vbar">Vertical bars</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="bar">Horizontal bars</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="ring">Ring charts</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="mt-4 border-t border-border/60" />
      <div className="grid grid-cols-2 divide-border/60 sm:grid-cols-3 lg:grid-cols-6 lg:divide-x [&>button]:border-b [&>button]:border-border/60 lg:[&>button]:border-b-0">
        {PIPELINE.map(p => {
          const count = counts[p.status] ?? 0
          const on = selected.includes(p.status)
          const Icon = p.icon
          const tip = TASK_STATUS_TOOLTIP[p.status]
          return (
            <Tooltip key={p.status}>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={`${STATUS_LABEL[p.status]}, ${count}`}
                    onClick={() => onSelect(p.status)}
                    onMouseEnter={() => setHovered(p.status)}
                    onMouseLeave={() => setHovered(null)}
                    className={cn("@container flex flex-col gap-3 px-4 py-4 text-left transition-colors", (on || hovered === p.status) && "bg-muted/60", selected.length > 0 && !on && "opacity-60")}
                  />
                }
              >
                <span className="flex w-full flex-wrap items-center gap-x-3 gap-y-3">
                  <span className="order-1 flex items-center gap-3">
                    {chart === "vbar" && <StatusColumn share={total ? count / total : 0} fill={p.fill} />}
                    {chart === "ring" ? (
                      <StatusRing share={total ? count / total : 0} ring={p.ring}>
                        <Icon className={cn("h-4 w-4", count > 0 ? "text-foreground" : "text-muted-foreground")} />
                      </StatusRing>
                    ) : (
                      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", count > 0 ? p.tone : "bg-muted text-muted-foreground")}>
                        <Icon className="h-4 w-4" />
                      </span>
                    )}
                  </span>
                  <span className="order-3 w-full text-sm font-medium text-foreground @[11rem]:order-2 @[11rem]:w-auto @[11rem]:min-w-0 @[11rem]:flex-1">{STATUS_LABEL[p.status]}</span>
                  <span className="order-2 ms-auto min-w-6 text-right text-2xl font-semibold leading-none tabular-nums text-foreground @[11rem]:order-3 @[11rem]:ms-0">{count}</span>
                </span>
                {chart === "bar" && <Progress value={total ? (count / total) * 100 : 0} className={cn("gap-0 **:data-[slot=progress-track]:h-2", p.bar)} aria-label={`${STATUS_LABEL[p.status]} share`} />}
              </TooltipTrigger>
              <TooltipContent className="max-w-64">
                <div className="flex flex-col gap-0.5">
                  <p className="font-semibold">{STATUS_LABEL[p.status]} {chartTooltipCount(count, view)}</p>
                  <p>{tip}</p>
                </div>
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>
    </div>
  )
}
