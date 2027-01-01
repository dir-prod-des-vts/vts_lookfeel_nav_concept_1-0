import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Input } from "@/components/ui/input"
import { requestAgentsTab, setAiControl, useAiControls } from "@/lib/ai-controls"
import { setThreshold, setStageLimit, setVacancyLimit, useThresholds, FLAG_STAGES, FLAG_ASSET_TYPES, type NumericKey } from "@/lib/thresholds"
import { NativeSelect } from "@/components/ui/native-select"
import { ASSETS, PORTFOLIOS } from "@/App"
import { getLanding, setLanding } from "@/lib/landing"
import { Sun, Moon, ChevronRight } from "lucide-react"
import * as React from "react"

import { DOCS_ONLY, DOCS_ONLY_HASH, FULL_HASH } from "@/lib/docs-only"
import { useChatPattern, type ChatPattern, type AgentsView } from "@/contexts/chat-pattern"

const TEXT_SIZES = [{ id: "default", label: "Default" }, { id: "large", label: "Large" }, { id: "larger", label: "Larger" }] as const
const TEXT_KEY = "vts-text-size"
function applyTextSize(id: string) {
  const el = document.documentElement
  TEXT_SIZES.forEach(s => el.classList.toggle(`text-size-${s.id}`, s.id === id && id !== "default"))
}
// Restore a saved text size when the app loads
try { applyTextSize(localStorage.getItem(TEXT_KEY) ?? "default") } catch { /* storage unavailable */ }

