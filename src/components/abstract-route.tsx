import * as React from "react"
import { BuildingHeader } from "@/components/building-header"
import { PageBreadcrumb } from "@/components/page-breadcrumb"
import { AbstractPage } from "@/components/abstract-page"
import { TenantLogoImage } from "@/components/deal-profile"
import { useAbstract } from "@/api/abstract"

type HeaderProps = React.ComponentProps<typeof BuildingHeader>

interface AbstractByIdRouteProps {
  /** The abstract to show. Doc vault documents and abstraction tasks carry it as `abstract_id`. */
  abstractId: string
  /** The shell's page header props; this route overrides the title, image and address. */
  headerProps: HeaderProps
  /** Breadcrumb root: "Doc vault" or "Abstraction". */
  backLabel: string
  onBack: () => void
}

/**
 * Opens an abstract from its id alone, with no prototype lease. The header comes from the loaded abstract (tenant and
 * property), through the same query the page uses, so the abstract is fetched once.
 */
export function AbstractByIdRoute({ abstractId, headerProps, backLabel, onBack }: AbstractByIdRouteProps) {
  const ref = React.useMemo(() => ({ abstractId, leaseId: null, tenantName: null, assetName: null }), [abstractId])
  const abstract = useAbstract(ref).data
  const tenant = abstract?.tenant.name ?? "Abstract"
  return (
    <div className="flex flex-col gap-4 min-h-[calc(100vh-2rem)]">
      <BuildingHeader
        {...headerProps}
        name={tenant}
        pageName="Abstract"
        address={abstract?.property.name}
        image={abstract ? <div className="relative shrink-0 w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-full overflow-hidden border border-border/30 shadow-sm"><TenantLogoImage name={abstract.tenant.name} /></div> : undefined}
        badges={undefined}
        actions={undefined}
      />
      <PageBreadcrumb crumbs={[{ label: backLabel, onClick: onBack }, { label: tenant }]} />
      <AbstractPage abstractId={abstractId} />
    </div>
  )
}
