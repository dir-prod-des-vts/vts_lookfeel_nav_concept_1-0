import * as React from "react"
import { ArrowDown, ArrowUp, Building2, ChevronDown, ChevronRight, Search, X } from "lucide-react"
import { cn, cardBase } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { ErrorState } from "@/components/ui/error-state"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Label } from "@/components/ui/label"
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination"
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import {
  ASSET_SORT_OPTIONS, PAGE_SIZE_OPTIONS, SEARCH_DEBOUNCE_MS, abstractCountText, assetAddress, assetListBody, assetPhotoUrl, assetTitle,
  groupIntoParks, listAssets, parkCountText, type AssetListItem, type ProfileLoad, type VaultAssetRow,
} from "@/data/doc-vault"

// Doc vault asset list: search, sort, office park groups and pagination, like the VTS app's asset list.
// Parks fold per page, so a park can appear on two pages. Selecting an asset opens its profile and
// does not change the URL.

const DEFAULT_PAGE_SIZE = 25
const REFETCH_MS = 250
const SORT_GROUPS = Array.from(new Set(ASSET_SORT_OPTIONS.map(o => o.group)))

export interface AssetListProps extends Omit<React.ComponentProps<"div">, "onSelect"> {
  /** Every asset the user can see, with its abstract count. */
  assets: VaultAssetRow[]
  /** Mock switch for the loading and error scenarios. */
  loadState?: ProfileLoad
  /** Limits the list to these asset ids, like the global asset filter. */
  propertyIds?: string[]
  onSelect: (asset: VaultAssetRow) => void
}

function AssetRow({ asset, nested, onSelect }: { asset: VaultAssetRow; nested?: boolean; onSelect: (a: VaultAssetRow) => void }) {
  const title = assetTitle(asset)
  const photo = assetPhotoUrl(asset)
  return (
    <Item
      render={<button type="button" />}
      className={cn("w-full cursor-pointer text-left hover:bg-muted/50", nested && "pl-8")}
      onClick={() => onSelect(asset)}
    >
      {photo ? (
        <ItemMedia variant="image"><img src={photo} alt={title} /></ItemMedia>
      ) : (
        <ItemMedia variant="icon" className="size-10 rounded-sm bg-muted"><Building2 /><span className="sr-only">{title}</span></ItemMedia>
      )}
      <ItemContent className="min-w-0">
        <ItemTitle className="block max-w-full truncate">{title}</ItemTitle>
        <ItemDescription className="truncate">{assetAddress(asset)}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <span className="text-sm text-muted-foreground">{abstractCountText(asset.documentCount)}</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </ItemActions>
    </Item>
  )
}

function ParkRow({ park, open, onToggle, onSelect }: { park: Extract<AssetListItem, { type: "office_park" }>; open: boolean; onToggle: () => void; onSelect: (a: VaultAssetRow) => void }) {
  const contentId = `vault-park-${park.id}`
  return (
    <div className="flex flex-col">
      <Item render={<button type="button" />} className="w-full cursor-pointer text-left hover:bg-muted/50" aria-expanded={open} aria-controls={contentId} onClick={onToggle}>
        <ItemMedia variant="icon" className="size-10 rounded-sm bg-muted"><Building2 /></ItemMedia>
        <ItemContent className="min-w-0">
          <ItemTitle className="block max-w-full truncate">{park.label}</ItemTitle>
          <ItemDescription className="truncate">{[park.cityName, parkCountText(park.children.length)].filter(Boolean).join(" \u00b7 ")}</ItemDescription>
        </ItemContent>
        <ItemActions>{open ? <ChevronDown className="size-4 text-muted-foreground" aria-hidden /> : <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}</ItemActions>
      </Item>
      {open && (
        <div id={contentId} className="flex flex-col">
          {park.children.map(a => <AssetRow key={a.id} asset={a} nested onSelect={onSelect} />)}
        </div>
      )}
    </div>
  )
}

/** First, last, and a window around the current page, with gaps as null. */
function pageWindow(page: number, total: number): (number | null)[] {
  const keep = new Set([1, total, page - 1, page, page + 1].filter(p => p >= 1 && p <= total))
  const sorted = [...keep].sort((a, b) => a - b)
  const out: (number | null)[] = []
  sorted.forEach((p, i) => { if (i > 0 && p - sorted[i - 1] > 1) out.push(null); out.push(p) })
  return out
}

