import React, { useState, useEffect, forwardRef, useImperativeHandle } from "react"
import { Slider } from "@/components/ui/slider"
import { FLOORS_BY_ASSET as _FLOORS_BY_ASSET_EXT } from "@/lib/floors-by-asset"
import { DEALS } from "@/components/deals-page"
import { Settings2Icon, DownloadIcon, ChevronDownIcon, ConstructionIcon, HandshakeIcon, FileCheckIcon, CheckIcon } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { KpiBar } from "@/components/kpi-bar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { downloadCsv } from "@/lib/export-csv"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { cn } from "@/lib/utils"
import { FilterBar, toggleFilterValue, clearFilterKey, type FilterDef, FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { AgentBtn } from "@/components/agent-btn"
import { SpaceFlyout } from "@/components/space-flyout"
import { ClearingPanel, clearablesFor, openItems, spaceScope, useClearing } from "@/components/encumbrance-clearing"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { SpaceHoverBody } from "@/components/space-hover"
import { TenantMark } from "@/components/tenant-mark"
import { rentStepFor, rentStepLabel } from "@/lib/rent-steps"
import { ASSETS } from "@/App"

// Expiration bucket colors — semantic, intentionally not theme tokens
// vacant/available use theme-aware values; year buckets are fixed semantic colors
export const COLORS: Record<string, { bg: string; text: string; dashed?: boolean; darkBg?: string }> = {
  vacant:    { bg: "oklch(0.26 0.006 258)", text: "oklch(0.72 0.018 278)" },
  m2m:       { bg: "oklch(0.55 0.10 15)",  text: "#fff" }, // red — most urgent
  "2026":    { bg: "oklch(0.57 0.10 45)",  text: "#fff" }, // orange
  "2027":    { bg: "oklch(0.57 0.10 75)",  text: "#fff" }, // amber
  "2028":    { bg: "oklch(0.57 0.10 140)", text: "#fff" }, // yellow-green
  "2029":    { bg: "oklch(0.57 0.10 185)", text: "#fff" }, // teal
  "2030":    { bg: "oklch(0.55 0.10 250)", text: "#fff" }, // blue — safest
  available: { bg: "transparent", text: "oklch(0.60 0.02 258)", dashed: true },
}

// Perceptually distinct colors — spread across hue wheel, consistent chroma/lightness
const TENANT_PALETTE: { bg: string; text: string }[] = [
  { bg: "oklch(0.55 0.10 250)",  text: "#fff" }, // blue
  { bg: "oklch(0.57 0.09 145)",  text: "#fff" }, // green
  { bg: "oklch(0.57 0.11 30)",   text: "#fff" }, // orange
  { bg: "oklch(0.55 0.10 310)",  text: "#fff" }, // purple
  { bg: "oklch(0.57 0.09 195)",  text: "#fff" }, // teal
  { bg: "oklch(0.57 0.11 65)",   text: "#fff" }, // amber
  { bg: "oklch(0.55 0.10 0)",    text: "#fff" }, // red
  { bg: "oklch(0.57 0.09 270)",  text: "#fff" }, // indigo
  { bg: "oklch(0.57 0.09 165)",  text: "#fff" }, // cyan-green
  { bg: "oklch(0.55 0.10 340)",  text: "#fff" }, // pink
]

export function getTenantColor(tenant: string, allTenants: string[]): { bg: string; text: string } {
  const idx = allTenants.indexOf(tenant)
  return TENANT_PALETTE[idx % TENANT_PALETTE.length]
}

export type ExpBucket = keyof typeof COLORS

type OptionDetail = {
  description: string
  fields: { label: string; value: string }[]
  legalSnippet: string
}

export const OPTION_DETAILS: Record<string, OptionDetail> = {
  "Renewal Option": {
    description: "Tenant's right to extend the lease for one additional term.",
    fields: [
      { label: "Renewal Term",     value: "5 years" },
      { label: "Rent Basis",       value: "Fair Market Rent" },
      { label: "Notice Required",  value: "12 months prior to expiration" },
      { label: "Notice Deadline",  value: "Dec 31, 2031" },
      { label: "Conditions",       value: "Tenant not in default" },
    ],
    legalSnippet: "Provided Tenant is not in default, Tenant shall have the option to renew this Lease for one (1) additional term of five (5) years upon written notice delivered no later than twelve (12) months prior to the expiration of the initial term, at Fair Market Rent as determined herein.",
  },
  "Expansion Option": {
    description: "Right to lease additional contiguous space in the Building.",
    fields: [
      { label: "Expansion Space",  value: "~4,500 rentable sf" },
      { label: "Location",         value: "Adjacent / Contiguous" },
      { label: "Rent Basis",       value: "Prevailing market rent" },
      { label: "Notice Required",  value: "60 days prior written notice" },
      { label: "Exercise Window",  value: "One-time right" },
    ],
    legalSnippet: "Tenant shall have a one-time option to expand the Premises to include the adjacent space of approximately 4,500 rentable square feet ('Expansion Space'), exercisable upon sixty (60) days prior written notice, at the then-prevailing market rent for comparable space in the Building.",
  },
  "Termination Option": {
    description: "Right to terminate the lease before its natural expiration.",
    fields: [
      { label: "Effective Date",   value: "End of month 60 of term" },
      { label: "Termination Date", value: "Dec 31, 2027" },
      { label: "Notice Deadline",  value: "Dec 31, 2026" },
      { label: "Notice Required",  value: "12 months prior written notice" },
      { label: "Termination Fee",  value: "6 months Base Rent + unamortized TI" },
    ],
    legalSnippet: "Tenant may terminate this Lease effective as of the last day of the sixtieth (60th) full calendar month by delivering written notice no later than twelve (12) months prior to such date, together with a termination fee equal to six (6) months of then-current Base Rent plus unamortized tenant improvement costs.",
  },
  "ROFO": {
    description: "Right of first offer before Landlord markets available space.",
    fields: [
      { label: "Trigger",          value: "Prior to marketing Available Space" },
      { label: "Response Period",  value: "10 business days from ROFO Notice" },
      { label: "Rent Basis",       value: "Terms specified in ROFO Notice" },
      { label: "Waiver",           value: "Failure to respond = automatic waiver" },
      { label: "Scope",            value: "Any Available Space in Building" },
    ],
    legalSnippet: "Landlord shall provide Tenant with written notice ('ROFO Notice') prior to marketing any Available Space for lease. Tenant shall have ten (10) business days from receipt to exercise its right to lease the Available Space at the terms specified therein. Failure to respond shall be deemed a waiver of Tenant's rights with respect to such space.",
  },
  "ROFR": {
    description: "Right of first refusal to match any bona fide third-party offer.",
    fields: [
      { label: "Trigger",          value: "Bona fide third-party written offer" },
      { label: "Response Period",  value: "5 business days from receipt" },
      { label: "Match Terms",      value: "Same terms and conditions as offer" },
      { label: "Scope",            value: "Any Available Space in Building" },
      { label: "Delivery",         value: "Copy of offer delivered to Tenant" },
    ],
    legalSnippet: "In the event Landlord receives a bona fide written offer from a third party to lease any Available Space, Landlord shall deliver a copy of such offer to Tenant. Tenant shall have five (5) business days to elect to lease such space on the same terms and conditions as the third-party offer by delivering written notice to Landlord.",
  },
}

export type Space = {
  suite: string
  sf: number
  tenant?: string
  dba?: string
  standardizedTenant?: string
  baseRent?: number
  grossRent?: number
  inPlaceRent?: number
  lcd?: string
  lxd?: string
  expBucket: ExpBucket
  deals?: number
  dealNote?: string
  industry?: string
  leaseOptions?: string[]
  listed?: boolean
  sublease?: boolean
  daysListed?: number
  daysVacant?: number
  committedLease?: boolean
  committedTenant?: string
  committedLcd?: string
  committedLxd?: string
  committedExpBucket?: ExpBucket
  executedDeal?: boolean
  internalNote?: string
  encumbrances?: {
    tenant: string
    suite: string
    optionType: string
    priority: number
    details: { label: string; value: string }[]
  }[]
}

export type Floor = { number: number; totalSf: number; spaces: Space[] }

export const floors: Floor[] = [
  {
    number: 15, totalSf: 18000,
    spaces: [{ suite: "1500", sf: 18000, expBucket: "vacant", listed: true, daysListed: 47, daysVacant: 62,
      encumbrances: [
        { tenant: "Blackstone Group", suite: "1300", optionType: "Expansion Option", priority: 1,
          details: [{ label: "Trigger", value: "Landlord offers space to market" }, { label: "Response Period", value: "60 days written notice" }, { label: "Priority", value: "1st right" }, { label: "Rent Basis", value: "Prevailing market rent" }] },
      ],
    }],
  },
  {
    number: 14, totalSf: 18000,
    spaces: [
      { suite: "1400", sf: 10000, tenant: "Blackstone Group", dba: "BX Real Estate", standardizedTenant: "Blackstone Inc.", baseRent: 102.50, grossRent: 118.75, inPlaceRent: 102.50, lcd: "07/01/20", lxd: "06/30/30", expBucket: "2030", industry: "Financial Services", leaseOptions: ["Renewal Option", "ROFO"] },
      { suite: "1410", sf: 8000, expBucket: "available", deals: 1, listed: true, daysListed: 112, daysVacant: 145, internalNote: "Under offer — do not market" },
    ],
  },
  {
    number: 13, totalSf: 18000,
    spaces: [{ suite: "1300", sf: 18000, tenant: "Blackstone Group", dba: "BX Real Estate", standardizedTenant: "Blackstone Inc.", baseRent: 102.50, grossRent: 118.75, inPlaceRent: 102.50, lcd: "07/01/20", lxd: "06/30/30", expBucket: "2030", industry: "Financial Services", leaseOptions: ["Renewal Option", "Expansion Option", "ROFO"] }],
  },
  {
    number: 12, totalSf: 18000,
    spaces: [{ suite: "1200", sf: 18000, tenant: "Vantage Point Capital", standardizedTenant: "Vantage Point Capital LP", baseRent: 98.35, grossRent: 113.20, inPlaceRent: 98.35, lcd: "01/01/23", lxd: "12/31/29", expBucket: "2029", industry: "Financial Services", leaseOptions: ["Renewal Option"], executedDeal: true }],
  },
  {
    number: 11, totalSf: 18000,
    spaces: [{ suite: "1100", sf: 18000, tenant: "Amazon MGM Studios", dba: "Amazon Studios", standardizedTenant: "Amazon.com Inc.", baseRent: 89.12, grossRent: 103.40, inPlaceRent: 89.12, lcd: "10/01/22", lxd: "09/30/29", expBucket: "2029", industry: "Media & Entertainment", leaseOptions: ["Renewal Option", "Expansion Option"],
      encumbrances: [
        { tenant: "Blackstone Group", suite: "1300", optionType: "Expansion Option", priority: 1,
          details: [{ label: "Trigger", value: "Space becomes available" }, { label: "Response Period", value: "60 days written notice" }, { label: "Priority", value: "1st right — senior claim" }, { label: "Rent Basis", value: "Prevailing market rent" }] },
      ],
    }],
  },
  {
    number: 10, totalSf: 18000,
    spaces: [{ suite: "1000", sf: 18000, tenant: "Amazon MGM Studios", dba: "Amazon Studios", standardizedTenant: "Amazon.com Inc.", baseRent: 89.12, grossRent: 103.40, inPlaceRent: 89.12, lcd: "10/01/20", lxd: "09/30/30", expBucket: "2030", industry: "Media & Entertainment" }],
  },
  {
    number: 9, totalSf: 20000,
    spaces: [{ suite: "0900", sf: 20000, expBucket: "vacant", deals: 1, dealNote: "Amazon MGM Studios | LCD 01/01/27", committedLease: true, committedTenant: "Amazon MGM Studios", committedLcd: "01/01/27", committedLxd: "12/31/30", committedExpBucket: "2030", listed: true, daysListed: 28, daysVacant: 90, internalNote: "Preferred deal in LOI stage",
      encumbrances: [
        { tenant: "Sullivan & Cromwell", suite: "0700", optionType: "ROFR", priority: 1,
          details: [{ label: "Trigger", value: "Bona fide third-party offer received" }, { label: "Response Period", value: "5 business days" }, { label: "Priority", value: "1st right" }, { label: "Match Terms", value: "Same as third-party offer" }, { label: "Notice Date", value: "Must notify by Dec 1, 2026" }] },
        { tenant: "Arthur & Brennan LLP", suite: "0400", optionType: "ROFO", priority: 2,
          details: [{ label: "Trigger", value: "Prior to marketing to market" }, { label: "Response Period", value: "10 business days" }, { label: "Priority", value: "2nd right — subordinate to Sullivan ROFR" }, { label: "Rent Basis", value: "As specified in ROFO Notice" }] },
        { tenant: "Amazon MGM Studios", suite: "1100", optionType: "Expansion Option", priority: 3,
          details: [{ label: "Trigger", value: "Space becomes available for lease" }, { label: "Response Period", value: "15 business days" }, { label: "Priority", value: "3rd right — subordinate to Sullivan ROFR and Arthur ROFO" }, { label: "Rent Basis", value: "Prevailing market rent" }, { label: "Notice Deadline", value: "Sep 30, 2029" }] },
      ],
    }],
  },
  {
    number: 8, totalSf: 20000,
    spaces: [{ suite: "0800", sf: 20000, tenant: "Sullivan & Cromwell", standardizedTenant: "Sullivan & Cromwell LLP", baseRent: 93.14, grossRent: 107.60, inPlaceRent: 93.14, lcd: "05/01/19", lxd: "04/30/29", expBucket: "2029", industry: "Legal", leaseOptions: ["Renewal Option", "Termination Option"],
      encumbrances: [
        { tenant: "Pacific Wealth Mngt.", suite: "0500", optionType: "ROFO", priority: 1,
          details: [{ label: "Trigger", value: "Sullivan & Cromwell vacates or markets" }, { label: "Response Period", value: "10 business days" }, { label: "Priority", value: "1st right" }, { label: "Rent Basis", value: "As specified in ROFO Notice" }, { label: "Notice Deadline", value: "Apr 30, 2029" }] },
      ],
    }],
  },
  {
    number: 7, totalSf: 20000,
    spaces: [{ suite: "0700", sf: 20000, tenant: "Sullivan & Cromwell", standardizedTenant: "Sullivan & Cromwell LLP", baseRent: 93.14, grossRent: 107.60, inPlaceRent: 93.14, lcd: "05/01/19", lxd: "04/30/29", expBucket: "2029", industry: "Legal", deals: 1, leaseOptions: ["Renewal Option", "ROFR"], executedDeal: true }],
  },
  {
    number: 6, totalSf: 20000,
    spaces: [
      { suite: "0600", sf: 6500, expBucket: "available", deals: 1, listed: true, daysListed: 210, daysVacant: 210 },
      { suite: "0620", sf: 5500, expBucket: "available", deals: 2, listed: true, sublease: true, daysListed: 180, daysVacant: 195, internalNote: "Sublease — Tenant marketing directly" },
      { suite: "0640", sf: 8000, expBucket: "available", deals: 1, listed: false, daysVacant: 310 },
    ],
  },
  {
    number: 5, totalSf: 20000,
    spaces: [{ suite: "0500", sf: 20000, tenant: "Pacific Wealth Mngt.", standardizedTenant: "Pacific Wealth Management LLC", baseRent: 89.60, grossRent: 104.10, inPlaceRent: 89.60, lcd: "12/01/21", lxd: "11/30/28", expBucket: "2028", industry: "Financial Services", leaseOptions: ["Renewal Option", "ROFO"],
      encumbrances: [
        { tenant: "Meridian Health Partners", suite: "0300", optionType: "Expansion Option", priority: 1,
          details: [{ label: "Trigger", value: "Pacific Wealth vacates or gives back space" }, { label: "Response Period", value: "60 days written notice" }, { label: "Priority", value: "1st right" }, { label: "Rent Basis", value: "Prevailing market rent" }, { label: "Deadline", value: "Nov 30, 2027" }] },
        { tenant: "Carlyle & Associates", suite: "0200", optionType: "ROFR", priority: 2,
          details: [{ label: "Trigger", value: "Bona fide third-party offer on this space" }, { label: "Response Period", value: "5 business days" }, { label: "Priority", value: "2nd right — subordinate to Meridian" }, { label: "Match Terms", value: "Same as third-party offer" }] },
      ],
    }],
  },
  {
    number: 4, totalSf: 20000,
    spaces: [{ suite: "0400", sf: 20000, tenant: "Arthur & Brennan LLP", standardizedTenant: "Arthur & Brennan LLP", baseRent: 87.00, grossRent: 101.50, inPlaceRent: 87.00, lcd: "01/01/20", lxd: "12/31/29", expBucket: "2029", industry: "Legal", leaseOptions: ["Renewal Option", "ROFO"], executedDeal: true }],
  },
  {
    number: 3, totalSf: 20000,
    spaces: [
      { suite: "0300", sf: 12000, tenant: "Meridian Health Partners", standardizedTenant: "Meridian Health Partners Inc.", baseRent: 85.50, grossRent: 99.80, inPlaceRent: 85.50, lcd: "04/01/18", lxd: "03/31/28", expBucket: "2028", industry: "Healthcare", leaseOptions: ["Renewal Option", "Expansion Option"] },
      { suite: "0320", sf: 8000, expBucket: "vacant", listed: true, daysListed: 55, daysVacant: 55,
        encumbrances: [
          { tenant: "Meridian Health Partners", suite: "0300", optionType: "Expansion Option", priority: 1,
            details: [{ label: "Trigger", value: "Space becomes available" }, { label: "Response Period", value: "60 days written notice" }, { label: "Priority", value: "1st right" }, { label: "Rent Basis", value: "Prevailing market rent" }, { label: "Deadline", value: "Mar 31, 2027" }] },
        ],
      },
    ],
  },
  {
    number: 2, totalSf: 20000,
    spaces: [{ suite: "0200", sf: 20000, tenant: "Carlyle & Associates", dba: "Carlyle Advisory", standardizedTenant: "The Carlyle Group Inc.", baseRent: 91.00, grossRent: 105.25, inPlaceRent: 91.00, lcd: "07/01/18", lxd: "06/30/28", expBucket: "2028", industry: "Financial Services", leaseOptions: ["Renewal Option", "Termination Option", "ROFR"], sublease: true }],
  },
  {
    number: 1, totalSf: 5000,
    spaces: [{ suite: "0100", sf: 5000, tenant: "CVS Health", standardizedTenant: "CVS Health Corporation", baseRent: 72.00, grossRent: 82.50, inPlaceRent: 72.00, lcd: "01/01/18", lxd: "12/31/27", expBucket: "2027", industry: "Retail", leaseOptions: ["Renewal Option"], executedDeal: true }],
  },
]

export const LEGEND_KEYS: { label: string; key: ExpBucket }[] = [
  { label: "Vacant",    key: "vacant" },
  { label: "M2M",       key: "m2m" },
  { label: "2026",      key: "2026" },
  { label: "2027",      key: "2027" },
  { label: "2028",      key: "2028" },
  { label: "2029",      key: "2029" },
  { label: "2030",      key: "2030" },
  { label: "Available", key: "available" },
]

const allSpaces = floors.flatMap((f) => f.spaces)
const allTenants = [...new Set(allSpaces.filter((s) => s.tenant).map((s) => s.tenant!))]

export const FILTER_DEFS: FilterDef[] = [
  { key: "tenant",         label: "Tenant",         options: allTenants.map((t) => ({ label: t, value: t })) },
  { key: "space",          label: "Space",           options: allSpaces.map((s) => ({ label: `${s.suite} — ${(s.sf / 1000).toFixed(0)}K sf`, value: s.suite })) },
  { key: "size",           label: "Size",            options: [{ label: "Under 5,000 sf", value: "xs" }, { label: "5,000–10,000 sf", value: "sm" }, { label: "10,000–20,000 sf", value: "md" }, { label: "Over 20,000 sf", value: "lg" }] },
  { key: "expBucket", label: "LXD", options: LEGEND_KEYS.map(({ label, key }) => ({ label, value: key })) },
  { key: "industry",       label: "Industry",        options: ["Financial Services", "Legal", "Technology", "Healthcare", "Retail", "Media & Entertainment"].map((i) => ({ label: i, value: i })) },
  { key: "encumbrances",   label: "Encumbrances",    options: ["Renewal Option", "Expansion Option", "Contraction Option", "Termination Option", "ROFO", "ROFR"].map((o) => ({ label: o, value: o })) },
  { key: "availability",   label: "Availability",    options: [{ label: "Available", value: "available" }, { label: "Not Available", value: "not-available" }] },
  { key: "occupancy",      label: "Occupancy",       options: [{ label: "Occupied", value: "occupied" }, { label: "Vacant", value: "vacant" }] },
  { key: "listingStatus",  label: "Listing Status",  options: [{ label: "Listed", value: "listed" }, { label: "Not Listed", value: "not-listed" }] },
  { key: "subleaseStatus", label: "Sublease Status", options: [{ label: "Sublease", value: "sublease" }, { label: "Direct", value: "direct" }] },
]

export const VIEW_OPTIONS = [
  "Tenant Name", "DBA", "Standardized Tenant (ST)", "Industry", "Space", "Total Size",
  "LCD", "LXD", "In-place rent ($/sf/yr)", "Base rent ($/sf/yr)", "Gross rent ($/sf/yr)", "Occupancy cost ($/sf/yr)",
  "Rent steps", "Tenant logos", "Days Listed", "Days Vacant", "Deals", "Furthest Deal Stage", "Executed Deal", "Committed Lease",
  "Total Encumbrances", "List Encumbrances", "Internal Space Note", "0sf spaces",
]

// Short explanations shown under an option in the view menu.
export const VIEW_OPTION_HINTS: Record<string, string> = {
  "Rent steps": "Next step rent and date from the lease record",
  "Tenant logos": "Placeholder marks until logo uploads exist. Upload a logo from a space's lease section",
}

export const DEFAULT_VIEW_OPTIONS = new Set([
  "Tenant Name", "Space", "Total Size", "LCD", "LXD", "Base rent ($/sf/yr)", "Deals", "Total Encumbrances",
])

export type ViewType = "Condensed" | "Standard" | "Dynamic" | "Expanded" | "Outlined"

export const VIEW_CONFIG: Record<ViewType, { minHeight: number; padding: string; nameCls: string; metaCls: string }> = {
  Condensed: { minHeight: 48,  padding: "4px 8px",   nameCls: "text-xs",   metaCls: "text-xxs" },
  Standard:  { minHeight: 84,  padding: "10px 12px", nameCls: "text-sm",   metaCls: "text-xs" },
  Dynamic:   { minHeight: 120, padding: "10px 12px", nameCls: "text-sm",   metaCls: "text-xs" },
  Outlined:  { minHeight: 84,  padding: "10px 12px", nameCls: "text-sm",   metaCls: "text-xs" },
  Expanded:  { minHeight: 120, padding: "14px 16px", nameCls: "text-base", metaCls: "text-sm" },
}

export function matchesFilters(space: Space, active: Record<string, string[]>): boolean {
  const f = (key: string) => active[key] ?? []
  if (f("tenant").length && (!space.tenant || !f("tenant").includes(space.tenant))) return false
  if (f("space").length && !f("space").includes(space.suite)) return false
  if (f("size").length) {
    const bucket = space.sf < 5000 ? "xs" : space.sf < 10000 ? "sm" : space.sf <= 20000 ? "md" : "lg"
    if (!f("size").includes(bucket)) return false
  }
  if (f("expBucket").length && !f("expBucket").includes(space.expBucket as string)) return false
  if (f("industry").length && (!space.industry || !f("industry").includes(space.industry))) return false
  if (f("encumbrances").length) {
    const inRenewal = f("encumbrances").includes("Renewal Option") && space.leaseOptions?.includes("Renewal Option")
    const inEncs = space.encumbrances?.some((e) => f("encumbrances").includes(e.optionType))
    if (!inRenewal && !inEncs) return false
  }
  if (f("availability").length) {
    const isUnoccupied = space.expBucket === "available" || space.expBucket === "vacant"
    if (!f("availability").some((v) => (v === "available" ? isUnoccupied : !isUnoccupied))) return false
  }
  if (f("occupancy").length) {
    const isVacant = space.expBucket === "vacant" || space.expBucket === "available"
    const isOccupied = !!space.tenant && !isVacant
    if (!f("occupancy").some((v) => (v === "vacant" ? isVacant : isOccupied))) return false
  }
  if (f("listingStatus").length) {
    if (!f("listingStatus").some((v) => (v === "listed" ? !!space.listed : !space.listed))) return false
  }
  if (f("subleaseStatus").length) {
    if (!f("subleaseStatus").some((v) => (v === "sublease" ? !!space.sublease : !space.sublease))) return false
  }
  return true
}

export type ExpirationMode = "lease-abstract-in-place" | "lease-abstract-committed" | "in-place" | "in-place-committed"

export const EXPIRATION_MODE_LABELS: Record<ExpirationMode, string> = {
  "lease-abstract-in-place":  "Lease Abstract Data (In-Place)",
  "lease-abstract-committed": "Lease Abstract Data (In-Place + Committed)",
  "in-place":                 "ERP Lease Data (In-Place)",
  "in-place-committed":       "ERP Lease Data (In-Place + Committed)",
}

export function parseMDY(s: string): Date {
  const [m, d, y] = s.split("/").map(Number)
  return new Date(y < 100 ? 2000 + y : y, m - 1, d)
}

function getExpBucketForYear(y: number): ExpBucket {
  if (y <= 2026) return "2026"
  if (y === 2027) return "2027"
  if (y === 2028) return "2028"
  if (y === 2029) return "2029"
  return "2030"
}

type Encumbrance = NonNullable<Space["encumbrances"]>[0]
function isEncumbranceActiveAtDate(enc: Encumbrance, date: Date, pool: Space[]): boolean {
  const sourceSpace = pool.find((s) => s.suite === enc.suite)
  if (!sourceSpace?.lxd) return false
  return date <= parseMDY(sourceSpace.lxd)
}

export function getSpaceAtDate(space: Space, date: Date, pool: Space[] = floors.flatMap((f) => f.spaces)): Space {
  if (space.lxd && space.lcd) {
    const lcd = parseMDY(space.lcd)
    const lxd = parseMDY(space.lxd)
    if (date >= lcd && date <= lxd) {
      return { ...space, expBucket: getExpBucketForYear(lxd.getFullYear()) }
    }
  }
  if (space.committedLcd && space.committedLxd && space.committedTenant) {
    const lcd = parseMDY(space.committedLcd)
    const lxd = parseMDY(space.committedLxd)
    if (date >= lcd && date <= lxd) {
      const activeEncumbrances = space.encumbrances?.filter((e) => isEncumbranceActiveAtDate(e, date, pool))
      return {
        ...space,
        tenant: space.committedTenant,
        lcd: space.committedLcd,
        lxd: space.committedLxd,
        expBucket: space.committedExpBucket ?? getExpBucketForYear(lxd.getFullYear()),
        leaseOptions: undefined,
        encumbrances: activeEncumbrances?.length ? activeEncumbrances : undefined,
        deals: undefined, listed: undefined, daysListed: undefined, daysVacant: undefined,
      }
    }
  }
  const activeEncumbrances = space.encumbrances?.filter((e) => isEncumbranceActiveAtDate(e, date, pool))
  return {
    ...space,
    expBucket: "vacant",
    tenant: undefined, lcd: undefined, lxd: undefined,
    leaseOptions: undefined,
    encumbrances: activeEncumbrances?.length ? activeEncumbrances : undefined,
  }
}

// Slider date constants are now computed per-asset inside the StackingPlan component

export function addMonths(base: Date, months: number): Date {
  const d = new Date(base); d.setMonth(d.getMonth() + months); return d
}
export function formatSliderDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" })
}

