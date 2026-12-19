import * as React from "react"
import { toast } from "sonner"
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts"
import { cn, cardBase } from "@/lib/utils"
import { ASSET_DETAILS } from "@/App"
import { Badge, type BadgeTone } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig,
} from "@/components/ui/chart"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { PageBreadcrumb } from "@/components/page-breadcrumb"
import {
  Building2, ChevronDown, ChevronUp, Download, ExternalLink, Link2, Pencil, Share2, Trash2, Upload, X,
} from "lucide-react"
import {
  getBuilding, getContact, listingsForBuilding,
  type MarketChannel, type MarketChannelStatus,
} from "@/lib/market-data"
import {
  AMENITY_GROUPS, ANALYTICS_RANGES, NEIGHBORHOOD_OPTIONS, NOTABLE_TENANT_OPTIONS, PROFILE_VIDEOS, TOUR_DOMAINS, TOUR_URL,
  getAnalyticsSeries, getProfileDetails, type AnalyticsRange,
} from "@/lib/market-building-profile-data"

// Market building profile: header, Analytics tab, Automated marketing tab and the Edit building sheet.

type ChartView = "engagement" | "channels"
type EditSection = "media" | "general" | "amenities" | "certification" | "demographics" | "contacts"

const CHANNEL_LABEL: Record<MarketChannel, string> = {
  marketplace: "VTS Marketplace",
  brochure: "Brochure",
  website: "Portfolio website",
  microsite: "Microsite",
}
const CHANNEL_ORDER: MarketChannel[] = ["marketplace", "brochure", "website", "microsite"]
const PUBLISH_LABEL: Record<MarketChannel, string> = { marketplace: "marketplace", brochure: "brochure", website: "website", microsite: "marketplace" }
const TOAST_LABEL: Record<MarketChannel, string> = { marketplace: "VTS Marketplace", brochure: "Brochure", website: "Portfolio website", microsite: "Microsite" }

const STATUS_TONE: Record<MarketChannelStatus, BadgeTone> = {
  live: "success",
  onboarding: "warning",
  ready_for_approval: "info",
  inactive: "neutral",
}
const STATUS_LABEL: Record<MarketChannelStatus, string> = {
  live: "Live",
  onboarding: "Onboarding",
  ready_for_approval: "Ready for approval",
  inactive: "Not enabled",
}

const ENGAGEMENT_CONFIG = {
  views: { label: "Building page views", color: "var(--chart-1)" },
  tourViews: { label: "Virtual tour views", color: "var(--chart-2)" },
  saves: { label: "Saves", color: "var(--chart-3)" },
  teamShares: { label: "Leasing team shares", color: "var(--chart-4)" },
} satisfies ChartConfig

const CHANNEL_CONFIG = {
  organic: { label: "Organic", color: "var(--chart-1)" },
  teamShares: { label: "Leasing team shares", color: "var(--chart-2)" },
  website: { label: "Website", color: "var(--chart-3)" },
  microsite: { label: "Microsite", color: "var(--chart-4)" },
  brochure: { label: "Brochure", color: "var(--chart-5)" },
  email: { label: "Email", color: "var(--success)" },
  floorPlan: { label: "Floor plan", color: "var(--warning)" },
  social: { label: "Social", color: "var(--fuchsia)" },
  agentsSociety: { label: "Agents Society", color: "var(--declined)" },
  ads: { label: "Ads", color: "var(--destructive)" },
  other: { label: "Other", color: "var(--muted-foreground)" },
} satisfies ChartConfig

const CHART_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 }
const BAR_RADIUS: [number, number, number, number] = [4, 4, 0, 0]
const X_LABEL = { value: "Week beginning", position: "insideBottom", offset: -4 } as const
const Y_LABEL_ENGAGEMENT = { value: "Engagements", angle: -90, position: "insideLeft" } as const
const Y_LABEL_VIEWS = { value: "Page views", angle: -90, position: "insideLeft" } as const

// ── Page ──────────────────────────────────────────────────────────────────────