export const AssetList = React.forwardRef<HTMLDivElement, AssetListProps>(function AssetList(
  { assets, loadState = "ready", propertyIds, onSelect, className, ...props }, ref,
) {
  const [input, setInput] = React.useState("")
  const [keywords, setKeywords] = React.useState("")
  const [sortIndex, setSortIndex] = React.useState(0)
  const [sortOpen, setSortOpen] = React.useState(false)
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState<number>(DEFAULT_PAGE_SIZE)
  const [closedParks, setClosedParks] = React.useState<Set<string>>(new Set())
  const [fetching, setFetching] = React.useState(false)

  // Typing updates the input at once; the query and page reset follow after the debounce.
  React.useEffect(() => {
    if (input === keywords) return
    const t = window.setTimeout(() => { setKeywords(input); setPage(1) }, SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(t)
  }, [input, keywords])

  // A short mock refetch keeps the previous rows visible and locks the sort and pager.
  const firstRun = React.useRef(true)
  React.useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return }
    setFetching(true)
    const t = window.setTimeout(() => setFetching(false), REFETCH_MS)
    return () => window.clearTimeout(t)
  }, [keywords, sortIndex, page, pageSize, propertyIds])

  // The global asset filter changing resets to page 1.
  const filterKey = propertyIds?.join(",") ?? ""
  React.useEffect(() => { setPage(1) }, [filterKey])

  const sort = ASSET_SORT_OPTIONS[sortIndex]
  const result = React.useMemo(
    () => listAssets(assets, { keywords, sortBy: sort.sortBy, order: sort.order, page, pageSize, propertyIds }),
    [assets, keywords, sort, page, pageSize, propertyIds],
  )
  const items = React.useMemo(() => groupIntoParks(result.properties), [result.properties])
  const body = assetListBody({ hasError: loadState === "error", isLoading: loadState === "loading", hasData: false, count: result.properties.length, keywords })
  const totalPages = result.numPages ?? 0
  const totalCount = result.totalCount ?? 0
  const showPager = body === "list" && totalPages > 0 && totalCount > 0
  const toggle = (id: string) => setClosedParks(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const go = (p: number) => { if (!fetching && p >= 1 && p <= totalPages) setPage(p) }
  const SortIcon = sort.order === "desc" ? ArrowDown : ArrowUp

  return (
    <div ref={ref} className={cn("flex flex-col gap-4", className)} {...props}>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Document vault</h1>
        <p className="text-sm text-muted-foreground">Access, organize, and manage all your lease documentation in one secure place.</p>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="min-w-60 max-w-md flex-1">
          <InputGroupAddon><Search aria-hidden /></InputGroupAddon>
          <InputGroupInput
            aria-label="Search assets"
            placeholder="Search by building name or address..."
            value={input}
            onChange={e => setInput(e.target.value)}
          />
          {keywords.trim() !== "" && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => setInput("")}><X /></InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
        <Popover open={sortOpen} onOpenChange={setSortOpen}>
          <PopoverTrigger render={<Button variant="outline" className="w-40 justify-start" disabled={fetching} aria-label={`Sort: ${sort.label}`} />}>
            <SortIcon aria-hidden />
            <span className="truncate">Sort: {sort.label}</span>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-60">
            <PopoverHeader><PopoverTitle>Sort by</PopoverTitle></PopoverHeader>
            <RadioGroup
              aria-label="Sort"
              value={String(sortIndex)}
              onValueChange={v => { setSortIndex(Number(v)); setPage(1); setSortOpen(false) }}
              className="gap-3"
            >
              {SORT_GROUPS.map(group => (
                <div key={group} className="flex flex-col gap-2">
                  <p className="text-xs font-medium text-muted-foreground">{group}</p>
                  {ASSET_SORT_OPTIONS.map((o, i) => o.group === group && (
                    <div key={o.label} className="flex items-center gap-2">
                      <RadioGroupItem id={`vault-sort-${i}`} value={String(i)} />
                      <Label htmlFor={`vault-sort-${i}`}>{o.label}</Label>
                    </div>
                  ))}
                </div>
              ))}
            </RadioGroup>
          </PopoverContent>
        </Popover>
      </div>

      <div className={cn(cardBase, "min-w-0")} aria-busy={fetching || undefined}>
        {body === "error" && <ErrorState title="Error loading assets" description="Please try again." />}
        {body === "loading" && <div className="flex justify-center py-20"><Spinner className="size-8" /></div>}
        {(body === "empty" || body === "empty_search") && (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><Building2 /></EmptyMedia>
              <EmptyTitle>{body === "empty" ? "No assets available" : "No assets found matching your search."}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        )}
        {body === "list" && (
          <ul className={cn("flex flex-col gap-1 transition-opacity", fetching && "opacity-50")} aria-label="Assets">
            {items.map(item => (
              <li key={item.type === "asset" ? item.asset.id : item.id}>
                {item.type === "asset"
                  ? <AssetRow asset={item.asset} onSelect={onSelect} />
                  : <ParkRow park={item} open={!closedParks.has(item.id)} onToggle={() => toggle(item.id)} onSelect={onSelect} />}
              </li>
            ))}
          </ul>
        )}
      </div>

      {showPager && (
        <div className={cn("flex flex-wrap items-center justify-between gap-3", fetching && "pointer-events-none opacity-50")}>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Label htmlFor="vault-page-size">Rows per page</Label>
            <Select items={PAGE_SIZE_OPTIONS.assetList.map(n => ({ label: String(n), value: String(n) }))} value={String(pageSize)} onValueChange={v => { if (v) { setPageSize(Number(v)); setPage(1) } }}>
              <SelectTrigger id="vault-page-size" className="w-20"><SelectValue /></SelectTrigger>
              <SelectContent>{PAGE_SIZE_OPTIONS.assetList.map(n => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
            </Select>
            <span>{totalCount} {totalCount === 1 ? "asset" : "assets"}</span>
          </div>
          <Pagination className="mx-0 w-auto">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious href="#" aria-disabled={page <= 1} className={cn(page <= 1 && "pointer-events-none opacity-50")} onClick={e => { e.preventDefault(); go(page - 1) }} />
              </PaginationItem>
              {pageWindow(page, totalPages).map((p, i) => p === null
                ? <PaginationItem key={`gap-${i}`}><PaginationEllipsis /></PaginationItem>
                : <PaginationItem key={p}><PaginationLink href="#" isActive={p === page} aria-label={`Page ${p}`} onClick={e => { e.preventDefault(); go(p) }}>{p}</PaginationLink></PaginationItem>)}
              <PaginationItem>
                <PaginationNext href="#" aria-disabled={page >= totalPages} className={cn(page >= totalPages && "pointer-events-none opacity-50")} onClick={e => { e.preventDefault(); go(page + 1) }} />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}
    </div>
  )
})
