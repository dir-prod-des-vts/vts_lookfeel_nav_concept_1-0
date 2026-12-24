import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Sparkle, ArrowUp, X, Maximize2, Plus, Mic, AudioLines, Check, Loader2 } from "lucide-react"
import { useChatPattern, pageAnswer, type TransferMessage, type ChatCommand } from "@/contexts/chat-pattern"
import { SUGGESTED } from "@/components/ask-vts"

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  /** Progress for a scripted run. Steps before `active` are done. */
  steps?: { items: string[]; active: number }
}

function generateResponse(text: string): string {
  const l = text.toLowerCase()
  const tenant = text.split(" — ")[0]

  if (l.includes("stalled")) {
    const days = text.match(/stalled (\d+) days/)?.[1]
    return `**${tenant}** has been stalled for ${days ?? "several"} days. Cost of delay is accumulating — I can draft a re-engagement outreach or surface this in Deal Momentum's action queue.`
  }
  if (l.includes("lease expiration")) {
    const date = text.match(/· ([A-Z][a-z]+ \d+, \d{4})/)?.[1]
    return `**${tenant}**'s lease expires ${date ? `on ${date}` : "soon"}. I'd recommend initiating renewal discussions now. Want me to draft an opening proposal or pull comps?`
  }
  if (l.includes("renewal window")) {
    return `The renewal window for **${tenant}** is open. I can draft an opening renewal proposal or model the economics — which would be more useful?`
  }
  if (l.includes("vacant") || l.includes("days on market")) {
    const days = text.match(/(\d+) days on market/)?.[1]
    return `**${tenant}** has been vacant for ${days ?? "an extended period"}. Want me to pull active requirements or draft a marketing brief?`
  }
  if (l.includes("loi") || l.includes("lease out")) {
    return `**${tenant}** is in ${l.includes("loi") ? "LOI" : "Lease Out"}. I can summarize open items, flag non-standard positions, or draft a follow-up.`
  }
  if (l.includes("at-risk") || l.includes("competitor")) {
    return `**${tenant}** is showing competitor risk. Want me to model a counter-proposal or draft a re-engagement?`
  }
  return `I've pulled context on **${tenant}**. What would you like to do — draft an outreach, run a scenario, or surface related activity?`
}

// Width is the `w-[380px]` class below; App.tsx pads the page by 380 + 16 (`pr-[396px]`).
export const SIDE_PUSH_WIDTH = 380

