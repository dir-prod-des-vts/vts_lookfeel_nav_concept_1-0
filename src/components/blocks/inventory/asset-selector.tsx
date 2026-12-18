// Synced from reimagined @ 149b3d52 (design-system/src/blocks/inventory/asset-selector.tsx). Edit only to fix imports. Modified: asset and portfolio names wrap instead of truncating; a tooltip reads Asset selector in the collapsed rail.
import {
  defineMessages,
  useMessages,
  type MessageLookup,
} from "@/components/foundations/vts-provider";
import { useIsMobile } from "@/hooks/use-mobile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { Building2, Check, ChevronDown, ChevronLeft, Layers3, Plus, Search, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("asset_selector", {
  all_assets: "All assets",
  select_property: "Select property",
  multiple_selected: "Multiple selected",
  trigger: "Switch properties — currently {{current}}",
  dialog_title: "Switch properties",
  dialog_description: "Search and select a property, portfolio, or asset.",
  close: "Close",
  search_properties: "Search properties...",
  portfolios: "Portfolios",
  portfolio_count: "{{count}} properties",
  add_portfolio: "Add portfolio",
  assets: "Assets",
  multi_select: "Multi-select",
  new_portfolio: "New portfolio",
  back: "Back",
  portfolio_name: "Portfolio name",
  portfolio_name_placeholder: "e.g. Northeast Corridor",
  search_assets: "Search assets...",
  no_results: "No search results",
  create_portfolio: "Create portfolio",
  create_portfolio_count: "Create portfolio ({{count}})",
  loading: "Loading properties",
  error_description: "Failed to load asset data. Please try again.",
});

/** Overrides Item's own size/shape to match the sidebar's dense row list. */
const SIDEBAR_ROW_ITEM =
  "hover:bg-sidebar-accent cursor-pointer gap-2 rounded-md px-2 py-1.5 text-start";

const TRIGGER_CLASS_NAME =
  "text-sidebar-foreground border-muted-foreground hover:text-sidebar-foreground focus-visible:ring-sidebar-ring focus-visible:ring-2 flex h-auto min-h-9 w-full items-center justify-start gap-2 overflow-hidden rounded-lg border px-2 py-3 text-start text-sm font-normal transition-colors group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:min-h-0 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0";

export interface AssetSelectorPortfolio {
  id: string;
  label: string;
  count: number;
}

export interface AssetSelectorAsset {
  id: string;
  label: string;
  address: string;
}

export interface AssetSelectorData {
  portfolios: AssetSelectorPortfolio[];
  assets: AssetSelectorAsset[];
}

export type AssetSelection =
  | { type: "all" }
  | { type: "portfolio"; id: string }
  | { type: "assets"; ids: string[] };

export interface NewPortfolio {
  name: string;
  assetIds: string[];
}

export interface AssetSelectorProps {
  data: AssetSelectorData;
  value: AssetSelection;
  onValueChange: (value: AssetSelection) => void;
  /** Omit to hide the "Add portfolio" button. */
  onCreatePortfolio?: (portfolio: NewPortfolio) => void;
}

/**
 * The property, portfolio or assets the user is working in. A popover on
 * desktop, full screen on mobile. Shrinks to an icon with the nav. Use
 * `AssetSelector.Skeleton` while loading and `AssetSelector.Error` on failure.
 */
export function AssetSelector({
  data,
  value,
  onValueChange,
  onCreatePortfolio,
}: AssetSelectorProps) {
  const m = useMessages(MESSAGES);
  const [multiSelect, setMultiSelect] = useState(value.type === "assets" && value.ids.length > 1);
  const selectedAssetIds = value.type === "assets" ? value.ids : [];

  function toggleAsset(id: string) {
    const ids = selectedAssetIds.includes(id)
      ? selectedAssetIds.filter((selected) => selected !== id)
      : [...selectedAssetIds, id];
    onValueChange({ type: "assets", ids });
  }

  function handleMultiSelectChange(next: boolean) {
    setMultiSelect(next);
    if (next) return;
    // Back to single select: keep the first selected asset.
    const first = data.assets.find((asset) => selectedAssetIds.includes(asset.id));
    if (first && selectedAssetIds.length > 1) onValueChange({ type: "assets", ids: [first.id] });
  }

  const { text, count } = triggerLabel(data, value, m);

  return (
    <SwitcherContainer text={text} count={count}>
      <SwitcherContent
        data={data}
        value={value}
        multiSelect={multiSelect}
        onMultiSelectChange={handleMultiSelectChange}
        onSelect={onValueChange}
        onToggleAsset={toggleAsset}
        onCreatePortfolio={onCreatePortfolio}
      />
    </SwitcherContainer>
  );
}

