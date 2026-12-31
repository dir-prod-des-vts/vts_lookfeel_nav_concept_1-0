import * as React from "react"
import { ChevronDownIcon, XIcon, SlidersHorizontal } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { cn, TOGGLE_INACTIVE, TOGGLE_HOVER } from "@/lib/utils"
import { FilterMenu, type FilterMenuData, type FilterMenuSavedView, type FilterMenuSort, type FilterMenuValue } from "@/components/blocks/filter-menu"

// ── Types ─────────────────────────────────────────────────────────────────────

export interface FilterOption {
  label: string
  value: string
  group?: string
}

export interface FilterDef {
  key: string
  label: string
  options: FilterOption[]
}

// ── FilterChip ────────────────────────────────────────────────────────────────
// A single filter pill: outline button trigger → popover with checkboxes.
// Active state: primary-tinted border + bg + count badge.

interface FilterChipProps {
  filter: FilterDef
  selected: string[]
  onToggle: (value: string) => void
  onClear: () => void
  onSelectAll?: (values: string[]) => void
  triggerClassName?: string
}

export function FilterChip({ filter, selected, onToggle, onClear, onSelectAll, triggerClassName }: FilterChipProps) {
  const isActive = selected.length > 0
  const allValues = filter.options.map(o => o.value)
  const allSelected = allValues.every(v => selected.includes(v))
  return (
    <Popover>
      <PopoverTrigger render={<Button
        variant="outline"
        className={cn(
"whitespace-nowrap",
 isActive &&"border-primary bg-primary/10 text-primary",
 triggerClassName
 )}
      />}>
        {filter.label}
        {isActive && (
          <Badge size="icon">
            {selected.length}
          </Badge>
        )}
        <ChevronDownIcon data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-52 p-2">
        <div className="flex items-center justify-between mb-1.5 px-1">
          <span className="text-xs font-semibold text-foreground">{filter.label}</span>
          <div className="flex items-center gap-1">
            {onSelectAll && !allSelected && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSelectAll(allValues)}
                className="h-auto px-1.5 py-0.5 text-muted-foreground"
              >
                All
              </Button>
            )}
            {isActive && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClear}
                className="h-auto px-1.5 py-0.5 text-muted-foreground"
              >
                <XIcon data-icon="inline-start" /> Clear
              </Button>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-0.5">
          {(() => {
            const hasGroups = filter.options.some(o => o.group)
            if (!hasGroups) return filter.options.map((opt) => (
              <label key={opt.value} className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted cursor-pointer text-sm">
                <Checkbox checked={selected.includes(opt.value)} onCheckedChange={() => onToggle(opt.value)} className="size-3.5" />
                {opt.label}
              </label>
            ))
            const groups: { name: string; opts: FilterOption[] }[] = []
            for (const opt of filter.options) {
              const g = opt.group ?? ""
              const existing = groups.find(x => x.name === g)
              if (existing) existing.opts.push(opt)
              else groups.push({ name: g, opts: [opt] })
            }
            return groups.map(({ name, opts }) => (
              <div key={name}>
                {name && <div className="px-2 pt-2 pb-1 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{name}</div>}
                {opts.map(opt => (
                  <label key={opt.value} className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted cursor-pointer text-sm">
                    <Checkbox checked={selected.includes(opt.value)} onCheckedChange={() => onToggle(opt.value)} className="size-3.5" />
                    {opt.label}
                  </label>
                ))}
              </div>
            ))
          })()}
        </div>
      </PopoverContent>
    </Popover>
  )
}

const SEARCH_ID = "_search"

// ── FilterBar ─────────────────────────────────────────────────────────────────
// Renders a row of FilterChips with show-more / show-less and a Clear all link.
// Pass `visibleCount` to control how many chips show before "+N more".

interface FilterBarProps {
  filters: FilterDef[]
  active: Record<string, string[]>
  onToggle: (key: string, value: string) => void
  onClear: (key: string) => void
  onClearAll: () => void
  onSelectAll?: (key: string, values: string[]) => void
  visibleCount?: number
  className?: string
  chipClassName?: string
  /** Keyword search shown as the first field. Pass both to turn it on. */
  search?: string
  onSearchChange?: (value: string) => void
  /** Placeholder for the search field. Defaults to "Search...". */
  searchPlaceholder?: string
  /** Saved views, with the active one. Pass `onSelectView` to turn the menu on. */
  views?: FilterMenuSavedView[]
  activeViewId?: string
  onSelectView?: (id: string) => void
  onCreateView?: (name: string) => void
  onRenameView?: (id: string, name: string) => void
  onDeleteView?: (id: string) => void
  onSetDefaultView?: (id: string) => void
  /** Adds a Sort menu. */
  sort?: FilterMenuSort
}