const THRESHOLD_FIELDS: { key: NumericKey; label: string; why: string }[] = [
  { key: "idleDealDays", label: "Idle deal after (days)", why: "An open deal is flagged idle when nobody has updated it for this long." },
  { key: "staleStageDays", label: "Stale in stage after (days)", why: "Days in stage turns red when a deal has sat in one stage this long." },
  { key: "vacantWarnDays", label: "Long vacancy warning (days)", why: "A vacant space shows a warning badge after this many days on the market." },
  { key: "vacantCriticalDays", label: "Long vacancy critical (days)", why: "A vacant space shows a critical badge after this many days on the market." },
]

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
  { label: "Tenant Digest",    hash: "#/tenant-digest-email" },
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
  const { pattern, setPattern, agentsView, setAgentsView, showMarket, setShowMarket, showInsights, setShowInsights, showCompare, setShowCompare } = useChatPattern()

  const navigate = (hash: string) => {
    if (onNavigate) { onNavigate(hash) } else { window.location.hash = hash }
    onClose?.()
  }

  const [textSize, setTextSize] = React.useState(() => { try { return localStorage.getItem(TEXT_KEY) ?? "default" } catch { return "default" } })
  const chooseTextSize = (id: string) => {
    setTextSize(id); applyTextSize(id)
    try { localStorage.setItem(TEXT_KEY, id) } catch { /* storage unavailable */ }
  }

  const ai = useAiControls()
  const thresholds = useThresholds()

  return (
    <div className="@container max-h-[70vh] overflow-y-auto overscroll-contain">
      <div className="grid @2xl:grid-cols-2 @2xl:divide-x @2xl:divide-border">
        <div className="flex flex-col border-b border-border @2xl:border-b-0 [&>div:last-child]:border-b-0">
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
            <p className="text-xs text-muted-foreground mb-1.5">Text size</p>
            <div className="flex gap-2">
              {TEXT_SIZES.map(s => (
                <Button key={s.id} variant={textSize === s.id ? "default" : "ghost"} size="sm" className="flex-1" onClick={() => chooseTextSize(s.id)}>{s.label}</Button>
              ))}
            </div>
          </div>
          {/* AI controls */}
          <div className="px-3 py-2.5 border-b border-border">
            <p className="eyebrow text-xs text-muted-foreground mb-2">AI controls</p>
            <div className="flex flex-col gap-2">
              {([["enabled", "AI features"], ["chat", "Ask VTS chat"], ["agents", "Agents"]] as const).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between px-2.5">
                  <Label htmlFor={`ai-${key}`} className="font-normal">{label}</Label>
                  <Switch id={`ai-${key}`} size="sm" checked={ai[key] && (key === "enabled" || ai.enabled)} disabled={key !== "enabled" && !ai.enabled} onCheckedChange={c => setAiControl(key, Boolean(c))} />
                </div>
              ))}
              <Button variant="link" size="sm" className="justify-start px-2.5" onClick={() => { requestAgentsTab("settings"); navigate("#/ai") }}>Open AI controls panel</Button>
            </div>
          </div>
          {/* Landing property */}
          <div className="px-3 py-2.5 border-b border-border">
            <p className="eyebrow text-xs text-muted-foreground mb-2">Landing property</p>
            <div className="flex flex-col gap-1 px-2.5">
              <NativeSelect className="w-full" aria-label="Landing property" defaultValue={getLanding()} onChange={e => setLanding(e.target.value)}>
                <option value="">Default (VTS Tower Headquarters)</option>
                <optgroup label="Portfolios">{PORTFOLIOS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
                <optgroup label="Assets">{ASSETS.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>
              </NativeSelect>
              <p className="text-xs text-muted-foreground">Opens here when you load the app without a link to a specific property.</p>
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
              <div className="flex items-center justify-between px-2.5">
                <Label htmlFor="show-compare" className="font-normal">Compare</Label>
                <Switch id="show-compare" size="sm" checked={showCompare} onCheckedChange={c => setShowCompare(Boolean(c))} />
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
                    : <Badge size="sm" variant="secondary">Coming soon</Badge>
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
          <div className="px-3 py-2.5 border-b border-border">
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
        </div>
        <div className="flex flex-col [&>div:last-child]:border-b-0">
          {/* Alert thresholds */}
          <div className="px-3 py-2.5 border-b border-border">
            <p className="eyebrow text-xs text-muted-foreground mb-2">Alert thresholds</p>
            <div className="flex flex-col gap-2">
              {THRESHOLD_FIELDS.map(f => (
                <div key={f.key} className="flex flex-col gap-0.5 px-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor={`th-${f.key}`} className="font-normal">{f.label}</Label>
                    <Input id={`th-${f.key}`} type="number" min={1} className="w-20" value={thresholds[f.key]}
                      onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 1) setThreshold(f.key, Math.round(n)) }} />
                  </div>
                  <p className="text-xs text-muted-foreground">{f.why}</p>
                </div>
              ))}
              <div className="flex flex-col gap-1.5 px-2.5">
                <p className="text-sm font-medium">Different limit for a stage</p>
                <p className="text-xs text-muted-foreground">Leave a box empty to use the stale limit above.</p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                  {FLAG_STAGES.map(st => (
                    <div key={st} className="flex items-center justify-between gap-2">
                      <Label htmlFor={`stage-${st}`} className="font-normal">{st}</Label>
                      <Input id={`stage-${st}`} type="number" min={1} className="w-16" placeholder={String(thresholds.staleStageDays)} value={thresholds.staleByStage[st] ?? ""}
                        onChange={e => { const n = Number(e.target.value); setStageLimit(st, e.target.value === "" ? null : Number.isFinite(n) && n >= 1 ? Math.round(n) : thresholds.staleByStage[st] ?? null) }} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1.5 px-2.5">
                <p className="text-sm font-medium">Different vacancy limits for an asset type</p>
                <p className="text-xs text-muted-foreground">Warning then critical, in days. Leave empty to use the limits above.</p>
                {FLAG_ASSET_TYPES.map(t => (
                  <div key={t} className="flex items-center justify-between gap-2">
                    <span className="text-sm">{t}</span>
                    <span className="flex items-center gap-1.5">
                      {(["warn", "critical"] as const).map(w => (
                        <Input key={w} aria-label={`${t} ${w === "warn" ? "warning" : "critical"} days`} type="number" min={1} className="w-16" placeholder={String(w === "warn" ? thresholds.vacantWarnDays : thresholds.vacantCriticalDays)} value={thresholds.vacancyByType[t]?.[w] ?? ""}
                          onChange={e => { const n = Number(e.target.value); setVacancyLimit(t, w, e.target.value === "" ? null : Number.isFinite(n) && n >= 1 ? Math.round(n) : thresholds.vacancyByType[t]?.[w] ?? null) }} />
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