function triggerLabel(
  data: AssetSelectorData,
  value: AssetSelection,
  m: MessageLookup<typeof MESSAGES.messages>,
) {
  if (value.type === "all") return { text: m("all_assets"), count: null };
  if (value.type === "portfolio") {
    const portfolio = data.portfolios.find((item) => item.id === value.id);
    return { text: portfolio?.label ?? m("select_property"), count: null };
  }
  if (value.ids.length > 1) return { text: m("multiple_selected"), count: value.ids.length };
  const asset = data.assets.find((item) => item.id === value.ids[0]);
  return { text: asset?.label ?? m("select_property"), count: null };
}

// Case- and accent-insensitive, so "montreal" finds "Montréal".
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function matchesQuery(query: string, ...fields: string[]) {
  const needle = normalize(query.trim());
  return fields.some((field) => normalize(field).includes(needle));
}

function filterAssets(assets: AssetSelectorAsset[], query: string) {
  return assets.filter((asset) => matchesQuery(query, asset.label, asset.address));
}

function NoResults() {
  const m = useMessages(MESSAGES);

  return <p className="text-sidebar-foreground/50 px-2 py-1.5 text-sm">{m("no_results")}</p>;
}

function isSelected(value: AssetSelection, type: AssetSelection["type"], id?: string) {
  if (value.type !== type) return false;
  if (value.type === "portfolio") return value.id === id;
  if (value.type === "assets") return id !== undefined && value.ids.includes(id);
  return true;
}

// Below md the content no longer fits a small anchored popup, so it takes over
// the screen as a Dialog instead: same content, same trigger.
function SwitcherContainer({
  text,
  count,
  fitContent = false,
  children,
}: {
  text: string;
  count: number | null;
  /** Size the popover to its content instead of the fixed height. */
  fitContent?: boolean;
  children: ReactNode;
}) {
  const isMobile = useIsMobile();
  const { state } = useSidebar();
  const m = useMessages(MESSAGES);
  const ariaLabel = m("trigger", { current: count ? `${text} (${count})` : text });

  const trigger = (
    <>
      <Building2 className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 text-start leading-snug font-medium wrap-break-word group-data-[collapsible=icon]:hidden">
        {text}
      </span>
      {count !== null && (
        <Badge className="h-5 min-w-5 justify-center rounded-full px-1 group-data-[collapsible=icon]:hidden">
          {count}
        </Badge>
      )}
      <ChevronDown className="size-4 shrink-0 opacity-60 group-data-[collapsible=icon]:hidden" />
    </>
  );

  if (isMobile) {
    return (
      <Dialog>
        <DialogTrigger aria-label={ariaLabel} className={TRIGGER_CLASS_NAME}>
          {trigger}
        </DialogTrigger>
        <DialogContent
          showCloseButton={false}
          className="bg-sidebar text-sidebar-foreground data-open:zoom-in-100 data-closed:zoom-out-100 top-0 left-0 flex size-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 ring-0"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>{m("dialog_title")}</DialogTitle>
            <DialogDescription>{m("dialog_description")}</DialogDescription>
          </DialogHeader>
          <div className="border-sidebar-border flex h-14 shrink-0 items-center justify-end border-b px-4">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={m("close")}
                  className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
                />
              }
            >
              <X />
            </DialogClose>
          </div>
          <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
            {children}
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger aria-label={ariaLabel} className={TRIGGER_CLASS_NAME}>
              {trigger}
            </PopoverTrigger>
          }
        />
        <TooltipContent side="right" align="center" hidden={state !== "collapsed"}>
          Asset selector
        </TooltipContent>
      </Tooltip>
      <PopoverContent
        align="start"
        // Fixed height, not max-height: the two views (switcher, new-portfolio)
        // measure differently, and a content-driven height lets the popover's
        // collision/flip logic pick a different side between them, reading as
        // a jump. A constant height keeps placement stable across both. The
        // error state has a single view, so it can fit its content instead.
        className={cn(
          "border-sidebar-border bg-sidebar text-sidebar-foreground ring-sidebar-border no-scrollbar w-80 gap-2 overflow-y-auto",
          !fitContent && "h-120",
        )}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}

