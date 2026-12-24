import * as React from "react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { saveExportFile, useExportAbstract, type AbstractCategory, type AbstractField, type AbstractSection, type AbstractTable, type AbstractView, type Citation, type ExportKind } from "@/api/abstract"
import { UploadDialog, type UploadDialogProps } from "@/components/abstraction/upload-dialog"
import { sectionCountSuffix } from "@/data/abstraction"
import { waitAtLeast } from "./use-min-delay"
import { FieldGrid, ScheduleTable } from "./abstract-fields"
import { Briefcase, Building2, CircleDollarSign, Download, FileSpreadsheet, ChevronRight, FileType2, KeyRound, Scale, Search, Upload, type LucideIcon } from "lucide-react"

const CATEGORY_ICON: Record<string, LucideIcon> = {
  overview: Building2,
  economics: CircleDollarSign,
  rights: KeyRound,
  operations: Briefcase,
  legal: Scale,
}

export const EXPORT_FAILED_COPY = "Unable to download abstract. Please try again."
/** How long the Downloading label shows in mock mode, so the busy state is visible. */
const EXPORT_BUSY_MS = 700

/** A section that repeats (several suites) is told apart by its instance number. */
const sectionId = (s: AbstractSection) => (s.instance ? `${s.key}.${s.instance}` : s.key)

export type { ExportKind }

export interface AbstractExportMenuProps {
  abstract: AbstractView
  hideSilent: boolean
  className?: string
}

/** Download menu. The export runs through useExportAbstract (a server job in live mode, built in the browser in mock mode). Shows "Downloading..." while busy. */
export const AbstractExportMenu = React.forwardRef<HTMLButtonElement, AbstractExportMenuProps>(function AbstractExportMenu({ abstract, hideSilent, className }, ref) {
  const [busy, setBusy] = React.useState<ExportKind | null>(null)
  const exporter = useExportAbstract()
  const run = async (kind: ExportKind) => {
    setBusy(kind)
    const [result] = await Promise.all([exporter.mutate(abstract, kind, { hideSilent }), waitAtLeast(EXPORT_BUSY_MS)])
    setBusy(null)
    if (!result.ok) { toast.error(EXPORT_FAILED_COPY); return }
    try {
      saveExportFile(result.value)
      toast.success(`Downloaded ${result.value.fileName}`)
    } catch {
      toast.error(EXPORT_FAILED_COPY)
    }
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button ref={ref} variant="outline" className={className} disabled={busy !== null} aria-busy={busy !== null} />}>
        {busy ? <Spinner /> : <Download />}{busy ? "Downloading..." : "Download"}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem className="gap-2 text-sm" onClick={() => run("pdf")}><FileType2 className="size-3.5" />Download as PDF</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="gap-2 text-sm" onClick={() => run("excel")}><FileSpreadsheet className="size-3.5" />Download as Excel</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
})

export interface AbstractSummaryTabProps {
  abstract: AbstractView
  onOpen: (c: Citation) => void
  /** Search text and the silent fields switch. Held by the page so they survive tab changes; local state is used when omitted. */
  search?: string
  onSearchChange?: (v: string) => void
  hideSilent?: boolean
  onHideSilentChange?: (v: boolean) => void
  /** When set, the toolbar shows the Upload document(s) button, which opens the upload dialog. */
  upload?: { assetName: string; tenantName: string; onSubmit: UploadDialogProps["onSubmit"]; stageIndex?: number }
  className?: string
}

