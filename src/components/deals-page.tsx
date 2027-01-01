import * as React from "react"
import { getThresholds } from "@/lib/thresholds"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { clearFilterKey } from "@/components/filter-chip"
import { FilterMenu, type FilterMenuData, type FilterMenuDateRange, type FilterMenuValue } from "@/components/blocks/filter-menu"
import {
  Settings2, GripVertical, Eye, EyeOff,
  AlertTriangle, Clock,
  ChevronDown, HeartPulse, Dot, X, Plus,
  Download, FileType2, FileSpreadsheet, Hourglass, 
} from "lucide-react"
import { getDealHealth } from "@/components/deal-profile"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DealsTable, STAGES, daysSince, stageDays, dealProbability, PROBABILITY_BANDS } from "@/components/deals-table"
import { addDeal, useAddedDeals } from "@/lib/add-deal"
import { DealFormDialog, valuesToDeal, type DealFormValues } from "@/components/deal-form"
import { dealMeta, FILTER_VALUES, hasDerivedConnection, projectedExecutionDate, type DealMeta } from "@/lib/deals-meta"
import { setPrivacyMode, usePrivacyMode, useStarredDeals } from "@/lib/deals-list-store"
import { useConnections } from "@/lib/tenant-connections"
import { exportDealsCsv, exportDealsPrint, type DealsExportKind } from "@/lib/deals-export"
import { useDealViews, createDealView, renameDealView, deleteDealView, setDefaultDealView, type DealDateRange } from "@/lib/deal-views"
import { toast } from "sonner"

const CardCtx = React.createContext(cardBase)

// ── Tenant logos ─────────────────────────────────────────────────────────────

export { TENANT_LOGO, TENANT_DOMAIN } from "@/lib/tenant-data"
import { TENANT_LOGO, TENANT_DOMAIN } from "@/lib/tenant-data"

export function TenantAvatar({ name, size = "sm" }: { name: string; size?: "sm" | "md" }) {
  const domain = TENANT_DOMAIN[name]
  const clearbitSrc = domain ? `https://logo.clearbit.com/${domain}?size=64` : null
  const brandfetchSrc = domain ? `https://cdn.brandfetch.io/${domain}/w/64/h/64` : null
  const localSrc = TENANT_LOGO[name] || null
  const sources = [clearbitSrc, brandfetchSrc, localSrc].filter(Boolean) as string[]
  const [srcIdx, setSrcIdx] = React.useState(0)
  const src = sources[srcIdx] ?? null
  const initials = name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()
  const cls = size === "md"
    ? "h-9 w-9 rounded-full object-contain bg-background ring-1 ring-border/30 shrink-0"
    : "h-7 w-7 rounded-full object-contain bg-background ring-1 ring-border/30 shrink-0"
  const fallbackCls = size === "md"
    ? "h-9 w-9 rounded-full flex items-center justify-center text-xs font-medium text-primary-foreground shrink-0 ring-1 ring-border/30 bg-primary/80"
    : "h-7 w-7 rounded-full flex items-center justify-center text-xxs font-medium text-primary-foreground shrink-0 ring-1 ring-border/30 bg-primary/80"
  if (src) {
    return (
      <img src={src} alt={name}
        onError={() => setSrcIdx(i => i < sources.length - 1 ? i + 1 : sources.length)}
        className={cls} />
    )
  }
  return <div className={fallbackCls}>{initials}</div>
}

// ── Types ─────────────────────────────────────────────────────────────────────

type Stage = "Inquiry" | "Touring" | "Proposal" | "LOI" | "Legal" | "Lease Out" | "Executed"
type Status = "active" | "stalled" | "at-risk" | "executed"
type DealType = "New Deal" | "Renewal" | "Expansion" | "Termination" | "Assignment" | "Sublease"

export interface Deal {
  id: string
  tenant: string
  dealType: DealType
  asset: string
  floor: string
  space: string
  sf: number
  stage: Stage
  status: Status
  ner: number
  budgetNer: number
  npv?: number
  budgetNpv?: number
  lastUpdated: string
  contact?: string
  note?: string
  stalledDays?: number
  term?: number
  /** Chance the deal closes, 0 to 100. Falls back to a stage default. */
  probability?: number
  /** Who can see the deal. Everyone with access to the asset, unless set to the deal team. */
  privacy?: "everyone" | "team"
  /** Projected lease execution date, YYYY-MM-DD. */
  projectedExecution?: string
  /** Target commencement date, YYYY-MM-DD. */
  commencement?: string
}

// ── Mock data ─────────────────────────────────────────────────────────────────

