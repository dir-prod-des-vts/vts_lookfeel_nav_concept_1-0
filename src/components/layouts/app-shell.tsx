// Synced from reimagined @ 6cb94c6e (design-system/src/layouts/app-shell.tsx). Edit only to fix imports. Modified: nav logo centered and larger, no solid page background so the body gradient shows (variant requests for the design system), 24px gap between logo and asset selector, renderLogo prop to wrap the logo, tooltip on the nav toggle.
import { type TrackingId } from "@/components/analytics/interaction-tracking";
import { Logo, LogoMark } from "@/components/foundations/logo";
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { useIsMobile } from "@/hooks/use-mobile";
import { useDirection } from "@/components/ui/direction";
import { MobileHeader } from "@/components/ui/mobile-header";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Sidebar, SidebarHeader, SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { ChevronLeftIcon } from "lucide-react";
import type { ReactNode } from "react";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("app_shell", {
  aside: "Side panel",
  toggle_nav: "Navigation",
  collapse_nav: "Collapse navigation",
  expand_nav: "Expand navigation",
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
          <AppShellNavHeader renderLogo={renderLogo}>{navHeader}</AppShellNavHeader>
          {nav}
          <NavToggle />
        </Sidebar>
      ) : null}

      <div className="flex h-svh min-w-0 flex-1 flex-col">
        {nav ? <MobileNavBar /> : null}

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
/*
 * One place for the header's vertical rhythm. Change a value on the
 * `SidebarHeader` and both gaps follow:
 * - Above the selector: the logo row centers the logo in `--logo-row`, so
 *   (row - logo) / 2 is spare under it. The selector wrapper's top padding
 *   subtracts that, leaving `--selector-gap` from logo to selector.
 * - Below the selector: the header's bottom padding subtracts the 0.5rem
 *   (`p-2`) the nav's first group adds, leaving `--selector-gap` to the
 *   first item.
 * The header's own `gap` is zeroed so it can't add to either.
 */
export function AppShellNavHeader({
  children,
  renderLogo,
}: {
  children?: ReactNode;
  renderLogo?: (logo: ReactNode) => ReactNode;
}) {
  const logo = (
    <>
      <Logo className="h-(--logo-h) w-auto group-data-[collapsible=icon]:hidden" />
      <LogoMark className="hidden size-6 group-data-[collapsible=icon]:block" />
    </>
  );
  return (
    <SidebarHeader className="gap-0 pb-[calc(var(--selector-gap)-0.5rem)] [--logo-h:1.25rem] [--logo-row:2.5rem] [--selector-gap:1.5rem]">
      <div className="relative flex h-(--logo-row) items-center justify-center">
        {renderLogo ? renderLogo(logo) : logo}
      </div>
      {children ? (
        <div className="pt-[calc(var(--selector-gap)-(var(--logo-row)-var(--logo-h))/2)]">
          {children}
        </div>
      ) : null}
    </SidebarHeader>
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
function MobileNavBar() {
  const { toggleSidebar } = useSidebar();
  return <MobileHeader className="md:hidden" onOpenNav={toggleSidebar} />;
}
