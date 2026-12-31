import { Bell, Info } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { PageBreadcrumb } from "@/components/page-breadcrumb"
import { cardBase } from "@/lib/utils"
import { useRouteParam } from "@/lib/route-state"
import { BI_DATA_LATENCY, BI_LATENCY_TOOLTIP, PORTFOLIO_ALERTS, type PortfolioAlert } from "@/lib/insights-portfolio-alerts-data"

function DataLatency() {
  const { updatedAt, hoursSinceUpdate } = BI_DATA_LATENCY
  const ago = hoursSinceUpdate >= 1 ? ` (${hoursSinceUpdate} ${hoursSinceUpdate === 1 ? "hour" : "hours"} ago)` : ""
  return (
    <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
      <span>{`Data last updated: ${updatedAt}${ago}`}</span>
      <Tooltip>
        <TooltipTrigger render={<Info className="size-3.5" aria-label="About data latency" />} />
        <TooltipContent>{BI_LATENCY_TOOLTIP}</TooltipContent>
      </Tooltip>
    </div>
  )
}

function AlertCard({ alert, onOpen }: { alert: PortfolioAlert; onOpen: (id: number) => void }) {
  return (
    <Card
      size="sm"
      role="button"
      tabIndex={0}
      className="cursor-pointer justify-center hover:bg-muted/50"
      onClick={() => onOpen(alert.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpen(alert.id)
        }
      }}
    >
      <CardContent className="flex items-center gap-2">
        <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-destructive text-primary-foreground">
          <Bell className="size-3" />
        </div>
        <h3 className="line-clamp-2 text-sm font-medium">{alert.title}</h3>
      </CardContent>
    </Card>
  )
}

export function InsightsPortfolioAlertsPage() {
  const [openParam, setOpenParam] = useRouteParam("alert")
  const open = PORTFOLIO_ALERTS.find((a) => String(a.id) === openParam) ?? null
  const setOpenId = (id: number | null) => setOpenParam(id === null ? null : String(id))

  if (open) {
    return (
      <div className="space-y-4">
        <PageBreadcrumb
          crumbs={[
            { label: "Insights" },
            { label: "Portfolio alerts", onClick: () => setOpenId(null) },
            { label: open.title },
          ]}
        />
        <DataLatency />
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{open.title}</EmptyTitle>
            <EmptyDescription>The embedded Looker alert appears here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <PageBreadcrumb crumbs={[{ label: "Insights" }, { label: "Portfolio alerts" }]} />
      <DataLatency />
      <div className={cardBase}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PORTFOLIO_ALERTS.map((a) => (
            <AlertCard key={a.id} alert={a} onOpen={setOpenId} />
          ))}
        </div>
      </div>
    </div>
  )
}
