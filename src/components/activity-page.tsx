import * as React from "react"
import { cardBase } from "@/lib/utils"
import { Check } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { UpdateCard, type FeedEntry } from "@/components/activity-feed"
import { DEAL_FEEDS } from "@/components/deal-profile"

// The global feed gathers every deal's updates, comments, emails and agent notes in one list,
// with a read state per entry as in the legacy activity feed.

type Filter = "all" | "unread" | "comment" | "email" | "agent"

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "comment", label: "Comments" },
  { value: "email", label: "Emails" },
  { value: "agent", label: "Agent notes" },
]

const ENTRIES: { id: string; entry: FeedEntry }[] = Object.entries(DEAL_FEEDS).flatMap(([deal, list]) =>
  list.map((entry, i) => ({ id: `${deal}-${i}`, entry })),
)

export function ActivityPage() {
  const [filter, setFilter] = React.useState<Filter>("all")
  const [search, setSearch] = React.useState("")
  const [read, setRead] = React.useState<Set<string>>(() => new Set())

  const visible = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return ENTRIES.filter(({ id, entry }) => {
      if (filter === "unread" && read.has(id)) return false
      if (filter !== "all" && filter !== "unread" && entry.kind !== (filter === "comment" ? "comment" : filter)) return false
      if (q && !`${entry.name} ${entry.message}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [filter, search, read])

  const unread = ENTRIES.filter(e => !read.has(e.id)).length

  function markAllRead() {
    setRead(new Set(ENTRIES.map(e => e.id)))
    toast.success("All activity marked as read")
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input className="w-full sm:w-72" placeholder="Search activity" aria-label="Search activity" value={search} onChange={e => setSearch(e.target.value)} />
        <ToggleGroup variant="outline" className="flex-wrap" value={[filter]} onValueChange={v => { if (v[0]) setFilter(v[0] as Filter) }}>
          {FILTERS.map(f => <ToggleGroupItem key={f.value} value={f.value}>{f.label}</ToggleGroupItem>)}
        </ToggleGroup>
        <Badge variant="info">{unread} unread</Badge>
        <Button variant="outline" className="ml-auto" onClick={markAllRead} disabled={unread === 0}><Check className="h-3.5 w-3.5" />Mark all as read</Button>
      </div>

      <div className={cardBase}>
        {visible.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No activity to show</EmptyTitle>
              <EmptyDescription>Try a different filter or search.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {visible.map(({ id, entry }) => (
              <li key={id} className="flex items-start gap-3">
                <Button variant="ghost" size="icon-sm" aria-label={read.has(id) ? "Mark as unread" : "Mark as read"}
                  onClick={() => setRead(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })}>
                  <span className={read.has(id) ? "h-2 w-2 rounded-full border border-border" : "h-2 w-2 rounded-full bg-primary"} />
                </Button>
                <div className="min-w-0 flex-1"><UpdateCard entry={entry} /></div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
