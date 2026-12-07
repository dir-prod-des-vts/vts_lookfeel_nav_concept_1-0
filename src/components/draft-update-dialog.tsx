import * as React from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { Deal } from "@/components/deals-page"

export const PEER_P75: Record<string, number> = { Inquiry: 28, Touring: 34, Proposal: 52, LOI: 61, Legal: 45, "Lease Out": 41 }
export const NEXT_STEP: Record<string, string> = {
  Inquiry: "Is the tenant still looking, and should we send availability?",
  Touring: "Should we send a proposal or schedule a second tour?",
  Proposal: "What is the blocker, and is there a date we can hold them to?",
  LOI: "Are they still pursuing the space, and what would move this forward?",
  Legal: "Has counsel been confirmed on both sides?",
  "Lease Out": "Do we have a signature date from their side?",
}
export const LEADS = ["Dana Fox", "Sarah Chen", "Marcus Lee"]

export function leadFor(deal: Deal) {
  return LEADS[(parseInt(deal.id.replace(/\D/g, ""), 10) || 0) % LEADS.length]
}

/** The update the deal monitor drafts for a deal that has gone quiet. */
export function buildDraft(deal: Deal, daysInStage: number, peerP75: number, daysIdle: number) {
  return `@${leadFor(deal)} ${deal.tenant} has been at ${deal.stage} for ${daysInStage} days. 3 in 4 similar deals left ${deal.stage} by day ${peerP75}. No activity in ${daysIdle} days. ${NEXT_STEP[deal.stage] ?? "What would move this forward?"}`
}

export function DraftUpdateDialog({ tenant, noun = "update", initialText, open, onClose, onPost }: {
  tenant?: string
  /** Word used in the title and the post button, such as "update" or "follow-up". */
  noun?: string
  initialText: string
  open: boolean
  onClose: () => void
  onPost: () => void
}) {
  const [text, setText] = React.useState(initialText)
  React.useEffect(() => { if (open) setText(initialText) }, [open, initialText])
  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{noun === "update" ? "Draft update for" : "Follow up on"} {tenant}</DialogTitle>
          <DialogDescription>Drafted from deal fields only. It posts as you, on the deal.</DialogDescription>
        </DialogHeader>
        <Textarea value={text} onChange={e => setText(e.target.value)} className="min-h-36 text-sm" />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={onPost}>Post {noun}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
