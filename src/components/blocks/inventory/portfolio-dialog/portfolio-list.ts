// Synced from reimagined @ 6cb94c6e (design-system/src/blocks/inventory/portfolio-dialog/portfolio-list.ts). Edit only to fix imports.
import type {
  PortfolioAssetType,
  PortfolioDialogAsset,
} from "@/components/blocks/inventory/asset-selector";

import { matchesQuery } from "../matches-query";

export const FILTER_KEYS = [
  "assetType",
  "jvPartner",
  "fund",
  "client",
  "assetManager",
  "developmentStatus",
  "region",
  "legalEntity",
] as const;

export type FilterKey = (typeof FILTER_KEYS)[number];

export type PortfolioFilters = Partial<Record<FilterKey, string[]>>;

const ASSET_TYPES: PortfolioAssetType[] = ["industrial", "office", "retail"];

export interface Park {
  id: string;
  name: string;
  city: string;
  assets: PortfolioDialogAsset[];
}

export type ListEntry =
  | { type: "park"; park: Park }
  | { type: "asset"; asset: PortfolioDialogAsset };

export type ParkRowState =
  | { type: "count"; total: number }
  | { type: "matching"; matching: number; total: number }
  | { type: "partial"; selected: number; total: number }
  | { type: "all"; total: number };

function valuesFor({ assetTypes, meta }: PortfolioDialogAsset, key: FilterKey): string[] {
  switch (key) {
    case "assetType":
      return assetTypes;
    case "jvPartner":
      return meta.jvPartners;
    case "fund":
      return meta.funds;
    case "client":
      return meta.clients;
    case "assetManager":
      return meta.assetManagers;
    case "developmentStatus":
      return meta.developmentStatuses;
    case "region":
      return meta.region ? [meta.region] : [];
    case "legalEntity":
      return meta.legalEntity ? [meta.legalEntity] : [];
  }
}

export function filterOptions(assets: PortfolioDialogAsset[], key: FilterKey): string[] {
  if (key === "assetType") return ASSET_TYPES;
  const values = new Set(assets.flatMap((asset) => valuesFor(asset, key)).filter(Boolean));
  return [...values].toSorted((a, b) => a.localeCompare(b));
}

function matchesFilters(asset: PortfolioDialogAsset, filters: PortfolioFilters) {
  return FILTER_KEYS.every((key) => {
    const wanted = filters[key];
    return !wanted?.length || valuesFor(asset, key).some((value) => wanted.includes(value));
  });
}

export function visibleAssets(
  assets: PortfolioDialogAsset[],
  filters: PortfolioFilters,
  query: string,
) {
  return assets.filter(
    (asset) =>
      matchesFilters(asset, filters) &&
      matchesQuery(query, asset.name, asset.city, asset.address, asset.officeParkName ?? ""),
  );
}

export function toParks(assets: PortfolioDialogAsset[]): Park[] {
  const parks = new Map<string, Park>();
  for (const asset of assets) {
    if (asset.officeParkId === null) continue;
    const park = parks.get(asset.officeParkId);
    if (park) park.assets.push(asset);
    else {
      parks.set(asset.officeParkId, {
        id: asset.officeParkId,
        name: asset.officeParkName ?? "",
        city: asset.city,
        assets: [asset],
      });
    }
  }
  return [...parks.values()];
}

export function listEntries(
  assets: PortfolioDialogAsset[],
  selected: ReadonlySet<string>,
  filters: PortfolioFilters,
  query: string,
): ListEntry[] {
  const searching = query.trim() !== "";
  const matching = new Set(visibleAssets(assets, filters, query));
  const hasSelected = (park: Park) => park.assets.some((asset) => selected.has(asset.id));

  // Choosing a row doesn't keep it listed: every row has to match the filters and the search.
  const parks = toParks(assets).filter((park) => {
    const shown = park.assets.filter((asset) => matching.has(asset));
    return (
      shown.length > 0 &&
      (matchesQuery(query, park.name, park.city) || shown.some((asset) => selected.has(asset.id)))
    );
  });
  // The park row stands for its chosen assets, so they never get a row of their own.
  const rows = assets.filter((asset) => {
    if (!matching.has(asset)) return false;
    return asset.officeParkId === null || (searching && !selected.has(asset.id));
  });

  const parkEntries = (chosen: boolean): ListEntry[] =>
    parks.filter((park) => hasSelected(park) === chosen).map((park) => ({ type: "park", park }));
  const assetEntries = (chosen: boolean): ListEntry[] =>
    rows
      .filter((asset) => selected.has(asset.id) === chosen)
      .map((asset) => ({ type: "asset", asset }));

  return [
    ...parkEntries(true),
    ...assetEntries(true),
    ...parkEntries(false),
    ...assetEntries(false),
  ];
}

export function parkRowState(
  park: Park,
  selected: ReadonlySet<string>,
  filters: PortfolioFilters,
): ParkRowState {
  const total = park.assets.length;
  const chosen = park.assets.filter((asset) => selected.has(asset.id)).length;
  if (chosen === total) return { type: "all", total };
  if (chosen > 0) return { type: "partial", selected: chosen, total };
  const matching = park.assets.filter((asset) => matchesFilters(asset, filters)).length;
  return matching < total ? { type: "matching", matching, total } : { type: "count", total };
}

export function parkScreenAssets(park: Park, filters: PortfolioFilters, query: string) {
  return park.assets.filter(
    (asset) => matchesFilters(asset, filters) && matchesQuery(query, asset.name, asset.address),
  );
}

export function select(selected: ReadonlySet<string>, assets: PortfolioDialogAsset[]) {
  return new Set([...selected, ...assets.map((asset) => asset.id)]);
}

export function unselect(selected: ReadonlySet<string>, assets: PortfolioDialogAsset[]) {
  const next = new Set(selected);
  for (const asset of assets) next.delete(asset.id);
  return next;
}

export function toggle(selected: ReadonlySet<string>, id: string) {
  const next = new Set(selected);
  if (!next.delete(id)) next.add(id);
  return next;
}

export function togglePark(selected: ReadonlySet<string>, eligible: PortfolioDialogAsset[]) {
  return eligible.every((asset) => selected.has(asset.id))
    ? unselect(selected, eligible)
    : select(selected, eligible);
}
