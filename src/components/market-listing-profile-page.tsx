import * as React from "react"
import { toast } from "sonner"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"
import {
  AlertCircle, BookOpen, Download, ExternalLink, EyeOff, FileText, Image as ImageIcon, Info, Link2, Lock,
  MoreHorizontal, Pencil, Plus, Share2, Upload, Video, Globe,
} from "lucide-react"
import { cn, cardBase } from "@/lib/utils"
import { ASSET_DETAILS } from "@/App"
import {
  getBuilding, getListing, MARKET_TOURBOOKS,
  type MarketListing, type MarketListingStatus,
} from "@/lib/market-data"
import {
  AVAILABILITY_TYPES, CHANNEL_DATASETS, CHANNEL_SUB_DATA, CHANNEL_TYPES, CONTENT_TERMS, ENGAGEMENT_DATASETS,
  FLOOR_COMPOSITIONS, FURNISHED_OPTIONS, INDUSTRIES, LEASE_TYPES, ROOM_AREAS, SPACE_CONDITIONS, SUITE_DESIGNATORS,
  TIME_RANGES, TOUR_DOMAINS, YEAR_OPTIONS, YES_NO,
  editFormFor, engagementSeries, floorPlansFor, industrySeries, photosFor, trackingLink, videosFor,
  type EditForm, type MediaItem,
} from "@/lib/market-listing-profile-data"
import { PageBreadcrumb } from "@/components/page-breadcrumb"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge, type BadgeTone } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig,
} from "@/components/ui/chart"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"

// Market listing profile: header with status and actions, page tabs (Preview, Analytics, Sharing)
// and the Edit listing sheet (Media, Asking rent, Attributes). Mock data only, backend actions are inert.

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUS_LABEL: Record<MarketListingStatus, string> = {
  on_market: "On market",
  ready_for_approval: "Needs review",
  off_market: "Off market",
  unlisted: "Unlisted",
}
const STATUS_TONE: Record<MarketListingStatus, BadgeTone> = {
  on_market: "success",
  ready_for_approval: "warning",
  off_market: "neutral",
  unlisted: "faded",
}

const INDUSTRY_CONFIG = {
  "Financial services": { label: "Financial services", color: "var(--chart-1)" },
  Technology: { label: "Technology", color: "var(--chart-2)" },
  Legal: { label: "Legal", color: "var(--chart-3)" },
  Healthcare: { label: "Healthcare", color: "var(--chart-4)" },
  "Real estate": { label: "Real estate", color: "var(--chart-5)" },
} satisfies ChartConfig

const SERIES_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"]

function seriesConfig(names: readonly string[]): ChartConfig {
  return Object.fromEntries(names.map((n, i) => [n, { label: n, color: SERIES_COLORS[i % SERIES_COLORS.length] }]))
}

const CHART_ENGAGEMENT = ENGAGEMENT_DATASETS.slice(0, 5)
const CHART_CHANNELS = CHANNEL_DATASETS.slice(0, 5)

const money = (n: number) => `$${n.toFixed(2)}`

// ── Small helpers ─────────────────────────────────────────────────────────────

interface Opt { value: string; label: string }

