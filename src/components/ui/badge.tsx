// Synced from reimagined @ 99ae65e7 (design-system/src/ui/badge.tsx, PR #54883).
// Source: shadcn/ui "badge" (base-nova), added 2026-10-26. Modified (in reimagined): status tone variants (success, info, warning, declined, neutral, faded), destructive text uses the destructive-text token.
// Prototype only, pending upstream: fuchsia and destructive-solid variants, and a size variant (default, sm, lg, icon). Usage guide: src/lib/badge-guide.ts.
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "group/badge inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent py-0.5 font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary: "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        success: "bg-success/10 text-success-text [a]:hover:bg-success/20",
        info: "bg-primary/10 text-primary [a]:hover:bg-primary/20",
        warning: "bg-warning/10 text-warning-text [a]:hover:bg-warning/20",
        declined: "bg-declined/10 text-declined-text [a]:hover:bg-declined/20",
        fuchsia: "bg-fuchsia/10 text-fuchsia-text [a]:hover:bg-fuchsia/20",
        neutral: "bg-muted text-muted-foreground [a]:hover:bg-muted/70",
        faded: "bg-muted/60 text-muted-foreground/60 [a]:hover:bg-muted/80",
        destructive:
          "bg-destructive/10 text-destructive-text focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/20",
        "destructive-solid":
          "bg-destructive text-white focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/90",
        outline: "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
        ghost: "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-5 px-2 text-xs",
        sm: "h-4 px-1.5 text-xxs",
        lg: "h-6 px-2.5 text-sm",
        icon: "size-4 p-0 text-xxs leading-none",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

/** The variants that name a status or a category color. Pick by meaning: success = live or good, info = in progress, warning = needs attention, destructive = overdue, at risk or failed (destructive-solid is the same meaning with a solid fill, for use over photos), neutral = inactive, faded = archived. */
export type BadgeTone = Exclude<NonNullable<VariantProps<typeof badgeVariants>["variant"]>, "default" | "secondary" | "outline" | "ghost" | "link">

function Badge({
  className,
  variant = "default",
  size = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant, size }), className),
      },
      props,
    ),
    render,
    state: {
      slot: "badge",
      variant,
      size,
    },
  });
}

export { Badge, badgeVariants };
