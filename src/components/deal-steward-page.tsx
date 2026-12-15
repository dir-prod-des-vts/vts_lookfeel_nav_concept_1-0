import * as React from "react"
import { cn } from "@/lib/utils"
import { Button, buttonVariants } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Card } from "@/components/ui/card"
import { LogoMenuContent } from "@/components/logo-menu-content"
import {
  ArrowUp, PanelLeft, ChevronDown, MoreHorizontal,
  FilePlus2, ExternalLink, Search, Mic, AudioLines,
  Plus, X, ArrowLeft, Play, ThumbsUp, Copy, RefreshCw,
  Clock, Activity,
} from "lucide-react"

// ─── Types ────────────────────────────────────────────────────────────────────

type Role = "user" | "assistant"

interface AgentMessage {
  id: string
  role: Role
  content: string
  timestamp: string
}

interface AgentSession {
  id: string
  title: string
  time: string
  messages: AgentMessage[]
}

interface AgentType {
  id: string
  name: string
  description: string
}

interface ActiveAgent {
  id: string
  name: string
  schedule: string
  status: "active" | "paused"
  lastRun: string
}

// ─── Data ─────────────────────────────────────────────────────────────────────
// Aligned with the Deal Hygiene and Deal Monitor PRD (24 Nov 2026):
// schedules only, a list in the app for the deal lead, read and draft only.

interface AgentTypeDefaults {
  frequency: string
  listLength: "Standard" | "Short"
  chatPrompt: string
}

const AGENT_TYPES: (AgentType & { defaults: AgentTypeDefaults })[] = [
  {
    id: "stall-watch", name: "Stall Watch",
    description: "Live deals idle 14 to 180 days that have sat in stage longer than 3 in 4 similar deals · with a reason and a drafted comment",
    defaults: { frequency: "Weekly", listLength: "Standard", chatPrompt: "Each week, show me the deals that need a push." },
  },
  {
    id: "pipeline-drift", name: "Pipeline Drift",
    description: "One headline when cycle time or stage aging moves outside its normal range · opens the deals behind it",
    defaults: { frequency: "Weekly", listLength: "Standard", chatPrompt: "Tell me each week when deal cycle time starts slipping." },
  },
  {
    id: "broker-kpis", name: "Lead KPIs",
    description: "Conversion, stage velocity and dead-deal rate by deal lead, in the pipeline review",
    defaults: { frequency: "Weekly", listLength: "Standard", chatPrompt: "Add conversion and stage velocity by deal lead to my pipeline review." },
  },
  {
    id: "stale-cleanup", name: "Clean-up list",
    description: "Deal Hygiene · deals idle 180+ days, likely duplicates and expired leases still marked active · keep, close or merge",
    defaults: { frequency: "Weekly", listLength: "Standard", chatPrompt: "Give me a weekly list of dead deals to clean up before my pipeline review." },
  },
]

const ACTIVE_AGENTS: ActiveAgent[] = [
  { id: "a1", name: "Pipeline review · my team",       schedule: "Mon · 7:00 AM",  status: "active", lastRun: "Today, 7:00 AM" },
  { id: "a2", name: "Clean-up list · VTS Tower",       schedule: "Sun · 9:00 PM",  status: "active", lastRun: "Yesterday, 9:00 PM" },
  { id: "a3", name: "Idle 14+ days · my deals",        schedule: "Mon · 7:00 AM",  status: "active", lastRun: "Today, 7:00 AM" },
  { id: "a4", name: "Pipeline Drift · all assets",     schedule: "Mon · 7:00 AM",  status: "paused", lastRun: "Nov 23" },
]

