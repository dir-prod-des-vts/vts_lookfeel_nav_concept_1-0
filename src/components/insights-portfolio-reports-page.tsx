import * as React from "react"
import { toast } from "sonner"
import { cardBase } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { FilterMenu, type FilterMenuData, type FilterMenuValue } from "@/components/blocks/filter-menu"
import { ArrowDown, ArrowUp, Copy, Download, FileSpreadsheet, FileText, Info, Pencil, Plus, Trash2 } from "lucide-react"
import {
  ASSET_LAYOUT_OPTIONS, ASSET_PROFILE_SECTIONS, BUDGET_OPTIONS, COMMENT_OPTIONS, DAYS_OPTIONS, DEAL_DETAIL_COLUMNS,
  DEAL_STAGES, FILTER_OPTIONS, FORMAT_OPTIONS, GROUP_OPTIONS, PORTFOLIO_REPORTS, PROPOSAL_DETAIL_COLUMNS,
  REPORT_ASSETS, SAVED_TEMPLATES, SELECT_ASSETS_TOOLTIP, SORT_OPTIONS, TENANCY_COLUMNS,
  type PortfolioReport,
} from "@/lib/insights-portfolio-reports-data"

// ── Filters ───────────────────────────────────────────────────────────────────

const opts = (values: string[]) => values.map(v => ({ id: v, label: v }))
const options = (id: string, label: string, values: string[], pinned = false) =>
  ({ type: "options" as const, id, label, options: opts(values), pinned })

const FILTER_DATA: FilterMenuData = {
  savedViews: [],
  groups: [
    {
      label: "Deals",
      fields: [
        options("days", "Days", DAYS_OPTIONS, true),
        options("daysWithActivity", "Days with activity", DAYS_OPTIONS),
        options("retailDealTypes", "Retail deal types", FILTER_OPTIONS.retailDealTypes),
        options("retailSpaceTypes", "Retail space types", FILTER_OPTIONS.retailSpaceTypes),
        options("monthToMonth", "Month to month", FILTER_OPTIONS.monthToMonth),
      ],
    },
    {
      label: "Assets",
      fields: [
        options("assets", "Assets", REPORT_ASSETS, true),
        options("owners", "Property owners", FILTER_OPTIONS.owners),
        options("assetManagers", "Asset managers", FILTER_OPTIONS.assetManagers),
        options("propertyTypes", "Property types", FILTER_OPTIONS.propertyTypes),
        options("funds", "Funds", FILTER_OPTIONS.funds),
        options("clients", "Clients", FILTER_OPTIONS.clients),
        options("jvPartners", "JV partners", FILTER_OPTIONS.jvPartners),
      ],
    },
    {
      label: "Location",
      fields: [
        options("regions", "Regions", FILTER_OPTIONS.regions),
        options("markets", "Markets", FILTER_OPTIONS.markets),
        options("submarkets", "Submarkets", FILTER_OPTIONS.submarkets),
        options("cities", "Cities", FILTER_OPTIONS.cities),
      ],
    },
  ],
}

const PINNED_FIELDS = ["days", "assets"]

// ── Small local helpers ───────────────────────────────────────────────────────

function toggleIn(list: string[], item: string, on: boolean) {
  return on ? [...list, item] : list.filter(i => i !== item)
}

function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <Field orientation="horizontal">
      <Checkbox checked={checked} onCheckedChange={v => onChange(v === true)} />
      <FieldLabel>{label}</FieldLabel>
    </Field>
  )
}

function CheckGrid({ items, selected, onChange }: { items: string[]; selected: string[]; onChange: (next: string[]) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {[...items].sort((a, b) => a.localeCompare(b)).map(i => (
        <CheckRow key={i} label={i} checked={selected.includes(i)} onChange={on => onChange(toggleIn(selected, i, on))} />
      ))}
    </div>
  )
}

