// Single source of truth for how each Badge variant is used in the prototype.
// The showcase renders this, `npm run lint` (scripts/check-badges.mjs) enforces it, and the
// `satisfies Record<BadgeVariant, ...>` below fails `tsc` if a variant is added without a guide entry.
// Badge itself (components/ui/badge.tsx) is synced from the reimagined design system and is not edited here.
import type { VariantProps } from "class-variance-authority"
import type { badgeVariants } from "@/components/ui/badge"

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>

export type BadgeRole = "status" | "category" | "label" | "count" | "emphasis" | "unused"

export type BadgeGuideEntry = {
  role: BadgeRole
  /** One line: what this variant means. */
  summary: string
  /** Concrete cases in this prototype, and the best use going forward. */
  useFor: string[]
  /** What to reach for instead. */
  avoid: string
  /** Sample labels for the showcase. */
  examples: string[]
  /** true = the guard fails if this variant is used on a Badge. */
  banned?: boolean
}

export const BADGE_ROLES: Record<BadgeRole, { title: string; blurb: string }> = {
  status: { title: "Status", blurb: "The state of a thing. Color carries the meaning, so pick by meaning and never by taste." },
  category: { title: "Category", blurb: "Tells kinds apart with a hue when no state is implied (document type, right type, date type)." },
  label: { title: "Label", blurb: "Plain descriptors with no state: stage, type, attribute, product flag." },
  count: { title: "Count", blurb: "A number beside a tab, toggle or heading." },
  emphasis: { title: "Emphasis", blurb: "Solid fills that demand attention." },
  unused: { title: "Not for badges", blurb: "Valid in the base component but never used on a badge here." },
}

export const BADGE_GUIDE = {
  success: {
    role: "status",
    summary: "Live, healthy, complete.",
    useFor: ["Lease in place", "Channel live", "Task completed", "Agent active", "Executed", "Upcoming date beyond a year"],
    avoid: "Do not use for merely positive copy such as a count of good things. Use secondary.",
    examples: ["In place", "Live", "Active"],
  },
  info: {
    role: "status",
    summary: "In progress, current, or new.",
    useFor: ["Task submitted or in progress", "Committed lease", "Current round or period", "Beta", "Time left over 12 months on a renewal"],
    avoid: "Not for 'not started' (use neutral) and not for plain stages (use secondary).",
    examples: ["In progress", "Current", "Beta"],
  },
  warning: {
    role: "status",
    summary: "Needs attention soon, but not broken.",
    useFor: ["Needs review", "Stalled", "Required", "Onboarding", "Expiring within a year", "Question to client"],
    avoid: "If it is already overdue, failed or blocking, use destructive.",
    examples: ["Needs review", "Stalled", "Required"],
  },
  destructive: {
    role: "status",
    summary: "Overdue, at risk, blocking or failed.",
    useFor: ["At risk", "Your approval is blocking", "No lease linked", "Time left under 6 months", "Attention counts (pending items)"],
    avoid: "Do not use for neutral emphasis or for a destructive action label. Over a photo use destructive-solid.",
    examples: ["At risk", "Blocking", "3"],
  },
  neutral: {
    role: "status",
    summary: "Inactive, past, dead or not started.",
    useFor: ["Expired lease", "Dead deal", "Past date", "Later", "Not started", "Do not process", "Inactive channel"],
    avoid: "Not a generic gray tag. Descriptors and attributes use outline. Counts use secondary.",
    examples: ["Expired", "Dead", "Not started"],
  },
  faded: {
    role: "status",
    summary: "Archived or de-emphasized state, quieter than neutral.",
    useFor: ["Archived records", "Superseded versions"],
    avoid: "Not for counts. Currently unused; prefer neutral unless the row is explicitly archived.",
    examples: ["Archived"],
  },
  declined: {
    role: "category",
    summary: "Purple category hue (also the declined state).",
    useFor: ["Option type", "Floor plan document", "ROFO right", "Appraisal round"],
    avoid: "Do not use for a declined or rejected outcome unless the copy says so; for failures use destructive.",
    examples: ["Option", "ROFO", "Floor plan"],
  },
  fuchsia: {
    role: "category",
    summary: "Pink category hue.",
    useFor: ["Notice date type", "ROFR right", "New deal type"],
    avoid: "Category only. It never means a state. Keep one hue per category value everywhere it appears.",
    examples: ["Notice", "ROFR", "New"],
  },
  secondary: {
    role: "label",
    summary: "The default quiet chip: stage, count, draft or preview marker.",
    useFor: ["Deal stage (Proposal, LOI, Lease out)", "Tab and toggle counts", "Step numbers", "Draft", "Preview", "Coming soon", "Yes"],
    avoid: "If the chip describes a state with a meaning, use a status tone instead.",
    examples: ["Proposal", "12", "Draft"],
  },
  outline: {
    role: "label",
    summary: "A descriptor or attribute with no state.",
    useFor: ["Space type (Listed, Sublease)", "Scope (Tenant, Building)", "Removable tags", "Must-haves", "Due labels", "Role"],
    avoid: "Not for stage (secondary) and not for anything that carries status.",
    examples: ["Sublease", "Tenant", "Must-have"],
  },
  default: {
    role: "emphasis",
    summary: "Solid primary fill for the one thing that must stand out.",
    useFor: ["A single highlighted marker in a dense view"],
    avoid: "Do not use for status. Currently unused; confirm with design before introducing.",
    examples: ["Featured"],
  },
  "destructive-solid": {
    role: "emphasis",
    summary: "Destructive meaning with a solid fill for legibility over imagery.",
    useFor: ["Alert pill on a portfolio asset photo", "Encumbrances count on the deal profile tab"],
    avoid: "On flat surfaces use destructive.",
    examples: ["2 alerts"],
  },
  ghost: {
    role: "unused",
    summary: "Hover-only background; reads as a button, not a badge.",
    useFor: [],
    avoid: "Use neutral for a quiet state or outline for a descriptor.",
    examples: [],
    banned: true,
  },
  link: {
    role: "unused",
    summary: "Underlined text link style.",
    useFor: [],
    avoid: "Use a Button with variant link.",
    examples: [],
    banned: true,
  },
} as const satisfies Record<BadgeVariant, BadgeGuideEntry>

/** Size is a separate axis from variant (shadcn cva `size`). Never set h-, px- or text- classes on a Badge. */
export const BADGE_SIZES = {
  default: { spec: "h-5 px-2 text-xs", useFor: "Table cells, headers, most labels" },
  sm: { spec: "h-4 px-1.5 text-xxs", useFor: "Dense spots: tab counts, stage chips inside cards, Draft and Beta flags, overlay counts" },
  lg: { spec: "h-6 px-2.5 text-sm", useFor: "Prominent pills beside page titles or large counts" },
  icon: { spec: "size-4 p-0 text-xxs", useFor: "Single digit round counts on filter chips and menus" },
} as const