const SESSIONS: AgentSession[] = [
  {
    id: "s1", title: "Pipeline review · my team", time: "Today",
    messages: [
      { id: "m1", role: "user",      timestamp: "8:55 AM", content: "Each Monday morning, show me which of my team's deals need a push and why." },
      { id: "m2", role: "assistant", timestamp: "9:01 AM", content: "Deal Monitor is on for your team's deals. Every Monday at 7:00 AM your time, the pipeline review lists live deals that have sat in stage longer than 3 in 4 similar deals, with the reason and a drafted comment for each. You post, edit, snooze or reject each draft. Nothing is posted for you." },
    ],
  },
  {
    id: "s2", title: "Clean-up list · VTS Tower", time: "Yesterday",
    messages: [
      { id: "m1", role: "user",      timestamp: "2:10 PM", content: "Find the dead deals at VTS Tower so I can clean them up before the pipeline review." },
      { id: "m2", role: "assistant", timestamp: "2:14 PM", content: "Deal Hygiene is on for VTS Tower. Every Sunday night it builds a Clean-up list of deals idle 180+ days, likely duplicates and expired leases still marked active. You keep, close or merge each one through the deal mass edit. Nothing changes until you confirm." },
    ],
  },
  {
    id: "s3", title: "Idle 14+ days · my deals", time: "Nov 24",
    messages: [
      { id: "m1", role: "user",      timestamp: "3:55 PM", content: "Every Monday at 7, flag my deals idle 14+ days." },
      { id: "m2", role: "assistant", timestamp: "4:01 PM", content: "I drafted a custom rule: every Monday at 7:00 AM, list your deals with no activity for 14+ days. It is not running yet. Review the rule in the settings panel and approve it to turn it on. Note that a fixed idle rule flags far more deals than Stall Watch, which compares each deal with similar deals." },
    ],
  },
]

function generateAgentResponse(text: string): string {
  const l = text.toLowerCase()
  if (l.includes("clean") || l.includes("dead") || l.includes("duplicate") || l.includes("stale"))
    return "Deal Hygiene drafted a weekly Clean-up list: deals idle 180+ days, likely duplicates and expired leases still marked active. You keep, close or merge each one. Review it in the settings panel and approve it to turn it on."
  if (l.includes("days") || l.includes("idle") || l.includes("no update") || l.includes("inactive"))
    return "I drafted a custom rule with your idle threshold. It is not running yet: review the rule in the settings panel and approve it. Stall Watch, which compares each deal with similar deals, usually gives a shorter and more accurate list."
  if (l.includes("drift") || l.includes("cycle") || l.includes("slipping") || l.includes("velocity"))
    return "Pipeline Drift drafted. It adds one headline to your pipeline review when cycle time or stage aging moves outside its normal range. Review it in the settings panel and approve it to turn it on."
  if (l.includes("push") || l.includes("stall") || l.includes("stuck") || l.includes("monday"))
    return "Stall Watch drafted for your deals. Each week it lists live deals that have sat in stage longer than 3 in 4 similar deals, with the reason and a drafted comment. Review it in the settings panel and approve it to turn it on."
  return "Monitor drafted. Review the day, scope and list length in the settings panel, then approve it. It reads and drafts only. You make every change."
}

// ─── Left rail ────────────────────────────────────────────────────────────────

