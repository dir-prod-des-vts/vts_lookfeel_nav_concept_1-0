import * as React from "react"
import { Plus, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Combobox, ComboboxCollection, ComboboxContent, ComboboxEmpty, ComboboxGroup, ComboboxInput, ComboboxItem, ComboboxLabel, ComboboxList,
} from "@/components/ui/combobox"
import { Label } from "@/components/ui/label"
import { useTenantSearch, useUploadConfig, type CapIqTenantModel, type TenantSearchResult, type UploadTenantModel, type VaultTenantModel } from "@/api/uploads"
import { createTenantOptionLabel, customTenant } from "@/data/doc-vault"

export type TenantOption =
  | { kind: "vault"; key: string; label: string; detail: string; result: VaultTenantModel }
  | { kind: "cap_iq"; key: string; label: string; detail: string; result: CapIqTenantModel }
  | { kind: "create"; key: string; label: string; detail: string; name: string }

interface TenantGroup { value: string; items: TenantOption[] }

export function optionToTenant(o: TenantOption): UploadTenantModel {
  if (o.kind === "vault") {
    const r = o.result
    return { id: r.id, globalTenantId: r.globalTenantId, capIqId: r.capIqId, name: r.name, logoUrl: r.logoUrl, industry: r.industry, industryId: r.industryId }
  }
  if (o.kind === "cap_iq") {
    const r = o.result
    return { id: null, globalTenantId: r.globalTenantId, capIqId: r.capIqId, name: r.name, logoUrl: r.logoUrl, industry: r.industry, industryId: r.industryId }
  }
  return { ...customTenant(o.name), globalTenantId: null }
}

/** Builds the grouped result list: vault tenants first, then external, then the create option last. */
export function buildTenantGroups(query: string, res: TenantSearchResult | undefined, excludeCapIqIds: string[], excludeNames: string[]): TenantGroup[] {
  const q = query.trim()
  if (!q || !res) return []
  const taken = new Set(excludeNames.map(n => n.trim().toLowerCase()))
  const vault = res.vaultTenants.filter(t => !(t.capIqId && excludeCapIqIds.includes(t.capIqId)))
  const capIq = res.capIqTenants.filter(t => !excludeCapIqIds.includes(t.capIqId) && !taken.has(t.name.toLowerCase()))
  const groups: TenantGroup[] = []
  if (vault.length) groups.push({ value: "Tenants in your vault", items: vault.map(r => ({ kind: "vault" as const, key: `v-${r.id}`, label: r.name, detail: r.industry, result: r })) })
  if (capIq.length) groups.push({ value: "External tenants", items: capIq.map(r => ({ kind: "cap_iq" as const, key: `c-${r.capIqId}`, label: r.name, detail: `${r.city}, ${r.state}`, result: r })) })
  if (res.allowCreate && !taken.has(q.toLowerCase())) groups.push({ value: "Custom tenant", items: [{ kind: "create", key: "create", label: createTenantOptionLabel(q), detail: "", name: q }] })
  return groups
}

export interface TenantSelectorProps extends Omit<React.ComponentProps<"div">, "onSelect"> {
  /** The asset the tenants are searched for. */
  propertyId: string | number
  /** Label text: "Select a tenant" first, "Add another tenant" after one is committed. */
  label: string
  /** Vault ids already added, in the `id:{n}` form of tenantKey. */
  excludeKeys: string[]
  excludeCapIqIds?: string[]
  /** Custom tenant names already added; compared trimmed and lowercased. */
  excludeNames?: string[]
  onSelect: (tenant: UploadTenantModel) => void
}

/** Tenant search combobox with a 300 ms debounce, vault results first, external results next and a create option last. */
export const TenantSelector = React.forwardRef<HTMLDivElement, TenantSelectorProps>(function TenantSelector(
  { propertyId, label, excludeKeys, excludeCapIqIds = [], excludeNames = [], onSelect, className, ...props }, ref,
) {
  const id = React.useId()
  const [input, setInput] = React.useState("")
  const [query, setQuery] = React.useState("")
  const { vault } = useUploadConfig()

  React.useEffect(() => {
    const t = window.setTimeout(() => setQuery(input), vault.tenantSearchDebounceMs)
    return () => window.clearTimeout(t)
  }, [input, vault.tenantSearchDebounceMs])

  const excludeKey = excludeKeys.join("|")
  const excludeIq = excludeCapIqIds.join("|")
  const excludeName = excludeNames.join("|")
  const search = useTenantSearch({ propertyId, term: query, excludeKeys })
  const groups = React.useMemo(
    () => buildTenantGroups(query, search.data, excludeCapIqIds, excludeNames),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, search.data, excludeKey, excludeIq, excludeName],
  )

  return (
    <div ref={ref} className={cn("flex flex-col gap-1.5", className)} {...props}>
      <Label htmlFor={id}>{label}<span aria-hidden className="text-destructive">*</span></Label>
      <Combobox<TenantOption>
        items={groups}
        filter={null}
        value={null}
        inputValue={input}
        onInputValueChange={setInput}
        itemToStringLabel={o => o.label}
        onValueChange={o => {
          if (!o) return
          onSelect(optionToTenant(o))
          setInput("")
          setQuery("")
        }}
      >
        <ComboboxInput id={id} placeholder="Select a tenant" showTrigger={false} />
        <ComboboxContent>
          <ComboboxEmpty>{search.isLoading ? "Searching" : "No tenants found"}</ComboboxEmpty>
          <ComboboxList>
            {(group: TenantGroup) => (
              <ComboboxGroup key={group.value} items={group.items}>
                <ComboboxLabel>{group.value}</ComboboxLabel>
                <ComboboxCollection>
                  {(o: TenantOption) => (
                    <ComboboxItem key={o.key} value={o}>
                      {o.kind === "create" ? <Plus /> : <Search />}
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate">{o.label}</span>
                        {o.detail && <span className="truncate text-xs text-muted-foreground">{o.detail}</span>}
                      </span>
                    </ComboboxItem>
                  )}
                </ComboboxCollection>
              </ComboboxGroup>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  )
})
