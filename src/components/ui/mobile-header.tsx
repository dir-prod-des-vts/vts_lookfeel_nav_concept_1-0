// Synced from reimagined @ 6cb94c6e (design-system/src/ui/mobile-header.tsx). Edit only to fix imports.
// Source: VTS, added 2026-12-09.
import { Logo } from "@/components/foundations/logo";
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { MenuIcon } from "lucide-react";
import type { ComponentProps } from "react";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("mobile_header", {
  open_nav: "Open navigation",
});

export type MobileHeaderProps = ComponentProps<"div"> & {
  /** Opens the nav. */
  onOpenNav: () => void;
};

/** The bar with the logo that opens the nav on small screens. The caller decides when it shows. */
export function MobileHeader({ onOpenNav, className, ...props }: MobileHeaderProps) {
  const m = useMessages(MESSAGES);

  return (
    <div
      data-slot="mobile-header"
      className={cn(
        "bg-sidebar text-sidebar-foreground border-sidebar-border flex h-14 shrink-0 items-center justify-between border-b px-4",
        className,
      )}
      {...props}
    >
      <Logo className="h-4 w-auto" />
      <Button
        variant="ghost"
        size="icon"
        aria-label={m("open_nav")}
        className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
        onClick={onOpenNav}
      >
        <MenuIcon />
      </Button>
    </div>
  );
}