export const DEALS: Deal[] = [
  { id:"d00", tenant:"Amazon.com",           dealType:"New Deal",  asset:"VTS Tower Headquarters", floor:"Fl. 8",      space:"Suite 0800", sf:18000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:98.00,  lastUpdated:"2026-08-25", contact:"Sarah Okonkwo · CBRE" },
  { id:"d01", tenant:"Starbucks Corporation",dealType:"New Deal",  asset:"VTS Tower Headquarters", floor:"",           space:"Suite 800",  sf:28500,  stage:"Legal",     status:"active",   ner:52.00, budgetNer:50.00,  lastUpdated:"2026-07-14", term:84,  contact:"Sarah Chen" },
  { id:"d02", tenant:"Apex Capital",         dealType:"Renewal",   asset:"Empire State Building",  floor:"Fl. 12",     space:"",           sf:45000,  stage:"Proposal",  status:"active",   ner:48.00, budgetNer:52.00,  lastUpdated:"2026-07-10", term:60,  contact:"Mark Torres",  note:"Counter awaiting response" },
  { id:"d03", tenant:"Meridian Health",      dealType:"New Deal",  asset:"VTS Tower Headquarters", floor:"",           space:"Suite 1800", sf:33000,  stage:"Lease Out", status:"stalled",  ner:55.00, budgetNer:55.00,  lastUpdated:"2026-06-26", term:120, contact:"Priya Nair",   stalledDays:18 },
  { id:"d04", tenant:"Atlas Group",          dealType:"Expansion", asset:"Salesforce Tower",       floor:"Fls. 2–3",   space:"",           sf:61000,  stage:"Proposal",  status:"at-risk",  ner:44.00, budgetNer:50.00,  lastUpdated:"2026-07-01", term:72,  contact:"James Wu",     note:"Considering competitor" },
  { id:"d05", tenant:"Vertex Studios",       dealType:"New Deal",  asset:"One Financial Plaza",    floor:"",           space:"Suite 600",  sf:19800,  stage:"LOI",       status:"active",   ner:58.00, budgetNer:56.00,  lastUpdated:"2026-07-15", term:48,  contact:"Laura Kim" },
  { id:"d06", tenant:"Bluewave LLC",         dealType:"New Deal",  asset:"Willis Tower",           floor:"",           space:"Suite 300",  sf:12400,  stage:"Lease Out", status:"active",   ner:51.00, budgetNer:51.00,   lastUpdated:"2026-07-12", term:36,  contact:"Tom Reyes" },
  { id:"d07", tenant:"Pfizer Inc.",          dealType:"Renewal",   asset:"30 Hudson Yards",        floor:"Fls. 18–20", space:"",           sf:88000,  stage:"LOI",       status:"active",   ner:62.00, budgetNer:60.00,  lastUpdated:"2026-07-09", term:120, contact:"Anna Brooks" },
  { id:"d08", tenant:"Morgan Stanley",       dealType:"New Deal",  asset:"One World Trade Center", floor:"",           space:"Suite 2200", sf:54000,  stage:"Touring",   status:"active",   ner:0,     budgetNer:68.00,  lastUpdated:"2026-07-13", term:84,  contact:"Derek Chan" },
  { id:"d09", tenant:"Deloitte LLP",         dealType:"Expansion", asset:"VTS Tower Headquarters", floor:"",           space:"Suite 500",  sf:43000,  stage:"Legal",     status:"active",   ner:72.00, budgetNer:70.00,  lastUpdated:"2026-07-15", term:60,  contact:"Sandra Li" },
  { id:"d10", tenant:"KPMG",                 dealType:"Renewal",   asset:"Empire State Building",  floor:"Fl. 34",     space:"Suite 3400", sf:117000, stage:"Proposal",  status:"stalled",  ner:49.00, budgetNer:55.00,  lastUpdated:"2026-06-20", term:96,  contact:"Paul Simmons", stalledDays:26, note:"Waiting on board approval" },
  { id:"d11", tenant:"Ernst & Young",        dealType:"New Deal",  asset:"Salesforce Tower",       floor:"Fl. 22",     space:"Suite 2200", sf:80100,  stage:"Proposal",  status:"active",   ner:58.00, budgetNer:57.00,  lastUpdated:"2026-07-08", term:72,  contact:"Claire Marsh" },
  { id:"d12", tenant:"HSBC Holdings",        dealType:"Renewal",   asset:"One Financial Plaza",    floor:"",           space:"Suite 900",  sf:69300,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:42.00,  lastUpdated:"2026-07-14", contact:"Frank Lee" },
  { id:"d13", tenant:"Latham & Watkins",     dealType:"New Deal",  asset:"30 Hudson Yards",        floor:"Fls. 14–15", space:"",           sf:119000, stage:"LOI",       status:"at-risk",  ner:65.00, budgetNer:66.00,  lastUpdated:"2026-07-03", term:60,  contact:"Grace Yu",     note:"Competitor offering lower TI" },
  { id:"d14", tenant:"JPMorgan Chase",       dealType:"Expansion", asset:"VTS Tower Headquarters", floor:"Fl. 6",      space:"",           sf:55800,  stage:"Legal",     status:"active",   ner:75.00, budgetNer:72.00,  lastUpdated:"2026-07-16", term:120, contact:"Ryan Patel" },
  { id:"d15", tenant:"Amazon.com",           dealType:"New Deal",  asset:"Willis Tower",           floor:"Fls. 4–6",   space:"",           sf:150000, stage:"Touring",   status:"active",   ner:0,     budgetNer:45.00,  lastUpdated:"2026-07-11", contact:"Mia Zhao" },
  { id:"d16", tenant:"WeWork",               dealType:"Renewal",   asset:"Transamerica Pyramid",   floor:"Fls. 10–12", space:"",           sf:36000,  stage:"Lease Out", status:"stalled",  ner:38.00, budgetNer:40.00,  lastUpdated:"2026-06-18", term:24,  contact:"Ethan Ross",   stalledDays:28, note:"Budget constraints" },
  { id:"d17", tenant:"Google LLC",           dealType:"New Deal",  asset:"200 Berkeley Street",    floor:"Fls. 5–8",   space:"",           sf:200000, stage:"LOI",       status:"active",   ner:82.00, budgetNer:80.00, lastUpdated:"2026-07-14", term:144, contact:"Nina Patel" },
  { id:"d18", tenant:"Tesla Inc.",           dealType:"New Deal",  asset:"One Peachtree Center",   floor:"",           space:"Suite 1100", sf:25000,  stage:"Proposal",  status:"active",   ner:35.00, budgetNer:33.00,   lastUpdated:"2026-07-07", term:60,  contact:"Omar Khalid" },
  { id:"d19", tenant:"Cisco Systems",        dealType:"Renewal",   asset:"Two Union Square",       floor:"Fls. 20–22", space:"",           sf:72000,  stage:"LOI",       status:"active",   ner:58.00, budgetNer:55.00,  lastUpdated:"2026-07-10", term:84,  contact:"Jenny Park" },
  { id:"d20", tenant:"Salesforce Inc.",      dealType:"Expansion", asset:"Salesforce Tower",       floor:"Fl. 30",     space:"",           sf:40000,  stage:"Legal",     status:"active",   ner:90.00, budgetNer:88.00,  lastUpdated:"2026-07-15", term:60,  contact:"Luis Garcia" },
  { id:"d21", tenant:"BlackRock",            dealType:"New Deal",  asset:"One World Trade Center", floor:"Fls. 50–52", space:"",           sf:95000,  stage:"Proposal",  status:"at-risk",  ner:78.00, budgetNer:80.00,  lastUpdated:"2026-06-30", term:120, contact:"Kate Morrison", note:"Slow on responses" },
  { id:"d22", tenant:"Goldman Sachs",        dealType:"Renewal",   asset:"30 Hudson Yards",        floor:"Fls. 5–9",   space:"",           sf:185000, stage:"Executed",  status:"executed", ner:88.00, budgetNer:85.00, lastUpdated:"2026-07-01", term:120, contact:"Adam Chen" },
  { id:"d23", tenant:"McKinsey & Co.",       dealType:"New Deal",  asset:"Empire State Building",  floor:"",           space:"Suite 4200", sf:32000,  stage:"LOI",       status:"active",   ner:71.00, budgetNer:70.00,  lastUpdated:"2026-07-13", term:72,  contact:"Tara Singh" },
  { id:"d24", tenant:"Spotify",              dealType:"New Deal",  asset:"200 Berkeley Street",    floor:"",           space:"Suite 700",  sf:18500,  stage:"Touring",   status:"active",   ner:0,     budgetNer:76.00,  lastUpdated:"2026-07-15", contact:"Ben Walsh" },
  { id:"d25", tenant:"Airbnb",               dealType:"New Deal",  asset:"Salesforce Tower",       floor:"Fl. 25",     space:"",           sf:22000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:82.00,  lastUpdated:"2026-07-16", contact:"Lily Chen" },
  { id:"d26", tenant:"Stripe",               dealType:"Expansion", asset:"Two Union Square",       floor:"Fl. 15",     space:"",           sf:15000,  stage:"Proposal",  status:"active",   ner:62.00, budgetNer:60.00,   lastUpdated:"2026-07-12", term:48,  contact:"Raj Mehta" },
  { id:"d27", tenant:"Twitter/X",            dealType:"Renewal",   asset:"Salesforce Tower",       floor:"Fls. 10–12", space:"",           sf:65000,  stage:"LOI",       status:"stalled",  ner:45.00, budgetNer:52.00,  lastUpdated:"2026-06-15", term:36,  contact:"Dana Fox",     stalledDays:31, note:"Seeking major concessions" },
  { id:"d28", tenant:"Uber Technologies",    dealType:"New Deal",  asset:"One Peachtree Center",   floor:"",           space:"Suite 800",  sf:30000,  stage:"Proposal",  status:"active",   ner:38.00, budgetNer:36.00,  lastUpdated:"2026-07-09", term:60,  contact:"Kai Brown" },
  { id:"d29", tenant:"Microsoft",            dealType:"New Deal",  asset:"One World Trade Center", floor:"Fls. 60–65", space:"",           sf:250000, stage:"Legal",     status:"active",   ner:92.00, budgetNer:90.00, lastUpdated:"2026-07-14", term:180, contact:"Helen Chow" },
  { id:"d30", tenant:"Meta Platforms",       dealType:"Expansion", asset:"30 Hudson Yards",        floor:"Fls. 25–28", space:"",           sf:130000, stage:"Executed",  status:"executed", ner:75.00, budgetNer:73.00,  lastUpdated:"2026-06-28", term:96,  contact:"Sean Park" },
  // Additional deals to round out thin assets
  { id:"d31", tenant:"Dropbox Inc.",         dealType:"New Deal",  asset:"Transamerica Pyramid",   floor:"Fls. 5–6",   space:"",           sf:22000,  stage:"Proposal",  status:"active",   ner:36.00, budgetNer:35.00,   lastUpdated:"2026-07-11", term:60,  contact:"James Okafor" },
  { id:"d32", tenant:"Notion Labs",          dealType:"New Deal",  asset:"Transamerica Pyramid",   floor:"",           space:"Suite 1200", sf:8500,   stage:"Touring",   status:"active",   ner:0,     budgetNer:34.00,   lastUpdated:"2026-07-16", contact:"Amy Lin" },
  { id:"d33", tenant:"Morningstar Inc.",     dealType:"Renewal",   asset:"Willis Tower",           floor:"Fl. 42",     space:"Suite 4200", sf:31000,  stage:"LOI",       status:"active",   ner:47.00, budgetNer:46.00,  lastUpdated:"2026-07-10", term:84,  contact:"David Kim" },
  { id:"d34", tenant:"Fidelity Investments", dealType:"New Deal",  asset:"One Financial Plaza",    floor:"Fls. 14–15", space:"",           sf:58000,  stage:"Proposal",  status:"active",   ner:44.00, budgetNer:43.00,  lastUpdated:"2026-07-09", term:96,  contact:"Rachel Wong" },
  { id:"d35", tenant:"Tableau Software",     dealType:"Expansion", asset:"Two Union Square",       floor:"Fls. 12–13", space:"",           sf:28000,  stage:"LOI",       status:"active",   ner:55.00, budgetNer:54.00,  lastUpdated:"2026-07-14", term:60,  contact:"Chris Lee" },
  { id:"d36", tenant:"NCR Corporation",      dealType:"Renewal",   asset:"One Peachtree Center",   floor:"Fls. 8–9",   space:"",           sf:47000,  stage:"Legal",     status:"active",   ner:32.00, budgetNer:31.00,  lastUpdated:"2026-07-15", term:120, contact:"Maya Patel" },
  { id:"d37", tenant:"Wayfair Inc.",         dealType:"New Deal",  asset:"200 Berkeley Street",    floor:"",           space:"Suite 1500", sf:24000,  stage:"Proposal",  status:"active",   ner:70.00, budgetNer:68.00,  lastUpdated:"2026-07-08", term:72,  contact:"Sam Rivera" },

  // VTS Tower Headquarters — fill to 10 (need 5 more: d38–d42, 2 priority)
  { id:"d38", tenant:"Accenture",            dealType:"Renewal",   asset:"VTS Tower Headquarters", floor:"Fl. 11",     space:"Suite 1100", sf:37000,  stage:"LOI",       status:"active",   ner:68.00, budgetNer:67.00,  lastUpdated:"2026-07-13", term:72,  contact:"Diane Park" },
  { id:"d39", tenant:"Hogan Lovells",        dealType:"New Deal",  asset:"VTS Tower Headquarters", floor:"",           space:"Suite 2400", sf:29000,  stage:"Proposal",  status:"stalled",  ner:71.00, budgetNer:72.00,  lastUpdated:"2026-07-01", term:60,  contact:"Ross Egan",    stalledDays:14 },
  { id:"d40", tenant:"Boston Consulting Grp",dealType:"New Deal",  asset:"VTS Tower Headquarters", floor:"",           space:"Suite 1900", sf:21500,  stage:"Touring",   status:"at-risk",  ner:0,     budgetNer:78.00,  lastUpdated:"2026-06-28", contact:"Fiona Walsh",  note:"Competitor shortlisted" },
  { id:"d41", tenant:"Workday Inc.",         dealType:"New Deal",  asset:"VTS Tower Headquarters", floor:"",           space:"Suite 700",  sf:16800,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:74.00,  lastUpdated:"2026-07-16", contact:"Kevin Ho" },
  { id:"d42", tenant:"Palantir Technologies",dealType:"Expansion", asset:"VTS Tower Headquarters", floor:"Fl. 4",      space:"",           sf:12200,  stage:"Lease Out", status:"active",   ner:76.00, budgetNer:75.00,   lastUpdated:"2026-07-14", term:48,  contact:"Zara Patel" },

  // Empire State Building — fill to 10 (need 7 more: d43–d49, 2 priority)
  { id:"d43", tenant:"Verizon",              dealType:"Renewal",   asset:"Empire State Building",  floor:"Fl. 27",     space:"Suite 2700", sf:68000,  stage:"Proposal",  status:"stalled",  ner:53.00, budgetNer:58.00,  lastUpdated:"2026-06-23", term:84,  contact:"Glen Marsh",   stalledDays:22, note:"Awaiting board sign-off" },
  { id:"d44", tenant:"PVH Corp",             dealType:"New Deal",  asset:"Empire State Building",  floor:"Fl. 18",     space:"Suite 1800", sf:44000,  stage:"Touring",   status:"active",   ner:0,     budgetNer:56.00,  lastUpdated:"2026-07-06", contact:"Naomi Torres" },
  { id:"d45", tenant:"Citi",                 dealType:"New Deal",  asset:"Empire State Building",  floor:"Fls. 20–21", space:"",           sf:82000,  stage:"LOI",       status:"active",   ner:60.00, budgetNer:58.00,  lastUpdated:"2026-07-13", term:96,  contact:"Hugo Kim" },
  { id:"d46", tenant:"Marsh & McLennan",     dealType:"Renewal",   asset:"Empire State Building",  floor:"Fl. 31",     space:"Suite 3100", sf:51000,  stage:"Legal",     status:"active",   ner:62.00, budgetNer:61.00,  lastUpdated:"2026-07-15", term:60,  contact:"Irene Wu" },
  { id:"d47", tenant:"PwC",                  dealType:"Expansion", asset:"Empire State Building",  floor:"Fl. 14",     space:"",           sf:38500,  stage:"Lease Out", status:"active",   ner:65.00, budgetNer:63.00,  lastUpdated:"2026-07-14", term:72,  contact:"Sam Obi" },
  { id:"d48", tenant:"L'Oreal USA",          dealType:"New Deal",  asset:"Empire State Building",  floor:"",           space:"Suite 1500", sf:27000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:54.00,  lastUpdated:"2026-07-16", contact:"Clara Bain" },
  { id:"d49", tenant:"Conde Nast",           dealType:"New Deal",  asset:"Empire State Building",  floor:"",           space:"Suite 3800", sf:33000,  stage:"Proposal",  status:"active",   ner:58.00, budgetNer:57.00,  lastUpdated:"2026-07-10", term:60,  contact:"Emma Stone" },

  // Salesforce Tower — fill to 10 (need 5 more: d50–d54, 1 priority)
  { id:"d50", tenant:"Lyft",                 dealType:"New Deal",  asset:"Salesforce Tower",       floor:"",           space:"Suite 1400", sf:18500,  stage:"Touring",   status:"stalled",  ner:0,     budgetNer:80.00,  lastUpdated:"2026-07-03", contact:"Toni Walsh",   stalledDays:12 },
  { id:"d51", tenant:"Adobe Systems",        dealType:"Expansion", asset:"Salesforce Tower",       floor:"Fls. 35–36", space:"",           sf:62000,  stage:"Legal",     status:"active",   ner:94.00, budgetNer:92.00,  lastUpdated:"2026-07-15", term:120, contact:"Jen Lai" },
  { id:"d52", tenant:"Snap Inc.",            dealType:"New Deal",  asset:"Salesforce Tower",       floor:"",           space:"Suite 2100", sf:22000,  stage:"Proposal",  status:"active",   ner:85.00, budgetNer:83.00,  lastUpdated:"2026-07-11", term:48,  contact:"Noah Carr" },
  { id:"d53", tenant:"OpenAI",               dealType:"New Deal",  asset:"Salesforce Tower",       floor:"Fls. 28–29", space:"",           sf:48000,  stage:"LOI",       status:"active",   ner:100.00,budgetNer:98.00,  lastUpdated:"2026-07-14", term:60,  contact:"Aria Chen" },
  { id:"d54", tenant:"Cloudflare",           dealType:"New Deal",  asset:"Salesforce Tower",       floor:"",           space:"Suite 1700", sf:14500,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:88.00,  lastUpdated:"2026-07-16", contact:"Pete Lam" },

  // One Financial Plaza — fill to 10 (need 7 more: d55–d61, 3 priority)
  { id:"d55", tenant:"State Street Corp",    dealType:"Renewal",   asset:"One Financial Plaza",    floor:"Fls. 8–10",  space:"",           sf:91000,  stage:"Proposal",  status:"at-risk",  ner:40.00, budgetNer:45.00,  lastUpdated:"2026-06-29", term:84,  contact:"Bill Nguyen",  note:"Budget cuts may reduce footprint" },
  { id:"d56", tenant:"Liberty Mutual",       dealType:"New Deal",  asset:"One Financial Plaza",    floor:"Fls. 18–19", space:"",           sf:73000,  stage:"LOI",       status:"stalled",  ner:43.00, budgetNer:44.00,  lastUpdated:"2026-07-01", term:96,  contact:"Ana Reyes",    stalledDays:16 },
  { id:"d57", tenant:"John Hancock",         dealType:"New Deal",  asset:"One Financial Plaza",    floor:"",           space:"Suite 1100", sf:38000,  stage:"Touring",   status:"stalled",  ner:0,     budgetNer:41.00,  lastUpdated:"2026-06-25", contact:"Mike Dunn",    stalledDays:21 },
  { id:"d58", tenant:"Putnam Investments",   dealType:"Expansion", asset:"One Financial Plaza",    floor:"Fl. 7",      space:"",           sf:22000,  stage:"Proposal",  status:"active",   ner:46.00, budgetNer:45.00,   lastUpdated:"2026-07-12", term:60,  contact:"Dana Kim" },
  { id:"d59", tenant:"Wellington Mgmt",      dealType:"New Deal",  asset:"One Financial Plaza",    floor:"",           space:"Suite 2200", sf:57000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:47.00,  lastUpdated:"2026-07-16", contact:"Meg Liu" },
  { id:"d60", tenant:"MFS Investment Mgmt",  dealType:"Renewal",   asset:"One Financial Plaza",    floor:"Fl. 13",     space:"Suite 1300", sf:34000,  stage:"Lease Out", status:"active",   ner:48.00, budgetNer:47.00,  lastUpdated:"2026-07-13", term:72,  contact:"Rob Chan" },
  { id:"d61", tenant:"Nuveen",               dealType:"New Deal",  asset:"One Financial Plaza",    floor:"",           space:"Suite 900",  sf:19500,  stage:"Legal",     status:"active",   ner:50.00, budgetNer:49.00,   lastUpdated:"2026-07-14", term:48,  contact:"Cass Hill" },

  // Willis Tower — fill to 10 (need 7 more: d62–d68, 4 priority)
  { id:"d62", tenant:"United Airlines",      dealType:"Renewal",   asset:"Willis Tower",           floor:"Fls. 11–14", space:"",           sf:124000, stage:"Proposal",  status:"stalled",  ner:42.00, budgetNer:48.00,  lastUpdated:"2026-06-21", term:96,  contact:"Paul Reed",    stalledDays:24, note:"Cost-reduction program pausing decision" },
  { id:"d63", tenant:"Exelon",               dealType:"New Deal",  asset:"Willis Tower",           floor:"Fls. 5–6",   space:"",           sf:56000,  stage:"LOI",       status:"at-risk",  ner:46.00, budgetNer:49.00,  lastUpdated:"2026-07-02", term:72,  contact:"Lea Phan",     note:"Actively viewing competitor building" },
  { id:"d64", tenant:"Hyatt Hotels",         dealType:"Expansion", asset:"Willis Tower",           floor:"",           space:"Suite 2200", sf:17000,  stage:"Touring",   status:"stalled",  ner:0,     budgetNer:46.00,   lastUpdated:"2026-07-03", contact:"Bea Kim",      stalledDays:13 },
  { id:"d65", tenant:"Aon plc",              dealType:"Renewal",   asset:"Willis Tower",           floor:"Fls. 42–44", space:"",           sf:98000,  stage:"Proposal",  status:"stalled",  ner:50.00, budgetNer:52.00,  lastUpdated:"2026-06-29", term:60,  contact:"Mara Voss",    stalledDays:17 },
  { id:"d66", tenant:"Kraft Heinz",          dealType:"New Deal",  asset:"Willis Tower",           floor:"",           space:"Suite 1800", sf:29000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:44.00,  lastUpdated:"2026-07-16", contact:"Ivan Park" },
  { id:"d67", tenant:"Abbott Laboratories",  dealType:"New Deal",  asset:"Willis Tower",           floor:"Fls. 7–8",   space:"",           sf:62000,  stage:"Legal",     status:"active",   ner:53.00, budgetNer:52.00,  lastUpdated:"2026-07-15", term:120, contact:"Lena Braun" },
  { id:"d68", tenant:"Grainger",             dealType:"Renewal",   asset:"Willis Tower",           floor:"Fl. 9",      space:"Suite 900",  sf:41000,  stage:"Lease Out", status:"active",   ner:48.00, budgetNer:47.00,  lastUpdated:"2026-07-13", term:60,  contact:"Sal Torres" },

  // 30 Hudson Yards — fill to 10 (need 6 more: d69–d74, 3 priority)
  { id:"d69", tenant:"Apollo Global Mgmt",   dealType:"New Deal",  asset:"30 Hudson Yards",        floor:"Fls. 40–41", space:"",           sf:58000,  stage:"Proposal",  status:"at-risk",  ner:90.00, budgetNer:95.00,  lastUpdated:"2026-07-01", term:84,  contact:"Leo Hart",     note:"Evaluating Hudson Yards competitor" },
  { id:"d70", tenant:"KKR & Co.",            dealType:"Expansion", asset:"30 Hudson Yards",        floor:"Fls. 12–13", space:"",           sf:44000,  stage:"LOI",       status:"stalled",  ner:88.00, budgetNer:90.00,  lastUpdated:"2026-06-27", term:72,  contact:"Jin Yu",       stalledDays:19 },
  { id:"d71", tenant:"Blackstone",           dealType:"New Deal",  asset:"30 Hudson Yards",        floor:"",           space:"Suite 2800", sf:32000,  stage:"Touring",   status:"stalled",  ner:0,     budgetNer:92.00,  lastUpdated:"2026-07-02", contact:"Vera Kim",     stalledDays:15 },
  { id:"d72", tenant:"Citi Private Bank",    dealType:"New Deal",  asset:"30 Hudson Yards",        floor:"Fls. 22–23", space:"",           sf:77000,  stage:"Legal",     status:"active",   ner:86.00, budgetNer:84.00,  lastUpdated:"2026-07-15", term:120, contact:"Elsa Park" },
  { id:"d73", tenant:"Deutsche Bank",        dealType:"New Deal",  asset:"30 Hudson Yards",        floor:"",           space:"Suite 3300", sf:24000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:88.00,  lastUpdated:"2026-07-16", contact:"Carl Braun" },
  { id:"d74", tenant:"Wells Fargo",          dealType:"New Deal",  asset:"30 Hudson Yards",        floor:"Fls. 36–37", space:"",           sf:91000,  stage:"Lease Out", status:"active",   ner:82.00, budgetNer:80.00,  lastUpdated:"2026-07-14", term:96,  contact:"Tara Moon" },

  // One World Trade Center — fill to 10 (need 7 more: d75–d81, 2 priority)
  { id:"d75", tenant:"Conde Nast (WTC)",     dealType:"Renewal",   asset:"One World Trade Center", floor:"Fls. 20–24", space:"",           sf:186000, stage:"Proposal",  status:"at-risk",  ner:70.00, budgetNer:75.00, lastUpdated:"2026-06-30", term:120, contact:"Holly Dean",   note:"Content budget cuts threatening renewal" },
  { id:"d76", tenant:"Spotify (WTC)",        dealType:"New Deal",  asset:"One World Trade Center", floor:"",           space:"Suite 4100", sf:28000,  stage:"Touring",   status:"stalled",  ner:0,     budgetNer:72.00,  lastUpdated:"2026-07-04", contact:"Yuki Sato",    stalledDays:11 },
  { id:"d77", tenant:"Amazon Web Services",  dealType:"New Deal",  asset:"One World Trade Center", floor:"Fls. 30–32", space:"",           sf:112000, stage:"LOI",       status:"active",   ner:88.00, budgetNer:86.00,  lastUpdated:"2026-07-14", term:144, contact:"Priya Gill" },
  { id:"d78", tenant:"American Express",     dealType:"Expansion", asset:"One World Trade Center", floor:"Fl. 41",     space:"",           sf:43000,  stage:"Proposal",  status:"active",   ner:74.00, budgetNer:73.00,  lastUpdated:"2026-07-11", term:72,  contact:"Jon Fields" },
  { id:"d79", tenant:"LinkedIn",             dealType:"New Deal",  asset:"One World Trade Center", floor:"Fls. 44–45", space:"",           sf:68000,  stage:"Legal",     status:"active",   ner:80.00, budgetNer:78.00,  lastUpdated:"2026-07-15", term:84,  contact:"May Chen" },
  { id:"d80", tenant:"ByteDance",            dealType:"New Deal",  asset:"One World Trade Center", floor:"",           space:"Suite 5500", sf:35000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:76.00,  lastUpdated:"2026-07-16", contact:"Andy Xu" },
  { id:"d81", tenant:"Cloudflare (WTC)",     dealType:"Expansion", asset:"One World Trade Center", floor:"Fl. 38",     space:"",           sf:17000,  stage:"Lease Out", status:"active",   ner:78.00, budgetNer:76.00,  lastUpdated:"2026-07-13", term:36,  contact:"Sky Liu" },

  // Transamerica Pyramid — fill to 10 (need 7 more: d82–d88, 3 priority)
  { id:"d82", tenant:"DocuSign",             dealType:"Renewal",   asset:"Transamerica Pyramid",   floor:"Fls. 14–15", space:"",           sf:41000,  stage:"Proposal",  status:"at-risk",  ner:34.00, budgetNer:38.00,  lastUpdated:"2026-07-02", term:60,  contact:"Nate Cody",    note:"Remote-work policy limiting footprint" },
  { id:"d83", tenant:"Levi Strauss",         dealType:"New Deal",  asset:"Transamerica Pyramid",   floor:"Fls. 8–9",   space:"",           sf:28000,  stage:"LOI",       status:"stalled",  ner:36.00, budgetNer:37.00,  lastUpdated:"2026-07-02", term:72,  contact:"Rosa Vega",    stalledDays:14 },
  { id:"d84", tenant:"Twitter/X (Pyramid)",  dealType:"Renewal",   asset:"Transamerica Pyramid",   floor:"",           space:"Suite 600",  sf:15000,  stage:"Touring",   status:"at-risk",  ner:0,     budgetNer:35.00,   lastUpdated:"2026-06-27", contact:"Jay Obi",      note:"Cost-cutting may force relocation" },
  { id:"d85", tenant:"Gap Inc.",             dealType:"Renewal",   asset:"Transamerica Pyramid",   floor:"Fl. 18",     space:"Suite 1800", sf:22000,  stage:"Legal",     status:"active",   ner:38.00, budgetNer:37.00,   lastUpdated:"2026-07-14", term:48,  contact:"Flo Marsh" },
  { id:"d86", tenant:"Charles Schwab",       dealType:"New Deal",  asset:"Transamerica Pyramid",   floor:"",           space:"Suite 2000", sf:33000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:39.00,  lastUpdated:"2026-07-16", contact:"Owen Lee" },
  { id:"d87", tenant:"First Republic",       dealType:"Expansion", asset:"Transamerica Pyramid",   floor:"Fl. 7",      space:"",           sf:19000,  stage:"Proposal",  status:"active",   ner:40.00, budgetNer:39.00,   lastUpdated:"2026-07-11", term:60,  contact:"Kay Dunn" },
  { id:"d88", tenant:"Ripple Labs",          dealType:"New Deal",  asset:"Transamerica Pyramid",   floor:"",           space:"Suite 1000", sf:11500,  stage:"Lease Out", status:"active",   ner:42.00, budgetNer:41.00,   lastUpdated:"2026-07-13", term:36,  contact:"Cam Yee" },

  // 200 Berkeley Street — fill to 10 (need 7 more: d89–d95, 4 priority)
  { id:"d89", tenant:"Vertex Pharmaceuticals",dealType:"New Deal", asset:"200 Berkeley Street",    floor:"Fls. 10–11", space:"",           sf:55000,  stage:"Proposal",  status:"at-risk",  ner:68.00, budgetNer:74.00,  lastUpdated:"2026-07-01", term:84,  contact:"Dana Lu",      note:"Budget reduced; reconsidering square footage" },
  { id:"d90", tenant:"Rapid7",               dealType:"Renewal",   asset:"200 Berkeley Street",    floor:"Fl. 6",      space:"Suite 600",  sf:23000,  stage:"LOI",       status:"stalled",  ner:74.00, budgetNer:76.00,  lastUpdated:"2026-06-30", term:48,  contact:"Leo Quinn",    stalledDays:16 },
  { id:"d91", tenant:"Brightcove",           dealType:"Renewal",   asset:"200 Berkeley Street",    floor:"",           space:"Suite 400",  sf:14000,  stage:"Touring",   status:"stalled",  ner:0,     budgetNer:72.00,  lastUpdated:"2026-06-24", contact:"Nia Walsh",    stalledDays:22 },
  { id:"d92", tenant:"DraftKings",           dealType:"New Deal",  asset:"200 Berkeley Street",    floor:"",           space:"Suite 900",  sf:18500,  stage:"Proposal",  status:"stalled",  ner:78.00, budgetNer:79.00,  lastUpdated:"2026-07-03", term:60,  contact:"Reed Fox",     stalledDays:13 },
  { id:"d93", tenant:"Liberty Mutual (Berk)",dealType:"Renewal",   asset:"200 Berkeley Street",    floor:"Fls. 3–4",   space:"",           sf:48000,  stage:"Legal",     status:"active",   ner:73.00, budgetNer:72.00,  lastUpdated:"2026-07-15", term:60,  contact:"Phil Ross" },
  { id:"d94", tenant:"Biogen",               dealType:"Expansion", asset:"200 Berkeley Street",    floor:"Fls. 12–13", space:"",           sf:66000,  stage:"Lease Out", status:"active",   ner:82.00, budgetNer:80.00,  lastUpdated:"2026-07-14", term:120, contact:"Erin Ho" },
  { id:"d95", tenant:"Acadian Asset Mgmt",   dealType:"New Deal",  asset:"200 Berkeley Street",    floor:"",           space:"Suite 200",  sf:9500,   stage:"Inquiry",   status:"active",   ner:0,     budgetNer:76.00,   lastUpdated:"2026-07-16", contact:"Amy Cole" },

  // One Peachtree Center — fill to 10 (need 7 more: d96–d102, 4 priority)
  { id:"d96", tenant:"Cox Enterprises",      dealType:"Renewal",   asset:"One Peachtree Center",   floor:"Fls. 20–22", space:"",           sf:78000,  stage:"Proposal",  status:"at-risk",  ner:30.00, budgetNer:34.00,  lastUpdated:"2026-07-02", term:60,  contact:"Tom Ellis",    note:"Consolidating to reduce footprint by 30%" },
  { id:"d97", tenant:"Equifax",              dealType:"New Deal",  asset:"One Peachtree Center",   floor:"Fls. 14–15", space:"",           sf:52000,  stage:"LOI",       status:"stalled",  ner:33.00, budgetNer:34.00,  lastUpdated:"2026-06-27", term:72,  contact:"Bea Torres",   stalledDays:20 },
  { id:"d98", tenant:"Delta Air Lines",      dealType:"Expansion", asset:"One Peachtree Center",   floor:"",           space:"Suite 1600", sf:24000,  stage:"Touring",   status:"stalled",  ner:0,     budgetNer:32.00,   lastUpdated:"2026-07-02", contact:"Ron Shaw",     stalledDays:14 },
  { id:"d99", tenant:"Invesco",              dealType:"New Deal",  asset:"One Peachtree Center",   floor:"Fl. 10",     space:"Suite 1000", sf:31000,  stage:"Proposal",  status:"stalled",  ner:35.00, budgetNer:35.00,  lastUpdated:"2026-07-04", term:60,  contact:"Lia Park",     stalledDays:11 },
  { id:"d100",tenant:"Norfolk Southern",     dealType:"Renewal",   asset:"One Peachtree Center",   floor:"Fls. 24–26", space:"",           sf:91000,  stage:"Legal",     status:"active",   ner:34.00, budgetNer:33.00,  lastUpdated:"2026-07-15", term:120, contact:"Walt Gray" },
  { id:"d101",tenant:"Truist Financial",     dealType:"Expansion", asset:"One Peachtree Center",   floor:"Fls. 4–5",   space:"",           sf:44000,  stage:"Lease Out", status:"active",   ner:36.00, budgetNer:35.00,  lastUpdated:"2026-07-14", term:84,  contact:"Faye Kim" },
  { id:"d102",tenant:"GE Digital",           dealType:"New Deal",  asset:"One Peachtree Center",   floor:"",           space:"Suite 1200", sf:17000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:33.00,   lastUpdated:"2026-07-16", contact:"Sean Marsh" },

  // Two Union Square — fill to 10 (need 7 more: d103–d109, 3 priority)
  { id:"d103",tenant:"Alaska Airlines",      dealType:"Renewal",   asset:"Two Union Square",       floor:"Fls. 16–17", space:"",           sf:54000,  stage:"Proposal",  status:"at-risk",  ner:50.00, budgetNer:56.00,  lastUpdated:"2026-07-01", term:60,  contact:"Deb Wren",     note:"Downsizing post-merger; cutting 20% of footprint" },
  { id:"d104",tenant:"F5 Networks",          dealType:"New Deal",  asset:"Two Union Square",       floor:"Fls. 8–9",   space:"",           sf:38000,  stage:"LOI",       status:"stalled",  ner:58.00, budgetNer:59.00,  lastUpdated:"2026-06-30", term:72,  contact:"Ty Olsen",     stalledDays:15 },
  { id:"d105",tenant:"Weyerhaeuser",         dealType:"New Deal",  asset:"Two Union Square",       floor:"",           space:"Suite 1400", sf:29000,  stage:"Touring",   status:"stalled",  ner:0,     budgetNer:55.00,  lastUpdated:"2026-06-24", contact:"Les Craig",    stalledDays:23 },
  { id:"d106",tenant:"Expeditors Intl",      dealType:"Expansion", asset:"Two Union Square",       floor:"Fl. 11",     space:"",           sf:21000,  stage:"Legal",     status:"active",   ner:60.00, budgetNer:59.00,  lastUpdated:"2026-07-15", term:48,  contact:"Cleo Park" },
  { id:"d107",tenant:"T-Mobile",             dealType:"New Deal",  asset:"Two Union Square",       floor:"Fls. 4–5",   space:"",           sf:47000,  stage:"Proposal",  status:"active",   ner:62.00, budgetNer:61.00,  lastUpdated:"2026-07-11", term:60,  contact:"Mia Ross" },
  { id:"d108",tenant:"Nordstrom",            dealType:"Expansion", asset:"Two Union Square",       floor:"",           space:"Suite 2500", sf:16000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:58.00,   lastUpdated:"2026-07-16", contact:"Bex Lane" },
  { id:"d109",tenant:"REI Co-op",            dealType:"New Deal",  asset:"Two Union Square",       floor:"Fls. 6–7",   space:"",           sf:34000,  stage:"Lease Out", status:"active",   ner:57.00, budgetNer:56.00,  lastUpdated:"2026-07-13", term:72,  contact:"Gil Tran" },
  // Amazon family pipeline
  { id:"d200",tenant:"Amazon.com Inc.",      dealType:"Expansion", asset:"30 Hudson Yards",        floor:"Fl. 41",     space:"Suite 4100", sf:25000,  stage:"Proposal",  status:"active",   ner:82.00, budgetNer:80.00,  lastUpdated:"2026-08-18", term:96,  contact:"Dana Ruiz · JLL" },
  { id:"d201",tenant:"Amazon.com Inc.",      dealType:"Renewal",   asset:"VTS Tower Headquarters", floor:"Fl. 11",     space:"Suite 1100", sf:18000,  stage:"Proposal",  status:"at-risk",  ner:88.00, budgetNer:92.00,  lastUpdated:"2026-08-12", term:60,  contact:"Sarah Okonkwo · CBRE", note:"Tenant marked not renewing" },
  { id:"d202",tenant:"Amazon Web Services",  dealType:"Expansion", asset:"Salesforce Tower",       floor:"Fls. 26–27", space:"",           sf:45000,  stage:"Touring",   status:"active",   ner:0,     budgetNer:98.00,  lastUpdated:"2026-08-21", contact:"Priya Gill" },
  { id:"d203",tenant:"Amazon Web Services",  dealType:"New Deal",  asset:"200 Berkeley Street",    floor:"Fl. 16",     space:"Suite 1600", sf:22000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:70.00,  lastUpdated:"2026-08-27", contact:"Priya Gill" },
  { id:"d204",tenant:"Whole Foods Market",   dealType:"New Deal",  asset:"One Peachtree Center",   floor:"Ground",     space:"Retail G-01",sf:28000,  stage:"LOI",       status:"active",   ner:41.00, budgetNer:40.00,  lastUpdated:"2026-08-09", term:180, contact:"Ken Ortiz · Cushman" },
  { id:"d205",tenant:"Twitch Interactive",   dealType:"New Deal",  asset:"Two Union Square",       floor:"Fl. 20",     space:"Suite 2000", sf:18000,  stage:"Legal",     status:"active",   ner:58.00, budgetNer:57.00,  lastUpdated:"2026-08-15", term:84,  contact:"Rae Kim" },
  { id:"d206",tenant:"Audible, Inc.",        dealType:"Renewal",   asset:"Empire State Building",  floor:"Fl. 44",     space:"Suite 4401", sf:26000,  stage:"Lease Out", status:"stalled",  ner:86.00, budgetNer:90.00,  lastUpdated:"2026-07-28", term:60,  contact:"Mark Torres", stalledDays:21 },
  { id:"d207",tenant:"Zappos.com LLC",       dealType:"Expansion", asset:"Transamerica Pyramid",   floor:"Fl. 19",     space:"Suite 1900", sf:8000,   stage:"Proposal",  status:"active",   ner:63.00, budgetNer:64.00,  lastUpdated:"2026-08-03", term:60,  contact:"Tess Nguyen" },
  // Port Newark Distribution Center and Harbor Square Mall
  { id:"d208",tenant:"Medline Industries",   dealType:"Expansion", asset:"Port Newark Distribution Center", floor:"",  space:"Expansion pad", sf:96000, stage:"Proposal",  status:"active",   ner:17.25, budgetNer:17.50,  lastUpdated:"2026-08-28", term:120, contact:"Carla Mendez" },
  { id:"d209",tenant:"Medline Industries",   dealType:"Renewal",   asset:"Port Newark Distribution Center", floor:"",  space:"Bldg 1",        sf:412000,stage:"Touring",   status:"active",   ner:0,     budgetNer:17.80,  lastUpdated:"2026-08-20", contact:"Carla Mendez" },
  { id:"d210",tenant:"Ryder System",         dealType:"New Deal",  asset:"Port Newark Distribution Center", floor:"",  space:"Trailer yard",  sf:40000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:2.60,   lastUpdated:"2026-08-24", contact:"Ian Brooks" },
  { id:"d211",tenant:"Marshalls",            dealType:"Renewal",   asset:"Harbor Square Mall",    floor:"",           space:"Suite A2",   sf:26500,  stage:"LOI",       status:"active",   ner:15.50, budgetNer:16.00,  lastUpdated:"2026-08-26", term:60,  contact:"Dina Cole" },
  { id:"d212",tenant:"Planet Fitness",       dealType:"Expansion", asset:"Harbor Square Mall",    floor:"",           space:"Suite B5",   sf:6800,   stage:"Proposal",  status:"active",   ner:15.00, budgetNer:15.50,  lastUpdated:"2026-08-22", term:84,  contact:"Omar Reyes" },
  { id:"d213",tenant:"Verizon",              dealType:"Renewal",   asset:"Harbor Square Mall",    floor:"",           space:"Suite C1",   sf:3100,   stage:"Touring",   status:"at-risk",  ner:0,     budgetNer:46.00,  lastUpdated:"2026-08-12", contact:"Lena Park", note:"Lease expires Jun 30, 2027" },
  { id:"d214",tenant:"Sweetgreen",           dealType:"New Deal",  asset:"Harbor Square Mall",    floor:"",           space:"Suite C5",   sf:2400,   stage:"Inquiry",   status:"active",   ner:0,     budgetNer:40.00,  lastUpdated:"2026-08-25", contact:"Joe Barrett" },
  { id:"d215",tenant:"Burlington Stores",    dealType:"Renewal",   asset:"Harbor Square Mall",    floor:"",           space:"Suite A1",   sf:38000,  stage:"Inquiry",   status:"active",   ner:0,     budgetNer:14.50,  lastUpdated:"2026-08-18", contact:"Tara Webb" },
  // Meadowlands, Lehigh, Ontario and Alliance
  { id:"d216",tenant:"DHL Supply Chain", dealType:"Renewal", asset:"Meadowlands Logistics Center", floor:"", space:"Suite 200", sf:180000, stage:"Proposal", status:"at-risk", ner:15.50, budgetNer:15.75, lastUpdated:"2026-12-02", term:84, contact:"Reggie Cole", note:"Tenant testing the market" },
  { id:"d217",tenant:"Chewy", dealType:"New Deal", asset:"Meadowlands Logistics Center", floor:"", space:"Suite 300", sf:150000, stage:"Touring", status:"active", ner:0.00, budgetNer:16.00, lastUpdated:"2026-12-09", contact:"Anita Rao" },
  { id:"d218",tenant:"Wayfair Inc.", dealType:"Expansion", asset:"Meadowlands Logistics Center", floor:"", space:"Suite 300", sf:75000, stage:"Inquiry", status:"active", ner:0.00, budgetNer:16.00, lastUpdated:"2026-12-11", contact:"Cole Hart" },
  { id:"d219",tenant:"Sysco", dealType:"Renewal", asset:"Lehigh Commerce Park", floor:"", space:"Suite B2", sf:75000, stage:"LOI", status:"active", ner:9.10, budgetNer:8.95, lastUpdated:"2026-12-08", term:60, contact:"Gina Frost" },
  { id:"d220",tenant:"Home Depot", dealType:"New Deal", asset:"Lehigh Commerce Park", floor:"", space:"Suite A3", sf:60000, stage:"Proposal", status:"active", ner:9.25, budgetNer:9.50, lastUpdated:"2026-12-05", term:84, contact:"Neil Prasad" },
  { id:"d221",tenant:"Chewy", dealType:"Renewal", asset:"Lehigh Commerce Park", floor:"", space:"Suite A1", sf:160000, stage:"Inquiry", status:"active", ner:0.00, budgetNer:8.60, lastUpdated:"2026-12-01", contact:"Anita Rao" },
  { id:"d222",tenant:"XPO Logistics", dealType:"Renewal", asset:"Ontario Cross-Dock Terminal", floor:"", space:"Bldg 1", sf:285000, stage:"Proposal", status:"at-risk", ner:14.60, budgetNer:14.40, lastUpdated:"2026-12-10", term:84, contact:"Hector Diaz", note:"Lease expires Jan 31, 2027" },
  { id:"d223",tenant:"Penske Truck Leasing", dealType:"Expansion", asset:"Ontario Cross-Dock Terminal", floor:"", space:"Lot 1", sf:50000, stage:"Inquiry", status:"active", ner:0.00, budgetNer:3.75, lastUpdated:"2026-11-30", contact:"Marla Quinn" },
  { id:"d224",tenant:"Ryder System", dealType:"New Deal", asset:"Ontario Cross-Dock Terminal", floor:"", space:"Bldg 1", sf:285000, stage:"Inquiry", status:"active", ner:0.00, budgetNer:14.90, lastUpdated:"2026-12-04", contact:"Ian Brooks" },
  { id:"d225",tenant:"Ferguson", dealType:"Renewal", asset:"Alliance Flex Park", floor:"", space:"Suite 102", sf:8000, stage:"LOI", status:"active", ner:11.90, budgetNer:11.75, lastUpdated:"2026-12-06", term:60, contact:"Beth Lowry" },
  { id:"d226",tenant:"Carrier Enterprise", dealType:"Renewal", asset:"Alliance Flex Park", floor:"", space:"Suite 301", sf:20000, stage:"Touring", status:"at-risk", ner:0.00, budgetNer:11.25, lastUpdated:"2026-12-09", contact:"Dale Kim", note:"Weighing a larger footprint elsewhere" },
  { id:"d227",tenant:"Uline", dealType:"New Deal", asset:"Alliance Flex Park", floor:"", space:"Suite 103", sf:8000, stage:"Proposal", status:"active", ner:12.25, budgetNer:12.25, lastUpdated:"2026-12-07", term:60, contact:"Jo Ferrell" },
  { id:"d228",tenant:"Tractor Supply", dealType:"New Deal", asset:"Alliance Flex Park", floor:"", space:"Suite 203", sf:9000, stage:"Inquiry", status:"active", ner:0.00, budgetNer:12.50, lastUpdated:"2026-12-11", contact:"Sam Whitt" },
  { id:"d229",tenant:"Grainger", dealType:"Expansion", asset:"Alliance Flex Park", floor:"", space:"Suite 104", sf:5000, stage:"Inquiry", status:"active", ner:0.00, budgetNer:12.00, lastUpdated:"2026-12-03", contact:"Evan Cho" },
  // Retail portfolio
  { id:"d230",tenant:"Best Buy", dealType:"Renewal", asset:"Cedar Grove Power Center", floor:"", space:"Suite A2", sf:32000, stage:"LOI", status:"active", ner:17.34, budgetNer:17.00, lastUpdated:"2026-12-09", term:84, contact:"Mateo Rivas" },
  { id:"d231",tenant:"PetSmart", dealType:"Renewal", asset:"Cedar Grove Power Center", floor:"", space:"Suite A4", sf:20000, stage:"Inquiry", status:"active", ner:0.00, budgetNer:16.00, lastUpdated:"2026-11-26", contact:"Jenna Pike" },
  { id:"d232",tenant:"Dick's Sporting Goods", dealType:"New Deal", asset:"Cedar Grove Power Center", floor:"", space:"Suite A5", sf:14000, stage:"Touring", status:"active", ner:0.00, budgetNer:22.80, lastUpdated:"2026-12-12", contact:"Owen Tran" },
  { id:"d233",tenant:"Michaels", dealType:"Renewal", asset:"Cedar Grove Power Center", floor:"", space:"Suite B3", sf:18000, stage:"Proposal", status:"at-risk", ner:13.26, budgetNer:13.00, lastUpdated:"2026-12-01", term:120, contact:"Alma Cruz", note:"Tenant is weighing the market and has not signed" },
  { id:"d234",tenant:"Ulta Beauty", dealType:"Expansion", asset:"Cedar Grove Power Center", floor:"", space:"Suite B5", sf:6200, stage:"Proposal", status:"active", ner:19.99, budgetNer:20.40, lastUpdated:"2026-11-24", term:84, contact:"Mateo Rivas" },
  { id:"d235",tenant:"Raising Cane's", dealType:"New Deal", asset:"Cedar Grove Power Center", floor:"", space:"Suite C4", sf:3000, stage:"LOI", status:"active", ner:22.34, budgetNer:22.80, lastUpdated:"2026-11-22", term:120, contact:"Jenna Pike" },
  { id:"d236",tenant:"Chipotle", dealType:"New Deal", asset:"Cedar Grove Power Center", floor:"", space:"Suite C4", sf:3000, stage:"Inquiry", status:"active", ner:0.00, budgetNer:24.96, lastUpdated:"2026-12-01", contact:"Owen Tran" },
  { id:"d237",tenant:"HomeGoods", dealType:"Renewal", asset:"Lakeshore Village", floor:"", space:"Suite A2", sf:22000, stage:"LOI", status:"active", ner:14.28, budgetNer:14.00, lastUpdated:"2026-12-13", term:120, contact:"Nora Fields" },
  { id:"d238",tenant:"Trader Joe's", dealType:"New Deal", asset:"Lakeshore Village", floor:"", space:"Suite A5", sf:8000, stage:"Touring", status:"active", ner:0.00, budgetNer:26.40, lastUpdated:"2026-11-23", contact:"Cal Brandt" },
  { id:"d239",tenant:"Verizon", dealType:"Renewal", asset:"Lakeshore Village", floor:"", space:"Suite B5", sf:2800, stage:"Touring", status:"at-risk", ner:0.00, budgetNer:40.00, lastUpdated:"2026-12-05", contact:"Ivy Marsh", note:"Tenant is weighing the market and has not signed" },
  { id:"d240",tenant:"Sweetgreen", dealType:"New Deal", asset:"Lakeshore Village", floor:"", space:"Suite B8", sf:2200, stage:"Inquiry", status:"active", ner:0.00, budgetNer:26.10, lastUpdated:"2026-12-12", contact:"Theo Banks" },
  { id:"d241",tenant:"Dunkin'", dealType:"New Deal", asset:"Lakeshore Village", floor:"", space:"Suite C4", sf:2800, stage:"Inquiry", status:"active", ner:0.00, budgetNer:26.70, lastUpdated:"2026-11-28", contact:"Nora Fields" },
  { id:"d242",tenant:"Williams-Sonoma", dealType:"Renewal", asset:"Sunset Plaza", floor:"", space:"Suite A3", sf:8000, stage:"Proposal", status:"active", ner:63.24, budgetNer:62.00, lastUpdated:"2026-11-29", term:60, contact:"Lena Marquez" },
  { id:"d243",tenant:"Shake Shack", dealType:"Expansion", asset:"Sunset Plaza", floor:"", space:"Suite B3", sf:3600, stage:"Proposal", status:"active", ner:64.68, budgetNer:66.00, lastUpdated:"2026-11-20", term:60, contact:"Ben Archer" },
  { id:"d244",tenant:"Blue Bottle Coffee", dealType:"New Deal", asset:"Sunset Plaza", floor:"", space:"Suite B5", sf:4200, stage:"Touring", status:"active", ner:0.00, budgetNer:57.00, lastUpdated:"2026-11-22", contact:"Cora Dunn" },
  { id:"d245",tenant:"Alo Yoga", dealType:"New Deal", asset:"Sunset Plaza", floor:"", space:"Suite C4", sf:5400, stage:"LOI", status:"active", ner:59.39, budgetNer:60.60, lastUpdated:"2026-11-28", term:120, contact:"Jax Holloway" },
  { id:"d246",tenant:"Sephora", dealType:"Renewal", asset:"Sunset Plaza", floor:"", space:"Suite A4", sf:5200, stage:"Inquiry", status:"active", ner:0.00, budgetNer:78.00, lastUpdated:"2026-12-09", contact:"Lena Marquez" },
  { id:"d247",tenant:"TJ Maxx", dealType:"Renewal", asset:"Bayfront Marketplace", floor:"", space:"Suite A2", sf:28000, stage:"LOI", status:"active", ner:12.75, budgetNer:12.50, lastUpdated:"2026-12-13", term:120, contact:"Rosa Delgado" },
  { id:"d248",tenant:"Dollar Tree", dealType:"Renewal", asset:"Bayfront Marketplace", floor:"", space:"Suite A4", sf:9000, stage:"Inquiry", status:"at-risk", ner:0.00, budgetNer:12.00, lastUpdated:"2026-12-12", contact:"Wes Carmichael", note:"Tenant is weighing the market and has not signed" },
  { id:"d249",tenant:"Ross Dress for Less", dealType:"New Deal", asset:"Bayfront Marketplace", floor:"", space:"Suite A5", sf:12000, stage:"Touring", status:"active", ner:0.00, budgetNer:20.37, lastUpdated:"2026-12-10", contact:"Tina Okafor" },
  { id:"d250",tenant:"Sweetgreen", dealType:"New Deal", asset:"Bayfront Marketplace", floor:"", space:"Suite B7", sf:2600, stage:"Inquiry", status:"active", ner:0.00, budgetNer:19.11, lastUpdated:"2026-11-30", contact:"Gus Whelan" },
  { id:"d251",tenant:"Burlington Stores", dealType:"New Deal", asset:"Bayfront Marketplace", floor:"", space:"Suite A5", sf:12000, stage:"Inquiry", status:"active", ner:0.00, budgetNer:19.53, lastUpdated:"2026-12-02", contact:"Rosa Delgado" },
  { id:"d252",tenant:"Great Clips", dealType:"Renewal", asset:"Bayfront Marketplace", floor:"", space:"Suite B4", sf:1400, stage:"Inquiry", status:"active", ner:0.00, budgetNer:32.00, lastUpdated:"2026-12-13", contact:"Wes Carmichael" },
]


