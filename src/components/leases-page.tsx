import { Badge, type BadgeTone } from "@/components/ui/badge"
import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { FilterMenu, type FilterMenuData, type FilterMenuValue, type FilterMenuRange } from "@/components/blocks/filter-menu"
import { FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import { Button } from "@/components/ui/button"
import { Download, FileSpreadsheet, FilePenLine, FileText, ChevronDown, Info, MoreHorizontal, Plus, Eye, EyeOff, Trash2 } from "lucide-react"
import { AgentBtn } from "@/components/agent-btn"
import { TenantAvatar } from "@/components/tenant-avatar"
import { ADDITIONAL_LEASES } from "@/lib/lease-data-new"
import { openEditLease, setAddLeaseOpen, useAddedLeases, useLeaseEdits, useRemovedLeases } from "@/lib/add-lease"
import { DeleteLeaseDialog } from "@/components/delete-lease-dialog"
import { generateLeases } from "@/lib/portfolio-fill"
import { BASE_SPACES } from "@/lib/spaces-data"
import { ASSET_ATTRS, type AssetAttrs } from "@/lib/asset-attrs"
import { TENANT_PARENT, tenantMeta } from "@/lib/tenant-meta"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { downloadCsv } from "@/lib/export-csv"
import { DataSourceLabel } from "@/components/data-source-label"
import { ExecutedLeaseReport } from "@/components/executed-lease-report"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import type { Row } from "@tanstack/react-table"

// ── Types ──────────────────────────────────────────────────────────────────────

export interface Lease {
  id: string
  tenant: string
  asset: string
  floor: string
  suite: string
  sf: number
  baseRent: number          // $/sf/yr in-place base
  annualRent: number        // total annual base rent
  additionalRentPsf: number // $/sf/yr additional (TMI/CAM)
  grossRentPsf: number      // $/sf/yr base + additional
  marketRentPsf: number     // $/sf/yr market comparable
  renewalStatus: string     // legacy renewal status: "Renewing" | "Negotiating" | "Not renewing" | "" (unknown)
  salesR12?: number         // trailing 12-mo sales (retail only)
  ocr?: number              // occupancy cost ratio % (retail only)
  lastUpdate: string        // MM/DD/YYYY
  lcd: string
  lxd: string
  executionDate: string
  terminationDate: string   // "" if none
  terminationType: string   // "Landlord only" | "Tenant only" | "Mutual" | ""
  rentReviewDate: string    // "" if none
  tenantAct: string         // e.g. "Retail Leases Act" | ""
  passingRentYr: number     // annual passing rent
  passingRentPsf: number    // passing rent $/sf/yr
  nextRent: number          // next step rent $/sf/yr (0 if none)
  term: number
  remaining: number
  leaseStatus: "In Place" | "Committed" | "Subleased" | "Expired"
  status: "Active" | "Expiring soon" | "Expired" | "Pending"
  type: "Direct" | "Sublease"
  options: string[]
  leaseStructure?: string   // "Full service" | "Modified gross" | "Triple net"
  monthToMonth?: boolean
}

// ── Mock data ─────────────────────────────────────────────────────────────────

const BASE_LEASES: Lease[] = [
  { id: "l01", tenant: "Blackstone Inc.",           asset: "VTS Tower Headquarters", floor: "Floor 14", suite: "1400",      sf: 10000,  baseRent: 102.50, annualRent: 1025000,  additionalRentPsf: 28.50, grossRentPsf: 131.00, marketRentPsf: 118.00, renewalStatus: "Renewing",  lastUpdate: "07/10/2026", lcd: "07/01/2020", lxd: "06/30/2030", executionDate: "05/15/2020", terminationDate: "",           terminationType: "",              rentReviewDate: "07/01/2025", tenantAct: "",                 passingRentYr: 1025000,  passingRentPsf: 102.50, nextRent: 107.60, term: 120, remaining: 46, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "ROFO"] },
  { id: "l02", tenant: "Blackstone Inc.",           asset: "VTS Tower Headquarters", floor: "Floor 13", suite: "1300",      sf: 18000,  baseRent: 102.50, annualRent: 1845000,  additionalRentPsf: 28.50, grossRentPsf: 131.00, marketRentPsf: 118.00, renewalStatus: "Renewing",  lastUpdate: "07/10/2026", lcd: "07/01/2020", lxd: "06/30/2030", executionDate: "05/15/2020", terminationDate: "",           terminationType: "",              rentReviewDate: "07/01/2025", tenantAct: "",                 passingRentYr: 1845000,  passingRentPsf: 102.50, nextRent: 107.60, term: 120, remaining: 46, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "Expansion Option", "ROFO"] },
  { id: "l03", tenant: "Vantage Point Capital LP",  asset: "VTS Tower Headquarters", floor: "Floor 12", suite: "1200",      sf: 18000,  baseRent: 98.35,  annualRent: 1770300,  additionalRentPsf: 26.40, grossRentPsf: 124.75, marketRentPsf: 112.00, renewalStatus: "Negotiating",     lastUpdate: "06/28/2026", lcd: "01/01/2023", lxd: "12/31/2029", executionDate: "11/18/2022", terminationDate: "",           terminationType: "",              rentReviewDate: "01/01/2026", tenantAct: "",                 passingRentYr: 1770300,  passingRentPsf: 98.35,  nextRent: 103.27, term: 84,  remaining: 40, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option"] },
  { id: "l04", tenant: "Amazon.com Inc.",           asset: "VTS Tower Headquarters", floor: "Floor 11", suite: "1100",      sf: 18000,  baseRent: 89.12,  annualRent: 1604160,  additionalRentPsf: 24.80, grossRentPsf: 113.92, marketRentPsf: 108.00, renewalStatus: "Not renewing",    lastUpdate: "07/01/2026", lcd: "10/01/2022", lxd: "09/30/2029", executionDate: "08/20/2022", terminationDate: "",           terminationType: "",              rentReviewDate: "10/01/2025", tenantAct: "",                 passingRentYr: 1604160,  passingRentPsf: 89.12,  nextRent: 93.58,  term: 84,  remaining: 37, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "Expansion Option"] },
  { id: "l05", tenant: "Amazon.com Inc.",           asset: "VTS Tower Headquarters", floor: "Floor 10", suite: "1000",      sf: 18000,  baseRent: 89.12,  annualRent: 1604160,  additionalRentPsf: 24.80, grossRentPsf: 113.92, marketRentPsf: 108.00, renewalStatus: "Not renewing",    lastUpdate: "07/01/2026", lcd: "10/01/2020", lxd: "09/30/2030", executionDate: "08/20/2020", terminationDate: "",           terminationType: "",              rentReviewDate: "10/01/2025", tenantAct: "",                 passingRentYr: 1604160,  passingRentPsf: 89.12,  nextRent: 93.58,  term: 120, remaining: 49, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: [] },
  { id: "l06", tenant: "Sullivan & Cromwell LLP",   asset: "VTS Tower Headquarters", floor: "Floor 8",  suite: "0800",      sf: 20000,  baseRent: 93.14,  annualRent: 1862800,  additionalRentPsf: 27.10, grossRentPsf: 120.24, marketRentPsf: 110.00, renewalStatus: "Renewing",  lastUpdate: "05/20/2026", lcd: "05/01/2019", lxd: "04/30/2029", executionDate: "03/12/2019", terminationDate: "04/30/2027", terminationType: "Tenant only",   rentReviewDate: "05/01/2024", tenantAct: "",                 passingRentYr: 1862800,  passingRentPsf: 93.14,  nextRent: 97.80,  term: 120, remaining: 32, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "Termination Option"] },
  { id: "l07", tenant: "Sullivan & Cromwell LLP",   asset: "VTS Tower Headquarters", floor: "Floor 7",  suite: "0700",      sf: 20000,  baseRent: 93.14,  annualRent: 1862800,  additionalRentPsf: 27.10, grossRentPsf: 120.24, marketRentPsf: 110.00, renewalStatus: "Renewing",  lastUpdate: "05/20/2026", lcd: "05/01/2019", lxd: "04/30/2029", executionDate: "03/12/2019", terminationDate: "",           terminationType: "",              rentReviewDate: "05/01/2024", tenantAct: "",                 passingRentYr: 1862800,  passingRentPsf: 93.14,  nextRent: 97.80,  term: 120, remaining: 32, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "ROFR"] },
  { id: "l08", tenant: "Pacific Wealth Management", asset: "VTS Tower Headquarters", floor: "Floor 5",  suite: "0500",      sf: 20000,  baseRent: 89.60,  annualRent: 1792000,  additionalRentPsf: 25.50, grossRentPsf: 115.10, marketRentPsf: 106.00, renewalStatus: "Negotiating",     lastUpdate: "06/15/2026", lcd: "12/01/2021", lxd: "11/30/2028", executionDate: "10/08/2021", terminationDate: "",           terminationType: "",              rentReviewDate: "12/01/2024", tenantAct: "",                 passingRentYr: 1792000,  passingRentPsf: 89.60,  nextRent: 94.08,  term: 84,  remaining: 27, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "ROFO"] },
  { id: "l09", tenant: "Arthur & Brennan LLP",      asset: "VTS Tower Headquarters", floor: "Floor 4",  suite: "0400",      sf: 20000,  baseRent: 87.00,  annualRent: 1740000,  additionalRentPsf: 24.00, grossRentPsf: 111.00, marketRentPsf: 104.00, renewalStatus: "Renewing",  lastUpdate: "04/30/2026", lcd: "01/01/2020", lxd: "12/31/2029", executionDate: "11/22/2019", terminationDate: "",           terminationType: "",              rentReviewDate: "01/01/2025", tenantAct: "",                 passingRentYr: 1740000,  passingRentPsf: 87.00,  nextRent: 91.35,  term: 120, remaining: 40, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "ROFO"] },
  { id: "l10", tenant: "Meridian Health Partners",  asset: "VTS Tower Headquarters", floor: "Floor 3",  suite: "0300",      sf: 12000,  baseRent: 85.50,  annualRent: 1026000,  additionalRentPsf: 23.20, grossRentPsf: 108.70, marketRentPsf: 102.00, renewalStatus: "Negotiating",     lastUpdate: "07/05/2026", lcd: "04/01/2018", lxd: "03/31/2028", executionDate: "02/14/2018", terminationDate: "",           terminationType: "",              rentReviewDate: "04/01/2023", tenantAct: "",                 passingRentYr: 1026000,  passingRentPsf: 85.50,  nextRent: 89.78,  term: 120, remaining: 19, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "Expansion Option"] },
  { id: "l11", tenant: "The Carlyle Group Inc.",    asset: "VTS Tower Headquarters", floor: "Floor 2",  suite: "0200",      sf: 20000,  baseRent: 91.00,  annualRent: 1820000,  additionalRentPsf: 26.00, grossRentPsf: 117.00, marketRentPsf: 108.00, renewalStatus: "Not renewing",    lastUpdate: "06/01/2026", lcd: "07/01/2018", lxd: "06/30/2028", executionDate: "05/10/2018", terminationDate: "06/30/2026", terminationType: "Mutual",        rentReviewDate: "07/01/2023", tenantAct: "",                 passingRentYr: 1820000,  passingRentPsf: 91.00,  nextRent: 0,      term: 120, remaining: 22, leaseStatus: "Subleased",  status: "Active",        type: "Sublease", options: ["Renewal Option", "Termination Option", "ROFR"] },
  { id: "l12", tenant: "CVS Health Corporation",    asset: "VTS Tower Headquarters", floor: "Floor 1",  suite: "0100",      sf: 5000,   baseRent: 72.00,  annualRent: 360000,   additionalRentPsf: 18.00, grossRentPsf: 90.00,  marketRentPsf: 85.00,  renewalStatus: "Renewing",  salesR12: 2800000, ocr: 12.9, lastUpdate: "07/08/2026", lcd: "01/01/2018", lxd: "12/31/2027", executionDate: "11/15/2017", terminationDate: "",           terminationType: "",              rentReviewDate: "01/01/2023", tenantAct: "Retail Leases Act", passingRentYr: 360000,   passingRentPsf: 72.00,  nextRent: 75.60,  term: 120, remaining: 16, leaseStatus: "In Place",   status: "Expiring soon", type: "Direct",   options: ["Renewal Option"] },
  { id: "l13", tenant: "Pfizer",                    asset: "VTS Tower Headquarters", floor: "Floor 12", suite: "1200",      sf: 117000, baseRent: 78.00,  annualRent: 9126000,  additionalRentPsf: 22.00, grossRentPsf: 100.00, marketRentPsf: 112.00, renewalStatus: "Negotiating",     lastUpdate: "07/12/2026", lcd: "09/15/2016", lxd: "09/15/2026", executionDate: "07/20/2016", terminationDate: "",           terminationType: "",              rentReviewDate: "",           tenantAct: "",                 passingRentYr: 9126000,  passingRentPsf: 78.00,  nextRent: 0,      term: 120, remaining: 1,  leaseStatus: "In Place",   status: "Expiring soon", type: "Direct",   options: ["Renewal Option"] },
  { id: "l14", tenant: "Morgan Stanley",            asset: "VTS Tower Headquarters", floor: "Floors 8-11", suite: "0800-1100", sf: 116000, baseRent: 95.00, annualRent: 11020000, additionalRentPsf: 27.50, grossRentPsf: 122.50, marketRentPsf: 115.00, renewalStatus: "Negotiating",  lastUpdate: "07/14/2026", lcd: "11/01/2016", lxd: "11/01/2026", executionDate: "09/08/2016", terminationDate: "",           terminationType: "",              rentReviewDate: "",           tenantAct: "",                 passingRentYr: 11020000, passingRentPsf: 95.00,  nextRent: 0,      term: 120, remaining: 2,  leaseStatus: "In Place",   status: "Expiring soon", type: "Direct",   options: ["Renewal Option"] },
  { id: "l15", tenant: "Deloitte LLP",              asset: "VTS Tower Headquarters", floor: "Floor 5",  suite: "0500",      sf: 43000,  baseRent: 88.00,  annualRent: 3784000,  additionalRentPsf: 25.00, grossRentPsf: 113.00, marketRentPsf: 106.00, renewalStatus: "",                lastUpdate: "06/30/2026", lcd: "12/01/2026", lxd: "11/30/2036", executionDate: "04/22/2026", terminationDate: "",           terminationType: "",              rentReviewDate: "12/01/2031", tenantAct: "",                 passingRentYr: 3784000,  passingRentPsf: 88.00,  nextRent: 92.40,  term: 120, remaining: 123, leaseStatus: "Committed",  status: "Pending",      type: "Direct",   options: [] },
  { id: "l16", tenant: "KPMG",                      asset: "VTS Tower Headquarters", floor: "Floor 34", suite: "3400",      sf: 117000, baseRent: 92.00,  annualRent: 10764000, additionalRentPsf: 26.50, grossRentPsf: 118.50, marketRentPsf: 113.00, renewalStatus: "Not renewing",    lastUpdate: "07/02/2026", lcd: "01/31/2017", lxd: "01/31/2027", executionDate: "11/30/2016", terminationDate: "",           terminationType: "",              rentReviewDate: "01/31/2022", tenantAct: "",                 passingRentYr: 10764000, passingRentPsf: 92.00,  nextRent: 0,      term: 120, remaining: 5,  leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option"] },
  { id: "l17", tenant: "Ernst & Young",             asset: "VTS Tower Headquarters", floor: "Floor 22", suite: "2200",      sf: 80100,  baseRent: 94.00,  annualRent: 7529400,  additionalRentPsf: 27.00, grossRentPsf: 121.00, marketRentPsf: 114.00, renewalStatus: "Renewing",  lastUpdate: "06/20/2026", lcd: "03/01/2017", lxd: "03/01/2027", executionDate: "01/10/2017", terminationDate: "",           terminationType: "",              rentReviewDate: "03/01/2022", tenantAct: "",                 passingRentYr: 7529400,  passingRentPsf: 94.00,  nextRent: 98.70,  term: 120, remaining: 7,  leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Contraction Option"] },
  { id: "l18", tenant: "HSBC Holdings",             asset: "VTS Tower Headquarters", floor: "Floor 9",  suite: "0900",      sf: 69300,  baseRent: 85.00,  annualRent: 5890500,  additionalRentPsf: 24.00, grossRentPsf: 109.00, marketRentPsf: 108.00, renewalStatus: "Renewing",  lastUpdate: "05/15/2026", lcd: "04/15/2017", lxd: "04/15/2030", executionDate: "02/28/2017", terminationDate: "",           terminationType: "",              rentReviewDate: "04/15/2022", tenantAct: "",                 passingRentYr: 5890500,  passingRentPsf: 85.00,  nextRent: 89.25,  term: 156, remaining: 44, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["ROFO"] },
  { id: "l19", tenant: "Latham & Watkins",          asset: "VTS Tower Headquarters", floor: "Floors 14-15", suite: "1400-1500", sf: 119000, baseRent: 98.00, annualRent: 11662000, additionalRentPsf: 28.00, grossRentPsf: 126.00, marketRentPsf: 116.00, renewalStatus: "Renewing", lastUpdate: "06/10/2026", lcd: "05/01/2017", lxd: "05/01/2027", executionDate: "03/15/2017", terminationDate: "",          terminationType: "",              rentReviewDate: "05/01/2022", tenantAct: "",                 passingRentYr: 11662000, passingRentPsf: 98.00,  nextRent: 102.90, term: 120, remaining: 8,  leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option"] },
  { id: "l20", tenant: "JPMorgan Chase",            asset: "VTS Tower Headquarters", floor: "Floor 6",  suite: "0600",      sf: 55800,  baseRent: 82.00,  annualRent: 4575600,  additionalRentPsf: 23.50, grossRentPsf: 105.50, marketRentPsf: 108.00, renewalStatus: "Renewing",  lastUpdate: "07/09/2026", lcd: "06/30/2017", lxd: "06/30/2030", executionDate: "04/25/2017", terminationDate: "",           terminationType: "",              rentReviewDate: "06/30/2022", tenantAct: "",                 passingRentYr: 4575600,  passingRentPsf: 82.00,  nextRent: 86.10,  term: 156, remaining: 46, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Expansion Option"] },
  { id: "l21", tenant: "Skadden Arps",              asset: "VTS Tower Headquarters", floor: "Floor 18", suite: "1800",      sf: 91200,  baseRent: 96.00,  annualRent: 8755200,  additionalRentPsf: 27.50, grossRentPsf: 123.50, marketRentPsf: 116.00, renewalStatus: "Renewing",  lastUpdate: "04/22/2026", lcd: "10/01/2021", lxd: "09/30/2031", executionDate: "08/05/2021", terminationDate: "",           terminationType: "",              rentReviewDate: "10/01/2026", tenantAct: "",                 passingRentYr: 8755200,  passingRentPsf: 96.00,  nextRent: 100.80, term: 120, remaining: 61, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: [] },
  { id: "l22", tenant: "Citigroup",                 asset: "VTS Tower Headquarters", floor: "Floors 20-22", suite: "2000-2200", sf: 134000, baseRent: 91.00, annualRent: 12194000, additionalRentPsf: 26.00, grossRentPsf: 117.00, marketRentPsf: 112.00, renewalStatus: "Renewing", lastUpdate: "07/06/2026", lcd: "03/31/2018", lxd: "03/31/2028", executionDate: "01/30/2018", terminationDate: "",          terminationType: "",              rentReviewDate: "03/31/2023", tenantAct: "",                 passingRentYr: 12194000, passingRentPsf: 91.00,  nextRent: 95.55,  term: 120, remaining: 19, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option"] },
  { id: "l23", tenant: "McKinsey & Co.",            asset: "VTS Tower Headquarters", floor: "Floor 29", suite: "2900",      sf: 48600,  baseRent: 99.00,  annualRent: 4811400,  additionalRentPsf: 28.50, grossRentPsf: 127.50, marketRentPsf: 118.00, renewalStatus: "Renewing",  lastUpdate: "03/18/2026", lcd: "11/15/2021", lxd: "11/15/2031", executionDate: "09/20/2021", terminationDate: "",           terminationType: "",              rentReviewDate: "11/15/2026", tenantAct: "",                 passingRentYr: 4811400,  passingRentPsf: 99.00,  nextRent: 103.95, term: 120, remaining: 63, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: [] },
  { id: "l24", tenant: "Blackrock",                 asset: "VTS Tower Headquarters", floor: "Floor 30", suite: "3000",      sf: 52000,  baseRent: 97.00,  annualRent: 5044000,  additionalRentPsf: 28.00, grossRentPsf: 125.00, marketRentPsf: 118.00, renewalStatus: "Renewing",  lastUpdate: "06/25/2026", lcd: "01/01/2022", lxd: "12/31/2031", executionDate: "10/28/2021", terminationDate: "",           terminationType: "",              rentReviewDate: "01/01/2027", tenantAct: "",                 passingRentYr: 5044000,  passingRentPsf: 97.00,  nextRent: 101.85, term: 120, remaining: 65, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option"] },
  { id: "l25", tenant: "Verizon Media",             asset: "VTS Tower Headquarters", floor: "Floor 25", suite: "2500",      sf: 44000,  baseRent: 88.00,  annualRent: 3872000,  additionalRentPsf: 25.00, grossRentPsf: 113.00, marketRentPsf: 106.00, renewalStatus: "Not renewing",    lastUpdate: "07/03/2026", lcd: "06/01/2019", lxd: "05/31/2027", executionDate: "04/10/2019", terminationDate: "",           terminationType: "",              rentReviewDate: "06/01/2024", tenantAct: "",                 passingRentYr: 3872000,  passingRentPsf: 88.00,  nextRent: 0,      term: 96,  remaining: 9,  leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: [] },
  { id: "l26", tenant: "Goldman Sachs",             asset: "One Financial Plaza",    floor: "Floor 11", suite: "1100",      sf: 28000,  baseRent: 90.00,  annualRent: 2520000,  additionalRentPsf: 25.50, grossRentPsf: 115.50, marketRentPsf: 108.00, renewalStatus: "Renewing",  lastUpdate: "05/30/2026", lcd: "03/01/2021", lxd: "02/28/2031", executionDate: "01/12/2021", terminationDate: "",           terminationType: "",              rentReviewDate: "03/01/2026", tenantAct: "",                 passingRentYr: 2520000,  passingRentPsf: 90.00,  nextRent: 94.50,  term: 120, remaining: 54, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["ROFO"] },
  { id: "l27", tenant: "Uber Technologies",         asset: "Salesforce Tower",       floor: "Floor 18", suite: "1800A",     sf: 28000,  baseRent: 98.00,  annualRent: 2744000,  additionalRentPsf: 28.00, grossRentPsf: 126.00, marketRentPsf: 116.00, renewalStatus: "Not renewing",    lastUpdate: "07/11/2026", lcd: "09/01/2022", lxd: "08/31/2027", executionDate: "07/15/2022", terminationDate: "",           terminationType: "",              rentReviewDate: "",           tenantAct: "",                 passingRentYr: 2744000,  passingRentPsf: 98.00,  nextRent: 0,      term: 60,  remaining: 12, leaseStatus: "In Place",   status: "Expiring soon", type: "Direct",   options: [] },
  ...(ADDITIONAL_LEASES as unknown as Lease[]),
]

// Every asset is filled out with in-place, rolling and expired leases. See portfolio-fill.ts.
export const LEASES: Lease[] = [...BASE_LEASES, ...generateLeases(BASE_LEASES, BASE_SPACES)]

// ── Derived attributes ────────────────────────────────────────────────────────
// Everything the list filters on that the lease record itself does not carry. Derived from the asset, tenant and lease, the same way every time.

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
const parseDate = (s: string) => { const [m, d, y] = s.split("/").map(Number); return new Date(y, m - 1, d) }
const formatDate = (d: Date) => `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`
/** MM/DD/YYYY to a sortable YYYYMMDD string. Empty dates sort first. */
const dateKey = (s: string) => (s ? `${s.slice(6, 10)}${s.slice(0, 2)}${s.slice(3, 5)}` : "")
/** The data's own "today": the newest update on any lease. Activity and the chart count from here. */
/** Most recent lastUpdate across the lease list, as MM/DD/YYYY. */
const LATEST_LEASE_UPDATE = LEASES.reduce((latest, l) => (parseDate(l.lastUpdate) > parseDate(latest) ? l.lastUpdate : latest), LEASES[0]?.lastUpdate ?? "")
const DATA_NOW = LEASES.reduce((latest, l) => { const d = parseDate(l.lastUpdate); return d > latest ? d : latest }, new Date(2000, 0, 1))
const daysSince = (s: string) => Math.floor((DATA_NOW.getTime() - parseDate(s).getTime()) / 86_400_000)

const OWNERS = Array.from(new Set(Object.values(ASSET_ATTRS).map(a => a.assetManager))).sort()
const SENTIMENTS = ["Positive", "Neutral", "Negative"]
const RETAIL_LEASE_TYPES = ["Triple net", "Modified gross", "Percentage rent"]
const RENEWAL_STATUSES = ["Renewing", "Negotiating", "Not renewing"]
const TERM_LABELS = { term: "Term lease", monthToMonth: "Month to month lease" }

const isRetail = (l: Lease) => l.salesR12 != null || l.tenantAct.includes("Retail") || ASSET_ATTRS[l.asset]?.assetType === "Retail"
const monthToMonth = (l: Lease) => (l.leaseStatus === "In Place" && parseDate(l.lxd) < DATA_NOW ? TERM_LABELS.monthToMonth : TERM_LABELS.term)

function activityBucket(l: Lease) {
  const d = daysSince(l.lastUpdate)
  return d < 30 ? "Less than 30 days" : d < 60 ? "30 to 59 days" : d <= 90 ? "60 to 90 days" : "More than 90 days"
}

const assetAttr = (key: keyof AssetAttrs) => (l: Lease) => ASSET_ATTRS[l.asset]?.[key] ?? ""

/** The value each options filter matches on. Filters not listed here match a plain field of the lease. */
const FILTER_VALUE: Record<string, (l: Lease) => string> = {
  retailOnly: l => (isRetail(l) ? "Retail only" : ""),
  spaceType: l => (ASSET_ATTRS[l.asset]?.assetType === "Industrial" ? "Industrial and warehouse" : isRetail(l) ? "Retail" : "Office"),
  monthToMonth,
  industry: l => tenantMeta(l.tenant).industry,
  retailSpaceType: l => (!isRetail(l) ? "" : l.sf >= 30000 ? "Anchor" : l.sf <= 6000 ? "Inline" : "Pad"),
  retailLeaseType: l => (isRetail(l) ? RETAIL_LEASE_TYPES[hash(l.id) % RETAIL_LEASE_TYPES.length] : ""),
  updateActivity: activityBucket,
  relationshipOwner: l => OWNERS[hash(l.tenant) % OWNERS.length],
  sentiment: l => SENTIMENTS[hash(`${l.tenant}:sentiment`) % SENTIMENTS.length],
  region: assetAttr("region"), market: assetAttr("market"), submarket: assetAttr("submarket"), city: assetAttr("city"),
  assetManager: assetAttr("assetManager"), fund: assetAttr("fund"), client: assetAttr("client"), jvPartner: assetAttr("jvPartner"),
  developmentStatus: assetAttr("developmentStatus"), assetType: assetAttr("assetType"),
}

// ── Subleases ─────────────────────────────────────────────────────────────────

export interface Sublease { id: string; subtenant: string; status: string; suite: string; sf: number; baseRent: number; lcd: string; lxd: string }

const SUBTENANTS = ["Northbeam Analytics", "Cobalt Legal Group", "Finch and Dray LLP", "Orchid Health Labs", "Summit Ridge Advisors"]
const subleaseCache = new Map<string, Sublease[]>()

/** Every subleased lease has subtenants, and so does about one in six larger in-place lease. */
const hasSubtenants = (l: Lease) => l.leaseStatus === "Subleased" || (l.leaseStatus === "In Place" && l.sf >= 10000 && hash(l.id) % 6 === 0)

/** A lease with subtenants has one or two, each in part of the space, starting a year after the head lease. */
export function subleasesOf(l: Lease): Sublease[] {
  if (!hasSubtenants(l)) return []
  const cached = subleaseCache.get(l.id)
  if (cached) return cached
  const count = 1 + (hash(l.id) % 2)
  const start = parseDate(l.lcd)
  start.setMonth(start.getMonth() + 12)
  const rows = Array.from({ length: count }, (_, i) => ({
    id: `${l.id}-s${i + 1}`,
    subtenant: SUBTENANTS[(hash(l.id) + i) % SUBTENANTS.length],
    status: "In Place",
    suite: l.suite,
    sf: Math.round(l.sf / (count + 1) / 100) * 100,
    baseRent: Math.round(l.baseRent * 0.95 * 100) / 100,
    lcd: formatDate(start),
    lxd: l.lxd,
  }))
  subleaseCache.set(l.id, rows)
  return rows
}

// ── Column definitions ────────────────────────────────────────────────────────

const fmtSf = (n: number) => n.toLocaleString() + " sf"
const usd2 = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const LEASE_STATUS_TONE: Record<Lease["leaseStatus"], BadgeTone> = {
  "In Place":  "success",
  "Committed": "info",
  "Subleased": "warning",
  "Expired":   "neutral",
}

const STANDARDIZED_TIP = "VTS has linked this tenant to their standardized tenants. This enables you to view other deals and leases with this tenant in the portfolio."

const Dash = () => <span className="text-muted-foreground/40">{"—"}</span>
const Muted = ({ children }: { children: React.ReactNode }) => <span className="text-muted-foreground">{children}</span>
const Num = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <span className={cn("block text-right tabular-nums", className)}>{children}</span>
)

/** Builds one column. */
function col(
  id: string,
  label: string,
  accessor: (l: Lease) => string | number,
  cell: (l: Lease) => React.ReactNode,
  opts: { right?: boolean } = {},
): ColumnDef<Lease> {
  return {
    id,
    accessorFn: accessor,
    header: ({ column, table }) => (
      <DataTableColumnHeader column={column} table={table} title={label} className={opts.right ? "justify-end" : undefined} />
    ),
    cell: ({ row }) => cell(row.original),
    meta: { label },
  }
}

const COLUMN_WIDTHS: Record<string, number> = {
  tenant: 240, asset: 176, suite: 112, sf: 136, subtenants: 192, leaseStatus: 128, lcd: 120, lxd: 136,
  inPlaceBasePsf: 248, inPlaceBaseYr: 192, inPlaceAddlPsf: 272, inPlaceGrossPsf: 256,
  marketRentPsf: 200, marketRentYr: 144, rentVsMarket: 144, renewalStatus: 176, salesR12: 128, ocr: 192, lastUpdate: 128,
  executionDate: 144, terminationDate: 160, terminationType: 160, rentReviewDate: 160, tenantAct: 144,
  passingRentYr: 160, passingRentPsf: 192, nextRent: 144, actions: 80,
}

/** Renewal status is edited in place, as in VTS. */
function RenewalCell({ lease, value, onChange }: { lease: Lease; value: string; onChange: (id: string, v: string) => void }) {
  const items = [{ value: "none", label: "Unknown" }, ...RENEWAL_STATUSES.map(v => ({ value: v, label: v }))]
  return (
    <div onClick={e => e.stopPropagation()}>
      <Select items={items} value={value || "none"} onValueChange={v => { if (v) onChange(lease.id, v === "none" ? "" : String(v)) }}>
        <SelectTrigger size="sm" className="w-40" aria-label={`Renewal status for ${lease.tenant}, ${lease.suite}`}><SelectValue /></SelectTrigger>
        <SelectContent>{items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  )
}

/** Quick actions beside the agent button: add deal, documents and edit lease. */
function RowActions({ lease, onDelete }: { lease: Lease; onDelete: (l: Lease) => void }) {
  return (
    <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
      <AgentBtn entity="Lease" label={`${lease.tenant} · ${lease.suite} · ${fmtSf(lease.sf)} · $${lease.baseRent}/sf · expires ${lease.lxd} · ${lease.leaseStatus}`} />
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-foreground" aria-label={`Actions for ${lease.tenant}, ${lease.suite}`} />}>
          <MoreHorizontal className="h-3.5 w-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem className="gap-2"><Plus className="h-3.5 w-3.5" />Add deal</DropdownMenuItem>
          <DropdownMenuItem className="gap-2"><FileText className="h-3.5 w-3.5" />Documents</DropdownMenuItem>
          <DropdownMenuItem className="gap-2" onClick={() => openEditLease(lease)}><FilePenLine className="h-3.5 w-3.5" />Edit lease</DropdownMenuItem>
          <DropdownMenuItem className="gap-2" onClick={() => onDelete(lease)}><Trash2 className="h-3.5 w-3.5" />Delete lease</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function buildColumns(renewals: Record<string, string>, onRenewal: (id: string, v: string) => void, onDelete: (l: Lease) => void): ColumnDef<Lease>[] {
  const withWidth = (c: ColumnDef<Lease>): ColumnDef<Lease> => ({ ...c, size: COLUMN_WIDTHS[c.id as string] })
  const wide: ColumnDef<Lease>[] = [
    {
      ...col("tenant", "Tenant", l => l.tenant.toLowerCase(), l => {
        const standardized = TENANT_PARENT[l.tenant]
        return (
          <div className="flex items-center gap-2.5">
            <TenantAvatar name={l.tenant} />
            <div className="flex min-w-0 flex-col">
              <span className="text-sm font-medium text-foreground">{l.tenant}</span>
              {standardized && standardized !== l.tenant && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <span className="truncate">{standardized}</span>
                  <Tooltip>
                    <TooltipTrigger render={<span className="inline-flex" />}><Info className="size-3 shrink-0" /></TooltipTrigger>
                    <TooltipContent className="max-w-64">{STANDARDIZED_TIP}</TooltipContent>
                  </Tooltip>
                </span>
              )}
            </div>
          </div>
        )
      }),
      enableHiding: false,
    },
    { ...col("asset", "Asset", l => l.asset.toLowerCase(), l => <span className="block whitespace-normal text-muted-foreground">{l.asset}</span>), enableHiding: false },
    { ...col("suite", "Spaces", l => l.suite, l => l.suite), enableHiding: false },
    { ...col("sf", "Total lease size", l => l.sf, l => <Num className="font-medium text-foreground">{fmtSf(l.sf)}</Num>, { right: true }), enableHiding: false },
    col("subtenants", "Subtenants", l => subleasesOf(l).length, l => {
      const subs = subleasesOf(l)
      if (!subs.length) return <Dash />
      return (
        <span className="block whitespace-normal">
          {subs[0].subtenant}{subs.length > 1 && <Muted>{` +${subs.length - 1}`}</Muted>}
        </span>
      )
    }),
    col("leaseStatus", "Lease status", l => l.leaseStatus, l => <Badge variant={LEASE_STATUS_TONE[l.leaseStatus]}>{l.leaseStatus}</Badge>),
    col("lcd", "LCD", l => dateKey(l.lcd), l => <Muted>{l.lcd}</Muted>),
    col("lxd", "LXD", l => dateKey(l.lxd), l => (
      <div className="flex flex-col">
        <span className={l.leaseStatus === "Expired" ? "text-destructive" : "text-muted-foreground"}>{l.lxd}</span>
        {monthToMonth(l) === TERM_LABELS.monthToMonth && <span className="text-xs text-muted-foreground">Month to month</span>}
      </div>
    )),
    col("inPlaceBasePsf", "In-place base rent/size/yr", l => l.baseRent, l => <Num>{usd2(l.baseRent)}</Num>, { right: true }),
    col("inPlaceBaseYr", "In-place base rent/yr", l => l.annualRent, l => <Num>{usd2(l.annualRent)}</Num>, { right: true }),
    col("inPlaceAddlPsf", "In-place additional rent/size/yr", l => l.additionalRentPsf, l => <Num>{usd2(l.additionalRentPsf)}</Num>, { right: true }),
    col("inPlaceGrossPsf", "In-place gross rent/size/yr", l => l.grossRentPsf, l => <Num>{usd2(l.grossRentPsf)}</Num>, { right: true }),
    col("marketRentPsf", "Market rent/size/yr", l => l.marketRentPsf, l => <Num>{usd2(l.marketRentPsf)}</Num>, { right: true }),
    col("marketRentYr", "Market rent/yr", l => l.marketRentPsf * l.sf, l => <Num>{usd2(l.marketRentPsf * l.sf)}</Num>, { right: true }),
    col("rentVsMarket", "Rent vs. market", l => (l.baseRent - l.marketRentPsf) / l.marketRentPsf, l => {
      const diff = Math.round(((l.baseRent - l.marketRentPsf) / l.marketRentPsf) * 100)
      if (diff === 0) return <Num className="text-muted-foreground">0%</Num>
      return <Num className={cn("font-medium", diff > 0 ? "text-success" : "text-destructive")}>{diff > 0 ? "+" : ""}{diff}%</Num>
    }, { right: true }),
    col("renewalStatus", "Renewal status", l => renewals[l.id] ?? l.renewalStatus, l => (
      <RenewalCell lease={l} value={renewals[l.id] ?? l.renewalStatus} onChange={onRenewal} />
    )),
    col("salesR12", "Sales (R12)", l => l.salesR12 ?? -1, l => l.salesR12 != null ? <Num>{usd2(l.salesR12)}</Num> : <Num><Dash /></Num>, { right: true }),
    col("ocr", "Occupancy cost ratio", l => l.ocr ?? -1, l => {
      if (l.ocr == null) return <Num><Dash /></Num>
      return <Num className={l.ocr === 0 ? "text-muted-foreground" : undefined}>{l.ocr.toFixed(2)}%</Num>
    }, { right: true }),
    col("lastUpdate", "Last update", l => dateKey(l.lastUpdate), l => <Muted>{l.lastUpdate}</Muted>),
    col("executionDate", "Execution date", l => dateKey(l.executionDate), l => l.executionDate ? <Muted>{l.executionDate}</Muted> : <Dash />),
    col("terminationDate", "Termination date", l => dateKey(l.terminationDate), l => l.terminationDate ? <Muted>{l.terminationDate}</Muted> : <Dash />),
    col("terminationType", "Termination type", l => l.terminationType, l => l.terminationType ? <Muted>{l.terminationType}</Muted> : <Dash />),
    col("rentReviewDate", "Rent review date", l => dateKey(l.rentReviewDate), l => l.rentReviewDate ? <Muted>{l.rentReviewDate}</Muted> : <Dash />),
    col("tenantAct", "Tenant act", l => l.tenantAct, l => l.tenantAct ? <Muted>{l.tenantAct}</Muted> : <Dash />),
    col("passingRentYr", "Passing rent/yr", l => l.passingRentYr, l => <Num>{usd2(l.passingRentYr)}</Num>, { right: true }),
    col("passingRentPsf", "Passing rent/size/yr", l => l.passingRentPsf, l => <Num>{usd2(l.passingRentPsf)}</Num>, { right: true }),
    col("nextRent", "Next rent", l => l.nextRent, l => {
      if (l.nextRent <= 0) return <Num><Dash /></Num>
      return (
        <div className="flex flex-col items-end">
          <span className="tabular-nums">{usd2(l.nextRent)}</span>
          {l.rentReviewDate && <span className="text-xs text-muted-foreground">Due: {l.rentReviewDate}</span>}
        </div>
      )
    }, { right: true }),
    {
      id: "actions",
      header: () => null,
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => <RowActions lease={row.original} onDelete={onDelete} />,
    },
  ]
  return wide.map(withWidth)
}

/** Columns that start hidden, as in VTS. */
const HIDDEN_COLUMNS = [
  "leaseStatus", "marketRentPsf", "marketRentYr", "rentVsMarket", "renewalStatus", "executionDate", "terminationDate",
  "terminationType", "rentReviewDate", "tenantAct", "passingRentYr", "passingRentPsf", "nextRent",
]
const INITIAL_VISIBILITY = Object.fromEntries(HIDDEN_COLUMNS.map(id => [id, false]))
/** As in VTS: tenant, asset, spaces and total lease size stay in view while the rest scrolls. */
const INITIAL_PINNING = { left: ["tenant", "asset", "suite", "sf"], right: [] }
/** The four pinned columns are about 700px wide, so on a narrower screen they would leave no room to scroll to the rest. Only the tenant stays pinned there. */
const NARROW_PINNING = { left: ["tenant"], right: [] }
const WIDE_QUERY = "(min-width: 1280px)"
const subscribeWide = (cb: () => void) => {
  const mql = window.matchMedia(WIDE_QUERY)
  mql.addEventListener("change", cb)
  return () => mql.removeEventListener("change", cb)
}
const useIsWide = () => React.useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE_QUERY).matches, () => true)

/** What opens under a row: the subtenants, in the order VTS shows them, in a table of their own like the doc sets in Abstraction. */
const SUBLEASE_COLUMNS: ColumnDef<Sublease>[] = [
  { id: "subtenant", accessorKey: "subtenant", header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Subtenant" />, cell: ({ row }) => <span className="font-medium text-foreground">{row.original.subtenant}</span> },
  { id: "status", accessorKey: "status", header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Status" />, cell: ({ row }) => <Badge variant="success">{row.original.status}</Badge> },
  { id: "suite", accessorKey: "suite", header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Spaces" /> },
  { id: "sf", accessorKey: "sf", header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Total size" className="justify-end" />, cell: ({ row }) => <Num className="font-medium text-foreground">{fmtSf(row.original.sf)}</Num> },
  { id: "lcd", accessorFn: s => dateKey(s.lcd), header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="LCD" />, cell: ({ row }) => <Muted>{row.original.lcd}</Muted> },
  { id: "lxd", accessorFn: s => dateKey(s.lxd), header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="LXD" />, cell: ({ row }) => <Muted>{row.original.lxd}</Muted> },
  { id: "baseRent", accessorKey: "baseRent", header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title="Sublease base rent/size/yr" className="justify-end" />, cell: ({ row }) => <Num>{usd2(row.original.baseRent)}</Num> },
]
const SUBLEASE_FEATURES = { globalFilter: false, columnVisibility: false, columnFilters: false, pagination: false }

function SubleasesPanel({ row }: { row: Row<Lease> }) {
  return (
    <DataTable
      data={{
        columns: SUBLEASE_COLUMNS,
        rows: subleasesOf(row.original),
        getRowId: s => s.id,
        emptyMessage: "No subleases.",
        features: SUBLEASE_FEATURES,
      }}
    />
  )
}

// ── Lease events chart ────────────────────────────────────────────────────────

const EVENT_CONFIG = {
  expiring: { label: "Expiring", color: "var(--primary)" },
  terminating: { label: "Terminating", color: "var(--muted-foreground)" },
} satisfies ChartConfig
const EVENT_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 }
const EVENT_RADIUS: [number, number, number, number] = [4, 4, 0, 0]
const EVENT_YEARS = 11
const EVENT_MONTHS = 12
const EVENT_LIST_MAX = 6
const sfTick = (v: number) => (v >= 1_000_000 ? `${v / 1_000_000}M` : v >= 1000 ? `${Math.round(v / 1000)}K` : String(v))

type EventPeriod = "year" | "month"
interface EventRow { key: string; label: string; expiring: number; terminating: number; expiringLeases: Lease[]; terminatingLeases: Lease[] }

/** Leased area ending or terminating in each period. A lease that terminates early counts as terminating only. */
function eventRows(leases: Lease[], period: EventPeriod): EventRow[] {
  const year = DATA_NOW.getFullYear()
  const month = DATA_NOW.getMonth()
  const buckets = period === "year"
    ? Array.from({ length: EVENT_YEARS }, (_, i) => ({ key: String(year + i), label: String(year + i) }))
    : Array.from({ length: EVENT_MONTHS }, (_, i) => {
        const d = new Date(year, month + i, 1)
        return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }) }
      })
  const rows: EventRow[] = buckets.map(b => ({ ...b, expiring: 0, terminating: 0, expiringLeases: [], terminatingLeases: [] }))
  const byKey = new Map(rows.map(r => [r.key, r] as const))
  const keyOf = (date: string) => (period === "year" ? date.slice(6, 10) : `${date.slice(6, 10)}-${date.slice(0, 2)}`)
  for (const l of leases) {
    const terminates = l.terminationDate !== ""
    const row = byKey.get(keyOf(terminates ? l.terminationDate : l.lxd))
    if (!row) continue
    if (terminates) { row.terminating += l.sf; row.terminatingLeases.push(l) } else { row.expiring += l.sf; row.expiringLeases.push(l) }
  }
  return rows
}

/** The tooltip lists the leases behind each bar, with the space they hold. */
function eventTooltipRow(value: unknown, name: unknown, item: { payload?: EventRow }) {
  const row = item.payload
  if (!row) return null
  const expiring = name === "expiring"
  const list = expiring ? row.expiringLeases : row.terminatingLeases
  if (!list.length) return null
  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className={cn("size-2.5 rounded-[2px]", expiring ? "bg-(--color-expiring)" : "bg-(--color-terminating)")} />
          {expiring ? EVENT_CONFIG.expiring.label : EVENT_CONFIG.terminating.label}
        </span>
        <span className="font-mono font-medium tabular-nums text-foreground">{Number(value).toLocaleString()} sf</span>
      </div>
      <ul className="flex flex-col gap-0.5 text-muted-foreground">
        {list.slice(0, EVENT_LIST_MAX).map(l => (
          <li key={l.id} className="flex justify-between gap-4">
            <span className="truncate">{l.tenant}</span>
            <span className="tabular-nums">{fmtSf(l.sf)}</span>
          </li>
        ))}
        {list.length > EVENT_LIST_MAX && <li>{`+${list.length - EVENT_LIST_MAX} more`}</li>}
      </ul>
    </div>
  )
}

function LeaseEvents({ leases }: { leases: Lease[] }) {
  const [period, setPeriod] = React.useState<EventPeriod>("year")
  const data = React.useMemo(() => eventRows(leases, period), [leases, period])
  const hasTerminating = data.some(r => r.terminating > 0)
  return (
    <section className={cn(cardBase, "flex flex-col gap-3")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold text-foreground">Lease events</h2>
        <ToggleGroup type="single" value={period} onValueChange={v => { if (v === "year" || v === "month") setPeriod(v) }} className={FILTER_TAB_GROUP_CLS} aria-label="Group by">
          <ToggleGroupItem value="year" size="sm" className={FILTER_TAB_ITEM_CLS}>By year</ToggleGroupItem>
          <ToggleGroupItem value="month" size="sm" className={FILTER_TAB_ITEM_CLS}>By month</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <ChartContainer config={EVENT_CONFIG} className="aspect-auto h-52 w-full">
        <BarChart data={data} margin={EVENT_MARGIN}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} />
          <YAxis tickFormatter={sfTick} width={56} tickLine={false} axisLine={false} label={{ value: "SF", angle: -90, position: "insideLeft", offset: 4, className: "fill-muted-foreground text-xs" }} />
          <ChartTooltip
            cursor={false}
            content={<ChartTooltipContent className="min-w-56" labelFormatter={(_, payload) => String(payload?.[0]?.payload?.label ?? "")} formatter={eventTooltipRow} />}
          />
          <ChartLegend verticalAlign="top" align="right" content={<ChartLegendContent verticalAlign="top" />} />
          <Bar dataKey="expiring" stackId="events" fill="var(--color-expiring)" radius={hasTerminating ? undefined : EVENT_RADIUS} maxBarSize={44} />
          {hasTerminating && <Bar dataKey="terminating" stackId="events" fill="var(--color-terminating)" radius={EVENT_RADIUS} maxBarSize={44} />}
        </BarChart>
      </ChartContainer>
    </section>
  )
}

// ── Filters ───────────────────────────────────────────────────────────────────
// The same filters as the VTS leases list, in the same groups. VTS shows Lease status, Asset type and Size range beside the search.

const SEARCH_ID = "_search"
const SIZE_MAX = Math.ceil(Math.max(...LEASES.map(l => l.sf)) / 10000) * 10000

const choice = (id: string, label: string) => ({ id, label })
const options = (id: string, label: string, values: { id: string; label: string }[], pinned = false) =>
  ({ type: "options" as const, id, label, options: values, pinned })
const plain = (values: string[]) => values.map(v => choice(v, v))
const uniqueAttr = (key: keyof AssetAttrs) => plain(Array.from(new Set(Object.values(ASSET_ATTRS).map(a => a[key]))).sort())

function filterData(): FilterMenuData {
  const industries = plain(Array.from(new Set(LEASES.map(l => tenantMeta(l.tenant).industry))).sort())
  return {
    savedViews: [],
    groups: [
      {
        label: "Lease",
        fields: [
          { type: "keyword", id: SEARCH_ID, label: "Keyword", placeholder: "Keyword filter" },
          options("leaseStatus", "Lease status", plain(["Expired", "In Place", "Committed", "Subleased"]), true),
          { type: "range" as const, id: "size", label: "Size range", min: 0, max: SIZE_MAX, step: 1000, pinned: true },
          options("retailOnly", "Retail", plain(["Retail only"])),
          options("renewalStatus", "Renewal status", plain(RENEWAL_STATUSES)),
          options("spaceType", "Space type", plain(["Office", "Retail", "Industrial and warehouse"])),
          options("monthToMonth", "Month to month", plain([TERM_LABELS.term, TERM_LABELS.monthToMonth])),
          options("industry", "Industry", industries),
          options("retailSpaceType", "Retail space type", plain(["Inline", "Anchor", "Pad"])),
          options("retailLeaseType", "Retail lease type", plain(RETAIL_LEASE_TYPES)),
          options("expiry", "Expiring", [choice("6", "Next 6 months"), choice("12", "Next 12 months"), choice("18", "Next 18 months")]),
          options("updateActivity", "Update activity", plain(["Less than 30 days", "30 to 59 days", "60 to 90 days", "More than 90 days"])),
          options("daysWithoutActivity", "Days without activity", [7, 14, 30, 60, 90, 180, 365].map(n => choice(String(n), `${n}+ days`))),
          options("relationshipOwner", "Relationship owner", plain(OWNERS)),
          options("sentiment", "Current sentiment", plain(SENTIMENTS)),
        ],
      },
      {
        label: "Location",
        fields: [
          options("region", "Region", uniqueAttr("region")),
          options("market", "Market", uniqueAttr("market")),
          options("submarket", "Submarket", uniqueAttr("submarket")),
          options("city", "City", uniqueAttr("city")),
        ],
      },
      {
        label: "Other",
        fields: [
          options("assetType", "Asset type", uniqueAttr("assetType"), true),
          options("assetManager", "Asset manager", uniqueAttr("assetManager")),
          options("fund", "Fund", uniqueAttr("fund")),
          options("client", "Client", uniqueAttr("client")),
          options("jvPartner", "JV partner", uniqueAttr("jvPartner")),
          options("developmentStatus", "Development status", uniqueAttr("developmentStatus")),
        ],
      },
    ],
  }
}

// ── Main component ────────────────────────────────────────────────────────────

export function LeasesPage({ onLeaseClick, assetContext, allowedAssets, initialFilters }: { onLeaseClick?: (l: Lease) => void; assetContext?: string; allowedAssets?: string[]; initialFilters?: FilterMenuValue }) {
  const wide = useIsWide()
  const [chartVisible, setChartVisible] = React.useState(true)
  const [renewals, setRenewals] = React.useState<Record<string, string>>({})
  const [filterValue, setFilterValue] = React.useState<FilterMenuValue>(initialFilters ?? { leaseStatus: ["In Place"] })
  const addedLeases = useAddedLeases()
  const leaseEdits = useLeaseEdits()
  const removedLeases = useRemovedLeases()
  const [leaseToDelete, setLeaseToDelete] = React.useState<Lease | null>(null)
  const [reportOpen, setReportOpen] = React.useState(false)
  const search = typeof filterValue[SEARCH_ID] === "string" ? (filterValue[SEARCH_ID] as string) : ""

  const data = React.useMemo(() => filterData(), [])
  const pinnedFields = React.useMemo(
    () => data.groups.flatMap(g => g.fields).filter(f => f.type === "keyword" || ("pinned" in f && f.pinned)).map(f => f.id),
    [data],
  )
  const setRenewal = React.useCallback((id: string, v: string) => setRenewals(prev => ({ ...prev, [id]: v })), [])
  const columns = React.useMemo(() => buildColumns(renewals, setRenewal, setLeaseToDelete), [renewals, setRenewal])

  const filtered = React.useMemo(() => {
    const all = [...addedLeases, ...LEASES].filter(l => !removedLeases.includes(l.id)).map(l => leaseEdits[l.id] ?? l)
    let r = assetContext ? all.filter(l => l.asset === assetContext) : allowedAssets ? all.filter(l => allowedAssets.includes(l.asset)) : all
    for (const [key, v] of Object.entries(filterValue)) {
      if (key === SEARCH_ID) continue
      if (key === "size") {
        const { min, max } = v as FilterMenuRange
        r = r.filter(l => l.sf >= min && (max >= SIZE_MAX || l.sf <= max))
        continue
      }
      const values = v as string[]
      if (!values.length) continue
      // Expiring is a single choice in VTS: the longest horizon picked wins. Days without activity: the shortest.
      if (key === "expiry") { const months = Math.max(...values.map(Number)); r = r.filter(l => l.remaining > 0 && l.remaining <= months); continue }
      if (key === "daysWithoutActivity") { const days = Math.min(...values.map(Number)); r = r.filter(l => daysSince(l.lastUpdate) >= days); continue }
      if (key === "renewalStatus") { r = r.filter(l => values.includes(renewals[l.id] ?? l.renewalStatus)); continue }
      r = r.filter(l => values.includes(FILTER_VALUE[key]?.(l) ?? String(l[key as keyof Lease])))
    }
    if (search.trim()) r = r.filter(x => matchesSearch(x, search))
    return r
  }, [assetContext, allowedAssets, filterValue, search, renewals, addedLeases, leaseEdits, removedLeases])

  const reportLeases = React.useMemo(() => {
    const all = [...addedLeases, ...LEASES].filter(l => !removedLeases.includes(l.id)).map(l => leaseEdits[l.id] ?? l)
    return assetContext ? all.filter(l => l.asset === assetContext) : allowedAssets ? all.filter(l => allowedAssets.includes(l.asset)) : all
  }, [assetContext, allowedAssets, addedLeases, leaseEdits, removedLeases])

  function exportLeases() {
    downloadCsv("leases.csv",
      ["Lease id", "Tenant", "Asset", "Floor", "Suite", "SF", "Base rent/sf/yr", "Annual rent", "Renewal status", "Commencement", "Expiration", "Term (mo)", "Remaining (mo)", "Lease status", "Type"],
      filtered.map(l => [l.id, l.tenant, l.asset, l.floor, l.suite, l.sf, l.baseRent, l.annualRent, l.renewalStatus || "Unknown", l.lcd, l.lxd, l.term, l.remaining, l.leaseStatus, l.type]))
  }

  // Deals on the assets this list covers. Loaded on click so this page does not depend on the deals page at load time.
  const scopeDeals = async () => {
    const [{ DEALS }, { dealMeta }] = await Promise.all([import("@/components/deals-page"), import("@/lib/deals-meta")])
    const assets = new Set(filtered.map(l => l.asset))
    return { deals: DEALS.filter(d => assets.has(d.asset)), dealMeta }
  }
  async function exportActivity() {
    const { deals } = await scopeDeals()
    downloadCsv("leasing-activity.csv", ["Deal id", "Tenant", "Asset", "Type", "Stage", "Status", "Size (sf)", "NER", "Budget NER", "Last updated"],
      deals.map(d => [d.id, d.tenant, d.asset, d.dealType, d.stage, d.status, d.sf, d.ner, d.budgetNer, d.lastUpdated]))
  }
  async function exportAudit() {
    const { deals, dealMeta } = await scopeDeals()
    downloadCsv("approval-and-deal-task-audit.csv", ["Deal id", "Tenant", "Asset", "Stage", "Approval", "Last updated"],
      deals.map(d => [d.id, d.tenant, d.asset, d.stage, dealMeta(d).approval, d.lastUpdated]))
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="@container min-w-full flex-1 *:min-w-0 *:flex-1 md:min-w-0">
          <FilterMenu data={data} value={filterValue} onValueChange={setFilterValue} pinnedFields={pinnedFields} />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setChartVisible(v => !v)}>
            {chartVisible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {chartVisible ? "Hide chart" : "Show chart"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download className="h-3.5 w-3.5" />
              Export
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => setReportOpen(true)}><FileText className="h-3.5 w-3.5" />Report: executed lease report</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm" onClick={exportActivity}><FileSpreadsheet className="h-3.5 w-3.5" />Leasing activity Excel</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm" onClick={exportLeases}><FileSpreadsheet className="h-3.5 w-3.5" />Portfolio data</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm" onClick={exportLeases}><FileSpreadsheet className="h-3.5 w-3.5" />Tenancy schedule</DropdownMenuItem>
              <DropdownMenuItem disabled className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Tour activity (no sample data)</DropdownMenuItem>
              <DropdownMenuItem className="gap-2 text-sm" onClick={exportAudit}><FileSpreadsheet className="h-3.5 w-3.5" />Approval and deal task audit</DropdownMenuItem>
              <DropdownMenuItem disabled className="gap-2 text-sm"><FileSpreadsheet className="h-3.5 w-3.5" />Retail sales (no sample data)</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button onClick={() => setAddLeaseOpen(true, { asset: assetContext })}>
            <Plus className="h-3.5 w-3.5" />Add lease
          </Button>
        </div>
      </div>

      <DataSourceLabel source="VTS entry" updated={LATEST_LEASE_UPDATE || null} />

      <Collapsible open={chartVisible}>
        <CollapsibleContent>
          <LeaseEvents leases={filtered} />
        </CollapsibleContent>
      </Collapsible>

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          key={wide ? "wide" : "narrow"}
          data={{
            columns,
            rows: filtered,
            getRowId: l => l.id,
            initialSorting: [{ id: "lxd", desc: false }],
            initialState: { columnVisibility: INITIAL_VISIBILITY, columnPinning: wide ? INITIAL_PINNING : NARROW_PINNING },
            pageSize: 25,
            pageSizeOptions: [10, 25, 50],
            emptyMessage: "No leases match your filters.",
            features: { columnResizing: true, globalFilter: false, columnOrdering: true, columnFilters: false, expanding: true },
          }}
          getRowCanExpand={row => subleasesOf(row.original).length > 0}
          renderSubComponent={({ row }) => <SubleasesPanel row={row} />}
          onRowClick={onLeaseClick}
          isRowClickable={() => Boolean(onLeaseClick)}
          getRowLabel={l => `Open lease for ${l.tenant}, ${l.suite}`}
        />
      </div>
      <ExecutedLeaseReport open={reportOpen} onOpenChange={setReportOpen} leases={reportLeases} />
      <DeleteLeaseDialog lease={leaseToDelete} onClose={() => setLeaseToDelete(null)} />
    </div>
  )
}
