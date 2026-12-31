import * as React from "react"

// Admin controls for AI features. Turning AI off hides the Ask VTS buttons and agent entry points.
// `disabledAgents` turns individual agents off by id, on top of the master and agents switches.
export interface AiControls { enabled: boolean; chat: boolean; agents: boolean; disabledAgents: Record<string, boolean> }
export type AiSwitchKey = "enabled" | "chat" | "agents"
const DEFAULT: AiControls = { enabled: true, chat: true, agents: true, disabledAgents: {} }
const KEY = "vts-ai-controls"

let current: AiControls = (() => {
  try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") } } catch { return DEFAULT }
})()
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

function commit(next: AiControls) {
  current = next
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* storage unavailable */ }
  listeners.forEach(l => l())
}

export function setAiControl(key: AiSwitchKey, value: boolean) {
  commit({ ...current, [key]: value })
}
export function setAgentEnabled(agentId: string, enabled: boolean) {
  const disabledAgents = { ...current.disabledAgents }
  if (enabled) delete disabledAgents[agentId]
  else disabledAgents[agentId] = true
  commit({ ...current, disabledAgents })
}
/** True when the agent can run: master, agents and the agent's own switch are all on. */
export function agentIsOn(ai: AiControls, agentId: string) {
  return ai.enabled && ai.agents && !ai.disabledAgents[agentId]
}
export const useAiControls = () => React.useSyncExternalStore(subscribe, () => current)

// One-shot request so the Prototype settings menu can open the agents page on its Settings tab.
const TAB_KEY = "vts-agents-open-tab"
export function requestAgentsTab(tab: string) { try { sessionStorage.setItem(TAB_KEY, tab) } catch { /* storage unavailable */ } }
export function takeAgentsTabRequest(): string | null {
  try { const t = sessionStorage.getItem(TAB_KEY); sessionStorage.removeItem(TAB_KEY); return t } catch { return null }
}
