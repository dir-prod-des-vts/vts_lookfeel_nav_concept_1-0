// Doc vault data layer. Import hooks and UI model types from "@/api/doc-vault"; never the store.
export * from "./hooks"
export {
  SHELL_NAME_TO_VAULT_ID, resolveVaultAsset, toViewerDocs, resolveViewAbstract, parseDocId,
  type AssetList, type DocVaultFilters, type DocVaultProfile, type ViewAbstractTarget,
} from "./adapters"
export type * from "./wire"
