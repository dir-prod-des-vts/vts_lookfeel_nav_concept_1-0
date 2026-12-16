import * as React from "react"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { FilterBar, toggleFilterValue, clearFilterKey } from "@/components/filter-chip"
import { Button } from "@/components/ui/button"
import { Download, FileType2, FileSpreadsheet, ChevronDown, Plus, Eye, EyeOff } from "lucide-react"
import { AgentBtn } from "@/components/agent-btn"
import { TenantAvatar } from "@/components/tenant-avatar"
import { ADDITIONAL_LEASES } from "@/lib/lease-data-new"
import { generateLeases } from "@/lib/portfolio-fill"
import { BASE_SPACES } from "@/lib/spaces-data"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Collapsible, CollapsibleContent } from "@/components/ui/collapsible"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"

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
  renewalStatus: string     // "Renewal option" | "Negotiating" | "Not renewing" | ""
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
}

// ── Mock data ─────────────────────────────────────────────────────────────────

const BASE_LEASES: Lease[] = [
  { id: "l01", tenant: "Blackstone Inc.",           asset: "VTS Tower Headquarters", floor: "Floor 14", suite: "1400",      sf: 10000,  baseRent: 102.50, annualRent: 1025000,  additionalRentPsf: 28.50, grossRentPsf: 131.00, marketRentPsf: 118.00, renewalStatus: "Renewal option",  lastUpdate: "07/10/2026", lcd: "07/01/2020", lxd: "06/30/2030", executionDate: "05/15/2020", terminationDate: "",           terminationType: "",              rentReviewDate: "07/01/2025", tenantAct: "",                 passingRentYr: 1025000,  passingRentPsf: 102.50, nextRent: 107.60, term: 120, remaining: 46, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "ROFO"] },
  { id: "l02", tenant: "Blackstone Inc.",           asset: "VTS Tower Headquarters", floor: "Floor 13", suite: "1300",      sf: 18000,  baseRent: 102.50, annualRent: 1845000,  additionalRentPsf: 28.50, grossRentPsf: 131.00, marketRentPsf: 118.00, renewalStatus: "Renewal option",  lastUpdate: "07/10/2026", lcd: "07/01/2020", lxd: "06/30/2030", executionDate: "05/15/2020", terminationDate: "",           terminationType: "",              rentReviewDate: "07/01/2025", tenantAct: "",                 passingRentYr: 1845000,  passingRentPsf: 102.50, nextRent: 107.60, term: 120, remaining: 46, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "Expansion Option", "ROFO"] },
  { id: "l03", tenant: "Vantage Point Capital LP",  asset: "VTS Tower Headquarters", floor: "Floor 12", suite: "1200",      sf: 18000,  baseRent: 98.35,  annualRent: 1770300,  additionalRentPsf: 26.40, grossRentPsf: 124.75, marketRentPsf: 112.00, renewalStatus: "Negotiating",     lastUpdate: "06/28/2026", lcd: "01/01/2023", lxd: "12/31/2029", executionDate: "11/18/2022", terminationDate: "",           terminationType: "",              rentReviewDate: "01/01/2026", tenantAct: "",                 passingRentYr: 1770300,  passingRentPsf: 98.35,  nextRent: 103.27, term: 84,  remaining: 40, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option"] },
  { id: "l04", tenant: "Amazon.com Inc.",           asset: "VTS Tower Headquarters", floor: "Floor 11", suite: "1100",      sf: 18000,  baseRent: 89.12,  annualRent: 1604160,  additionalRentPsf: 24.80, grossRentPsf: 113.92, marketRentPsf: 108.00, renewalStatus: "Not renewing",    lastUpdate: "07/01/2026", lcd: "10/01/2022", lxd: "09/30/2029", executionDate: "08/20/2022", terminationDate: "",           terminationType: "",              rentReviewDate: "10/01/2025", tenantAct: "",                 passingRentYr: 1604160,  passingRentPsf: 89.12,  nextRent: 93.58,  term: 84,  remaining: 37, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "Expansion Option"] },
  { id: "l05", tenant: "Amazon.com Inc.",           asset: "VTS Tower Headquarters", floor: "Floor 10", suite: "1000",      sf: 18000,  baseRent: 89.12,  annualRent: 1604160,  additionalRentPsf: 24.80, grossRentPsf: 113.92, marketRentPsf: 108.00, renewalStatus: "Not renewing",    lastUpdate: "07/01/2026", lcd: "10/01/2020", lxd: "09/30/2030", executionDate: "08/20/2020", terminationDate: "",           terminationType: "",              rentReviewDate: "10/01/2025", tenantAct: "",                 passingRentYr: 1604160,  passingRentPsf: 89.12,  nextRent: 93.58,  term: 120, remaining: 49, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: [] },
  { id: "l06", tenant: "Sullivan & Cromwell LLP",   asset: "VTS Tower Headquarters", floor: "Floor 8",  suite: "0800",      sf: 20000,  baseRent: 93.14,  annualRent: 1862800,  additionalRentPsf: 27.10, grossRentPsf: 120.24, marketRentPsf: 110.00, renewalStatus: "Renewal option",  lastUpdate: "05/20/2026", lcd: "05/01/2019", lxd: "04/30/2029", executionDate: "03/12/2019", terminationDate: "04/30/2027", terminationType: "Tenant only",   rentReviewDate: "05/01/2024", tenantAct: "",                 passingRentYr: 1862800,  passingRentPsf: 93.14,  nextRent: 97.80,  term: 120, remaining: 32, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "Termination Option"] },
  { id: "l07", tenant: "Sullivan & Cromwell LLP",   asset: "VTS Tower Headquarters", floor: "Floor 7",  suite: "0700",      sf: 20000,  baseRent: 93.14,  annualRent: 1862800,  additionalRentPsf: 27.10, grossRentPsf: 120.24, marketRentPsf: 110.00, renewalStatus: "Renewal option",  lastUpdate: "05/20/2026", lcd: "05/01/2019", lxd: "04/30/2029", executionDate: "03/12/2019", terminationDate: "",           terminationType: "",              rentReviewDate: "05/01/2024", tenantAct: "",                 passingRentYr: 1862800,  passingRentPsf: 93.14,  nextRent: 97.80,  term: 120, remaining: 32, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "ROFR"] },
  { id: "l08", tenant: "Pacific Wealth Management", asset: "VTS Tower Headquarters", floor: "Floor 5",  suite: "0500",      sf: 20000,  baseRent: 89.60,  annualRent: 1792000,  additionalRentPsf: 25.50, grossRentPsf: 115.10, marketRentPsf: 106.00, renewalStatus: "Negotiating",     lastUpdate: "06/15/2026", lcd: "12/01/2021", lxd: "11/30/2028", executionDate: "10/08/2021", terminationDate: "",           terminationType: "",              rentReviewDate: "12/01/2024", tenantAct: "",                 passingRentYr: 1792000,  passingRentPsf: 89.60,  nextRent: 94.08,  term: 84,  remaining: 27, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "ROFO"] },
  { id: "l09", tenant: "Arthur & Brennan LLP",      asset: "VTS Tower Headquarters", floor: "Floor 4",  suite: "0400",      sf: 20000,  baseRent: 87.00,  annualRent: 1740000,  additionalRentPsf: 24.00, grossRentPsf: 111.00, marketRentPsf: 104.00, renewalStatus: "Renewal option",  lastUpdate: "04/30/2026", lcd: "01/01/2020", lxd: "12/31/2029", executionDate: "11/22/2019", terminationDate: "",           terminationType: "",              rentReviewDate: "01/01/2025", tenantAct: "",                 passingRentYr: 1740000,  passingRentPsf: 87.00,  nextRent: 91.35,  term: 120, remaining: 40, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "ROFO"] },
  { id: "l10", tenant: "Meridian Health Partners",  asset: "VTS Tower Headquarters", floor: "Floor 3",  suite: "0300",      sf: 12000,  baseRent: 85.50,  annualRent: 1026000,  additionalRentPsf: 23.20, grossRentPsf: 108.70, marketRentPsf: 102.00, renewalStatus: "Negotiating",     lastUpdate: "07/05/2026", lcd: "04/01/2018", lxd: "03/31/2028", executionDate: "02/14/2018", terminationDate: "",           terminationType: "",              rentReviewDate: "04/01/2023", tenantAct: "",                 passingRentYr: 1026000,  passingRentPsf: 85.50,  nextRent: 89.78,  term: 120, remaining: 19, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option", "Expansion Option"] },
  { id: "l11", tenant: "The Carlyle Group Inc.",    asset: "VTS Tower Headquarters", floor: "Floor 2",  suite: "0200",      sf: 20000,  baseRent: 91.00,  annualRent: 1820000,  additionalRentPsf: 26.00, grossRentPsf: 117.00, marketRentPsf: 108.00, renewalStatus: "Not renewing",    lastUpdate: "06/01/2026", lcd: "07/01/2018", lxd: "06/30/2028", executionDate: "05/10/2018", terminationDate: "06/30/2026", terminationType: "Mutual",        rentReviewDate: "07/01/2023", tenantAct: "",                 passingRentYr: 1820000,  passingRentPsf: 91.00,  nextRent: 0,      term: 120, remaining: 22, leaseStatus: "Subleased",  status: "Active",        type: "Sublease", options: ["Renewal Option", "Termination Option", "ROFR"] },
  { id: "l12", tenant: "CVS Health Corporation",    asset: "VTS Tower Headquarters", floor: "Floor 1",  suite: "0100",      sf: 5000,   baseRent: 72.00,  annualRent: 360000,   additionalRentPsf: 18.00, grossRentPsf: 90.00,  marketRentPsf: 85.00,  renewalStatus: "Renewal option",  salesR12: 2800000, ocr: 12.9, lastUpdate: "07/08/2026", lcd: "01/01/2018", lxd: "12/31/2027", executionDate: "11/15/2017", terminationDate: "",           terminationType: "",              rentReviewDate: "01/01/2023", tenantAct: "Retail Leases Act", passingRentYr: 360000,   passingRentPsf: 72.00,  nextRent: 75.60,  term: 120, remaining: 16, leaseStatus: "In Place",   status: "Expiring soon", type: "Direct",   options: ["Renewal Option"] },
  { id: "l13", tenant: "Pfizer",                    asset: "VTS Tower Headquarters", floor: "Floor 12", suite: "1200",      sf: 117000, baseRent: 78.00,  annualRent: 9126000,  additionalRentPsf: 22.00, grossRentPsf: 100.00, marketRentPsf: 112.00, renewalStatus: "Negotiating",     lastUpdate: "07/12/2026", lcd: "09/15/2016", lxd: "09/15/2026", executionDate: "07/20/2016", terminationDate: "",           terminationType: "",              rentReviewDate: "",           tenantAct: "",                 passingRentYr: 9126000,  passingRentPsf: 78.00,  nextRent: 0,      term: 120, remaining: 1,  leaseStatus: "In Place",   status: "Expiring soon", type: "Direct",   options: ["Renewal Option"] },
  { id: "l14", tenant: "Morgan Stanley",            asset: "VTS Tower Headquarters", floor: "Floors 8-11", suite: "0800-1100", sf: 116000, baseRent: 95.00, annualRent: 11020000, additionalRentPsf: 27.50, grossRentPsf: 122.50, marketRentPsf: 115.00, renewalStatus: "Negotiating",  lastUpdate: "07/14/2026", lcd: "11/01/2016", lxd: "11/01/2026", executionDate: "09/08/2016", terminationDate: "",           terminationType: "",              rentReviewDate: "",           tenantAct: "",                 passingRentYr: 11020000, passingRentPsf: 95.00,  nextRent: 0,      term: 120, remaining: 2,  leaseStatus: "In Place",   status: "Expiring soon", type: "Direct",   options: ["Renewal Option"] },
  { id: "l15", tenant: "Deloitte LLP",              asset: "VTS Tower Headquarters", floor: "Floor 5",  suite: "0500",      sf: 43000,  baseRent: 88.00,  annualRent: 3784000,  additionalRentPsf: 25.00, grossRentPsf: 113.00, marketRentPsf: 106.00, renewalStatus: "",                lastUpdate: "06/30/2026", lcd: "12/01/2026", lxd: "11/30/2036", executionDate: "04/22/2026", terminationDate: "",           terminationType: "",              rentReviewDate: "12/01/2031", tenantAct: "",                 passingRentYr: 3784000,  passingRentPsf: 88.00,  nextRent: 92.40,  term: 120, remaining: 123, leaseStatus: "Committed",  status: "Pending",      type: "Direct",   options: [] },
  { id: "l16", tenant: "KPMG",                      asset: "VTS Tower Headquarters", floor: "Floor 34", suite: "3400",      sf: 117000, baseRent: 92.00,  annualRent: 10764000, additionalRentPsf: 26.50, grossRentPsf: 118.50, marketRentPsf: 113.00, renewalStatus: "Not renewing",    lastUpdate: "07/02/2026", lcd: "01/31/2017", lxd: "01/31/2027", executionDate: "11/30/2016", terminationDate: "",           terminationType: "",              rentReviewDate: "01/31/2022", tenantAct: "",                 passingRentYr: 10764000, passingRentPsf: 92.00,  nextRent: 0,      term: 120, remaining: 5,  leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option"] },
  { id: "l17", tenant: "Ernst & Young",             asset: "VTS Tower Headquarters", floor: "Floor 22", suite: "2200",      sf: 80100,  baseRent: 94.00,  annualRent: 7529400,  additionalRentPsf: 27.00, grossRentPsf: 121.00, marketRentPsf: 114.00, renewalStatus: "Renewal option",  lastUpdate: "06/20/2026", lcd: "03/01/2017", lxd: "03/01/2027", executionDate: "01/10/2017", terminationDate: "",           terminationType: "",              rentReviewDate: "03/01/2022", tenantAct: "",                 passingRentYr: 7529400,  passingRentPsf: 94.00,  nextRent: 98.70,  term: 120, remaining: 7,  leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Contraction Option"] },
  { id: "l18", tenant: "HSBC Holdings",             asset: "VTS Tower Headquarters", floor: "Floor 9",  suite: "0900",      sf: 69300,  baseRent: 85.00,  annualRent: 5890500,  additionalRentPsf: 24.00, grossRentPsf: 109.00, marketRentPsf: 108.00, renewalStatus: "Renewal option",  lastUpdate: "05/15/2026", lcd: "04/15/2017", lxd: "04/15/2030", executionDate: "02/28/2017", terminationDate: "",           terminationType: "",              rentReviewDate: "04/15/2022", tenantAct: "",                 passingRentYr: 5890500,  passingRentPsf: 85.00,  nextRent: 89.25,  term: 156, remaining: 44, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["ROFO"] },
  { id: "l19", tenant: "Latham & Watkins",          asset: "VTS Tower Headquarters", floor: "Floors 14-15", suite: "1400-1500", sf: 119000, baseRent: 98.00, annualRent: 11662000, additionalRentPsf: 28.00, grossRentPsf: 126.00, marketRentPsf: 116.00, renewalStatus: "Renewal option", lastUpdate: "06/10/2026", lcd: "05/01/2017", lxd: "05/01/2027", executionDate: "03/15/2017", terminationDate: "",          terminationType: "",              rentReviewDate: "05/01/2022", tenantAct: "",                 passingRentYr: 11662000, passingRentPsf: 98.00,  nextRent: 102.90, term: 120, remaining: 8,  leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option"] },
  { id: "l20", tenant: "JPMorgan Chase",            asset: "VTS Tower Headquarters", floor: "Floor 6",  suite: "0600",      sf: 55800,  baseRent: 82.00,  annualRent: 4575600,  additionalRentPsf: 23.50, grossRentPsf: 105.50, marketRentPsf: 108.00, renewalStatus: "Renewal option",  lastUpdate: "07/09/2026", lcd: "06/30/2017", lxd: "06/30/2030", executionDate: "04/25/2017", terminationDate: "",           terminationType: "",              rentReviewDate: "06/30/2022", tenantAct: "",                 passingRentYr: 4575600,  passingRentPsf: 82.00,  nextRent: 86.10,  term: 156, remaining: 46, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Expansion Option"] },
  { id: "l21", tenant: "Skadden Arps",              asset: "VTS Tower Headquarters", floor: "Floor 18", suite: "1800",      sf: 91200,  baseRent: 96.00,  annualRent: 8755200,  additionalRentPsf: 27.50, grossRentPsf: 123.50, marketRentPsf: 116.00, renewalStatus: "Renewal option",  lastUpdate: "04/22/2026", lcd: "10/01/2021", lxd: "09/30/2031", executionDate: "08/05/2021", terminationDate: "",           terminationType: "",              rentReviewDate: "10/01/2026", tenantAct: "",                 passingRentYr: 8755200,  passingRentPsf: 96.00,  nextRent: 100.80, term: 120, remaining: 61, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: [] },
  { id: "l22", tenant: "Citigroup",                 asset: "VTS Tower Headquarters", floor: "Floors 20-22", suite: "2000-2200", sf: 134000, baseRent: 91.00, annualRent: 12194000, additionalRentPsf: 26.00, grossRentPsf: 117.00, marketRentPsf: 112.00, renewalStatus: "Renewal option", lastUpdate: "07/06/2026", lcd: "03/31/2018", lxd: "03/31/2028", executionDate: "01/30/2018", terminationDate: "",          terminationType: "",              rentReviewDate: "03/31/2023", tenantAct: "",                 passingRentYr: 12194000, passingRentPsf: 91.00,  nextRent: 95.55,  term: 120, remaining: 19, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option"] },
  { id: "l23", tenant: "McKinsey & Co.",            asset: "VTS Tower Headquarters", floor: "Floor 29", suite: "2900",      sf: 48600,  baseRent: 99.00,  annualRent: 4811400,  additionalRentPsf: 28.50, grossRentPsf: 127.50, marketRentPsf: 118.00, renewalStatus: "Renewal option",  lastUpdate: "03/18/2026", lcd: "11/15/2021", lxd: "11/15/2031", executionDate: "09/20/2021", terminationDate: "",           terminationType: "",              rentReviewDate: "11/15/2026", tenantAct: "",                 passingRentYr: 4811400,  passingRentPsf: 99.00,  nextRent: 103.95, term: 120, remaining: 63, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: [] },
  { id: "l24", tenant: "Blackrock",                 asset: "VTS Tower Headquarters", floor: "Floor 30", suite: "3000",      sf: 52000,  baseRent: 97.00,  annualRent: 5044000,  additionalRentPsf: 28.00, grossRentPsf: 125.00, marketRentPsf: 118.00, renewalStatus: "Renewal option",  lastUpdate: "06/25/2026", lcd: "01/01/2022", lxd: "12/31/2031", executionDate: "10/28/2021", terminationDate: "",           terminationType: "",              rentReviewDate: "01/01/2027", tenantAct: "",                 passingRentYr: 5044000,  passingRentPsf: 97.00,  nextRent: 101.85, term: 120, remaining: 65, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["Renewal Option"] },
  { id: "l25", tenant: "Verizon Media",             asset: "VTS Tower Headquarters", floor: "Floor 25", suite: "2500",      sf: 44000,  baseRent: 88.00,  annualRent: 3872000,  additionalRentPsf: 25.00, grossRentPsf: 113.00, marketRentPsf: 106.00, renewalStatus: "Not renewing",    lastUpdate: "07/03/2026", lcd: "06/01/2019", lxd: "05/31/2027", executionDate: "04/10/2019", terminationDate: "",           terminationType: "",              rentReviewDate: "06/01/2024", tenantAct: "",                 passingRentYr: 3872000,  passingRentPsf: 88.00,  nextRent: 0,      term: 96,  remaining: 9,  leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: [] },
  { id: "l26", tenant: "Goldman Sachs",             asset: "One Financial Plaza",    floor: "Floor 11", suite: "1100",      sf: 28000,  baseRent: 90.00,  annualRent: 2520000,  additionalRentPsf: 25.50, grossRentPsf: 115.50, marketRentPsf: 108.00, renewalStatus: "Renewal option",  lastUpdate: "05/30/2026", lcd: "03/01/2021", lxd: "02/28/2031", executionDate: "01/12/2021", terminationDate: "",           terminationType: "",              rentReviewDate: "03/01/2026", tenantAct: "",                 passingRentYr: 2520000,  passingRentPsf: 90.00,  nextRent: 94.50,  term: 120, remaining: 54, leaseStatus: "In Place",   status: "Active",        type: "Direct",   options: ["ROFO"] },
  { id: "l27", tenant: "Uber Technologies",         asset: "Salesforce Tower",       floor: "Floor 18", suite: "1800A",     sf: 28000,  baseRent: 98.00,  annualRent: 2744000,  additionalRentPsf: 28.00, grossRentPsf: 126.00, marketRentPsf: 116.00, renewalStatus: "Not renewing",    lastUpdate: "07/11/2026", lcd: "09/01/2022", lxd: "08/31/2027", executionDate: "07/15/2022", terminationDate: "",           terminationType: "",              rentReviewDate: "",           tenantAct: "",                 passingRentYr: 2744000,  passingRentPsf: 98.00,  nextRent: 0,      term: 60,  remaining: 12, leaseStatus: "In Place",   status: "Expiring soon", type: "Direct",   options: [] },
  ...(ADDITIONAL_LEASES as unknown as Lease[]),
]

// Every asset is filled out with in-place, rolling and expired leases. See portfolio-fill.ts.
export const LEASES: Lease[] = [...BASE_LEASES, ...generateLeases(BASE_LEASES, BASE_SPACES)]

// ── Column definitions ────────────────────────────────────────────────────────

function fmtSf(n: number)    { return n.toLocaleString() + " sf" }
function fmtRentPsf(n: number) { return `$${n.toFixed(2)}/sf/yr` }
function fmtRentYr(n: number)  { return n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(2)}M/yr` : `$${(n / 1000).toFixed(0)}K/yr` }
const usd2 = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
/** MM/DD/YYYY to MM/DD/YY, as the VTS app shows dates in this table. */
const shortDate = (s: string) => (s ? `${s.slice(0, 6)}${s.slice(8, 10)}` : "")
/** MM/DD/YYYY to a sortable YYYYMMDD string. Empty dates sort first. */
function dateKey(s: string) { return s ? `${s.slice(6, 10)}${s.slice(0, 2)}${s.slice(3, 5)}` : "" }

const LEASE_STATUS_CLS: Record<Lease["leaseStatus"], string> = {
  "In Place":  "bg-success/15 text-success-text",
  "Committed": "bg-primary/15 text-primary",
  "Subleased": "bg-warning/15 text-warning-text",
  "Expired":   "bg-muted text-muted-foreground",
}

const Dash = () => <span className="text-muted-foreground/40">{"-"}</span>
const Muted = ({ children }: { children: React.ReactNode }) => <span className="text-muted-foreground">{children}</span>
const Num = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <span className={cn("block text-right tabular-nums", className)}>{children}</span>
)

/** Builds one column. Only tenant, asset and spaces take part in the search box, as before. */
function col(
  id: string,
  label: string,
  accessor: (l: Lease) => string | number,
  cell: (l: Lease) => React.ReactNode,
  opts: { right?: boolean; search?: boolean; hidden?: boolean } = {},
): ColumnDef<Lease> {
  return {
    id,
    accessorFn: accessor,
    header: ({ column, table }) => (
      <DataTableColumnHeader column={column} table={table} title={label} className={opts.right ? "justify-end" : undefined} />
    ),
    cell: ({ row }) => cell(row.original),
    enableGlobalFilter: opts.search ?? false,
    meta: { label },
  }
}

const COLUMNS: ColumnDef<Lease>[] = [
  {
    ...col("tenant", "Tenant", l => l.tenant.toLowerCase(), l => (
      <div className="flex items-center gap-2.5">
        <TenantAvatar name={l.tenant} />
        <span className="text-sm font-medium text-foreground">{l.tenant}</span>
      </div>
    ), { search: true }),
    enableHiding: false,
    size: 240,
  },
  col("asset", "Asset", l => l.asset.toLowerCase(), l => <Muted>{l.asset}</Muted>, { search: true }),
  col("suite", "Spaces", l => l.suite, l => l.suite, { search: true }),
  col("sf", "Total lease size", l => l.sf, l => <Num className="font-medium text-foreground">{fmtSf(l.sf)}</Num>, { right: true }),
  col("leaseStatus", "Lease status", l => l.leaseStatus, l => (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", LEASE_STATUS_CLS[l.leaseStatus])}>
      {l.leaseStatus}
    </span>
  )),
  col("lcd", "LCD", l => dateKey(l.lcd), l => <Muted>{shortDate(l.lcd)}</Muted>),
  col("lxd", "LXD", l => dateKey(l.lxd), l => <Muted>{shortDate(l.lxd)}</Muted>),
  col("inPlaceBasePsf", "In-place base rent/size/yr", l => l.baseRent, l => <Num>{usd2(l.baseRent)}</Num>, { right: true }),
  col("inPlaceBaseYr", "In-place base rent/yr", l => l.annualRent, l => <Num>{usd2(l.annualRent)}</Num>, { right: true }),
  col("inPlaceAddlPsf", "In-place additional rent/size/yr", l => l.additionalRentPsf, l => <Num>{usd2(l.additionalRentPsf)}</Num>, { right: true }),
  col("inPlaceGrossPsf", "In-place gross rent/size/yr", l => l.grossRentPsf, l => <Num>{usd2(l.grossRentPsf)}</Num>, { right: true }),
  col("marketRentPsf", "Market rent/sf/yr", l => l.marketRentPsf, l => <Num>{fmtRentPsf(l.marketRentPsf)}</Num>, { right: true }),
  col("marketRentYr", "Market rent/yr", l => l.marketRentPsf * l.sf, l => <Num>{fmtRentYr(l.marketRentPsf * l.sf)}</Num>, { right: true }),
  col("rentVsMarket", "Rent vs. market", l => (l.baseRent - l.marketRentPsf) / l.marketRentPsf, l => {
    const diff = ((l.baseRent - l.marketRentPsf) / l.marketRentPsf) * 100
    return <Num className={cn("font-medium", diff >= 0 ? "text-success" : "text-destructive")}>{diff > 0 ? "+" : ""}{diff.toFixed(1)}%</Num>
  }, { right: true }),
  col("renewalStatus", "Renewal status", l => l.renewalStatus, l => l.renewalStatus ? <Muted>{l.renewalStatus}</Muted> : <Dash />),
  col("salesR12", "Sales (R12)", l => l.salesR12 ?? -1, l => l.salesR12 != null ? <Num>{usd2(l.salesR12)}</Num> : <Num><Muted>—</Muted></Num>, { right: true }),
  col("ocr", "Occupancy cost ratio", l => l.ocr ?? 0, l => <Num>{(l.ocr ?? 0).toFixed(2)}%</Num>, { right: true }),
  col("lastUpdate", "Last update", l => dateKey(l.lastUpdate), l => <Muted>{shortDate(l.lastUpdate)}</Muted>),
  col("executionDate", "Execution date", l => dateKey(l.executionDate), l => l.executionDate ? <Muted>{l.executionDate}</Muted> : <Dash />),
  col("terminationDate", "Termination date", l => dateKey(l.terminationDate), l => l.terminationDate ? <Muted>{l.terminationDate}</Muted> : <Dash />),
  col("terminationType", "Termination type", l => l.terminationType, l => l.terminationType ? <Muted>{l.terminationType}</Muted> : <Dash />),
  col("rentReviewDate", "Rent review date", l => dateKey(l.rentReviewDate), l => l.rentReviewDate ? <Muted>{l.rentReviewDate}</Muted> : <Dash />),
  col("tenantAct", "Tenant act", l => l.tenantAct, l => l.tenantAct ? <Muted>{l.tenantAct}</Muted> : <Dash />),
  col("passingRentYr", "Passing rent/yr", l => l.passingRentYr, l => <Num>{fmtRentYr(l.passingRentYr)}</Num>, { right: true }),
  col("passingRentPsf", "Passing rent/sf/yr", l => l.passingRentPsf, l => <Num>{fmtRentPsf(l.passingRentPsf)}</Num>, { right: true }),
  col("nextRent", "Next rent", l => l.nextRent, l => l.nextRent > 0 ? <Num>{fmtRentPsf(l.nextRent)}</Num> : <Num><Dash /></Num>, { right: true }),
  {
    id: "actions",
    header: () => null,
    enableSorting: false,
    enableHiding: false,
    enableGlobalFilter: false,
    size: 56,
    cell: ({ row }) => {
      const l = row.original
      return (
        <div className="flex items-center justify-end">
          <AgentBtn entity="Lease" label={`${l.tenant} · ${l.suite} · ${l.sf.toLocaleString()} sf · $${l.baseRent}/sf · expires ${l.lxd} · ${l.status}`} />
        </div>
      )
    },
  },
]

/** Columns that start hidden, as before. */
const HIDDEN_COLUMNS = [
  "leaseStatus", "marketRentPsf", "marketRentYr", "rentVsMarket", "renewalStatus", "executionDate", "terminationDate",
  "terminationType", "rentReviewDate", "tenantAct", "passingRentYr", "passingRentPsf", "nextRent",
]
const INITIAL_VISIBILITY = Object.fromEntries(HIDDEN_COLUMNS.map(id => [id, false]))
/** Same as the VTS app: tenant, asset and spaces stay in view while the rest scrolls. */
const INITIAL_PINNING = { left: ["tenant", "asset", "suite"] }

// ── Lease events chart ────────────────────────────────────────────────────────

const EVENT_CONFIG = {
  expiring: { label: "Expiring", color: "var(--chart-1)" },
  terminating: { label: "Terminating", color: "var(--warning)" },
} satisfies ChartConfig
const EVENT_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 }
const EVENT_RADIUS: [number, number, number, number] = [4, 4, 0, 0]
const EVENT_YEARS = 11
const sfTick = (v: number) => (v >= 1_000_000 ? `${v / 1_000_000}M` : v >= 1000 ? `${Math.round(v / 1000)}K` : String(v))

/** Leased area ending or terminating in each of the next years. A lease that terminates early counts as terminating only. */
function LeaseEvents({ leases }: { leases: Lease[] }) {
  const data = React.useMemo(() => {
    const first = new Date().getFullYear()
    const rows = Array.from({ length: EVENT_YEARS }, (_, i) => ({ year: String(first + i), expiring: 0, terminating: 0 }))
    const byYear = new Map(rows.map(r => [r.year, r]))
    for (const l of leases) {
      const terminates = l.terminationDate !== ""
      const row = byYear.get((terminates ? l.terminationDate : l.lxd).slice(6, 10))
      if (row) row[terminates ? "terminating" : "expiring"] += l.sf
    }
    return rows
  }, [leases])
  const hasTerminating = data.some(r => r.terminating > 0)
  return (
    <section className={cn(cardBase, "flex flex-col gap-3")}>
      <h2 className="text-xl font-semibold text-foreground">Lease events</h2>
      <ChartContainer config={EVENT_CONFIG} className="aspect-auto h-44 w-full">
        <BarChart data={data} margin={EVENT_MARGIN}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="year" tickLine={false} axisLine={false} tickMargin={6} />
          <YAxis tickFormatter={sfTick} width={56} tickLine={false} axisLine={false} label={{ value: "SF", angle: -90, position: "insideLeft", offset: 4, className: "fill-muted-foreground text-xs" }} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent className="min-w-48" labelFormatter={year => `${year}, sf`} />} />
          <ChartLegend verticalAlign="bottom" align="center"content={<ChartLegendContent />} />
          <Bar dataKey="expiring" stackId="events" fill="var(--color-expiring)" radius={hasTerminating ? undefined : EVENT_RADIUS} maxBarSize={44} />
          {hasTerminating && <Bar dataKey="terminating" stackId="events" fill="var(--color-terminating)" radius={EVENT_RADIUS} maxBarSize={44} />}
        </BarChart>
      </ChartContainer>
    </section>
  )
}

// ── Filter setup ──────────────────────────────────────────────────────────────

const UNIQUE_ASSETS = Array.from(new Set(LEASES.map(l => l.asset)))

const FILTER_DEFS = [
  { key: "leaseStatus", label: "Lease status", options: (["In Place", "Committed", "Subleased", "Expired"] as Lease["leaseStatus"][]).map(v => ({ label: v, value: v })) },
  { key: "type",        label: "Asset type",   options: (["Direct", "Sublease"] as Lease["type"][]).map(v => ({ label: v, value: v })) },
  { key: "asset",       label: "Asset",        options: UNIQUE_ASSETS.map(v => ({ label: v, value: v })) },
  { key: "expiry",      label: "Expiry",       options: [{ label: "Within 6 months", value: "6" }, { label: "Within 12 months", value: "12" }, { label: "Within 18 months", value: "18" }] },
]

// ── Main component ────────────────────────────────────────────────────────────

export function LeasesPage({ onLeaseClick, assetContext, allowedAssets, initialFilters }: { onLeaseClick?: (l: Lease) => void; assetContext?: string; allowedAssets?: string[]; initialFilters?: Record<string, string[]> }) {
  const [search, setSearch] = React.useState("")
  const [chartVisible, setChartVisible] = React.useState(true)
  const [activeFilters, setActiveFilters] = React.useState<Record<string, string[]>>(initialFilters ?? { leaseStatus: ["In Place"] })

  function onToggle(key: string, value: string) { setActiveFilters(prev => toggleFilterValue(prev, key, value)) }
  function onClear(key: string) { setActiveFilters(prev => clearFilterKey(prev, key)) }
  function onClearAll() { setActiveFilters({}) }

  const filterDefs = React.useMemo(() => {
    if (assetContext) return FILTER_DEFS.filter(f => f.key !== "asset")
    if (allowedAssets) return FILTER_DEFS.map(f => f.key === "asset" ? { ...f, options: allowedAssets.map(v => ({ label: v, value: v })) } : f)
    return FILTER_DEFS
  }, [assetContext, allowedAssets])

  const filtered = React.useMemo(() => {
    let r = assetContext ? LEASES.filter(l => l.asset === assetContext) : allowedAssets ? LEASES.filter(l => allowedAssets.includes(l.asset)) : [...LEASES]
    for (const [key, values] of Object.entries(activeFilters)) {
      if (!values.length) continue
      if (key === "expiry") { r = r.filter(l => l.remaining <= Number(values[0])); continue }
      r = r.filter(l => values.includes(String(l[key as keyof Lease])))
    }
    if (search.trim()) r = r.filter(x => matchesSearch(x, search))
    return r
  }, [assetContext, allowedAssets, activeFilters, search])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <FilterBar search={search} onSearchChange={setSearch} filters={filterDefs} active={activeFilters} onToggle={onToggle} onClear={onClear} onClearAll={onClearAll} visibleCount={3} />
        <div className="ml-auto flex items-center gap-2">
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
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="gap-2 text-sm">
                <FileType2 className="h-3.5 w-3.5" />Download as PDF
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-sm">
                <FileSpreadsheet className="h-3.5 w-3.5" />Download as Excel
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button>
            <Plus className="h-3.5 w-3.5" />Add lease
          </Button>
        </div>
      </div>

      <Collapsible open={chartVisible}>
        <CollapsibleContent>
          <LeaseEvents leases={filtered} />
        </CollapsibleContent>
      </Collapsible>

      <div className={cardBase}>
        <DataTable
          data={{
            columns: COLUMNS,
            rows: filtered,
            getRowId: l => l.id,
            initialSorting: [{ id: "lxd", desc: false }],
            initialState: { columnVisibility: INITIAL_VISIBILITY, columnPinning: INITIAL_PINNING },
            pageSize: 10,
            pageSizeOptions: [10, 25, 50],
            emptyMessage: "No leases match your filters.",
            features: { globalFilter: false, columnOrdering: true, columnFilters: false },
          }}
          onRowClick={onLeaseClick}
          isRowClickable={() => Boolean(onLeaseClick)}
          getRowLabel={l => `Open lease for ${l.tenant}, ${l.suite}`}
        />
      </div>
    </div>
  )
}