/** Last path segment with dash and underscore normalised, so "total_rentable_area" matches "rentable area". */
const keyText = (path: string) => (path.split(".").pop() ?? path).replace(/[-_]/g, " ")
/** Matches the candidate or its plural, so "lease" finds "leases". */
const pluralOf = (w: string) => (/[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : /(s|x|ch|sh)$/.test(w) ? `${w}es` : `${w}s`)
const matchesTerm = (term: string, candidates: string[]) => candidates.some(c => { const n = c.toLowerCase(); return n.includes(term) || pluralOf(n).includes(term) })

/** The abstract itself: search, the hide silent fields switch, download and collapsible categories and sections. */
export const AbstractSummaryTab = React.forwardRef<HTMLDivElement, AbstractSummaryTabProps>(function AbstractSummaryTab({ abstract, onOpen, search: searchProp, onSearchChange, hideSilent: hideSilentProp, onHideSilentChange, upload, className }, ref) {
  const [uploadOpen, setUploadOpen] = React.useState(false)
  // Search and the silent fields switch only exist when the silent fields flag is on. With it off, silent fields show.
  const toggleEnabled = abstract.flags.silentFieldsToggle
  const [searchLocal, setSearchLocal] = React.useState("")
  const [hideSilentLocal, setHideSilentLocal] = React.useState(false)
  const searchRaw = searchProp ?? searchLocal
  const hideSilentRaw = hideSilentProp ?? hideSilentLocal
  const setSearch = (v: string) => { setSearchLocal(v); onSearchChange?.(v) }
  const setHideSilent = (v: boolean) => { setHideSilentLocal(v); onHideSilentChange?.(v) }
  const search = toggleEnabled ? searchRaw : ""
  const hideSilent = toggleEnabled && hideSilentRaw
  const [manualOpen, setManualOpen] = React.useState<string[]>(() => abstract.categories.map(c => c.key))
  const [closedSections, setClosedSections] = React.useState<string[]>([])
  const q = search.trim().toLowerCase()

  // A match shows its branch and opens only the ancestors needed to reveal it, never the match's own contents.
  const { categories, forcedCategories, forcedSections, rowFilter } = React.useMemo(() => {
    const forcedCategories = new Set<string>()
    const forcedSections = new Set<string>()
    const rowFilter = new Map<string, number[]>()
    const out: AbstractCategory[] = []
    for (const c of abstract.categories) {
      const catMatch = !!q && matchesTerm(q, [keyText(c.key), c.label])
      const sections: AbstractSection[] = []
      for (const s of c.sections) {
        const secMatch = catMatch || (!!q && matchesTerm(q, [keyText(s.key), s.label]))
        const visible = s.fields.filter(f => !hideSilent || !f.silent)
        const fieldHits = q ? visible.filter(f => matchesTerm(q, [keyText(f.path), f.label, f.silent ? "silent" : f.value])) : visible
        // A table matches by its own label or path, or by any cell label or value, in which case only the matching rows show.
        const tableHits: AbstractTable[] = []
        for (const t of s.tables ?? []) {
          if (!q || secMatch || matchesTerm(q, [keyText(t.path), t.label])) { tableHits.push(t); continue }
          const idx = t.rows.flatMap((r, i) => (t.columns.some(c => matchesTerm(q, [c.label, r[c.key]?.value ?? ""])) ? [i] : []))
          if (idx.length > 0) { tableHits.push(t); rowFilter.set(t.path, idx) }
        }
        const fields = q && !secMatch ? fieldHits : visible
        if (fields.length === 0 && tableHits.length === 0) continue
        if (q && (fieldHits.length > 0 || tableHits.length > 0) && !secMatch) forcedSections.add(`${c.key}/${sectionId(s)}`)
        sections.push({ ...s, fields, tables: tableHits })
      }
      if (sections.length === 0) continue
      if (q) forcedCategories.add(c.key)
      out.push({ ...c, sections })
    }
    return { categories: out, forcedCategories, forcedSections, rowFilter }
  }, [abstract, hideSilent, q])

  // While searching, only the ancestors of a match are open. Clearing the search restores the manual state.
  const openValue = q ? Array.from(forcedCategories) : manualOpen
  const sectionOpen = (key: string) => (q ? forcedSections.has(key) : !closedSections.includes(key))
  const assetName = abstract.property.name
  const appliesTo = React.useCallback((f: AbstractField) => (f.path.startsWith("operations.") && (f.key === "parking" || f.key === "signage") ? assetName : undefined), [assetName])

  return (
    <div ref={ref} className={cn("flex flex-col gap-4", className)}>
      <div className="flex flex-wrap items-center gap-3">
        {toggleEnabled && (
          <>
            <InputGroup className="max-w-sm">
              <InputGroupAddon><Search /></InputGroupAddon>
              <InputGroupInput value={searchRaw} onChange={e => setSearch(e.target.value)} placeholder="Search the abstract…" aria-label="Search the abstract" />
            </InputGroup>
            <div className="flex items-center gap-2">
              <Switch id="abstract-silent" size="sm" checked={!hideSilentRaw} onCheckedChange={c => setHideSilent(!c)} />
              <Label htmlFor="abstract-silent" className="font-normal">Silent fields</Label>
            </div>
          </>
        )}
        <div className="ml-auto flex items-center gap-2">
          <AbstractExportMenu abstract={abstract} hideSilent={hideSilent} />
          {upload && <Button variant="outline" onClick={() => setUploadOpen(true)}><Upload />Upload document(s)</Button>}
        </div>
      </div>
      {upload && <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} assetName={upload.assetName} tenantName={upload.tenantName} onSubmit={upload.onSubmit} stageIndex={upload.stageIndex} />}

      {categories.length === 0 ? (
        <Empty><EmptyHeader><EmptyDescription>No fields match your search.</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <Accordion multiple value={openValue} onValueChange={v => { if (!q) setManualOpen(v as string[]) }}>
          {categories.map(c => {
            const Icon = CATEGORY_ICON[c.key]
            return (
              <AccordionItem key={c.key} value={c.key}>
                <AccordionTrigger className="items-center text-base font-semibold">
                  <span className="flex items-center gap-2">{Icon && <Icon className="size-4 text-muted-foreground" aria-hidden="true" />}{c.label}</span>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="flex flex-col gap-5">
                    {c.sections.map(s => {
                      const sk = `${c.key}/${sectionId(s)}`
                      return (
                        <Collapsible
                          key={sectionId(s)}
                          render={<section aria-label={s.label} className="flex flex-col gap-1" />}
                          open={sectionOpen(sk)}
                          onOpenChange={o => { if (!q) setClosedSections(prev => (o ? prev.filter(k => k !== sk) : [...prev, sk])) }}
                        >
                          <h3 className="text-sm font-semibold text-foreground">
                            <CollapsibleTrigger className="group/section flex items-center gap-1 text-left">
                              <ChevronRight className="size-3.5 text-muted-foreground transition-transform group-data-[panel-open]/section:rotate-90" aria-hidden="true" />
                              {sectionCountSuffix(s.label, s.instanceCount ?? 0)}
                            </CollapsibleTrigger>
                          </h3>
                          <CollapsibleContent className="flex flex-col gap-1">
                            {s.fields.length > 0 && <FieldGrid fields={s.fields} docs={abstract.documents} onOpen={onOpen} appliesTo={appliesTo} />}
                            {s.tables?.map(t => <ScheduleTable key={t.path} table={t} rowIndexes={rowFilter.get(t.path)} docs={abstract.documents} onOpen={onOpen} />)}
                          </CollapsibleContent>
                        </Collapsible>
                      )
                    })}
                  </div>
                </AccordionContent>
              </AccordionItem>
            )
          })}
        </Accordion>
      )}
    </div>
  )
})
