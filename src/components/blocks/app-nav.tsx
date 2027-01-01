// Synced from reimagined @ 6cb94c6e (design-system/src/blocks/app-nav.tsx). Edit only to fix imports.
// Local change: a group opens when its own page is active, sub-items take an optional icon, and an open group stays visible as icons in the collapsed rail.
import { defineMessages, useMessages, VtsLink } from "@/components/foundations/vts-provider";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { ChevronRightIcon } from "lucide-react";
import { useState, type FocusEvent, type PointerEvent, type ReactNode } from "react";

// Fixed UI copy; the app translates it through VtsProvider.
const MESSAGES = defineMessages("app_nav", {
  nav: "Main navigation",
  loading: "Loading navigation",
  toggle_group: "Toggle {{label}}",
});

// Inactive items are muted so the active one stands out.
const INACTIVE = "text-sidebar-foreground/70 hover:text-sidebar-foreground";
const ACCENT =
  "text-sidebar-primary hover:text-sidebar-primary data-active:text-sidebar-primary [&_svg]:text-sidebar-primary";
// Footer items are smaller, so their icons shrink to match.
const SMALL_ICON = "[&_svg]:size-3.5";

/** Whether any text inside the item is cut off by an ellipsis. */
function hasTruncatedText(item: HTMLElement) {
  return [...item.querySelectorAll("span")].some((text) => text.scrollWidth > text.clientWidth);
}

export interface AppNavLink {
  id: string;
  label: string;
  /** Route path. The item renders as a link, so cmd-click opens a new tab. */
  href?: string;
  /** Sub-item icon, shown beside the label and on its own in the collapsed rail. */
  icon?: ReactNode;
}

export interface AppNavItem extends AppNavLink {
  icon: ReactNode;
  /**
   * Sub-pages. Without an `href` the item expands instead of navigating. With one, the row
   * navigates and opens the group, and a chevron button toggles the group without navigating.
   */
  items?: AppNavLink[];
  /** Brand colour, reserved for Ask VTS. */
  accent?: boolean;
  /** Items shown in a dropdown popover instead of inline sub-nav. */
  dropdownItems?: AppNavLink[];
  /** Secondary line rendered below the label, e.g. a job title. */
  description?: string;
}

export interface AppNavSection {
  label: string;
  items: AppNavItem[];
}

export interface AppNavData {
  items: AppNavItem[];
  /** Links for the current section, e.g. a record's sub-pages, under the main items. */
  section?: AppNavSection;
  /** Pinned to the bottom, e.g. activity, reminders and profile. */
  footer?: AppNavItem[];
}

export interface AppNavProps {
  data: AppNavData;
  /** The item or sub-item for the current route. */
  activeId?: string;
  /** Called with the id of an item that has no `href`. */
  onNavigate?: (id: string) => void;
}

/**
 * Left navigation. Render it in `AppShell`'s `nav` slot, which provides the
 * sidebar it lays itself out in. Items with an `href` are links; the rest
 * emit their id through `onNavigate`.
 */
