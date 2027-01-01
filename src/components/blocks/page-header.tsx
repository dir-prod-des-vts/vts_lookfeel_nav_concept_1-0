// Synced from reimagined @ 6cb94c6e (design-system/src/blocks/page-header.tsx). Edit only to fix imports.
// Modified: the text column is vertically centered beside the logo, so headers without an eyebrow match the other header layout.
// Modified: the eyebrow uses the prototype eyebrow style (uppercase, tracked) to match card eyebrows.
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { useIsMobile } from "@/hooks/use-mobile";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Image as ImageIcon, type LucideIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("page_header", {
  back: "Back",
  loading: "Loading page header",
});

/**
 * An office park in the badge list. On wide screens its row opens a flyout of the assets inside
 * it. Below 768px there is no room beside the menu, so choosing it swaps the menu for those assets
 * under a back row.
 */
export interface PageHeaderOfficePark {
  name: string;
  assets: string[];
}

// Dark surface from the sidebar tokens, which stay dark in light and dark mode, matching the nav.
const MENU_SURFACE = "bg-sidebar text-sidebar-foreground ring-sidebar-border";
// Dark gray highlight with light text. The stock `**:` rule recolours the label, so it's overridden here too.
const MENU_ROW =
  "focus:bg-sidebar-accent focus:text-sidebar-accent-foreground focus:**:text-sidebar-accent-foreground! data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground data-open:**:text-sidebar-accent-foreground! data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground data-popup-open:**:text-sidebar-accent-foreground!";

/**
 * A pill under the title.
 *
 * - A pill that counts assets takes `items`: a menu where each asset can be chosen. It lists every
 *   asset in the portfolio, office parks included.
 * - A pill that counts something to read, like markets, takes `referenceItems`: a popover whose
 *   entries are never selectable.
 * - With neither, it is a plain pill.
 *
 * Both lists open below the pill on the dark menu surface and scroll without a scrollbar.
 */
export type PageHeaderBadge = { label: string } & (
  | {
      /** Every asset in the portfolio, office parks included. */
      items?: (string | PageHeaderOfficePark)[];
      referenceItems?: never;
    }
  | {
      /** Listed when the pill is clicked, but never selectable. */
      referenceItems: string[];
      items?: never;
    }
);

interface PageHeaderDataBase {
  title: string;
  /** Rendered next to the title as "| pageName", in muted text. */
  pageName?: string;
  /** Small caption line above the title. */
  eyebrow?: string;
  /** Line below the title — an address, description, etc. Ignored when `badges` is set. */
  subtitle?: string;
}

export interface PageHeaderDataSimple extends PageHeaderDataBase {
  /** Drops the logo — just the eyebrow, title, and subtitle. */
  type: "simple";
}

export interface PageHeaderDataDefault extends PageHeaderDataBase {
  type: "default";
  /** Pills rendered in place of the subtitle, side by side. A header can have more than one. Each pill's count covers every asset it stands for, office parks included. */
  badges?: PageHeaderBadge[];
  /** Fallback icon shown when logoSrc isn't provided. */
  icon?: LucideIcon;
  /** An actual logo or photo. Falls back to the icon, then a placeholder image icon, when omitted. The logo is hidden when the header's container is narrow. */
  logoSrc?: string;
  /** "circle" shows a circle instead of the default rounded square. The logo is always a fixed square, never stretched to the text height. */
  logoShape?: "circle" | "square";
}

export type PageHeaderData = PageHeaderDataSimple | PageHeaderDataDefault;

export interface PageHeaderProps {
  data: PageHeaderData;
  /** Called with an asset's name when it is selected, including assets inside an office park. Omit to make selecting one a no-op — the menu still opens whenever a badge has `items`. */
  onBadgeItemClick?: (item: string) => void;
}

/**
 * The page title block. The `default` variant adds a logo and badges. Badges replace the subtitle,
 * and the eyebrow is optional.
 */