function SearchField({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const m = useMessages(MESSAGES);

  return (
    <div className="relative">
      <Search className="text-sidebar-foreground/50 pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2" />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        placeholder={m("search_properties")}
        className="border-sidebar-border bg-sidebar-accent text-sidebar-foreground placeholder:text-sidebar-foreground/50 h-9 ps-8"
      />
    </div>
  );
}

function SwitcherContent({
  data,
  value,
  multiSelect,
  onMultiSelectChange,
  onSelect,
  onToggleAsset,
  onCreatePortfolio,
}: {
  data: AssetSelectorData;
  value: AssetSelection;
  multiSelect: boolean;
  onMultiSelectChange: (value: boolean) => void;
  onSelect: (value: AssetSelection) => void;
  onToggleAsset: (id: string) => void;
  onCreatePortfolio?: (portfolio: NewPortfolio) => void;
}) {
  const m = useMessages(MESSAGES);
  const [view, setView] = useState<"switcher" | "new-portfolio">("switcher");
  const [query, setQuery] = useState("");
  const multiSelectId = useId();
  const portfolios = data.portfolios.filter((item) => matchesQuery(query, item.label));
  const assets = filterAssets(data.assets, query);

  if (view === "new-portfolio" && onCreatePortfolio) {
    return (
      <NewPortfolioView
        assets={data.assets}
        onBack={() => setView("switcher")}
        onCreate={(portfolio) => {
          onCreatePortfolio(portfolio);
          setView("switcher");
        }}
      />
    );
  }

  return (
    <>
      <SearchField value={query} onChange={setQuery} />

      <Item
        // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- `all_assets` is this button's content; Item projects its children onto the render target at runtime, which the static check can't see.
        render={<button type="button" />}
        onClick={() => onSelect({ type: "all" })}
        className={cn(SIDEBAR_ROW_ITEM, "py-2 text-sm font-medium")}
      >
        <ItemMedia variant="icon">
          <Layers3 className="text-primary size-4 shrink-0" />
        </ItemMedia>
        <ItemContent className="min-w-0">
          <ItemTitle className="text-sidebar-foreground w-full truncate">
            {m("all_assets")}
          </ItemTitle>
        </ItemContent>
        {isSelected(value, "all") && <Check className="text-sidebar-foreground size-4 shrink-0" />}
      </Item>

      <div className="flex items-center justify-between px-2">
        <p className="text-sidebar-foreground/50 text-xs font-medium tracking-wide uppercase">
          {m("portfolios")}
        </p>
        {onCreatePortfolio ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={m("add_portfolio")}
            onClick={() => setView("new-portfolio")}
            className="text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground size-5 rounded"
          >
            <Plus className="size-4" />
          </Button>
        ) : null}
      </div>
      <ul className="flex flex-col gap-0.5">
        {portfolios.map((item) => (
          <li key={item.id}>
            <Item
              // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- `item.label`/`item.count` are this button's content; Item projects its children onto the render target at runtime, which the static check can't see.
              render={<button type="button" />}
              onClick={() => onSelect({ type: "portfolio", id: item.id })}
              className={SIDEBAR_ROW_ITEM}
            >
              <ItemMedia variant="icon">
                <Layers3 className="text-primary size-4 shrink-0" />
              </ItemMedia>
              <ItemContent className="min-w-0 gap-0">
                <ItemTitle className="text-sidebar-foreground line-clamp-none w-full text-sm font-medium wrap-break-word">
                  {item.label}
                </ItemTitle>
                <ItemDescription className="text-sidebar-foreground/50 truncate text-xs">
                  {m("portfolio_count", { count: item.count })}
                </ItemDescription>
              </ItemContent>
              {isSelected(value, "portfolio", item.id) && (
                <Check className="text-sidebar-foreground size-4 shrink-0" />
              )}
            </Item>
          </li>
        ))}
      </ul>
      {query && portfolios.length === 0 && <NoResults />}

      <div className="flex items-center justify-between px-2">
        <p className="text-sidebar-foreground/50 text-xs font-medium tracking-wide uppercase">
          {m("assets")}
        </p>
        <Label
          htmlFor={multiSelectId}
          className="text-sidebar-foreground/70 cursor-pointer text-xs font-normal"
        >
          {m("multi_select")}
          <Switch
            id={multiSelectId}
            checked={multiSelect}
            onCheckedChange={onMultiSelectChange}
            size="sm"
          />
        </Label>
      </div>
      <ul className="flex flex-col gap-0.5">
        {assets.map((item) => (
          <li key={item.id}>
            <AssetRow
              asset={item}
              checked={isSelected(value, "assets", item.id)}
              onClick={() =>
                multiSelect ? onToggleAsset(item.id) : onSelect({ type: "assets", ids: [item.id] })
              }
            />
          </li>
        ))}
      </ul>
      {query && assets.length === 0 && <NoResults />}
    </>
  );
}