function Choice({ label, items, value, onChange, placeholder, disabled }: {
  label: string; items: readonly Opt[]; value: string; onChange: (v: string) => void; placeholder?: string; disabled?: boolean
}) {
  return (
    <Select items={items as Opt[]} value={value || null} onValueChange={x => x && onChange(x as string)} disabled={disabled}>
      <SelectTrigger className="w-full" aria-label={label}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>{items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
    </Select>
  )
}

function InfoTip({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex text-muted-foreground" tabIndex={0} aria-label={text} />}>
        <Info className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  )
}

function TipLabel({ htmlFor, children, tip }: { htmlFor?: string; children: React.ReactNode; tip?: string }) {
  return (
    <FieldLabel htmlFor={htmlFor}>
      {children}
      {tip && <InfoTip text={tip} />}
    </FieldLabel>
  )
}

function SectionCard({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={cn(cardBase, "flex flex-col gap-4")}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-semibold text-foreground">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

// ── Media cards (edit sheet) ──────────────────────────────────────────────────

function MediaCard({ title, description, noun, plural, items, setItems, withArea, accept }: {
  title: string; description: string; noun: string; plural: string
  items: MediaItem[]; setItems: React.Dispatch<React.SetStateAction<MediaItem[]>>
  withArea?: boolean; accept?: string
}) {
  const [view, setView] = React.useState("public")
  const [deleteId, setDeleteId] = React.useState<string | null>(null)
  const publicItems = items.filter(i => !i.hidden)
  const hiddenItems = items.filter(i => i.hidden)
  const shown = view === "public" ? publicItems : hiddenItems

  const upload = () => {
    const n = items.length + 1
    setItems(prev => [...prev, { id: `new-${n}-${prev.length}`, filename: `new-${noun.replace(" ", "-")}-${n}.${accept ?? "jpg"}`, uploadedAt: "Dec 14, 2026", hidden: view === "hidden" }])
  }
  const toggleHidden = (id: string) => setItems(prev => prev.map(i => i.id === id ? { ...i, hidden: !i.hidden } : i))
  const setArea = (id: string, area: string) => setItems(prev => prev.map(i => i.id === id ? { ...i, area } : i))

  return (
    <section id={`media-${noun.replace(" ", "-")}`} className={cn(cardBase, "flex flex-col gap-3")}>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ToggleGroup type="single" variant="outline" value={view} onValueChange={v => typeof v === "string" && v && setView(v)} aria-label={`${title} visibility`}>
          <ToggleGroupItem value="public">Public {plural} ({publicItems.length})</ToggleGroupItem>
          <ToggleGroupItem value="hidden">Hidden {plural} ({hiddenItems.length})</ToggleGroupItem>
        </ToggleGroup>
        <Button variant="outline" onClick={upload}><Upload />Upload {view === "public" ? "public" : "hidden"} {plural}</Button>
      </div>
      {shown.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><ImageIcon /></EmptyMedia>
            <EmptyTitle>{view === "public" ? `There ${noun === "video" || noun === "floor plan" ? "is no" : "are no"} public ${noun === "video" || noun === "floor plan" ? noun : plural}` : `There are no hidden ${plural}`}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(item => (
            <li key={item.id} className="flex flex-col gap-2 rounded-lg border bg-card p-3">
              <div className="flex h-24 items-center justify-center rounded-md bg-muted text-muted-foreground">
                {noun === "video" ? <Video className="size-6" /> : noun === "floor plan" ? <FileText className="size-6" /> : <ImageIcon className="size-6" />}
              </div>
              {withArea && (
                <Choice label={`Area for ${item.filename}`} items={ROOM_AREAS.map(a => ({ value: a, label: a }))} value={item.area ?? ""} onChange={v => setArea(item.id, v)} placeholder="Select area" />
              )}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{item.filename}</p>
                  <p className="text-xs text-muted-foreground">Uploaded {item.uploadedAt}</p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for ${item.filename}`} />}>
                    <MoreHorizontal />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => toast(`Opening ${item.filename}`)}><ExternalLink />Open {noun} in a new tab</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => toast(`Downloading ${item.filename}`)}><Download />Download {noun}</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => toggleHidden(item.id)}><EyeOff />{item.hidden ? `Move to public ${plural}` : `Move to hidden ${plural}`}</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => setDeleteId(item.id)}>Delete {noun}</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </li>
          ))}
        </ul>
      )}
      <AlertDialog open={deleteId !== null} onOpenChange={o => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure you want to delete this {noun === "photo" ? "image" : noun}?</AlertDialogTitle>
            <AlertDialogDescription>To recover the {noun === "photo" ? "image" : noun}, contact the VTS support team.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { setItems(prev => prev.filter(i => i.id !== deleteId)); setDeleteId(null) }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

// ── Edit listing sheet ────────────────────────────────────────────────────────

function validate(f: EditForm, hasPublicPlan: boolean): string[] {
  const errs: string[] = []
  const size = Number(f.listingSize)
  if (!f.listingSize.trim()) errs.push("Listing size is required for Marketplace listings.")
  else if (!Number.isFinite(size) || size < 0) errs.push("Listing size must be a positive integer.")
  const minDiv = Number(f.minimumDivisible)
  if (f.minimumDivisible.trim()) {
    if (!Number.isFinite(minDiv)) errs.push("Minimum divisible must be greater than or equal to 0.")
    else if (minDiv > size) errs.push("Minimum divisible must be less than or equal to listing size")
  }
  if (f.maximumContiguous.trim() && Number(f.maximumContiguous) < size) errs.push("Maximum contiguous must be greater than or equal to listing size")
  if (!f.floorComposition) errs.push("Floor composition is required for Marketplace listings.")
  if (!f.spaceCondition) errs.push("Space condition is required for Marketplace listings.")
  if (!f.availabilityType) errs.push("Availability type is required for Marketplace listings.")
  if (f.availabilityType === "specified" && !f.availabilityDate) errs.push("Availability date is required")
  if (!f.displayFloorName.trim()) errs.push("Display floor name is required for Marketplace listings.")
  if (!f.leaseType) errs.push("Lease type is required for Marketplace listings.")
  const numeric: [string, string][] = [
    [f.passengerElevators, "Passenger elevator count"], [f.serviceElevators, "Service elevator count"],
    [f.estimatedCapacity, "Estimated capacity"], [f.slabWhole, "Slab-to-slab height"], [f.ceilingWhole, "Finished ceiling height"],
  ]
  numeric.forEach(([v, name]) => { if (v.trim() && !(Number(v) >= 0)) errs.push(`${name} must be greater than or equal to 0.`) })
  const min = Number(f.minYears)
  const max = Number(f.maxYears)
  if (f.minYears && f.maxYears) {
    if (max > min && !f.sameRent) errs.push("Please indicate whether the asking rents are the same for all terms.")
    if (max > min && f.sameRent === "yes") { if (!(Number(f.singleRent) > 0)) errs.push("Asking rent is required") }
    else for (let y = min; y <= max; y++) if (!(Number(f.rents[String(y)]) > 0)) errs.push(`${y} year term rent is required`)
  }
  if (f.tourUrl.trim()) {
    let host = ""
    try { host = new URL(f.tourUrl).host } catch { host = "" }
    if (!(TOUR_DOMAINS as readonly string[]).includes(host)) errs.push("The URL entered does not include one of the accepted domains of my.matterport.com, app.walkthruit.com, and viewer.archilogic.com.")
  }
  if (!hasPublicPlan) errs.push("A listing on market must have a public floor plan")
  return errs
}

function EditListingSheet({ listing, open, onOpenChange, onSaved }: {
  listing: MarketListing; open: boolean; onOpenChange: (o: boolean) => void; onSaved: (removed: boolean) => void
}) {
  const initial = React.useMemo(() => editFormFor(listing), [listing])
  const initialPhotos = React.useMemo(() => photosFor(listing), [listing])
  const initialVideos = React.useMemo(() => videosFor(listing), [listing])
  const initialPlans = React.useMemo(() => floorPlansFor(listing), [listing])

  const [section, setSection] = React.useState("media")
  const [form, setForm] = React.useState<EditForm>(initial)
  const [photos, setPhotos] = React.useState<MediaItem[]>(initialPhotos)
  const [videos, setVideos] = React.useState<MediaItem[]>(initialVideos)
  const [plans, setPlans] = React.useState<MediaItem[]>(initialPlans)
  const [brochure, setBrochure] = React.useState<MediaItem[]>([])
  const [errors, setErrors] = React.useState<string[]>([])
  const [confirmClose, setConfirmClose] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)

  React.useEffect(() => {
    if (!open) return
    setForm(initial); setPhotos(initialPhotos); setVideos(initialVideos); setPlans(initialPlans); setBrochure([])
    setErrors([]); setSection("media"); setSubmitting(false)
  }, [open, initial, initialPhotos, initialVideos, initialPlans])

  const dirty = open && (
    JSON.stringify(form) !== JSON.stringify(initial) ||
    JSON.stringify(photos) !== JSON.stringify(initialPhotos) ||
    JSON.stringify(videos) !== JSON.stringify(initialVideos) ||
    JSON.stringify(plans) !== JSON.stringify(initialPlans) ||
    brochure.length > 0
  )

  const set = <K extends keyof EditForm>(k: K, v: EditForm[K]) => setForm(f => ({ ...f, [k]: v }))
  const requestClose = (o: boolean) => {
    if (o) return onOpenChange(true)
    if (dirty) setConfirmClose(true)
    else onOpenChange(false)
  }

  const save = () => {
    const errs = validate(form, plans.some(p => !p.hidden))
    setErrors(errs)
    if (errs.length) return
    setSubmitting(true)
    toast(form.removeListing ? "Listing is now off market." : "Successfully saved listing")
    onSaved(form.removeListing)
    onOpenChange(false)
  }

  const min = Number(form.minYears)
  const max = Number(form.maxYears)
  const hasRange = Boolean(form.minYears && form.maxYears)
  const multiYear = hasRange && max > min
  const terms = hasRange ? Array.from({ length: max - min + 1 }, (_, i) => min + i) : []
  const minOpts = YEAR_OPTIONS.filter(o => !form.maxYears || Number(o.value) <= max)
  const maxOpts = YEAR_OPTIONS.filter(o => !form.minYears || Number(o.value) >= min)
  const clearTerms = () => setForm(f => ({ ...f, minYears: "", maxYears: "", sameRent: "", singleRent: "", rents: {} }))
  const changeYears = (k: "minYears" | "maxYears", v: string) => setForm(f => ({ ...f, [k]: v, sameRent: "", singleRent: "" }))

  const text = (key: keyof EditForm, label: string, extra?: { tip?: string; suffix?: string; placeholder?: string }) => (
    <Field>
      <TipLabel htmlFor={`edit-${key}`} tip={extra?.tip}>{label}</TipLabel>
      <Input id={`edit-${key}`} value={String(form[key] ?? "")} placeholder={extra?.placeholder} onChange={e => set(key, e.target.value as never)} />
    </Field>
  )

  return (
    <>
      <Sheet open={open} onOpenChange={requestClose}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-3xl">
          <SheetHeader className="border-b">
            <SheetTitle>Edit listing</SheetTitle>
            <SheetDescription>{listing.buildingName}, {listing.name}</SheetDescription>
          </SheetHeader>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
            {errors.length > 0 && (
              <Alert variant="destructive" className="mb-4">
                <AlertCircle />
                <AlertTitle>Fix these fields to save</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc ps-4">{errors.map(e => <li key={e}>{e}</li>)}</ul>
                </AlertDescription>
              </Alert>
            )}
            <Tabs value={section} onValueChange={v => setSection(v as string)} className="w-full">
              <TabsList variant="line" className="mb-4 max-w-full justify-start overflow-x-auto">
                <TabsTrigger value="media">Media</TabsTrigger>
                <TabsTrigger value="rent">Asking rent</TabsTrigger>
                <TabsTrigger value="attributes">Attributes</TabsTrigger>
              </TabsList>

              <TabsContent value="media" className="flex flex-col gap-4">
                <MediaCard
                  title="Photo" noun="photo" plural="photos" withArea items={photos} setItems={setPhotos}
                  description="All public photos will be displayed in the listing. In the public section, drag the photos to rearrange the order in which they will be displayed. The hidden photos section can be used to save photos not displayed in the listing."
                />
                <MediaCard
                  title="Video" noun="video" plural="videos" accept="mp4" items={videos} setItems={setVideos}
                  description="Only one public video will be displayed in the listing. Uploading a new public video will move the previous video to the hidden section where multiple videos can be saved."
                />
                <section id="media-3d-tour" className={cn(cardBase, "flex flex-col gap-3")}>
                  <h3 className="text-base font-semibold text-foreground">3D tour</h3>
                  <Field data-invalid={errors.some(e => e.startsWith("The URL")) || undefined}>
                    <TipLabel htmlFor="edit-tourUrl">3D tour URL</TipLabel>
                    <Input id="edit-tourUrl" value={form.tourUrl} placeholder="https://my.matterport.com/show/?m=" onChange={e => set("tourUrl", e.target.value)} />
                    <FieldDescription>Accepted domains: my.matterport.com, layout.fastoffice.com, viewer.archilogic.com, app.walkthruit.com and vts.walkthruit.com.</FieldDescription>
                  </Field>
                </section>
                <MediaCard
                  title="Floor plan" noun="floor plan" plural="floor plans" accept="pdf" items={plans} setItems={setPlans}
                  description="A listing on market must have a public floor plan. Hidden floor plans are saved but not displayed in the listing."
                />
                <section id="media-brochure" className={cn(cardBase, "flex flex-col gap-3")}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-foreground">Brochure</h3>
                    <Button variant="outline" onClick={() => setBrochure([{ id: "b0", filename: "brochure.pdf", uploadedAt: "Dec 14, 2026", hidden: false }])}><Upload />Upload brochure</Button>
                  </div>
                  {brochure.length === 0 ? (
                    <Empty>
                      <EmptyHeader>
                        <EmptyMedia variant="icon"><FileText /></EmptyMedia>
                        <EmptyTitle>There is no brochure</EmptyTitle>
                      </EmptyHeader>
                    </Empty>
                  ) : (
                    <div className="flex items-center justify-between gap-2 rounded-lg border bg-card p-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{brochure[0].filename}</p>
                        <p className="text-xs text-muted-foreground">Uploaded {brochure[0].uploadedAt}</p>
                      </div>
                      <Button variant="ghost" onClick={() => setBrochure([])}>Remove</Button>
                    </div>
                  )}
                </section>
              </TabsContent>

              <TabsContent value="rent">
                <SectionCard title="Asking rent" aside={<span className="text-xs text-muted-foreground">Required information</span>}>
                  <Alert>
                    <Info />
                    <AlertDescription>Including your asking rent enables VTS to provide data on how listings in your price ranges are performing.</AlertDescription>
                  </Alert>
                  <FieldSet>
                    <FieldLegend>Visibility</FieldLegend>
                    <Select
                      items={[{ value: "show", label: "Show on listing page" }, { value: "hide", label: "Hide from listing page" }]}
                      value={form.priceVisible ? "show" : "hide"} onValueChange={v => v && set("priceVisible", v === "show")}
                    >
                      <SelectTrigger className="w-full sm:w-64" aria-label="Visibility"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="show"><Globe />Show on listing page</SelectItem>
                        <SelectItem value="hide"><Lock />Hide from listing page</SelectItem>
                      </SelectContent>
                    </Select>
                    {!form.priceVisible && (
                      <Alert>
                        <Info />
                        <AlertTitle>VTS Insights</AlertTitle>
                        <AlertDescription>Listings with asking rent displayed received 23% more page views.</AlertDescription>
                      </Alert>
                    )}
                  </FieldSet>
                  <FieldSet>
                    <FieldLegend>Term range</FieldLegend>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="w-24"><Choice label="Minimum term in years" items={minOpts} value={form.minYears} onChange={v => changeYears("minYears", v)} placeholder="Min" /></div>
                      <span className="text-muted-foreground">to</span>
                      <div className="w-24"><Choice label="Maximum term in years" items={maxOpts} value={form.maxYears} onChange={v => changeYears("maxYears", v)} placeholder="Max" /></div>
                      <span className="text-sm text-muted-foreground">years</span>
                      {hasRange && <Button variant="link" onClick={clearTerms}>Clear selection</Button>}
                    </div>
                  </FieldSet>
                  {multiYear && (
                    <FieldSet>
                      <FieldLegend variant="label">Is your asking rent the same across all terms?</FieldLegend>
                      <RadioGroup value={form.sameRent} onValueChange={v => setForm(f => ({ ...f, sameRent: v as string, singleRent: "" }))} className="flex gap-4">
                        <Field orientation="horizontal"><RadioGroupItem value="yes" id="same-yes" /><FieldLabel htmlFor="same-yes">Yes</FieldLabel></Field>
                        <Field orientation="horizontal"><RadioGroupItem value="no" id="same-no" /><FieldLabel htmlFor="same-no">No</FieldLabel></Field>
                      </RadioGroup>
                      {!form.sameRent && errors.length > 0 && <FieldError>Please indicate whether the asking rents are the same for all terms.</FieldError>}
                    </FieldSet>
                  )}
                  {hasRange && (!multiYear || form.sameRent) && (
                    <FieldSet>
                      <FieldLegend>Asking rent per term</FieldLegend>
                      {multiYear && form.sameRent === "yes" ? (
                        <Field>
                          <FieldLabel htmlFor="single-rent">Asking rent (/SF/yr)</FieldLabel>
                          <Input id="single-rent" inputMode="decimal" placeholder=".00" className="sm:w-48" value={form.singleRent} onChange={e => set("singleRent", e.target.value)} />
                        </Field>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow><TableHead>Term</TableHead><TableHead>Asking rent (/SF/yr)</TableHead></TableRow>
                          </TableHeader>
                          <TableBody>
                            {terms.map(y => (
                              <TableRow key={y}>
                                <TableCell>{y} {y === 1 ? "year" : "years"}</TableCell>
                                <TableCell>
                                  <Input
                                    aria-label={`Asking rent for ${y} ${y === 1 ? "year" : "years"}`} inputMode="decimal" placeholder=".00" className="sm:w-40"
                                    value={form.rents[String(y)] ?? ""} onChange={e => setForm(f => ({ ...f, rents: { ...f.rents, [String(y)]: e.target.value } }))}
                                  />
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </FieldSet>
                  )}
                </SectionCard>
              </TabsContent>

              <TabsContent value="attributes">
                <SectionCard title="Attributes" aside={<span className="text-xs text-muted-foreground">Required information</span>}>
                  <FieldGroup>
                    <Field>
                      <TipLabel>Floor composition</TipLabel>
                      <Choice label="Floor composition" items={FLOOR_COMPOSITIONS} value={form.floorComposition} onChange={v => set("floorComposition", v)} />
                    </Field>
                    <Field>
                      <FieldLabel>VTS floor name</FieldLabel>
                      <p className="text-sm text-foreground">{listing.floor}</p>
                    </Field>
                    {text("displayFloorName", "Display floor name", { tip: "Floor name that will be displayed on your listing." })}
                    <Field>
                      <FieldLabel>VTS suite name</FieldLabel>
                      <p className="text-sm text-foreground">{listing.suite}</p>
                    </Field>
                    <Field>
                      <TipLabel htmlFor="edit-displaySuiteName" tip="Suite name that will be displayed on your listing.">Display suite name</TipLabel>
                      <div className="flex gap-2">
                        <div className="w-32 shrink-0"><Choice label="Suite designator" items={SUITE_DESIGNATORS} value={form.suiteDesignator} onChange={v => set("suiteDesignator", v)} /></div>
                        <Input id="edit-displaySuiteName" value={form.displaySuiteName} onChange={e => set("displaySuiteName", e.target.value)} />
                      </div>
                    </Field>
                    <Field>
                      <TipLabel htmlFor="edit-listingSize" tip="Size that will be displayed on your listing.">Listing size (SF)</TipLabel>
                      <Input id="edit-listingSize" inputMode="numeric" value={form.listingSize} onChange={e => set("listingSize", e.target.value.replace(/,/g, ""))} />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="edit-minimumDivisible">Minimum divisible to maximum contiguous (SF)</FieldLabel>
                      <div className="flex items-center gap-2">
                        <Input id="edit-minimumDivisible" aria-label="Minimum divisible" inputMode="numeric" value={form.minimumDivisible} onChange={e => set("minimumDivisible", e.target.value.replace(/,/g, ""))} />
                        <span className="text-muted-foreground">to</span>
                        <Input aria-label="Maximum contiguous" inputMode="numeric" value={form.maximumContiguous} onChange={e => set("maximumContiguous", e.target.value.replace(/,/g, ""))} />
                      </div>
                    </Field>
                    {text("estimatedCapacity", "Estimated capacity")}
                    <Field>
                      <TipLabel>Availability status</TipLabel>
                      <Choice label="Availability status" items={AVAILABILITY_TYPES} value={form.availabilityType} onChange={v => set("availabilityType", v)} />
                    </Field>
                    {form.availabilityType === "specified" && (
                      <Field>
                        <TipLabel htmlFor="edit-availabilityDate">Availability date</TipLabel>
                        <Input id="edit-availabilityDate" type="date" value={form.availabilityDate} onChange={e => set("availabilityDate", e.target.value)} />
                      </Field>
                    )}
                    {form.availabilityType === "not_available" && (
                      <Field orientation="horizontal">
                        <Checkbox id="edit-removeListing" checked={form.removeListing} onCheckedChange={c => set("removeListing", c === true)} />
                        <FieldLabel htmlFor="edit-removeListing">Remove this listing from the market when saving</FieldLabel>
                      </Field>
                    )}
                    <Field>
                      <TipLabel>Lease type</TipLabel>
                      <Choice label="Lease type" items={LEASE_TYPES} value={form.leaseType} onChange={v => set("leaseType", v)} />
                    </Field>
                    <Field>
                      <TipLabel>Space condition</TipLabel>
                      <Choice label="Space condition" items={SPACE_CONDITIONS} value={form.spaceCondition} onChange={v => set("spaceCondition", v)} placeholder="Select condition" />
                    </Field>
                    <Field>
                      <FieldLabel>Furnished</FieldLabel>
                      <Choice label="Furnished" items={FURNISHED_OPTIONS} value={form.furnished} onChange={v => set("furnished", v)} />
                    </Field>
                    {text("passengerElevators", "Passenger elevators")}
                    {text("serviceElevators", "Service elevators")}
                    <Field>
                      <FieldLabel>Break out space</FieldLabel>
                      <Choice label="Break out space" items={YES_NO} value={form.breakOutSpace} onChange={v => set("breakOutSpace", v)} />
                    </Field>
                    <Field>
                      <FieldLabel>Phone booths</FieldLabel>
                      <Choice label="Phone booths" items={YES_NO} value={form.phoneBooths} onChange={v => set("phoneBooths", v)} />
                    </Field>
                    <Field>
                      <FieldLabel>Key card space entry</FieldLabel>
                      <Choice label="Key card space entry" items={YES_NO} value={form.keyCardEntry} onChange={v => set("keyCardEntry", v)} />
                    </Field>
                    <Field>
                      <FieldLabel>Private outdoor space</FieldLabel>
                      <Choice label="Private outdoor space" items={YES_NO} value={form.privateOutdoor} onChange={v => set("privateOutdoor", v)} />
                    </Field>
                    <Field>
                      <FieldLabel>Shared pantry</FieldLabel>
                      <Choice label="Shared pantry" items={YES_NO} value={form.sharedPantry} onChange={v => set("sharedPantry", v)} />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="edit-slabWhole">Slab-to-slab height (ft and in)</FieldLabel>
                      <div className="flex items-center gap-2">
                        <Input id="edit-slabWhole" aria-label="Slab-to-slab feet" inputMode="numeric" value={form.slabWhole} onChange={e => set("slabWhole", e.target.value)} />
                        <span className="text-sm text-muted-foreground">ft</span>
                        <Input aria-label="Slab-to-slab inches" inputMode="numeric" value={form.slabRemainder} onChange={e => set("slabRemainder", e.target.value)} />
                        <span className="text-sm text-muted-foreground">in</span>
                      </div>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="edit-ceilingWhole">Finished ceiling height (ft and in)</FieldLabel>
                      <div className="flex items-center gap-2">
                        <Input id="edit-ceilingWhole" aria-label="Finished ceiling feet" inputMode="numeric" value={form.ceilingWhole} onChange={e => set("ceilingWhole", e.target.value)} />
                        <span className="text-sm text-muted-foreground">ft</span>
                        <Input aria-label="Finished ceiling inches" inputMode="numeric" value={form.ceilingRemainder} onChange={e => set("ceilingRemainder", e.target.value)} />
                        <span className="text-sm text-muted-foreground">in</span>
                      </div>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="edit-description">Description</FieldLabel>
                      <Textarea id="edit-description" rows={4} value={form.description} onChange={e => set("description", e.target.value)} />
                    </Field>
                  </FieldGroup>
                </SectionCard>
              </TabsContent>
            </Tabs>

            <Alert className="mt-4">
              <Info />
              <AlertTitle>This form contains linked data</AlertTitle>
              <AlertDescription>Changes to linked data will update space data in VTS. If there are data points that you cannot find here to edit, contact the VTS support team.</AlertDescription>
            </Alert>
          </div>

          <SheetFooter className="border-t">
            <Button onClick={save} disabled={submitting}>Save</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmClose} onOpenChange={setConfirmClose}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unsaved changes</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to leave this form? Your unsaved changes will be discarded.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Back to form</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmClose(false); onOpenChange(false) }}>Discard changes</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

// ── Analytics ─────────────────────────────────────────────────────────────────

function CompaniesByIndustry({ listingId }: { listingId: string }) {
  const [excludeRealEstate, setExcludeRealEstate] = React.useState(false)
  const series = React.useMemo(() => industrySeries(listingId), [listingId])
  const industries = INDUSTRIES.filter(i => !(excludeRealEstate && i === "Real estate"))
  const totals = industries
    .map(name => ({ industry: name, views: series.reduce((sum, w) => sum + w[name], 0) }))
    .sort((a, b) => b.views - a.views)

  return (
    <SectionCard
      title="Companies viewing this listing by industry"
      aside={
        <div className="flex items-center gap-3">
          <InfoTip text="Industry information comes from a third-party service and may not match industry information in other parts of VTS." />
          <Field orientation="horizontal" className="w-auto">
            <Checkbox id="exclude-re" checked={excludeRealEstate} onCheckedChange={c => setExcludeRealEstate(c === true)} />
            <FieldLabel htmlFor="exclude-re">Exclude real estate</FieldLabel>
          </Field>
        </div>
      }
    >
      <p className="text-sm text-muted-foreground">Last 13 weeks, by week beginning</p>
      <ChartContainer config={INDUSTRY_CONFIG} className="aspect-auto h-64 w-full">
        <AreaChart data={series}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={6} />
          <YAxis width={32} tickLine={false} axisLine={false} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <ChartLegend verticalAlign="bottom" content={<ChartLegendContent />} />
          {industries.map(name => (
            <Area key={name} type="monotone" dataKey={name} stackId="industry" stroke={`var(--color-${name})`} fill={`var(--color-${name})`} fillOpacity={0.6} />
          ))}
        </AreaChart>
      </ChartContainer>
      <h3 className="text-base font-semibold text-foreground">Industry breakdown</h3>
      <ChartContainer config={INDUSTRY_CONFIG} className="aspect-auto h-48 w-full">
        <BarChart data={totals} layout="vertical">
          <CartesianGrid horizontal={false} />
          <XAxis type="number" tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="industry" width={120} tickLine={false} axisLine={false} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
          <Bar dataKey="views" name="Views" fill="var(--chart-1)" radius={4} maxBarSize={24} />
        </BarChart>
      </ChartContainer>
    </SectionCard>
  )
}

function ListingEngagement({ listingId }: { listingId: string }) {
  const [view, setView] = React.useState("types")
  const [range, setRange] = React.useState("13w")
  const weeks = TIME_RANGES.find(r => r.value === range)?.weeks ?? 13
  const datasets = view === "types" ? ENGAGEMENT_DATASETS : CHANNEL_DATASETS
  const plotted = view === "types" ? CHART_ENGAGEMENT : CHART_CHANNELS
  const data = React.useMemo(
    () => engagementSeries(listingId, [...datasets, ...CHANNEL_SUB_DATA], weeks),
    [listingId, datasets, weeks],
  )
  const config = React.useMemo(() => seriesConfig(plotted), [plotted])
  const totalOf = (name: string) => data.reduce((sum, r) => sum + Number(r[name] ?? 0), 0)

  return (
    <SectionCard title="Listing engagement over time">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ToggleGroup type="single" variant="outline" value={view} onValueChange={v => typeof v === "string" && v && setView(v)} aria-label="Engagement view">
          <ToggleGroupItem value="types">Engagement types</ToggleGroupItem>
          <ToggleGroupItem value="channels">Channels</ToggleGroupItem>
        </ToggleGroup>
        <Select items={TIME_RANGES.map(r => ({ value: r.value, label: r.label }))} value={range} onValueChange={v => v && setRange(v as string)}>
          <SelectTrigger className="w-44" aria-label="Time range"><SelectValue /></SelectTrigger>
          <SelectContent>{TIME_RANGES.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {view === "channels" && (
        <Alert>
          <Info />
          <AlertTitle>We changed how channel attribution is calculated starting July 19, 2022.</AlertTitle>
          <AlertDescription>Channel analytics before this date have not changed.</AlertDescription>
          <AlertAction><Button variant="link" onClick={() => toast("Opening the help article")}>Learn more</Button></AlertAction>
        </Alert>
      )}
      <h3 className="text-base font-semibold text-foreground">Performance</h3>
      <ChartContainer config={config} className="aspect-auto h-64 w-full">
        <LineChart data={data}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={6} label={{ value: "Week beginning", position: "insideBottom", offset: -4, className: "fill-muted-foreground text-xs" }} height={40} />
          <YAxis width={40} tickLine={false} axisLine={false} label={{ value: view === "types" ? "Engagements" : "Page views", angle: -90, position: "insideLeft", offset: 4, className: "fill-muted-foreground text-xs" }} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <ChartLegend verticalAlign="bottom" content={<ChartLegendContent />} />
          {plotted.map(name => (
            <Line key={name} type="monotone" dataKey={name} stroke={`var(--color-${name})`} strokeWidth={2} dot={false} />
          ))}
        </LineChart>
      </ChartContainer>
      <Table>
        <TableHeader>
          <TableRow><TableHead>{view === "types" ? "Engagement type" : "Channel"}</TableHead><TableHead className="text-right">Total</TableHead></TableRow>
        </TableHeader>
        <TableBody>
          {datasets.map(name => (
            <TableRow key={name}><TableCell>{name}</TableCell><TableCell className="text-right tabular-nums">{totalOf(name).toLocaleString()}</TableCell></TableRow>
          ))}
          {view === "channels" && CHANNEL_SUB_DATA.map(name => (
            <TableRow key={name}><TableCell className="ps-6 text-muted-foreground">{name}</TableCell><TableCell className="text-right tabular-nums">{totalOf(name).toLocaleString()}</TableCell></TableRow>
          ))}
        </TableBody>
      </Table>
    </SectionCard>
  )
}

function AnalyticsTab({ listingId }: { listingId: string }) {
  const [report, setReport] = React.useState("industry")
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-xl font-semibold text-foreground">Listing analytics</h2>
        <ToggleGroup type="single" variant="outline" value={report} onValueChange={v => typeof v === "string" && v && setReport(v)} aria-label="Analytics report">
          <ToggleGroupItem value="industry">Companies viewing this listing</ToggleGroupItem>
          <ToggleGroupItem value="engagement">Listing engagement</ToggleGroupItem>
        </ToggleGroup>
      </div>
      {report === "industry" ? <CompaniesByIndustry listingId={listingId} /> : <ListingEngagement listingId={listingId} />}
    </div>
  )
}

// ── Sharing ───────────────────────────────────────────────────────────────────

function SharingTab({ listing }: { listing: MarketListing }) {
  const [channel, setChannel] = React.useState("web")
  const [content, setContent] = React.useState("listing")
  const link = trackingLink(listing.id, channel, content)
  const copy = () => { void navigator.clipboard?.writeText(link); toast("Link copied to clipboard!") }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <section className={cn(cardBase, "flex flex-col gap-4")}>
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-xl font-semibold text-foreground">Channel-tracking links</h2>
          <Button variant="secondary" onClick={() => toast("Downloading channel-tracking links")}><Download />Download .CSV</Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Track your listing activity back to a specific referring medium, like a brochure or a marketing email. Analytics can be viewed in the Listing Traffic chart.
        </p>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <Field className="sm:max-w-56">
            <TipLabel tip="Where you will be using this link.">Channel type</TipLabel>
            <Choice label="Channel type" items={CHANNEL_TYPES} value={channel} onChange={setChannel} />
          </Field>
          <Field className="sm:w-auto">
            <FieldLabel>Content</FieldLabel>
            <ToggleGroup type="single" variant="outline" value={content} onValueChange={v => typeof v === "string" && v && setContent(v)} aria-label="Content">
              <ToggleGroupItem value="listing">Listing</ToggleGroupItem>
              {listing.hasVideo && <ToggleGroupItem value="video">Video</ToggleGroupItem>}
              {listing.has3dTour && <ToggleGroupItem value="3d_tour">3D tour</ToggleGroupItem>}
            </ToggleGroup>
          </Field>
        </div>
        <Button variant="outline" className="h-auto justify-start whitespace-normal break-all py-2 text-start font-normal" onClick={copy} aria-label="Copy generated link">
          {link}
        </Button>
        <div className="flex justify-end">
          <Button onClick={copy}><Link2 />Copy link</Button>
        </div>
      </section>
    </div>
  )
}

// ── Preview ───────────────────────────────────────────────────────────────────

function PreviewTab({ listing, status, buildingLive, onPublish, onOpenBuilding }: {
  listing: MarketListing; status: MarketListingStatus; buildingLive: boolean
  onPublish: () => void; onOpenBuilding: (id: string) => void
}) {
  const image = ASSET_DETAILS[listing.buildingId]?.image
  const publishBtn = (label: string) => (
    <Button disabled={status === "ready_for_approval" && !buildingLive} onClick={onPublish}>{label}</Button>
  )
  return (
    <div className="flex flex-col gap-4">
      <Alert>
        <Info />
        <AlertTitle>
          {status === "ready_for_approval" && "This is a preview. Listing has not been published yet."}
          {status === "on_market" && "Listing is live."}
          {status === "off_market" && "Listing is off market but link is still accessible."}
          {status === "unlisted" && "This listing is not published."}
        </AlertTitle>
        <AlertAction>
          {status === "ready_for_approval" && (buildingLive ? publishBtn("Publish listing") : (
            <Tooltip>
              <TooltipTrigger render={<span tabIndex={0} />}>{publishBtn("Publish listing")}</TooltipTrigger>
              <TooltipContent>
                To publish this listing, the associated{" "}
                <Button variant="link" className="h-auto p-0" onClick={() => onOpenBuilding(listing.buildingId)}>building page</Button>{" "}
                needs to be published first
              </TooltipContent>
            </Tooltip>
          ))}
          {status === "on_market" && <Button variant="outline" onClick={() => toast("Opening the public listing in a new window")}><ExternalLink />Preview in new window</Button>}
          {status === "off_market" && publishBtn("Put on market")}
        </AlertAction>
      </Alert>
      <article className={cn(cardBase, "flex flex-col gap-4")}>
        {image ? (
          <img src={image} alt="" className="h-64 w-full rounded-xl object-cover" />
        ) : (
          <Empty><EmptyHeader><EmptyMedia variant="icon"><ImageIcon /></EmptyMedia><EmptyTitle>No photo</EmptyTitle></EmptyHeader></Empty>
        )}
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">{listing.buildingName}</p>
          <h2 className="text-xl font-semibold text-foreground">{listing.floor}, {listing.suite}</h2>
          <p className="text-sm text-muted-foreground">{listing.market}</p>
        </div>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ["Size", `${listing.sizeSf.toLocaleString()} SF`],
            ["Asking rent", listing.askingRent === null ? "Contact for pricing" : `${money(listing.askingRent)}/SF/yr`],
            ["Availability", listing.availabilityLabel],
            ["Space type", listing.spaceType],
            ["Floor composition", listing.floorComposition === "entire" ? "Entire" : "Partial"],
            ["Minimum divisible", `${listing.minimumDivisibleSf.toLocaleString()} SF`],
            ["Maximum contiguous", `${listing.maximumContiguousSf.toLocaleString()} SF`],
            ["Condition", listing.condition ?? "Not set"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="text-sm font-medium text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">Corner suite with skyline views.</p>
      </article>
    </div>
  )
}

// ── Header actions ────────────────────────────────────────────────────────────

function TourbookButton({ listingId }: { listingId: string }) {
  const [books, setBooks] = React.useState(() => MARKET_TOURBOOKS.map(t => ({ id: t.id, name: t.name, has: t.listingIds.includes(listingId) })))
  const [creating, setCreating] = React.useState(false)
  const [name, setName] = React.useState("")
  const inAny = books.some(b => b.has)
  const error = !creating ? "" : name.trim() === "" ? "Please provide a tourbook name" : name.length > 90 ? "Title cannot be more than 90 characters" : ""

  const create = () => {
    if (error || !name.trim()) return
    setBooks(prev => [{ id: `new-${prev.length}`, name: name.trim(), has: true }, ...prev])
    setName(""); setCreating(false)
    toast("Tourbook created")
  }

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="secondary" />}>
        <BookOpen className={cn(inAny && "fill-current")} />Add to tourbook
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-foreground">Add to tourbook</h3>
          <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto">
            {books.map(b => (
              <li key={b.id}>
                <Field orientation="horizontal">
                  <Checkbox id={`tb-${b.id}`} checked={b.has} onCheckedChange={c => setBooks(prev => prev.map(x => x.id === b.id ? { ...x, has: c === true } : x))} />
                  <FieldLabel htmlFor={`tb-${b.id}`}>{b.name}</FieldLabel>
                </Field>
              </li>
            ))}
          </ul>
          {creating ? (
            <Field data-invalid={Boolean(error) || undefined}>
              <FieldLabel htmlFor="tb-name">Create a tourbook</FieldLabel>
              <Input id="tb-name" value={name} aria-invalid={Boolean(error)} onChange={e => setName(e.target.value)} />
              {error && <FieldError>{error}</FieldError>}
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => { setCreating(false); setName("") }}>Cancel</Button>
                <Button onClick={create}>Create</Button>
              </div>
            </Field>
          ) : (
            <Button variant="outline" onClick={() => setCreating(true)}><Plus />Create a tourbook</Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function MarketListingProfilePage({ listingId, onBack, onOpenBuilding }: {
  listingId: string
  onBack: () => void
  onOpenBuilding: (id: string) => void
}) {
  const listing = getListing(listingId)
  if (!listing) {
    return (
      <div className="flex flex-col gap-4 pb-8">
        <PageBreadcrumb crumbs={[{ label: "Listings", onClick: onBack }, { label: "Listing not found" }]} />
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon"><AlertCircle /></EmptyMedia>
            <EmptyTitle>Listing not found</EmptyTitle>
            <EmptyDescription>This listing no longer exists or you do not have access to it.</EmptyDescription>
          </EmptyHeader>
          <Button variant="outline" onClick={onBack}>Back to listings</Button>
        </Empty>
      </div>
    )
  }
  return <ListingProfile key={listing.id} listing={listing} onBack={onBack} onOpenBuilding={onOpenBuilding} />
}

function ListingProfile({ listing, onBack, onOpenBuilding }: { listing: MarketListing; onBack: () => void; onOpenBuilding: (id: string) => void }) {
  const [status, setStatus] = React.useState<MarketListingStatus>(listing.status)
  const [editOpen, setEditOpen] = React.useState(false)
  const [termsOpen, setTermsOpen] = React.useState(false)
  const [termsAccepted, setTermsAccepted] = React.useState(false)
  const [issueDismissed, setIssueDismissed] = React.useState(false)

  const building = getBuilding(listing.buildingId)
  const buildingLive = building?.status === "live"
  const image = ASSET_DETAILS[listing.buildingId]?.image
  const canEdit = status === "ready_for_approval" || status === "on_market" || status === "off_market"

  const tabs = status === "on_market"
    ? [{ value: "analytics", label: "Analytics" }, { value: "sharing", label: "Sharing" }, { value: "preview", label: "Preview" }]
    : status === "unlisted"
      ? [{ value: "analytics", label: "Analytics" }]
      : [{ value: "preview", label: "Preview" }, { value: "analytics", label: "Analytics" }]
  const [tab, setTab] = React.useState(tabs[0].value)
  const activeTab = tabs.some(t => t.value === tab) ? tab : tabs[0].value

  const openEdit = () => { if (termsAccepted) setEditOpen(true); else setTermsOpen(true) }
  const publish = () => { setStatus("on_market"); toast("Listing has been published and is now on market.") }
  const takeOffMarket = () => { setStatus("off_market"); toast("Listing is now off market.") }

  return (
    <div className="flex flex-col gap-4 pb-8">
      <PageBreadcrumb crumbs={[{ label: "Listings", onClick: onBack }, { label: listing.name }]} />

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          {image && <img src={image} alt="" className="size-16 shrink-0 rounded-lg object-cover" />}
          <div className="flex min-w-0 flex-col gap-1">
            <Button variant="link" className="h-auto justify-start p-0 text-sm text-muted-foreground" onClick={() => onOpenBuilding(listing.buildingId)}>
              {listing.buildingName}<ExternalLink />
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-foreground">{listing.floor}, {listing.suite}</h1>
              {status !== "ready_for_approval" && canEdit && (
                <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label="Open the public listing" onClick={() => toast("Opening the public listing")}><ExternalLink /></Button>
              )}
              <Badge variant={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && <Button variant="secondary" onClick={openEdit}><Pencil />Edit listing</Button>}
          <TourbookButton listingId={listing.id} />
          {status === "on_market" && (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button />}><Share2 />Share</DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => toast("Opening the email share dialog")}>Email</DropdownMenuItem>
                <DropdownMenuItem onClick={() => toast("Personal link created")}>Personal link</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {status === "off_market" && <Button onClick={() => { setStatus("on_market"); toast("Published listing successfully") }}>Publish listing</Button>}
          {status === "on_market" && (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="text-muted-foreground" aria-label="More actions" />}><MoreHorizontal /></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem variant="destructive" onClick={takeOffMarket}>Take listing off market</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </header>

      {listing.dataIssue && !issueDismissed && status !== "unlisted" && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Availability status is marked as not available but the listing is currently active.</AlertTitle>
          <AlertDescription>
            Please{" "}
            <Button variant="link" className="h-auto p-0 text-destructive" onClick={() => { openEdit(); }}>update the availability status</Button>
            {" "}or take the listing off market if it is not available anymore.
          </AlertDescription>
          <AlertAction>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => {
                if (status === "on_market") { setStatus("off_market"); toast("Listing was successfully taken off market.") }
                else { setIssueDismissed(true); toast("Listing was successfully removed.") }
              }}>{status === "on_market" ? "Take listing off market" : "Remove listing"}</Button>
            </div>
          </AlertAction>
        </Alert>
      )}

      <Tabs value={activeTab} onValueChange={v => setTab(v as string)} className="w-full">
        <TabsList variant="line" className="mb-4 max-w-full justify-start overflow-x-auto">
          {tabs.map(t => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="preview">
          <PreviewTab listing={listing} status={status} buildingLive={buildingLive} onPublish={publish} onOpenBuilding={onOpenBuilding} />
        </TabsContent>
        <TabsContent value="analytics"><AnalyticsTab listingId={listing.id} /></TabsContent>
        <TabsContent value="sharing"><SharingTab listing={listing} /></TabsContent>
      </Tabs>

      <AlertDialog open={termsOpen} onOpenChange={setTermsOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Marketplace content terms</AlertDialogTitle>
            <AlertDialogDescription>{CONTENT_TERMS}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setTermsAccepted(true); setTermsOpen(false); setEditOpen(true) }}>Agree</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <EditListingSheet
        listing={listing} open={editOpen} onOpenChange={setEditOpen}
        onSaved={removed => { if (removed) setStatus("off_market") }}
      />
    </div>
  )
}