function SelectField({ label, value, items, onChange, description }: {
  label: string; value: string; items: string[]; onChange: (v: string) => void; description?: string
}) {
  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <Select items={items.map(i => ({ value: i, label: i }))} value={value} onValueChange={v => v && onChange(v as string)}>
        <SelectTrigger className="w-full" aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent>{items.map(i => <SelectItem key={i} value={i}>{i}</SelectItem>)}</SelectContent>
      </Select>
      {description && <FieldDescription>{description}</FieldDescription>}
    </Field>
  )
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={cardBase}>
      <FieldSet>
        <FieldLegend>{title}</FieldLegend>
        <FieldGroup>{children}</FieldGroup>
      </FieldSet>
    </section>
  )
}

// ── Leasing activity Excel settings dialog ────────────────────────────────────

const NAV_SECTIONS = ["Report template(s)", "Date and deal filters", "Deal and proposal details", "Sort and group", "Format options"] as const
type NavSection = (typeof NAV_SECTIONS)[number]

function LeasingExcelDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [section, setSection] = React.useState<NavSection>("Report template(s)")
  const [dirty, setDirty] = React.useState(false)
  const touch = () => setDirty(true)

  const [templates, setTemplates] = React.useState<string[]>(SAVED_TEMPLATES)
  const [selectedTemplate, setSelectedTemplate] = React.useState(SAVED_TEMPLATES[0])
  const [editing, setEditing] = React.useState<string | null>(null)
  const [editName, setEditName] = React.useState("")
  const [deleting, setDeleting] = React.useState<string | null>(null)

  const [lastUpdated, setLastUpdated] = React.useState(DAYS_OPTIONS[2])
  const [stageUpdate, setStageUpdate] = React.useState(DAYS_OPTIONS[2])
  const [stages, setStages] = React.useState<string[]>(DEAL_STAGES)

  const [dealCols, setDealCols] = React.useState<string[]>(DEAL_DETAIL_COLUMNS.slice(0, 8))
  const [propCols, setPropCols] = React.useState<string[]>(["Proposal by", "Size", "Base rent", "NER"])
  const [comments, setComments] = React.useState(COMMENT_OPTIONS[1])
  const [commentFrom, setCommentFrom] = React.useState("")
  const [commentTo, setCommentTo] = React.useState("")
  const [budget, setBudget] = React.useState(BUDGET_OPTIONS[0])

  const [starred, setStarred] = React.useState(true)
  const [sorting, setSorting] = React.useState(SORT_OPTIONS[0])
  const [grouping, setGrouping] = React.useState(GROUP_OPTIONS[0])

  const [formats, setFormats] = React.useState<string[]>([FORMAT_OPTIONS[0]])
  const [layout, setLayout] = React.useState(ASSET_LAYOUT_OPTIONS[0].value)

  const custom = comments === "Show comments between two specified dates"
  const errors: string[] = []
  if (custom && !commentFrom) errors.push("Start date is required in comments setting")
  if (custom && !commentTo) errors.push("End date is required in comments setting")
  if (custom && commentFrom && commentTo && commentTo < commentFrom) errors.push("End date is invalid in comments setting")
  const noColumns = dealCols.length + propCols.length === 0

  const set = <T,>(setter: (v: T) => void) => (v: T) => { setter(v); touch() }
  const addStage = (s: string, on: boolean) => { setStages(prev => (on ? [...prev, s] : prev.filter(x => x !== s))); touch() }
  const moveStage = (i: number, dir: -1 | 1) => {
    setStages(prev => {
      const next = [...prev]
      const j = i + dir
      if (j < 0 || j >= next.length) return prev
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
    touch()
  }

  const commitName = () => {
    if (editing === null) return
    const name = editName.trim()
    if (name) {
      setTemplates(prev => prev.map(t => (t === editing ? name : t)))
      if (selectedTemplate === editing) setSelectedTemplate(name)
    } else {
      setTemplates(prev => prev.filter(t => t !== editing))
    }
    setEditing(null)
  }
  const create = () => { setTemplates(prev => [...prev, ""]); setEditing(""); setEditName("") }
  const duplicate = (t: string) => setTemplates(prev => [...prev, `${t} copy`])
  const confirmDelete = () => {
    if (!deleting) return
    setTemplates(prev => prev.filter(t => t !== deleting))
    toast.success("Successfully deleted the setting")
    setDeleting(null)
  }

  const doExport = () => {
    toast.success("Export will be delivered to your email inbox")
    onOpenChange(false)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-4xl">
          <DialogHeader className="p-4">
            <DialogTitle>Leasing activity Excel settings</DialogTitle>
            <DialogDescription>Choose what appears in your leasing activity report.</DialogDescription>
          </DialogHeader>
          <div className="flex min-h-0 flex-1 gap-4 border-y p-4">
            <nav aria-label="Settings sections" className="flex w-56 shrink-0 flex-col gap-1">
              {NAV_SECTIONS.map(s => (
                <Button key={s} variant={section === s ? "secondary" : "ghost"} className="justify-start" onClick={() => setSection(s)}>
                  {s}
                </Button>
              ))}
              {dirty && (
                <Alert>
                  <AlertDescription>You have unsaved changes for this template.</AlertDescription>
                </Alert>
              )}
              <Button variant="outline" disabled={!dirty} onClick={() => { setDirty(false); toast.success("Success! The current settings file has been updated.") }}>
                Update template
              </Button>
            </nav>
            <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto">
              {errors.length > 0 && (
                <Alert variant="destructive">
                  <AlertDescription>{errors.join(". ")}</AlertDescription>
                </Alert>
              )}

              {section === "Report template(s)" && (
                <SectionCard title="Select report template">
                  <div>
                    <Button variant="ghost" disabled={editing !== null} onClick={create}><Plus />Create template</Button>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-xs text-muted-foreground">
                    <span>Saved template name</span><span>Rename</span><span>Duplicate</span><span>Delete</span>
                  </div>
                  <RadioGroup value={selectedTemplate} onValueChange={v => { setSelectedTemplate(v as string); setDirty(false) }}>
                    {templates.map(t => (
                      <div key={t || "new"} className="grid grid-cols-4 items-center gap-2">
                        {editing === t ? (
                          <Input autoFocus value={editName} aria-label="Template name" placeholder="Template name"
                            onChange={e => setEditName(e.target.value)} onBlur={commitName}
                            onKeyDown={e => e.key === "Enter" && commitName()} />
                        ) : (
                          <Field orientation="horizontal">
                            <RadioGroupItem value={t} />
                            <FieldLabel>{t}</FieldLabel>
                          </Field>
                        )}
                        <Button variant="ghost" size="icon-sm" aria-label={`Rename ${t}`} disabled={editing !== null}
                          onClick={() => { setEditing(t); setEditName(t) }}><Pencil /></Button>
                        <Button variant="ghost" size="icon-sm" aria-label={`Duplicate ${t}`} disabled={editing !== null}
                          onClick={() => duplicate(t)}><Copy /></Button>
                        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${t}`} disabled={editing !== null}
                          onClick={() => setDeleting(t)}><Trash2 /></Button>
                      </div>
                    ))}
                  </RadioGroup>
                </SectionCard>
              )}

              {section === "Date and deal filters" && (
                <SectionCard title="Date and stage filters">
                  <FieldDescription>Filter your leasing activity using date-updated filters.</FieldDescription>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <SelectField label="Last updated" value={lastUpdated} items={DAYS_OPTIONS} onChange={set(setLastUpdated)} />
                    <SelectField label="Stage update" value={stageUpdate} items={DAYS_OPTIONS} onChange={set(setStageUpdate)} />
                  </div>
                  <FieldDescription>
                    Choose which deal stages appear and the order they appear in your report. Deal stages that are not selected in the deal stage filter will not appear in the report.
                  </FieldDescription>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FieldSet>
                      <FieldLegend variant="label">Deal stages</FieldLegend>
                      {DEAL_STAGES.map(s => (
                        <CheckRow key={s} label={s} checked={stages.includes(s)} onChange={on => addStage(s, on)} />
                      ))}
                    </FieldSet>
                    <FieldSet>
                      <FieldLegend variant="label">Stage order</FieldLegend>
                      {stages.map((s, i) => (
                        <div key={s} className="flex items-center gap-2">
                          <Badge variant="secondary">{i + 1}</Badge>
                          <span className="flex-1 text-sm">{s}</span>
                          <Button variant="ghost" size="icon-sm" aria-label={`Move ${s} up`} disabled={i === 0} onClick={() => moveStage(i, -1)}><ArrowUp /></Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Move ${s} down`} disabled={i === stages.length - 1} onClick={() => moveStage(i, 1)}><ArrowDown /></Button>
                        </div>
                      ))}
                    </FieldSet>
                  </div>
                </SectionCard>
              )}

              {section === "Deal and proposal details" && (
                <>
                  <SectionCard title="Deal details">
                    <FieldDescription>Select the deal details that will appear in your report.</FieldDescription>
                    <CheckGrid items={DEAL_DETAIL_COLUMNS} selected={dealCols} onChange={set(setDealCols)} />
                    <FieldDescription>Select the comments that will appear in your report.</FieldDescription>
                    <SelectField label="Show comments" value={comments} items={COMMENT_OPTIONS} onChange={set(setComments)} />
                    {custom && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field>
                          <FieldLabel>From</FieldLabel>
                          <Input type="date" value={commentFrom} onChange={e => set(setCommentFrom)(e.target.value)} />
                        </Field>
                        <Field>
                          <FieldLabel>To</FieldLabel>
                          <Input type="date" value={commentTo} onChange={e => set(setCommentTo)(e.target.value)} />
                        </Field>
                      </div>
                    )}
                    <FieldDescription className="flex items-center gap-1">
                      Select the budget that will appear in your report.
                      <Tooltip>
                        <TooltipTrigger render={<Button variant="ghost" size="icon-xs" aria-label="Budget information" />}><Info /></TooltipTrigger>
                        <TooltipContent>Only display budgets that you have access to.</TooltipContent>
                      </Tooltip>
                    </FieldDescription>
                    <SelectField label="Show budget" value={budget} items={BUDGET_OPTIONS} onChange={set(setBudget)} />
                  </SectionCard>
                  <SectionCard title="Proposal details">
                    <FieldDescription>Select the proposal details that will appear in your report.</FieldDescription>
                    <CheckGrid items={PROPOSAL_DETAIL_COLUMNS} selected={propCols} onChange={set(setPropCols)} />
                  </SectionCard>
                </>
              )}

              {section === "Sort and group" && (
                <SectionCard title="Sort and group">
                  <FieldDescription>Select how deals are sorted within each deal stage.</FieldDescription>
                  <CheckRow label="Starred deals on top" checked={starred} onChange={set(setStarred)} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <SelectField label="Deal sorting" value={sorting} items={SORT_OPTIONS} onChange={set(setSorting)}
                      description="Choose how your deals are sorted within each stage." />
                    <SelectField label="Group by" value={grouping} items={GROUP_OPTIONS} onChange={set(setGrouping)} />
                  </div>
                </SectionCard>
              )}

              {section === "Format options" && (
                <SectionCard title="Formatting">
                  <FieldDescription>Select formatting options for your report</FieldDescription>
                  {FORMAT_OPTIONS.map(f => (
                    <CheckRow key={f} label={f} checked={formats.includes(f)} onChange={on => set(setFormats)(toggleIn(formats, f, on))} />
                  ))}
                  <FieldSet>
                    <FieldLegend variant="label">Asset options</FieldLegend>
                    <FieldDescription>Select how you want assets to appear in your report:</FieldDescription>
                    <RadioGroup value={layout} onValueChange={v => set(setLayout)(v as string)}>
                      {ASSET_LAYOUT_OPTIONS.map(o => (
                        <Field key={o.value} orientation="horizontal">
                          <RadioGroupItem value={o.value} />
                          <FieldLabel>{o.label}</FieldLabel>
                        </Field>
                      ))}
                    </RadioGroup>
                  </FieldSet>
                </SectionCard>
              )}
            </div>
          </div>
          <DialogFooter className="mx-0 mb-0 p-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button disabled={noColumns || errors.length > 0} onClick={doExport}>{dirty ? "Save and export" : "Export"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={o => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete setting</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to delete "{deleting}"?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

// ── Checklist export dialogs (asset profile, tenancy schedule) ────────────────

function ChecklistDialog({ open, onOpenChange, title, legend, items, onExport }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; legend?: string; items: string[]; onExport: () => void
}) {
  const [selected, setSelected] = React.useState<string[]>(items)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Choose what to include in the export.</DialogDescription>
        </DialogHeader>
        <FieldSet>
          {legend && <FieldLegend>{legend}</FieldLegend>}
          <div className="grid gap-3 sm:grid-cols-2">
            {items.map(i => (
              <CheckRow key={i} label={i} checked={selected.includes(i)} onChange={on => setSelected(toggleIn(selected, i, on))} />
            ))}
          </div>
        </FieldSet>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onExport}>Export</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Report card ───────────────────────────────────────────────────────────────

