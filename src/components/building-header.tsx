import * as React from "react"
import { useAiControls } from "@/lib/ai-controls"
import { cn } from "@/lib/utils"
import { Plus, Search, Sparkle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ButtonGroup, ButtonGroupSeparator } from "@/components/ui/button-group"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useChatPattern, type TransferMessage, type ChatCommand } from "@/contexts/chat-pattern"
import { ChatPopoverContent } from "@/components/chat-popover"
import { setAddDealOpen } from "@/lib/add-deal"
import { DOCS_ONLY } from "@/lib/docs-only"
import { PageHeader } from "@/components/blocks/page-header"

interface BuildingHeaderProps {
  image?: string | React.ReactNode
  name: React.ReactNode
  /** Rendered after the name as "| pageName", in muted text. */
  pageName?: string
  /** Rendered right after the page name, for a control that belongs to it. */
  pageNameSuffix?: React.ReactNode
  /** A line under the name. A node can lead with badges. */
  address?: React.ReactNode
  /** No longer shown: headers carry no eyebrow. Kept so existing callers still compile. */
  city?: string
  badges?: React.ReactNode
  actions?: React.ReactNode
  className?: string
  onAskVts?: () => void
  onCommand?: (cmd: unknown) => void
  commandSuggestions?: ChatCommand[]
  suggestions?: string[]
}

function BuildingHeader({ image, name, pageName, pageNameSuffix, address, badges, actions, className, onCommand, commandSuggestions, suggestions }: BuildingHeaderProps) {
  const { pattern, openChat, pageContext } = useChatPattern()
  // A page that registers its own chat (Doc vault, Abstraction, the abstract) supplies the quick actions.
  const chatCommands = commandSuggestions ?? pageContext?.commandSuggestions
  const chatOnCommand = onCommand ?? pageContext?.onCommand
  const [popoverOpen, setPopoverOpen] = React.useState(false)

  const handleAskVts = () => {
    if (pattern === "popover") {
      setPopoverOpen(true)
    } else {
      openChat({ onCommand: chatOnCommand, commandSuggestions: chatCommands, suggestions })
    }
  }

  // The design-system header takes plain strings and a logo URL. Pages that pass nodes (a tenant
  // logo, badges, a custom title) keep the legacy layout.
  const useDsHeader = typeof name === "string" && !badges && !pageNameSuffix && (address === undefined || typeof address === "string") && (image === undefined || typeof image === "string")

  // Ask and search sit together as one grouped unit; each does its own job.
  const ai = useAiControls()
  // With AI chat off the Ask button is not rendered at all, so Search stands alone with its own rounded corners.
  const showAsk = ai.enabled && ai.chat
  const askVtsBtn = (
    <Button className="gap-1.5" onClick={handleAskVts}>
      <Sparkle className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Ask VTS</span>
      <span className="sm:hidden sr-only">Ask VTS</span>
    </Button>
  )

  return (
    <div className={cn(className)}>
      <div className="flex flex-wrap items-stretch gap-x-4 gap-y-2 py-3 sm:flex-nowrap">
        {useDsHeader ? (
          <div className="min-w-0 flex-1 basis-56">
            <PageHeader data={{ type: "default", title: name as string, pageName, subtitle: typeof address === "string" ? address || undefined : undefined, logoSrc: image as string | undefined }} />
          </div>
        ) : (
          <>
            {image && (
              typeof image === "string"
                ? <div className="relative shrink-0 w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-xl overflow-hidden self-start">
                    <img src={image as string} alt="" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-black/30" />
                  </div>
                : <>{image}</>
            )}
            <div className="flex-1 min-w-0 basis-56 flex flex-col justify-center gap-1">
              <div className="flex items-center min-w-0">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-medium text-foreground leading-tight min-w-0 break-words">
                  <span className="font-semibold">{name}</span>
                  {pageName && <>{" "}<span className="text-muted-foreground font-light whitespace-nowrap">| {pageName}</span></>}
                  {pageNameSuffix}
                </h1>
              </div>
              <div className="flex flex-col gap-1">
                {address && <p className="text-sm text-foreground">{address}</p>}
                {badges && <div className="flex flex-wrap gap-1.5">{badges}</div>}
              </div>
            </div>
          </>
        )}
        <div className="flex items-center gap-2 shrink-0 ms-auto sm:ms-0">
          {actions}
          <ButtonGroup>
            {!showAsk ? null : pattern === "popover" ? (
              <Popover open={popoverOpen} onOpenChange={setPopoverOpen} modal={false}>
                <PopoverTrigger render={askVtsBtn} />
                <PopoverContent side="bottom" align="end" className="p-0 overflow-hidden w-auto" sideOffset={8}>
                  <ChatPopoverContent
                    initialMessage=""
                    suggestions={[]}
                    commandSuggestions={chatCommands}
                    onCommand={chatOnCommand}
                    onClose={() => setPopoverOpen(false)}
                    onOpenFullScreen={(messages: TransferMessage[]) => {
                      setPopoverOpen(false)
                      openChat({ transferMessages: messages })
                    }}
                  />
                </PopoverContent>
              </Popover>
            ) : askVtsBtn}
            {showAsk && <ButtonGroupSeparator />}
            <Button size="icon" aria-label="Search">
              <Search className="h-3.5 w-3.5" />
            </Button>
          </ButtonGroup>
          {!DOCS_ONLY && (
            <Button variant="highlight" size="icon-xl" shape="pill" aria-label="Add deal" className="ms-2 sm:ms-4" onClick={() => setAddDealOpen(true)}>
              <Plus />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
BuildingHeader.displayName = "BuildingHeader"

export { BuildingHeader }
export type { BuildingHeaderProps }
