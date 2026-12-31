import * as React from "react"
import { createPortal } from "react-dom"

// Renders a print-only copy of a report straight under the document body, hides the app while the browser print
// dialog is open, then calls onDone. The browser's Save as PDF option produces the PDF.
export function PrintPortal({ children, onDone }: { children: React.ReactNode; onDone: () => void }) {
  React.useEffect(() => {
    const root = document.getElementById("root")
    root?.classList.add("print:hidden")
    const done = () => { root?.classList.remove("print:hidden"); onDone() }
    window.addEventListener("afterprint", done, { once: true })
    const t = window.setTimeout(() => window.print(), 50)
    return () => { window.clearTimeout(t); window.removeEventListener("afterprint", done); root?.classList.remove("print:hidden") }
  }, [onDone])
  return createPortal(<div className="hidden bg-white p-8 text-black print:block">{children}</div>, document.body)
}
