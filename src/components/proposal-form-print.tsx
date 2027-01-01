import * as React from "react"
import { createPortal } from "react-dom"
import { Printer, X } from "lucide-react"
import { Button } from "@/components/ui/button"

// A full page view meant for printing or saving as a PDF. It covers the app, and while the browser prints it
// the app underneath is hidden so only the page prints.

export function PrintablePage({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  React.useEffect(() => {
    const root = document.getElementById("root")
    const hide = () => { if (root) root.hidden = true }
    const show = () => { if (root) root.hidden = false }
    window.addEventListener("beforeprint", hide)
    window.addEventListener("afterprint", show)
    return () => { window.removeEventListener("beforeprint", hide); window.removeEventListener("afterprint", show); show() }
  }, [])
  return createPortal(
    <div className="fixed inset-0 z-100 flex flex-col overflow-auto bg-muted print:static print:block print:overflow-visible print:bg-background" role="dialog" aria-label={title}>
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-card px-4 py-3 print:hidden">
        <h2 className="mr-auto text-base font-semibold text-foreground">{title}</h2>
        <Button variant="outline" onClick={() => window.print()}><Printer />Print or save as PDF</Button>
        <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}><X /></Button>
      </div>
      <article className="mx-auto my-6 w-full max-w-3xl rounded-lg border border-border bg-background p-10 text-foreground print:my-0 print:max-w-none print:rounded-none print:border-0 print:p-0">
        {children}
      </article>
    </div>,
    document.body,
  )
}
