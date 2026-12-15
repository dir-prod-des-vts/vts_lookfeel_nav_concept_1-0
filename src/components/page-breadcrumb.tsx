import * as React from "react"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

interface Crumb {
  label: string
  onClick?: () => void
}

interface PageBreadcrumbProps {
  crumbs: Crumb[]
  /** Receives the element at the right end of the row, so a page can portal its actions in line with the breadcrumb. */
  actionsRef?: (el: HTMLDivElement | null) => void
}

export function PageBreadcrumb({ crumbs, actionsRef }: PageBreadcrumbProps) {
  if (crumbs.length < 2) return null
  const parents = crumbs.slice(0, -1)
  const current = crumbs[crumbs.length - 1]

  const trail = (
    <Breadcrumb>
      <BreadcrumbList>
        {parents.map((c, i) => (
          <React.Fragment key={i}>
            <BreadcrumbItem>
              <BreadcrumbLink
                className="cursor-pointer text-xs"
                onClick={c.onClick}
              >
                {c.label}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
          </React.Fragment>
        ))}
        <BreadcrumbItem>
          <BreadcrumbPage className="text-xs">{current.label}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
  if (!actionsRef) return trail
  return (
    <div className="flex min-h-6 items-center justify-between gap-2">
      {trail}
      <div ref={actionsRef} className="flex items-center gap-2" />
    </div>
  )
}