// ── Helpers ───────────────────────────────────────────────────────────────────


// ── Filter definitions ────────────────────────────────────────────────────────
// The same filters as the VTS deals list, in the same three groups and order. VTS shows Stage, Approval status and
// Last updated beside the keyword search. Approval status, Last updated, Stage update and Days without activity take one value.

/** Deals still in play: the Last updated filter leaves out executed deals, like the VTS list. */
const isOpenDeal = (d: Deal) => d.stage !== "Executed"

const SEARCH_ID = "_search"
const ACTIVITY_ID = "activityDate"
const PROJECTED_ID = "projectedExecution"
const DATE_RANGE_IDS = [ACTIVITY_ID, PROJECTED_ID]

function inDateRange(iso: string | null, range: DealDateRange | undefined) {
  if (!range || range.preset === "all-time") return true
  if (!iso) return false
  const day = iso.slice(0, 10)
  if (range.from && day < range.from) return false
  if (range.to && day > range.to) return false
  return true
}

const isDateRange = (v: unknown): v is FilterMenuDateRange => Boolean(v) && typeof v === "object" && !Array.isArray(v) && "preset" in (v as object)

const choice = (id: string, label: string) => ({ id, label })
const plain = (values: string[]) => values.map(v => choice(v, v))
const options = (id: string, label: string, values: { id: string; label: string }[], pinned = false) =>
  ({ type: "options" as const, id, label, options: values, pinned })

