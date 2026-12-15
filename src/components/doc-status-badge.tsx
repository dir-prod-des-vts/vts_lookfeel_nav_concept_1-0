import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { ViewerDocStatus } from "@/lib/abstract-data"

// The four abstraction statuses of a document in the VTS app, with the same words and tooltips.

export const DOC_STATUS_LABEL: Record<ViewerDocStatus, string> = {
  processing: "Processing",
  expert_verified: "Expert verified",
  do_not_process: "Out of scope",
  invalid: "Invalid",
}

const DOC_STATUS_TIP: Record<ViewerDocStatus, string> = {
  processing: "The abstraction of this document is currently being processed.",
  expert_verified: "The abstraction of this document has been verified by an expert.",
  do_not_process: "This document type isn't currently supported for abstraction.",
  invalid: "This document could not be processed for abstraction.",
}

const DOC_STATUS_CLS: Record<ViewerDocStatus, string> = {
  expert_verified: "border-success/20 bg-success/10 text-success-text",
  processing: "border-warning/20 bg-warning/10 text-warning-text",
  do_not_process: "border-border bg-muted text-muted-foreground",
  invalid: "border-destructive/20 bg-destructive/10 text-destructive",
}

export function DocStatusBadge({ status }: { status?: ViewerDocStatus }) {
  if (!status) return <span className="text-sm text-muted-foreground">—</span>
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <Badge variant="outline" className={cn("font-medium", DOC_STATUS_CLS[status])}>{DOC_STATUS_LABEL[status]}</Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{DOC_STATUS_TIP[status]}</TooltipContent>
    </Tooltip>
  )
}

// A tenancy's status comes from all of its documents. Out of scope documents are left out. Any
// document still processing makes the set processing; the set is verified once every one is.
export function docSetStatus(docs: { status?: ViewerDocStatus }[]): "processing" | "expert_verified" | null {
  const inScope = docs.filter(d => d.status !== "do_not_process")
  if (inScope.length === 0) return null
  if (inScope.some(d => d.status === "processing")) return "processing"
  if (inScope.every(d => d.status === "expert_verified")) return "expert_verified"
  return null
}

const SET_TIP = {
  processing: "There are documents related to this tenancy with abstraction in progress. Any documents that have been abstracted show the current state of this lease.",
  expert_verified: "All documents related to this tenancy are abstracted and verified.",
}

export function DocSetStatusBadge({ docs }: { docs: { status?: ViewerDocStatus }[] }) {
  const status = docSetStatus(docs)
  if (!status) return <span className="text-sm text-muted-foreground">—</span>
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <Badge variant="outline" className={cn("font-medium", DOC_STATUS_CLS[status])}>{DOC_STATUS_LABEL[status]}</Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{SET_TIP[status]}</TooltipContent>
    </Tooltip>
  )
}
