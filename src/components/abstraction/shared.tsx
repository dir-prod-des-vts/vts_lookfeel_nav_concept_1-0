import * as React from "react"
import { Badge, type BadgeTone } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import {
  STATUS_LABEL, TASK_STATUS_TOOLTIP, docSetStatusTooltip, getSnapshot, subscribe, visibleAssignees, assigneeNames,
  type AbstractionState, type Assignee, type TaskStatus,
} from "@/data/abstraction"

// Small pieces shared by the Abstraction page, its drawer and its dialogs.

/** Live view of the in-memory mock store. */
export const useAbstractionState = (): AbstractionState => React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)

export const BADGE_TONE: Record<TaskStatus, BadgeTone> = {
  submitted: "info",
  work_in_progress: "info",
  response_to_abg: "info",
  approval_requested: "info",
  question_to_client: "warning",
  abstract_completed: "success",
  do_not_process: "neutral",
  invalid_documents: "neutral",
}

export const initials = (name: string) => name.split(" ").filter(Boolean).map(w => w[0]).join("").slice(0, 2)

export interface TaskStatusLabelProps extends Omit<React.ComponentProps<"span">, "children"> {
  status: TaskStatus | null
  /** Doc set rows use the doc set tooltip texts. */
  docSet?: boolean
}

/** Status badge with the legacy tooltip. Renders nothing when there is no status. */
export function TaskStatusLabel({ status, docSet = false, ...props }: TaskStatusLabelProps) {
  if (!status) return null
  const tip = docSet ? docSetStatusTooltip(status) : TASK_STATUS_TOOLTIP[status]
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" {...props} />}>
        <Badge variant={BADGE_TONE[status]}>{STATUS_LABEL[status]}</Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{tip}</TooltipContent>
    </Tooltip>
  )
}

export interface AssigneesProps extends Omit<React.ComponentProps<"span">, "children"> {
  people: Assignee[]
  size?: "sm" | "default"
}

/** Up to three avatars sorted by name with the full list in a tooltip. "None" when empty. */
export function Assignees({ people, size = "sm", className, ...props }: AssigneesProps) {
  if (!people.length) return <span className="text-sm text-muted-foreground">None</span>
  const shown = visibleAssignees(people)
  return (
    <Tooltip>
      <TooltipTrigger render={<span className={className ?? "inline-flex"} {...props} />}>
        <AvatarGroup>
          {shown.map(p => <Avatar key={p.id} size={size}><AvatarFallback>{initials(p.name)}</AvatarFallback></Avatar>)}
          {people.length > shown.length && <AvatarGroupCount>+{people.length - shown.length}</AvatarGroupCount>}
        </AvatarGroup>
      </TooltipTrigger>
      <TooltipContent>{assigneeNames(people).join(", ")}</TooltipContent>
    </Tooltip>
  )
}

export const head = <T,>(title: string): ColumnDef<T, unknown>["header"] =>
  ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />

export const muted = (text: string) => <span className="whitespace-nowrap text-sm text-muted-foreground">{text}</span>

/** Collects every page of a paged query. */
export function collectPages<T>(query: (page: number) => { rows: T[]; totalPages: number }): T[] {
  const first = query(0)
  const out = [...first.rows]
  for (let p = 1; p < first.totalPages; p++) out.push(...query(p).rows)
  return out
}