function buildSpaceLabel(space: Space, floorNumber: number): string {
  const parts: string[] = []
  parts.push(`Suite ${space.suite}, Floor ${floorNumber} — ${space.sf.toLocaleString()} sf`)
  if (space.tenant) parts.push(`Tenant: ${space.tenant}${space.dba ? ` (DBA: ${space.dba})` : ""}`)
  else parts.push(`Status: Vacant/Available`)
  if (space.industry) parts.push(`Industry: ${space.industry}`)
  if (space.lcd && space.lxd) parts.push(`Lease: LCD ${space.lcd} / LXD ${space.lxd}`)
  if (space.baseRent != null) parts.push(`Base rent: $${space.baseRent.toFixed(2)}/sf/yr`)
  if (space.grossRent != null) parts.push(`Gross rent: $${space.grossRent.toFixed(2)}/sf/yr`)
  if (space.leaseOptions?.length) parts.push(`Lease options: ${space.leaseOptions.join(", ")}`)
  if (space.encumbrances?.length) {
    const encs = space.encumbrances.map(e => `${e.optionType} by ${e.tenant} (Suite ${e.suite}, priority ${e.priority})`).join("; ")
    parts.push(`Encumbrances: ${encs}`)
  }
  if (space.deals) parts.push(`Active deals: ${space.deals}`)
  if (space.committedLease && space.committedTenant) parts.push(`Committed lease: ${space.committedTenant} (${space.committedLcd} – ${space.committedLxd})`)
  if (space.internalNote) parts.push(`Note: ${space.internalNote}`)
  return parts.join(" · ")
}