const SINGLE_SELECT = new Set(["approval", "lastUpdated", "stageUpdate", "inactivity", "starred", "connection"])

const APPROVAL_OPTIONS = [
  choice("Your approval", "Pending me"),
  choice("In approval", "Pending others"),
  choice("Rejected", "Rejected"),
  choice("Approved", "Approved"),
  choice("Not submitted", "Not yet started"),
]

const LAST_UPDATED_BUCKETS = [
  { id: "lt30", label: "< 30 days", test: (days: number) => days < 30 },
  { id: "30-59", label: "30 to 59 days", test: (days: number) => days >= 30 && days < 60 },
  { id: "60-90", label: "60 to 90 days", test: (days: number) => days >= 60 && days <= 90 },
  { id: "90+", label: "> 90 days", test: (days: number) => days > 90 },
]

/** Days since the deal moved into its stage. Open activity keeps every deal. */
const STAGE_UPDATE_OPTIONS = [
  { id: "7", label: "Last 7 days", days: 7 },
  { id: "30", label: "Last 30 days", days: 30 },
  { id: "90", label: "Last 90 days", days: 90 },
  { id: "180", label: "Last 180 days", days: 180 },
  { id: "365", label: "Last 365 days", days: 365 },
  { id: "open", label: "Open activity", days: Infinity },
  { id: "ytd", label: "YTD", days: daysSince(`${new Date("2026-07-16").getFullYear()}-01-01`) },
]

