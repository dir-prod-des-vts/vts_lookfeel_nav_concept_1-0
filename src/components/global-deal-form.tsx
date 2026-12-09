import * as React from "react"
import { DealFormDialog, valuesToDeal } from "@/components/deal-form"
import { DEALS, type Deal } from "@/components/deals-page"
import { addDeal, setAddDealOpen, useAddDealOpen } from "@/lib/add-deal"

/** The add deal form, opened from the header on any page. */
export function GlobalDealForm({ onAddProposal }: { onAddProposal?: (deal: Deal) => void }) {
  const open = useAddDealOpen()
  const tenants = React.useMemo(() => DEALS.map(d => d.tenant), [])
  const leases = React.useMemo(() => DEALS.map(d => `${d.tenant}, ${d.asset}`), [])
  return (
    <DealFormDialog
      tenants={tenants}
      leases={leases}
      open={open}
      mode="add"
      onOpenChange={setAddDealOpen}
      onSave={(values, { addProposal }) => {
        const next = valuesToDeal(values, `n${Date.now()}`)
        addDeal(next)
        if (addProposal) onAddProposal?.(next)
      }}
    />
  )
}