export function AppNav({ data, activeId, onNavigate }: AppNavProps) {
  const m = useMessages(MESSAGES);
  const { isMobile, setOpenMobile, state, setOpen } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  // The id of the item the pointer or focus is on, if its label is cut off.
  const [truncatedId, setTruncatedId] = useState<string>();
  // The tooltip shows the full label when the rail is collapsed (the label is
  // hidden there) or when an expanded item's label is truncated. Truncation is
  // measured on pointer enter and focus, so it follows resizes and nav toggles.
  function tooltipFor(id: string, content: ReactNode) {
    const measure = (event: PointerEvent<HTMLElement> | FocusEvent<HTMLElement>) =>
      setTruncatedId(hasTruncatedText(event.currentTarget) ? id : undefined);
    return {
      tooltip: { children: content, hidden: isMobile || (!collapsed && truncatedId !== id) },
      onPointerEnter: measure,
      onFocus: measure,
    };
  }
  const groups = [...data.items, ...(data.section?.items ?? []), ...(data.footer ?? [])];
  const parentOf = (id: string | undefined) =>
    groups.find((item) => item.items?.some((link) => link.id === id));
  // The group to show open for a route: the group the page belongs to, or the group's own page.
  const groupOf = (id: string | undefined) =>
    parentOf(id) ?? groups.find((item) => item.id === id && item.items?.length);
  const [expanded, setExpanded] = useState(() => {
    const parent = groupOf(activeId);
    return new Set(parent ? [parent.id] : []);
  });
  // Also tracks the group itself, so a group that appears while its page is active (a prototype
  // setting turning a section on) opens too.
  const routeKey = `${activeId ?? ""}:${groupOf(activeId)?.id ?? ""}`;
  const [expandedFor, setExpandedFor] = useState(routeKey);

  // When the route moves to another sub-page (back button, in-page link),
  // open its group too.
  if (routeKey !== expandedFor) {
    setExpandedFor(routeKey);
    const parent = groupOf(activeId);
    if (parent && !expanded.has(parent.id)) setExpanded(new Set(expanded).add(parent.id));
  }

  function navigate({ id, href }: AppNavLink) {
    // Selecting a sub-page opens its group and leaves other expanded groups
    // as they are.
    const parent = parentOf(id);
    if (parent) setItemExpanded(parent.id, true);
    if (!href) onNavigate?.(id);
    if (isMobile) setOpenMobile(false);
  }

  function setItemExpanded(id: string, open: boolean) {
    setExpanded((current) => {
      const next = new Set(current);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function renderItem(item: AppNavItem, size: "default" | "sm" = "default") {
    const iconClass = size === "sm" ? SMALL_ICON : undefined;

    if (item.items?.length) {
      const open = expanded.has(item.id);
      const containsActive = item.items.some((link) => link.id === activeId);

      const chevron = (
        <ChevronRightIcon
          className={cn(
            "ms-auto opacity-60 transition-transform rtl:rotate-180",
            open && "rotate-90 rtl:rotate-90",
          )}
        />
      );

      return (
        <Collapsible
          key={item.id}
          open={open}
          onOpenChange={(next) => {
            // From the icon rail, expand the nav so the sub-pages can show.
            if (collapsed) setOpen(true);
            setItemExpanded(item.id, collapsed || next);
          }}
          render={<SidebarMenuItem />}
        >
          {item.href ? (
            <>
              <SidebarMenuButton
                size={size}
                {...tooltipFor(item.id, item.label)}
                isActive={item.id === activeId || (containsActive && !open)}
                aria-current={item.id === activeId ? "page" : undefined}
                render={<VtsLink href={item.href} />}
                className={cn(
                  !(item.id === activeId || (containsActive && !open)) && INACTIVE,
                  "pe-7",
                  iconClass,
                )}
                onClick={() => {
                  // Navigating also opens the group, and closes any other open one.
                  if (collapsed) setOpen(true);
                  setExpanded(new Set([item.id]));
                  navigate(item);
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </SidebarMenuButton>
              <CollapsibleTrigger
                render={<SidebarMenuAction aria-label={m("toggle_group", { label: item.label })} />}
              >
                {chevron}
              </CollapsibleTrigger>
            </>
          ) : (
            <CollapsibleTrigger
              render={
                <SidebarMenuButton
                  size={size}
                  {...tooltipFor(item.id, item.label)}
                  isActive={containsActive && !open}
                  className={cn(!(containsActive && !open) && INACTIVE, iconClass)}
                />
              }
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
              {chevron}
            </CollapsibleTrigger>
          )}
          <CollapsibleContent>
            <SidebarMenuSub className="me-0 border-s-0 pe-0">
              {item.items.map((link) => (
                <SidebarMenuSubItem key={link.id}>
                  <SidebarMenuSubButton
                    render={(props) =>
                      link.href ? (
                        <VtsLink {...props} href={link.href} />
                      ) : (
                        <button
                          type="button"
                          {...props}
                          className={cn(props.className, "w-full")}
                        />
                      )
                    }
                    {...tooltipFor(link.id, link.label)}
                    isActive={link.id === activeId}
                    className={cn(link.id !== activeId && INACTIVE)}
                    aria-current={link.id === activeId ? "page" : undefined}
                    onClick={() => navigate(link)}
                  >
                    {link.icon}
                    <span>{link.label}</span>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              ))}
            </SidebarMenuSub>
          </CollapsibleContent>
        </Collapsible>
      );
    }

    if (item.dropdownItems?.length) {
      return (
        <SidebarMenuItem key={item.id}>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <SidebarMenuButton
                  size={size}
                  {...tooltipFor(
                    item.id,
                    item.description ? (
                      <div className="flex flex-col">
                        <span>{item.label}</span>
                        <span className="opacity-70">{item.description}</span>
                      </div>
                    ) : (
                      item.label
                    ),
                  )}
                  className={cn(
                    item.id !== activeId && INACTIVE,
                    iconClass,
                    "h-auto items-start py-1.5",
                  )}
                />
              }
            >
              {item.icon}
              <div className="flex min-w-0 flex-col leading-tight">
                <span className="truncate">{item.label}</span>
                {item.description && (
                  <span className="text-sidebar-foreground/50 truncate text-xs">
                    {item.description}
                  </span>
                )}
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="end" className="w-48">
              {item.dropdownItems.map((link) => (
                <DropdownMenuItem
                  key={link.id}
                  render={link.href ? <VtsLink href={link.href} /> : undefined}
                  onClick={() => navigate(link)}
                >
                  {link.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      );
    }

    return (
      <SidebarMenuItem key={item.id}>
        <SidebarMenuButton
          size={size}
          isActive={item.id === activeId}
          aria-current={item.id === activeId ? "page" : undefined}
          {...tooltipFor(item.id, item.label)}
          render={item.href ? <VtsLink href={item.href} /> : undefined}
          className={cn(item.accent ? ACCENT : item.id !== activeId && INACTIVE, iconClass)}
          onClick={() => navigate(item)}
        >
          {item.icon}
          <span className={cn(item.accent && "font-medium")}>{item.label}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  return (
    <nav aria-label={m("nav")} className="flex min-h-0 flex-1 flex-col">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>{data.items.map((item) => renderItem(item))}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {data.section?.items.length ? (
          <SidebarGroup>
            <SidebarGroupLabel>{data.section.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{data.section.items.map((item) => renderItem(item))}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
      </SidebarContent>

      {data.footer?.length ? (
        <SidebarFooter>
          {/* Edge to edge on mobile, where the footer pads its content by `p-2`. `Separator` sets
              `data-horizontal:w-full`, so the width needs the same variant to stretch. */}
          <SidebarSeparator className={cn("mx-0", isMobile && "-mx-2 data-horizontal:w-auto")} />
          <SidebarMenu className="gap-0.5">
            {data.footer.map((item) => renderItem(item, "sm"))}
          </SidebarMenu>
        </SidebarFooter>
      ) : null}
    </nav>
  );
}

function AppNavSkeleton() {
  const m = useMessages(MESSAGES);

  return (
    <nav aria-busy="true" aria-label={m("loading")} className="flex min-h-0 flex-1 flex-col">
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            {[1, 2, 3, 4, 5].map((row) => (
              <SidebarMenuItem key={row}>
                <SidebarMenuSkeleton showIcon />
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
    </nav>
  );
}

AppNav.Skeleton = AppNavSkeleton;