export function MarketBuildingProfilePage({ buildingId, onBack, onOpenListing }: {
  buildingId: string
  onBack: () => void
  onOpenListing: (id: string) => void
}) {
  const building = getBuilding(buildingId)
  const details = getProfileDetails(buildingId)
  const [statuses, setStatuses] = React.useState(building?.channels)
  const [tab, setTab] = React.useState<"analytics" | "channels">(building?.channels.marketplace === "live" ? "analytics" : "channels")
  const [editOpen, setEditOpen] = React.useState(false)
  const [trackingOpen, setTrackingOpen] = React.useState(false)

  if (!building || !details || !statuses) {
    return (
      <div className="flex flex-col gap-4">
        <Empty>
          <EmptyHeader>
            <EmptyTitle>Building not found</EmptyTitle>
            <EmptyDescription>This building is not available in Market.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent><Button variant="outline" onClick={onBack}>Back to buildings</Button></EmptyContent>
        </Empty>
      </div>
    )
  }

  const image = ASSET_DETAILS[building.id]?.image
  const onMarket = listingsForBuilding(building.id).filter(l => l.status === "on_market")
  const marketplaceLive = statuses.marketplace === "live"
  const subtitle = [`${details.locality}, ${details.region}`, details.neighborhood].filter(Boolean).join(" | ")

  const publish = (channel: MarketChannel) => {
    setStatuses(prev => (prev ? { ...prev, [channel]: "live" } : prev))
    toast(`Success! Your building is live on VTS ${TOAST_LABEL[channel]}!`)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumb crumbs={[{ label: "Buildings", onClick: onBack }, { label: building.name }]} />

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar className="size-16 rounded-xl after:rounded-xl">
            {image && <AvatarImage src={image} alt="" className="rounded-xl" />}
            <AvatarFallback className="rounded-xl"><Building2 className="size-6 text-muted-foreground" /></AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold text-foreground">{building.name}</h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
              <Button
                variant="link"
                size="sm"
                disabled={onMarket.length === 0}
                onClick={() => onMarket[0] && onOpenListing(onMarket[0].id)}
              >
                {onMarket.length} available {onMarket.length === 1 ? "listing" : "listings"}
              </Button>
              <Separator orientation="vertical" className="h-4" />
              <StatusIcons statuses={statuses} />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" />
            Edit building
          </Button>
          {marketplaceLive ? (
            <DropdownMenu>
              <DropdownMenuTrigger className={buttonVariants({ variant: "default" })}>
                <Share2 className="h-3.5 w-3.5" />
                Share
                <ChevronDown className="h-3.5 w-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuItem className="items-start gap-2" onClick={() => setTrackingOpen(true)}>
                  <Link2 className="mt-0.5 h-3.5 w-3.5" />
                  <span className="flex flex-col">
                    <span>Channel-tracking link</span>
                    <span className="text-xs text-muted-foreground">Link to buildings or content in your marketing channels and track channel performance.</span>
                  </span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Tooltip>
              <TooltipTrigger render={<span tabIndex={0} />}>
                <Button disabled><Share2 className="h-3.5 w-3.5" />Share</Button>
              </TooltipTrigger>
              <TooltipContent side="top" align="start">Publish this building on Marketplace to share.</TooltipContent>
            </Tooltip>
          )}
        </div>
      </header>

      <Tabs value={tab} onValueChange={v => setTab(v as "analytics" | "channels")}>
        <TabsList variant="line" className="justify-start">
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="channels">Automated marketing</TabsTrigger>
        </TabsList>
        <TabsContent value="analytics">
          <AnalyticsTab buildingId={building.id} />
        </TabsContent>
        <TabsContent value="channels">
          <ChannelsTab buildingName={building.name} image={image} statuses={statuses} onPublish={publish} canEdit />
        </TabsContent>
      </Tabs>

      <EditBuildingSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        buildingId={building.id}
        buildingName={building.name}
        image={image}
        micrositeStatus={statuses.microsite}
      />
      <TrackingLinksDialog open={trackingOpen} onOpenChange={setTrackingOpen} buildingName={building.name} />
    </div>
  )
}

// ── Header status icons ───────────────────────────────────────────────────────

function StatusIcons({ statuses }: { statuses: Record<MarketChannel, MarketChannelStatus> }) {
  const shown = CHANNEL_ORDER.filter(c => statuses[c] !== "inactive")
  if (shown.length === 0) return <span className="text-muted-foreground">No channels enabled</span>
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {shown.map(c => (
        <Tooltip key={c}>
          <TooltipTrigger render={<span tabIndex={0} />}>
            <Badge variant={statuses[c] === "live" ? "success" : "warning"}>{CHANNEL_LABEL[c]}</Badge>
          </TooltipTrigger>
          <TooltipContent>{CHANNEL_LABEL[c]}: {STATUS_LABEL[statuses[c]].toLowerCase()}</TooltipContent>
        </Tooltip>
      ))}
    </span>
  )
}

// ── Analytics tab ─────────────────────────────────────────────────────────────