function NewPortfolioView({
  assets,
  onBack,
  onCreate,
}: {
  assets: AssetSelectorAsset[];
  onBack: () => void;
  onCreate: (portfolio: NewPortfolio) => void;
}) {
  const m = useMessages(MESSAGES);
  const [name, setName] = useState("");
  const [assetIds, setAssetIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const nameId = useId();
  const visibleAssets = filterAssets(assets, query);

  return (
    <>
      <div className="border-sidebar-border flex items-center gap-2 border-b pb-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={m("back")}
          onClick={onBack}
          className="text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground rounded"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <p className="text-sidebar-foreground text-sm font-medium">{m("new_portfolio")}</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={nameId} className="text-sidebar-foreground/70 px-0.5 text-xs">
          {m("portfolio_name")}
        </Label>
        <Input
          id={nameId}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={m("portfolio_name_placeholder")}
          className="border-sidebar-border bg-sidebar-accent text-sidebar-foreground placeholder:text-sidebar-foreground/50 h-9"
        />
      </div>

      <div className="relative mt-2">
        <Search className="text-sidebar-foreground/50 pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2" />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={m("search_assets")}
          className="border-sidebar-border bg-sidebar-accent text-sidebar-foreground placeholder:text-sidebar-foreground/50 h-9 ps-8"
        />
      </div>

      <p className="text-sidebar-foreground/50 px-2 text-xs font-medium tracking-wide uppercase">
        {m("assets")}
      </p>
      <ul className="flex flex-col gap-0.5">
        {visibleAssets.map((item) => (
          <li key={item.id}>
            <AssetRow
              asset={item}
              checked={assetIds.includes(item.id)}
              highlight
              onClick={() =>
                setAssetIds((prev) =>
                  prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id],
                )
              }
            />
          </li>
        ))}
      </ul>
      {query && visibleAssets.length === 0 && <NoResults />}

      <Button
        type="button"
        disabled={!name.trim()}
        className="w-full"
        onClick={() => onCreate({ name: name.trim(), assetIds })}
      >
        {assetIds.length > 0
          ? m("create_portfolio_count", { count: assetIds.length })
          : m("create_portfolio")}
      </Button>
    </>
  );
}

function AssetRow({
  asset,
  checked,
  highlight = false,
  onClick,
}: {
  asset: AssetSelectorAsset;
  checked: boolean;
  /** Also shade the row while checked. */
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <Item
      // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- `asset.label`/`asset.address` are this button's content; Item projects its children onto the render target at runtime, which the static check can't see.
      render={<button type="button" />}
      onClick={onClick}
      className={cn(SIDEBAR_ROW_ITEM, highlight && checked && "bg-sidebar-accent")}
    >
      <ItemMedia variant="icon">
        <Building2 className="text-sidebar-foreground/70 size-4 shrink-0" />
      </ItemMedia>
      <ItemContent className="min-w-0 gap-0">
        <ItemTitle className="text-sidebar-foreground line-clamp-none w-full text-sm font-medium wrap-break-word">
          {asset.label}
        </ItemTitle>
        <ItemDescription className="text-sidebar-foreground/50 truncate text-xs">
          {asset.address}
        </ItemDescription>
      </ItemContent>
      {checked && <Check className="text-sidebar-foreground size-4 shrink-0" />}
    </Item>
  );
}

function AssetSelectorSkeleton() {
  const m = useMessages(MESSAGES);

  return (
    <output aria-busy="true" aria-label={m("loading")} className="block">
      <Skeleton className="h-12 w-full rounded-lg group-data-[collapsible=icon]:size-8" />
    </output>
  );
}

AssetSelector.Skeleton = AssetSelectorSkeleton;

function AssetSelectorError() {
  const m = useMessages(MESSAGES);

  return (
    <SwitcherContainer text={m("all_assets")} count={null} fitContent>
      <SearchField value="" onChange={() => {}} disabled />
      {/* px-2, not more: the description needs 270px to stay on one line in the w-80 popover. */}
      <ErrorState className="px-2 pt-4.5 pb-8" description={m("error_description")} />
    </SwitcherContainer>
  );
}

AssetSelector.Error = AssetSelectorError;