function AgentRail({
  activeAgentId,
  onSelectAgent,
  onSelectType,
  onNewAgent,
  collapsed,
  onToggleCollapse,
  logoOpen,
  onLogoOpenChange,
  isDark,
  onToggleDark,
}: {
  activeAgentId: string
  onSelectAgent: (id: string) => void
  onSelectType: (typeId: string) => void
  onNewAgent: () => void
  collapsed: boolean
  onToggleCollapse: () => void
  logoOpen: boolean
  onLogoOpenChange: (open: boolean) => void
  isDark: boolean
  onToggleDark?: () => void
}) {
  const [typesOpen, setTypesOpen]  = React.useState(true)
  const [agentsOpen, setAgentsOpen] = React.useState(true)

  if (collapsed) {
    return (
      <div className="flex flex-col items-center py-3 gap-3 flex-1">
        <Button variant="ghost" size="icon" onClick={onToggleCollapse}>
          <PanelLeft className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={onToggleCollapse}>
          <Search className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" onClick={onNewAgent}>
          <FilePlus2 className="h-4 w-4" />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger className={buttonVariants({ variant: "ghost", size: "icon" })}>
            <Activity className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start" className="w-56">
            {AGENT_TYPES.map(t => (
              <DropdownMenuItem key={t.id} className="gap-2 text-sm">
                <span className="truncate">{t.name}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger className={buttonVariants({ variant: "ghost", size: "icon" })}>
            <Clock className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start" className="w-56">
            {ACTIVE_AGENTS.map(a => (
              <DropdownMenuItem key={a.id} className="gap-2 text-sm" onClick={() => onSelectAgent(a.id)}>
                <span className="truncate">{a.name}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 p-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <Popover open={logoOpen} onOpenChange={onLogoOpenChange}>
            <PopoverTrigger render={<div />} nativeButton={false} className="cursor-pointer focus:outline-none" aria-label="Open settings">
              <Activity className="h-5 w-5 text-primary shrink-0" />
            </PopoverTrigger>
            <PopoverContent className="w-64 p-0 overflow-hidden" align="start">
              <LogoMenuContent isDark={isDark} onToggleDark={onToggleDark} onClose={() => onLogoOpenChange(false)} />
            </PopoverContent>
          </Popover>
          <h2 className="text-xl font-semibold text-foreground">Deal monitor</h2>
        </div>
        <div className="flex items-center">
          <Button variant="ghost" size="icon">
            <Search className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={onToggleCollapse}>
            <PanelLeft className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* New agent button */}
      <Button variant="outline" size="sm" className="gap-1.5 w-full mb-4" onClick={onNewAgent}>
        <FilePlus2 className="h-3.5 w-3.5" />
        New monitor
      </Button>

      {/* Content */}
      <div className="flex flex-col flex-1 min-h-0 overflow-y-auto gap-4">

        {/* Monitor types */}
        <Collapsible open={typesOpen} onOpenChange={setTypesOpen}>
          <CollapsibleTrigger className="flex items-center justify-between w-full mb-2">
            <span className="text-sm font-medium text-foreground">Monitor types</span>
            <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", !typesOpen && "-rotate-90")} />
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-0.5">
            {AGENT_TYPES.map(t => (
              <Button key={t.id} variant="ghost"
                onClick={() => onSelectType(t.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all h-auto justify-start",
                  activeAgentId === `type:${t.id}` ? "bg-primary/10 text-primary" : "hover:bg-muted/60 text-foreground"
                )}>
                <Activity className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-sm truncate">{t.name}</span>
              </Button>
            ))}
          </CollapsibleContent>
        </Collapsible>

        {/* Active monitors */}
        <Collapsible open={agentsOpen} onOpenChange={setAgentsOpen}>
          <CollapsibleTrigger className="flex items-center justify-between w-full mb-2">
            <span className="text-sm font-medium text-foreground">Active monitors</span>
            <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", !agentsOpen && "-rotate-90")} />
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-0.5">
            {ACTIVE_AGENTS.map(agent => (
              <div key={agent.id}
                onClick={() => onSelectAgent(agent.id)}
                className={cn(
                  "group w-full flex items-start gap-2 px-3 py-2 rounded-xl text-left transition-all cursor-pointer",
                  activeAgentId === agent.id ? "bg-primary/10 text-primary" : "hover:bg-muted/60 text-foreground"
                )}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{agent.name}</p>
                  <p className={cn("text-xxs mt-0.5", activeAgentId === agent.id ? "text-primary/70" : "text-muted-foreground")}>
                    {agent.schedule}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className={cn(
                      "text-xxs px-1.5 py-0.5 rounded-full font-medium",
                      agent.status === "active" ? "bg-success/10 text-success-text" : "bg-warning/10 text-warning-text"
                    )}>
                      {agent.status === "active" ? "Active" : "Paused"}
                    </span>
                    <span className={cn("text-xxs", activeAgentId === agent.id ? "text-primary/70" : "text-muted-foreground")}>
                      {agent.lastRun}
                    </span>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    onClick={e => e.stopPropagation()}
                    className={cn(
                      "shrink-0 h-6 w-6 flex items-center justify-center rounded-md opacity-0 group-hover:opacity-100 transition-opacity mt-0.5",
                      activeAgentId === agent.id ? "text-primary hover:bg-primary/20" : "text-muted-foreground hover:bg-muted"
                    )}
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem className="gap-2 text-sm">
                      {agent.status === "active" ? "Pause" : "Resume"}
                    </DropdownMenuItem>
                    <DropdownMenuItem className="gap-2 text-sm">Rename</DropdownMenuItem>
                    <DropdownMenuItem className="gap-2 text-sm">Duplicate</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="gap-2 text-sm text-destructive focus:text-destructive">Delete</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  )
}

// ─── Chat panel ───────────────────────────────────────────────────────────────

function MessageRow({ msg }: { msg: AgentMessage }) {
  const isUser = msg.role === "user"
  return (
    <div className={cn("flex gap-2", isUser && "flex-row-reverse")}>
      <div className={cn("flex flex-col gap-1", isUser && "items-end")}>
        <div className={cn(
          "rounded-xl px-3 py-2.5 text-sm text-foreground leading-relaxed max-w-[240px]",
          isUser ? "bg-primary/10" : "bg-muted/40"
        )}>
          {msg.content.split("\n").map((line, i) => (
            <p key={i} className={i > 0 && line ? "mt-1.5" : i > 0 ? "mt-0.5" : ""}>{line}</p>
          ))}
        </div>
        {!isUser && (
          <div className="flex items-center gap-0.5 px-0.5">
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground h-5 w-5"><ThumbsUp className="h-3 w-3" /></Button>
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground h-5 w-5"><Copy className="h-3 w-3" /></Button>
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground h-5 w-5"><RefreshCw className="h-3 w-3" /></Button>
          </div>
        )}
      </div>
    </div>
  )
}

const EMPTY_SUGGESTIONS = [
  "Each week, show me which deals need a push",
  "Find dead and duplicate deals to clean up",
  "Tell me when deal cycle time starts slipping",
  "Every Monday at 7, flag my deals idle 14+ days",
]

function AgentChatPanel({
  sessions,
  activeId,
  initPrompt,
}: {
  sessions: AgentSession[]
  activeId: string
  initPrompt?: string
}) {
  const [input, setInput]               = React.useState(initPrompt ?? "")
  const [localSessions, setLocalSessions] = React.useState(sessions)
  const bottomRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    setLocalSessions(prev => {
      const existingIds = new Set(prev.map(s => s.id))
      const newOnes = sessions.filter(s => !existingIds.has(s.id))
      return newOnes.length > 0 ? [...newOnes, ...prev] : prev
    })
  }, [sessions])

  const active = localSessions.find(s => s.id === activeId) ?? localSessions[0]

  const sendText = (text: string) => {
    if (!text.trim()) return
    setInput("")
    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    const userMsg: AgentMessage  = { id: `u${Date.now()}`, role: "user",      content: text,           timestamp: now }
    const thinkId = `t${Date.now()}`
    const thinkMsg: AgentMessage = { id: thinkId,          role: "assistant", content: "Working on it…", timestamp: now }

    setLocalSessions(prev => prev.map(s =>
      s.id !== activeId ? s : { ...s, messages: [...s.messages, userMsg, thinkMsg] }
    ))

    setTimeout(() => {
      const reply: AgentMessage = {
        id: `r${Date.now()}`,
        role: "assistant",
        content: generateAgentResponse(text),
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      }
      setLocalSessions(prev => prev.map(s =>
        s.id !== activeId ? s : { ...s, messages: [...s.messages.filter(m => m.id !== thinkId), reply] }
      ))
    }, 900)
  }

  React.useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }) }, [active?.messages.length])

  const isEmpty = (active?.messages ?? []).length === 0

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
        {isEmpty ? (
          <div className="flex flex-col justify-end h-full pb-1">
            <div className="flex flex-col gap-2">
              <div className="rounded-xl px-3 py-2.5 text-sm text-foreground leading-relaxed bg-muted/40 max-w-[85%]">
                Describe an agent to set up...
              </div>
              <div className="flex flex-wrap gap-2">
                {EMPTY_SUGGESTIONS.map(s => (
                  <Button key={s} variant="outline" size="sm"
                    className="rounded-full shrink-0 whitespace-nowrap"
                    onClick={() => sendText(s)}>
                    {s}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          (active?.messages ?? []).map(msg => <MessageRow key={msg.id} msg={msg} />)
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="shrink-0 px-4 pb-4 pt-2">
        <div className="rounded-2xl border border-border bg-card px-4 pt-3 pb-2">
          <Textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendText(input) } }}
            placeholder="Describe an agent to set up..."
            className="w-full resize-none text-sm border-none shadow-none bg-transparent focus-visible:ring-0 p-0 min-h-10"
            rows={1}
          />
          <div className="flex items-center justify-between mt-2">
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="text-muted-foreground">
                <Mic className="h-4 w-4" />
              </Button>
              {input.trim() ? (
                <Button size="icon" onClick={() => sendText(input)}>
                  <ArrowUp className="h-4 w-4" />
                </Button>
              ) : (
                <Button size="icon" onClick={() => {}}>
                  <AudioLines className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Settings panel ───────────────────────────────────────────────────────────

function AgentSettingsPanel({
  agentId,
  onClose,
}: {
  agentId: string
  onClose: () => void
}) {
  const isNew    = agentId === "new"
  const typeId   = agentId.startsWith("type:") ? agentId.slice(5) : null
  const typeData = typeId ? AGENT_TYPES.find(t => t.id === typeId) : null
  const agent    = ACTIVE_AGENTS.find(a => a.id === agentId)
  const d: AgentTypeDefaults = typeData?.defaults ?? { frequency: "Weekly", listLength: "Standard", chatPrompt: "" }
  const isCustomRule = agentId === "a3"
  const isCleanup    = typeId === "stale-cleanup" || agentId === "a2"

  const [agentName, setAgentName]   = React.useState(isNew ? "" : (typeData?.name ?? agent?.name ?? ""))
  const [scope, setScope]           = React.useState("My team's deals")
  const [scopeValues, setScopeValues] = React.useState<string[]>([])
  const [day, setDay]               = React.useState(isCleanup ? "Sunday" : "Monday")
  const [time, setTime]             = React.useState(isCleanup ? "9:00 PM" : "7:00 AM")
  const [listLength, setListLength] = React.useState<string>(d.listLength)
  const [emailSummary, setEmailSummary] = React.useState(false)

  // Deal Hygiene fix types
  const [fixStale, setFixStale]     = React.useState(true)
  const [fixDupes, setFixDupes]     = React.useState(true)
  const [fixLeases, setFixLeases]   = React.useState(true)

  const DAYS  = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Sunday"]
  const TIMES = ["6:00 AM", "7:00 AM", "8:00 AM", "9:00 AM", "9:00 PM"]

  return (
    <div className="flex flex-col h-full">
      {/* Top bar */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-border/60 bg-card/80 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-3">
          <Activity className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            value={agentName}
            onChange={e => setAgentName(e.target.value)}
            placeholder={isNew ? "Monitor name…" : undefined}
            className="text-sm font-medium border-transparent shadow-none bg-transparent focus-visible:border-input focus-visible:bg-card h-7 px-1.5 min-w-0 flex-1"
          />
          {agent && !isCustomRule && (
            <Badge
              variant="secondary"
              className={cn(
                "text-xs h-7 px-2.5 shrink-0",
                agent.status === "active" ? "bg-success/10 text-success-text" : "bg-warning/10 text-warning-text"
              )}
            >
              {agent.status === "active" ? "Active" : "Paused"}
            </Badge>
          )}
          {(isNew || typeData || isCustomRule) && (
            <Badge variant="secondary" className="text-xs h-7 px-2.5 shrink-0 bg-muted text-muted-foreground">
              {isCustomRule ? "Waiting for approval" : "Draft"}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" className="gap-1.5 h-7">
            {isNew || typeData || isCustomRule ? "Approve and turn on" : "Save"}
          </Button>
          <Button size="sm" className="gap-1.5 h-7" onClick={() => { window.location.hash = "#/dashboard/vts-tower?ovView=view-pipeline" }}>
            <Play className="h-3.5 w-3.5" />
            Run now
          </Button>
          <div className="w-px h-4 bg-border/60 mx-1" />
          <Button variant="ghost" size="icon-sm" className="h-7 w-7 text-muted-foreground" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Settings content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
      <Card className="flex flex-col gap-6 px-6 py-5">

        {isCustomRule && (
          <div className="flex flex-col gap-2 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3">
            <p className="text-sm font-medium text-foreground">Custom rule drafted from chat</p>
            <p className="text-sm text-muted-foreground">Every Monday at 7:00 AM, list my deals with no activity for 14+ days. It runs only after you approve it.</p>
            <p className="text-xs text-muted-foreground">A fixed idle rule flags many more deals than Stall Watch. In a backtest, a 30-day rule flagged 75 deals per account a week and 98% of them did not move within six months.</p>
          </div>
        )}

        {/* Section: Scope */}
        <div className="flex flex-col gap-3">
          <p className="text-base font-medium text-foreground">Which deals</p>
          <p className="text-xs text-muted-foreground -mt-1">Only deals you can already see in VTS.</p>
          <ToggleGroup
            type="single"
            spacing={0}
            value={scope}
            onValueChange={v => { if (v && !Array.isArray(v)) { setScope(v); setScopeValues([]) } }}
          >
            <ToggleGroupItem value="My deals" variant="outline">My deals</ToggleGroupItem>
            <ToggleGroupItem value="My team's deals" variant="outline">My team's deals</ToggleGroupItem>
            <ToggleGroupItem value="Properties" variant="outline">Properties</ToggleGroupItem>
          </ToggleGroup>
          {scope === "Properties" && (
            <div className="flex flex-col gap-2">
              {["VTS Tower HQ", "Empire State Bldg", "One Financial Plaza", "Willis Tower", "30 Hudson Yards", "Salesforce Tower", "200 Berkeley Street", "One World Trade Ctr", "Two Union Square", "Port Newark DC", "Harbor Square Mall", "Meadowlands LC", "Lehigh Commerce", "Ontario Terminal", "Alliance Flex", "Cedar Grove PC", "Lakeshore Village", "Sunset Plaza", "Bayfront Mkt"].map(opt => (
                <label key={opt} className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={scopeValues.includes(opt)}
                    onCheckedChange={checked => setScopeValues(prev => checked ? [...prev, opt] : prev.filter(v => v !== opt))}
                  />
                  <span className="text-sm text-foreground">{opt}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Section: Schedule */}
        <div className="flex flex-col gap-3">
          <p className="text-base font-medium text-foreground">When</p>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm text-foreground">Every</span>
            <DropdownMenu>
              <DropdownMenuTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1")}>
                {day} <ChevronDown />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {DAYS.map(dd => (
                  <DropdownMenuItem key={dd} className="text-sm" onClick={() => setDay(dd)}>{dd}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <span className="text-sm text-foreground">at</span>
            <DropdownMenu>
              <DropdownMenuTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1")}>
                {time} <ChevronDown />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {TIMES.map(t => (
                  <DropdownMenuItem key={t} className="text-sm" onClick={() => setTime(t)}>{t}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <span className="text-sm text-muted-foreground">your time</span>
          </div>
          <p className="text-xs text-muted-foreground">
            {isCleanup ? "Runs before the pipeline review so the Clean-up count is fresh." : "You can also run it any time from the pipeline review or from chat."}
          </p>
        </div>

        {/* Section: List length (Monitor) or fix types (Hygiene) */}
        {isCleanup ? (
          <div className="flex flex-col gap-3">
            <p className="text-base font-medium text-foreground">What to clean up</p>
            <div className="flex flex-col gap-2.5">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={fixStale} onCheckedChange={v => setFixStale(!!v)} />
                <span className="text-sm text-foreground">Deals idle 180+ days</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={fixDupes} onCheckedChange={v => setFixDupes(!!v)} />
                <span className="text-sm text-foreground">Likely duplicates</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={fixLeases} onCheckedChange={v => setFixLeases(!!v)} />
                <span className="text-sm text-foreground">Leases past expiry still marked active</span>
              </label>
            </div>
            <p className="text-xs text-muted-foreground">Admins can change the 180-day threshold for the account once lower values are tested.</p>
          </div>
        ) : !isCustomRule && (
          <div className="flex flex-col gap-3">
            <p className="text-base font-medium text-foreground">List length</p>
            <ToggleGroup
              type="single"
              spacing={0}
              value={listLength}
              onValueChange={v => { if (v && !Array.isArray(v)) setListLength(v) }}
            >
              <ToggleGroupItem value="Standard" variant="outline">Standard</ToggleGroupItem>
              <ToggleGroupItem value="Short" variant="outline">Short</ToggleGroupItem>
            </ToggleGroup>
            <p className="text-xs text-muted-foreground">
              {listLength === "Standard"
                ? "Deals stuck longer than 3 in 4 similar deals. About 8 a week for a typical account."
                : "Deals stuck longer than 9 in 10 similar deals. About 1 a week, and more of them are still live."}
            </p>
          </div>
        )}

        {/* Section: Where it shows up */}
        <div className="flex flex-col gap-3">
          <p className="text-base font-medium text-foreground">Where you'll see it</p>
          <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-muted/20 px-4 py-3">
            <p className="text-sm text-foreground">{isCleanup ? "The Deal hygiene card in your pipeline review" : "The Deal monitor card in your pipeline review"}, and in chat when you ask.</p>
            <p className="text-xs text-muted-foreground">
              {isCleanup
                ? "Each item has a reason and a suggested fix. You keep, close or merge it. Closing opens the deal mass edit you already use."
                : "Each flag has a reason and a drafted comment that mentions the deal lead. You post, edit, snooze or reject it."}
            </p>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={emailSummary} onCheckedChange={v => setEmailSummary(!!v)} />
            <span className="text-sm text-foreground">Also email me a summary with a link to the list</span>
            <Badge variant="secondary" className="text-xxs h-5 px-1.5 bg-muted text-muted-foreground">Later</Badge>
          </label>
        </div>

        {/* Section: What it can do */}
        <div className="flex flex-col gap-3">
          <p className="text-base font-medium text-foreground">What it can do</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="rounded-xl border border-border/60 px-4 py-3">
              <p className="text-sm font-medium text-foreground">Reads and drafts</p>
              <p className="text-xs text-muted-foreground mt-1">Reads deals as you, live from VTS. Drafts use deal fields only, never comment text.</p>
            </div>
            <div className="rounded-xl border border-border/60 px-4 py-3">
              <p className="text-sm font-medium text-foreground">Changes nothing</p>
              <p className="text-xs text-muted-foreground mt-1">You make every change. Every flag, draft and choice is kept in the run history.</p>
            </div>
          </div>
        </div>

        {/* Section: Preview */}
        <div className="flex flex-col gap-3">
          <p className="text-base font-medium text-foreground">Preview</p>
          <div className="rounded-xl border border-border bg-muted/30 p-4 flex flex-col gap-3">
            <p className="text-xs text-muted-foreground">
              Based on current pipeline · 6 deals need a push · 14 to clean up
            </p>
            <Button variant="ghost" className="w-full justify-start gap-2"
              onClick={() => { window.location.hash = "#/dashboard/vts-tower?ovView=view-pipeline" }}>
              <Activity className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="truncate">Open the pipeline review</span>
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground ml-auto shrink-0" />
            </Button>
          </div>
        </div>

      </Card>
      </div>
    </div>
  )
}

// ─── Main page ─────────────────────────────────────────────────────────────────

type MobileView = "rail" | "chat" | "settings"

export function DealStewardPage({ className, isDark = false, onToggleDark }: {
  className?: string
  isDark?: boolean
  onToggleDark?: () => void
}) {
  const [activeAgentId, setActiveAgentId] = React.useState<string>("a1")
  const [railCollapsed, setRailCollapsed] = React.useState(false)
  const [mobileView, setMobileView]       = React.useState<MobileView>("rail")
  const [logoOpen, setLogoOpen]           = React.useState(false)
  const [sessions]                        = React.useState<AgentSession[]>(SESSIONS)

  const goBack = () => {
    const prev = window.history.length > 1 ? null : "#/dashboard"
    if (prev) { window.location.hash = prev } else { window.history.back() }
  }

  return (
    <div className={cn(
      "flex flex-col h-screen overflow-hidden gap-4 p-4 transition-all duration-300",
      className
    )}>

      {/* Mobile back header */}
      {mobileView !== "rail" && (
        <div className="flex items-center md:hidden shrink-0">
          <Button variant="ghost" size="sm" className="gap-1.5 -ml-1"
            onClick={() => setMobileView(mobileView === "settings" ? "chat" : "rail")}>
            <ArrowLeft className="h-4 w-4" />
            {mobileView === "settings" ? "Chat" : "Back"}
          </Button>
          {mobileView === "chat" && (
            <Button variant="ghost" size="sm" className="ml-auto gap-1.5"
              onClick={() => setMobileView("settings")}>
              <Activity className="h-4 w-4" />
              Settings
            </Button>
          )}
        </div>
      )}

      {/* Panels */}
      <div className="flex flex-1 min-h-0 rounded-2xl overflow-hidden bg-card/70 backdrop-blur-md border border-border/70 divide-x divide-border/40">

        {/* 1: Agent rail */}
        <div className={cn(
          "shrink-0 flex flex-col overflow-hidden min-h-0 transition-all duration-300",
          railCollapsed ? "w-[48px]" : "w-[280px]",
          mobileView === "rail" ? "flex" : "hidden md:flex"
        )}>
          <AgentRail
            activeAgentId={activeAgentId}
            onSelectAgent={id => { setActiveAgentId(id); setMobileView("chat") }}
            onSelectType={typeId => { setActiveAgentId(`type:${typeId}`); setMobileView("chat") }}
            onNewAgent={() => { setActiveAgentId("new"); setMobileView("chat") }}
            collapsed={railCollapsed}
            onToggleCollapse={() => setRailCollapsed(p => !p)}
            logoOpen={logoOpen}
            onLogoOpenChange={setLogoOpen}
            isDark={isDark}
            onToggleDark={onToggleDark}
          />
        </div>

        {/* 2: Chat panel */}
        <div className={cn(
          "w-full md:w-[340px] shrink-0 flex flex-col overflow-hidden min-h-0 bg-card",
          mobileView === "chat" ? "flex" : "hidden md:flex"
        )}>
          <AgentChatPanel
            key={activeAgentId}
            sessions={sessions}
            activeId={SESSIONS.find(s => s.title.toLowerCase().includes(
              ACTIVE_AGENTS.find(a => a.id === activeAgentId)?.name.split(" ")[0].toLowerCase() ?? ""
            ))?.id ?? SESSIONS[0].id}
            initPrompt={activeAgentId === "new" ? "" : activeAgentId.startsWith("type:") ? (AGENT_TYPES.find(t => t.id === activeAgentId.slice(5))?.defaults.chatPrompt ?? "") : undefined}
          />
        </div>

        {/* 3: Settings panel */}
        <div className={cn(
          "flex-1 flex flex-col min-w-0 overflow-hidden",
          mobileView === "settings" ? "flex" : "hidden md:flex"
        )}>
          <AgentSettingsPanel key={activeAgentId} agentId={activeAgentId} onClose={goBack} />
        </div>

      </div>
    </div>
  )
}