export function PageHeader({ data, onBadgeItemClick }: PageHeaderProps) {
  const { title, pageName, eyebrow, subtitle } = data;

  if (data.type === "simple") {
    return (
      <div className="flex flex-col gap-1">
        {eyebrow && <p className="eyebrow text-muted-foreground text-xs">{eyebrow}</p>}
        <TitleLine title={title} pageName={pageName} />
        {subtitle && <p className="text-muted-foreground text-sm">{subtitle}</p>}
      </div>
    );
  }

  const { badges, icon: Icon, logoSrc, logoShape = "square" } = data;
  const isSquareLogo = logoShape === "square";

  return (
    // The logo drops out below `@md` of the container (not the viewport), so a narrow side panel gets the same layout as a phone.
    <div className="@container">
      <div className="flex items-stretch gap-4">
        <Avatar
          className={cn(
            "hidden size-20 self-start @md:flex",
            isSquareLogo && "rounded-xl after:rounded-xl",
          )}
        >
          {logoSrc && (
            <AvatarImage src={logoSrc} alt={title} className={cn(isSquareLogo && "rounded-xl")} />
          )}
          <AvatarFallback className={cn("bg-muted", isSquareLogo && "rounded-xl")}>
            {Icon ? (
              <Icon className="text-muted-foreground size-8" />
            ) : (
              <ImageIcon className="text-muted-foreground/50 size-8" />
            )}
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
          {eyebrow && <p className="eyebrow text-muted-foreground text-xs">{eyebrow}</p>}
          <TitleLine title={title} pageName={pageName} />
          {badges && badges.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {badges.map(({ label, items, referenceItems }) =>
                items && items.length > 0 ? (
                  <BadgeMenu
                    key={label}
                    label={label}
                    items={items}
                    onItemClick={onBadgeItemClick}
                  />
                ) : referenceItems && referenceItems.length > 0 ? (
                  <ReferenceBadge key={label} label={label} items={referenceItems} />
                ) : (
                  // badge-ok: header asset pill uses the accent surface
                  <Badge
                    key={label}
                    variant="secondary"
                    className="bg-accent text-primary mt-1 h-6 w-fit px-2.5 text-sm"
                  >
                    {label}
                  </Badge>
                ),
              )}
            </div>
          ) : (
            subtitle && <p className="text-foreground text-sm">{subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
}

interface BadgeMenuProps {
  label: string;
  items: (string | PageHeaderOfficePark)[];
  onItemClick?: (item: string) => void;
}

// Office parks open a flyout beside the menu. On small screens there's no room beside it, so
// choosing one swaps this same menu for its assets, with a back row on top, like the nav.
// `closeOnClick={false}` keeps the menu open for those two rows. The menu renders in a portal,
// so this follows the viewport rather than a container query.
function BadgeMenu({ label, items, onItemClick }: BadgeMenuProps) {
  const m = useMessages(MESSAGES);
  const isMobile = useIsMobile();
  const [park, setPark] = useState<PageHeaderOfficePark | null>(null);

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) setPark(null);
      }}
    >
      <DropdownMenuTrigger
        render={
          // badge-ok: header asset pill uses the accent surface
          <Badge
            variant="secondary"
            // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- `label` is the button's label; the static check can't see Base UI's runtime projection.
            render={<button type="button" />}
            className="bg-accent text-primary hover:bg-accent/80 mt-1 h-6 w-fit cursor-pointer px-2.5 text-sm"
          />
        }
      >
        {label}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        // Always open below the badge; the list scrolls instead of flipping above it.
        collisionAvoidance={{ side: "none" }}
        className={cn(MENU_SURFACE, "no-scrollbar flex w-48 flex-col gap-1")}
      >
        {isMobile && park ? (
          <>
            <DropdownMenuItem
              closeOnClick={false}
              onClick={() => setPark(null)}
              aria-label={`${m("back")}, ${park.name}`}
              className={MENU_ROW}
            >
              <ChevronLeft className="rtl:rotate-180" />
              <span className="truncate font-medium">{park.name}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-sidebar-border" />
            {park.assets.map((asset) => (
              <DropdownMenuItem
                key={asset}
                onClick={() => onItemClick?.(asset)}
                className={MENU_ROW}
              >
                <span className="truncate">{asset}</span>
              </DropdownMenuItem>
            ))}
          </>
        ) : (
          items.map((item) => {
            if (typeof item === "string") {
              return (
                <DropdownMenuItem
                  key={item}
                  onClick={() => onItemClick?.(item)}
                  className={MENU_ROW}
                >
                  <span className="truncate">{item}</span>
                </DropdownMenuItem>
              );
            }
            if (isMobile) {
              return (
                <DropdownMenuItem
                  key={item.name}
                  closeOnClick={false}
                  onClick={() => setPark(item)}
                  className={MENU_ROW}
                >
                  <span className="truncate">{item.name}</span>
                  <ChevronRight className="ms-auto rtl:rotate-180" />
                </DropdownMenuItem>
              );
            }
            return (
              <DropdownMenuSub key={item.name}>
                <DropdownMenuSubTrigger className={MENU_ROW}>
                  <span className="truncate">{item.name}</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent
                  className={cn(MENU_SURFACE, "no-scrollbar flex w-48 flex-col gap-1")}
                >
                  {item.assets.map((asset) => (
                    <DropdownMenuItem
                      key={asset}
                      onClick={() => onItemClick?.(asset)}
                      className={MENU_ROW}
                    >
                      <span className="truncate">{asset}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            );
          })
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ReferenceBadge({ label, items }: { label: string; items: string[] }) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          // badge-ok: header asset pill uses the accent surface
          <Badge
            variant="secondary"
            // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- `label` is the button's label; the static check can't see Base UI's runtime projection.
            render={<button type="button" />}
            className="bg-accent text-primary hover:bg-accent/80 mt-1 h-6 w-fit cursor-pointer px-2.5 text-sm"
          />
        }
      >
        {label}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionAvoidance={{ side: "none" }}
        className={cn(
          MENU_SURFACE,
          "no-scrollbar max-h-(--available-height) w-48 gap-0 overflow-y-auto p-1",
        )}
      >
        <ul className="flex flex-col gap-1">
          {items.map((item) => (
            <li key={item} className="truncate px-1.5 py-1 text-sm">
              {item}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

// An off-screen probe always renders "| pageName" to decide the fit — toggling
// the real, visible pipe in/out while measuring would chase its own tail.
function TitleLine({ title, pageName }: { title: string; pageName?: string }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const probeContainerRef = useRef<HTMLDivElement>(null);
  const probeTitleRef = useRef<HTMLSpanElement>(null);
  const probePageNameRef = useRef<HTMLSpanElement>(null);
  const [onSameLine, setOnSameLine] = useState(true);

  useLayoutEffect(() => {
    if (!pageName) return;

    function measure() {
      if (
        !titleRef.current ||
        !probeContainerRef.current ||
        !probeTitleRef.current ||
        !probePageNameRef.current
      ) {
        return;
      }
      // Size the probe to the real container before reading any rects.
      probeContainerRef.current.style.width = `${titleRef.current.offsetWidth}px`;
      // Compare against title's LAST line, since title can wrap on its own.
      const titleRects = probeTitleRef.current.getClientRects();
      // If the title already needs more than one line (with or without
      // pageName alongside it), drop pageName to its own line — measuring
      // via the probe avoids reading the live h1, which would chase its
      // own tail whenever the nowrap pageName span affects the title's reflow.
      if (titleRects.length > 1) {
        setOnSameLine(false);
        return;
      }
      const lastTitleRect = titleRects[titleRects.length - 1];
      const pageNameRect = probePageNameRef.current.getClientRects()[0];
      if (!lastTitleRect || !pageNameRect) return;
      setOnSameLine(Math.abs(pageNameRect.top - lastTitleRect.top) < 1);
    }

    measure();
    const observer = new ResizeObserver(measure);
    if (titleRef.current) observer.observe(titleRef.current);
    // Also observe the probe's own spans: a web font swapping in after mount
    // can reflow their text without resizing titleRef's own box.
    if (probeTitleRef.current) observer.observe(probeTitleRef.current);
    if (probePageNameRef.current) observer.observe(probePageNameRef.current);
    return () => observer.disconnect();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- `title` isn't read directly, but must stay listed so a text change alone still remeasures.
  }, [pageName, title]);

  return (
    <>
      {pageName && (
        <div ref={probeContainerRef} aria-hidden="true" className="invisible fixed start-0 top-0">
          <h1 className="font-heading text-3xl font-semibold">
            <span ref={probeTitleRef}>{title}</span>
            <span ref={probePageNameRef} className="whitespace-nowrap">
              {" "}
              | {pageName}
            </span>
          </h1>
        </div>
      )}
      <h1 ref={titleRef} className="font-heading text-foreground text-3xl font-semibold">
        {title}
        {pageName && (
          <span
            className={cn(
              "text-muted-foreground font-light",
              // block, not just dropping whitespace-nowrap, so it can't trail the title's last line.
              onSameLine ? "whitespace-nowrap" : "block",
            )}
          >
            {onSameLine ? ` | ${pageName}` : pageName}
          </span>
        )}
      </h1>
    </>
  );
}

function PageHeaderSkeleton() {
  const m = useMessages(MESSAGES);

  return (
    <div className="@container">
      <output aria-busy="true" aria-label={m("loading")} className="flex items-stretch gap-4">
        <Skeleton className="hidden size-20 self-start rounded-xl @md:block" />
        <div className="flex flex-col justify-center gap-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-3.5 w-64" />
        </div>
      </output>
    </div>
  );
}

PageHeader.Skeleton = PageHeaderSkeleton;