function AnalyticsTab({ buildingId }: { buildingId: string }) {
  const [range, setRange] = React.useState<AnalyticsRange>("13w")
  const [view, setView] = React.useState<ChartView>("engagement")
  const data = React.useMemo(() => getAnalyticsSeries(buildingId, range), [buildingId, range])
  const weekly = range === "13w" || range === "26w"

  const engagementData = React.useMemo(() => data.map(p => ({ label: p.label, ...p.engagement })), [data])
  const channelData = React.useMemo(() => data.map(p => ({ label: p.label, ...p.channels })), [data])
  const tickInterval = data.length < 20 ? 0 : data.length < 30 ? 1 : 2

  return (
    <section className={cn(cardBase, "flex flex-col gap-4")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-xl font-semibold text-foreground">Building page engagement over time</h2>
        <Select items={ANALYTICS_RANGES} value={range} onValueChange={v => v && setRange(v as AnalyticsRange)}>
          <SelectTrigger className="w-44" aria-label="Time range"><SelectValue /></SelectTrigger>
          <SelectContent>{ANALYTICS_RANGES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      <ToggleGroup type="single" value={view} aria-label="Chart view"
        onValueChange={v => { if (v === "engagement" || v === "channels") setView(v) }}
        className={cn(FILTER_TAB_GROUP_CLS, "self-start")}>
        <ToggleGroupItem value="engagement" size="sm" className={FILTER_TAB_ITEM_CLS}>Engagement types</ToggleGroupItem>
        <ToggleGroupItem value="channels" size="sm" className={FILTER_TAB_ITEM_CLS}>Channels</ToggleGroupItem>
      </ToggleGroup>

      {view === "engagement" ? (
        <ChartContainer config={ENGAGEMENT_CONFIG} className="aspect-auto h-80 w-full">
          <ComposedChart data={engagementData} margin={CHART_MARGIN}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" interval={tickInterval} tickLine={false} axisLine={false} tickMargin={6} height={weekly ? 40 : 30} label={weekly ? X_LABEL : undefined} />
            <YAxis width={56} tickLine={false} axisLine={false} allowDecimals={false} label={Y_LABEL_ENGAGEMENT} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="views" stackId="a" fill="var(--color-views)" maxBarSize={36} />
            <Bar dataKey="tourViews" stackId="a" fill="var(--color-tourViews)" maxBarSize={36} />
            <Bar dataKey="saves" stackId="a" fill="var(--color-saves)" radius={BAR_RADIUS} maxBarSize={36} />
            <Line dataKey="teamShares" type="monotone" stroke="var(--color-teamShares)" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ChartContainer>
      ) : (
        <ChartContainer config={CHANNEL_CONFIG} className="aspect-auto h-80 w-full">
          <BarChart data={channelData} margin={CHART_MARGIN}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" interval={tickInterval} tickLine={false} axisLine={false} tickMargin={6} height={weekly ? 40 : 30} label={weekly ? X_LABEL : undefined} />
            <YAxis width={56} tickLine={false} axisLine={false} allowDecimals={false} label={Y_LABEL_VIEWS} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            {(Object.keys(CHANNEL_CONFIG) as (keyof typeof CHANNEL_CONFIG)[]).map(k => (
              <Bar key={k} dataKey={k} stackId="a" fill={`var(--color-${k})`} maxBarSize={36} />
            ))}
          </BarChart>
        </ChartContainer>
      )}
    </section>
  )
}

// ── Automated marketing tab ───────────────────────────────────────────────────

const ONBOARDING_BODY = (channel: string) => `Our team is working on providing a preview for your ${channel}.`

const UPSELL: Record<Exclude<MarketChannel, "marketplace">, { title: string; subhead: string; bullets: string[] }> = {
  website: {
    title: "Unlock the power of website automation",
    subhead: "VTS Market now enables you to power your website with VTS content and data while maintaining your brand's identity.",
    bullets: ["Easily connect your website directly to VTS", "Make real time building and listing updates to your website via VTS", "Maintain your unique brand design"],
  },
  brochure: {
    title: "Unlock the power of brochure automation",
    subhead: "VTS Market now enables you to power your brochure with VTS content and data while maintaining your brand's identity.",
    bullets: ["Automate brochure creation with VTS", "Keep brochure up-to-date with latest content and availabilities", "Sync your brochure across different channels"],
  },
  microsite: {
    title: "Unlock the power of microsite automation",
    subhead: "VTS Market now enables you to power your microsite with VTS content and data while maintaining your brand's identity.",
    bullets: ["Easily connect your microsite directly to VTS", "Make real time building and listing updates to your microsite via VTS", "Maintain your unique brand design"],
  },
}

function statusMessage(channel: MarketChannel, status: MarketChannelStatus, marketplace: MarketChannelStatus): string {
  const marketplaceLive = marketplace === "live"
  switch (channel) {
    case "marketplace":
      if (status === "live") return "This building is live on VTS Marketplace"
      if (status === "ready_for_approval") return "This building has not been published to VTS Marketplace yet"
      return "Your VTS Marketplace preview will be available soon."
    case "brochure":
      if (status === "live") return "This building is live as a brochure."
      if (status === "ready_for_approval") return "This building has not been published as a brochure."
      return "Your brochure preview will be available soon."
    case "website":
      if (status === "live") return "This building is live on your portfolio website."
      if (status === "ready_for_approval") return marketplaceLive ? "This building has not been published to your company portfolio website yet." : "To publish portfolio website you must first publish VTS Marketplace."
      return "Your portfolio website preview will be available soon."
    case "microsite":
      if (status === "live") return "This building is live as a building microsite."
      if (status === "ready_for_approval") return marketplaceLive ? "This building microsite has not been published." : "To publish microsite you must first publish VTS Marketplace."
      return "Your microsite preview will be available soon."
  }
}

function ChannelsTab({ buildingName, image, statuses, onPublish, canEdit }: {
  buildingName: string
  image?: string
  statuses: Record<MarketChannel, MarketChannelStatus>
  onPublish: (channel: MarketChannel) => void
  canEdit: boolean
}) {
  const live = CHANNEL_ORDER.filter(c => statuses[c] === "live")
  const pending = CHANNEL_ORDER.filter(c => statuses[c] === "onboarding" || statuses[c] === "ready_for_approval")
  const disabled = CHANNEL_ORDER.filter(c => statuses[c] === "inactive")
  const [selected, setSelected] = React.useState<MarketChannel>(live[0] ?? pending[0] ?? "marketplace")
  const [confirm, setConfirm] = React.useState(false)
  const status = statuses[selected]
  const marketplace = statuses.marketplace

  const canPublish = canEdit && status === "ready_for_approval" && (selected === "marketplace" || marketplace === "live")
  const hasLink = selected === "marketplace" ? status === "live" || status === "ready_for_approval" : status === "live" || status === "ready_for_approval"

  const groups: { title: string; channels: MarketChannel[] }[] = [
    { title: "Live", channels: live },
    { title: "Pending", channels: pending },
    { title: "Not enabled", channels: disabled },
  ]

  return (
    <div className="grid gap-4 lg:grid-cols-4">
      <nav aria-label="Channels" className={cn(cardBase, "flex flex-col gap-4 self-start")}>
        {groups.filter(g => g.channels.length > 0).map(g => (
          <div key={g.title} className="flex flex-col gap-1">
            <h3 className="px-2 text-xs font-medium text-muted-foreground">{g.title}</h3>
            {g.channels.map(c => (
              <Button
                key={c}
                variant={selected === c ? "secondary" : "ghost"}
                className="justify-between"
                aria-current={selected === c ? "true" : undefined}
                onClick={() => setSelected(c)}
              >
                {CHANNEL_LABEL[c]}
                <Badge variant={STATUS_TONE[statuses[c]]}>{STATUS_LABEL[statuses[c]]}</Badge>
              </Button>
            ))}
          </div>
        ))}
      </nav>

      <div className={cn(cardBase, "flex min-w-0 flex-col gap-4 lg:col-span-3")}>
        <h2 className="text-xl font-semibold text-foreground">{CHANNEL_LABEL[selected]}</h2>

        {status === "inactive" ? (
          selected === "marketplace" ? <RequestTemplate label="VTS Marketplace" /> : <UpsellBlock channel={selected} />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3">
              <p className="text-sm text-foreground">{statusMessage(selected, status, marketplace)}</p>
              <div className="flex items-center gap-2">
                {hasLink && (
                  <a href="#preview" className={buttonVariants({ variant: "link" })} onClick={e => e.preventDefault()}>
                    Open in new window
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                {selected === "brochure" && status === "live" && (
                  <Button variant="outline" onClick={() => toast("Downloading brochure")}>
                    <Download className="h-3.5 w-3.5" />
                    Download brochure
                  </Button>
                )}
                {canPublish && <Button onClick={() => setConfirm(true)}>Publish</Button>}
              </div>
            </div>

            {status === "onboarding" ? (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>{CHANNEL_LABEL[selected]} preview in progress</EmptyTitle>
                  <EmptyDescription>{ONBOARDING_BODY(CHANNEL_LABEL[selected].toLowerCase())}</EmptyDescription>
                </EmptyHeader>
                <EmptyContent><p className="text-sm text-muted-foreground">Please contact support for updates</p></EmptyContent>
              </Empty>
            ) : (
              <PreviewCard buildingName={buildingName} image={image} channel={selected} status={status} />
            )}
          </>
        )}
      </div>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Publish building to {PUBLISH_LABEL[selected]}</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to publish this building to VTS {PUBLISH_LABEL[selected]}?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => onPublish(selected)}>Publish</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function PreviewCard({ buildingName, image, channel, status }: {
  buildingName: string
  image?: string
  channel: MarketChannel
  status: MarketChannelStatus
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <span className="text-xs text-muted-foreground">Preview</span>
        <Badge variant={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
      </div>
      <div className="grid gap-4 p-4 md:grid-cols-3">
        <div className="aspect-video md:col-span-2 overflow-hidden rounded-lg bg-muted">
          {image && <img src={image} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-base font-semibold text-foreground">{buildingName}</h3>
          <p className="text-sm text-muted-foreground">{CHANNEL_LABEL[channel]} building page</p>
          <Separator />
        </div>
      </div>
    </div>
  )
}

function RequestTemplate({ label }: { label: string }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Building not found</EmptyTitle>
        <EmptyDescription>{label} template is not available for this building yet.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button>Contact support</Button></EmptyContent>
    </Empty>
  )
}

function UpsellBlock({ channel }: { channel: Exclude<MarketChannel, "marketplace"> }) {
  const u = UPSELL[channel]
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{u.title}</EmptyTitle>
        <EmptyDescription>{u.subhead}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <ul className="flex flex-col gap-1 text-left text-sm text-foreground">
          {u.bullets.map(b => <li key={b}>{b}</li>)}
        </ul>
        <p className="text-sm text-muted-foreground">Contact your client advisor to unlock</p>
      </EmptyContent>
    </Empty>
  )
}

// ── Channel-tracking links dialog ─────────────────────────────────────────────

function TrackingLinksDialog({ open, onOpenChange, buildingName }: { open: boolean; onOpenChange: (o: boolean) => void; buildingName: string }) {
  const copy = () => toast("Copied!")
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Channel-tracking link</DialogTitle>
          <DialogDescription>
            Channel-tracking links allow you to track building activity back to a specific referring medium, like a brochure or a marketing email.
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">Note: These links are not personal, and can be used by anyone on your team.</p>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-foreground">{buildingName}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={copy}><Link2 className="h-3.5 w-3.5" />Copy building link</Button>
            <Button variant="outline" onClick={copy}><Link2 className="h-3.5 w-3.5" />Copy video link</Button>
            <Button variant="outline" onClick={copy}><Link2 className="h-3.5 w-3.5" />Copy 3D tour link</Button>
          </div>
        </div>
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  )
}

// ── Edit building sheet ───────────────────────────────────────────────────────

const EDIT_NAV: { value: EditSection; label: string }[] = [
  { value: "media", label: "Media" },
  { value: "general", label: "General information" },
  { value: "amenities", label: "Amenities" },
  { value: "certification", label: "Certification" },
  { value: "demographics", label: "Demographics" },
  { value: "contacts", label: "Building contacts" },
]
const MEDIA_SUBNAV = [
  { id: "media-photo", label: "Photo" },
  { id: "media-video", label: "Video" },
  { id: "media-3dtour", label: "3D tour" },
  { id: "media-brochure", label: "Brochure" },
]
const COUNTRIES = [{ value: "US", label: "United States" }, { value: "UK", label: "United Kingdom" }]
const ELEVATOR_POSITIONS = [{ value: "side", label: "Side" }, { value: "core", label: "Core" }]
const CERT_LEVELS = [{ value: "Platinum", label: "Platinum" }, { value: "Gold", label: "Gold" }, { value: "Silver", label: "Silver" }, { value: "Certified", label: "Certified" }]
const DISTANCE_BANDS = ["1 mi", "3 mi", "5 mi"]
const DEMOGRAPHIC_COLUMNS = ["Population", "Daytime population", "Households", "Avg HH income", "Median HH income", "Median age"]
const MAX_TENANTS = 5

function EditBuildingSheet({ open, onOpenChange, buildingId, buildingName, image, micrositeStatus }: {
  open: boolean
  onOpenChange: (o: boolean) => void
  buildingId: string
  buildingName: string
  image?: string
  micrositeStatus: MarketChannelStatus
}) {
  const details = getProfileDetails(buildingId)
  const building = getBuilding(buildingId)
  const [section, setSection] = React.useState<EditSection>("media")
  const [dirty, setDirty] = React.useState(false)
  const [confirmDiscard, setConfirmDiscard] = React.useState(false)
  const [submitted, setSubmitted] = React.useState(false)
  const [displayAddress, setDisplayAddress] = React.useState(building?.address.split(",")[0] ?? "")
  const [street, setStreet] = React.useState(details?.streetAddress ?? "")
  const [city, setCity] = React.useState(details?.locality ?? "")
  const [amenities, setAmenities] = React.useState<Record<string, boolean>>(details?.amenities ?? {})
  const [tenants, setTenants] = React.useState<string[]>(details?.notableTenants ?? [])
  const [tourUrl, setTourUrl] = React.useState(TOUR_URL)
  const [photoView, setPhotoView] = React.useState<"public" | "hidden">("public")
  const [videoView, setVideoView] = React.useState<"public" | "hidden">("public")
  const [contactIds, setContactIds] = React.useState<string[]>(building?.contactIds ?? [])
  const [country, setCountry] = React.useState<string>(details?.countryCode ?? "US")
  const [neighborhood, setNeighborhood] = React.useState<string>(details?.neighborhood ?? "Midtown")
  const [position, setPosition] = React.useState<string>(details?.elevatorPosition ?? "core")
  const [leed, setLeed] = React.useState<string>(details?.leed ?? "")
  const [wired, setWired] = React.useState<string>(details?.wired ?? "")

  if (!details || !building) return null

  const touch = () => setDirty(true)
  const errors: string[] = []
  if (submitted && !displayAddress.trim()) errors.push("Display address is required")
  if (submitted && !street.trim()) errors.push("Street address is required")
  if (submitted && !city.trim()) errors.push("City is required")
  const tourInvalid = tourUrl.trim() !== "" && !TOUR_DOMAINS.some(d => tourUrl.includes(d))
  if (tourInvalid) errors.push("The URL entered does not include one of the accepted domains of my.matterport.com, app.walkthruit.com, and viewer.archilogic.com.")

  const requestClose = (o: boolean) => {
    if (o) return onOpenChange(true)
    if (dirty) setConfirmDiscard(true)
    else onOpenChange(false)
  }

  const save = () => {
    setSubmitted(true)
    if (!displayAddress.trim() || !street.trim() || !city.trim() || tourInvalid) {
      toast("Failed to update building")
      return
    }
    toast("Successfully updated building")
    setDirty(false)
    setSubmitted(false)
    onOpenChange(false)
  }

  const goTo = (id: string) => {
    setSection("media")
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }))
  }

  const move = (i: number, dir: -1 | 1) => {
    setContactIds(prev => {
      const next = [...prev]
      const j = i + dir
      if (j < 0 || j >= next.length) return prev
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
    touch()
  }

  const micrositeNotice = micrositeStatus !== "inactive" && micrositeStatus !== "onboarding"
  const showDemographics = details.assetType === "retail"
  const nav = EDIT_NAV.filter(n => n.value !== "demographics" || showDemographics)
  const availableTenants = NOTABLE_TENANT_OPTIONS.filter(t => !tenants.includes(t))

  return (
    <>
      <Sheet open={open} onOpenChange={requestClose}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-4xl">
          <SheetHeader className="border-b border-border p-4">
            <SheetTitle>Edit building</SheetTitle>
            <SheetDescription>{buildingName}</SheetDescription>
          </SheetHeader>

          <div className="flex min-h-0 flex-1">
            <nav aria-label="Edit sections" className="flex w-52 shrink-0 flex-col gap-1 overflow-y-auto border-e border-border p-3">
              {nav.map(n => (
                <React.Fragment key={n.value}>
                  <Button variant={section === n.value ? "secondary" : "ghost"} className="justify-start" onClick={() => setSection(n.value)}>
                    {n.label}
                  </Button>
                  {n.value === "media" && section === "media" && MEDIA_SUBNAV.map(s => (
                    <Button key={s.id} variant="ghost" size="sm" className="justify-start ps-6 text-muted-foreground" onClick={() => goTo(s.id)}>
                      {s.label}
                    </Button>
                  ))}
                </React.Fragment>
              ))}
              {micrositeNotice && (
                <p className="mt-auto pt-4 text-xs text-muted-foreground">
                  Edits made to this building will also update the microsite.
                </p>
              )}
            </nav>

            <div className="min-w-0 flex-1 overflow-y-auto p-6" onChangeCapture={touch}>
              {errors.length > 0 && (
                <Alert variant="destructive" className="mb-4">
                  <AlertTitle>Fix these fields to save</AlertTitle>
                  <AlertDescription>
                    <ul className="list-disc ps-4">{errors.map(e => <li key={e}>{e}</li>)}</ul>
                  </AlertDescription>
                </Alert>
              )}

              {section === "media" && (
                <div className="flex flex-col gap-10">
                  <section id="media-photo" className="flex flex-col gap-3">
                    <h3 className="text-lg font-semibold text-foreground">Photo</h3>
                    <p className="text-sm text-muted-foreground">All public photos will be displayed in the building. In the public section, drag the photos to rearrange the order in which they will be displayed. The hidden photos section can be used to save photos not displayed in the listing.</p>
                    <ToggleGroup type="single" value={photoView} aria-label="Photo visibility"
                      onValueChange={v => { if (v === "public" || v === "hidden") setPhotoView(v) }}
                      className={cn(FILTER_TAB_GROUP_CLS, "self-start")}>
                      <ToggleGroupItem value="public" size="sm" className={FILTER_TAB_ITEM_CLS}>Public photos ({image ? 1 : 0})</ToggleGroupItem>
                      <ToggleGroupItem value="hidden" size="sm" className={FILTER_TAB_ITEM_CLS}>Hidden photos (0)</ToggleGroupItem>
                    </ToggleGroup>
                    <Button variant="outline" className="self-start" onClick={touch}>
                      <Upload className="h-3.5 w-3.5" />
                      {photoView === "public" ? "Upload public photos" : "Upload hidden photos"}
                    </Button>
                    {photoView === "public" && image ? (
                      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                        <div className="flex flex-col gap-2 rounded-lg border border-border p-2">
                          <div className="aspect-video overflow-hidden rounded-md bg-muted">
                            <img src={image} alt="" className="h-full w-full object-cover" />
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-xs text-muted-foreground">lobby.jpg</span>
                            <div className="flex gap-1">
                              <Button variant="ghost" size="sm" onClick={touch}>Hide photo</Button>
                              <Button variant="ghost" size="icon-sm" aria-label="Delete public photo" onClick={touch}><Trash2 /></Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <Empty><EmptyHeader><EmptyDescription>{photoView === "public" ? "There are no public photos" : "There are no hidden photos"}</EmptyDescription></EmptyHeader></Empty>
                    )}
                  </section>

                  <section id="media-video" className="flex flex-col gap-3">
                    <h3 className="text-lg font-semibold text-foreground">Video</h3>
                    <p className="text-sm text-muted-foreground">Only one public video will be displayed in the building. Uploading a new public video will move the previous video to the hidden section where multiple videos can be saved.</p>
                    <ToggleGroup type="single" value={videoView} aria-label="Video visibility"
                      onValueChange={v => { if (v === "public" || v === "hidden") setVideoView(v) }}
                      className={cn(FILTER_TAB_GROUP_CLS, "self-start")}>
                      <ToggleGroupItem value="public" size="sm" className={FILTER_TAB_ITEM_CLS}>Public video</ToggleGroupItem>
                      <ToggleGroupItem value="hidden" size="sm" className={FILTER_TAB_ITEM_CLS}>Hidden videos ({PROFILE_VIDEOS.filter(v => v.hidden).length})</ToggleGroupItem>
                    </ToggleGroup>
                    {PROFILE_VIDEOS.filter(v => v.hidden === (videoView === "hidden")).map(v => (
                      <div key={v.id} className="flex items-center justify-between gap-2 rounded-lg border border-border p-3">
                        <span className="truncate text-sm text-foreground">{v.name}</span>
                        <DropdownMenu>
                          <DropdownMenuTrigger className={buttonVariants({ variant: "outline", size: "sm" })}>
                            Actions<ChevronDown className="h-3.5 w-3.5" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem>Open video in a new tab</DropdownMenuItem>
                            <DropdownMenuItem>Download video</DropdownMenuItem>
                            <DropdownMenuItem onClick={touch}>{v.hidden ? "Move to public video" : "Move to hidden videos"}</DropdownMenuItem>
                            <DropdownMenuItem onClick={touch}>{v.hidden ? "Delete hidden video" : "Delete public video"}</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    ))}
                    <FieldGroup>
                      <FieldLabel>Video thumbnail</FieldLabel>
                      <div className="grid grid-cols-2 gap-3">
                        <Field><FieldLabel htmlFor="thumb-min">Minute</FieldLabel><Input id="thumb-min" type="number" min={0} defaultValue={0} /></Field>
                        <Field><FieldLabel htmlFor="thumb-sec">Second</FieldLabel><Input id="thumb-sec" type="number" min={0} defaultValue={12} /></Field>
                      </div>
                      <FieldDescription>Choose a frame from the video to be displayed as the thumbnail. Enter the time (in seconds) to select a static frame that will be displayed until your video is played.</FieldDescription>
                    </FieldGroup>
                  </section>

                  <section id="media-3dtour" className="flex flex-col gap-3">
                    <h3 className="text-lg font-semibold text-foreground">3D tour</h3>
                    <p className="text-sm text-muted-foreground">3D tours from Matterport (my.matterport.com), Walkthruit (app.walkthruit.com), and Archilogic (viewer.archilogic.com) are supported.</p>
                    <Field data-invalid={tourInvalid ? true : undefined}>
                      <FieldLabel htmlFor="tour-url">3D tour URL</FieldLabel>
                      <Input id="tour-url" value={tourUrl} onChange={e => setTourUrl(e.target.value)} placeholder="Matterport or Archilogic" aria-invalid={tourInvalid} />
                      {tourInvalid && <FieldError>The URL entered does not include one of the accepted domains of my.matterport.com, app.walkthruit.com, and viewer.archilogic.com.</FieldError>}
                    </Field>
                  </section>

                  <section id="media-brochure" className="flex flex-col gap-3">
                    <h3 className="text-lg font-semibold text-foreground">Brochure</h3>
                    <p className="text-sm text-muted-foreground">Only one building brochure will be displayed in the building. Uploading a brochure will delete the previous brochure from the building and its linked asset.</p>
                    <Button variant="outline" className="self-start" onClick={touch}><Upload className="h-3.5 w-3.5" />Upload brochure</Button>
                    <Empty><EmptyHeader><EmptyDescription>There is no brochure</EmptyDescription></EmptyHeader></Empty>
                  </section>
                </div>
              )}

              {section === "general" && (
                <div className="flex flex-col gap-8">
                  <section className="flex flex-col gap-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-lg font-semibold text-foreground">Building information</h3>
                      <span className="text-xs text-muted-foreground">Required information</span>
                    </div>
                    <FieldGroup>
                      <Field data-invalid={submitted && !displayAddress.trim() ? true : undefined}>
                        <FieldLabel htmlFor="b-display">Display address</FieldLabel>
                        <Input id="b-display" value={displayAddress} onChange={e => setDisplayAddress(e.target.value)} />
                        {submitted && !displayAddress.trim() && <FieldError>Display address is required</FieldError>}
                      </Field>
                      <Field><FieldLabel htmlFor="b-name">Building name</FieldLabel><Input id="b-name" defaultValue={buildingName} /></Field>
                      <Field><FieldLabel htmlFor="b-live">Live date</FieldLabel><Input id="b-live" disabled value={details.liveAt} readOnly /></Field>
                      <div className="grid grid-cols-2 gap-3">
                        <Field><FieldLabel htmlFor="b-floors">Number of floors</FieldLabel><Input id="b-floors" type="number" min={0} defaultValue={details.floors} /></Field>
                        <Field><FieldLabel htmlFor="b-rba">Building RBA (sf)</FieldLabel><Input id="b-rba" type="number" min={0} defaultValue={details.rbaSf} /></Field>
                        <Field><FieldLabel htmlFor="b-built">Year built</FieldLabel><Input id="b-built" type="number" min={0} defaultValue={details.yearBuilt} /></Field>
                        <Field><FieldLabel htmlFor="b-reno">Year renovated</FieldLabel><Input id="b-reno" type="number" min={0} defaultValue={details.yearRenovated} /></Field>
                      </div>
                      <Field><FieldLabel htmlFor="b-desc">Description</FieldLabel><Textarea id="b-desc" rows={3} defaultValue={details.description} /></Field>
                      <Field>
                        <FieldLabel>Notable tenants</FieldLabel>
                        <div className="flex flex-wrap gap-1.5">
                          {tenants.map(t => (
                            <Badge key={t} variant="neutral" className="gap-1.5">
                              {t}
                              <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${t}`} onClick={() => { setTenants(prev => prev.filter(x => x !== t)); touch() }}><X /></Button>
                            </Badge>
                          ))}
                        </div>
                        <Select
                          items={availableTenants.map(t => ({ value: t, label: t }))}
                          value={null}
                          onValueChange={v => { if (v && tenants.length < MAX_TENANTS) { setTenants(prev => [...prev, v as string]); touch() } }}
                          disabled={tenants.length >= MAX_TENANTS}
                        >
                          <SelectTrigger className="w-full" aria-label="Add notable tenant"><SelectValue placeholder="Add a tenant" /></SelectTrigger>
                          <SelectContent>{availableTenants.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                        </Select>
                        <FieldDescription>
                          {tenants.length >= MAX_TENANTS ? "Maximum 5 tenants allowed" : "Add up to 5 tenants max. If you do not see a tenant in this list, contact VTS support team."}
                        </FieldDescription>
                      </Field>
                    </FieldGroup>
                  </section>

                  <section className="flex flex-col gap-4">
                    <h3 className="text-lg font-semibold text-foreground">Location</h3>
                    <FieldGroup>
                      <Field data-invalid={submitted && !street.trim() ? true : undefined}>
                        <FieldLabel htmlFor="l-street">Street address</FieldLabel>
                        <Input id="l-street" value={street} onChange={e => setStreet(e.target.value)} />
                        {submitted && !street.trim() && <FieldError>Street address is required</FieldError>}
                      </Field>
                      <div className="grid grid-cols-2 gap-3">
                        <Field data-invalid={submitted && !city.trim() ? true : undefined}>
                          <FieldLabel htmlFor="l-city">City</FieldLabel>
                          <Input id="l-city" value={city} onChange={e => setCity(e.target.value)} />
                          {submitted && !city.trim() && <FieldError>City is required</FieldError>}
                        </Field>
                        <Field><FieldLabel htmlFor="l-region">State or region</FieldLabel><Input id="l-region" defaultValue={details.region} /></Field>
                        <Field><FieldLabel htmlFor="l-zip">Zip or postal code</FieldLabel><Input id="l-zip" defaultValue={details.postalCode} /></Field>
                        <Field>
                          <FieldLabel>Country</FieldLabel>
                          <Select items={COUNTRIES} value={country} onValueChange={v => { if (v) { setCountry(v as string); touch() } }}>
                            <SelectTrigger className="w-full" aria-label="Country"><SelectValue /></SelectTrigger>
                            <SelectContent>{COUNTRIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                          </Select>
                        </Field>
                        <Field><FieldLabel htmlFor="l-cross">Cross streets</FieldLabel><Input id="l-cross" defaultValue={details.crossStreets} /></Field>
                        <Field>
                          <FieldLabel>Neighborhood</FieldLabel>
                          <Select items={NEIGHBORHOOD_OPTIONS.map(n => ({ value: n, label: n }))} value={neighborhood} onValueChange={v => { if (v) { setNeighborhood(v as string); touch() } }}>
                            <SelectTrigger className="w-full" aria-label="Neighborhood"><SelectValue /></SelectTrigger>
                            <SelectContent>{NEIGHBORHOOD_OPTIONS.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
                          </Select>
                        </Field>
                      </div>
                    </FieldGroup>
                  </section>
                </div>
              )}

              {section === "amenities" && (
                <div className="flex flex-col gap-8">
                  {AMENITY_GROUPS.map(g => (
                    <section key={g.title} className="flex flex-col gap-3">
                      <h3 className="text-lg font-semibold text-foreground">{g.title}</h3>
                      <div className={cn("grid gap-x-6 gap-y-2", g.columns === 2 ? "sm:grid-cols-2" : "grid-cols-1")}>
                        {g.items.map(i => (
                          <div key={i.key} className="flex items-center gap-2">
                            <Checkbox
                              id={`am-${i.key}`}
                              checked={Boolean(amenities[i.key])}
                              onCheckedChange={c => { setAmenities(prev => ({ ...prev, [i.key]: Boolean(c) })); touch() }}
                            />
                            <Label htmlFor={`am-${i.key}`} className="font-normal">{i.label}</Label>
                          </div>
                        ))}
                      </div>
                      {g.title === "Elevator" && (
                        <div className="grid grid-cols-3 gap-3">
                          <Field><FieldLabel htmlFor="el-pass">Passenger elevator count</FieldLabel><Input id="el-pass" type="number" min={0} defaultValue={details.passengerElevators} /></Field>
                          <Field><FieldLabel htmlFor="el-serv">Service elevator count</FieldLabel><Input id="el-serv" type="number" min={0} defaultValue={details.serviceElevators} /></Field>
                          <Field>
                            <FieldLabel>Passenger elevator position</FieldLabel>
                            <Select items={ELEVATOR_POSITIONS} value={position} onValueChange={v => { if (v) { setPosition(v as string); touch() } }}>
                              <SelectTrigger className="w-full" aria-label="Passenger elevator position"><SelectValue /></SelectTrigger>
                              <SelectContent>{ELEVATOR_POSITIONS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                            </Select>
                          </Field>
                        </div>
                      )}
                      {g.title === "Additional space" && (
                        <Field className="max-w-48"><FieldLabel htmlFor="entrance-count">Entrance count</FieldLabel><Input id="entrance-count" type="number" min={0} defaultValue={details.entranceCount} /></Field>
                      )}
                      {g.title === "Parking and transportation" && (
                        <Field className="max-w-48"><FieldLabel htmlFor="ev-count">EV charging station count</FieldLabel><Input id="ev-count" type="number" min={0} defaultValue={details.evChargingCount} /></Field>
                      )}
                    </section>
                  ))}
                </div>
              )}

              {section === "certification" && (
                <section className="flex flex-col gap-4">
                  <h3 className="text-lg font-semibold text-foreground">Certifications</h3>
                  <FieldGroup>
                    <Field>
                      <FieldLabel>LEED certification</FieldLabel>
                      <Select items={CERT_LEVELS} value={leed || null} onValueChange={v => { if (v) { setLeed(v as string); touch() } }}>
                        <SelectTrigger className="w-full" aria-label="LEED certification"><SelectValue placeholder="Select a level" /></SelectTrigger>
                        <SelectContent>{CERT_LEVELS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </Field>
                    <Field>
                      <FieldLabel>Wired certification</FieldLabel>
                      <Select items={CERT_LEVELS} value={wired || null} onValueChange={v => { if (v) { setWired(v as string); touch() } }}>
                        <SelectTrigger className="w-full" aria-label="Wired certification"><SelectValue placeholder="Select a level" /></SelectTrigger>
                        <SelectContent>{CERT_LEVELS.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </Field>
                  </FieldGroup>
                </section>
              )}

              {section === "demographics" && showDemographics && (
                <section className="flex flex-col gap-4">
                  <h3 className="text-lg font-semibold text-foreground">Demographics</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Distance</TableHead>
                        {DEMOGRAPHIC_COLUMNS.map(c => <TableHead key={c} className="text-right">{c}</TableHead>)}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {DISTANCE_BANDS.map(d => (
                        <TableRow key={d}>
                          <TableCell>{d}</TableCell>
                          {DEMOGRAPHIC_COLUMNS.map(c => (
                            <TableCell key={c} className="text-right"><Input aria-label={`${c} within ${d}`} type="number" min={0} className="text-right" /></TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </section>
              )}

              {section === "contacts" && (
                <section className="flex flex-col gap-3">
                  <h3 className="text-lg font-semibold text-foreground">Building contacts</h3>
                  <p className="text-sm text-muted-foreground">Drag and reorder contacts in the order you want them to show on the listings for this building</p>
                  {contactIds.length === 0 ? (
                    <Empty><EmptyHeader><EmptyDescription>No contacts</EmptyDescription></EmptyHeader></Empty>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {contactIds.map((id, i) => {
                        const c = getContact(id)
                        if (!c) return null
                        return (
                          <li key={id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                            <Avatar><AvatarFallback>{c.name.split(" ").map(p => p[0]).join("")}</AvatarFallback></Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-foreground">{c.name}</p>
                              <p className="truncate text-xs text-muted-foreground">{c.title} | Example Realty Group</p>
                              <p className="truncate text-xs text-muted-foreground">{c.email}</p>
                            </div>
                            <Button variant="ghost" size="icon-sm" aria-label={`Move ${c.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><ChevronUp /></Button>
                            <Button variant="ghost" size="icon-sm" aria-label={`Move ${c.name} down`} disabled={i === contactIds.length - 1} onClick={() => move(i, 1)}><ChevronDown /></Button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>
              )}
            </div>
          </div>

          <SheetFooter className="flex-row justify-end border-t border-border p-4">
            <Button variant="outline" onClick={() => requestClose(false)}>Cancel</Button>
            <Button onClick={save}>Save</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unsaved changes</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to leave this form? Your unsaved changes will be discarded.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back to form</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setDirty(false); setConfirmDiscard(false); onOpenChange(false) }}>Discard changes</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
