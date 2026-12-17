// Synced from reimagined @ 149b3d52 (design-system/src/layouts/app-shell.tsx). Edit only to fix imports. Modified: nav logo centered and larger, no solid page background so the body gradient shows (variant requests for the design system), 24px gap between logo and asset selector, renderLogo prop to wrap the logo, tooltip on the nav toggle.
import { type TrackingId } from "@/components/analytics/interaction-tracking";
import { Logo, LogoMark } from "@/components/foundations/logo";
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { useDirection } from "@/components/ui/direction";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Sidebar, SidebarHeader, SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { ChevronLeftIcon, MenuIcon } from "lucide-react";
import type { ReactNode } from "react";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("app_shell", {
  aside: "Side panel",
  toggle_nav: "Navigation",
  collapse_nav: "Collapse navigation",
  expand_nav: "Expand navigation",
  open_nav: "Open navigation",
});

// The aside is controlled, so it needs a handler or its sheet can't close.
type AsideProps =
  | {
      /** Right panel content. Shown inline from `md`, as a sheet below it. */
      aside: ReactNode;
      /** Accessible name for the right panel. Defaults to "Side panel". */
      asideLabel?: string;
      asideOpen: boolean;
      onAsideOpenChange: (open: boolean) => void;
      /**
       * Tracks the panel's sheet being dismissed below `md` (backdrop, Escape,
       * swipe). Opening it, and every change from `md` up, comes from the app's
       * own control, so track that control instead.
       */
      asideTrackingId?: TrackingId;
    }
  | {
      aside?: never;
      asideLabel?: never;
      asideOpen?: never;
      onAsideOpenChange?: never;
      asideTrackingId?: never;
    };

export type AppShellProps = AsideProps & {
  /** Left nav content, usually an `AppNav` block. Omit to hide the nav. */
  nav?: ReactNode;
  /** Under the logo, e.g. the asset selector. Shrinks with the nav. */
  navHeader?: ReactNode;
  /** Wraps the expanded and collapsed logos, so an app can make them interactive. */
  renderLogo?: (logo: ReactNode) => ReactNode;
  /** Start with the nav collapsed to icons, e.g. from the user's saved choice. */
  defaultNavOpen?: boolean;
  /** Tracks the nav expanding and collapsing, on both desktop and mobile. */
  navTrackingId?: TrackingId;
  /** The page, including its own header. */
  children: ReactNode;
};

/**
 * The frame that stays mounted while users navigate. It only arranges slots;
 * the app decides per route what fills them. There is no global header:
 * each page renders its own. Below `md` a bar with the logo opens the nav.
 */
export function AppShell({
  nav,
  navHeader,
  renderLogo,
  defaultNavOpen = true,
  navTrackingId,
  aside,
  asideLabel,
  asideOpen = false,
  onAsideOpenChange,
  asideTrackingId,
  children,
}: AppShellProps) {
  const m = useMessages(MESSAGES);
  const label = asideLabel ?? m("aside");
  const isMobile = useIsMobile();
  // `ui/sidebar` and `ui/sheet` take a physical side, so flip them for RTL.
  const isRtl = useDirection() === "rtl";
  const showAside = aside !== undefined && asideOpen;

  return (
    <SidebarProvider
      defaultOpen={defaultNavOpen}
      trackingId={navTrackingId}
      // Not `sidebar-width-nav` (12rem): the floating variant pads the panel by
      // `p-2` and the Sidebar's `ps-4` widens the left gutter, so the gutters
      // total 1.5rem. 13.5rem leaves a 12rem (192px) visible panel, matching
      // the AppNav stories. `!` beats the provider's inline `--sidebar-width`.
      className="[--sidebar-width:13.5rem]!"
    >
      {nav ? (
        <Sidebar
          side={isRtl ? "right" : "left"}
          variant="floating"
          collapsible="icon"
          // Wider outer gutter; the icon rail keeps `p-2` so its buttons fit.
          className="py-4 ps-4 group-data-[collapsible=icon]:ps-2"
        >
          <SidebarHeader className="pb-4">
            <div className="flex h-10 items-center justify-center">
              {(renderLogo ?? ((logo: ReactNode) => logo))(
                <>
                  <Logo className="h-5 w-auto group-data-[collapsible=icon]:hidden" />
                  <LogoMark className="hidden size-6 group-data-[collapsible=icon]:block" />
                </>,
              )}
            </div>
            {/* The logo row's spare height, the header's `gap-2` and `pt-1.5` make the gap
                above the selector 24px, matching the gap below it before the nav items. */}
            {navHeader ? <div className="pt-1.5">{navHeader}</div> : null}
          </SidebarHeader>
          {nav}
          <NavToggle />
        </Sidebar>
      ) : null}

      <div className="flex h-svh min-w-0 flex-1 flex-col">
        {nav ? <MobileBar /> : null}

        <div className="flex min-h-0 flex-1">
          <main className="@container min-w-0 flex-1 overflow-y-auto">{children}</main>
          {showAside && !isMobile ? (
            <aside
              aria-label={label}
              className="bg-card w-80 shrink-0 overflow-y-auto border-s lg:w-96"
            >
              {aside}
            </aside>
          ) : null}
        </div>
      </div>

      {aside !== undefined && isMobile ? (
        <Sheet
          open={asideOpen}
          onOpenChange={(open) => onAsideOpenChange?.(open)}
          trackingId={asideTrackingId}
        >
          <SheetContent side={isRtl ? "left" : "right"} className="p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>{label}</SheetTitle>
            </SheetHeader>
            <div className="h-full overflow-y-auto">{aside}</div>
          </SheetContent>
        </Sheet>
      ) : null}
    </SidebarProvider>
  );
}
// Round button on the nav's edge; desktop only, the mobile nav is a sheet.
function NavToggle() {
  const { open, toggleSidebar, isMobile } = useSidebar();
  const m = useMessages(MESSAGES);
  if (isMobile) return null;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={m("toggle_nav")}
            aria-expanded={open}
            className="bg-sidebar text-sidebar-foreground ring-sidebar-border hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-sidebar-ring absolute -end-1 top-7 z-20 flex size-6 items-center justify-center rounded-full border border-transparent bg-clip-padding ring-1 outline-none focus-visible:ring-2"
            onClick={toggleSidebar}
          />
        }
      >
        <ChevronLeftIcon
          className={open ? "size-3.5 rtl:rotate-180" : "size-3.5 rotate-180 rtl:rotate-0"}
        />
      </TooltipTrigger>
      <TooltipContent side="right" align="center">
        {open ? m("collapse_nav") : m("expand_nav")}
      </TooltipContent>
    </Tooltip>
  );
}

// Below `md` the nav is a sheet; this bar opens it.
function MobileBar() {
  const { toggleSidebar } = useSidebar();
  const m = useMessages(MESSAGES);

  return (
    <div className="bg-sidebar text-sidebar-foreground border-sidebar-border flex h-14 shrink-0 items-center justify-between border-b px-4 md:hidden">
      <Logo className="h-4 w-auto" />
      <Button
        variant="ghost"
        size="icon"
        aria-label={m("open_nav")}
        className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
        onClick={toggleSidebar}
      >
        <MenuIcon />
      </Button>
    </div>
  );
}
