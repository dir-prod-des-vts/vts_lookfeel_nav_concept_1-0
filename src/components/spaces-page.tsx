import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { getSpaceEncumbranceCount } from "@/components/deal-profile"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FilterMenu, type FilterMenuData, type FilterMenuValue, type FilterMenuRange } from "@/components/blocks/filter-menu"
import { FileText, Download, FileType2, FileSpreadsheet, ChevronDown, Plus, Pencil, FilePenLine, StickyNote, MoreHorizontal, Link2, Mail, X } from "lucide-react"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { AgentBtn } from "@/components/agent-btn"
import { Card } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Kpi, KpiGroup, type KpiProps } from "@/components/ui/kpi"
import { LEASES, type Lease } from "@/components/leases-page"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import type { Table as TanTable } from "@tanstack/react-table"

// ── Types ──────────────────────────────────────────────────────────────────────

type SpaceStatus   = "Available" | "Unavailable" | "Archived"
type ListingStatus = "Active" | "Inactive" | "Draft"

/** How VTS names a listing status. */
const LISTING_LABEL: Record<ListingStatus, string> = { Active: "On-market", Draft: "Onboarding", Inactive: "Off-market" }
type Condition     = "As-Is" | "Pre-Built" | "Cold Dark Shell" | "Warm Shell"

export interface Space {
  id: string
  status: SpaceStatus
  floor: string
  floorNum: number
  space: string
  sf: number
  listingSf: number | null
  availability: string
  listingStatus: ListingStatus
  onMarketDate: string
  askingRent: number | null
  term: string
  condition: Condition
  days: number
  docs: number
  archivedDate: string | null
  asset: string
}


// ── Mock data ─────────────────────────────────────────────────────────────────