const NO_ACTIVITY_DAYS = [7, 14, 30, 60, 90, 180, 365]

const spaceLabel = (d: Deal) => [d.floor, d.space && (/^suite/i.test(d.space) ? d.space : `Suite ${d.space}`)].filter(Boolean).join(", ")
const spaceKey = (d: Deal) => `${d.asset}|${spaceLabel(d)}`

// Filter keys that read from derived deal attributes
const META_FILTER_KEYS: Record<string, keyof DealMeta> = {
  approval: "approval", lead: "lead", inquiry: "inquiry", requirement: "requirement", spaceType: "spaceType",
  industry: "industry", market: "market", submarket: "submarket", city: "city", owner: "owner",
  assetType: "assetType", manager: "manager", spaceCondition: "spaceCondition", retailDealType: "retailDealType",
  retailSpaceType: "retailSpaceType", country: "country", region: "region", fund: "fund", client: "client",
  jvPartner: "jvPartner", developmentStatus: "developmentStatus",
}

function filterData(deals: Deal[]): FilterMenuData {
  const spaces = Array.from(new Map(deals.filter(spaceLabel).map(d => [spaceKey(d), choice(spaceKey(d), `${spaceLabel(d)} (${d.asset})`)])).values())
    .sort((x, y) => x.label.localeCompare(y.label, undefined, { numeric: true }))
  return {
    savedViews: [],
    groups: [
      {
        label: "Deal",
        fields: [
          { type: "keyword", id: SEARCH_ID, label: "Keyword", placeholder: "Keyword filter" },
          options("stage", "Stage", plain(STAGES), true),
          options("approval", "Approval status", APPROVAL_OPTIONS, true),
          options("lastUpdated", "Last updated", LAST_UPDATED_BUCKETS.map(b => choice(b.id, b.label)), true),
          options("stageUpdate", "Stage update", STAGE_UPDATE_OPTIONS.map(o => choice(o.id, o.label))),
          options("probability", "Probability", PROBABILITY_BANDS.map(b => choice(b.id, b.label)), true),
          options("starred", "Starred", [choice("starred", "Starred"), choice("not-starred", "Not starred")]),
          options("connection", "Connection", [choice("connected", "Has a connection"), choice("none", "No connection")]),
          { type: "date-range" as const, id: ACTIVITY_ID, label: "Activity date" },
          { type: "date-range" as const, id: PROJECTED_ID, label: "Projected execution date" },
          options("dealType", "Deal type", plain(["New Deal", "Renewal", "Expansion", "Termination", "Assignment", "Sublease"])),
          options("inquiry", "Inquiry type", plain(FILTER_VALUES.inquiry)),
          options("lead", "Deal lead", plain(FILTER_VALUES.lead)),
          options("inactivity", "Days without activity", NO_ACTIVITY_DAYS.map(n => choice(String(n), `${n}+ days`))),
          options("requirement", "Requirement type", plain(FILTER_VALUES.requirement)),
          options("manager", "Asset manager", plain(FILTER_VALUES.manager)),
        ],
      },
      {
        label: "Assets and spaces",
        fields: [
          options("owner", "Asset owner", plain(FILTER_VALUES.owner)),
          options("assetType", "Asset type", plain(FILTER_VALUES.assetType)),
          options("spaceType", "Space type", plain(FILTER_VALUES.spaceType)),
          options("space", "Space", spaces),
          options("industry", "Industry", plain(FILTER_VALUES.industry)),
          options("spaceCondition", "Space condition", plain(FILTER_VALUES.spaceCondition)),
          options("client", "Client", plain(FILTER_VALUES.client)),
          options("fund", "Fund", plain(FILTER_VALUES.fund)),
          options("jvPartner", "JV partner", plain(FILTER_VALUES.jvPartner)),
          options("retailDealType", "Retail deal type", plain(FILTER_VALUES.retailDealType)),
          options("retailSpaceType", "Retail space type", plain(FILTER_VALUES.retailSpaceType)),
          options("developmentStatus", "Development status", plain(FILTER_VALUES.developmentStatus)),
        ],
      },
      {
        label: "Location",
        fields: [
          options("market", "Market", plain(FILTER_VALUES.market)),
          options("submarket", "Submarket", plain(FILTER_VALUES.submarket)),
          options("city", "City", plain(FILTER_VALUES.city)),
          options("country", "Country", plain(FILTER_VALUES.country)),
          options("region", "Region", plain(FILTER_VALUES.region)),
        ],
      },
    ],
  }
}

