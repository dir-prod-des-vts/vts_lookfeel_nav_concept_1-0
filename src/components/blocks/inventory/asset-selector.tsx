// Synced from reimagined @ 6cb94c6e (design-system/src/blocks/inventory/asset-selector.tsx). Edit only to fix imports. Modified: asset and portfolio names wrap instead of truncating; a tooltip reads Asset selector in the collapsed rail.
import {
  defineMessages,
  useMessages,
  type MessageLookup,
} from "@/components/foundations/vts-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ErrorState } from "@/components/ui/error-state";
import {
  RequiredFieldsProvider,
  useRegisterRequired,
} from "@/components/ui/form/required-fields";
import { RequiredNote } from "@/components/ui/form/required-note";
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
import { useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  EllipsisVertical,
  Layers3,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from "react";

import { matchesQuery } from "./matches-query";
import {
  FILTER_KEYS,
  filterOptions,
  listEntries,
  parkRowState,
  parkScreenAssets,
  select,
  toggle,
  togglePark,
  toParks,
  unselect,
  visibleAssets,
  type FilterKey,
  type Park,
  type ParkRowState,
  type PortfolioFilters,
} from "./portfolio-dialog/portfolio-list";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("asset_selector", {
  all_assets: "All assets",
  select_property: "Select property",
  multiple_selected: "Multiple selected",
  trigger: "Switch properties — currently {{current}}",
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
  filters: "Filters",
  filters_applied: "Filters ({{count}})",
  select_all: "Select all",
  clear: "Clear",
  clear_all: "Clear all",
  no_results: "No search results",
  no_matching_assets: "No matching assets",
  create_portfolio: "Create portfolio",
  create_portfolio_count: "Create portfolio ({{count}})",
  loading: "Loading properties",
  error_description: "Failed to load asset data. Please try again.",
  retry: "Try again",
  filter_asset_type: "Asset type",
  filter_jv_partner: "JV partner",
  filter_fund: "Fund",
  filter_client: "Client",
  filter_asset_manager: "Asset manager",
  filter_development_status: "Development status",
  filter_region: "Region",
  filter_legal_entity: "Legal entity",
  asset_type_industrial: "Industrial",
  asset_type_office: "Office",
  asset_type_retail: "Retail",
  park_asset_count_one: "{{count}} asset",
  park_asset_count_other: "{{count}} assets",
  park_matching_count_one: "{{matching}} of {{count}} asset",
  park_matching_count_other: "{{matching}} of {{count}} assets",
  park_selected_count: "{{selected}} of {{count}} selected",
  show_assets_in: "Show assets in {{name}}",
  portfolio_actions: "Actions for {{name}}",
  edit_portfolio: "Edit",
  delete_portfolio: "Delete",
  delete_title: "Delete {{name}}?",
  delete_description:
    "This portfolio is removed for everyone who uses it. The assets in it are not deleted.",
  cancel: "Cancel",
  delete_confirm: "Delete portfolio",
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
  /** The ids of its assets, as listed in `data.assets`. */
  assetIds: string[];
}

/** A group of assets that is picked as one item, such as an office park. */
export interface AssetSelectorOfficePark {
  id: string;
  label: string;
  address: string;
  /** The ids of its assets, as listed in `data.assets`. */
  assetIds: string[];
}

export interface AssetSelectorAsset {
  id: string;
  label: string;
  address: string;
}

export type PortfolioAssetType = "industrial" | "office" | "retail";

export interface PortfolioDialogAsset {
  id: string;
  name: string;
  city: string;
  /** `""` when there is none. */
  address: string;
  officeParkId: string | null;
  officeParkName: string | null;
  assetTypes: PortfolioAssetType[];
  meta: {
    assetManagers: string[];
    clients: string[];
    developmentStatuses: string[];
    funds: string[];
    jvPartners: string[];
    legalEntity: string | null;
    region: string | null;
  };
}

export interface AssetSelectorData {
  portfolios: AssetSelectorPortfolio[];
  /** Every asset, including the ones in an office park. */
  assets: AssetSelectorAsset[];
  /** Office parks show as one row in place of their assets. */
  officeParks?: AssetSelectorOfficePark[];
}

export type AssetSelection =
  | { type: "all" }
  | { type: "portfolio"; id: string }
  | { type: "officePark"; id: string }
  | { type: "assets"; ids: string[] };

export interface NewPortfolio {
  name: string;
  assetIds: string[];
}

export type PortfolioAssets =
  | { status: "loading" }
  | { status: "error"; onRetry: () => void }
  | { status: "ready"; items: PortfolioDialogAsset[] };

type PortfolioCreationProps =
  | {
      /**
       * The view stays open after this call, so a failed save keeps the form. Close the selector
       * with `open` once the save succeeds.
       */
      onCreatePortfolio: (portfolio: NewPortfolio) => void;
      portfolioAssets: PortfolioAssets;
      createPending?: boolean;
      createError?: string[];
      /** Load `portfolioAssets` only while the view is open, and drop them when it closes. */
      onNewPortfolioOpenChange?: (open: boolean) => void;
    }
  | {
      /** Omit to hide the "Add portfolio" button. */
      onCreatePortfolio?: never;
      portfolioAssets?: never;
      createPending?: never;
      createError?: never;
      onNewPortfolioOpenChange?: never;
    };

export type AssetSelectorProps = PortfolioCreationProps & {
  data: AssetSelectorData;
  value: AssetSelection;
  onValueChange: (value: AssetSelection) => void;
  /** Omit to hide Edit in the portfolio menu. */
  onEditPortfolio?: (id: string) => void;
  /** Called after the user confirms. Omit to hide Delete in the portfolio menu. */
  onDeletePortfolio?: (id: string) => void;
  /** Leave out and the selector keeps its own open state. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

type PopoverOpenChange = NonNullable<ComponentProps<typeof Popover>["onOpenChange"]>;

interface PortfolioCreation {
  assets: PortfolioAssets;
  pending: boolean;
  errors?: string[];
  onCreate: (portfolio: NewPortfolio) => void;
  onOpenChange?: (open: boolean) => void;
}

/**
 * The property, portfolio or assets the user is working in. A popover on
 * every width. Shrinks to an icon with the nav. Use
 * `AssetSelector.Skeleton` while loading and `AssetSelector.Error` on failure.
 */
export function AssetSelector({
  data,
  value,
  onValueChange,
  onCreatePortfolio,
  portfolioAssets,
  createPending = false,
  createError,
  onNewPortfolioOpenChange,
  onEditPortfolio,
  onDeletePortfolio,
  open,
  onOpenChange,
}: AssetSelectorProps) {
  const m = useMessages(MESSAGES);
  const [multiSelect, setMultiSelect] = useState(value.type === "assets" && value.ids.length > 1);
  // Held here, not in the popover, so the dialog survives the popover closing.
  const [pendingDelete, setPendingDelete] = useState<AssetSelectorPortfolio | null>(null);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const selectorOpen = open ?? uncontrolledOpen;
  const newPortfolioOpenRef = useRef(false);
  const selectedAssetIds = selectedIds(data, value);

  function setSelectorOpen(next: boolean) {
    setUncontrolledOpen(next);
    onOpenChange?.(next);
  }

  const handlePopoverOpenChange: PopoverOpenChange = (next, details) => {
    if (!next && newPortfolioOpenRef.current && isFromToast(details.event)) {
      details.cancel();
      return;
    }
    setSelectorOpen(next);
  };

  function toggleAsset(id: string) {
    const ids = selectedAssetIds.includes(id)
      ? selectedAssetIds.filter((selected) => selected !== id)
      : [...selectedAssetIds, id];
    onValueChange({ type: "assets", ids });
  }

  // A park row in multi-select checks or unchecks all of its assets together.
  function toggleOfficePark(park: AssetSelectorOfficePark) {
    const allSelected = park.assetIds.every((id) => selectedAssetIds.includes(id));
    const ids = allSelected
      ? selectedAssetIds.filter((id) => !park.assetIds.includes(id))
      : [...selectedAssetIds, ...park.assetIds.filter((id) => !selectedAssetIds.includes(id))];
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
  const creation =
    onCreatePortfolio && portfolioAssets
      ? {
          assets: portfolioAssets,
          pending: createPending,
          errors: createError,
          onCreate: onCreatePortfolio,
          onOpenChange: (viewOpen: boolean) => {
            newPortfolioOpenRef.current = viewOpen;
            onNewPortfolioOpenChange?.(viewOpen);
          },
        }
      : undefined;

  return (
    <>
      <SwitcherContainer
        text={text}
        count={count}
        open={selectorOpen}
        onOpenChange={handlePopoverOpenChange}
      >
        <SwitcherContent
          data={data}
          value={value}
          multiSelect={multiSelect}
          onMultiSelectChange={handleMultiSelectChange}
          onSelect={onValueChange}
          onToggleAsset={toggleAsset}
          onToggleOfficePark={toggleOfficePark}
          creation={creation}
          onEditPortfolio={onEditPortfolio}
          onDeletePortfolio={
            onDeletePortfolio
              ? (portfolio) => {
                  // Close the selector first. Two modals open at once let clicks, Tab and Escape reach the one behind.
                  setSelectorOpen(false);
                  setPendingDelete(portfolio);
                }
              : undefined
          }
        />
      </SwitcherContainer>
      {onDeletePortfolio ? (
        <AlertDialog
          open={pendingDelete !== null}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setPendingDelete(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {m("delete_title", { name: pendingDelete?.label ?? "" })}
              </AlertDialogTitle>
              <AlertDialogDescription>{m("delete_description")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{m("cancel")}</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                // AlertDialogAction does not close the dialog by itself.
                onClick={() => {
                  if (pendingDelete) onDeletePortfolio(pendingDelete.id);
                  setPendingDelete(null);
                }}
              >
                {m("delete_confirm")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </>
  );
}

function isFromToast(event: Event) {
  const nodes = [event.target, "relatedTarget" in event ? event.relatedTarget : null];
  return nodes.some(
    (node) => node instanceof Element && node.closest("[data-slot=toast-viewport]") !== null,
  );
}

/** The asset ids a selection stands for. A park or a portfolio is not expanded here. */
function selectedIds(data: AssetSelectorData, value: AssetSelection) {
  if (value.type === "assets") return value.ids;
  if (value.type === "officePark") {
    return data.officeParks?.find((park) => park.id === value.id)?.assetIds ?? [];
  }
  return [];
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
  if (value.type === "officePark") {
    const park = data.officeParks?.find((item) => item.id === value.id);
    return { text: park?.label ?? m("select_property"), count: null };
  }
  if (value.ids.length > 1) return { text: m("multiple_selected"), count: value.ids.length };
  const asset = data.assets.find((item) => item.id === value.ids[0]);
  return { text: asset?.label ?? m("select_property"), count: null };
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
  if (value.type === "portfolio" || value.type === "officePark") return value.id === id;
  if (value.type === "assets") return id !== undefined && value.ids.includes(id);
  return true;
}

function SwitcherContainer({
  text,
  count,
  fitContent = false,
  open,
  onOpenChange,
  children,
}: {
  text: string;
  count: number | null;
  /** Leave both out and the container keeps its own open state. */
  open?: boolean;
  onOpenChange?: PopoverOpenChange;
  /** Size the popover to its content instead of the fixed height. */
  fitContent?: boolean;
  children: ReactNode;
}) {
  const m = useMessages(MESSAGES);
  const { state } = useSidebar();
  const ariaLabel = m("trigger", { current: count ? `${text} (${count})` : text });

  const trigger = (
    <>
      <Building2 className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 text-start leading-snug font-medium wrap-break-word group-data-[collapsible=icon]:hidden">
        {text}
      </span>
      {count !== null && (
        <Badge className="min-w-5 group-data-[collapsible=icon]:hidden">
          {count}
        </Badge>
      )}
      <ChevronDown className="size-4 shrink-0 opacity-60 group-data-[collapsible=icon]:hidden" />
    </>
  );

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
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
          // Capped to the room the popup has, so it stays on screen inside the narrow mobile nav.
          "border-sidebar-border bg-sidebar text-sidebar-foreground ring-sidebar-border no-scrollbar max-h-(--available-height) w-80 max-w-(--available-width) gap-2 overflow-y-auto",
          !fitContent && "h-96 md:h-120",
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
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Defaults to the property search text. */
  placeholder?: string;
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
        aria-label={placeholder ?? m("search_properties")}
        placeholder={placeholder ?? m("search_properties")}
        className="border-sidebar-border bg-sidebar-accent text-sidebar-foreground placeholder:text-sidebar-foreground/50 h-9 ps-8"
      />
    </div>
  );
}

type ViewTarget = { source: "portfolio" | "officePark"; id: string };

function SwitcherContent({
  data,
  value,
  multiSelect,
  onMultiSelectChange,
  onSelect,
  onToggleAsset,
  onToggleOfficePark,
  creation,
  onEditPortfolio,
  onDeletePortfolio,
}: {
  data: AssetSelectorData;
  value: AssetSelection;
  multiSelect: boolean;
  onMultiSelectChange: (value: boolean) => void;
  onSelect: (value: AssetSelection) => void;
  onToggleAsset: (id: string) => void;
  onToggleOfficePark: (park: AssetSelectorOfficePark) => void;
  creation?: PortfolioCreation;
  onEditPortfolio?: (id: string) => void;
  onDeletePortfolio?: (portfolio: AssetSelectorPortfolio) => void;
}) {
  const m = useMessages(MESSAGES);
  const [view, setView] = useState<"switcher" | "new-portfolio">("switcher");
  // The lists the user opened with a chevron. The last one shows.
  const [trail, setTrail] = useState<ViewTarget[]>([]);
  const [query, setQuery] = useState("");
  const multiSelectId = useId();
  const officeParks = data.officeParks ?? [];
  const selectedAssetIds = selectedIds(data, value);
  const portfolios = data.portfolios.filter((item) => matchesQuery(query, item.label));
  const parks = officeParks.filter((park) => matchesQuery(query, park.label, park.address));
  // An asset in a park shows inside its park. A search still finds it by its own name.
  const parkedIds = new Set(officeParks.flatMap((park) => park.assetIds));
  const assets = query
    ? filterAssets(data.assets, query)
    : data.assets.filter((asset) => !parkedIds.has(asset.id));

  if (view === "new-portfolio" && creation) {
    return <NewPortfolioView creation={creation} onBack={() => setView("switcher")} />;
  }

  const current = trail.at(-1);
  const members = current ? resolveMembers(data, current) : null;
  if (members) {
    return (
      <MembersView
        members={members}
        value={value}
        selectedAssetIds={selectedAssetIds}
        onSelect={onSelect}
        onOpenOfficePark={(id) => setTrail((prev) => [...prev, { source: "officePark", id }])}
        onBack={() => setTrail((prev) => prev.slice(0, -1))}
      />
    );
  }

  return (
    <>
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={multiSelect ? m("search_assets") : undefined}
      />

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
          <ItemTitle className="text-sidebar-foreground line-clamp-none w-full wrap-break-word">
            {m("all_assets")}
          </ItemTitle>
        </ItemContent>
        {isSelected(value, "all") && <Check className="text-sidebar-foreground size-4 shrink-0" />}
      </Item>

      {multiSelect ? null : (
        <>
          <div className="flex items-center justify-between px-2">
            <p className="text-sidebar-foreground/50 text-xs font-medium tracking-wide uppercase">
              {m("portfolios")}
            </p>
            {creation ? (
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
                <SelectorRow
                  media={<Layers3 className="text-primary size-4 shrink-0" />}
                  title={item.label}
                  description={m("portfolio_count", { count: item.count })}
                  checked={isSelected(value, "portfolio", item.id)}
                  onSelect={() => onSelect({ type: "portfolio", id: item.id })}
                  drillInLabel={m("show_assets_in", { name: item.label })}
                  onDrillIn={() => setTrail([{ source: "portfolio", id: item.id }])}
                  actions={
                    <PortfolioActions
                      portfolio={item}
                      onEdit={onEditPortfolio}
                      onDelete={onDeletePortfolio}
                    />
                  }
                />
              </li>
            ))}
          </ul>
          {query && portfolios.length === 0 && <NoResults />}
        </>
      )}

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
        {parks.map((park) => (
          <li key={park.id}>
            <OfficeParkRow
              park={park}
              checked={
                multiSelect
                  ? park.assetIds.length > 0 &&
                    park.assetIds.every((id) => selectedAssetIds.includes(id))
                  : isSelected(value, "officePark", park.id)
              }
              onSelect={() =>
                multiSelect
                  ? onToggleOfficePark(park)
                  : onSelect({ type: "officePark", id: park.id })
              }
              // Multi-select picks assets, so a park has nothing to open.
              onOpen={
                multiSelect ? undefined : () => setTrail([{ source: "officePark", id: park.id }])
              }
            />
          </li>
        ))}
        {assets.map((item) => (
          <li key={item.id}>
            <AssetRow
              asset={item}
              checked={selectedAssetIds.includes(item.id)}
              onClick={() =>
                multiSelect ? onToggleAsset(item.id) : onSelect({ type: "assets", ids: [item.id] })
              }
            />
          </li>
        ))}
      </ul>
      {query && assets.length === 0 && parks.length === 0 && <NoResults />}
    </>
  );
}

interface Members {
  title: string;
  parks: AssetSelectorOfficePark[];
  assets: AssetSelectorAsset[];
}

/** What a portfolio or a park holds. Null when it is no longer in the data. */
function resolveMembers(data: AssetSelectorData, target: ViewTarget): Members | null {
  const officeParks = data.officeParks ?? [];
  const assetsById = (ids: string[]) => data.assets.filter((asset) => ids.includes(asset.id));

  if (target.source === "officePark") {
    const park = officeParks.find((item) => item.id === target.id);
    return park ? { title: park.label, parks: [], assets: assetsById(park.assetIds) } : null;
  }

  const portfolio = data.portfolios.find((item) => item.id === target.id);
  if (!portfolio) return null;
  // A park in the portfolio shows as one row, when the portfolio holds all of its assets.
  const parks = officeParks.filter(
    (park) =>
      park.assetIds.length > 0 && park.assetIds.every((id) => portfolio.assetIds.includes(id)),
  );
  const parkedIds = new Set(parks.flatMap((park) => park.assetIds));
  return {
    title: portfolio.label,
    parks,
    assets: assetsById(portfolio.assetIds.filter((id) => !parkedIds.has(id))),
  };
}

function MembersView({
  members,
  value,
  selectedAssetIds,
  onSelect,
  onOpenOfficePark,
  onBack,
}: {
  members: Members;
  value: AssetSelection;
  selectedAssetIds: string[];
  onSelect: (value: AssetSelection) => void;
  onOpenOfficePark: (id: string) => void;
  onBack: () => void;
}) {
  return (
    <>
      <ViewHeader title={members.title} onBack={onBack} />
      <ul className="flex flex-col gap-0.5">
        {members.parks.map((park) => (
          <li key={park.id}>
            <OfficeParkRow
              park={park}
              checked={isSelected(value, "officePark", park.id)}
              onSelect={() => onSelect({ type: "officePark", id: park.id })}
              onOpen={() => onOpenOfficePark(park.id)}
            />
          </li>
        ))}
        {members.assets.map((asset) => (
          <li key={asset.id}>
            <AssetRow
              asset={asset}
              checked={selectedAssetIds.includes(asset.id)}
              onClick={() => onSelect({ type: "assets", ids: [asset.id] })}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

function ViewHeader({
  title,
  onBack,
  aside,
}: {
  title: string;
  onBack: () => void;
  aside?: ReactNode;
}) {
  const m = useMessages(MESSAGES);

  return (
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
      <p className="text-sidebar-foreground text-sm font-medium">{title}</p>
      {aside}
    </div>
  );
}

const PANEL_INPUT_CLASS_NAME =
  "border-sidebar-border bg-sidebar-accent text-sidebar-foreground placeholder:text-sidebar-foreground/50 h-9";

const FILTER_LABELS = {
  assetType: "filter_asset_type",
  jvPartner: "filter_jv_partner",
  fund: "filter_fund",
  client: "filter_client",
  assetManager: "filter_asset_manager",
  developmentStatus: "filter_development_status",
  region: "filter_region",
  legalEntity: "filter_legal_entity",
} as const;

const ASSET_TYPE_LABELS = {
  industrial: "asset_type_industrial",
  office: "asset_type_office",
  retail: "asset_type_retail",
} as const;

type PortfolioScreen =
  | { type: "list" }
  | { type: "filters"; field: FilterKey | null }
  | { type: "park"; parkId: string };

function NewPortfolioView({
  creation,
  onBack,
}: {
  creation: PortfolioCreation;
  onBack: () => void;
}) {
  const m = useMessages(MESSAGES);
  const { assets: load, pending, errors, onCreate, onOpenChange } = creation;
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<PortfolioFilters>({});
  const [screen, setScreen] = useState<PortfolioScreen>({ type: "list" });
  const nameRef = useRef<HTMLInputElement>(null);

  const reportOpen = useEffectEvent((open: boolean) => onOpenChange?.(open));
  useEffect(() => {
    reportOpen(true);
    nameRef.current?.focus();
    return () => reportOpen(false);
  }, []);

  const assets = load.status === "ready" ? load.items : [];
  const loaded = new Set(assets.map((asset) => asset.id));
  const assetIds = [...selected].filter((id) => loaded.has(id));
  const visible = visibleAssets(assets, filters, query);
  const appliedCount = Object.values(filters).flat().length;
  const parks = toParks(assets);

  if (screen.type === "filters") {
    return (
      <FiltersView
        assets={assets}
        value={filters}
        onValueChange={setFilters}
        field={screen.field}
        onFieldChange={(field) => setScreen({ type: "filters", field })}
        onClose={() => setScreen({ type: "list" })}
      />
    );
  }

  const openPark =
    screen.type === "park" ? parks.find((park) => park.id === screen.parkId) : undefined;
  if (openPark) {
    return (
      <ParkView
        park={openPark}
        filters={filters}
        selected={selected}
        onSelectedChange={setSelected}
        onBack={() => setScreen({ type: "list" })}
      />
    );
  }

  return (
    <RequiredFieldsProvider>
      <ViewHeader
        title={m("new_portfolio")}
        onBack={onBack}
        aside={<RequiredNote className="ms-auto mb-0 pe-0.5" />}
      />

      <PortfolioNameField ref={nameRef} value={name} onChange={setName} />

      <div className="mt-2 flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <AssetSearchInput value={query} onChange={setQuery} />
        </div>
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={load.status !== "ready"}
          aria-label={
            appliedCount > 0 ? m("filters_applied", { count: appliedCount }) : m("filters")
          }
          onClick={() => setScreen({ type: "filters", field: null })}
        >
          <SlidersHorizontal data-icon="inline-start" />
          {m("filters")}
          {appliedCount > 0 && (
            // badge-ok: round count dot sized to the row
            <Badge className="size-4 justify-center rounded-full p-0 text-xs leading-none">
              {appliedCount}
            </Badge>
          )}
        </Button>
      </div>

      <AssetsHeader
        selectAllDisabled={visible.length === 0}
        onSelectAll={() => setSelected(select(selected, visible))}
        onClear={assetIds.length > 0 ? () => setSelected(new Set()) : undefined}
      />

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
        {load.status === "loading" ? (
          <output aria-busy="true" aria-label={m("loading")} className="flex flex-col gap-2 px-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </output>
        ) : load.status === "error" ? (
          <div className="flex flex-col items-center">
            <ErrorState className="p-2" description={m("error_description")} />
            <Button type="button" variant="outline" size="sm" onClick={load.onRetry}>
              {m("retry")}
            </Button>
          </div>
        ) : (
          <PortfolioList
            assets={assets}
            selected={selected}
            filters={filters}
            query={query}
            onSelectedChange={setSelected}
            onOpenPark={(parkId) => setScreen({ type: "park", parkId })}
          />
        )}
      </div>

      {errors?.length ? (
        <Alert variant="destructive">
          <AlertDescription>{errors.join(" ")}</AlertDescription>
        </Alert>
      ) : null}
      <Button
        type="button"
        disabled={name === "" || assetIds.length === 0 || pending}
        className="w-full"
        onClick={() => onCreate({ name, assetIds })}
      >
        {pending && <Spinner data-icon="inline-start" />}
        {assetIds.length > 0
          ? m("create_portfolio_count", { count: assetIds.length })
          : m("create_portfolio")}
      </Button>
    </RequiredFieldsProvider>
  );
}

function PortfolioNameField({
  ref,
  value,
  onChange,
}: {
  ref: Ref<HTMLInputElement>;
  value: string;
  onChange: (value: string) => void;
}) {
  const m = useMessages(MESSAGES);
  const id = useId();
  useRegisterRequired(true);

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-sidebar-foreground/70 px-0.5 text-xs">
        <span>
          {m("portfolio_name")}
          <span aria-hidden="true" className="text-warning ms-0.5">
            *
          </span>
        </span>
      </Label>
      <Input
        ref={ref}
        id={id}
        value={value}
        required
        maxLength={100}
        onChange={(event) => onChange(event.target.value)}
        placeholder={m("portfolio_name_placeholder")}
        className={PANEL_INPUT_CLASS_NAME}
      />
    </div>
  );
}

function AssetSearchInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const m = useMessages(MESSAGES);

  return <SearchField value={value} onChange={onChange} placeholder={m("search_assets")} />;
}

function AssetsHeader({
  selectAllDisabled,
  onSelectAll,
  onClear,
}: {
  selectAllDisabled: boolean;
  onSelectAll: () => void;
  onClear?: () => void;
}) {
  const m = useMessages(MESSAGES);

  return (
    <div className="mt-3 flex items-center justify-between px-2">
      <p className="text-sidebar-foreground/50 text-xs font-medium tracking-wide uppercase">
        {m("assets")}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="link"
          size="xs"
          disabled={selectAllDisabled}
          onClick={onSelectAll}
          className="h-auto p-0 text-xs"
        >
          {m("select_all")}
        </Button>
        {onClear ? (
          <Button
            type="button"
            variant="link"
            size="xs"
            onClick={onClear}
            className="h-auto p-0 text-xs"
          >
            {m("clear")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function NoMatchingAssets() {
  const m = useMessages(MESSAGES);

  return (
    <p className="text-sidebar-foreground/50 px-2 py-1.5 text-sm">{m("no_matching_assets")}</p>
  );
}

function PortfolioList({
  assets,
  selected,
  filters,
  query,
  onSelectedChange,
  onOpenPark,
}: {
  assets: PortfolioDialogAsset[];
  selected: ReadonlySet<string>;
  filters: PortfolioFilters;
  query: string;
  onSelectedChange: (selected: ReadonlySet<string>) => void;
  onOpenPark: (parkId: string) => void;
}) {
  const entries = listEntries(assets, selected, filters, query);
  if (entries.length === 0) return <NoMatchingAssets />;

  return (
    <ul className="flex flex-col gap-0.5">
      {entries.map((entry) =>
        entry.type === "park" ? (
          <li key={`park-${entry.park.id}`}>
            <PortfolioParkRow
              park={entry.park}
              state={parkRowState(entry.park, selected, filters)}
              onSelect={() =>
                onSelectedChange(
                  togglePark(selected, visibleAssets(entry.park.assets, filters, query)),
                )
              }
              onOpen={() => onOpenPark(entry.park.id)}
            />
          </li>
        ) : (
          <li key={entry.asset.id}>
            <PortfolioAssetRow
              asset={entry.asset}
              parkName={entry.asset.officeParkName ?? undefined}
              checked={selected.has(entry.asset.id)}
              onSelect={() => onSelectedChange(toggle(selected, entry.asset.id))}
            />
          </li>
        ),
      )}
    </ul>
  );
}

function addressLine({ address, city }: { address: string; city: string }) {
  return [address, city].filter(Boolean).join(", ");
}

function PortfolioAssetRow({
  asset,
  parkName,
  checked,
  onSelect,
}: {
  asset: PortfolioDialogAsset;
  parkName?: string;
  checked: boolean;
  onSelect: () => void;
}) {
  const line = addressLine(asset);

  return (
    <SelectorRow
      media={<Building2 className="text-sidebar-foreground/70 size-4 shrink-0" />}
      title={asset.name}
      caption={parkName}
      description={line}
      descriptionTitle={line}
      checked={checked}
      checkOnNameLine
      pressed={checked}
      onSelect={onSelect}
    />
  );
}

function parkStatus(state: ParkRowState, m: MessageLookup<typeof MESSAGES.messages>) {
  switch (state.type) {
    case "partial":
      return m("park_selected_count", { selected: state.selected, count: state.total });
    case "matching":
      return m("park_matching_count", { matching: state.matching, count: state.total });
    case "count":
    case "all":
      return m("park_asset_count", { count: state.total });
  }
}

function PortfolioParkRow({
  park,
  state,
  onSelect,
  onOpen,
}: {
  park: Park;
  state: ParkRowState;
  onSelect: () => void;
  onOpen: () => void;
}) {
  const m = useMessages(MESSAGES);

  return (
    <SelectorRow
      media={<Building2 className="text-primary size-4 shrink-0" />}
      title={park.name}
      description={park.city}
      descriptionTitle={park.city}
      status={parkStatus(state, m)}
      checked={state.type === "all" || state.type === "partial"}
      checkOnNameLine
      pressed={state.type === "partial" ? "mixed" : state.type === "all"}
      onSelect={onSelect}
      drillInLabel={m("show_assets_in", { name: park.name })}
      onDrillIn={onOpen}
    />
  );
}

function ParkView({
  park,
  filters,
  selected,
  onSelectedChange,
  onBack,
}: {
  park: Park;
  filters: PortfolioFilters;
  selected: ReadonlySet<string>;
  onSelectedChange: (selected: ReadonlySet<string>) => void;
  onBack: () => void;
}) {
  const [query, setQuery] = useState("");
  const visible = parkScreenAssets(park, filters, query);

  return (
    <>
      <ViewHeader title={park.name} onBack={onBack} />
      <AssetSearchInput value={query} onChange={setQuery} />
      <AssetsHeader
        selectAllDisabled={visible.length === 0}
        onSelectAll={() => onSelectedChange(select(selected, visible))}
        onClear={
          park.assets.some((asset) => selected.has(asset.id))
            ? () => onSelectedChange(unselect(selected, park.assets))
            : undefined
        }
      />
      {visible.length === 0 ? (
        <NoMatchingAssets />
      ) : (
        <ul className="flex flex-col gap-0.5">
          {visible.map((asset) => (
            <li key={asset.id}>
              <PortfolioAssetRow
                asset={asset}
                checked={selected.has(asset.id)}
                onSelect={() => onSelectedChange(toggle(selected, asset.id))}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/**
 * The new-portfolio filters, as the mobile filter menu does them: a list of
 * fields, and a second view with one field's options. Each view has its own
 * back arrow, so it replaces the new-portfolio view instead of flying out.
 */
function FiltersView({
  assets,
  value,
  onValueChange,
  field,
  onFieldChange,
  onClose,
}: {
  assets: PortfolioDialogAsset[];
  value: PortfolioFilters;
  onValueChange: (value: PortfolioFilters) => void;
  field: FilterKey | null;
  onFieldChange: (field: FilterKey | null) => void;
  onClose: () => void;
}) {
  const m = useMessages(MESSAGES);

  function setSelected(key: FilterKey, ids: string[]) {
    const next = { ...value };
    if (ids.length > 0) next[key] = ids;
    else delete next[key];
    onValueChange(next);
  }

  const header = (
    <ViewHeader
      title={field ? m(FILTER_LABELS[field]) : m("filters")}
      onBack={field ? () => onFieldChange(null) : onClose}
    />
  );

  if (!field) {
    return (
      <>
        {header}
        {Object.keys(value).length > 0 && (
          <div className="flex justify-end px-2">
            <Button
              type="button"
              variant="link"
              size="xs"
              onClick={() => onValueChange({})}
              className="h-auto p-0 text-xs"
            >
              {m("clear_all")}
            </Button>
          </div>
        )}
        <ul className="flex flex-col gap-0.5">
          {FILTER_KEYS.map((key) => {
            const count = value[key]?.length ?? 0;
            return (
              <li key={key}>
                <Item
                  // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the field label is this button's content; Item projects its children onto the render target at runtime, which the static check can't see.
                  render={<button type="button" />}
                  onClick={() => onFieldChange(key)}
                  className={SIDEBAR_ROW_ITEM}
                >
                  <ItemContent className="min-w-0">
                    <ItemTitle className="text-sidebar-foreground line-clamp-none w-full wrap-break-word text-sm">
                      {m(FILTER_LABELS[key])}
                    </ItemTitle>
                  </ItemContent>
                  {count > 0 && (
                    // badge-ok: round count dot sized to the row
                    <Badge className="size-4 justify-center rounded-full p-0 text-xs leading-none">
                      {count}
                    </Badge>
                  )}
                  <ChevronRight className="text-sidebar-foreground/70 size-4 shrink-0 rtl:rotate-180" />
                </Item>
              </li>
            );
          })}
        </ul>
      </>
    );
  }

  const selected = value[field] ?? [];
  const values = filterOptions(assets, field);
  const allSelected = values.length > 0 && values.every((id) => selected.includes(id));
  const optionLabel = (option: string) =>
    field === "assetType" ? m(ASSET_TYPE_LABELS[option as PortfolioAssetType]) : option;

  return (
    <>
      {header}
      <div className="flex justify-end gap-2 px-2">
        {!allSelected && values.length > 0 && (
          <Button
            type="button"
            variant="link"
            size="xs"
            onClick={() => setSelected(field, values)}
            className="h-auto p-0 text-xs"
          >
            {m("select_all")}
          </Button>
        )}
        {selected.length > 0 && (
          <Button
            type="button"
            variant="link"
            size="xs"
            onClick={() => setSelected(field, [])}
            className="h-auto p-0 text-xs"
          >
            {m("clear")}
          </Button>
        )}
      </div>
      <ul className="flex flex-col gap-0.5">
        {values.map((id) => {
          const checked = selected.includes(id);
          return (
            <li key={id}>
              <Item
                // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the option label is this button's content; Item projects its children onto the render target at runtime, which the static check can't see.
                render={<button type="button" aria-pressed={checked} />}
                onClick={() =>
                  setSelected(
                    field,
                    checked ? selected.filter((other) => other !== id) : [...selected, id],
                  )
                }
                className={SIDEBAR_ROW_ITEM}
              >
                <ItemContent className="min-w-0">
                  <ItemTitle className="text-sidebar-foreground line-clamp-none w-full wrap-break-word text-sm">
                    {optionLabel(id)}
                  </ItemTitle>
                </ItemContent>
                {checked && <Check className="text-sidebar-foreground size-4 shrink-0" />}
              </Item>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function AssetRow({
  asset,
  checked,
  onClick,
}: {
  asset: AssetSelectorAsset;
  checked: boolean;
  onClick: () => void;
}) {
  return (
    <SelectorRow
      media={<Building2 className="text-sidebar-foreground/70 size-4 shrink-0" />}
      title={asset.label}
      description={asset.address}
      checked={checked}
      onSelect={onClick}
    />
  );
}

function OfficeParkRow({
  park,
  checked,
  onSelect,
  onOpen,
}: {
  park: AssetSelectorOfficePark;
  checked: boolean;
  onSelect: () => void;
  /** Omit to hide the chevron that opens the park's assets. */
  onOpen?: () => void;
}) {
  const m = useMessages(MESSAGES);

  return (
    <SelectorRow
      media={<Building2 className="text-primary size-4 shrink-0" />}
      title={park.label}
      description={park.address}
      checked={checked}
      onSelect={onSelect}
      drillInLabel={m("show_assets_in", { name: park.label })}
      onDrillIn={onOpen}
    />
  );
}

/**
 * One row of the list. The row itself selects. The menu and the chevron are buttons beside it, not
 * inside it, because a button can't hold another button.
 */
function SelectorRow({
  media,
  title,
  caption,
  description,
  descriptionTitle,
  status,
  checked,
  checkOnNameLine = false,
  pressed,
  onSelect,
  drillInLabel,
  onDrillIn,
  actions,
}: {
  media: ReactNode;
  title: string;
  caption?: string;
  description: string;
  descriptionTitle?: string;
  status?: string;
  checked: boolean;
  checkOnNameLine?: boolean;
  pressed?: boolean | "mixed";
  onSelect: () => void;
  drillInLabel?: string;
  /** Omit to hide the chevron. */
  onDrillIn?: () => void;
  actions?: ReactNode;
}) {
  return (
    <div className="hover:bg-sidebar-accent flex items-center rounded-md">
      <Item
        // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- `title`/`description` are this button's content; Item projects its children onto the render target at runtime, which the static check can't see.
        render={<button type="button" aria-pressed={pressed} />}
        onClick={onSelect}
        className={cn(SIDEBAR_ROW_ITEM, "min-w-0 flex-1 hover:bg-transparent")}
      >
        <ItemMedia variant="icon">{media}</ItemMedia>
        <ItemContent className="min-w-0 gap-0">
          <ItemTitle className="text-sidebar-foreground line-clamp-none w-full wrap-break-word text-sm font-medium">
            <span className="min-w-0 truncate">{title}</span>
          </ItemTitle>
          {caption ? (
            <ItemDescription className="text-sidebar-foreground/50 truncate text-xs">
              {caption}
            </ItemDescription>
          ) : null}
          <ItemDescription
            title={descriptionTitle}
            className="text-sidebar-foreground/50 truncate text-xs"
          >
            {description}
          </ItemDescription>
          {status ? (
            <ItemDescription className="text-sidebar-foreground/50 truncate text-xs">
              {status}
            </ItemDescription>
          ) : null}
        </ItemContent>
        {checked && (
          <Check
            className={cn(
              "text-sidebar-foreground size-4 shrink-0",
              checkOnNameLine && "mt-0.5 self-start",
            )}
          />
        )}
      </Item>
      {actions}
      {onDrillIn ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={drillInLabel}
          onClick={onDrillIn}
          className={cn(
            "text-sidebar-foreground/50 hover:text-sidebar-foreground me-1 shrink-0 rounded",
            // Puts the chevron's center level with the check mark on the name line.
            checkOnNameLine && "mt-1.25 self-start",
          )}
        >
          <ChevronRight className="size-4" />
        </Button>
      ) : null}
    </div>
  );
}

/** The portfolio menu. Each item shows only when its callback is passed. */
function PortfolioActions({
  portfolio,
  onEdit,
  onDelete,
}: {
  portfolio: AssetSelectorPortfolio;
  onEdit?: (id: string) => void;
  onDelete?: (portfolio: AssetSelectorPortfolio) => void;
}) {
  const m = useMessages(MESSAGES);
  if (!onEdit && !onDelete) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={m("portfolio_actions", { name: portfolio.label })}
            className="text-sidebar-foreground/50 hover:text-sidebar-foreground shrink-0 rounded"
          />
        }
      >
        <EllipsisVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {onEdit ? (
          <DropdownMenuItem onClick={() => onEdit(portfolio.id)}>
            {m("edit_portfolio")}
          </DropdownMenuItem>
        ) : null}
        {onDelete ? (
          <DropdownMenuItem variant="destructive" onClick={() => onDelete(portfolio)}>
            {m("delete_portfolio")}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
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