const SPACES: Space[] = [
  // VTS Tower Headquarters - all 19 spaces across 15 floors, matches stacking-plan.tsx
  { id:"s01", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 15",  floorNum:15, space:"Suite 1500",   sf:18000, listingSf:18000, availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2026-06-28", askingRent:62.00, term:"5–10 yr",  condition:"As-Is",            days:62,  docs:2, archivedDate:null },
  { id:"s21", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 14",  floorNum:14, space:"Suite 1400",   sf:10000, listingSf:null,  availability:"Jun 30, 2030",    listingStatus:"Inactive", onMarketDate:"2020-07-01", askingRent:null,  term:"TBD",      condition:"Pre-Built",        days:0,   docs:3, archivedDate:null },
  { id:"s02", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 14",  floorNum:14, space:"Suite 1410",   sf:8000,  listingSf:8000,  availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2026-04-06", askingRent:62.00, term:"3–5 yr",   condition:"Pre-Built",        days:145, docs:3, archivedDate:null },
  { id:"s22", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 13",  floorNum:13, space:"Suite 1300",   sf:18000, listingSf:null,  availability:"Jun 30, 2030",    listingStatus:"Inactive", onMarketDate:"2020-07-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:2, archivedDate:null },
  { id:"s23", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 12",  floorNum:12, space:"Suite 1200",   sf:18000, listingSf:null,  availability:"Dec 31, 2029",    listingStatus:"Inactive", onMarketDate:"2023-01-01", askingRent:null,  term:"TBD",      condition:"Pre-Built",        days:0,   docs:2, archivedDate:null },
  { id:"s24", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 11",  floorNum:11, space:"Suite 1100",   sf:18000, listingSf:null,  availability:"Sep 30, 2029",    listingStatus:"Inactive", onMarketDate:"2022-10-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:1, archivedDate:null },
  { id:"s25", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 10",  floorNum:10, space:"Suite 1000",   sf:18000, listingSf:null,  availability:"Sep 30, 2030",    listingStatus:"Inactive", onMarketDate:"2020-10-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:1, archivedDate:null },
  { id:"s03", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 9",   floorNum:9,  space:"Suite 0900",   sf:20000, listingSf:20000, availability:"Jan 1, 2027",     listingStatus:"Active",   onMarketDate:"2026-06-01", askingRent:65.00, term:"5–10 yr",  condition:"Cold Dark Shell",  days:90,  docs:4, archivedDate:null },
  { id:"s26", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 8",   floorNum:8,  space:"Suite 0800",   sf:20000, listingSf:null,  availability:"Apr 30, 2029",    listingStatus:"Inactive", onMarketDate:"2019-05-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:2, archivedDate:null },
  { id:"s27", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 7",   floorNum:7,  space:"Suite 0700",   sf:20000, listingSf:null,  availability:"Apr 30, 2029",    listingStatus:"Inactive", onMarketDate:"2019-05-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:3, archivedDate:null },
  { id:"s04", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 6",   floorNum:6,  space:"Suite 0600",   sf:6500,  listingSf:6500,  availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2026-02-01", askingRent:58.00, term:"3–5 yr",   condition:"As-Is",            days:210, docs:1, archivedDate:null },
  { id:"s05", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 6",   floorNum:6,  space:"Suite 0620",   sf:5500,  listingSf:5500,  availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2026-03-02", askingRent:56.00, term:"2–5 yr",   condition:"As-Is",            days:180, docs:2, archivedDate:null },
  { id:"s06", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 6",   floorNum:6,  space:"Suite 0640",   sf:8000,  listingSf:null,  availability:"Immediate",       listingStatus:"Draft",    onMarketDate:"2025-10-23", askingRent:null,  term:"TBD",      condition:"As-Is",            days:310, docs:0, archivedDate:null },
  { id:"s28", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 5",   floorNum:5,  space:"Suite 0500",   sf:20000, listingSf:null,  availability:"Nov 30, 2028",    listingStatus:"Inactive", onMarketDate:"2021-12-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:2, archivedDate:null },
  { id:"s29", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 4",   floorNum:4,  space:"Suite 0400",   sf:20000, listingSf:null,  availability:"Dec 31, 2029",    listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:2, archivedDate:null },
  { id:"s30", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 3",   floorNum:3,  space:"Suite 0300",   sf:12000, listingSf:null,  availability:"Mar 31, 2028",    listingStatus:"Inactive", onMarketDate:"2018-04-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:1, archivedDate:null },
  { id:"s07", asset:"VTS Tower Headquarters",  status:"Available",   floor:"Floor 3",   floorNum:3,  space:"Suite 0320",   sf:8000,  listingSf:8000,  availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2026-07-05", askingRent:55.00, term:"3–5 yr",   condition:"As-Is",            days:55,  docs:1, archivedDate:null },
  { id:"s31", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 2",   floorNum:2,  space:"Suite 0200",   sf:20000, listingSf:null,  availability:"Jun 30, 2028",    listingStatus:"Inactive", onMarketDate:"2018-07-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:3, archivedDate:null },
  { id:"s32", asset:"VTS Tower Headquarters",  status:"Unavailable", floor:"Floor 1",   floorNum:1,  space:"Suite 0100",   sf:5000,  listingSf:null,  availability:"Dec 31, 2027",    listingStatus:"Inactive", onMarketDate:"2018-01-01", askingRent:null,  term:"TBD",      condition:"As-Is",            days:0,   docs:1, archivedDate:null },
  { id:"s33", asset:"VTS Tower Headquarters",  status:"Archived",    floor:"Floor 11",  floorNum:11, space:"Suite 1150",   sf:4200,  listingSf:4200,  availability:"Was immediate",    listingStatus:"Inactive", onMarketDate:"2025-01-15", askingRent:60.00, term:"3–5 yr",   condition:"Pre-Built",        days:0,   docs:2, archivedDate:"2025-08-30" },
  { id:"s34", asset:"VTS Tower Headquarters",  status:"Archived",    floor:"Floor 6",   floorNum:6,  space:"Suite 0610",   sf:3800,  listingSf:3800,  availability:"Was immediate",    listingStatus:"Inactive", onMarketDate:"2024-09-01", askingRent:55.00, term:"2–3 yr",   condition:"As-Is",            days:0,   docs:1, archivedDate:"2025-04-12" },
  { id:"s35", asset:"VTS Tower Headquarters",  status:"Archived",    floor:"Floor 3",   floorNum:3,  space:"Suite 0310",   sf:6000,  listingSf:6000,  availability:"Was Mar 2025",     listingStatus:"Inactive", onMarketDate:"2024-06-01", askingRent:52.00, term:"3–5 yr",   condition:"As-Is",            days:0,   docs:3, archivedDate:"2025-06-01" },
  // Other assets
  { id:"s08", asset:"One Financial Plaza",      status:"Available",   floor:"Floor 12",  floorNum:12, space:"Suite 1200",   sf:34200, listingSf:34200, availability:"Sep 15, 2026",    listingStatus:"Active",   onMarketDate:"2026-03-01", askingRent:68.00, term:"7–10 yr",  condition:"Warm Shell",       days:181, docs:5, archivedDate:null },
  { id:"s09", asset:"Empire State Building",    status:"Available",   floor:"Floor 14",  floorNum:14, space:"Suite 1400",   sf:18600, listingSf:18600, availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2026-02-14", askingRent:60.00, term:"3–7 yr",   condition:"Pre-Built",        days:196, docs:3, archivedDate:null },
  { id:"s10", asset:"Salesforce Tower",         status:"Available",   floor:"Floor 18",  floorNum:18, space:"Suite 1800A",  sf:28000, listingSf:28000, availability:"Nov 1, 2026",     listingStatus:"Active",   onMarketDate:"2026-05-20", askingRent:72.00, term:"5–10 yr",  condition:"Cold Dark Shell",  days:101, docs:2, archivedDate:null },
  { id:"s11", asset:"Salesforce Tower",         status:"Available",   floor:"Floor 21",  floorNum:21, space:"Suite 2100",   sf:34200, listingSf:34200, availability:"Immediate",       listingStatus:"Active",   onMarketDate:"2025-12-10", askingRent:75.00, term:"5–15 yr",  condition:"Warm Shell",       days:233, docs:6, archivedDate:null },
  { id:"s12", asset:"Salesforce Tower",         status:"Available",   floor:"Floor 24",  floorNum:24, space:"Full Floor",   sf:52000, listingSf:45000, availability:"Jan 1, 2027",     listingStatus:"Active",   onMarketDate:"2026-06-01", askingRent:82.00, term:"10–15 yr", condition:"Cold Dark Shell",  days:89,  docs:4, archivedDate:null },
  { id:"s13", asset:"Empire State Building",    status:"Available",   floor:"Floor 26",  floorNum:26, space:"Suite 2600",   sf:11200, listingSf:11200, availability:"Immediate",       listingStatus:"Draft",    onMarketDate:"2026-07-01", askingRent:78.00, term:"3–5 yr",   condition:"Pre-Built",        days:59,  docs:1, archivedDate:null },
  { id:"s14", asset:"Salesforce Tower",         status:"Available",   floor:"Floor 28",  floorNum:28, space:"Suite 2800",   sf:16500, listingSf:16500, availability:"Mar 1, 2027",     listingStatus:"Inactive", onMarketDate:"2026-06-15", askingRent:85.00, term:"5–10 yr",  condition:"As-Is",            days:75,  docs:2, archivedDate:null },
  { id:"s15", asset:"One Financial Plaza",      status:"Unavailable", floor:"Floor 11",  floorNum:11, space:"Floors 11–12", sf:62000, listingSf:null,  availability:"Dec 1, 2026",     listingStatus:"Inactive", onMarketDate:"2026-02-01", askingRent:null,  term:"TBD",      condition:"Cold Dark Shell",  days:0,   docs:1, archivedDate:null },
  { id:"s16", asset:"Empire State Building",    status:"Unavailable", floor:"Floor 15",  floorNum:15, space:"Suite 1500",   sf:24400, listingSf:null,  availability:"Jun 30, 2027",    listingStatus:"Inactive", onMarketDate:"2026-04-01", askingRent:null,  term:"TBD",      condition:"Warm Shell",       days:0,   docs:0, archivedDate:null },
  { id:"s17", asset:"Salesforce Tower",         status:"Unavailable", floor:"Floor 20",  floorNum:20, space:"Suite 2000",   sf:33000, listingSf:null,  availability:"Sep 1, 2027",     listingStatus:"Inactive", onMarketDate:"2026-05-01", askingRent:null,  term:"TBD",      condition:"Pre-Built",        days:0,   docs:3, archivedDate:null },
  { id:"s18", asset:"One Financial Plaza",      status:"Archived",    floor:"Floor 4",   floorNum:4,  space:"Suite 400B",   sf:12800, listingSf:12800, availability:"Was immediate",   listingStatus:"Inactive", onMarketDate:"2025-06-15", askingRent:48.00, term:"5 yr",     condition:"Pre-Built",        days:0,   docs:3, archivedDate:"2026-05-20" },
  { id:"s19", asset:"Empire State Building",    status:"Archived",    floor:"Floor 6",   floorNum:6,  space:"Suite 600",    sf:19800, listingSf:19800, availability:"Was Jun 2026",    listingStatus:"Inactive", onMarketDate:"2025-09-01", askingRent:55.00, term:"5–7 yr",   condition:"Warm Shell",       days:0,   docs:4, archivedDate:"2026-07-10" },
  { id:"s20", asset:"Salesforce Tower",         status:"Archived",    floor:"Floor 10",  floorNum:10, space:"Suite 1000",   sf:38000, listingSf:38000, availability:"Was Mar 2026",    listingStatus:"Inactive", onMarketDate:"2024-11-01", askingRent:60.00, term:"7–10 yr",  condition:"Cold Dark Shell",  days:0,   docs:1, archivedDate:"2026-04-15" },

  // Port Newark Distribution Center and Harbor Square Mall
  { id:"s36", asset:"Port Newark Distribution Center",status:"Available",   floor:"Yard",      floorNum:0, space:"Expansion pad",sf:96000, listingSf:96000, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-06-01", askingRent:17.25, term:"10–15 yr", condition:"Cold Dark Shell", days:180, docs:4, archivedDate:null },
  { id:"s37", asset:"Port Newark Distribution Center",status:"Unavailable", floor:"Ground",    floorNum:0, space:"Bldg 1",      sf:412000, listingSf:null, availability:"Feb 28, 2032", listingStatus:"Inactive", onMarketDate:"2021-03-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:6, archivedDate:null },
  { id:"s38", asset:"Port Newark Distribution Center",status:"Unavailable", floor:"Yard",      floorNum:0, space:"Trailer yard",sf:87120, listingSf:null, availability:"Feb 28, 2032", listingStatus:"Inactive", onMarketDate:"2021-03-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s39", asset:"Harbor Square Mall",       status:"Unavailable", floor:"Ground",    floorNum:1, space:"Suite A1",    sf:38000, listingSf:null, availability:"Jul 31, 2029", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s40", asset:"Harbor Square Mall",       status:"Unavailable", floor:"Ground",    floorNum:1, space:"Suite A2",    sf:26500, listingSf:null, availability:"Feb 28, 2027", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s41", asset:"Harbor Square Mall",       status:"Unavailable", floor:"Ground",    floorNum:1, space:"Suite B1",    sf:12000, listingSf:null, availability:"May 31, 2030", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s42", asset:"Harbor Square Mall",       status:"Unavailable", floor:"Ground",    floorNum:1, space:"Suite B2",    sf:18500, listingSf:null, availability:"Dec 31, 2030", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s43", asset:"Harbor Square Mall",       status:"Unavailable", floor:"Ground",    floorNum:1, space:"Suite B3",    sf:4200, listingSf:null, availability:"Apr 30, 2027", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s44", asset:"Harbor Square Mall",       status:"Unavailable", floor:"Ground",    floorNum:1, space:"Suite B4",    sf:2800, listingSf:null, availability:"Jan 31, 2032", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s45", asset:"Harbor Square Mall",       status:"Unavailable", floor:"Ground",    floorNum:1, space:"Suite C1",    sf:3100, listingSf:null, availability:"Jun 30, 2027", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s46", asset:"Harbor Square Mall",       status:"Unavailable", floor:"Ground",    floorNum:1, space:"Suite C2",    sf:1900, listingSf:null, availability:"Mar 31, 2028", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s47", asset:"Harbor Square Mall",       status:"Unavailable", floor:"Ground",    floorNum:1, space:"Suite C3",    sf:1400, listingSf:null, availability:"Aug 31, 2027", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s48", asset:"Harbor Square Mall",       status:"Unavailable", floor:"Ground",    floorNum:1, space:"Suite C4",    sf:1800, listingSf:null, availability:"Oct 31, 2027", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s49", asset:"Harbor Square Mall",       status:"Unavailable", floor:"Ground",    floorNum:1, space:"Suite D1",    sf:2200, listingSf:null, availability:"Mar 31, 2030", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s50", asset:"Harbor Square Mall",       status:"Unavailable", floor:"Ground",    floorNum:1, space:"Suite D2",    sf:3800, listingSf:null, availability:"Jun 30, 2031", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:2, archivedDate:null },
  { id:"s51", asset:"Harbor Square Mall",       status:"Available",   floor:"Ground",    floorNum:1, space:"Suite B5",    sf:6800, listingSf:6800, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-07-18", askingRent:28.00, term:"5–10 yr", condition:"Warm Shell", days:140, docs:3, archivedDate:null },
  { id:"s52", asset:"Harbor Square Mall",       status:"Available",   floor:"Ground",    floorNum:1, space:"Suite C5",    sf:2400, listingSf:2400, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-10-10", askingRent:40.00, term:"5–10 yr", condition:"Pre-Built", days:62, docs:2, archivedDate:null },

  // Meadowlands, Lehigh, Ontario and Alliance
  { id:"s53", asset:"Meadowlands Logistics Center", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite 100", sf:210000, listingSf:null, availability:"May 31, 2029", listingStatus:"Inactive", onMarketDate:"2021-06-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s54", asset:"Meadowlands Logistics Center", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite 200", sf:180000, listingSf:null, availability:"Aug 31, 2027", listingStatus:"Inactive", onMarketDate:"2020-09-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s55", asset:"Meadowlands Logistics Center", status:"Unavailable", floor:"Yard", floorNum:0, space:"Yard A", sf:130680, listingSf:null, availability:"Dec 31, 2028", listingStatus:"Inactive", onMarketDate:"2022-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s56", asset:"Lehigh Commerce Park", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite A1", sf:160000, listingSf:null, availability:"Mar 31, 2028", listingStatus:"Inactive", onMarketDate:"2019-04-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s57", asset:"Lehigh Commerce Park", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite A2", sf:100000, listingSf:null, availability:"Oct 31, 2030", listingStatus:"Inactive", onMarketDate:"2021-11-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s58", asset:"Lehigh Commerce Park", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite B1", sf:75000, listingSf:null, availability:"Feb 28, 2032", listingStatus:"Inactive", onMarketDate:"2022-03-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s59", asset:"Lehigh Commerce Park", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite B2", sf:75000, listingSf:null, availability:"Jun 30, 2027", listingStatus:"Inactive", onMarketDate:"2020-07-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s60", asset:"Ontario Cross-Dock Terminal", status:"Unavailable", floor:"Ground", floorNum:0, space:"Bldg 1", sf:285000, listingSf:null, availability:"Jan 31, 2027", listingStatus:"Inactive", onMarketDate:"2020-02-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s61", asset:"Ontario Cross-Dock Terminal", status:"Unavailable", floor:"Yard", floorNum:0, space:"Lot 1", sf:120000, listingSf:null, availability:"May 31, 2028", listingStatus:"Inactive", onMarketDate:"2023-06-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s62", asset:"Alliance Flex Park", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite 101", sf:12000, listingSf:null, availability:"Feb 28, 2028", listingStatus:"Inactive", onMarketDate:"2021-03-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s63", asset:"Alliance Flex Park", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite 102", sf:8000, listingSf:null, availability:"Jun 30, 2027", listingStatus:"Inactive", onMarketDate:"2022-07-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s64", asset:"Alliance Flex Park", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite 104", sf:10000, listingSf:null, availability:"Apr 30, 2029", listingStatus:"Inactive", onMarketDate:"2021-05-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s65", asset:"Alliance Flex Park", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite 201", sf:15000, listingSf:null, availability:"Sep 30, 2028", listingStatus:"Inactive", onMarketDate:"2019-10-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s66", asset:"Alliance Flex Park", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite 202", sf:9000, listingSf:null, availability:"Jan 31, 2033", listingStatus:"Inactive", onMarketDate:"2023-02-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s67", asset:"Alliance Flex Park", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite 301", sf:20000, listingSf:null, availability:"Jul 31, 2027", listingStatus:"Inactive", onMarketDate:"2020-08-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s68", asset:"Alliance Flex Park", status:"Unavailable", floor:"Ground", floorNum:0, space:"Suite 302", sf:10000, listingSf:null, availability:"Mar 31, 2030", listingStatus:"Inactive", onMarketDate:"2022-04-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s69", asset:"Meadowlands Logistics Center", status:"Available",   floor:"Ground", floorNum:0, space:"Suite 300", sf:150000, listingSf:150000, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-09-09", askingRent:15.50, term:"5–10 yr", condition:"Warm Shell", days:96, docs:3, archivedDate:null },
  { id:"s70", asset:"Lehigh Commerce Park", status:"Available",   floor:"Ground", floorNum:0, space:"Suite A3", sf:60000, listingSf:60000, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-05-18", askingRent:9.25, term:"5–10 yr", condition:"Cold Dark Shell", days:210, docs:3, archivedDate:null },
  { id:"s71", asset:"Alliance Flex Park", status:"Available",   floor:"Ground", floorNum:0, space:"Suite 103", sf:8000, listingSf:8000, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-09-30", askingRent:12.25, term:"3–5 yr", condition:"Pre-Built", days:75, docs:3, archivedDate:null },
  { id:"s72", asset:"Alliance Flex Park", status:"Available",   floor:"Ground", floorNum:0, space:"Suite 203", sf:9000, listingSf:9000, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-11-04", askingRent:12.50, term:"3–5 yr", condition:"Pre-Built", days:40, docs:3, archivedDate:null },
  // Cedar Grove, Lakeshore Village, Sunset Plaza and Bayfront Marketplace
  { id:"s73", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A1", sf:125000, listingSf:null, availability:"Jan 31, 2035", listingStatus:"Inactive", onMarketDate:"2015-02-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s74", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A2", sf:32000, listingSf:null, availability:"Aug 31, 2028", listingStatus:"Inactive", onMarketDate:"2016-09-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s75", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A3", sf:24000, listingSf:null, availability:"Feb 28, 2029", listingStatus:"Inactive", onMarketDate:"2019-03-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s76", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A4", sf:20000, listingSf:null, availability:"May 31, 2028", listingStatus:"Inactive", onMarketDate:"2018-06-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s77", asset:"Cedar Grove Power Center", status:"Available",   floor:"Ground", floorNum:1, space:"Suite A5", sf:14000, listingSf:14000, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-10-01", askingRent:22.08, term:"5–10 yr", condition:"Pre-Built", days:74, docs:3, archivedDate:null },
  { id:"s78", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B1", sf:10500, listingSf:null, availability:"Mar 31, 2030", listingStatus:"Inactive", onMarketDate:"2020-04-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s79", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B2", sf:9500, listingSf:null, availability:"Jul 31, 2031", listingStatus:"Inactive", onMarketDate:"2021-08-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s80", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B3", sf:18000, listingSf:null, availability:"Sep 30, 2027", listingStatus:"Inactive", onMarketDate:"2017-10-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s81", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B4", sf:15000, listingSf:null, availability:"Apr 30, 2029", listingStatus:"Inactive", onMarketDate:"2019-05-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s82", asset:"Cedar Grove Power Center", status:"Available",   floor:"Ground", floorNum:1, space:"Suite B5", sf:6200, listingSf:6200, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-08-06", askingRent:23.52, term:"5–10 yr", condition:"Pre-Built", days:130, docs:3, archivedDate:null },
  { id:"s83", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B6", sf:1500, listingSf:null, availability:"Feb 28, 2027", listingStatus:"Inactive", onMarketDate:"2022-03-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s84", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B7", sf:3000, listingSf:null, availability:"Oct 31, 2030", listingStatus:"Inactive", onMarketDate:"2020-11-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s85", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite C1", sf:4900, listingSf:null, availability:"May 31, 2033", listingStatus:"Inactive", onMarketDate:"2018-06-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s86", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite C2", sf:2200, listingSf:null, availability:"Aug 31, 2031", listingStatus:"Inactive", onMarketDate:"2021-09-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s87", asset:"Cedar Grove Power Center", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite C3", sf:3800, listingSf:null, availability:"Jun 30, 2031", listingStatus:"Inactive", onMarketDate:"2016-07-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s88", asset:"Cedar Grove Power Center", status:"Available",   floor:"Ground", floorNum:1, space:"Suite C4", sf:3000, listingSf:3000, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-10-30", askingRent:22.32, term:"5–10 yr", condition:"Pre-Built", days:45, docs:3, archivedDate:null },
  { id:"s89", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A1", sf:45000, listingSf:null, availability:"Sep 30, 2038", listingStatus:"Inactive", onMarketDate:"2018-10-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s90", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A2", sf:22000, listingSf:null, availability:"Mar 31, 2029", listingStatus:"Inactive", onMarketDate:"2019-04-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s91", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A3", sf:13000, listingSf:null, availability:"Dec 31, 2031", listingStatus:"Inactive", onMarketDate:"2017-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s92", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A4", sf:9000, listingSf:null, availability:"Jun 30, 2027", listingStatus:"Inactive", onMarketDate:"2020-07-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s93", asset:"Lakeshore Village", status:"Available",   floor:"Ground", floorNum:1, space:"Suite A5", sf:8000, listingSf:8000, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-09-17", askingRent:30.60, term:"5–10 yr", condition:"Pre-Built", days:88, docs:3, archivedDate:null },
  { id:"s94", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B1", sf:4400, listingSf:null, availability:"Apr 30, 2028", listingStatus:"Inactive", onMarketDate:"2018-05-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s95", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B2", sf:2400, listingSf:null, availability:"Jan 31, 2032", listingStatus:"Inactive", onMarketDate:"2022-02-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s96", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B3", sf:1300, listingSf:null, availability:"Aug 31, 2026", listingStatus:"Inactive", onMarketDate:"2021-09-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s97", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B4", sf:3200, listingSf:null, availability:"Feb 28, 2030", listingStatus:"Inactive", onMarketDate:"2020-03-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s98", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B5", sf:2800, listingSf:null, availability:"Sep 30, 2029", listingStatus:"Inactive", onMarketDate:"2019-10-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s99", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B6", sf:3600, listingSf:null, availability:"May 31, 2031", listingStatus:"Inactive", onMarketDate:"2021-06-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s100", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B7", sf:1500, listingSf:null, availability:"Jul 31, 2027", listingStatus:"Inactive", onMarketDate:"2017-08-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s101", asset:"Lakeshore Village", status:"Available",   floor:"Ground", floorNum:1, space:"Suite B8", sf:2200, listingSf:2200, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-10-23", askingRent:30.60, term:"5–10 yr", condition:"Pre-Built", days:52, docs:3, archivedDate:null },
  { id:"s102", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B9", sf:1400, listingSf:null, availability:"Oct 31, 2027", listingStatus:"Inactive", onMarketDate:"2022-11-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s103", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite C1", sf:2000, listingSf:null, availability:"Apr 30, 2030", listingStatus:"Inactive", onMarketDate:"2020-05-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s104", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite C2", sf:3600, listingSf:null, availability:"Jul 31, 2031", listingStatus:"Inactive", onMarketDate:"2016-08-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s105", asset:"Lakeshore Village", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite C3", sf:3200, listingSf:null, availability:"Dec 31, 2037", listingStatus:"Inactive", onMarketDate:"2023-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s106", asset:"Lakeshore Village", status:"Available",   floor:"Ground", floorNum:1, space:"Suite C4", sf:2800, listingSf:2800, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-11-11", askingRent:28.20, term:"5–10 yr", condition:"Pre-Built", days:33, docs:3, archivedDate:null },
  { id:"s107", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A1", sf:28000, listingSf:null, availability:"Oct 31, 2034", listingStatus:"Inactive", onMarketDate:"2019-11-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s108", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A2", sf:11000, listingSf:null, availability:"Feb 28, 2030", listingStatus:"Inactive", onMarketDate:"2020-03-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s109", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A3", sf:8000, listingSf:null, availability:"Apr 30, 2028", listingStatus:"Inactive", onMarketDate:"2018-05-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s110", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A4", sf:5200, listingSf:null, availability:"Aug 31, 2031", listingStatus:"Inactive", onMarketDate:"2021-09-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s111", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A5", sf:5800, listingSf:null, availability:"Jan 31, 2032", listingStatus:"Inactive", onMarketDate:"2022-02-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s112", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A6", sf:4500, listingSf:null, availability:"Sep 30, 2030", listingStatus:"Inactive", onMarketDate:"2020-10-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s113", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B1", sf:9500, listingSf:null, availability:"Mar 31, 2034", listingStatus:"Inactive", onMarketDate:"2019-04-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s114", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B2", sf:7200, listingSf:null, availability:"Jul 31, 2031", listingStatus:"Inactive", onMarketDate:"2021-08-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s115", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B3", sf:3600, listingSf:null, availability:"May 31, 2030", listingStatus:"Inactive", onMarketDate:"2020-06-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s116", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B4", sf:2800, listingSf:null, availability:"Dec 31, 2031", listingStatus:"Inactive", onMarketDate:"2022-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s117", asset:"Sunset Plaza", status:"Available",   floor:"Ground", floorNum:1, space:"Suite B5", sf:4200, listingSf:4200, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-07-17", askingRent:57.00, term:"5–10 yr", condition:"Pre-Built", days:150, docs:3, archivedDate:null },
  { id:"s118", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B6", sf:2000, listingSf:null, availability:"Feb 28, 2031", listingStatus:"Inactive", onMarketDate:"2021-03-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s119", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite C1", sf:14000, listingSf:null, availability:"Jun 30, 2028", listingStatus:"Inactive", onMarketDate:"2018-07-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s120", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite C2", sf:4000, listingSf:null, availability:"Jan 31, 2031", listingStatus:"Inactive", onMarketDate:"2021-02-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s121", asset:"Sunset Plaza", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite C3", sf:2200, listingSf:null, availability:"Aug 31, 2032", listingStatus:"Inactive", onMarketDate:"2022-09-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s122", asset:"Sunset Plaza", status:"Available",   floor:"Ground", floorNum:1, space:"Suite C4", sf:5400, listingSf:5400, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-09-17", askingRent:60.60, term:"5–10 yr", condition:"Pre-Built", days:88, docs:3, archivedDate:null },
  { id:"s123", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A1", sf:48000, listingSf:null, availability:"Feb 28, 2036", listingStatus:"Inactive", onMarketDate:"2016-03-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s124", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A2", sf:28000, listingSf:null, availability:"Jul 31, 2028", listingStatus:"Inactive", onMarketDate:"2018-08-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s125", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A3", sf:18000, listingSf:null, availability:"Dec 31, 2029", listingStatus:"Inactive", onMarketDate:"2020-01-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s126", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite A4", sf:9000, listingSf:null, availability:"Apr 30, 2026", listingStatus:"Inactive", onMarketDate:"2021-05-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s127", asset:"Bayfront Marketplace", status:"Available",   floor:"Ground", floorNum:1, space:"Suite A5", sf:12000, listingSf:12000, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-05-23", askingRent:20.16, term:"5–10 yr", condition:"Pre-Built", days:205, docs:3, archivedDate:null },
  { id:"s128", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B1", sf:7500, listingSf:null, availability:"May 31, 2029", listingStatus:"Inactive", onMarketDate:"2019-06-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s129", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B2", sf:2200, listingSf:null, availability:"Mar 31, 2031", listingStatus:"Inactive", onMarketDate:"2021-04-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s130", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B3", sf:2000, listingSf:null, availability:"Aug 31, 2030", listingStatus:"Inactive", onMarketDate:"2020-09-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s131", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B4", sf:1400, listingSf:null, availability:"Jan 31, 2027", listingStatus:"Inactive", onMarketDate:"2022-02-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s132", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B5", sf:1600, listingSf:null, availability:"Oct 31, 2028", listingStatus:"Inactive", onMarketDate:"2018-11-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s133", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B6", sf:1800, listingSf:null, availability:"Jun 30, 2026", listingStatus:"Inactive", onMarketDate:"2021-07-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s134", asset:"Bayfront Marketplace", status:"Available",   floor:"Ground", floorNum:1, space:"Suite B7", sf:2600, listingSf:2600, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-09-10", askingRent:21.21, term:"5–10 yr", condition:"Pre-Built", days:95, docs:3, archivedDate:null },
  { id:"s135", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite B8", sf:2000, listingSf:null, availability:"Feb 28, 2027", listingStatus:"Inactive", onMarketDate:"2020-03-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s136", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite C1", sf:14500, listingSf:null, availability:"Apr 30, 2034", listingStatus:"Inactive", onMarketDate:"2014-05-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s137", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite C2", sf:3000, listingSf:null, availability:"Jul 31, 2034", listingStatus:"Inactive", onMarketDate:"2019-08-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s138", asset:"Bayfront Marketplace", status:"Unavailable", floor:"Ground", floorNum:1, space:"Suite C3", sf:3800, listingSf:null, availability:"Sep 30, 2030", listingStatus:"Inactive", onMarketDate:"2015-10-01", askingRent:null, term:"TBD", condition:"As-Is", days:0, docs:3, archivedDate:null },
  { id:"s139", asset:"Bayfront Marketplace", status:"Available",   floor:"Ground", floorNum:1, space:"Suite C4", sf:2400, listingSf:2400, availability:"Immediate", listingStatus:"Active", onMarketDate:"2026-10-15", askingRent:21.84, term:"5–10 yr", condition:"Pre-Built", days:60, docs:3, archivedDate:null },
]


// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtSf(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(0)}K sf` : `${n} sf`
}

const STATUS_CLS: Record<SpaceStatus, string> = {
  Available:   "bg-success/10 text-success-text",
  Unavailable: "bg-muted text-muted-foreground",
  Archived:    "bg-muted/60 text-muted-foreground/60",
}

/** Availability and status are two separate facts; the single stored status is split into both. */
const availabilityOf = (s: Space) => (s.status === "Available" ? "Available" : "Not available")
const lifecycleOf = (s: Space) => (s.status === "Archived" ? "Archived" : "Active")

const LISTING_CLS: Record<ListingStatus, string> = {
  Active:   "bg-primary/10 text-primary",
  Draft:    "bg-warning/10 text-warning-text",
  Inactive: "bg-muted text-muted-foreground",
}

function Dash() {
  return <span className="text-muted-foreground/40">—</span>
}

function NumCell({ children }: { children: React.ReactNode }) {
  return <span className="block text-right tabular-nums">{children}</span>
}

function textHeader(title: string): ColumnDef<Space>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}

function numHeader(title: string): ColumnDef<Space>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className="justify-end" />
}

// ── Columns ───────────────────────────────────────────────────────────────────

/** The lease in place on an unavailable space, matched on asset and suite as the Leases page lists it. */
function leaseOf(s: Space): Lease | undefined {
  if (s.status !== "Unavailable") return undefined
  const suite = s.space.replace(/^Suite /, "")
  return LEASES.find(l => l.asset === s.asset && (l.suite === suite || l.suite === s.space))
}

function lcol(
  id: string,
  label: string,
  value: (l: Lease) => string | number,
  opts: { right?: boolean; money?: boolean } = {},
): ColumnDef<Space> {
  const header = opts.right ? numHeader(label) : textHeader(label)
  return {
    id,
    accessorFn: s => { const l = leaseOf(s); return l ? value(l) : "" },
    header,
    cell: ({ row }) => {
      const l = leaseOf(row.original)
      const v = l ? value(l) : ""
      if (v === "" || v == null) return opts.right ? <NumCell><Dash /></NumCell> : <Dash />
      const text = opts.money && typeof v === "number" ? `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : String(v)
      return opts.right ? <NumCell>{text}</NumCell> : <span className="text-muted-foreground whitespace-nowrap">{text}</span>
    },
    meta: { label },
  }
}

const ALL_COLUMNS: ColumnDef<Space>[] = [
  {
    id: "active", accessorFn: s => lifecycleOf(s), header: textHeader("Status"),
    cell: ({ row }) => <Badge variant="secondary" className={STATUS_CLS[row.original.status === "Archived" ? "Archived" : "Available"]}>{lifecycleOf(row.original)}</Badge>,
    meta: { label: "Status" },
  },
  {
    id: "asset", accessorFn: s => s.asset, header: textHeader("Property"),
    cell: ({ row }) => <span className="font-medium text-foreground whitespace-nowrap">{row.original.asset}</span>,
    meta: { label: "Property" },
  },
  {
    id: "floor", accessorFn: s => s.floorNum, header: textHeader("Floor"),
    cell: ({ row }) => <span className="font-medium text-foreground whitespace-nowrap">{row.original.floor}</span>,
    meta: { label: "Floor" },
  },
  {
    id: "space", accessorFn: s => s.space, header: textHeader("Unit"),
    cell: ({ row }) => <span className="whitespace-nowrap">{row.original.space}</span>,
    meta: { label: "Unit" },
  },
  {
    id: "available", accessorFn: s => availabilityOf(s), header: textHeader("Availability"),
    cell: ({ row }) => <Badge variant="secondary" className={STATUS_CLS[row.original.status === "Available" ? "Available" : "Unavailable"]}>{availabilityOf(row.original)}</Badge>,
    meta: { label: "Availability" },
  },
  {
    id: "sf", accessorFn: s => s.sf, header: numHeader("Area"),
    cell: ({ row }) => <NumCell><span className="font-medium whitespace-nowrap">{fmtSf(row.original.sf)}</span></NumCell>,
    meta: { label: "Area" },
  },
  {
    id: "listingSf", accessorFn: s => s.listingSf ?? 0, header: numHeader("Listing area"),
    cell: ({ row }) => <NumCell>{row.original.listingSf ? fmtSf(row.original.listingSf) : <Dash />}</NumCell>,
    meta: { label: "Listing area" },
  },
  lcol("tenant", "Tenant", l => l.tenant),
  lcol("lcd", "LCD", l => l.lcd),
  lcol("lxd", "LXD", l => l.lxd),
  {
    id: "listingStatus", accessorFn: s => s.listingStatus, header: textHeader("Listing status"),
    cell: ({ row }) => <Badge variant="secondary" className={LISTING_CLS[row.original.listingStatus]}>{LISTING_LABEL[row.original.listingStatus]}</Badge>,
    meta: { label: "Listing status" },
  },
  {
    id: "onMarketDate", accessorFn: s => s.onMarketDate, header: textHeader("Listing on market date"),
    cell: ({ row }) => <span className="text-muted-foreground whitespace-nowrap">{row.original.onMarketDate}</span>,
    meta: { label: "Listing on market date" },
  },
  lcol("executionDate", "Execution date", l => l.executionDate),
  lcol("breakDate", "Break date", l => l.terminationDate),
  lcol("breakType", "Break type", l => l.terminationType),
  lcol("rentReviewDate", "Rent review date", l => l.rentReviewDate),
  lcol("tenantAct", "Tenant act", l => l.tenantAct),
  lcol("inPlaceBase", "In-place base rent/size/yr", l => l.baseRent, { right: true, money: true }),
  lcol("annualRent", "Annual rent", l => l.annualRent, { right: true, money: true }),
  lcol("inPlaceGross", "In-place gross rent/size/yr", l => l.grossRentPsf, { right: true, money: true }),
  lcol("expiringBase", "Expiring base rent/size/yr", l => l.baseRent, { right: true, money: true }),
  lcol("marketRentPsf", "Market rent/size/yr", l => l.marketRentPsf, { right: true, money: true }),
  lcol("marketRent", "Market rent", l => l.marketRentPsf * l.sf, { right: true, money: true }),
  {
    id: "rentVsMarket", accessorFn: s => { const l = leaseOf(s); return l ? (l.baseRent - l.marketRentPsf) / l.marketRentPsf : 0 },
    header: numHeader("Rent vs. market"),
    cell: ({ row }) => {
      const l = leaseOf(row.original)
      if (!l) return <NumCell><Dash /></NumCell>
      const diff = ((l.baseRent - l.marketRentPsf) / l.marketRentPsf) * 100
      return <NumCell><span className={cn("font-medium", diff >= 0 ? "text-success" : "text-destructive")}>{diff > 0 ? "+" : ""}{diff.toFixed(1)}%</span></NumCell>
    },
    meta: { label: "Rent vs. market" },
  },
  {
    id: "availability", accessorFn: s => s.availability, header: textHeader("Available date"),
    cell: ({ row }) => <span className="whitespace-nowrap">{row.original.availability}</span>,
    meta: { label: "Available date" },
  },
  {
    id: "askingRent", accessorFn: s => s.askingRent ?? 0, header: numHeader("Asking rent"),
    cell: ({ row }) => {
      const rent = row.original.askingRent
      return <NumCell>{rent != null ? <span className="font-medium whitespace-nowrap">{`$${rent.toFixed(2)}/sf`}</span> : <Dash />}</NumCell>
    },
    meta: { label: "Asking rent" },
  },
  {
    id: "term", accessorFn: s => s.term, header: textHeader("Term"),
    cell: ({ row }) => <span className="whitespace-nowrap">{row.original.term}</span>,
    meta: { label: "Term" },
  },
  {
    id: "condition", accessorFn: s => s.condition, header: textHeader("Condition"),
    cell: ({ row }) => <span className="text-muted-foreground whitespace-nowrap">{row.original.condition}</span>,
    meta: { label: "Condition" },
  },
  {
    id: "days", accessorFn: s => s.days, header: numHeader("Days on market"),
    cell: ({ row }) => {
      const days = row.original.days
      return (
        <NumCell>
          {days > 0
            ? <span className={cn("font-medium", days >= 180 ? "text-warning" : "text-foreground")}>{days}d</span>
            : <Dash />}
        </NumCell>
      )
    },
    meta: { label: "Days on market" },
  },
  {
    id: "docs", accessorFn: s => s.docs, header: numHeader("Docs"), enableSorting: false,
    cell: ({ row }) => (
      <NumCell>
        {row.original.docs > 0 ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <FileText className="h-3.5 w-3.5 shrink-0" />
            {row.original.docs}
          </span>
        ) : <Dash />}
      </NumCell>
    ),
    meta: { label: "Docs" },
  },
  {
    id: "archivedDate", accessorFn: s => s.archivedDate ?? "", header: textHeader("Archived date"), enableSorting: false,
    cell: ({ row }) => row.original.archivedDate
      ? <span className="text-muted-foreground whitespace-nowrap">{row.original.archivedDate}</span>
      : <Dash />,
    meta: { label: "Archived date" },
  },
  {
    id: "encumbrances", accessorFn: s => getSpaceEncumbranceCount(s.id), header: textHeader("Encumbrances"),
    cell: ({ row }) => {
      const count = getSpaceEncumbranceCount(row.original.id)
      return count === 0
        ? <Dash />
        : <Badge variant="destructive" className="min-w-6 tabular-nums">{count}</Badge>
    },
    meta: { label: "Encumbrances" },
  },
]


// ── Row actions and bulk actions, as in the VTS spaces list ─────────────────────

function NoteDialog({ space, note, open, onOpenChange, onSave }: {
  space: Space; note: string; open: boolean; onOpenChange: (open: boolean) => void; onSave: (id: string, note: string) => void
}) {
  const [draft, setDraft] = React.useState(note)
  React.useEffect(() => { if (open) setDraft(note) }, [open, note])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onClick={e => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>{note ? "Edit note" : "Add note"}</DialogTitle>
        </DialogHeader>
        <Textarea value={draft} onChange={e => setDraft(e.target.value)} placeholder={`Note for ${space.space}`} aria-label="Note" />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { onSave(space.id, draft); onOpenChange(false) }}>Update</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RowActions({ space, note, onSaveNote }: { space: Space; note: string; onSaveNote: (id: string, note: string) => void }) {
  const [noteOpen, setNoteOpen] = React.useState(false)
  return (
    <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
      <AgentBtn entity="Space" label={`${space.floor} · ${space.space} · ${fmtSf(space.sf)} · ${space.status} · asking $${space.askingRent ?? "TBD"}/sf · ${space.availability}`} />
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-foreground" aria-label={`Actions for ${space.space}`} />}>
          <MoreHorizontal className="h-3.5 w-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {space.status === "Available" && <DropdownMenuItem className="gap-2"><Plus className="h-3.5 w-3.5" />Add lease</DropdownMenuItem>}
          <DropdownMenuItem className="gap-2"><Pencil className="h-3.5 w-3.5" />Edit space</DropdownMenuItem>
          <DropdownMenuItem className="gap-2" onClick={() => setNoteOpen(true)}><StickyNote className="h-3.5 w-3.5" />{note ? "Edit note" : "Add note"}</DropdownMenuItem>
          <DropdownMenuItem className="gap-2"><FileText className="h-3.5 w-3.5" />Documents</DropdownMenuItem>
          {leaseOf(space) && <DropdownMenuItem className="gap-2"><FilePenLine className="h-3.5 w-3.5" />Edit lease</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      <NoteDialog space={space} note={note} open={noteOpen} onOpenChange={setNoteOpen} onSave={onSaveNote} />
    </div>
  )
}

/** Quick actions live in the row menu beside the agent button: add lease, edit space, note, documents and edit lease. */
function actionsColumn(notes: Record<string, string>, onSaveNote: (id: string, note: string) => void): ColumnDef<Space> {
  return {
    id: "actions", header: () => null, enableSorting: false, enableHiding: false, size: 80,
    cell: ({ row }) => <RowActions space={row.original} note={notes[row.original.id] ?? ""} onSaveNote={onSaveNote} />,
  }
}

/** Bulk bar, like the other tables: nothing until rows are selected. Links need on-market (active) listings. */
function SpacesBulkBar({ table }: { table: TanTable<Space> }) {
  const rows = table.getSelectedRowModel().rows
  if (rows.length === 0) return null
  const onMarket = rows.every(r => r.original.listingStatus === "Active")
  // The wording is VTS's own: each button explains itself, and says why when it is off.
  const actions = [
    { label: "Email", icon: Mail, enabled: true,
      tip: "Share spaces using our pre-made VTS email template.", off: "" },
    { label: "Personal links", icon: Link2, enabled: onMarket,
      tip: "Share unique listing links through any communication platform and track your personal performance.",
      off: "Personal links can only be created for on-market listings" },
    { label: "Channel-tracking links", icon: Link2, enabled: onMarket,
      tip: "Link to VTS content in your website, brochures, and other sources, and track aggregate results.",
      off: "Channel-tracking links are only available for on-market listings" },
  ]
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => table.resetRowSelection()}>
        {rows.length} selected<X className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>
      {actions.map(({ label, icon: Icon, enabled, tip, off }) => (
        <Tooltip key={label}>
          <TooltipTrigger render={<span tabIndex={enabled ? undefined : 0} />}>
            <Button variant="outline" size="sm" disabled={!enabled} onClick={label === "Email" ? () => table.resetRowSelection() : undefined}>
              <Icon className="h-3.5 w-3.5" />{label}
            </Button>
          </TooltipTrigger>
          <TooltipContent className="max-w-64">{enabled ? tip : off}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

// ── Views: the same four options as the VTS app tabs, each with its own default columns ───

type View = "available" | "not_available" | "all" | "archived"

const LEASE_COLUMNS = [
  "tenant", "lcd", "lxd", "executionDate", "breakDate", "breakType", "rentReviewDate", "tenantAct",
  "inPlaceBase", "annualRent", "inPlaceGross", "expiringBase", "marketRentPsf", "marketRent", "rentVsMarket",
]
const LISTING_COLUMNS = ["availability", "askingRent", "term", "condition", "days", "docs"]

/** Columns that are on for a view; everything else starts hidden but stays in the column menu. */
function viewVisibility(view: View): Record<string, boolean> {
  const on = new Set(["asset", "floor", "space", "available", "active", "sf", "listingSf"])
  if (view === "available") [...LISTING_COLUMNS, "listingStatus"].forEach(id => on.add(id))
  if (view === "not_available" || view === "all") [...LEASE_COLUMNS, "listingStatus"].forEach(id => on.add(id))
  if (view === "archived") [...LISTING_COLUMNS.filter(id => id !== "term"), "archivedDate"].forEach(id => on.add(id))
  const all = ALL_COLUMNS.map(c => c.id as string).filter(id => id !== "actions")
  return Object.fromEntries(all.map(id => [id, on.has(id)]))
}

/** Listing status sits after availability in the available view and after LXD in the leased views. */
function viewOrder(view: View): string[] {
  const rest = ALL_COLUMNS.map(c => c.id as string).filter(id => id !== "listingStatus")
  const after = view === "available" ? "availability" : "lxd"
  const i = rest.indexOf(after)
  return ["__select__", ...rest.slice(0, i + 1), "listingStatus", ...rest.slice(i + 1), "actions"]
}

// ── Main page ─────────────────────────────────────────────────────────────────

// The same filters as the VTS spaces list, in the same groups. VTS shows Occupancy, Listing status
// and Size range beside the search; Status is added to them here.
interface AssetAttrs {
  region: string; market: string; submarket: string; city: string
  assetManager: string; fund: string; client: string; jvPartner: string; developmentStatus: string; assetType: string
}

const ASSET_ATTRS: Record<string, AssetAttrs> = {
  "VTS Tower Headquarters": { region: "Northeast", market: "New York", submarket: "Midtown", city: "New York", assetManager: "Dana Whitfield", fund: "VTS Core Fund I", client: "Hudson Capital", jvPartner: "Brookfield", developmentStatus: "Stabilized", assetType: "Office" },
  "Empire State Building": { region: "Northeast", market: "New York", submarket: "Midtown South", city: "New York", assetManager: "Marcus Lee", fund: "VTS Core Fund I", client: "Hudson Capital", jvPartner: "Brookfield", developmentStatus: "Stabilized", assetType: "Office" },
  "One Financial Plaza": { region: "Northeast", market: "Providence", submarket: "Downtown Providence", city: "Providence", assetManager: "Marcus Lee", fund: "VTS Value Fund II", client: "Anchor Partners", jvPartner: "Meridian JV", developmentStatus: "Stabilized", assetType: "Office" },
  "Port Newark Distribution Center": { region: "Northeast", market: "Northern New Jersey", submarket: "Port Newark", city: "Newark", assetManager: "Jordan Ellis", fund: "VTS Core Fund I", client: "Garden State Industrial Partners", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Harbor Square Mall": { region: "Northeast", market: "Fairfield County", submarket: "Fairfield", city: "Fairfield", assetManager: "Priya Nair", fund: "VTS Value Fund II", client: "Sound Shore Retail Trust", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Meadowlands Logistics Center": { region: "Northeast", market: "Northern New Jersey", submarket: "Meadowlands", city: "East Rutherford", assetManager: "Jordan Ellis", fund: "VTS Core Fund I", client: "Garden State Industrial Partners", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Lehigh Commerce Park": { region: "Northeast", market: "Lehigh Valley", submarket: "Allentown", city: "Allentown", assetManager: "Marcus Webb", fund: "VTS Value Fund II", client: "Keystone Industrial Trust", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Ontario Cross-Dock Terminal": { region: "West", market: "Inland Empire", submarket: "Ontario", city: "Ontario", assetManager: "Alicia Ramos", fund: "VTS Core Fund I", client: "Pacific Gateway Industrial", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Alliance Flex Park": { region: "Southwest", market: "Dallas-Fort Worth", submarket: "Alliance", city: "Fort Worth", assetManager: "Tom Reilly", fund: "VTS Value Fund II", client: "Lone Star Flex Fund", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Cedar Grove Power Center": { region: "South", market: "Austin", submarket: "Northwest Austin", city: "Austin", assetManager: "Ricardo Salas", fund: "VTS Core Fund I", client: "Hill Country Retail Partners", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Lakeshore Village": { region: "Midwest", market: "Chicago", submarket: "Naperville", city: "Naperville", assetManager: "Hannah Voss", fund: "VTS Value Fund II", client: "DuPage Retail Trust", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Sunset Plaza": { region: "West", market: "Phoenix", submarket: "Scottsdale", city: "Scottsdale", assetManager: "Camille Ortiz", fund: "VTS Core Fund I", client: "Camelback Lifestyle Fund", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Bayfront Marketplace": { region: "Southeast", market: "Tampa", submarket: "Westshore", city: "Tampa", assetManager: "Derek Pruitt", fund: "VTS Value Fund II", client: "Gulf Coast Retail Holdings", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Salesforce Tower": { region: "West", market: "San Francisco", submarket: "SoMa", city: "San Francisco", assetManager: "Priya Patel", fund: "VTS Core Fund I", client: "Pacific Holdings", jvPartner: "Brookfield", developmentStatus: "Lease-up", assetType: "Office" },
}

const attr = (key: keyof AssetAttrs) => (s: Space) => ASSET_ATTRS[s.asset]?.[key] ?? ""
const unique = (key: keyof AssetAttrs) => Array.from(new Set(Object.values(ASSET_ATTRS).map(a => a[key]))).sort()

/** The value each filter key matches on, where it isn't a plain field of the space. */
const FILTER_VALUE: Record<string, (s: Space) => string> = {
  availability: availabilityOf,
  lifecycle: lifecycleOf,
  occupancy: s => (s.status === "Unavailable" ? "Occupied" : "Vacant"),
  listingStatus: s => LISTING_LABEL[s.listingStatus],
  spaceType: s => (s.floorNum === 1 ? "Retail" : "Office"),
  divisible: s => (s.status === "Available" && s.sf >= 15000 ? "Yes" : "No"),
  retailSpaceType: s => (s.floorNum === 1 ? "Inline" : ""),
  region: attr("region"), market: attr("market"), submarket: attr("submarket"), city: attr("city"),
  assetManager: attr("assetManager"), fund: attr("fund"), client: attr("client"), jvPartner: attr("jvPartner"),
  developmentStatus: attr("developmentStatus"), assetType: attr("assetType"),
}

const opts = (values: string[]) => values.map(v => ({ id: v, label: v }))
const options = (id: string, label: string, values: string[], pinned = false) =>
  ({ type: "options" as const, id, label, options: opts(values), pinned })

const SEARCH_ID = "_search"
const SIZE_MAX = 60000

function filterData(assets?: AssetRef[]): FilterMenuData {
  const multi = (assets?.length ?? 0) > 1
  return {
    savedViews: [],
    groups: [
      {
        label: "Space",
        fields: [
          { type: "keyword", id: SEARCH_ID, label: "Keyword", placeholder: "Keyword filter" },
          options("lifecycle", "Status", ["Active", "Archived"], true),
          options("availability", "Availability", ["Available", "Not available"], true),
          ...(multi ? [options("asset", "Asset", assets!.map(a => a.name))] : []),
          options("occupancy", "Occupancy", ["Vacant", "Occupied", "Committed lease"], true),
          options("listingStatus", "Listing status", ["Onboarding", "Needs review", "On-market", "Off-market"], true),
          { type: "range" as const, id: "size", label: "Size range", min: 0, max: SIZE_MAX, step: 500, pinned: true },
          options("spaceType", "Space type", ["Office", "Retail", "Industrial and warehouse", "Flex", "Lab", "Storage", "Parking", "Other"]),
          options("divisible", "Include divisible and contiguous", ["Yes", "No"]),
          options("condition", "Space condition", ["As-Is", "Pre-Built", "Warm Shell", "Cold Dark Shell"]),
          options("assetType", "Asset type", unique("assetType")),
          options("retailSpaceType", "Retail space type", ["Inline", "Anchor", "Pad", "Food court"]),
        ],
      },
      {
        label: "Location",
        fields: [
          options("region", "Region", unique("region")),
          options("market", "Market", unique("market")),
          options("submarket", "Submarket", unique("submarket")),
          options("city", "City", unique("city")),
        ],
      },
      {
        label: "Other",
        fields: [
          options("assetManager", "Asset manager", unique("assetManager")),
          options("fund", "Fund", unique("fund")),
          options("client", "Client", unique("client")),
          options("jvPartner", "JV partner", unique("jvPartner")),
          options("developmentStatus", "Development status", unique("developmentStatus")),
        ],
      },
    ],
  }
}

interface AssetRef { id: string; name: string }

/** The portfolio metrics VTS shows above the spaces list: area, occupancy, vacancy, available, lease roll and sublease. */
function SpacesKpi({ spaces }: { spaces: Space[] }) {
  const live = spaces.filter(s => s.status !== "Archived")
  const sizeOf = (list: Space[]) => list.reduce((a, s) => a + s.sf, 0)
  const area = sizeOf(live)
  const pct = (n: number, of = area) => (of ? `${((n / of) * 100).toFixed(1)}%` : "—")
  const horizon = new Date(); horizon.setMonth(horizon.getMonth() + 18)
  const leaseOfSpace = new Map(live.map(s => [s.id, leaseOf(s)] as const))
  const isLeased = (s: Space) => s.status === "Unavailable"
  const isAvailable = (s: Space) => s.status === "Available"
  const rolls = (s: Space) => { const l = leaseOfSpace.get(s.id); return !!l && new Date(l.lxd) <= horizon }
  const subleased = (s: Space) => leaseOfSpace.get(s.id)?.type === "Sublease"
  const isVacant = (s: Space) => !isLeased(s)

  const leased = sizeOf(live.filter(isLeased))
  const vacant = sizeOf(live.filter(isVacant))
  const available = sizeOf(live.filter(isAvailable))
  const roll = sizeOf(live.filter(rolls))
  const sub = sizeOf(live.filter(subleased))

  // Like VTS: the five biggest groups, then the rest rolled into one row. Grouped by asset when
  // several are shown, otherwise by floor.
  const multi = new Set(live.map(s => s.asset)).size > 1
  function breakdown(title: string, part: string, test: (s: Space) => boolean) {
    const groups = new Map<string, { part: number; total: number }>()
    for (const s of live) {
      const key = multi ? s.asset : s.floor
      const g = groups.get(key) ?? { part: 0, total: 0 }
      g.total += s.sf
      if (test(s)) g.part += s.sf
      groups.set(key, g)
    }
    const sorted = [...groups.entries()].sort((x, y) => y[1].total - x[1].total)
    const row = (label: string, g: { part: number; total: number }) => ({ label, values: [fmtSf(g.part), fmtSf(g.total), pct(g.part, g.total)] })
    const head = sorted.slice(0, 5).map(([label, g]) => row(label, g))
    const rest = sorted.slice(5)
    if (rest.length) head.push(row(`${rest.length} remaining`, { part: rest.reduce((a, [, g]) => a + g.part, 0), total: rest.reduce((a, [, g]) => a + g.total, 0) }))
    return { title, columns: [multi ? "Asset" : "Floor", part, "Total", "Share"], rows: head }
  }

  const kpis: KpiProps[] = [
      { label: "Area", value: fmtSf(area), subtext: `${live.length} spaces`,
        info: "Area is the total size of the spaces shown, not counting archived spaces." },
      { label: "Leased occupancy", value: pct(leased), subtext: fmtSf(leased),
        info: "Leased occupancy represents the percentage of size in your assets that currently have either in-place tenants or committed leases.",
        breakdown: breakdown("Leased occupancy", "Leased", isLeased) },
      { label: "Physical occupancy", value: pct(leased), subtext: fmtSf(leased),
        info: "Physical occupancy represents the percentage of size in your assets that currently have in-place tenants.",
        breakdown: breakdown("Physical occupancy", "Occupied", isLeased) },
      { label: "Physical vacancy", value: pct(vacant), subtext: fmtSf(vacant),
        info: "Physical vacancy represents the percentage of size that does not currently have an in-place tenant.",
        breakdown: breakdown("Physical vacancy", "Vacant", isVacant) },
      { label: "Total available", value: pct(available), subtext: fmtSf(available),
        info: "Total available represents the percentage of size that is currently marked as available. You can set a space as available or not available by editing it.",
        breakdown: breakdown("Total available", "Available", isAvailable) },
      { label: "18 month lease roll", value: pct(roll), subtext: fmtSf(roll),
        info: "The 18 month lease roll represents the percentage of size with leases expiring in the next 18 months.",
        breakdown: breakdown("18 month lease roll", "Rolling", rolls) },
      { label: "Subleased area", value: pct(sub), subtext: fmtSf(sub),
        info: "Subleased area represents the percentage of size currently subleased by the tenant.",
        breakdown: breakdown("Subleased area", "Subleased", subleased) },
      { label: "Sublease available", value: "—", subtext: "none listed",
        info: "Sublease available represents the percentage of size that tenants have listed as available for sublease." },
  ]

  return (
    <Card className="gap-0 py-0">
      <KpiGroup className="@6xl:grid-cols-8">
        {kpis.map(k => <Kpi key={k.label} {...k} />)}
      </KpiGroup>
    </Card>
  )
}

export function SpacesPage({ assets, onSpaceClick, initialFilters }: { assets?: AssetRef[], onSpaceClick?: (s: Space) => void, initialFilters?: FilterMenuValue }) {
  const isMultiAsset = (assets?.length ?? 0) > 1
  const [notes, setNotes] = React.useState<Record<string, string>>({})
  const saveNote = React.useCallback((id: string, note: string) => setNotes(prev => ({ ...prev, [id]: note })), [])
  const [filterValue, setFilterValue] = React.useState<FilterMenuValue>(initialFilters ?? { availability: ["Available"], lifecycle: ["Active"] })
  const listOf = (key: string) => (Array.isArray(filterValue[key]) ? (filterValue[key] as string[]) : [])
  const search = typeof filterValue[SEARCH_ID] === "string" ? (filterValue[SEARCH_ID] as string) : ""

  // Availability and status are separate filters. The view only decides which columns start on.
  const availabilities = listOf("availability")
  const lifecycles = listOf("lifecycle")
  const view: View = lifecycles.length === 1 && lifecycles[0] === "Archived"
    ? "archived"
    : availabilities.length === 1
      ? (availabilities[0] === "Available" ? "available" : "not_available")
      : "all"

  // When switching to a single asset, drop the asset filter
  React.useEffect(() => {
    if (!isMultiAsset) setFilterValue(prev => { if (!("asset" in prev)) return prev; const n = { ...prev }; delete n.asset; return n })
  }, [isMultiAsset])

  const data = React.useMemo(() => filterData(assets), [assets])
  const pinnedFields = React.useMemo(
    () => data.groups.flatMap(g => g.fields).filter(f => f.type === "keyword" || ("pinned" in f && f.pinned)).map(f => f.id),
    [data],
  )

  const columns = React.useMemo(
    () => [...(isMultiAsset ? ALL_COLUMNS : ALL_COLUMNS.filter(c => c.id !== "asset")), actionsColumn(notes, saveNote)],
    [isMultiAsset, notes, saveNote],
  )

  const kpiSpaces = React.useMemo(
    () => SPACES.filter(s => !assets?.length || assets.some(a => a.name === s.asset)),
    [isMultiAsset, assets],
  )

  const filtered = React.useMemo(() => {
    let r = [...SPACES].filter(s => !assets?.length || assets.some(a => a.name === s.asset))
    for (const [key, v] of Object.entries(filterValue)) {
      if (key === SEARCH_ID) continue
      if (key === "size") {
        const { min, max } = v as FilterMenuRange
        r = r.filter(s => s.sf >= min && (max >= SIZE_MAX || s.sf <= max))
        continue
      }
      const values = v as string[]
      if (!values.length) continue
      // Archived spaces have no live availability: they only show when Archived is picked, whatever the availability filter says.
      if (key === "availability") { r = r.filter(s => (s.status === "Archived" && lifecycles.includes("Archived")) || values.includes(availabilityOf(s))); continue }
      r = r.filter(s => values.includes(FILTER_VALUE[key]?.(s) ?? String(s[key as keyof Space])))
    }
    if (search.trim()) r = r.filter(x => matchesSearch(x, search))
    return r
  }, [filterValue, isMultiAsset, assets, search, lifecycles])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="@container min-w-full flex-1 *:min-w-0 *:flex-1 md:min-w-0">
          <FilterMenu data={data} value={filterValue} onValueChange={setFilterValue} pinnedFields={pinnedFields} />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download className="h-3.5 w-3.5" />
              Export
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="gap-2 text-sm"><FileType2 className="h-3.5 w-3.5" />Download as PDF</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Download as Excel</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {view !== "archived" && (
            <Button variant="outline">
              <Plus className="h-3.5 w-3.5" />Add scenario
            </Button>
          )}
          {view !== "archived" && (
            <Button>
              <Plus className="h-3.5 w-3.5" />Add space
            </Button>
          )}
        </div>
      </div>

      <SpacesKpi spaces={kpiSpaces} />

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          key={view}
          data={{
            columns,
            rows: filtered,
            getRowId: s => s.id,
            canSelectRow: s => s.status === "Available",
            selectDisabledReason: s => (s.status === "Available" ? undefined : "Only available spaces can be shared"),
            initialSorting: [{ id: "floor", desc: false }],
            pageSize: 10,
            pageSizeOptions: [10, 25, 50],
            emptyMessage: "No spaces match your filters.",
            features: { globalFilter: false, columnFilters: false, columnOrdering: true, rowSelection: true },
            initialState: { columnVisibility: viewVisibility(view), columnOrder: viewOrder(view) },
          }}
          toolbar={table => <SpacesBulkBar table={table} />}
          onRowClick={onSpaceClick}
          getRowLabel={s => `Open ${s.space} on ${s.floor}`}
        />
      </div>
    </div>
  )
}
