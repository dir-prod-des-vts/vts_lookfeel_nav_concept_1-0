import * as React from "react"
import type { AgentAction } from "@/lib/agent-actions"

export type ChatPattern = "full-screen" | "popover" | "side-over" | "side-push"
export type AgentsView = "ask-vts" | "vts-agents"

export interface TransferMessage {
  id: string
  role: "user" | "assistant"
  content: string
}

export interface ChatCommand {
  label: string
  reply: string
  cmd?: unknown
}

export interface ChatContext {
  /** A scripted run: the chat shows steps completing, then a summary. */
  action?: AgentAction
  message?: string
  suggestions?: string[]
  commandSuggestions?: ChatCommand[]
  transferMessages?: TransferMessage[]
  onCommand?: (cmd: unknown) => void
}

export interface PageChatContext {
  label: string
  suggestions: { label: string; prompt: string }[]
}

interface ChatPatternContextValue {
  pageContext: PageChatContext | null
  setPageContext: (ctx: PageChatContext | null) => void
  pattern: ChatPattern
  setPattern: (p: ChatPattern) => void
  pending: ChatContext | null
  openChat: (ctx: ChatContext) => void
  clearPending: () => void
  sideOverOpen: boolean
  closeSideOver: () => void
  sidePushOpen: boolean
  closeSidePush: () => void
  agentsView: AgentsView
  setAgentsView: (v: AgentsView) => void
  /** Prototype setting: the Market and Insights sections in the side navigation. Off by default. */
  showMarket: boolean
  setShowMarket: (v: boolean) => void
  showInsights: boolean
  setShowInsights: (v: boolean) => void
}

const ChatPatternContext = React.createContext<ChatPatternContextValue>({
  pageContext: null,
  setPageContext: () => {},
  pattern: "side-push",
  setPattern: () => {},
  pending: null,
  openChat: () => {},
  clearPending: () => {},
  sideOverOpen: false,
  closeSideOver: () => {},
  sidePushOpen: false,
  closeSidePush: () => {},
  agentsView: "ask-vts",
  setAgentsView: () => {},
  showMarket: false,
  setShowMarket: () => {},
  showInsights: false,
  setShowInsights: () => {},
})

export function useChatPattern() {
  return React.useContext(ChatPatternContext)
}

interface ChatPatternProviderProps {
  children: React.ReactNode
  onOpenChat: () => void
}

export function ChatPatternProvider({ children, onOpenChat }: ChatPatternProviderProps) {
  const [pattern, setPattern] = React.useState<ChatPattern>("side-push")
  const [pending, setPending] = React.useState<ChatContext | null>(null)
  const [sideOverOpen, setSideOverOpen] = React.useState(false)
  const [sidePushOpen, setSidePushOpen] = React.useState(false)
  const [agentsView, setAgentsView] = React.useState<AgentsView>("ask-vts")
  const [showMarket, setShowMarket] = React.useState(false)
  const [showInsights, setShowInsights] = React.useState(false)
  const [pageContext, setPageContextState] = React.useState<PageChatContext | null>(null)
  // Ignore updates with the same content so a caller passing a fresh object each render can't loop.
  const setPageContext = React.useCallback((next: PageChatContext | null) => {
    setPageContextState(prev => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
  }, [])

  const openChat = React.useCallback((ctx: ChatContext) => {
    if (ctx.transferMessages || pattern === "full-screen") {
      setPending(ctx)
      onOpenChat()
    } else if (pattern === "side-over") {
      setPending(ctx)
      setSideOverOpen(true)
    } else if (pattern === "side-push" || pattern === "popover") {
      setPending(ctx)
      setSidePushOpen(true)
    }
  }, [pattern, onOpenChat])

  const clearPending = React.useCallback(() => setPending(null), [])
  const closeSideOver = React.useCallback(() => { setSideOverOpen(false); setPending(null) }, [])
  const closeSidePush = React.useCallback(() => { setSidePushOpen(false); setPending(null) }, [])

  return (
    <ChatPatternContext.Provider value={{ pageContext, setPageContext, pattern, setPattern, pending, openChat, clearPending, sideOverOpen, closeSideOver, sidePushOpen, closeSidePush, agentsView, setAgentsView, showMarket, setShowMarket, showInsights, setShowInsights }}>
      {children}
    </ChatPatternContext.Provider>
  )
}