// ── Card manager popover ──────────────────────────────────────────────────────

const CARD_DEFS: { id: string; label: string }[] = [
  { id: "attention", label: "Need attention" },
  { id: "ner",       label: "NER vs budget"  },
  { id: "agents",    label: "VTS agents"     },
]

export function CardManager({
  visible, order, onToggle, onReorder, defs = CARD_DEFS,
}: {
  visible: Set<string>
  order: string[]
  onToggle: (id: string) => void
  onReorder: (newOrder: string[]) => void
  defs?: { id: string; label: string }[]
}) {
  const [dragging, setDragging] = React.useState<string | null>(null)
  const [dragOver, setDragOver] = React.useState<string | null>(null)

  function onDragStart(id: string) { setDragging(id) }
  function onDragEnd() { setDragging(null); setDragOver(null) }
  function onDropItem(targetId: string) {
    if (!dragging || dragging === targetId) return
    const next = [...order]
    const from = next.indexOf(dragging)
    const to   = next.indexOf(targetId)
    next.splice(from, 1)
    next.splice(to, 0, dragging)
    onReorder(next)
    setDragging(null); setDragOver(null)
  }

  const cardMap = Object.fromEntries(defs.map(c => [c.id, c]))

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" className="whitespace-nowrap" />}>
        <Settings2 className="h-3.5 w-3.5" />
        Cards
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-2">
        <p className="text-xs font-medium text-muted-foreground px-2 pb-2">Drag to reorder</p>
        <div className="flex flex-col gap-0.5">
          {order.map(id => {
            const card = cardMap[id]
            if (!card) return null
            const isVisible = visible.has(id)
            return (
              <div
                key={id}
                draggable
                onDragStart={() => onDragStart(id)}
                onDragEnd={onDragEnd}
                onDragOver={e => { e.preventDefault(); setDragOver(id) }}
                onDrop={() => onDropItem(id)}
                className={cn(
                  "flex items-center gap-2 px-2 py-1.5 rounded-md cursor-grab active:cursor-grabbing select-none",
                  dragOver === id && dragging !== id ? "bg-primary/10" : "hover:bg-muted/60"
                )}
              >
                <GripVertical className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0" />
                <span className="flex-1 text-sm text-foreground">{card.label}</span>
                <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => onToggle(id)}>
                  {isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </Button>
              </div>
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}

// ── Stage tabs ────────────────────────────────────────────────────────────────

/** Area in square feet, condensed the way the VTS deal pipeline shows it (1.2M, 340K). */
function fmtArea(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M sf`
  if (n >= 1_000) return `${Math.round(n / 1_000)}K sf`
  return `${n} sf`
}

const ALL_STAGES = "all"
const MULTI_STAGES = "multiple"

/** Clicking a tab picks one stage. Several tabs show as selected only when the Stage filter above has several values. */
function StageTabs({ deals, selected, onSelect }: { deals: Deal[]; selected: string[]; onSelect: (stage: string | null) => void }) {
  const on = (id: string) => (id === ALL_STAGES ? selected.length === 0 : selected.includes(id))
  const value = selected.length === 0 ? ALL_STAGES : selected.length === 1 ? selected[0] : MULTI_STAGES
  const tabs = [
    { id: ALL_STAGES, label: "All stages", list: deals },
    ...STAGES.map(st => ({ id: st as string, label: st, list: deals.filter(d => d.stage === st) })),
  ]
  return (
    <Tabs value={value} onValueChange={v => onSelect(v === ALL_STAGES ? null : String(v))} className="mb-4">
      <TabsList aria-label="Filter deals by stage" className="h-auto w-full justify-start gap-0 overflow-x-auto rounded-t-lg rounded-b-none border-x border-t bg-muted/40 p-0 group-data-horizontal/tabs:h-auto">
        {tabs.map(t => (
          <TabsTrigger
            key={t.id}
            value={t.id}
            data-on={on(t.id)}
            className="h-auto min-w-32 flex-col items-start gap-0 rounded-none border-0 border-b border-l border-t-2 border-border px-5 py-3 text-left first:rounded-tl-lg first:border-l-0 last:rounded-tr-lg hover:bg-muted data-[on=true]:border-b-transparent data-[on=true]:border-t-primary data-[on=true]:bg-card data-[on=true]:hover:bg-card data-active:bg-card data-active:shadow-none"
          >
            <span className="mb-1 eyebrow text-xs text-muted-foreground">{t.label}</span>
            <span className="text-xl font-medium text-foreground">{t.list.length}</span>
            <span className="mt-1 text-xs font-medium text-muted-foreground">{fmtArea(t.list.reduce((a, d) => a + d.sf, 0))}</span>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}

// ── KPI summary ───────────────────────────────────────────────────────────────

type KpiFilter = { key: string; values: string[] }

const sameFilter = (active: Record<string, string[]>, f: KpiFilter) => {
  const keys = Object.keys(active).filter(k => active[k].length)
  return keys.length === 1 && keys[0] === f.key && active[f.key].length === f.values.length && f.values.every(v => active[f.key].includes(v))
}

/** Three numbers that each need someone to act. Click one to filter the table to those deals, click again to clear. */
function KpiSummary({ deals, active, onSelect }: { deals: Deal[]; active: Record<string, string[]>; onSelect: (f: KpiFilter | null) => void }) {
  const approval = (d: Deal) => dealMeta(d).approval
  const items: { label: string; count: number; subtitle: string; icon: React.ElementType; tone: string; filter: KpiFilter }[] = [
    { label: "Idle deals", count: deals.filter(d => daysSince(d.lastUpdated) >= getThresholds().idleDealDays).length, subtitle: `No update in ${getThresholds().idleDealDays}+ days`, icon: Clock, tone: "bg-warning/10 text-warning-text", filter: { key: "inactivity", values: ["14"] } },
    { label: "In approval", count: deals.filter(d => ["In approval", "Your approval"].includes(approval(d))).length, subtitle: "Waiting on approvers", icon: Hourglass, tone: "bg-primary/10 text-primary", filter: { key: "approval", values: ["In approval", "Your approval"] } },
    { label: "Your approval", count: deals.filter(d => approval(d) === "Your approval").length, subtitle: "Needs your decision", icon: AlertTriangle, tone: "bg-destructive/10 text-destructive-text", filter: { key: "approval", values: ["Your approval"] } },
  ]
  return (
    <div className={cn(cardBase, "grid grid-cols-1 divide-y divide-border/60 overflow-hidden !p-0 lg:grid-cols-3 lg:divide-x lg:divide-y-0")}>
      {items.map(i => {
        const on = sameFilter(active, i.filter)
        const Icon = i.icon
        return (
          <button
            key={i.label}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(on ? null : i.filter)}
            className={cn(
              "group flex items-center gap-4 px-8 py-4 text-left transition-colors hover:bg-muted/40",
              on && "bg-muted/60"
            )}
          >
            <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", i.count > 0 ? i.tone : "bg-muted text-muted-foreground")}>
              <Icon className="h-4 w-4" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-medium text-foreground">{i.label}</span>
              <span className="text-xs text-muted-foreground">{i.subtitle}</span>
            </span>
            <span className="min-w-10 text-right text-2xl font-semibold leading-none tabular-nums text-foreground">{i.count}</span>
          </button>
        )
      })}
    </div>
  )
}

// ── Shared deal health modal ───────────────────────────────────────────────────

export function DealHealthModal({ dealId, onClose }: { dealId: string; onClose: () => void }) {
  const hDeal = DEALS.find(d => d.id === dealId)
  if (!hDeal) return null
  const hCfg = getDealHealth(hDeal.id, hDeal.stage as any)
  return (
    <DialogPrimitive.Root open onOpenChange={open => { if (!open) onClose() }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <DialogPrimitive.Popup className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border-transparent bg-sidebar-accent p-6 shadow-xl transition-all duration-150 data-ending-style:opacity-0 data-ending-style:scale-95 data-starting-style:opacity-0 data-starting-style:scale-95">
          <div className="flex items-start justify-between mb-5">
            <div>
              <p className="eyebrow text-xs text-sidebar-foreground/70 mb-1">VTS agents</p>
              <div className="flex items-baseline gap-3">
                <DialogPrimitive.Title className="text-xl font-semibold text-sidebar-foreground">Deal health</DialogPrimitive.Title>
                <span className={cn("text-xl font-semibold", hCfg.textCls)}>{hCfg.label}</span>
              </div>
            </div>
            <DialogPrimitive.Close render={<Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 -mt-1 -mr-2 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-foreground/10"><X className="h-4 w-4" /></Button>} />
          </div>
          <div className="rounded-lg px-3 py-2.5 bg-sidebar-foreground/10 flex items-start gap-2.5 mb-5">
            <HeartPulse className="h-4 w-4 shrink-0 text-sidebar-primary mt-0.5" />
            <p className="text-sm leading-snug text-sidebar-foreground/80">{hCfg.summary}</p>
          </div>
          <p className="eyebrow text-xs text-sidebar-foreground/50 mb-3">Signals</p>
          <div className="flex flex-col gap-3">
            {hCfg.signals.map((s, i) => (
              <div key={i} className="flex items-start gap-2 text-sm text-sidebar-foreground/80 leading-snug">
                <Dot className="h-4 w-4 text-sidebar-foreground/40 shrink-0 mt-0.5" />
                {s}
              </div>
            ))}
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function DealsPage({ onDealClick, assetContext, allowedAssets, onAddProposal, initialFilters }: { onDealClick?: (deal: Deal, initialTab?: string) => void; assetContext?: string; allowedAssets?: string[]; initialFilters?: Record<string, string[]>; onAddProposal?: (deal: Deal) => void }) {
  const card = cardBase
  const [search, setSearch] = React.useState("")
  const [activeFilters, setActiveFilters] = React.useState<Record<string, string[]>>(initialFilters ?? {})
  const [dateRanges, setDateRanges] = React.useState<Record<string, DealDateRange>>({})
  const starredIds = useStarredDeals()
  const manualConnections = useConnections()
  const privacy = usePrivacyMode()
  const added = useAddedDeals()
  const [edits, setEdits] = React.useState<Record<string, Deal>>({})
  const [form, setForm] = React.useState<{ mode: "add" | "edit"; deal?: Deal } | null>(null)
  const tenantNames = React.useMemo(() => DEALS.map(d => d.tenant), [])
  const leaseNames = React.useMemo(() => DEALS.map(d => `${d.tenant}, ${d.asset}`), [])
  const data = React.useMemo(() => filterData(DEALS), [])
  const viewsForMenu = useDealViews()
  const viewData = React.useMemo(() => ({ ...data, savedViews: viewsForMenu.map(v => ({ id: v.id, label: v.name, isDefault: v.isDefault })) }), [data, viewsForMenu])
  const pinnedFields = React.useMemo(
    () => data.groups.flatMap(g => g.fields).filter(f => f.type === "keyword" || ("pinned" in f && f.pinned)).map(f => f.id),
    [data],
  )
  // The keyword lives beside the other filter values in the menu, and apart from them here.
  const filterValue = React.useMemo<FilterMenuValue>(() => ({ ...activeFilters, ...dateRanges, [SEARCH_ID]: search }), [activeFilters, dateRanges, search])
  function onFilterValueChange(next: FilterMenuValue) {
    const { [SEARCH_ID]: keyword, ...rest } = next
    setSearch(typeof keyword === "string" ? keyword : "")
    const ranges: Record<string, DealDateRange> = {}
    for (const id of DATE_RANGE_IDS) {
      const v = rest[id]
      if (isDateRange(v) && v.preset !== "all-time") ranges[id] = v
    }
    setDateRanges(ranges)
    setActiveFilters(prev => {
      const out: Record<string, string[]> = {}
      for (const [key, v] of Object.entries(rest)) {
        if (!Array.isArray(v) || !v.length) continue
        // A single-select filter keeps the value picked last.
        out[key] = SINGLE_SELECT.has(key) && v.length > 1 ? v.filter(x => !(prev[key] ?? []).includes(x)).slice(-1) : v
      }
      return out
    })
  }

  const scopedDeals = React.useMemo(() => {
    const all = [...added, ...DEALS].map(d => edits[d.id] ?? d)
    return assetContext
      ? all.filter(d => d.asset === assetContext)
      : allowedAssets?.length
        ? all.filter(d => allowedAssets.includes(d.asset))
        : all
  }, [assetContext, allowedAssets, added, edits])

  function saveDeal(values: DealFormValues, { addProposal }: { addProposal: boolean }) {
    if (form?.mode === "edit" && form.deal) {
      const next = valuesToDeal(values, form.deal.id, form.deal)
      setEdits(prev => ({ ...prev, [next.id]: next }))
      return
    }
    const next = valuesToDeal(values, `n${Date.now()}`)
    addDeal(next)
    if (addProposal) onAddProposal?.(next)
  }

  const applyFilters = React.useCallback((skip?: string) => {
    let r = [...scopedDeals]
    const connectedTenants = new Set(manualConnections.map(c => c.tenant))
    const rangeFor = (id: string) => dateRanges[id]
    if (rangeFor(ACTIVITY_ID)) r = r.filter(d => inDateRange(d.lastUpdated, rangeFor(ACTIVITY_ID)))
    if (rangeFor(PROJECTED_ID)) r = r.filter(d => inDateRange(projectedExecutionDate(d), rangeFor(PROJECTED_ID)))
    for (const [key, values] of Object.entries(activeFilters)) {
      if (!values.length || key === skip) continue
      if (key === "starred") {
        r = r.filter(d => values.includes(starredIds.includes(d.id) ? "starred" : "not-starred"))
      } else if (key === "connection") {
        r = r.filter(d => values.includes(hasDerivedConnection(d) || connectedTenants.has(d.tenant) ? "connected" : "none"))
      } else if (key === "lastUpdated") {
        r = r.filter(d => isOpenDeal(d) && LAST_UPDATED_BUCKETS.some(b => values.includes(b.id) && b.test(daysSince(d.lastUpdated))))
      } else if (key === "probability") {
        r = r.filter(d => PROBABILITY_BANDS.some(b => values.includes(b.id) && b.test(dealProbability(d))))
      } else if (key === "stageUpdate") {
        const limit = Math.max(...values.map(v => STAGE_UPDATE_OPTIONS.find(o => o.id === v)?.days ?? Infinity))
        r = r.filter(d => stageDays(d) <= limit)
      } else if (key === "space") {
        r = r.filter(d => values.includes(spaceKey(d)))
      } else if (key === "inactivity") {
        const min = Math.min(...values.map(Number))
        r = r.filter(d => daysSince(d.lastUpdated) >= min)
      } else if (key in META_FILTER_KEYS) {
        const field = META_FILTER_KEYS[key]
        r = r.filter(d => values.includes(String(dealMeta(d)[field])))
      } else {
        r = r.filter(d => values.includes(String(d[key as keyof Deal])))
      }
    }
    if (search.trim()) r = r.filter(x => matchesSearch(x, search))
    return r
  }, [activeFilters, dateRanges, scopedDeals, search, starredIds, manualConnections])
  const filtered = React.useMemo(() => applyFilters(), [applyFilters])
  const stageTabDeals = React.useMemo(() => applyFilters("stage"), [applyFilters])
  const selectedStages = activeFilters.stage ?? []

  function runExport(kind: DealsExportKind, format: "csv" | "pdf") {
    const id = toast.loading(`Exporting ${filtered.length} deals`)
    window.setTimeout(() => {
      if (format === "csv") { exportDealsCsv(kind, filtered); toast.success("Export ready", { id, description: "Your download has started." }) }
      else if (exportDealsPrint(kind, filtered)) toast.success("Export ready", { id, description: "Print the page or save it as PDF." })
      else toast.error("Pop-ups are blocked", { id, description: "Allow pop-ups for this page and try again." })
    }, 600)
  }

  const views = useDealViews()
  const [activeViewId, setActiveViewId] = React.useState<string | undefined>(() => views.find(v => v.isDefault)?.id)
  const appliedDefault = React.useRef(false)
  React.useEffect(() => {
    if (appliedDefault.current || initialFilters) return
    appliedDefault.current = true
    const d = views.find(v => v.isDefault)
    if (d) { setActiveFilters(d.filters); setSearch(d.search); setDateRanges(d.dateRanges ?? {}) }
  }, [views, initialFilters])
  function selectView(id: string) {
    const v = views.find(x => x.id === id)
    if (!v) return
    setActiveViewId(id); setActiveFilters(v.filters); setSearch(v.search); setDateRanges(v.dateRanges ?? {})
  }

  return (
    <>
    <CardCtx.Provider value={card}>
    <div className="space-y-4">
      <KpiSummary deals={scopedDeals} active={activeFilters} onSelect={f => { setDateRanges({}); setActiveFilters(f ? { [f.key]: f.values } : {}) }} />

      {/* Filters and actions */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="@container min-w-full flex-1 *:min-w-0 *:flex-1 md:min-w-0">
          <FilterMenu
            data={viewData}
            value={filterValue}
            onValueChange={v => { setActiveViewId(undefined); onFilterValueChange(v) }}
            pinnedFields={pinnedFields}
            activeViewId={activeViewId}
            onSelectView={selectView}
            onCreateView={name => setActiveViewId(createDealView(name, activeFilters, search, dateRanges))}
            onRenameView={renameDealView}
            onDeleteView={id => { deleteDealView(id); if (id === activeViewId) setActiveViewId(undefined) }}
            onSetDefaultView={setDefaultDealView}
          />
        </div>
        <div className="ml-auto flex items-center gap-2 shrink-0">
          <Button variant={privacy ? "secondary" : "outline"} aria-pressed={privacy} onClick={() => setPrivacyMode(!privacy)}>
            {privacy ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}Privacy mode
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download className="h-3.5 w-3.5" />Export<ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuItem onClick={() => runExport("leasing-activity", "pdf")}><FileType2 className="h-3.5 w-3.5 mr-2" />Leasing activity (PDF)</DropdownMenuItem>
              <DropdownMenuItem onClick={() => runExport("leasing-activity", "csv")}><FileSpreadsheet className="h-3.5 w-3.5 mr-2" />Leasing activity (Excel)</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => runExport("portfolio", "csv")}><FileSpreadsheet className="h-3.5 w-3.5 mr-2" />Portfolio data</DropdownMenuItem>
              <DropdownMenuItem onClick={() => runExport("tenancy", "csv")}><FileSpreadsheet className="h-3.5 w-3.5 mr-2" />Tenancy schedule</DropdownMenuItem>
              <DropdownMenuItem onClick={() => runExport("tour", "csv")}><FileSpreadsheet className="h-3.5 w-3.5 mr-2" />Tour activity</DropdownMenuItem>
              <DropdownMenuItem onClick={() => runExport("approval", "csv")}><FileSpreadsheet className="h-3.5 w-3.5 mr-2" />Approval audit</DropdownMenuItem>
              <DropdownMenuItem onClick={() => runExport("retail", "csv")}><FileSpreadsheet className="h-3.5 w-3.5 mr-2" />Retail sales</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => runExport("leasing-activity", "pdf")}><FileType2 className="h-3.5 w-3.5 mr-2" />Custom PDF activity</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button onClick={() => setForm({ mode: "add" })}><Plus className="h-3.5 w-3.5" />Add deal</Button>
        </div>
      </div>


      {/* Deals table */}
      <div className={cn(card, "min-w-0 overflow-hidden")}>
        <StageTabs deals={stageTabDeals} selected={selectedStages} onSelect={st => setActiveFilters(prev => (st ? { ...prev, stage: [st] } : clearFilterKey(prev, "stage")))} />
        <DealsTable deals={filtered} onDealClick={onDealClick} onEdit={d => setForm({ mode: "edit", deal: d })} />
      </div>
    </div>
    </CardCtx.Provider>
    <DealFormDialog
      tenants={tenantNames}
      leases={leaseNames}
      open={form !== null}
      mode={form?.mode ?? "add"}
      deal={form?.deal}
      onOpenChange={o => { if (!o) setForm(null) }}
      onSave={saveDeal}
    />
    </>
  )
}