export function FilterBar({
  filters,
  active,
  onToggle,
  onClear,
  visibleCount = 4,
  className,
  search,
  onSearchChange,
  searchPlaceholder = "Search...",
  views,
  activeViewId,
  onSelectView,
  onCreateView,
  onRenameView,
  onDeleteView,
  onSetDefaultView,
  sort,
}: FilterBarProps) {
  const hasSearch = onSearchChange !== undefined
  const data = React.useMemo<FilterMenuData>(
    () => ({
      groups: [
        {
          label: "Filters",
          fields: [
            ...(hasSearch ? [{ type: "keyword" as const, id: SEARCH_ID, label: "Search", placeholder: searchPlaceholder }] : []),
            ...filters.map((f) => ({
            type: "options" as const,
            id: f.key,
            label: f.label,
            options: f.options.map((o) => ({ id: o.value, label: o.label })),
          })),
          ],
        },
      ],
      savedViews: views ?? [],
    }),
    [filters, hasSearch, views, searchPlaceholder],
  )
  const value = React.useMemo<FilterMenuValue>(
    () => ({
      ...Object.fromEntries(Object.entries(active).filter(([, v]) => v.length > 0)),
      ...(search ? { [SEARCH_ID]: search } : {}),
    }),
    [active, search],
  )
  const pinnedFields = React.useMemo(
    () => [...(hasSearch ? [SEARCH_ID] : []), ...filters.slice(0, visibleCount).map((f) => f.key)],
    [filters, visibleCount, hasSearch],
  )

  // The design-system menu reports the whole next value; translate it to the toggle and clear
  // callbacks that the pages already use.
  function handleValueChange(next: FilterMenuValue) {
    if (hasSearch) {
      const text = next[SEARCH_ID]
      onSearchChange(typeof text === "string" ? text : "")
    }
    for (const f of filters) {
      const prev = active[f.key] ?? []
      const raw = next[f.key]
      const nxt = Array.isArray(raw) ? raw : []
      if (nxt.length === 0) {
        if (prev.length > 0) onClear(f.key)
        continue
      }
      for (const v of nxt) if (!prev.includes(v)) onToggle(f.key, v)
      for (const v of prev) if (!nxt.includes(v)) onToggle(f.key, v)
    }
  }

  return (
    <div className={cn("@container min-w-full flex-1 *:min-w-0 *:flex-1 md:min-w-0", className)}>
      <FilterMenu
        data={data}
        value={value}
        onValueChange={handleValueChange}
        pinnedFields={pinnedFields}
        activeViewId={activeViewId}
        onSelectView={onSelectView}
        onCreateView={onCreateView ? name => onCreateView(name) : undefined}
        onRenameView={onRenameView}
        onDeleteView={onDeleteView}
        onSetDefaultView={onSetDefaultView}
        sort={sort}
      />
    </div>
  )
}

// ── MobileFilterSheet ─────────────────────────────────────────────────────────
// On small screens: single pill button → bottom sheet with all filter sections.

export function MobileFilterSheet({
  filters,
  active,
  onToggle,
  onClear,
  onClearAll,
  onSelectAll,
  search,
  onSearchChange,
}: Omit<FilterBarProps, "visibleCount" | "className" | "chipClassName">) {
  const activeCount = Object.values(active).reduce((s, v) => s + v.length, 0) + (search ? 1 : 0)
  const hasAny = activeCount > 0

  return (
    <Sheet>
      <SheetTrigger render={<Button variant="outline" className={cn("", hasAny &&"border-primary bg-primary/10 text-primary")} />}>
        <SlidersHorizontal className="h-3.5 w-3.5" />
        Filters
        {hasAny && (
          <Badge size="icon">{activeCount}</Badge>
        )}
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[80vh] rounded-t-2xl flex flex-col overflow-hidden">
        <SheetHeader className="flex-none">
          <div className="flex items-center justify-between">
            <SheetTitle>Filters</SheetTitle>
            {hasAny && (
              <Button variant="ghost" size="sm" className="text-muted-foreground mr-8" onClick={() => { onClearAll(); onSearchChange?.("") }}>
                Clear all
              </Button>
            )}
          </div>
        </SheetHeader>
        <div className="flex flex-col gap-5 overflow-y-auto px-4 pb-8 pt-2">
          {onSearchChange && (
            <Input
              type="search"
              aria-label="Search"
              placeholder="Search..."
              value={search ?? ""}
              onChange={e => onSearchChange(e.target.value)}
            />
          )}
          {filters.map(f => {
            const selected = active[f.key] ?? []
            return (
              <div key={f.key}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold">{f.label}</span>
                  <div className="flex items-center gap-1">
                    {onSelectAll && !f.options.every(o => selected.includes(o.value)) && (
                      <Button variant="ghost" size="sm" className="h-auto px-1.5 py-0.5 text-muted-foreground"
                        onClick={() => onSelectAll(f.key, f.options.map(o => o.value))}>
                        All
                      </Button>
                    )}
                    {selected.length > 0 && (
                      <Button variant="ghost" size="sm" className="h-auto px-1.5 py-0.5 text-muted-foreground" onClick={() => onClear(f.key)}>
                        Clear
                      </Button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {f.options.map(opt => {
                    const on = selected.includes(opt.value)
                    return (
                      <button
                        key={opt.value}
                        onClick={() => onToggle(f.key, opt.value)}
                        className={cn(
                          "h-8 px-3 rounded-full border text-sm font-medium transition-colors",
                          on
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-background text-foreground hover:bg-muted"
                        )}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </SheetContent>
    </Sheet>
  )
}

// ── Filter state helpers ──────────────────────────────────────────────────────

export function toggleFilterValue(
  active: Record<string, string[]>,
  key: string,
  value: string
): Record<string, string[]> {
  const current = active[key] ?? []
  const next = current.includes(value)
    ? current.filter((v) => v !== value)
    : [...current, value]
  return { ...active, [key]: next }
}

export function clearFilterKey(
  active: Record<string, string[]>,
  key: string
): Record<string, string[]> {
  const next = { ...active }
  delete next[key]
  return next
}

// ── Segmented tab class (ToggleGroup) ─────────────────────────────────────────
// Use this className on ToggleGroup + ToggleGroupItem for consistent tab-style
// mutually-exclusive filters (e.g. All / Expiring / Renewal).

export const FILTER_TAB_GROUP_CLS =
  "bg-muted/60 dark:bg-muted/30 p-1 rounded-lg gap-0 overflow-x-auto max-w-full"

export const FILTER_TAB_ITEM_CLS =
  `text-xs px-3 whitespace-nowrap rounded-md ${TOGGLE_INACTIVE} ${TOGGLE_HOVER}`
