// Synced from reimagined @ 149b3d52 (design-system/src/blocks/page-header.tsx). Edit only to fix imports.
// Modified: the text column is vertically centered beside the logo, so headers without an eyebrow match the other header layout.
// Modified: the eyebrow uses the prototype eyebrow style (uppercase, tracked) to match card eyebrows.
import { defineMessages, useMessages } from "@/components/foundations/vts-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ChevronDown, Image as ImageIcon, type LucideIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("page_header", { loading: "Loading page header" });

interface PageHeaderDataBase {
  title: string;
  /** Rendered next to the title as "| pageName", in muted text. */
  pageName?: string;
  /** Small caption line above the title. */
  eyebrow?: string;
  /** Line below the title — an address, description, etc. Ignored when `badge` is set. */
  subtitle?: string;
}

export interface PageHeaderDataSimple extends PageHeaderDataBase {
  /** Drops the logo — just the eyebrow, title, and subtitle. */
  type: "simple";
}

export interface PageHeaderDataDefault extends PageHeaderDataBase {
  type: "default";
  /** A pill rendered in place of the subtitle — e.g. an asset count for a portfolio. */
  badge?: string;
  /** Listed in a popover when the badge is clicked. Omit to make the badge non-interactive. */
  badgeItems?: string[];
  /** Fallback icon shown when logoSrc isn't provided. */
  icon?: LucideIcon;
  /** An actual logo or photo — falls back to a plain placeholder circle when omitted. */
  logoSrc?: string;
  /** "circle" shows a circle instead of the default rounded square. */
  logoShape?: "circle" | "square";
}

export type PageHeaderData = PageHeaderDataSimple | PageHeaderDataDefault;

export interface PageHeaderProps {
  data: PageHeaderData;
  /** Called when an item is selected. Omit to make selecting one a no-op — the popover itself still opens whenever `badgeItems` is set. */
  onBadgeItemClick?: (item: string) => void;
}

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

  const { badge, badgeItems, icon: Icon, logoSrc, logoShape = "square" } = data;
  const isSquareLogo = logoShape === "square";

  return (
    <div className="flex items-stretch gap-4">
      <Avatar
        className={cn(
          "w-20",
          // Square stretches with the text column, capped at 3 title lines; circle stays fixed (stretching would skew it into an oval).
          isSquareLogo
            ? "h-auto max-h-[108px] self-stretch rounded-xl after:rounded-xl"
            : "h-20 self-start",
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
        {badge ? (
          badgeItems && badgeItems.length > 0 ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  // badge-ok: header asset pill uses the accent surface
                  <Badge
                    variant="secondary"
                    // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- `badge` is the button's label; the static check can't see Base UI's runtime projection.
                    render={<button type="button" />}
                    className="bg-accent text-primary hover:bg-accent/80 mt-1 h-6 w-fit cursor-pointer px-2.5 text-sm"
                  />
                }
              >
                {badge}
                <ChevronDown data-icon="inline-end" data-testid="badge-chevron" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {badgeItems.map((item) => (
                  <DropdownMenuItem key={item} onClick={() => onBadgeItemClick?.(item)}>
                    <span className="truncate">{item}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            // badge-ok: header asset pill uses the accent surface
            <Badge
              variant="secondary"
              className="bg-accent text-primary mt-1 h-6 w-fit px-2.5 text-sm"
            >
              {badge}
            </Badge>
          )
        ) : (
          subtitle && <p className="text-foreground text-sm">{subtitle}</p>
        )}
      </div>
    </div>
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
    <output aria-busy="true" aria-label={m("loading")} className="flex items-stretch gap-4">
      <Skeleton className="h-auto w-20 self-stretch rounded-xl" />
      <div className="flex flex-col justify-center gap-2">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-3.5 w-64" />
      </div>
    </output>
  );
}

PageHeader.Skeleton = PageHeaderSkeleton;