// --- Expiration Mode Popover ---
export function ExpirationModePopover({ mode, onSelect }: { mode: ExpirationMode; onSelect: (m: ExpirationMode) => void }) {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" size="sm" className="mr-2 shrink-0 gap-1 whitespace-nowrap" />}>
        <span>{EXPIRATION_MODE_LABELS[mode]}</span>
        <ChevronDownIcon data-icon="inline-end" className="shrink-0" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto min-w-[var(--anchor-width)] p-2">
        <p className="text-xs font-semibold text-muted-foreground px-1 mb-1.5 uppercase tracking-wide">Data Source</p>
        <div className="flex flex-col gap-0.5">
          {(["lease-abstract-in-place", "lease-abstract-committed", "in-place", "in-place-committed"] as ExpirationMode[]).map((m) => (
            <Button key={m} variant="ghost" size="sm" onClick={() => onSelect(m)}
              className={cn("w-full justify-start gap-2 h-auto py-2", mode === m &&"bg-primary/10 text-primary")}>
              <span>{EXPIRATION_MODE_LABELS[m]}</span>
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

// --- View Settings Popover ---
export function ViewSettingsPopover({ viewType, onViewTypeChange, enabledOptions, onToggleOption, showSlider, onToggleSlider, colorMode, onColorModeChange, options = VIEW_OPTIONS }: {
  viewType: ViewType; onViewTypeChange: (v: ViewType) => void
  enabledOptions: Set<string>; onToggleOption: (opt: string) => void
  showSlider: boolean; onToggleSlider: () => void
  colorMode: "expiration" | "tenant"; onColorModeChange: (m: "expiration" | "tenant") => void
  options?: string[]
}) {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" size="sm" />}>
        <Settings2Icon data-icon="inline-start" />
        <span className="hidden sm:inline">View</span>
        <ChevronDownIcon data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[28rem] max-w-[calc(100vw-2rem)] p-0 overflow-hidden">
        <div className="px-3 py-2.5 border-b border-border bg-muted/40">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">View Type</p>
        </div>
        <div className="p-2">
          <ToggleGroup type="single" value={viewType}
            onValueChange={(v) => { if (v && v !== viewType) onViewTypeChange(v as ViewType) }}
            className={cn(FILTER_TAB_GROUP_CLS, "w-full")}>
            {(["Condensed", "Standard", "Dynamic", "Expanded", "Outlined"] as ViewType[]).map((vt) => (
              <ToggleGroupItem key={vt} value={vt} size="sm" className={cn(FILTER_TAB_ITEM_CLS, "flex-1")}>{vt}</ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        <div className="px-3 py-2.5 border-b border-border bg-muted/40">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Color by</p>
        </div>
        <div className="p-2">
          <ToggleGroup type="single" value={colorMode}
            onValueChange={(v) => { if (v && v !== colorMode) onColorModeChange(v as "expiration" | "tenant") }}
            className={cn(FILTER_TAB_GROUP_CLS, "w-full")}>
            <ToggleGroupItem value="expiration" size="sm" className={cn(FILTER_TAB_ITEM_CLS, "flex-1")}>Expiration</ToggleGroupItem>
            <ToggleGroupItem value="tenant" size="sm" className={cn(FILTER_TAB_ITEM_CLS, "flex-1")}>Tenant</ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div className="px-3 py-2.5 border-b border-border bg-muted/40">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">View Options</p>
        </div>
        <div className="max-h-64 overflow-y-auto py-1">
          <label className="flex items-center gap-2.5 px-3 py-1.5 hover:bg-muted cursor-pointer">
            <Checkbox checked={showSlider} onCheckedChange={onToggleSlider} className="size-3.5" />
            <span className="text-sm">Time slider</span>
          </label>
          {options.map((opt) => (
            <label key={opt} className="flex items-center gap-2.5 px-3 py-1.5 hover:bg-muted cursor-pointer">
              <Checkbox checked={enabledOptions.has(opt)} onCheckedChange={() => onToggleOption(opt)} className="size-3.5" />
              <span className="flex flex-col">
                <span className="text-sm">{opt}</span>
                {VIEW_OPTION_HINTS[opt] && <span className="text-xs text-muted-foreground">{VIEW_OPTION_HINTS[opt]}</span>}
              </span>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}


export type StackingPlanCommand =
  | { type: "setFilters"; filters: Record<string, string[]> }
  | { type: "replaceFilters"; filters: Record<string, string[]> }
  | { type: "clearFilters" }
  | { type: "setExpirationMode"; mode: ExpirationMode }
  | { type: "setSliderMonths"; months: number }
  | { type: "setViewType"; viewType: ViewType }

export type StackingPlanHandle = { applyCommand: (cmd: StackingPlanCommand) => void }
export interface StackingPlanSpaceRef { suite: string; floor: string; sf: number; status: string; tenant?: string; rent?: number; expiry?: string }

// Per-asset floor data — VTS Tower uses the module-level `floors` as default; others loaded from floors-by-asset
export const FLOORS_BY_ASSET: Record<string, Floor[]> = { ..._FLOORS_BY_ASSET_EXT }

// Per-user view choices are kept for the session so they survive leaving and returning to the plan.
const VIEW_KEY = "vts-stacking-view"
const savedView: { viewType: ViewType; options: string[] | null; colorMode: "expiration" | "tenant" } = (() => {
  const base = { viewType: "Standard" as ViewType, options: null as string[] | null, colorMode: "expiration" as "expiration" | "tenant" }
  try { return { ...base, ...JSON.parse(localStorage.getItem(VIEW_KEY) ?? "{}") } } catch { return base }
})()

// Furthest stage among the deals recorded for a suite, from the deals list.
const STAGE_ORDER = ["Inquiry", "Touring", "Proposal", "LOI", "Legal", "Lease Out", "Executed"]
const SUITE_KEY = (s: string) => s.replace(/^suite\s*/i, "").replace(/^0+/, "")
function furthestDealStage(suite: string): string | null {
  const hits = DEALS.filter(d => d.asset === "VTS Tower Headquarters" && d.space && SUITE_KEY(d.space) === SUITE_KEY(suite))
  if (!hits.length) return null
  return hits.map(d => d.stage as string).sort((a, b) => STAGE_ORDER.indexOf(b) - STAGE_ORDER.indexOf(a))[0]
}

// --- Main Component ---
export const StackingPlan = forwardRef<StackingPlanHandle, { assetId?: string; onSpaceClick?: (s: StackingPlanSpaceRef) => void; onLeaseClick?: (tenant: string) => void; onDealsClick?: (tenant?: string) => void }>(function StackingPlan({ assetId, onSpaceClick, onLeaseClick, onDealsClick }, ref) {
  const activeFloors = assetId ? (FLOORS_BY_ASSET[assetId] ?? floors) : floors
  const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>({})
  const [viewType, setViewType] = useState<ViewType>(savedView.viewType)
  const [enabledOptions, setEnabledOptions] = useState<Set<string>>(new Set(savedView.options ?? DEFAULT_VIEW_OPTIONS))
  const [expirationMode, setExpirationMode] = useState<ExpirationMode>("lease-abstract-in-place")
  const [sliderMonths, setSliderMonths] = useState(0)
  const [showSlider, setShowSlider] = useState(false)
  const [colorMode, setColorMode] = useState<"expiration" | "tenant">(savedView.colorMode)
  useEffect(() => { savedView.viewType = viewType; savedView.options = [...enabledOptions]; savedView.colorMode = colorMode; try { localStorage.setItem(VIEW_KEY, JSON.stringify(savedView)) } catch { /* storage unavailable */ } }, [viewType, enabledOptions, colorMode])

  type CircleInfo = { color: "blue" | "orange"; n: number }
  type HighlightState = { active: string; type: "encumbrances"; circles: Record<string, CircleInfo[]> }
  const [activeHighlight, setActiveHighlight] = useState<HighlightState | null>(null)
  const [openSpace, setOpenSpace] = useState<{ space: Space; floor: number } | null>(null)
  const currentAssetId = assetId ?? "vts-tower"
  const currentAssetName = ASSETS.find(a => a.id === currentAssetId)?.name
  const clearing = useClearing()

  function buildHighlight(space: Space): HighlightState {
    const circles: Record<string, CircleInfo[]> = {}
    // Renewal option held by this tenant burdens this space — mark it
    if (space.leaseOptions?.includes("Renewal Option")) {
      circles[space.suite] = [{ color: "blue" as const, n: 1 }]
    }
    // Third-party encumbrances: highlight the source tenant's suite
    space.encumbrances?.forEach((e) => {
      circles[e.suite] = [{ color: "orange" as const, n: e.priority }]
    })
    return { active: space.suite, type: "encumbrances", circles }
  }

  useImperativeHandle(ref, () => ({
    applyCommand(cmd: StackingPlanCommand) {
      if (cmd.type === "setFilters") setActiveFilters(cmd.filters)
      else if (cmd.type === "replaceFilters") { setActiveFilters(cmd.filters); setSliderMonths(0); setShowSlider(false) }
      else if (cmd.type === "clearFilters") { setActiveFilters({}); setSliderMonths(0); setShowSlider(false) }
      else if (cmd.type === "setExpirationMode") setExpirationMode(cmd.mode)
      else if (cmd.type === "setSliderMonths") { setSliderMonths(cmd.months); setShowSlider(true) }
      else if (cmd.type === "setViewType") setViewType(cmd.viewType)
    },
  }))

  const cfg = VIEW_CONFIG[viewType]
  const show = (opt: string) => enabledOptions.has(opt)

  const toggleFilter = (key: string, value: string) =>
    setActiveFilters((prev) => toggleFilterValue(prev, key, value))
  const clearFilter = (key: string) =>
    setActiveFilters((prev) => clearFilterKey(prev, key))
  const clearAll = () => setActiveFilters({})
  const toggleOption = (opt: string) =>
    setEnabledOptions((prev) => { const n = new Set(prev); n.has(opt) ? n.delete(opt) : n.add(opt); return n })

  const sliderMinDate = React.useMemo(() => { const d = new Date(); d.setDate(1); d.setHours(0,0,0,0); return d }, [])
  const sliderMaxDate = React.useMemo(() => {
    const allLxd = activeFloors.flatMap(f => f.spaces.flatMap(s => [s.lxd, s.committedLxd].filter(Boolean) as string[])).map(parseMDY)
    const last = allLxd.reduce((a, b) => (b > a ? b : a), sliderMinDate)
    const d = new Date(last); d.setMonth(d.getMonth() + 1); return d
  }, [activeFloors, sliderMinDate])
  const sliderTotalMonths = React.useMemo(() =>
    (sliderMaxDate.getFullYear() - sliderMinDate.getFullYear()) * 12 +
    (sliderMaxDate.getMonth() - sliderMinDate.getMonth()),
  [sliderMaxDate, sliderMinDate])

  const sliderDate = addMonths(sliderMinDate, sliderMonths)

  const resolvedFloors = activeFloors.map((floor) => {
    const spaces = floor.spaces.map((space) => {
      if ((expirationMode === "in-place-committed" || expirationMode === "lease-abstract-committed") && space.committedLease && space.committedTenant) {
        return { ...space, expBucket: space.committedExpBucket ?? "2030", tenant: space.committedTenant, lcd: space.committedLcd, lxd: space.committedLxd } as Space
      }
      if (expirationMode === "lease-abstract-in-place" || expirationMode === "lease-abstract-committed") {
        return getSpaceAtDate(space, sliderDate)
      }
      return space
    })
    return { ...floor, spaces: spaces.filter((s): s is Space => s !== null) }
  })

  const hasActiveFilters = Object.values(activeFilters).some((v) => v.length > 0)

  const displayFloors = resolvedFloors
    .map((floor) => {
      const show0sf = show("0sf spaces")
      const spaces = floor.spaces
        .filter((s) => show0sf || s.sf > 0)
        .map((s) => ({ ...s, _visible: matchesFilters(s, activeFilters) }))
      const visibleSf = spaces.filter((s) => s._visible).reduce((sum, s) => sum + s.sf, 0)
      const totalSf = floor.spaces.filter((s) => show0sf || s.sf > 0).reduce((sum, s) => sum + s.sf, 0)
      return { ...floor, spaces, totalSf, visibleSf }
    })
    .filter((floor) => !hasActiveFilters || floor.spaces.some((s) => s._visible))

  const filteredFloors = displayFloors
  // The dynamic view sizes each floor row by its share of the largest floor.
  const maxFloorSf = Math.max(1, ...resolvedFloors.map((f) => f.totalSf))

  const allTenants = [...new Set(
    resolvedFloors.flatMap((f) => f.spaces).map((s) => s.tenant).filter(Boolean) as string[]
  )]

  const totalSf = resolvedFloors.reduce((s, f) => s + f.totalSf, 0)
  const bucketStats = LEGEND_KEYS.map(({ label, key }) => {
    const sf = resolvedFloors.flatMap((f) => f.spaces).filter((s) => s.expBucket === key).reduce((s, sp) => s + sp.sf, 0)
    const pct = totalSf > 0 ? Math.round((sf / totalSf) * 100) : 0
    return { label, key, sf, pct }
  })

  // Property summary metrics, as in the legacy stacking plan header: rentable area, occupancy, vacancy, base rent and WALT.
  const allSpaces = resolvedFloors.flatMap((f) => f.spaces)
  const occupiedSpaces = allSpaces.filter((sp) => !!sp.tenant && sp.expBucket !== "vacant" && sp.expBucket !== "available")
  const occupiedSf = occupiedSpaces.reduce((a, sp) => a + sp.sf, 0)
  const vacantSf = allSpaces.filter((sp) => sp.expBucket === "vacant" || sp.expBucket === "available").reduce((a, sp) => a + sp.sf, 0)
  const rentedSpaces = occupiedSpaces.filter((sp) => (sp.baseRent ?? 0) > 0)
  const rentedSf = rentedSpaces.reduce((a, sp) => a + sp.sf, 0)
  const avgBaseRent = rentedSf > 0 ? rentedSpaces.reduce((a, sp) => a + (sp.baseRent ?? 0) * sp.sf, 0) / rentedSf : 0
  const yearsLeft = (lxd?: string) => {
    if (!lxd) return null
    let d: Date
    if (/^\d{4}-\d{2}-\d{2}$/.test(lxd)) d = new Date(lxd)
    else {
      const [m, day, y] = lxd.split("/")
      d = y ? new Date(Number(y.length === 2 ? `20${y}` : y), Number(m) - 1, Number(day)) : new Date(NaN)
    }
    const ms = d.getTime() - Date.now()
    return Number.isNaN(ms) ? null : Math.max(0, ms / (365.25 * 24 * 3600 * 1000))
  }
  const waltParts = occupiedSpaces.map((sp) => ({ sf: sp.sf, yrs: yearsLeft(sp.lxd) })).filter((x): x is { sf: number; yrs: number } => x.yrs !== null)
  const waltSf = waltParts.reduce((a, x) => a + x.sf, 0)
  const walt = waltSf > 0 ? waltParts.reduce((a, x) => a + x.yrs * x.sf, 0) / waltSf : 0
  const pctOf = (n: number) => (totalSf > 0 ? `${((n / totalSf) * 100).toFixed(1)}%` : "0.0%")

  function exportSpaces() {
    downloadCsv("stacking-plan.csv",
      ["Floor", "Suite", "SF", "Tenant", "Industry", "Base rent/sf/yr", "Commencement", "Expiration", "Expiration bucket", "Listed", "Active deals"],
      resolvedFloors.flatMap((f) => f.spaces.map((sp) => [f.number, sp.suite, sp.sf, sp.tenant ?? "", sp.industry ?? "", sp.baseRent ?? "", sp.lcd ?? "", sp.lxd ?? "", sp.expBucket, sp.listed ? "Yes" : "No", sp.deals ?? 0])))
  }

  return (
    <div className="flex flex-col flex-1 bg-card/70 dark:bg-card/80 backdrop-blur-md border border-border/70 rounded-xl overflow-hidden mt-4">

      <div className="border-b border-border p-3">
        <KpiBar kpis={[
          { label: "Rentable area", value: `${Math.round(totalSf).toLocaleString()} sf` },
          { label: "Occupancy", value: pctOf(occupiedSf) },
          { label: "Vacancy", value: pctOf(vacantSf) },
          { label: "Avg in-place base rent", value: avgBaseRent > 0 ? `$${avgBaseRent.toFixed(2)}/sf` : "Not set" },
          { label: "WALT", value: walt > 0 ? `${walt.toFixed(1)} years` : "Not set" },
        ]} />
      </div>

      {/* Filter bar */}
      <div className="px-3 py-3 border-b border-border">
        <FilterBar
          filters={FILTER_DEFS}
          active={activeFilters}
          onToggle={toggleFilter}
          onClear={clearFilter}
          onClearAll={clearAll}
          visibleCount={4}
        />
      </div>

      {/* Legend + controls bar */}
      <div className="flex flex-col border-b border-border">
        {/* Top row: expiration mode + controls (always single line) */}
        <div className="flex items-stretch border-b border-border sm:border-b-0">
          <div className="shrink-0 flex items-center px-3 py-2.5 sm:border-r border-border">
            <ExpirationModePopover mode={expirationMode} onSelect={setExpirationMode} />
          </div>
          {/* Legend — inline on sm+, hidden here on mobile */}
          <div className={cn("hidden sm:flex items-center overflow-x-auto flex-1 min-w-0", colorMode !== "expiration" && "sm:hidden")}>
            {bucketStats.map(({ label, key, sf, pct }) => {
              const c = COLORS[key]
              const isActive = (activeFilters.expBucket ?? []).includes(key)
              return (
                <Button key={key} variant="ghost" onClick={() => toggleFilter("expBucket", key)}
                  className={cn("flex items-center gap-2 px-3 py-2 rounded-none border-0 border-r border-border last:border-r-0 shrink-0 h-full", isActive &&"bg-primary/10")}>
                  <div className="size-3 rounded-sm shrink-0" style={{
                    background: c.dashed ? "transparent" : c.bg,
                    border: c.dashed ? "1.5px dashed var(--color-border)" : "none",
                    outline: isActive ? "2px solid var(--color-primary)" : "none",
                    outlineOffset: "1px",
                  }} />
                  <div className="flex flex-col leading-none gap-1 text-left">
                    <span className={cn("text-xs font-medium whitespace-nowrap", isActive ? "text-primary" : "text-foreground")}>{label}</span>
                    <span className="text-xxs text-muted-foreground whitespace-nowrap">{pct}% · {sf > 0 ? `${Math.round(sf / 1000)}K sf` : "—"}</span>
                  </div>
                </Button>
              )
            })}
          </div>
          <div className="ml-auto shrink-0 flex items-center gap-1.5 px-3 border-l border-border">
            <ViewSettingsPopover viewType={viewType} onViewTypeChange={setViewType} enabledOptions={enabledOptions} onToggleOption={toggleOption} showSlider={showSlider} onToggleSlider={() => setShowSlider((v) => !v)} colorMode={colorMode} onColorModeChange={setColorMode} />
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button size="sm" variant="outline" className="gap-1.5" />}>
                <DownloadIcon className="size-4 shrink-0" />
                <span className="hidden sm:inline">Export</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem className="text-sm" onClick={() => window.print()}>Download as PDF</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-sm" onClick={exportSpaces}>Download as Excel</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {/* Legend row — mobile only, second row */}
        <div className={cn("flex sm:hidden items-center overflow-x-auto border-b-0", colorMode !== "expiration" && "hidden")}>
          {bucketStats.map(({ label, key, sf, pct }) => {
            const c = COLORS[key]
            const isActive = (activeFilters.expBucket ?? []).includes(key)
            return (
              <Button key={key} variant="ghost" onClick={() => toggleFilter("expBucket", key)}
                className={cn("flex items-center gap-2 px-3 py-2 rounded-none border-0 border-r border-border last:border-r-0 shrink-0 h-auto", isActive &&"bg-primary/10")}>
                <div className="size-3 rounded-sm shrink-0" style={{
                  background: c.dashed ? "transparent" : c.bg,
                  border: c.dashed ? "1.5px dashed var(--color-border)" : "none",
                  outline: isActive ? "2px solid var(--color-primary)" : "none",
                  outlineOffset: "1px",
                }} />
                <div className="flex flex-col leading-none gap-1 text-left">
                  <span className={cn("text-xs font-medium whitespace-nowrap", isActive ? "text-primary" : "text-foreground")}>{label}</span>
                  <span className="text-xxs text-muted-foreground whitespace-nowrap">{pct}% · {sf > 0 ? `${Math.round(sf / 1000)}K sf` : "—"}</span>
                </div>
              </Button>
            )
          })}
        </div>

        {showSlider && (
          <div className="flex items-center gap-3 px-4 py-3 border-t border-border bg-muted/20">
            <span className="text-xs text-muted-foreground shrink-0">{formatSliderDate(sliderMinDate)}</span>
            <Slider className="flex-1" aria-label="Timeline" min={0} max={sliderTotalMonths} step={1} value={[sliderMonths]}
              onValueChange={(v) => setSliderMonths(Array.isArray(v) ? v[0] : v)} />
            <span className="text-xs text-muted-foreground shrink-0">{formatSliderDate(sliderMaxDate)}</span>
            <span className="text-xs font-semibold shrink-0 min-w-[80px] text-center rounded-md px-2 py-1 border border-border bg-background text-primary">
              {formatSliderDate(sliderDate)}
            </span>
          </div>
        )}
      </div>

      {/* Floor rows */}
      <div className="flex-1 overflow-y-auto">
        {filteredFloors.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-2">
            <p className="text-sm font-medium text-muted-foreground">No spaces match the selected filters</p>
            <Button variant="link" size="sm" onClick={clearAll} className="px-0 text-primary">Clear All Filters</Button>
          </div>
        ) : filteredFloors.map((floor) => {
          const vacantSf = floor.spaces.filter((s) => s.expBucket === "vacant" || s.expBucket === "available").reduce((s, sp) => s + sp.sf, 0)
          return (
            <div key={floor.number} className="flex border-b border-border last:border-b-0" style={{ minHeight: viewType === "Dynamic" ? Math.max(48, Math.round(cfg.minHeight * (floor.totalSf / maxFloorSf))) : cfg.minHeight }}>
              {/* Floor label */}
              <div className="w-20 sm:w-28 shrink-0 flex flex-col justify-center px-2 sm:px-3 py-2 border-r border-border bg-muted/20">
                <span className={cn("font-semibold text-foreground tabular-nums", cfg.nameCls)}>Fl. {floor.number}</span>
                <span className={cn("text-muted-foreground tabular-nums hidden sm:block", cfg.metaCls)}>{floor.totalSf.toLocaleString()} sf</span>
                {vacantSf > 0 && <span className={cn("text-muted-foreground tabular-nums hidden sm:block", cfg.metaCls)}>{vacantSf.toLocaleString()} avail.</span>}
              </div>

              {/* Spaces */}
              <div className="flex flex-1 min-w-0">
                {floor.spaces.map((space) => {
                  const isVacant = space.expBucket === "vacant"
                  const isAvailable = space.expBucket === "available"
                  const c = (colorMode === "tenant" && space.tenant && !isVacant && !isAvailable)
                    ? getTenantColor(space.tenant, allTenants)
                    : COLORS[space.expBucket]
                  const isVisible = (space as typeof space & { _visible?: boolean })._visible !== false
                  const widthPct = floor.totalSf > 0 ? (space.sf / floor.totalSf) * 100 : 100

                  const isActive = activeHighlight?.active === space.suite
                  const spaceCircles = activeHighlight?.circles[space.suite] ?? []
                  const isRelated = !isActive && spaceCircles.length > 0
                  const isDimmed = activeHighlight !== null && !isActive && !isRelated

                  const spaceLabel = buildSpaceLabel(space, floor.number)
                  return (
                    <HoverCard key={space.suite}>
                    <HoverCardTrigger delay={300} render={<div
                      className={cn("group/space relative flex flex-col justify-between border-r border-foreground/10 dark:border-foreground/5 last:border-r-0 overflow-hidden", "cursor-pointer")}
                      onClick={isVisible ? () => setOpenSpace({ space, floor: floor.number }) : undefined}
                      style={{
                        width: isVisible ? `${widthPct}%` : "0%",
                        flexShrink: 0,
                        background: viewType === "Outlined" ? "transparent" : c.bg,
                        color: viewType === "Outlined" ? "var(--color-foreground)" : c.text,
                        border: (c as { dashed?: boolean }).dashed ? "2px dashed var(--color-border)" : viewType === "Outlined" ? `2px solid ${c.bg}` : undefined,
                        padding: isVisible ? cfg.padding : "0",
                        boxShadow: isActive
                          ? `inset 0 0 0 2.5px var(--color-chart-1)`
                          : isRelated
                            ? `inset 0 0 0 2px color-mix(in oklch, var(--color-chart-1) 40%, transparent)`
                            : undefined,
                        opacity: isDimmed ? 0.45 : isVisible ? 1 : 0,
                        transition: "width 0.35s cubic-bezier(0.4,0,0.2,1), opacity 0.25s ease, padding 0.35s ease, box-shadow 0.15s ease",
                      }} />}>

                      {/* hover overlay — avoids CSS filter which breaks popover z-index */}
                      <div className="absolute inset-0 pointer-events-none opacity-0 group-hover/space:opacity-100 transition-opacity duration-150 bg-foreground/10" />

                      <div className="flex items-start gap-1">
                        <div className="min-w-0 flex-1 flex flex-col gap-0.5 overflow-hidden">

                          {isVacant || isAvailable ? (
                            <>
                              {show("Space") && (
                                <div className="flex items-center gap-1 min-w-0">
                                  <p className={cn("font-semibold truncate", cfg.nameCls)}>{space.suite}</p>
                                  {spaceCircles.map((ci, i) => (
                                    <span key={i} className={cn("size-4 rounded-full flex items-center justify-center text-xxs font-bold shrink-0 text-primary-foreground", ci.color === "blue" ? "bg-primary" : "bg-chart-1")}>{ci.n}</span>
                                  ))}
                                  <span className="ml-1.5 mt-1 opacity-0 group-hover/space:opacity-100 transition-opacity duration-150 pointer-events-none group-hover/space:pointer-events-auto shrink-0 flex items-center">
                                    <AgentBtn label={spaceLabel} entity="Space" className="!size-5" />
                                  </span>
                                </div>
                              )}
                              {show("Total Size") && <p className={cn("opacity-75", cfg.metaCls)}>{space.sf.toLocaleString()} sf</p>}
                              {show("Days Listed") && space.daysListed != null && <p className={cn("opacity-65", cfg.metaCls)}>{space.daysListed}d listed</p>}
                              {show("Days Vacant") && space.daysVacant != null && <p className={cn("opacity-65", cfg.metaCls)}>{space.daysVacant}d vacant</p>}
                              {space.dealNote && !space.committedLease && <p className={cn("opacity-65 mt-0.5", cfg.metaCls)}>▪ {space.dealNote}</p>}
                              {show("Internal Space Note") && space.internalNote && <p className={cn("opacity-55 mt-0.5 italic truncate", cfg.metaCls)}>{space.internalNote}</p>}
                            </>
                          ) : (
                            <>
                              {show("Tenant Name") && (
                                <div className="flex items-center gap-1 min-w-0">
                                  {show("Tenant logos") && space.tenant && <TenantMark name={space.tenant} />}
                                  <p className={cn("font-semibold leading-tight truncate", cfg.nameCls)}>{space.tenant}</p>
                                  {spaceCircles.map((ci, i) => (
                                    <span key={i} className={cn("size-4 rounded-full flex items-center justify-center text-xxs font-bold shrink-0 text-primary-foreground", ci.color === "blue" ? "bg-primary" : "bg-chart-1")}>{ci.n}</span>
                                  ))}
                                  <span className="ml-1.5 mt-1 opacity-0 group-hover/space:opacity-100 transition-opacity duration-150 pointer-events-none group-hover/space:pointer-events-auto shrink-0 flex items-center">
                                    <AgentBtn label={spaceLabel} entity="Space" className="!size-5" />
                                  </span>
                                </div>
                              )}
                              {show("DBA") && space.dba && <p className={cn("opacity-70 truncate", cfg.metaCls)}>DBA: {space.dba}</p>}
                              {show("Industry") && space.industry && <p className={cn("opacity-70 truncate", cfg.metaCls)}>{space.industry}</p>}
                              {show("Standardized Tenant (ST)") && space.standardizedTenant && <p className={cn("opacity-60 truncate", cfg.metaCls)}>ST: {space.standardizedTenant}</p>}
                              {(show("Space") || show("Total Size")) && (
                                <p className={cn("opacity-70 truncate", cfg.metaCls)}>
                                  {[show("Space") && space.suite, show("Total Size") && `${space.sf.toLocaleString()} sf`].filter(Boolean).join(" · ")}
                                </p>
                              )}
                              {(show("LCD") || show("LXD")) && (space.lcd || space.lxd) && (
                                <p className={cn("opacity-60 truncate", cfg.metaCls)}>
                                  {[show("LCD") && space.lcd && `LCD ${space.lcd}`, show("LXD") && space.lxd && `LXD ${space.lxd}`].filter(Boolean).join(" · ")}
                                </p>
                              )}
                              {(show("In-place rent ($/sf/yr)") || show("Base rent ($/sf/yr)") || show("Gross rent ($/sf/yr)") || show("Occupancy cost ($/sf/yr)")) && (
                                <p className={cn("opacity-60 truncate", cfg.metaCls)}>
                                  {[
                                    show("In-place rent ($/sf/yr)") && space.inPlaceRent != null && `IP $${space.inPlaceRent.toFixed(2)}`,
                                    show("Base rent ($/sf/yr)") && space.baseRent != null && `Base $${space.baseRent.toFixed(2)}`,
                                    show("Gross rent ($/sf/yr)") && space.grossRent != null && `Gross $${space.grossRent.toFixed(2)}`,
                                    show("Occupancy cost ($/sf/yr)") && space.grossRent != null && `Occ. cost $${space.grossRent.toFixed(2)}`,
                                  ].filter(Boolean).join(" · ")}
                                </p>
                              )}
                              {show("Rent steps") && (() => {
                                const step = rentStepFor(currentAssetName, space)
                                return step ? <p className={cn("opacity-60 truncate", cfg.metaCls)}>{rentStepLabel(step)}</p> : null
                              })()}
                              {show("Days Listed") && space.daysListed != null && <p className={cn("opacity-60", cfg.metaCls)}>{space.daysListed}d listed</p>}
                              {show("Internal Space Note") && space.internalNote && <p className={cn("opacity-55 italic truncate", cfg.metaCls)}>{space.internalNote}</p>}
                            </>
                          )}
                        </div>

                        {/* Badges column */}
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          {show("Deals") && space.deals != null && (
                            <span className={cn("font-medium px-1.5 py-0.5 rounded whitespace-nowrap bg-muted border border-border text-muted-foreground", cfg.metaCls)}>
                              {space.deals} {space.deals === 1 ? "Deal" : "Deals"}
                            </span>
                          )}
                          {show("Furthest Deal Stage") && !assetId && furthestDealStage(space.suite) && (
                            <span className={cn("font-medium px-1.5 py-0.5 rounded whitespace-nowrap bg-muted border border-border text-muted-foreground", cfg.metaCls)}>
                              {furthestDealStage(space.suite)}
                            </span>
                          )}
                          {show("Executed Deal") && space.executedDeal && (
                            <span className={cn("font-medium px-1.5 py-0.5 rounded flex items-center gap-1 whitespace-nowrap bg-muted border border-border text-muted-foreground", cfg.metaCls)}>
                              <FileCheckIcon className="size-3 shrink-0" /> Executed
                            </span>
                          )}
                          {show("Committed Lease") && space.committedLease && (
                            <span className={cn("font-medium px-1.5 py-0.5 rounded flex items-center gap-1 whitespace-nowrap bg-muted border border-border text-muted-foreground", cfg.metaCls)}>
                              <HandshakeIcon className="size-3 shrink-0" /> {space.dealNote ?? "Committed"}
                            </span>
                          )}

                          {/* Encumbrances badge: rights to clear before the space can be offered. Cleared rights drop out of the count. */}
                          {show("Total Encumbrances") && (() => {
                            const items = clearablesFor(space, floor.number, OPTION_DETAILS)
                            if (items.length === 0) return null
                            const scope = spaceScope(floor.number, space.suite)
                            const open = openItems(scope, items)
                            return (
                              <Popover onOpenChange={(isOpen) => setActiveHighlight(isOpen ? buildHighlight(space) : null)}>
                                <PopoverTrigger onClick={e => e.stopPropagation()} className={cn("cursor-pointer flex items-center gap-1 font-medium px-1.5 py-0.5 rounded whitespace-nowrap transition-all bg-primary hover:bg-primary/90 border border-primary text-primary-foreground", cfg.metaCls)}>
                                  {open.length > 0 ? <ConstructionIcon className="size-3 shrink-0 text-primary-foreground" /> : <CheckIcon className="size-3 shrink-0 text-primary-foreground" />}
                                  <span className="hidden sm:inline">{open.length > 0 ? `${open.length} ${open.length === 1 ? "Encumbrance" : "Encumbrances"}` : "Cleared"}</span>
                                  <span className="sm:hidden">{open.length > 0 ? open.length : "Cleared"}</span>
                                </PopoverTrigger>
                                <PopoverContent side="left" align="start" className="w-80 p-0 overflow-hidden" onClick={e => e.stopPropagation()}>
                                  <div className="px-3 py-2.5 flex items-center gap-2 bg-muted/50 border-b border-border">
                                    <ConstructionIcon className="size-3.5 text-primary" />
                                    <span className="text-sm font-semibold text-foreground">Encumbrances</span>
                                    <span className="ml-auto text-xs text-muted-foreground">{space.suite} · {space.tenant ?? "Vacant"}</span>
                                  </div>
                                  <div className="max-h-[480px] overflow-y-auto">
                                    <ClearingPanel scope={scope} items={items} clearing={clearing} compact inset />
                                  </div>
                                </PopoverContent>
                              </Popover>
                            )
                          })()}

                          {/* List Encumbrances — inline list of the rights still open */}
                          {show("List Encumbrances") && (() => {
                            const items = clearablesFor(space, floor.number, OPTION_DETAILS)
                            const open = openItems(spaceScope(floor.number, space.suite), items)
                            if (open.length === 0) return null
                            return (
                              <div className={cn("flex flex-col gap-0.5", cfg.metaCls)}>
                                {open.map((item, i) => (
                                  <div key={`${item.holder}-${item.optionType}`} className="flex items-center gap-1 text-primary-foreground">
                                    <span className="size-3.5 rounded-full flex items-center justify-center text-xxs font-bold shrink-0 text-primary-foreground bg-primary">{i + 1}</span>
                                    <span className="truncate">{item.holder}</span>
                                    <span className="text-primary-foreground/60 shrink-0">· {item.optionType}</span>
                                  </div>
                                ))}
                              </div>
                            )
                          })()}
                        </div>
                      </div>


                    </HoverCardTrigger>
                    {isVisible && (
                      <HoverCardContent side="right" align="start" className="w-72">
                        <SpaceHoverBody space={space} location={`Floor ${floor.number}`} />
                      </HoverCardContent>
                    )}
                    </HoverCard>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      <SpaceFlyout
        space={openSpace?.space ?? null}
        floor={openSpace?.floor ?? null}
        optionDetails={OPTION_DETAILS}
        clearing={clearing}
        onOpenLease={onLeaseClick}
        onOpenDeals={onDealsClick}
        onClose={() => setOpenSpace(null)}
        onOpenProfile={onSpaceClick && openSpace ? () => {
          const { space, floor } = openSpace
          setOpenSpace(null)
          onSpaceClick({ suite: space.suite, floor: String(floor), sf: space.sf, status: space.tenant ? "Occupied" : "Vacant", tenant: space.tenant || undefined, rent: space.baseRent || undefined, expiry: space.lxd || undefined })
        } : undefined}
      />

      {clearing.dialogs}
    </div>
  )
})
