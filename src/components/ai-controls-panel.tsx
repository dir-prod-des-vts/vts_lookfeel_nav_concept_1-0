import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { agentIsOn, setAgentEnabled, setAiControl, useAiControls } from "@/lib/ai-controls"

// Admin style panel for AI features. Switches are saved in the shared ai-controls store, the same one the
// Prototype settings menu uses, so both stay in step.

export interface PanelAgent { id: string; name: string; tagline: string; available: boolean }
export interface PanelAgentGroup { title: string; agents: PanelAgent[] }

function SwitchRow({ id, title, description, checked, disabled, onChange, extra }: {
  id: string; title: string; description: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void; extra?: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex items-center gap-2">
          <Label htmlFor={id} className="text-sm font-medium">{title}</Label>
          {extra}
        </div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={c => onChange(Boolean(c))} />
    </div>
  )
}

export function AiControlsPanel({ groups }: { groups: PanelAgentGroup[] }) {
  const ai = useAiControls()
  const all = groups.flatMap(g => g.agents)
  const running = all.filter(a => agentIsOn(ai, a.id)).length

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold text-foreground">AI controls</h2>
        <p className="text-sm text-muted-foreground">Decide where AI is available. Changes apply to this browser and take effect straight away.</p>
      </div>

      <div className="flex flex-col rounded-xl border border-border bg-card px-5 divide-y divide-border">
        <SwitchRow id="ai-master" title="AI features" description="Master switch. Off hides every Ask VTS button and agent entry point." checked={ai.enabled} onChange={v => setAiControl("enabled", v)} />
        <SwitchRow id="ai-chat" title="Ask VTS chat" description="The chat buttons and the Ask VTS panel." checked={ai.chat && ai.enabled} disabled={!ai.enabled} onChange={v => setAiControl("chat", v)} />
        <SwitchRow id="ai-agents" title="Agents" description="All agents. Per agent switches below only matter while this is on." checked={ai.agents && ai.enabled} disabled={!ai.enabled} onChange={v => setAiControl("agents", v)}
          extra={<Badge size="sm" variant="secondary" className="tabular-nums">{running} of {all.length} on</Badge>} />
      </div>

      {groups.map(g => (
        <div key={g.title} className="flex flex-col gap-2">
          <h3 className="text-base font-semibold text-foreground">{g.title}</h3>
          <div className="flex flex-col rounded-xl border border-border bg-card px-5 divide-y divide-border">
            {g.agents.map(a => (
              <SwitchRow key={a.id} id={`ai-agent-${a.id}`} title={a.name} description={a.available ? a.tagline : `${a.tagline} Not available yet.`}
                checked={!ai.disabledAgents[a.id] && ai.enabled && ai.agents} disabled={!ai.enabled || !ai.agents || !a.available}
                onChange={v => setAgentEnabled(a.id, v)}
                extra={!a.available ? <Badge size="sm" variant="secondary">Coming soon</Badge> : undefined} />
            ))}
          </div>
        </div>
      ))}
      <Separator />
      <p className="text-xs text-muted-foreground">This is a prototype. Settings are stored in local storage and are not shared with other users.</p>
    </div>
  )
}
