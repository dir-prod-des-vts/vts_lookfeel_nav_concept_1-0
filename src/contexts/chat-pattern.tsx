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
  /** When set, picking the chip asks this question (the page answers it) instead of running a command. */
  ask?: string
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
  /** Quick actions the header chat offers on this page. Each one runs `onCommand(cmd)` and replies with `reply`. */
  commandSuggestions?: ChatCommand[]
  onCommand?: (cmd: unknown) => void
  /** Answers a typed question about this page. When it is missing the chat gives its general reply. */
  answer?: (question: string) => Promise<string>
}

/** The answer a page gives to a typed question, or null when the page does not answer (the chat then uses its own reply). */
export async function pageAnswer(ctx: PageChatContext | null, question: string): Promise<string | null> {
  if (!ctx?.answer) return null
  try { return await ctx.answer(question) } catch { return "I could not look that up right now. Please try again." }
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
  /** Prototype setting: the Compare page in the side navigation. Off by default. */
  showCompare: boolean
  setShowCompare: (v: boolean) => void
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
  showMarket: true,
  setShowMarket: () => {},
  showInsights: true,
  showCompare: false,
  setShowInsights: () => {},
  setShowCompare: () => {},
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
  const [showMarket, setShowMarket] = React.useState(true)
  const [showInsights, setShowInsights] = React.useState(true)
  const [showCompare, setShowCompare] = React.useState(false)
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
    <ChatPatternContext.Provider value={{ pageContext, setPageContext, pattern, setPattern, pending, openChat, clearPending, sideOverOpen, closeSideOver, sidePushOpen, closeSidePush, agentsView, setAgentsView, showMarket, setShowMarket, showInsights, setShowInsights, showCompare, setShowCompare }}>
      {children}
    </ChatPatternContext.Provider>
  )
}

/**
 * A page registers what its header chat knows about it: a label, suggested questions, quick actions and an
 * answerer. Handlers can change on every render; the chat always calls the latest ones. The registration is
 * removed when the page unmounts.
 */
export function usePageChat(config: PageChatContext) {
  const { setPageContext } = useChatPattern()
  const latest = React.useRef(config)
  latest.current = config
  const hasCommand = Boolean(config.onCommand)
  const hasAnswer = Boolean(config.answer)
  const key = JSON.stringify([config.label, config.suggestions, config.commandSuggestions])
  React.useEffect(() => {
    setPageContext({
      label: latest.current.label,
      suggestions: latest.current.suggestions,
      commandSuggestions: latest.current.commandSuggestions,
      onCommand: hasCommand ? (cmd: unknown) => latest.current.onCommand?.(cmd) : undefined,
      answer: hasAnswer ? (q: string) => latest.current.answer!(q) : undefined,
    })
    return () => setPageContext(null)
  }, [key, hasCommand, hasAnswer, setPageContext])
}