function ReportCard({ report, disabled, busy, onExport }: { report: PortfolioReport; disabled: boolean; busy: boolean; onExport: () => void }) {
  const Icon = report.format === "Excel" ? FileSpreadsheet : FileText
  const button = (
    <Button className="w-full" disabled={disabled} onClick={onExport}>
      <Download />
      {busy ? "Exporting" : "Export"}
    </Button>
  )
  return (
    <article className={cardBase}>
      <div className="flex h-full flex-col gap-4">
        <div className="flex items-center gap-3">
          <Badge variant={report.format === "Excel" ? "success" : "info"}><Icon />{report.format}</Badge>
        </div>
        <div className="flex flex-1 flex-col gap-1">
          <h2 className="text-base font-semibold">{report.title}</h2>
          <p className="text-sm text-muted-foreground">{report.description}</p>
        </div>
        {disabled && report.requiresAssets ? (
          <Tooltip>
            <TooltipTrigger render={<span className="w-full" />}>{button}</TooltipTrigger>
            <TooltipContent side="top">{SELECT_ASSETS_TOOLTIP}</TooltipContent>
          </Tooltip>
        ) : button}
      </div>
    </article>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function InsightsPortfolioReportsPage() {
  const [filterValue, setFilterValue] = React.useState<FilterMenuValue>({})
  const [dialog, setDialog] = React.useState<PortfolioReport["opensDialog"]>(null)
  const [exporting, setExporting] = React.useState<string | null>(null)

  const assets = Array.isArray(filterValue.assets) ? (filterValue.assets as string[]) : []
  const isUk = false
  const reports = PORTFOLIO_REPORTS.filter(r => !r.ukOnly || isUk)

  const run = (r: PortfolioReport) => {
    if (r.opensDialog) { setDialog(r.opensDialog); return }
    setExporting(r.id)
    toast("Exporting", { description: "Your report will download when it's ready or we can email it to you instead.", action: { label: "Email report when it's ready", onClick: () => toast.success("Export will be delivered to your email inbox") } })
    window.setTimeout(() => setExporting(null), 1500)
  }

  const exportAssetProfile = () => {
    setDialog(null)
    toast.success(assets.length > 1 ? "You will receive the selected portfolio building pdf over email." : "Your asset profile is downloading.")
  }

  return (
    <div className="space-y-4">
      <FilterMenu data={FILTER_DATA} value={filterValue} onValueChange={setFilterValue} pinnedFields={PINNED_FIELDS} />

      <div className={cardBase}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {reports.map(r => (
            <ReportCard key={r.id} report={r} busy={exporting === r.id} disabled={exporting === r.id || (r.requiresAssets && assets.length === 0)} onExport={() => run(r)} />
          ))}
        </div>
      </div>

      <LeasingExcelDialog open={dialog === "leasing-excel"} onOpenChange={o => !o && setDialog(null)} />
      <ChecklistDialog key="asset" open={dialog === "asset-profile"} onOpenChange={o => !o && setDialog(null)}
        title="Customize asset profile export" items={ASSET_PROFILE_SECTIONS} onExport={exportAssetProfile} />
      <ChecklistDialog key="tenancy" open={dialog === "tenancy"} onOpenChange={o => !o && setDialog(null)}
        title="Customize tenancy schedule export" legend="Columns" items={TENANCY_COLUMNS}
        onExport={() => { setDialog(null); toast.success("Export will be delivered to your email inbox") }} />
    </div>
  )
}
