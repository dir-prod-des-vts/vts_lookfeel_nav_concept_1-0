import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Sun, Moon, ChevronRight } from "lucide-react"

import { DOCS_ONLY, DOCS_ONLY_HASH, FULL_HASH } from "@/lib/docs-only"
import { useChatPattern, type ChatPattern, type AgentsView } from "@/contexts/chat-pattern"

interface LogoMenuContentProps {
  isDark?: boolean
  onToggleDark?: () => void
  onNavigate?: (hash: string) => void
  onClose?: () => void
}

const AGENT_LINKS = [
  { label: "Deal Monitor",     hash: "#/deal-monitor" },
  { label: "Deal Capture",     hash: "#/inquiry-email" },
  { label: "Comp Capture",     hash: "#/comp-email" },
  { label: "Doc Drafting",     hash: "#/document-agent" },
  { label: "Proposal Builder", hash: "#/proposal-builder" },
]

const DOC_LINKS = [
  { label: "Theme showcase",   hash: "#/theme" },
  { label: "Agent principles", hash: "#/principles" },
]

const AGENTS_VIEWS: { id: AgentsView; label: string; description: string }[] = [
  { id: "ask-vts",    label: "Ask VTS",    description: "Agents in Ask VTS sidebar" },
  { id: "vts-agents", label: "VTS Agents", description: "Dedicated agents page" },
]

const CHAT_PATTERNS: { id: ChatPattern; label: string; active: boolean }[] = [
  { id: "side-push",   label: "Side push",   active: true  },
  { id: "side-over",   label: "Side over",   active: true  },
  { id: "popover",     label: "Popover",     active: true  },
  { id: "full-screen", label: "Full screen", active: true  },
]

export function LogoMenuContent({ isDark = false, onToggleDark, onNavigate, onClose }: LogoMenuContentProps) {
  const { pattern, setPattern, agentsView, setAgentsView, showMarket, setShowMarket, showInsights, setShowInsights } = useChatPattern()

  const navigate = (hash: string) => {
    if (onNavigate) { onNavigate(hash) } else { window.location.hash = hash }
    onClose?.()
  }

  return (
    <>
      {/* Appearance */}
      <div className="px-3 py-2.5 border-b border-border">
        <p className="eyebrow text-xs text-muted-foreground mb-2">Appearance</p>
        <div className="flex gap-2 mb-2">
          <Button variant={isDark ? "ghost" : "default"} size="sm" className="flex-1 gap-1.5"
            onClick={() => { if (isDark) { onToggleDark?.(); onClose?.() } }}>
            <Sun className="h-3.5 w-3.5" /> Light
          </Button>
          <Button variant={isDark ? "default" : "ghost"} size="sm" className="flex-1 gap-1.5"
            onClick={() => { if (!isDark) { onToggleDark?.(); onClose?.() } }}>
            <Moon className="h-3.5 w-3.5" /> Dark
          </Button>
        </div>
      </div>
      {/* Navigation sections */}
      <div className="px-3 py-2.5 border-b border-border">
        <p className="eyebrow text-xs text-muted-foreground mb-2">Navigation sections</p>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-2.5">
            <Label htmlFor="show-market" className="font-normal">Market</Label>
            <Switch id="show-market" size="sm" checked={showMarket} onCheckedChange={c => setShowMarket(Boolean(c))} />
          </div>
          <div className="flex items-center justify-between px-2.5">
            <Label htmlFor="show-insights" className="font-normal">Insights</Label>
            <Switch id="show-insights" size="sm" checked={showInsights} onCheckedChange={c => setShowInsights(Boolean(c))} />
          </div>
        </div>
      </div>
      {/* Agents */}
      <div className="px-3 py-2.5 border-b border-border">
        <p className="eyebrow text-xs text-muted-foreground mb-2">Agent placements</p>
        <div className="flex flex-col gap-1">
          {AGENTS_VIEWS.map(({ id, label }) => (
            <div key={id}
              onClick={() => setAgentsView(id)}
              className={`flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer transition-colors hover:bg-muted/60 ${agentsView === id ? "bg-primary/10" : ""}`}
            >
              <span className={`text-sm ${agentsView === id ? "text-primary font-medium" : "text-foreground"}`}>{label}</span>
              <span className={`h-2 w-2 rounded-full transition-colors ${agentsView === id ? "bg-primary" : "bg-muted-foreground/25"}`} />
            </div>
          ))}
        </div>
      </div>
      {/* AI chat pattern */}
      <div className="px-3 py-2.5 border-b border-border">
        <p className="eyebrow text-xs text-muted-foreground mb-2">AI chat pattern</p>
        <div className="flex flex-col gap-1">
          {CHAT_PATTERNS.map(({ id, label, active }) => (
            <div key={id}
              onClick={() => active && setPattern(id)}
              className={`flex items-center justify-between px-2.5 py-2 rounded-lg transition-colors ${
                active ? "cursor-pointer hover:bg-muted/60" : "opacity-50 cursor-not-allowed"
              } ${pattern === id && active ? "bg-primary/10" : ""}`}
            >
              <span className={`text-sm ${pattern === id && active ? "text-primary font-medium" : "text-foreground"}`}>
                {label}
              </span>
              {active
                ? <span className={`h-2 w-2 rounded-full transition-colors ${pattern === id ? "bg-primary" : "bg-muted-foreground/25"}`} />
                : <Badge variant="secondary" className="text-xxs h-4 px-1.5">Coming soon</Badge>
              }
            </div>
          ))}
        </div>
      </div>
      {/* Agents */}
      <div className="px-3 py-2.5 border-b border-border">
        <p className="eyebrow text-xs text-muted-foreground mb-2">Agents</p>
        <div className="flex flex-col gap-0.5">
          {AGENT_LINKS.map(link => (
            <button key={link.hash} onClick={() => navigate(link.hash)}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-sm text-foreground hover:bg-muted/60 transition-colors text-left">
              {link.label}
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />
            </button>
          ))}
        </div>
      </div>
      {/* Versions */}
      <div className="px-3 py-2.5 border-b border-border">
        <p className="eyebrow text-xs text-muted-foreground mb-2">Versions</p>
        <div className="flex flex-col gap-1">
          {[
            { label: "Complete prototype", hash: FULL_HASH, current: !DOCS_ONLY },
            { label: "Doc vault and Abstraction only", hash: DOCS_ONLY_HASH, current: DOCS_ONLY },
          ].map(({ label, hash, current }) => (
            <a key={hash} href={hash} target="_blank" rel="noreferrer"
              className={`flex items-center justify-between px-2.5 py-2 rounded-lg transition-colors hover:bg-muted/60 ${current ? "bg-primary/10" : ""}`}>
              <span className={`text-sm ${current ? "text-primary font-medium" : "text-foreground"}`}>{label}</span>
              <span className={`h-2 w-2 rounded-full transition-colors ${current ? "bg-primary" : "bg-muted-foreground/25"}`} />
            </a>
          ))}
        </div>
      </div>
      {/* Documentation */}
      <div className="px-3 py-2.5">
        <p className="eyebrow text-xs text-muted-foreground mb-2">Documentation</p>
        <div className="flex flex-col gap-0.5">
          {DOC_LINKS.map(link => (
            <button key={link.hash} onClick={() => navigate(link.hash)}
              className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-sm text-foreground hover:bg-muted/60 transition-colors text-left">
              {link.label}
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