export function ChatSidePush() {
  const { sidePushOpen, closeSidePush, pending, clearPending, openChat, pageContext } = useChatPattern()
  const [messages, setMessages] = React.useState<Message[]>([])
  const [input, setInput] = React.useState("")
  const [suggestionsVisible, setSuggestionsVisible] = React.useState(false)
  const [suggestions, setSuggestions] = React.useState<string[]>([])
  const bottomRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLTextAreaElement>(null)
  const hasSentRef = React.useRef<string | null>(null)
  const initialMsgRef = React.useRef<string>("")
  const initialSuggsRef = React.useRef<string[]>([])
  const onCommandRef = React.useRef<((cmd: unknown) => void) | null>(null)
  const commandSuggsRef = React.useRef<ChatCommand[]>([])

  React.useEffect(() => {
    if (!sidePushOpen || !pending) return
    onCommandRef.current = pending.onCommand ?? null
    commandSuggsRef.current = pending.commandSuggestions ?? []
    initialSuggsRef.current = pending.suggestions ?? []
    setSuggestions(pending.suggestions ?? [])
    if (!pending.message) { clearPending(); return }
    const msg = pending.message
    if (hasSentRef.current === msg) return
    hasSentRef.current = msg
    initialMsgRef.current = msg
    setSuggestionsVisible(false)
    const userMsg: Message = { id: "u0", role: "user", content: msg }
    clearPending()
    const run = pending.action
    if (run) {
      // Show each step working, then done, then the summary.
      const progress = (active: number): Message => ({ id: "t0", role: "assistant", content: "Working on it", steps: { items: run.steps, active } })
      setMessages([userMsg, progress(0)])
      run.steps.forEach((_, i) => setTimeout(() => setMessages([userMsg, progress(i + 1)]), 1100 * (i + 1)))
      setTimeout(() => {
        setMessages([userMsg, { id: "r0", role: "assistant", content: run.result, steps: { items: run.steps, active: run.steps.length } }])
        setSuggestionsVisible(true)
        setTimeout(() => inputRef.current?.focus(), 50)
      }, 1100 * run.steps.length + 500)
      return
    }
    setMessages([userMsg, { id: "t0", role: "assistant", content: "Thinking…" }])
    const answered = pageAnswer(pageContext, msg)
    setTimeout(async () => {
      const fromPage = await answered
      setMessages([userMsg, { id: "r0", role: "assistant", content: fromPage ?? generateResponse(msg) }])
      setSuggestionsVisible(true)
      setTimeout(() => inputRef.current?.focus(), 50)
    }, 900)
  }, [sidePushOpen, pending])

  React.useEffect(() => {
    if (!sidePushOpen) {
      setMessages([])
      setInput("")
      setSuggestionsVisible(false)
      hasSentRef.current = null
      onCommandRef.current = null
      commandSuggsRef.current = []
    }
  }, [sidePushOpen])

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages.length])

  const sendCommand = (cs: ChatCommand) => {
    if (cs.ask) { sendText(cs.ask); return }
    setSuggestionsVisible(false)
    const id = `u${Date.now()}`
    const thinkId = `t${Date.now()}`
    setMessages(prev => [...prev,
      { id, role: "user", content: cs.label },
      { id: thinkId, role: "assistant", content: "Thinking…" },
    ])
    if (cs.cmd !== undefined && onCommandRef.current) onCommandRef.current(cs.cmd)
    setTimeout(() => {
      setMessages(prev => {
        const filtered = prev.filter(m => m.id !== thinkId)
        return [...filtered, { id: `r${Date.now()}`, role: "assistant", content: cs.reply }]
      })
      setSuggestionsVisible(true)
    }, 700)
  }

  const sendText = (text: string) => {
    setSuggestionsVisible(false)
    const id = `u${Date.now()}`
    const thinkId = `t${Date.now()}`
    setMessages(prev => [...prev,
      { id, role: "user", content: text },
      { id: thinkId, role: "assistant", content: "Thinking…" },
    ])
    const answered = pageAnswer(pageContext, text)
    setTimeout(async () => {
      const fromPage = await answered
      setMessages(prev => {
        const filtered = prev.filter(m => m.id !== thinkId)
        return [...filtered, { id: `r${Date.now()}`, role: "assistant", content: fromPage ?? generateResponse(text) }]
      })
      setSuggestionsVisible(true)
    }, 1000)
  }

  const send = () => {
    const text = input.trim()
    if (!text) return
    setInput("")
    sendText(text)
  }

  return (
    <div
      className={cn(
        "fixed top-0 right-0 h-full z-30 transition-all duration-300 ease-in-out pt-4 pb-4 pr-4",
        sidePushOpen ? "w-[380px] opacity-100" : "w-0 opacity-0 pointer-events-none"
      )}
    >
      <div className="h-full flex flex-col rounded-2xl border border-border bg-card/70 backdrop-blur-md overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <Sparkle className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold text-foreground">Ask VTS</span>
          </div>
          <div className="flex items-center gap-0.5">
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={() => {
              const transfer: TransferMessage[] = messages.filter(m => m.content !== "Thinking…")
              closeSidePush()
              openChat({ message: initialMsgRef.current, suggestions: initialSuggsRef.current, transferMessages: transfer })
            }}>
              <Maximize2 className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={closeSidePush}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Empty state */}
        {messages.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center gap-6 px-5 pb-4">
            <p className="text-lg font-semibold text-foreground text-center">{pageContext ? `Ask about ${pageContext.label}` : "What do you want to tackle?"}</p>
            <div className="flex flex-col gap-2 w-full">
              {commandSuggsRef.current.length > 0
                ? commandSuggsRef.current.map((cs) => (
                    <button key={cs.label} onClick={() => sendCommand(cs)}
                      className="text-left text-xs px-3 py-2 rounded-md border border-primary text-primary bg-transparent hover:bg-primary/10 transition-colors leading-snug w-full">
                      {cs.label}
                    </button>
                  ))
                : suggestions.length > 0
                ? suggestions.map((s, i) => (
                    <button key={i} onClick={() => sendText(s)}
                      className="text-left text-xs px-3 py-2 rounded-md border border-primary text-primary bg-transparent hover:bg-primary/10 transition-colors leading-snug w-full">
                      {s}
                    </button>
                  ))
                : (pageContext?.suggestions ?? SUGGESTED.slice(0, 4)).map((s) => (
                    <button key={s.label} onClick={() => sendText(s.prompt)}
                      className="text-left text-xs px-3 py-2 rounded-md border border-primary text-primary bg-transparent hover:bg-primary/10 transition-colors leading-snug w-full">
                      {s.label}
                    </button>
                  ))
              }
            </div>
          </div>
        )}

        {/* Messages */}
        <div className={cn("overflow-y-auto px-4 py-4 flex flex-col gap-3 min-h-0", messages.length === 0 ? "hidden" : "flex-1")}>
          {messages.map(msg => {
            const isUser = msg.role === "user"
            return (
              <div key={msg.id} className={cn("flex", isUser && "justify-end")}>
                <div className={cn(
                  "rounded-xl px-3.5 py-2.5 text-sm leading-relaxed max-w-[85%]",
                  isUser ? "bg-primary/10 text-foreground" : "bg-muted/50 text-foreground"
                )}>
                  {msg.steps && (
                    <ul className="mb-2 flex flex-col gap-1.5">
                      {msg.steps.items.map((step, i) => (
                        <li key={step} className={cn("flex items-start gap-2 text-xs", i > msg.steps!.active ? "text-muted-foreground/50" : i === msg.steps!.active ? "text-foreground" : "text-muted-foreground")}>
                          {i < msg.steps!.active
                            ? <Check className="mt-0.5 h-3 w-3 shrink-0 text-success" />
                            : i === msg.steps!.active
                              ? <Loader2 className="mt-0.5 h-3 w-3 shrink-0 animate-spin text-primary" />
                              : <span className="mt-0.5 size-3 shrink-0" />}
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {(!msg.steps || msg.steps.active >= msg.steps.items.length) && msg.content.split("\n").map((line, i) => {
                    const ps = line.split(/\*\*(.+?)\*\*/g)
                    const rs = ps.map((p, j) => j % 2 === 1 ? <strong key={j}>{p}</strong> : p)
                    return <p key={i} className={i > 0 && line ? "mt-1" : i > 0 ? "mt-0.5" : ""}>{rs}</p>
                  })}
                </div>
              </div>
            )
          })}
          <div ref={bottomRef} />
        </div>

        {/* Suggestion pills */}
        {suggestionsVisible && (commandSuggsRef.current.length > 0 || suggestions.length > 0) && (
          <div className="shrink-0 px-4 pb-3 flex flex-col gap-1.5">
            {commandSuggsRef.current.length > 0
              ? commandSuggsRef.current.slice(0, 4).map((cs) => (
                  <button key={cs.label} onClick={() => sendCommand(cs)}
                    className="text-left text-xs px-3 py-2 rounded-md border border-primary text-primary bg-transparent hover:bg-primary/10 transition-colors leading-snug w-full">
                    {cs.label}
                  </button>
                ))
              : suggestions.map((s, i) => (
                  <button key={i} onClick={() => sendText(s)}
                    className="text-left text-xs px-3 py-2 rounded-md border border-primary text-primary bg-transparent hover:bg-primary/10 transition-colors leading-snug w-full">
                    {s}
                  </button>
                ))
            }
          </div>
        )}

        {/* Input */}
        <div className="shrink-0 border-t border-border px-4 py-3">
          <Textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send() } }}
            placeholder={messages.length === 0 ? (pageContext ? `Ask about ${pageContext.label}${pageContext.label.endsWith(".") ? "" : "…"}` : "Ask anything about your portfolio…") : "Ask a follow-up…"}
            className="resize-none text-sm border-none shadow-none bg-transparent focus-visible:ring-0 p-0 min-h-0 w-full"
            rows={1}
          />
          <div className="flex items-center justify-between mt-2">
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground h-7 px-2">
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground">
                <Mic className="h-3.5 w-3.5" />
              </Button>
              {input.trim() ? (
                <Button size="icon" className="h-7 w-7" onClick={send}>
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button size="icon" className="h-7 w-7" onClick={() => {}}>
                  <AudioLines className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
