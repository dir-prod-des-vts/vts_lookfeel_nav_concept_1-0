import { Badge, type BadgeTone } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  MISSING_VALUE, SET_STATUS_LABEL, SET_STATUS_TIP, displayStatus, docSetStatus,
  type StatusTone, type VaultDoc,
} from "@/data/doc-vault"

// Status pills for the Doc vault table. The words, tones and tooltips come from the data layer so the
// out-of-scope override and the document set rules match the VTS app.

const TONE: Record<StatusTone, BadgeTone> = { attention: "warning", success: "success", neutral: "neutral", critical: "destructive" }

function Missing() {
  return <span className="text-sm text-muted-foreground">{MISSING_VALUE}</span>
}

export interface DocStatusPillProps {
  doc: Pick<VaultDoc, "status" | "category"> & Partial<Pick<VaultDoc, "scope">>
  /** When on, sublease, commission and other documents with no or processing status read Out of scope. */
  outOfScopeFlag?: boolean
}

/** One document's status. A missing status shows a placeholder with no tooltip. */
export function DocStatusPill({ doc, outOfScopeFlag }: DocStatusPillProps) {
  // Building documents have no abstraction status.
  if (doc.scope === "building") return <Missing />
  const s = displayStatus(doc, { outOfScopeFlag })
  if (!s.tone || !s.tip) return <Missing />
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <Badge variant={TONE[s.tone]}>{s.label}</Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{s.tip}</TooltipContent>
    </Tooltip>
  )
}

/** A tenancy's status from all of its documents: processing wins, then all verified, otherwise none. */
export function DocSetStatusPill({ docs }: { docs: Pick<VaultDoc, "status">[] }) {
  const status = docSetStatus(docs)
  if (!status) return <Missing />
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <Badge variant={status === "processing" ? "warning" : "success"}>{SET_STATUS_LABEL[status]}</Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{SET_STATUS_TIP[status]}</TooltipContent>
    </Tooltip>
  )
}
