import { Badge } from "@/components/ui/badge"
import { DataSourceLabel } from "@/components/data-source-label"
import * as React from "react"
import type { Table as TanTable } from "@tanstack/react-table"
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LabelList,
} from "recharts"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { KpiBar } from "@/components/kpi-bar"
import { Button } from "@/components/ui/button"
import { DataTable, DataTableColumnHeader, DataTableRowActions, type ColumnDef } from "@/components/ui/data-table"
import { FilterBar, MobileFilterSheet, toggleFilterValue, clearFilterKey, FILTER_TAB_GROUP_CLS, FILTER_TAB_ITEM_CLS } from "@/components/filter-chip"
import { ToggleGroup, ToggleGroupItem } from "@/components/proto/toggle-group"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  ChevronDown, Eye, EyeOff, X, Layers, Lock,
  Download, FileType2, FileSpreadsheet,
} from "lucide-react"
import { AgentBtn } from "@/components/agent-btn"
import { RecordFormDialog, type RecordField, type RecordValues } from "@/components/record-form-dialog"
import { toast } from "sonner"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { downloadCsv } from "@/lib/export-csv"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { CompsAiDialog } from "@/components/comps-ai-dialog"
import { AiActionButton } from "@/components/ai-action-button"
import { CompSetAssignDialog, CompSetsDialog } from "@/components/comps-sets"
import {
  COMP_PRIVACY_STATEMENT, COMP_VISIBILITY_LABEL, COMP_VISIBILITY_OPTIONS, addCompSet, setCompSets, setCompVisibility, useCompExtras, visibilityFromLabel, type CompExtras,
} from "@/lib/comp-extras"
import { toMDY } from "@/components/date-field"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { TenantAvatar } from "@/components/tenant-avatar"

// ── Types ──────────────────────────────────────────────────────────────────────

// Tooltip text colors per chart series, matching the line colors.
const SERIES_TEXT: Record<string, string> = {
  "$/SF/yr": "text-chart-1",
  "NER/SF/yr": "text-chart-3",
  "TI/SF": "text-chart-2",
}

export interface Comp {
  id: string
  label: string
  tenant: string
  currentAddress: string
  citySubmarket: string
  sf: number
  term: number
  rent: number
  esca: string | null
  ti: number
  freeRent: number
  lcd: string
  executedDate: string
  createdDate: string
  note: string | null
  industry: string
  dealType: "New deal" | "Expansion" | "Renewal" | "Sublease"
  archived: boolean
  /** Suite in the building, used with the address to spot duplicates. */
  suite?: string
}

type Sector    = "Office" | "Industrial" | "Retail"
type LeaseType = "Full service" | "Modified gross" | "Triple net"

interface CompMeta {
  sector: Sector
  leaseType: LeaseType
  recoveries: number | null
  tenantRep: string | null
  leasingBroker: string | null
  discountRate: number
}

const COMP_META: Record<string, CompMeta> = {
  c01: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "CBRE",                leasingBroker: "Newmark",              discountRate: 8.0 },
  c02: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "JLL",                 leasingBroker: "CBRE",                 discountRate: 8.0 },
  c03: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Cushman & Wakefield", leasingBroker: "JLL",                  discountRate: 7.5 },
  c04: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Newmark",             leasingBroker: "Cushman & Wakefield",  discountRate: 8.0 },
  c05: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Savills",             leasingBroker: "JLL",                  discountRate: 8.5 },
  c06: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "JLL",                 leasingBroker: "CBRE",                 discountRate: 8.0 },
  c07: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Eastdil Secured",     leasingBroker: "Newmark",              discountRate: 9.0 },
  c08: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "CBRE",                leasingBroker: "JLL",                  discountRate: 8.0 },
  c09: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Cushman & Wakefield", leasingBroker: "Newmark",              discountRate: 8.5 },
  c10: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Newmark",             leasingBroker: "JLL",                  discountRate: 8.0 },
  c11: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "JLL",                 leasingBroker: "CBRE",                 discountRate: 7.5 },
  c12: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Cushman & Wakefield", leasingBroker: "CBRE",                 discountRate: 8.0 },
  c13: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "JLL",                 leasingBroker: "Newmark",              discountRate: 8.0 },
  c14: { sector: "Office", leaseType: "Modified gross",     recoveries: 14,   tenantRep: "CBRE",                leasingBroker: "JLL",                  discountRate: 8.0 },
  c15: { sector: "Office", leaseType: "Modified gross",     recoveries: 12,   tenantRep: "Avison Young",        leasingBroker: "Cushman & Wakefield",  discountRate: 7.5 },
  c16: { sector: "Office", leaseType: "Modified gross",     recoveries: 13,   tenantRep: "Newmark",             leasingBroker: "CBRE",                 discountRate: 7.5 },
  c17: { sector: "Office", leaseType: "Modified gross",     recoveries: 16,   tenantRep: "JLL",                 leasingBroker: "Cushman & Wakefield",  discountRate: 8.0 },
  c18: { sector: "Office", leaseType: "Modified gross",     recoveries: 18,   tenantRep: "CBRE",                leasingBroker: "JLL",                  discountRate: 8.0 },
  c19: { sector: "Office", leaseType: "Modified gross",     recoveries: 16,   tenantRep: "Savills",             leasingBroker: "Cushman & Wakefield",  discountRate: 8.5 },
  c20: { sector: "Office", leaseType: "Modified gross",     recoveries: 17,   tenantRep: "JLL",                 leasingBroker: "CBRE",                 discountRate: 8.0 },
  c21: { sector: "Office", leaseType: "Modified gross",     recoveries: 19,   tenantRep: "Newmark",             leasingBroker: "JLL",                  discountRate: 8.0 },
  c22: { sector: "Office", leaseType: "Modified gross",     recoveries: 12,   tenantRep: "CBRE",                leasingBroker: "JLL",                  discountRate: 7.5 },
  c23: { sector: "Office", leaseType: "Modified gross",     recoveries: 10,   tenantRep: "Cushman & Wakefield", leasingBroker: "CBRE",                 discountRate: 7.5 },
  c24: { sector: "Office", leaseType: "Modified gross",     recoveries: 11,   tenantRep: "JLL",                 leasingBroker: "Newmark",              discountRate: 7.5 },
  c25: { sector: "Office", leaseType: "Modified gross",     recoveries: 13,   tenantRep: "Newmark",             leasingBroker: "Cushman & Wakefield",  discountRate: 8.0 },
  c26: { sector: "Office", leaseType: "Triple net",         recoveries: 20,   tenantRep: "CBRE",                leasingBroker: "JLL",                  discountRate: 7.5 },
  c27: { sector: "Office", leaseType: "Triple net",         recoveries: 18,   tenantRep: "Cushman & Wakefield", leasingBroker: "Newmark",              discountRate: 7.5 },
  c28: { sector: "Office", leaseType: "Triple net",         recoveries: 22,   tenantRep: "JLL",                 leasingBroker: "CBRE",                 discountRate: 7.5 },
  c29: { sector: "Office", leaseType: "Triple net",         recoveries: 19,   tenantRep: "Avison Young",        leasingBroker: "JLL",                  discountRate: 7.5 },
  c30: { sector: "Office", leaseType: "Modified gross",     recoveries: 10,   tenantRep: "CBRE",                leasingBroker: "Cushman & Wakefield",  discountRate: 7.5 },
  c31: { sector: "Office", leaseType: "Modified gross",     recoveries: 9,    tenantRep: "JLL",                 leasingBroker: "CBRE",                 discountRate: 7.5 },
  c32: { sector: "Office", leaseType: "Modified gross",     recoveries: 11,   tenantRep: "Newmark",             leasingBroker: "JLL",                  discountRate: 7.5 },
  c33: { sector: "Office", leaseType: "Modified gross",     recoveries: 8,    tenantRep: "Savills",             leasingBroker: "Cushman & Wakefield",  discountRate: 7.5 },
  // Boston / Financial Dist additions
  c34: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "CBRE",                leasingBroker: "JLL",                  discountRate: 7.5 },
  c35: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Cushman & Wakefield", leasingBroker: "Newmark",              discountRate: 7.5 },
  c36: { sector: "Office", leaseType: "Modified gross",     recoveries: 10,   tenantRep: "JLL",                 leasingBroker: "CBRE",                 discountRate: 7.5 },
  c37: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Newmark",             leasingBroker: "JLL",                  discountRate: 8.0 },
  c38: { sector: "Office", leaseType: "Modified gross",     recoveries: 9,    tenantRep: "Savills",             leasingBroker: "Cushman & Wakefield",  discountRate: 7.5 },
  // New York / Hudson Sq additions
  c39: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "JLL",                 leasingBroker: "CBRE",                 discountRate: 8.5 },
  c40: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "CBRE",                leasingBroker: "Newmark",              discountRate: 8.5 },
  c41: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Cushman & Wakefield", leasingBroker: "JLL",                  discountRate: 8.5 },
  c42: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Newmark",             leasingBroker: "CBRE",                 discountRate: 8.5 },
  // New York / Downtown additions
  c43: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "JLL",                 leasingBroker: "Cushman & Wakefield",  discountRate: 7.5 },
  c44: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "CBRE",                leasingBroker: "JLL",                  discountRate: 7.5 },
  c45: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Savills",             leasingBroker: "Newmark",              discountRate: 8.0 },
  // New York / Midtown additions
  c46: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Eastdil Secured",     leasingBroker: "JLL",                  discountRate: 8.5 },
  c47: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "JLL",                 leasingBroker: "CBRE",                 discountRate: 8.0 },
  // Chicago / Loop additions
  c48: { sector: "Office", leaseType: "Modified gross",     recoveries: 15,   tenantRep: "CBRE",                leasingBroker: "Cushman & Wakefield",  discountRate: 7.5 },
  c49: { sector: "Office", leaseType: "Modified gross",     recoveries: 14,   tenantRep: "Avison Young",        leasingBroker: "JLL",                  discountRate: 7.5 },
  // San Francisco / Financial Dist additions
  c50: { sector: "Office", leaseType: "Modified gross",     recoveries: 20,   tenantRep: "JLL",                 leasingBroker: "CBRE",                 discountRate: 8.0 },
  c51: { sector: "Office", leaseType: "Modified gross",     recoveries: 18,   tenantRep: "Cushman & Wakefield", leasingBroker: "Newmark",              discountRate: 8.0 },
  // Seattle / Downtown additions
  c52: { sector: "Office", leaseType: "Modified gross",     recoveries: 11,   tenantRep: "CBRE",                leasingBroker: "JLL",                  discountRate: 7.5 },
  c53: { sector: "Office", leaseType: "Modified gross",     recoveries: 12,   tenantRep: "JLL",                 leasingBroker: "Cushman & Wakefield",  discountRate: 7.5 },
  // Atlanta / Midtown additions
  c54: { sector: "Office", leaseType: "Triple net",         recoveries: 21,   tenantRep: "Newmark",             leasingBroker: "JLL",                  discountRate: 7.5 },
  c55: { sector: "Office", leaseType: "Triple net",         recoveries: 19,   tenantRep: "CBRE",                leasingBroker: "Cushman & Wakefield",  discountRate: 7.5 },
  // Providence / Downtown additions
  c56: { sector: "Office", leaseType: "Modified gross",     recoveries: 8,    tenantRep: "JLL",                 leasingBroker: "CBRE",                 discountRate: 7.5 },
  c57: { sector: "Office", leaseType: "Modified gross",     recoveries: 9,    tenantRep: "Cushman & Wakefield", leasingBroker: "Newmark",              discountRate: 7.5 },
  // Archived
  c58: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "JLL",                 leasingBroker: "Cushman & Wakefield",  discountRate: 8.0 },
  c60: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "Eastdil Secured",     leasingBroker: "Newmark",              discountRate: 9.0 },
  c64: { sector: "Office", leaseType: "Modified gross",     recoveries: 17,   tenantRep: "CBRE",                leasingBroker: "JLL",                  discountRate: 8.0 },
  c68: { sector: "Office", leaseType: "Triple net",         recoveries: 20,   tenantRep: "JLL",                 leasingBroker: "CBRE",                 discountRate: 7.5 },
  c70: { sector: "Office", leaseType: "Full service", recoveries: null, tenantRep: "CBRE",                leasingBroker: "Cushman & Wakefield",  discountRate: 7.5 },
  cn01: { sector: "Industrial", leaseType: "Triple net", recoveries: 3.1, tenantRep: "CBRE", leasingBroker: "JLL", discountRate: 7.0 },
  cn02: { sector: "Industrial", leaseType: "Triple net", recoveries: 2.9, tenantRep: "Cushman & Wakefield", leasingBroker: "Newmark", discountRate: 7.0 },
  cn03: { sector: "Industrial", leaseType: "Triple net", recoveries: 3.0, tenantRep: "JLL", leasingBroker: "CBRE", discountRate: 7.5 },
  cn04: { sector: "Retail", leaseType: "Triple net", recoveries: 8.4, tenantRep: "Newmark", leasingBroker: "CBRE", discountRate: 7.5 },
  cn05: { sector: "Retail", leaseType: "Triple net", recoveries: 12.2, tenantRep: "JLL", leasingBroker: "Cushman & Wakefield", discountRate: 7.0 },
  cn06: { sector: "Industrial", leaseType: "Triple net", recoveries: 3.1, tenantRep: "CBRE", leasingBroker: "JLL", discountRate: 7.0 },
  cn07: { sector: "Industrial", leaseType: "Triple net", recoveries: 3.2, tenantRep: "JLL", leasingBroker: "Newmark", discountRate: 7.0 },
  cn08: { sector: "Industrial", leaseType: "Triple net", recoveries: 3.0, tenantRep: "Cushman & Wakefield", leasingBroker: "CBRE", discountRate: 7.0 },
  cn09: { sector: "Industrial", leaseType: "Triple net", recoveries: 2.8, tenantRep: "CBRE", leasingBroker: "JLL", discountRate: 7.0 },
  cn10: { sector: "Industrial", leaseType: "Triple net", recoveries: 2.9, tenantRep: "JLL", leasingBroker: "Cushman & Wakefield", discountRate: 7.0 },
  cn11: { sector: "Industrial", leaseType: "Triple net", recoveries: 2.8, tenantRep: "Newmark", leasingBroker: "CBRE", discountRate: 7.0 },
  cn12: { sector: "Industrial", leaseType: "Triple net", recoveries: 3.4, tenantRep: "CBRE", leasingBroker: "JLL", discountRate: 7.0 },
  cn13: { sector: "Industrial", leaseType: "Triple net", recoveries: 0.5, tenantRep: "JLL", leasingBroker: "Newmark", discountRate: 7.0 },
  cn14: { sector: "Industrial", leaseType: "Triple net", recoveries: 3.3, tenantRep: "Cushman & Wakefield", leasingBroker: "CBRE", discountRate: 7.0 },
  cn15: { sector: "Industrial", leaseType: "Triple net", recoveries: 3.2, tenantRep: "CBRE", leasingBroker: "JLL", discountRate: 7.0 },
  cn16: { sector: "Industrial", leaseType: "Triple net", recoveries: 3.3, tenantRep: "JLL", leasingBroker: "Newmark", discountRate: 7.0 },
  cn17: { sector: "Industrial", leaseType: "Triple net", recoveries: 3.2, tenantRep: "Cushman & Wakefield", leasingBroker: "CBRE", discountRate: 7.0 },
  cn18: { sector: "Retail", leaseType: "Triple net", recoveries: 9.8, tenantRep: "CBRE", leasingBroker: "JLL", discountRate: 7.5 },
  cn19: { sector: "Retail", leaseType: "Triple net", recoveries: 9.4, tenantRep: "JLL", leasingBroker: "Newmark", discountRate: 7.5 },
  cn20: { sector: "Retail", leaseType: "Triple net", recoveries: 9.1, tenantRep: "Cushman & Wakefield", leasingBroker: "CBRE", discountRate: 7.5 },
  cn21: { sector: "Retail", leaseType: "Triple net", recoveries: 8.2, tenantRep: "Newmark", leasingBroker: "JLL", discountRate: 7.5 },
  cn22: { sector: "Retail", leaseType: "Triple net", recoveries: 9.9, tenantRep: "CBRE", leasingBroker: "JLL", discountRate: 7.5 },
  cn23: { sector: "Retail", leaseType: "Triple net", recoveries: 8.8, tenantRep: "JLL", leasingBroker: "Newmark", discountRate: 7.5 },
  cn24: { sector: "Retail", leaseType: "Triple net", recoveries: 9.2, tenantRep: "Newmark", leasingBroker: "CBRE", discountRate: 7.5 },
  cn25: { sector: "Retail", leaseType: "Triple net", recoveries: 9.0, tenantRep: "JLL", leasingBroker: "Cushman & Wakefield", discountRate: 7.5 },
  cn26: { sector: "Retail", leaseType: "Triple net", recoveries: 11.5, tenantRep: "CBRE", leasingBroker: "JLL", discountRate: 7.5 },
  cn27: { sector: "Retail", leaseType: "Triple net", recoveries: 11.8, tenantRep: "JLL", leasingBroker: "Newmark", discountRate: 7.5 },
  cn28: { sector: "Retail", leaseType: "Triple net", recoveries: 10.2, tenantRep: "Newmark", leasingBroker: "CBRE", discountRate: 7.5 },
  cn29: { sector: "Retail", leaseType: "Triple net", recoveries: 11.0, tenantRep: "Cushman & Wakefield", leasingBroker: "JLL", discountRate: 7.5 },
  cn30: { sector: "Retail", leaseType: "Triple net", recoveries: 7.8, tenantRep: "CBRE", leasingBroker: "JLL", discountRate: 7.5 },
  cn31: { sector: "Retail", leaseType: "Triple net", recoveries: 8.0, tenantRep: "JLL", leasingBroker: "Newmark", discountRate: 7.5 },
  cn32: { sector: "Retail", leaseType: "Triple net", recoveries: 7.9, tenantRep: "Newmark", leasingBroker: "CBRE", discountRate: 7.5 },
  cn33: { sector: "Retail", leaseType: "Triple net", recoveries: 8.1, tenantRep: "CBRE", leasingBroker: "Cushman & Wakefield", discountRate: 7.5 },
  cn34: { sector: "Retail", leaseType: "Triple net", recoveries: 8.6, tenantRep: "JLL", leasingBroker: "Newmark", discountRate: 7.5 },
  cn35: { sector: "Retail", leaseType: "Triple net", recoveries: 8.4, tenantRep: "CBRE", leasingBroker: "JLL", discountRate: 7.5 },
}

function calcNer(c: Comp): number {
  const termYrs = c.term / 12
  return (c.rent * (c.term - c.freeRent) / 12 - c.ti) / termYrs
}

function calcNerDiscounted(c: Comp, discountRate: number): number {
  const ner = calcNer(c)
  const termYrs = c.term / 12
  const r = discountRate / 100
  const pvFactor = r > 0 ? (1 - Math.pow(1 + r, -termYrs)) / r / termYrs : 1
  return ner * pvFactor
}

// Bucket helpers - used for range filters
function sfBucket(sf: number) {
  if (sf < 5_000)  return "< 5,000 SF"
  if (sf < 10_000) return "5,000–10,000 SF"
  if (sf < 25_000) return "10,000–25,000 SF"
  if (sf < 50_000) return "25,000–50,000 SF"
  if (sf < 100_000) return "50,000–100,000 SF"
  return "100,000+ SF"
}

function termBucket(mo: number) {
  if (mo <= 36)  return "0–36 mo"
  if (mo <= 60)  return "37–60 mo"
  if (mo <= 84)  return "61–84 mo"
  if (mo <= 120) return "85–120 mo"
  return "120+ mo"
}

function rentBucket(r: number) {
  if (r < 80)  return "< $80"
  if (r < 100) return "$80–$100"
  if (r < 120) return "$100–$120"
  return "$120+"
}


// ── Mock data ─────────────────────────────────────────────────────────────────

export const COMPS: Comp[] = [
  // ── 2020 ─────────────────────────────────────────────────────────────────────
  { id: "c03", label: "Fidelity Boston",            tenant: "Fidelity Investments",    currentAddress: "One Federal St",             citySubmarket: "Boston / Financial Dist",        sf: 22000, term: 60,  rent: 85.00, esca: "CPI cap 3%",  ti: 155.00, freeRent:  7, lcd: "06/01/20", executedDate: "12/01/19", createdDate: "03/10/20", note: null,                   industry: "Financial services",  dealType: "New deal",   archived: false },
  { id: "c11", label: "JPMorgan downtown",          tenant: "JPMorgan Chase",          currentAddress: "383 Madison Ave",            citySubmarket: "New York / Downtown",            sf: 70000, term: 96,  rent: 74.00, esca: "CPI cap 3%",  ti: 138.00, freeRent:  9, lcd: "09/01/20", executedDate: "03/01/20", createdDate: "05/18/20", note: null,                   industry: "Financial services",  dealType: "New deal",   archived: false },
  { id: "c14", label: "United Airlines HQ",         tenant: "United Airlines",         currentAddress: "233 S Wacker Dr",            citySubmarket: "Chicago / Loop",                 sf: 62000, term: 120, rent: 66.00, esca: "3% fixed",    ti: 78.00,  freeRent:  9, lcd: "03/01/20", executedDate: "09/01/19", createdDate: "11/05/19", note: null,                   industry: "Transportation",      dealType: "Renewal",    archived: false },
  { id: "c18", label: "Salesforce SF",              tenant: "Salesforce Inc.",         currentAddress: "415 Mission St",             citySubmarket: "San Francisco / Financial Dist", sf: 75000, term: 132, rent: 100.00, esca: "3% fixed",   ti: 132.00, freeRent: 13, lcd: "07/01/20", executedDate: "01/01/20", createdDate: "03/22/20", note: null,                   industry: "Technology",          dealType: "Renewal",    archived: false },
  { id: "c22", label: "Amazon downtown",            tenant: "Amazon.com",              currentAddress: "410 Terry Ave N",            citySubmarket: "Seattle / Downtown",             sf: 80000, term: 120, rent: 62.00, esca: "3% fixed",    ti: 88.00,  freeRent: 11, lcd: "05/15/20", executedDate: "11/15/19", createdDate: "01/28/20", note: null,                   industry: "Technology",          dealType: "New deal",   archived: false },
  { id: "c26", label: "Delta Air Lines office",     tenant: "Delta Air Lines",         currentAddress: "1030 Delta Blvd",            citySubmarket: "Atlanta / Midtown",              sf: 44000, term: 84,  rent: 46.00, esca: "3% fixed",    ti: 48.00,  freeRent:  5, lcd: "04/01/20", executedDate: "10/01/19", createdDate: "12/10/19", note: null,                   industry: "Transportation",      dealType: "New deal",   archived: false },
  { id: "c30", label: "Fidelity Providence",        tenant: "Fidelity Investments",    currentAddress: "100 Westminster St",         citySubmarket: "Providence / Downtown",          sf: 22000, term: 60,  rent: 32.00, esca: "3% fixed",    ti: 36.00,  freeRent:  3, lcd: "08/01/20", executedDate: "02/01/20", createdDate: "04/15/20", note: null,                   industry: "Financial services",  dealType: "New deal",   archived: false },
  { id: "c34", label: "State Street renewal",       tenant: "State Street Corp",       currentAddress: "State Street Financial Ctr", citySubmarket: "Boston / Financial Dist",        sf: 34000, term: 96,  rent: 83.00, esca: "3% fixed",    ti: 148.00, freeRent:  8, lcd: "11/01/20", executedDate: "05/01/20", createdDate: "06/20/20", note: null,                   industry: "Financial services",  dealType: "Renewal",    archived: false },

  // ── 2021 ─────────────────────────────────────────────────────────────────────
  { id: "c02", label: "Sullivan & Cromwell",        tenant: "Sullivan & Cromwell LLP", currentAddress: "125 Broad St",               citySubmarket: "New York / Midtown",             sf: 38000, term: 84,  rent: 88.00, esca: "3% fixed",    ti: 165.00, freeRent:  9, lcd: "02/15/21", executedDate: "08/15/20", createdDate: "10/08/20", note: "Verified with broker", industry: "Legal",               dealType: "New deal",   archived: false },
  { id: "c15", label: "Salesforce Chicago",         tenant: "Salesforce Inc.",         currentAddress: "111 W Illinois St",          citySubmarket: "Chicago / Loop",                 sf: 45000, term: 96,  rent: 62.00, esca: "3% fixed",    ti: 68.00,  freeRent:  7, lcd: "05/01/21", executedDate: "11/01/20", createdDate: "01/12/21", note: null,                   industry: "Technology",          dealType: "New deal",   archived: false },
  { id: "c19", label: "Twitter/X sublease",         tenant: "Twitter/X",               currentAddress: "1355 Market St",             citySubmarket: "San Francisco / Financial Dist", sf: 42000, term: 60,  rent: 88.00, esca: null,           ti: 100.00, freeRent:  7, lcd: "08/01/21", executedDate: "02/01/21", createdDate: "04/20/21", note: "Needs confirmation",   industry: "Technology",          dealType: "Sublease",   archived: false },
  { id: "c23", label: "Boeing relocation",          tenant: "Boeing",                  currentAddress: "100 N Riverside",            citySubmarket: "Seattle / Downtown",             sf: 55000, term: 96,  rent: 58.00, esca: "3% fixed",    ti: 72.00,  freeRent:  7, lcd: "03/15/21", executedDate: "09/15/20", createdDate: "11/20/20", note: null,                   industry: "Aerospace",           dealType: "New deal",   archived: false },
  { id: "c27", label: "Cox Media Atlanta",          tenant: "Cox Enterprises",         currentAddress: "6205 Peachtree Dunwoody Rd", citySubmarket: "Atlanta / Midtown",              sf: 38000, term: 72,  rent: 42.00, esca: "3% fixed",    ti: 44.00,  freeRent:  4, lcd: "06/01/21", executedDate: "12/01/20", createdDate: "02/10/21", note: null,                   industry: "Media & entertainment", dealType: "Renewal",  archived: false },
  { id: "c31", label: "Textron renewal",            tenant: "Textron",                 currentAddress: "40 Westminster St",          citySubmarket: "Providence / Downtown",          sf: 18000, term: 72,  rent: 30.00, esca: "3% fixed",    ti: 32.00,  freeRent:  3, lcd: "09/01/21", executedDate: "03/01/21", createdDate: "05/05/21", note: null,                   industry: "Industrials",         dealType: "Renewal",    archived: false },
  { id: "c35", label: "Liberty Mutual expansion",   tenant: "Liberty Mutual",          currentAddress: "175 Berkeley St",            citySubmarket: "Boston / Financial Dist",        sf: 28000, term: 84,  rent: 86.00, esca: "3% fixed",    ti: 152.00, freeRent:  9, lcd: "04/15/21", executedDate: "10/15/20", createdDate: "12/18/20", note: null,                   industry: "Insurance",           dealType: "Expansion",  archived: false },
  { id: "c39", label: "Google Hudson Sq",           tenant: "Google LLC",              currentAddress: "550 Washington St",          citySubmarket: "New York / Hudson Sq",           sf: 62000, term: 144, rent: 92.00, esca: "3% fixed",    ti: 182.00, freeRent: 14, lcd: "11/01/21", executedDate: "05/01/21", createdDate: "07/08/21", note: null,                   industry: "Technology",          dealType: "New deal",   archived: false },

  // ── 2022 ─────────────────────────────────────────────────────────────────────
  { id: "c04", label: "Credit Suisse renewal",      tenant: "Credit Suisse",           currentAddress: "1221 Ave Americas",          citySubmarket: "New York / Midtown",             sf: 62000, term: 120, rent: 92.00, esca: "3% fixed",    ti: 182.00, freeRent: 12, lcd: "01/15/22", executedDate: "07/15/21", createdDate: "09/05/21", note: null,                   industry: "Financial services",  dealType: "Renewal",    archived: false },
  { id: "c16", label: "PwC expansion",              tenant: "PwC",                     currentAddress: "One North Wacker",           citySubmarket: "Chicago / Loop",                 sf: 38000, term: 84,  rent: 60.00, esca: "CPI cap 3%",  ti: 62.00,  freeRent:  6, lcd: "05/01/22", executedDate: "11/01/21", createdDate: "01/15/22", note: "Verified with broker",  industry: "Professional services", dealType: "Expansion", archived: false },
  { id: "c20", label: "Airbnb HQ renewal",          tenant: "Airbnb",                  currentAddress: "888 Brannan St",             citySubmarket: "San Francisco / Financial Dist", sf: 48000, term: 96,  rent: 95.00, esca: "3% fixed",    ti: 120.00, freeRent:  9, lcd: "08/15/22", executedDate: "02/15/22", createdDate: "04/28/22", note: null,                   industry: "Technology",          dealType: "Renewal",    archived: false },
  { id: "c24", label: "Microsoft Seattle office",   tenant: "Microsoft",               currentAddress: "320 Westlake Ave N",         citySubmarket: "Seattle / Downtown",             sf: 48000, term: 84,  rent: 60.00, esca: "CPI cap 3%",  ti: 76.00,  freeRent:  6, lcd: "03/01/22", executedDate: "09/01/21", createdDate: "10/20/21", note: "Verified with broker",  industry: "Technology",          dealType: "Expansion",  archived: false },
  { id: "c28", label: "Home Depot expansion",       tenant: "Home Depot",              currentAddress: "2455 Paces Ferry Rd",        citySubmarket: "Atlanta / Midtown",              sf: 52000, term: 96,  rent: 50.00, esca: "3% fixed",    ti: 52.00,  freeRent:  6, lcd: "06/01/22", executedDate: "12/01/21", createdDate: "02/14/22", note: "Comp list",            industry: "Retail",              dealType: "Expansion",  archived: false },
  { id: "c32", label: "CVS Health offices",         tenant: "CVS Health",              currentAddress: "1 CVS Dr",                   citySubmarket: "Providence / Downtown",          sf: 28000, term: 84,  rent: 35.00, esca: "3% fixed",    ti: 38.00,  freeRent:  4, lcd: "10/15/22", executedDate: "04/15/22", createdDate: "06/25/22", note: "Verified with broker",  industry: "Healthcare",          dealType: "Expansion",  archived: false },
  { id: "c36", label: "Wellington Management",      tenant: "Wellington Mgmt",         currentAddress: "280 Congress St",            citySubmarket: "Boston / Financial Dist",        sf: 42000, term: 120, rent: 88.00, esca: "CPI cap 3%",  ti: 158.00, freeRent: 11, lcd: "04/01/22", executedDate: "10/01/21", createdDate: "12/05/21", note: "Comp list",            industry: "Financial services",  dealType: "Renewal",    archived: false },
  { id: "c43", label: "HSBC Americas HQ",           tenant: "HSBC",                    currentAddress: "452 Fifth Ave",              citySubmarket: "New York / Downtown",            sf: 55000, term: 120, rent: 72.00, esca: "3% fixed",    ti: 140.00, freeRent: 11, lcd: "07/01/22", executedDate: "01/01/22", createdDate: "03/18/22", note: null,                   industry: "Financial services",  dealType: "Renewal",    archived: false },

  // ── 2023 ─────────────────────────────────────────────────────────────────────
  { id: "c05", label: "Davis Polk new deal",        tenant: "Davis Polk & Wardwell",   currentAddress: "450 Lexington Ave",          citySubmarket: "New York / Midtown",             sf: 55000, term: 132, rent: 96.00, esca: "3.5% fixed",  ti: 195.00, freeRent: 14, lcd: "02/01/23", executedDate: "08/01/22", createdDate: "10/10/22", note: "Comp list",            industry: "Legal",               dealType: "New deal",   archived: false },
  { id: "c17", label: "Citadel renewal",            tenant: "Citadel",                 currentAddress: "131 S Dearborn St",          citySubmarket: "Chicago / Loop",                 sf: 55000, term: 120, rent: 70.00, esca: "3.5% fixed",  ti: 84.00,  freeRent: 11, lcd: "06/15/23", executedDate: "12/15/22", createdDate: "02/22/23", note: null,                   industry: "Financial services",  dealType: "Renewal",    archived: false },
  { id: "c21", label: "Stripe expansion",           tenant: "Stripe",                  currentAddress: "510 Townsend St",            citySubmarket: "San Francisco / Financial Dist", sf: 35000, term: 84,  rent: 102.00, esca: "3.5% fixed", ti: 140.00, freeRent: 11, lcd: "09/01/23", executedDate: "03/01/23", createdDate: "05/10/23", note: "Comp list",            industry: "Technology",          dealType: "Expansion",  archived: false },
  { id: "c25", label: "Starbucks headquarters",     tenant: "Starbucks Corporation",   currentAddress: "2401 Utah Ave S",            citySubmarket: "Seattle / Downtown",             sf: 65000, term: 144, rent: 64.00, esca: "3.5% fixed",  ti: 92.00,  freeRent: 13, lcd: "04/01/23", executedDate: "10/01/22", createdDate: "12/05/22", note: null,                   industry: "Food & beverage",     dealType: "Renewal",    archived: false },
  { id: "c29", label: "NCR Corporation HQ",         tenant: "NCR Corporation",         currentAddress: "864 Spring St NW",           citySubmarket: "Atlanta / Midtown",              sf: 30000, term: 60,  rent: 44.00, esca: "CPI cap 3%",  ti: 42.00,  freeRent:  4, lcd: "07/15/23", executedDate: "01/15/23", createdDate: "03/20/23", note: null,                   industry: "Technology",          dealType: "Renewal",    archived: false },
  { id: "c33", label: "Brown University offices",   tenant: "Brown University",        currentAddress: "164 Angell St",              citySubmarket: "Providence / Downtown",          sf: 15000, term: 60,  rent: 30.00, esca: "CPI cap 2.5%", ti: 32.00,  freeRent:  3, lcd: "11/01/23", executedDate: "05/01/23", createdDate: "07/08/23", note: null,                   industry: "Education",           dealType: "New deal",   archived: false },
  { id: "c37", label: "Putnam Investments",         tenant: "Putnam Investments",      currentAddress: "100 Federal St",             citySubmarket: "Boston / Financial Dist",        sf: 18000, term: 72,  rent: 80.00, esca: "3% fixed",    ti: 142.00, freeRent:  7, lcd: "03/01/23", executedDate: "09/01/22", createdDate: "11/05/22", note: null,                   industry: "Financial services",  dealType: "New deal",   archived: false },
  { id: "c44", label: "American Express expansion", tenant: "American Express",        currentAddress: "200 Vesey St",               citySubmarket: "New York / Downtown",            sf: 42000, term: 96,  rent: 72.00, esca: "CPI cap 3%",  ti: 135.00, freeRent:  9, lcd: "08/01/23", executedDate: "02/01/23", createdDate: "04/15/23", note: null,                   industry: "Financial services",  dealType: "Expansion",  archived: false },

  // ── 2024 ─────────────────────────────────────────────────────────────────────
  { id: "c06", label: "Marsh McLennan sublease",    tenant: "Marsh & McLennan",        currentAddress: "1166 Ave Americas",          citySubmarket: "New York / Midtown",             sf: 30000, term: 96,  rent: 94.00, esca: null,           ti: 182.00, freeRent: 11, lcd: "01/15/24", executedDate: "07/15/23", createdDate: "09/12/23", note: null,                   industry: "Insurance",           dealType: "Sublease",   archived: false },
  { id: "c07", label: "KKR flagship",               tenant: "KKR & Co.",               currentAddress: "9 W 57th St",                citySubmarket: "New York / Hudson Yards",        sf: 80000, term: 144, rent: 112.00, esca: "3% fixed",   ti: 238.00, freeRent: 17, lcd: "05/01/24", executedDate: "11/01/23", createdDate: "01/08/24", note: null,                   industry: "Private equity",      dealType: "New deal",   archived: false },
  { id: "c40", label: "Meta NYC office",            tenant: "Meta Platforms",          currentAddress: "770 Broadway",               citySubmarket: "New York / Hudson Sq",           sf: 48000, term: 120, rent: 92.00, esca: "3% fixed",    ti: 178.00, freeRent: 12, lcd: "03/15/24", executedDate: "09/15/23", createdDate: "11/20/23", note: null,                   industry: "Technology",          dealType: "Expansion",  archived: false },
  { id: "c45", label: "LinkedIn NY offices",        tenant: "LinkedIn",                currentAddress: "222 W 39th St",              citySubmarket: "New York / Downtown",            sf: 30000, term: 84,  rent: 72.00, esca: "3% fixed",    ti: 132.00, freeRent:  8, lcd: "07/01/24", executedDate: "01/01/24", createdDate: "03/25/24", note: "Needs confirmation",   industry: "Technology",          dealType: "New deal",   archived: false },
  { id: "c46", label: "Skadden Arps flagship",      tenant: "Skadden Arps",            currentAddress: "One Manhattan West",         citySubmarket: "New York / Midtown",             sf: 70000, term: 132, rent: 100.00, esca: "3.5% fixed", ti: 205.00, freeRent: 15, lcd: "02/01/24", executedDate: "08/01/23", createdDate: "10/05/23", note: null,                   industry: "Legal",               dealType: "New deal",   archived: false },
  { id: "c48", label: "Accenture Chicago",          tenant: "Accenture",               currentAddress: "161 N Clark St",             citySubmarket: "Chicago / Loop",                 sf: 42000, term: 84,  rent: 66.00, esca: "3% fixed",    ti: 75.00,  freeRent:  8, lcd: "09/15/24", executedDate: "03/15/24", createdDate: "05/28/24", note: null,                   industry: "Professional services", dealType: "New deal",  archived: false },
  { id: "c50", label: "Dropbox SF office",          tenant: "Dropbox Inc.",            currentAddress: "333 Brannan St",             citySubmarket: "San Francisco / Financial Dist", sf: 30000, term: 72,  rent: 95.00, esca: "3% fixed",    ti: 115.00, freeRent:  8, lcd: "04/01/24", executedDate: "10/01/23", createdDate: "12/10/23", note: null,                   industry: "Technology",          dealType: "Sublease",   archived: false },
  { id: "c52", label: "Nordstrom headquarters",     tenant: "Nordstrom",               currentAddress: "1600 Seventh Ave",           citySubmarket: "Seattle / Downtown",             sf: 50000, term: 120, rent: 62.00, esca: "3% fixed",    ti: 82.00,  freeRent: 10, lcd: "06/01/24", executedDate: "12/01/23", createdDate: "02/12/24", note: null,                   industry: "Retail",              dealType: "Renewal",    archived: false },

  // ── 2025 ─────────────────────────────────────────────────────────────────────
  { id: "c08", label: "Warner Media relocation",    tenant: "Warner Media",            currentAddress: "30 Rockefeller Plaza",       citySubmarket: "New York / Hudson Yards",        sf: 48000, term: 120, rent: 110.00, esca: "3% fixed",   ti: 222.00, freeRent: 14, lcd: "02/15/25", executedDate: "08/15/24", createdDate: "10/18/24", note: null,                   industry: "Media & entertainment", dealType: "New deal", archived: false },
  { id: "c09", label: "Pfizer sublease",            tenant: "Pfizer Inc.",             currentAddress: "235 E 42nd St",              citySubmarket: "New York / Hudson Yards",        sf: 35000, term: 84,  rent: 106.00, esca: null,          ti: 212.00, freeRent: 13, lcd: "05/01/25", executedDate: "11/01/24", createdDate: "01/22/25", note: "Needs confirmation",   industry: "Pharmaceuticals",     dealType: "Sublease",   archived: false },
  { id: "c10", label: "BofA anchor renewal",        tenant: "Bank of America",         currentAddress: "One Bryant Park",            citySubmarket: "New York / Midtown",             sf: 95000, term: 120, rent: 101.00, esca: "3% fixed",   ti: 198.00, freeRent: 15, lcd: "08/01/25", executedDate: "02/01/25", createdDate: "04/05/25", note: null,                   industry: "Financial services",  dealType: "Renewal",    archived: false },
  { id: "c38", label: "Nuveen office",              tenant: "Nuveen",                  currentAddress: "Two International Place",    citySubmarket: "Boston / Financial Dist",        sf: 22000, term: 60,  rent: 80.00, esca: "3% fixed",    ti: 136.00, freeRent:  6, lcd: "03/15/25", executedDate: "09/15/24", createdDate: "11/25/24", note: "Verified with broker",  industry: "Financial services",  dealType: "New deal",   archived: false },
  { id: "c41", label: "Spotify US HQ",              tenant: "Spotify",                 currentAddress: "4 World Trade Center",       citySubmarket: "New York / Hudson Sq",           sf: 35000, term: 96,  rent: 90.00, esca: "3.5% fixed",  ti: 172.00, freeRent: 10, lcd: "06/01/25", executedDate: "12/01/24", createdDate: "02/15/25", note: "Comp list",            industry: "Media & entertainment", dealType: "Renewal",  archived: false },
  { id: "c47", label: "Blackstone Midtown",         tenant: "Blackstone",              currentAddress: "345 Park Ave",               citySubmarket: "New York / Midtown",             sf: 58000, term: 120, rent: 105.00, esca: "3% fixed",   ti: 212.00, freeRent: 13, lcd: "10/01/25", executedDate: "04/01/25", createdDate: "06/05/25", note: "Comp list",            industry: "Private equity",      dealType: "Renewal",    archived: false },
  { id: "c49", label: "KPMG Chicago offices",       tenant: "KPMG",                    currentAddress: "200 E Randolph St",          citySubmarket: "Chicago / Loop",                 sf: 35000, term: 96,  rent: 65.00, esca: "CPI cap 3%",  ti: 70.00,  freeRent:  7, lcd: "04/15/25", executedDate: "10/15/24", createdDate: "12/20/24", note: null,                   industry: "Professional services", dealType: "Renewal",   archived: false },
  { id: "c51", label: "DocuSign SF headquarters",   tenant: "DocuSign",                currentAddress: "221 Main St",                citySubmarket: "San Francisco / Financial Dist", sf: 44000, term: 108, rent: 100.00, esca: "3.5% fixed", ti: 130.00, freeRent: 10, lcd: "07/01/25", executedDate: "01/01/25", createdDate: "03/12/25", note: "Verified with broker",  industry: "Technology",          dealType: "Renewal",    archived: false },

  // ── 2026 ─────────────────────────────────────────────────────────────────────
  { id: "c01", label: "Goldman Sachs expansion",    tenant: "Goldman Sachs",           currentAddress: "200 West St",                citySubmarket: "New York / Hudson Sq",           sf: 45000, term: 120, rent: 96.00, esca: "3% fixed",    ti: 185.00, freeRent: 12, lcd: "03/01/26", executedDate: "09/01/25", createdDate: "01/26/26", note: null,                   industry: "Financial services",  dealType: "Expansion",  archived: false },
  { id: "c42", label: "Disney NYC offices",         tenant: "Warner Media",            currentAddress: "77 West 66th St",            citySubmarket: "New York / Hudson Sq",           sf: 40000, term: 108, rent: 96.00, esca: "3% fixed",    ti: 188.00, freeRent: 12, lcd: "05/01/26", executedDate: "11/01/25", createdDate: "01/30/26", note: null,                   industry: "Media & entertainment", dealType: "New deal",  archived: false },
  { id: "c53", label: "Expedia Seattle office",     tenant: "Expeditors Intl",         currentAddress: "1111 Expedia Group Way W",   citySubmarket: "Seattle / Downtown",             sf: 38000, term: 84,  rent: 63.00, esca: "3% fixed",    ti: 76.00,  freeRent:  7, lcd: "02/15/26", executedDate: "08/15/25", createdDate: "10/22/25", note: null,                   industry: "Technology",          dealType: "New deal",   archived: false },
  { id: "c54", label: "Invesco Atlanta",            tenant: "Invesco",                 currentAddress: "1555 Peachtree St NE",       citySubmarket: "Atlanta / Midtown",              sf: 36000, term: 84,  rent: 54.00, esca: "3% fixed",    ti: 58.00,  freeRent:  6, lcd: "01/15/26", executedDate: "07/15/25", createdDate: "09/18/25", note: null,                   industry: "Financial services",  dealType: "New deal",   archived: false },
  { id: "c55", label: "Equifax HQ renewal",         tenant: "Equifax",                 currentAddress: "1550 Peachtree St NW",       citySubmarket: "Atlanta / Midtown",              sf: 48000, term: 96,  rent: 58.00, esca: "3% fixed",    ti: 62.00,  freeRent:  7, lcd: "04/01/26", executedDate: "10/01/25", createdDate: "12/05/25", note: "Comp list",            industry: "Technology",          dealType: "Renewal",    archived: false },
  { id: "c56", label: "Amica Mutual offices",       tenant: "Liberty Mutual (Berk)",   currentAddress: "100 Amica Way",              citySubmarket: "Providence / Downtown",          sf: 20000, term: 72,  rent: 36.00, esca: "3% fixed",    ti: 40.00,  freeRent:  4, lcd: "03/15/26", executedDate: "09/15/25", createdDate: "11/18/25", note: null,                   industry: "Insurance",           dealType: "New deal",   archived: false },
  { id: "c57", label: "GTECH Providence",           tenant: "Wayfair Inc.",            currentAddress: "10 Memorial Blvd",           citySubmarket: "Providence / Downtown",          sf: 24000, term: 84,  rent: 38.00, esca: "3% fixed",    ti: 43.00,  freeRent:  5, lcd: "05/15/26", executedDate: "11/15/25", createdDate: "02/05/26", note: null,                   industry: "Technology",          dealType: "Expansion",  archived: false },

  // ── Archived (selective) ─────────────────────────────────────────────────────
  { id: "c12", label: "Deloitte 2020",              tenant: "Deloitte LLP",            currentAddress: "30 Rockefeller Plaza",       citySubmarket: "New York / Downtown",            sf: 52000, term: 84,  rent: 72.00, esca: "3% fixed",    ti: 132.00, freeRent:  8, lcd: "06/01/20", executedDate: "12/01/19", createdDate: "02/10/20", note: "Comp list",            industry: "Professional services", dealType: "Renewal",   archived: true },
  { id: "c13", label: "AIG sublease 2021",          tenant: "AIG",                     currentAddress: "175 Water St",               citySubmarket: "New York / Downtown",            sf: 28000, term: 60,  rent: 70.00, esca: null,           ti: 125.00, freeRent:  7, lcd: "09/01/21", executedDate: "03/01/21", createdDate: "05/12/21", note: null,                   industry: "Insurance",           dealType: "Sublease",  archived: true },
  { id: "c58", label: "Morgan Stanley 2022",        tenant: "Morgan Stanley",          currentAddress: "1585 Broadway",              citySubmarket: "New York / Midtown",             sf: 68000, term: 120, rent: 90.00, esca: "3% fixed",    ti: 180.00, freeRent: 13, lcd: "04/01/22", executedDate: "10/01/21", createdDate: "12/10/21", note: null,                   industry: "Financial services",  dealType: "Renewal",   archived: true },
  { id: "c60", label: "JPMorgan Hudson Yards 2023", tenant: "JPMorgan Chase",          currentAddress: "383 Madison Ave",            citySubmarket: "New York / Hudson Yards",        sf: 72000, term: 132, rent: 108.00, esca: "3.5% fixed", ti: 225.00, freeRent: 16, lcd: "03/01/23", executedDate: "09/01/22", createdDate: "11/20/22", note: "Comp list",            industry: "Financial services",  dealType: "New deal",  archived: true },
  { id: "c64", label: "Adobe SF 2021",              tenant: "Adobe Systems",           currentAddress: "601 Townsend St",            citySubmarket: "San Francisco / Financial Dist", sf: 38000, term: 96,  rent: 95.00, esca: "3% fixed",    ti: 125.00, freeRent: 10, lcd: "07/01/21", executedDate: "01/01/21", createdDate: "03/15/21", note: null,                   industry: "Technology",          dealType: "New deal",  archived: true },
  { id: "c68", label: "Delta Atlanta 2020",         tenant: "Delta Air Lines",         currentAddress: "1030 Delta Blvd",            citySubmarket: "Atlanta / Midtown",              sf: 40000, term: 96,  rent: 44.00, esca: "3% fixed",    ti: 46.00,  freeRent:  4, lcd: "05/01/20", executedDate: "11/01/19", createdDate: "01/08/20", note: null,                   industry: "Transportation",      dealType: "Renewal",   archived: true },
  { id: "c70", label: "Fidelity Boston 2021",       tenant: "Fidelity Investments",    currentAddress: "245 Summer St",              citySubmarket: "Boston / Financial Dist",        sf: 30000, term: 84,  rent: 80.00, esca: "3% fixed",    ti: 142.00, freeRent:  8, lcd: "08/01/21", executedDate: "02/01/21", createdDate: "04/20/21", note: null,                   industry: "Financial services",  dealType: "Renewal",   archived: true },

  // ── Not owned markets ─────────────────────────────────────────────────────────
  { id: "cx01", label: "AT&T Dallas HQ",             tenant: "AT&T Inc.",               currentAddress: "208 S Akard St",             citySubmarket: "Dallas / Uptown",                sf: 62000, term: 120, rent: 48.00, esca: "3% fixed",    ti: 68.00,  freeRent:  8, lcd: "04/01/21", executedDate: "10/01/20", createdDate: "12/10/20", note: null,                   industry: "Telecommunications",  dealType: "Renewal",    archived: false },
  { id: "cx02", label: "Goldman Dallas office",       tenant: "Goldman Sachs",           currentAddress: "2001 Ross Ave",              citySubmarket: "Dallas / Uptown",                sf: 45000, term: 96,  rent: 50.00, esca: "3% fixed",    ti: 72.00,  freeRent:  7, lcd: "09/01/22", executedDate: "03/01/22", createdDate: "05/15/22", note: "Verified with broker", industry: "Financial services",  dealType: "New deal",   archived: false },
  { id: "cx03", label: "JPMorgan Dallas expansion",   tenant: "JPMorgan Chase",          currentAddress: "2200 Ross Ave",              citySubmarket: "Dallas / Uptown",                sf: 38000, term: 84,  rent: 46.00, esca: "3% fixed",    ti: 62.00,  freeRent:  6, lcd: "03/15/24", executedDate: "09/15/23", createdDate: "11/20/23", note: null,                   industry: "Financial services",  dealType: "Expansion",  archived: false },
  { id: "cx04", label: "Booz Allen DC office",        tenant: "Booz Allen Hamilton",     currentAddress: "8283 Greensboro Dr",         citySubmarket: "Washington DC / Tysons",         sf: 55000, term: 120, rent: 56.00, esca: "CPI cap 3%",  ti: 82.00,  freeRent:  9, lcd: "06/01/21", executedDate: "12/01/20", createdDate: "02/08/21", note: null,                   industry: "Professional services", dealType: "Renewal",  archived: false },
  { id: "cx05", label: "Deloitte DC renewal",         tenant: "Deloitte LLP",            currentAddress: "1919 N Lynn St",             citySubmarket: "Washington DC / Crystal City",   sf: 48000, term: 108, rent: 58.00, esca: "3% fixed",    ti: 88.00,  freeRent: 10, lcd: "11/01/22", executedDate: "05/01/22", createdDate: "07/14/22", note: "Comp list",            industry: "Professional services", dealType: "Renewal",  archived: false },
  { id: "cx06", label: "Amazon DC hub",               tenant: "Amazon.com",              currentAddress: "2100 Crystal Dr",            citySubmarket: "Washington DC / Crystal City",   sf: 70000, term: 144, rent: 62.00, esca: "3.5% fixed",  ti: 98.00,  freeRent: 12, lcd: "05/01/24", executedDate: "11/01/23", createdDate: "01/22/24", note: null,                   industry: "Technology",          dealType: "New deal",   archived: false },
  { id: "cx07", label: "Netflix LA offices",          tenant: "Netflix Inc.",            currentAddress: "5808 Sunset Blvd",           citySubmarket: "Los Angeles / Hollywood",        sf: 42000, term: 96,  rent: 72.00, esca: "3% fixed",    ti: 105.00, freeRent:  9, lcd: "08/01/21", executedDate: "02/01/21", createdDate: "04/18/21", note: null,                   industry: "Media & entertainment", dealType: "New deal",  archived: false },
  { id: "cx08", label: "Apple LA office",             tenant: "Apple Inc.",              currentAddress: "8777 Washington Blvd",       citySubmarket: "Los Angeles / Culver City",      sf: 58000, term: 120, rent: 78.00, esca: "3% fixed",    ti: 120.00, freeRent: 11, lcd: "02/01/23", executedDate: "08/01/22", createdDate: "10/05/22", note: "Verified with broker", industry: "Technology",          dealType: "New deal",   archived: false },
  { id: "cx09", label: "Sony Pictures renewal",       tenant: "Sony Pictures",           currentAddress: "10202 W Washington Blvd",    citySubmarket: "Los Angeles / Culver City",      sf: 65000, term: 132, rent: 76.00, esca: "3% fixed",    ti: 112.00, freeRent: 10, lcd: "07/01/25", executedDate: "01/01/25", createdDate: "03/28/25", note: null,                   industry: "Media & entertainment", dealType: "Renewal",   archived: false },
  { id: "cx10", label: "Citadel Miami office",        tenant: "Citadel",                 currentAddress: "701 Brickell Ave",           citySubmarket: "Miami / Brickell",               sf: 38000, term: 120, rent: 88.00, esca: "3.5% fixed",  ti: 145.00, freeRent: 12, lcd: "01/01/23", executedDate: "07/01/22", createdDate: "09/12/22", note: null,                   industry: "Financial services",  dealType: "New deal",   archived: false },
  { id: "cx11", label: "Blackstone Miami",            tenant: "Blackstone",              currentAddress: "1450 Brickell Ave",          citySubmarket: "Miami / Brickell",               sf: 28000, term: 96,  rent: 84.00, esca: "3% fixed",    ti: 132.00, freeRent: 10, lcd: "09/01/24", executedDate: "03/01/24", createdDate: "05/20/24", note: "Comp list",            industry: "Financial services",  dealType: "New deal",   archived: false },
  { id: "cx12", label: "Google Denver office",        tenant: "Google LLC",              currentAddress: "1600 Glenarm Pl",            citySubmarket: "Denver / CBD",                   sf: 32000, term: 84,  rent: 42.00, esca: "3% fixed",    ti: 58.00,  freeRent:  6, lcd: "04/01/22", executedDate: "10/01/21", createdDate: "12/15/21", note: null,                   industry: "Technology",          dealType: "New deal",   archived: false },
  { id: "cx13", label: "Charles Schwab Denver HQ",    tenant: "Charles Schwab",          currentAddress: "215 Fremont St",             citySubmarket: "Denver / CBD",                   sf: 55000, term: 120, rent: 44.00, esca: "3% fixed",    ti: 62.00,  freeRent:  7, lcd: "06/01/23", executedDate: "12/01/22", createdDate: "02/10/23", note: "Verified with broker", industry: "Financial services",  dealType: "Renewal",    archived: false },
  { id: "cx14", label: "Palantir Denver office",      tenant: "Palantir Technologies",   currentAddress: "1555 Blake St",              citySubmarket: "Denver / CBD",                   sf: 25000, term: 84,  rent: 40.00, esca: "3% fixed",    ti: 52.00,  freeRent:  5, lcd: "10/01/25", executedDate: "04/01/25", createdDate: "06/18/25", note: null,                   industry: "Technology",          dealType: "New deal",   archived: false },
  { id: "cn01", label: "Wayfair Newark DC", tenant: "Wayfair", currentAddress: "120 Doremus Ave", citySubmarket: "Northern New Jersey / Port Newark", sf: 380000, term: 120, rent: 17.00, esca: "3% fixed", ti: 3.00, freeRent: 0, lcd: "04/01/24", executedDate: "10/01/23", createdDate: "12/10/23", note: null, industry: "Retail and e-commerce", dealType: "New deal", archived: false },
  { id: "cn02", label: "Ryder Elizabeth yard", tenant: "Ryder System", currentAddress: "1 Port Terminal Blvd", citySubmarket: "Northern New Jersey / Port Newark", sf: 95000, term: 84, rent: 18.25, esca: "3% fixed", ti: 2.50, freeRent: 0, lcd: "09/01/24", executedDate: "03/01/24", createdDate: "05/12/24", note: null, industry: "Transportation", dealType: "Renewal", archived: false },
  { id: "cn03", label: "DHL Kearny cross-dock", tenant: "DHL Supply Chain", currentAddress: "400 Central Ave", citySubmarket: "Northern New Jersey / Kearny", sf: 210000, term: 96, rent: 16.50, esca: "2.5% fixed", ti: 2.00, freeRent: 0, lcd: "06/01/25", executedDate: "12/01/24", createdDate: "02/20/25", note: null, industry: "Logistics", dealType: "Expansion", archived: false },
  { id: "cn04", label: "TJ Maxx Fairfield", tenant: "TJ Maxx", currentAddress: "1500 Post Rd", citySubmarket: "Fairfield County / Fairfield", sf: 28000, term: 120, rent: 22.00, esca: "Fixed bumps", ti: 9.00, freeRent: 2, lcd: "08/01/24", executedDate: "02/01/24", createdDate: "04/05/24", note: null, industry: "Retail", dealType: "Renewal", archived: false },
  { id: "cn05", label: "Starbucks Black Rock", tenant: "Starbucks", currentAddress: "1700 Fairfield Ave", citySubmarket: "Fairfield County / Bridgeport", sf: 2400, term: 120, rent: 64.00, esca: "10% every 5 yr", ti: 25.00, freeRent: 3, lcd: "11/01/25", executedDate: "05/01/25", createdDate: "07/12/25", note: null, industry: "Food and beverage", dealType: "New deal", archived: false },
  { id: "cn06", label: "Chewy Secaucus fulfillment", tenant: "Chewy", currentAddress: "1 Penhorn Ave", citySubmarket: "Northern New Jersey / Meadowlands", sf: 175000, term: 84, rent: 15.90, esca: "3% fixed", ti: 3.00, freeRent: 0, lcd: "03/01/25", executedDate: "09/01/24", createdDate: "11/10/24", note: null, industry: "E-commerce", dealType: "New deal", archived: false },
  { id: "cn07", label: "Home Depot Carlstadt supply", tenant: "Home Depot", currentAddress: "220 Paterson Plank Rd", citySubmarket: "Northern New Jersey / Meadowlands", sf: 120000, term: 120, rent: 16.25, esca: "3% fixed", ti: 3.50, freeRent: 0, lcd: "07/01/25", executedDate: "01/15/25", createdDate: "03/02/25", note: null, industry: "Retail", dealType: "New deal", archived: false },
  { id: "cn08", label: "UPS Secaucus hub", tenant: "UPS", currentAddress: "900 Meadowlands Pkwy", citySubmarket: "Northern New Jersey / Meadowlands", sf: 240000, term: 96, rent: 16.60, esca: "3% fixed", ti: 2.50, freeRent: 0, lcd: "01/01/26", executedDate: "07/10/25", createdDate: "09/05/25", note: null, industry: "Logistics", dealType: "Renewal", archived: false },
  { id: "cn09", label: "Target Allentown DC", tenant: "Target", currentAddress: "2200 Brookside Rd", citySubmarket: "Lehigh Valley / Allentown", sf: 310000, term: 120, rent: 8.75, esca: "3% fixed", ti: 2.00, freeRent: 0, lcd: "05/01/25", executedDate: "11/01/24", createdDate: "12/20/24", note: null, industry: "Retail", dealType: "New deal", archived: false },
  { id: "cn10", label: "Lowe's Breinigsville", tenant: "Lowe's Companies", currentAddress: "7000 Schantz Rd", citySubmarket: "Lehigh Valley / Allentown", sf: 180000, term: 84, rent: 8.95, esca: "3% fixed", ti: 2.50, freeRent: 0, lcd: "09/01/25", executedDate: "03/01/25", createdDate: "05/10/25", note: null, industry: "Retail", dealType: "Expansion", archived: false },
  { id: "cn11", label: "Sysco Bethlehem", tenant: "Sysco", currentAddress: "3100 Commerce Blvd", citySubmarket: "Lehigh Valley / Allentown", sf: 95000, term: 60, rent: 9.20, esca: "3% fixed", ti: 2.00, freeRent: 0, lcd: "02/01/26", executedDate: "08/01/25", createdDate: "10/06/25", note: null, industry: "Food and beverage", dealType: "Renewal", archived: false },
  { id: "cn12", label: "Amazon Ontario fulfillment", tenant: "Amazon.com", currentAddress: "1900 S Archibald Ave", citySubmarket: "Inland Empire / Ontario", sf: 340000, term: 120, rent: 14.20, esca: "3% fixed", ti: 3.00, freeRent: 1, lcd: "04/01/25", executedDate: "10/01/24", createdDate: "12/12/24", note: null, industry: "E-commerce", dealType: "New deal", archived: false },
  { id: "cn13", label: "Penske Ontario yard", tenant: "Penske Truck Leasing", currentAddress: "5100 E Philadelphia St", citySubmarket: "Inland Empire / Ontario", sf: 110000, term: 60, rent: 3.45, esca: "3% fixed", ti: 0.50, freeRent: 0, lcd: "08/01/25", executedDate: "02/01/25", createdDate: "04/04/25", note: null, industry: "Transportation", dealType: "Renewal", archived: false },
  { id: "cn14", label: "UPS Rancho cross-dock", tenant: "UPS", currentAddress: "8800 Utica Ave", citySubmarket: "Inland Empire / Rancho Cucamonga", sf: 260000, term: 96, rent: 14.55, esca: "3% fixed", ti: 3.00, freeRent: 0, lcd: "11/01/25", executedDate: "05/01/25", createdDate: "07/08/25", note: null, industry: "Logistics", dealType: "Expansion", archived: false },
  { id: "cn15", label: "Amazon Alliance flex", tenant: "Amazon.com", currentAddress: "9400 Alliance Gateway", citySubmarket: "Dallas-Fort Worth / Alliance", sf: 42000, term: 60, rent: 12.10, esca: "3% fixed", ti: 5.00, freeRent: 2, lcd: "06/01/25", executedDate: "12/01/24", createdDate: "02/03/25", note: null, industry: "E-commerce", dealType: "New deal", archived: false },
  { id: "cn16", label: "Ferguson Haslet", tenant: "Ferguson", currentAddress: "14500 Blue Mound Rd", citySubmarket: "Dallas-Fort Worth / Alliance", sf: 26000, term: 60, rent: 11.90, esca: "3% fixed", ti: 4.00, freeRent: 1, lcd: "10/01/25", executedDate: "04/01/25", createdDate: "06/12/25", note: null, industry: "Distribution", dealType: "Renewal", archived: false },
  { id: "cn17", label: "FedEx Alliance sort", tenant: "FedEx Ground", currentAddress: "9200 Heritage Pkwy", citySubmarket: "Dallas-Fort Worth / Alliance", sf: 55000, term: 84, rent: 12.40, esca: "3% fixed", ti: 3.50, freeRent: 0, lcd: "01/01/26", executedDate: "07/01/25", createdDate: "09/09/25", note: null, industry: "Logistics", dealType: "Expansion", archived: false },
  // Retail portfolio comps
  { id: "cn18", label: "Ulta Beauty Domain Northside", tenant: "Ulta Beauty", currentAddress: "11600 Jollyville Rd", citySubmarket: "Austin / Northwest Austin", sf: 10400, term: 120, rent: 29.50, esca: "10% every 5 yrs", ti: 35.00, freeRent: 4, lcd: "03/01/26", executedDate: "09/01/25", createdDate: "11/04/25", note: null, industry: "Retail", dealType: "New deal", archived: false },
  { id: "cn19", label: "Five Below Round Rock", tenant: "Five Below", currentAddress: "2201 S IH 35", citySubmarket: "Austin / Round Rock", sf: 9600, term: 120, rent: 24.00, esca: "2% fixed", ti: 30.00, freeRent: 3, lcd: "06/01/26", executedDate: "12/10/25", createdDate: "02/18/26", note: null, industry: "Retail", dealType: "New deal", archived: false },
  { id: "cn20", label: "Ross Arboretum", tenant: "Ross Dress for Less", currentAddress: "10000 Research Blvd", citySubmarket: "Austin / Northwest Austin", sf: 24000, term: 120, rent: 17.50, esca: "Fixed bumps", ti: 20.00, freeRent: 3, lcd: "09/01/25", executedDate: "03/01/25", createdDate: "05/09/25", note: null, industry: "Retail", dealType: "New deal", archived: false },
  { id: "cn21", label: "Chick-fil-A Anderson Mill", tenant: "Chick-fil-A", currentAddress: "12901 Anderson Mill Rd", citySubmarket: "Austin / Northwest Austin", sf: 4800, term: 180, rent: 74.00, esca: "10% every 5 yrs", ti: 0.00, freeRent: 0, lcd: "01/01/26", executedDate: "07/01/25", createdDate: "09/12/25", note: null, industry: "Food and beverage", dealType: "New deal", archived: false },
  { id: "cn22", label: "Whole Foods Naperville Plaza", tenant: "Whole Foods Market", currentAddress: "1100 E Ogden Ave", citySubmarket: "Chicago / Naperville", sf: 42000, term: 180, rent: 20.50, esca: "Fixed bumps", ti: 45.00, freeRent: 6, lcd: "04/01/26", executedDate: "10/01/25", createdDate: "12/05/25", note: null, industry: "Retail", dealType: "New deal", archived: false },
  { id: "cn23", label: "Starbucks Route 59", tenant: "Starbucks", currentAddress: "2900 Route 59", citySubmarket: "Chicago / Naperville", sf: 2100, term: 120, rent: 70.00, esca: "10% every 5 yrs", ti: 20.00, freeRent: 0, lcd: "07/01/25", executedDate: "01/15/25", createdDate: "03/20/25", note: null, industry: "Food and beverage", dealType: "Renewal", archived: false },
  { id: "cn24", label: "Orangetheory Warrenville", tenant: "Orangetheory Fitness", currentAddress: "28W600 Butterfield Rd", citySubmarket: "Chicago / Naperville", sf: 3400, term: 120, rent: 27.50, esca: "3% fixed", ti: 40.00, freeRent: 3, lcd: "10/01/25", executedDate: "04/01/25", createdDate: "06/10/25", note: null, industry: "Fitness", dealType: "New deal", archived: false },
  { id: "cn25", label: "Verizon Aurora", tenant: "Verizon", currentAddress: "2480 W Galena Blvd", citySubmarket: "Chicago / Aurora", sf: 2900, term: 60, rent: 41.00, esca: "2% fixed", ti: 15.00, freeRent: 0, lcd: "02/01/26", executedDate: "08/01/25", createdDate: "10/02/25", note: null, industry: "Services", dealType: "Renewal", archived: false },
  { id: "cn26", label: "Sephora Scottsdale Quarter", tenant: "Sephora", currentAddress: "15257 N Scottsdale Rd", citySubmarket: "Phoenix / Scottsdale", sf: 5000, term: 120, rent: 82.00, esca: "3% fixed", ti: 60.00, freeRent: 4, lcd: "05/01/26", executedDate: "11/01/25", createdDate: "01/16/26", note: null, industry: "Retail", dealType: "New deal", archived: false },
  { id: "cn27", label: "Lululemon Kierland", tenant: "Lululemon", currentAddress: "15205 N Kierland Blvd", citySubmarket: "Phoenix / Scottsdale", sf: 4400, term: 120, rent: 88.00, esca: "3% fixed", ti: 55.00, freeRent: 3, lcd: "11/01/25", executedDate: "05/01/25", createdDate: "07/22/25", note: null, industry: "Retail", dealType: "New deal", archived: false },
  { id: "cn28", label: "Sweetgreen Old Town", tenant: "Sweetgreen", currentAddress: "7000 E Main St", citySubmarket: "Phoenix / Scottsdale", sf: 2700, term: 120, rent: 66.00, esca: "10% every 5 yrs", ti: 90.00, freeRent: 4, lcd: "08/01/26", executedDate: "02/01/26", createdDate: "04/14/26", note: null, industry: "Food and beverage", dealType: "New deal", archived: false },
  { id: "cn29", label: "Williams-Sonoma Biltmore", tenant: "Williams-Sonoma", currentAddress: "2502 E Camelback Rd", citySubmarket: "Phoenix / Camelback", sf: 7600, term: 120, rent: 60.50, esca: "3% fixed", ti: 45.00, freeRent: 3, lcd: "03/01/26", executedDate: "09/01/25", createdDate: "11/12/25", note: null, industry: "Retail", dealType: "Renewal", archived: false },
  { id: "cn30", label: "Publix Westshore", tenant: "Publix", currentAddress: "4000 W Kennedy Blvd", citySubmarket: "Tampa / Westshore", sf: 46000, term: 240, rent: 15.00, esca: "Fixed bumps", ti: 10.00, freeRent: 0, lcd: "08/01/25", executedDate: "02/01/25", createdDate: "04/15/25", note: null, industry: "Retail", dealType: "Renewal", archived: false },
  { id: "cn31", label: "TJ Maxx Citrus Park", tenant: "TJ Maxx", currentAddress: "7999 Citrus Park Town Center", citySubmarket: "Tampa / Citrus Park", sf: 27000, term: 120, rent: 13.50, esca: "Fixed bumps", ti: 15.00, freeRent: 3, lcd: "01/01/26", executedDate: "07/01/25", createdDate: "09/08/25", note: null, industry: "Retail", dealType: "New deal", archived: false },
  { id: "cn32", label: "Planet Fitness Dale Mabry", tenant: "Planet Fitness", currentAddress: "3200 N Dale Mabry Hwy", citySubmarket: "Tampa / Westshore", sf: 17000, term: 120, rent: 14.00, esca: "3% fixed", ti: 25.00, freeRent: 4, lcd: "04/01/26", executedDate: "10/01/25", createdDate: "12/11/25", note: null, industry: "Fitness", dealType: "New deal", archived: false },
  { id: "cn33", label: "Walgreens Gandy", tenant: "Walgreens", currentAddress: "2500 W Gandy Blvd", citySubmarket: "Tampa / South Tampa", sf: 14000, term: 180, rent: 25.50, esca: "Fixed bumps", ti: 0.00, freeRent: 0, lcd: "06/01/25", executedDate: "12/01/24", createdDate: "02/10/25", note: null, industry: "Retail", dealType: "Renewal", archived: false },
  { id: "cn34", label: "Chipotle Stamford Landing", tenant: "Chipotle", currentAddress: "1 Stamford Landing Rd", citySubmarket: "Fairfield County / Stamford", sf: 2500, term: 120, rent: 54.00, esca: "10% every 5 yrs", ti: 40.00, freeRent: 2, lcd: "05/01/26", executedDate: "11/01/25", createdDate: "01/20/26", note: null, industry: "Food and beverage", dealType: "New deal", archived: false },
  { id: "cn35", label: "Burlington Norwalk", tenant: "Burlington Stores", currentAddress: "430 Connecticut Ave", citySubmarket: "Fairfield County / Norwalk", sf: 36000, term: 120, rent: 15.50, esca: "Fixed bumps", ti: 15.00, freeRent: 3, lcd: "09/01/25", executedDate: "03/01/25", createdDate: "05/12/25", note: null, industry: "Retail", dealType: "New deal", archived: false },
]

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtRent(n: number) { return `$${n.toFixed(2)}` }
function fmtSf(n: number)   { return n.toLocaleString() }

const Dash = () => <span className="text-muted-foreground/40">Not set</span>

const toDateNum = (v: string) => {
  const [m, d, y] = v.split("/")
  return Number(`20${y}${m}${d}`)
}

function NumCell({ children }: { children: React.ReactNode }) {
  return <div className="text-right tabular-nums text-sm text-muted-foreground whitespace-nowrap">{children}</div>
}
function TextCell({ children }: { children: React.ReactNode }) {
  return <span className="text-sm text-muted-foreground whitespace-nowrap">{children}</span>
}

type ColSpec = {
  id: string
  label: string
  value: (c: Comp) => string | number
  cell: (c: Comp) => React.ReactNode
  right?: boolean
  sortable?: boolean
}

function buildColumns(ownedMarkets: string[] | undefined, extras: CompExtras): ColumnDef<Comp>[] {
  const num = (id: string, label: string, value: (c: Comp) => number, fmt: (n: number) => string, sortable = false): ColSpec =>
    ({ id, label, value, cell: c => <NumCell>{fmt(value(c))}</NumCell>, right: true, sortable })
  const text = (id: string, label: string, value: (c: Comp) => string, sortable = false): ColSpec =>
    ({ id, label, value, cell: c => <TextCell>{value(c) || <Dash />}</TextCell>, sortable })
  const date = (id: string, label: string, value: (c: Comp) => string): ColSpec =>
    ({ id, label, value: c => toDateNum(value(c)), cell: c => <TextCell>{value(c)}</TextCell>, sortable: true })

  const specs: ColSpec[] = [
    { id: "status", label: "Status", value: c => (c.archived ? "Archived" : "Active"), cell: c => (
      <Badge variant={c.archived ? "neutral" : "success"}>{c.archived ? "Archived" : "Active"}</Badge>
    ) },
    { id: "label", label: "Label", value: c => c.label, cell: c => <span className="text-sm text-foreground whitespace-nowrap">{c.label || <Dash />}</span>, sortable: true },
    { id: "tenant", label: "Tenant", value: c => c.tenant, cell: c => (
      <div className="flex items-center gap-2 whitespace-nowrap">
        <TenantAvatar name={c.tenant} />
        <span className="text-sm text-muted-foreground">{c.tenant}</span>
      </div>
    ), sortable: true },
    text("currentAddress", "Building", c => c.currentAddress, true),
    { id: "city", label: "Market", value: c => c.citySubmarket.split(" / ")[0] ?? c.citySubmarket, cell: c => {
      const city = c.citySubmarket.split(" / ")[0] ?? c.citySubmarket
      const notOwned = ownedMarkets?.length && !ownedMarkets.includes(city)
      return <TextCell>{city ? <>{city}{notOwned && <span className="text-muted-foreground/50"> (Not owned)</span>}</> : <Dash />}</TextCell>
    } },
    text("submarket", "Submarket", c => c.citySubmarket.split(" / ")[1] ?? ""),
    { id: "compSet", label: "Comp sets", value: c => extras.setNamesOf(c.id).join(", "), cell: c => {
      const names = extras.setNamesOf(c.id)
      return names.length ? <div className="flex flex-wrap gap-1">{names.map(n => <Badge key={n} variant="secondary">{n}</Badge>)}</div> : <Dash />
    } },
    { id: "visibility", label: "Visibility", value: c => COMP_VISIBILITY_LABEL[extras.visibilityOf(c.id)], cell: c => (
      <Badge variant="secondary">{COMP_VISIBILITY_LABEL[extras.visibilityOf(c.id)]}</Badge>
    ), sortable: true },
    text("sector", "Sector", c => COMP_META[c.id]?.sector ?? "Office"),
    num("sf", "SF", c => c.sf, fmtSf, true),
    num("rent", "$/SF/yr", c => c.rent, fmtRent, true),
    num("ner", "NER/SF/yr", c => calcNer(c), fmtRent),
    num("freeRent", "Free rent (mo.)", c => c.freeRent, String, true),
    num("ti", "TI & LLW/SF", c => c.ti, fmtRent, true),
    date("lcd", "LCD", c => c.lcd),
    date("executedDate", "Executed", c => c.executedDate),
    num("term", "Lease term (mo.)", c => c.term, String, true),
    text("dealType", "Deal type", c => c.dealType, true),
    text("leaseType", "Lease type", c => COMP_META[c.id]?.leaseType ?? ""),
    text("esca", "Escalation %", c => c.esca ?? "", true),
    { id: "recoveries", label: "Recoveries/SF", value: c => COMP_META[c.id]?.recoveries ?? 0, right: true, cell: c => {
      const r = COMP_META[c.id]?.recoveries
      return <NumCell>{r != null ? fmtRent(r) : <Dash />}</NumCell>
    } },
    num("grossRent", "Gross $/SF/yr", c => c.rent + (COMP_META[c.id]?.recoveries ?? 0), fmtRent),
    num("tiPerYear", "TI/yr", c => c.ti / (c.term / 12), fmtRent),
    text("tenantRep", "Tenant rep", c => COMP_META[c.id]?.tenantRep ?? ""),
    text("leasingBroker", "Leasing broker", c => COMP_META[c.id]?.leasingBroker ?? ""),
    num("payback", "Payback (yrs)", c => c.ti / c.rent, n => n.toFixed(1)),
    num("discountRate", "Discount rate", c => COMP_META[c.id]?.discountRate ?? 8.0, n => `${n.toFixed(1)}%`),
    num("nerDiscounted", "NER/SF/yr (disc.)", c => calcNerDiscounted(c, COMP_META[c.id]?.discountRate ?? 8.0), fmtRent),
    { id: "note", label: "Note", value: c => c.note ?? "", cell: c => <span className="block max-w-48 truncate text-sm text-muted-foreground whitespace-nowrap">{c.note ?? <Dash />}</span> },
    date("createdDate", "Created date", c => c.createdDate),
  ]

  const defs: ColumnDef<Comp>[] = specs.map(s => ({
    id: s.id,
    accessorFn: s.value,
    header: ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={s.label} className={s.right ? "justify-end" : undefined} />,
    cell: ({ row }) => s.cell(row.original),
    enableSorting: s.sortable ?? false,
    meta: { label: s.label },
  }))

  defs.push({
    id: "actions",
    header: () => null,
    enableSorting: false,
    enableHiding: false,
    cell: ({ row }) => {
      const c = row.original
      return (
        <div className="flex items-center justify-end gap-1">
          <AgentBtn entity="Comp" label={`${c.label || "Unlabeled"} · ${c.tenant} · ${fmtSf(c.sf)} sf · rent ${fmtRent(c.rent)} · TI ${fmtRent(c.ti)} · LCD ${c.lcd}`} />
          <CompRowMenu c={c} row={row} />
        </div>
      )
    },
  })
  return defs
}

// Numeric range filters, as in the legacy comps filters. Blank means no limit.
const RANGE_FIELDS: { key: "sf" | "term" | "rent" | "ti" | "freeRent"; label: string }[] = [
  { key: "sf", label: "Size (sf)" }, { key: "term", label: "Term (months)" }, { key: "rent", label: "Rent ($/sf/yr)" },
  { key: "ti", label: "TI ($/sf)" }, { key: "freeRent", label: "Free rent (months)" },
]
type Ranges = Record<string, { min: string; max: string }>

interface CompActions {
  archive: (ids: string[], archived: boolean) => void
  duplicate: (ids: string[]) => void
  edit: (c: Comp) => void
  remove: (c: Comp) => void
  addToSet: (ids: string[]) => void
}
const CompActionsContext = React.createContext<CompActions | null>(null)

function CompRowMenu({ c, row }: { c: Comp; row: Parameters<typeof DataTableRowActions<Comp>>[0]["row"] }) {
  const actions = React.useContext(CompActionsContext)
  return (
    <DataTableRowActions row={row} actions={[
      { label: c.archived ? "Unarchive" : "Archive", onClick: () => actions?.archive([c.id], !c.archived) },
      { label: "Edit", onClick: () => actions?.edit(c) },
      { label: "Duplicate", onClick: () => actions?.duplicate([c.id]) },
      { label: "Add to set", onClick: () => actions?.addToSet([c.id]) },
      { label: "Delete", onClick: () => actions?.remove(c) },
    ]} />
  )
}

const INITIAL_VISIBILITY = { label: false, currentAddress: false, lcd: false, createdDate: false }

// ── Bulk action bar ───────────────────────────────────────────────────────────

function BulkBar({ table }: { table: TanTable<Comp> }) {
  const actions = React.useContext(CompActionsContext)
  const selected = table.getSelectedRowModel().rows.map(r => r.original)
  const count = selected.length
  if (count === 0) return null
  const allArchived = selected.every(c => c.archived)
  const ids = selected.map(c => c.id)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => table.resetRowSelection()}>
        {count} selected<X className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>
      <Button size="sm" variant="outline" onClick={() => { actions?.archive(ids, !allArchived); table.resetRowSelection() }}>{allArchived ? "Unarchive" : "Archive"}</Button>
      <Button size="sm" variant="outline" onClick={() => { actions?.duplicate(ids); table.resetRowSelection() }}>Duplicate</Button>
      <Button size="sm" variant="outline" onClick={() => actions?.addToSet(ids)}>Add to set</Button>
      <Button size="sm" variant="outline" disabled={count !== 1} onClick={() => actions?.edit(selected[0])}>Edit</Button>
    </div>
  )
}



// ── Static filter options (not market-scoped) ─────────────────────────────────

const SF_BUCKETS        = ["< 5,000 SF", "5,000–10,000 SF", "10,000–25,000 SF", "25,000–50,000 SF", "50,000–100,000 SF", "100,000+ SF"]
const ALL_LEASE_TYPES   = Array.from(new Set(Object.values(COMP_META).map(m => m.leaseType))).sort()
const ALL_DEAL_TYPES    = Array.from(new Set(COMPS.map(c => c.dealType))).sort()

// ── Add and edit form ────────────────────────────────────────────────────────

const COMP_LEASE_TYPES = ["Full service", "Modified gross", "Triple net"]
const COMP_DEAL_TYPES = ["New deal", "Expansion", "Renewal", "Sublease"]
const COMP_ESCA_TYPES = ["Percentage", "Bump"]

const compFields = (industries: string[], submarkets: string[], setNames: string[]): RecordField[] => [
  { key: "label", label: "Label", section: "Comp", type: "text" },
  { key: "dealType", label: "Deal type", section: "Comp", type: "select", options: COMP_DEAL_TYPES },
  { key: "tenant", label: "Tenant company", section: "Tenant", type: "text", required: true },
  { key: "industry", label: "Industry", section: "Tenant", type: "select", options: industries },
  { key: "currentAddress", label: "Tenant location", section: "Tenant", type: "text" },
  { key: "suite", label: "Suite", section: "Tenant", type: "text" },
  { key: "citySubmarket", label: "Submarket", section: "Tenant", type: "select", options: submarkets, required: true },
  { key: "sf", label: "Rentable area", section: "Lease terms", type: "number", suffix: "sf", required: true, positive: true },
  { key: "term", label: "Duration", section: "Lease terms", type: "number", suffix: "months", required: true, positive: true },
  { key: "rent", label: "Starting rent", section: "Lease terms", type: "number", suffix: "/sf/yr", required: true, positive: true },
  { key: "leaseType", label: "Lease type", section: "Lease terms", type: "select", options: COMP_LEASE_TYPES },
  { key: "escaType", label: "Escalation type", section: "Lease terms", type: "select", options: COMP_ESCA_TYPES },
  { key: "escaValue", label: "Escalation", section: "Lease terms", type: "number", suffix: "% or $/sf" },
  { key: "ti", label: "Tenant improvements", section: "Lease terms", type: "number", suffix: "/sf" },
  { key: "freeRent", label: "Free rent", section: "Lease terms", type: "number", suffix: "months" },
  { key: "lcd", label: "Commencement date", section: "Dates", type: "date" },
  { key: "executedDate", label: "Executed date", section: "Dates", type: "date" },
  { key: "note", label: "Description", section: "Notes", type: "textarea", span: true },
  { key: "visibility", label: "Who can see this comp", section: "Sharing", type: "select", options: COMP_VISIBILITY_OPTIONS, hint: COMP_PRIVACY_STATEMENT, span: true },
  { key: "compSet", label: "Comp set", section: "Sharing", type: "select", options: [NO_SET, ...setNames] },
]
const NO_SET = "None"

/** Whether two comps look like the same deal: same address and suite, or same address and executed date. */
const norm = (s: string | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
const dateKey = (d: string | undefined) => { const m = (d ?? "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/); return m ? `${+m[1]}/${+m[2]}/${m[3].slice(-2)}` : "" }
function isDuplicate(a: { currentAddress: string; suite?: string; executedDate: string }, b: { currentAddress: string; suite?: string; executedDate: string }) {
  if (!norm(a.currentAddress) || norm(a.currentAddress) !== norm(b.currentAddress)) return false
  return (Boolean(norm(a.suite)) && norm(a.suite) === norm(b.suite)) || (Boolean(dateKey(a.executedDate)) && dateKey(a.executedDate) === dateKey(b.executedDate))
}

const compShort = (mdy: string) => { if (!mdy) return ""; const [m, d, y] = mdy.split("/"); return `${m}/${d}/${y.slice(-2)}` }
const compLong = (short: string) => { if (!short) return ""; const [m, d, y] = short.split("/"); return `${m}/${d}/20${y}` }

function compValues(c: Comp, extras: CompExtras): RecordValues {
  const pct = c.esca?.match(/^([\d.]+)%/)
  const bump = c.esca?.match(/^\$([\d.]+) bump/)
  return {
    label: c.label, dealType: c.dealType, tenant: c.tenant, industry: c.industry, currentAddress: c.currentAddress, citySubmarket: c.citySubmarket,
    sf: String(c.sf), term: String(c.term), rent: String(c.rent), leaseType: COMP_META[c.id]?.leaseType ?? "",
    escaType: bump ? "Bump" : pct ? "Percentage" : "", escaValue: bump?.[1] ?? pct?.[1] ?? "", ti: String(c.ti), freeRent: String(c.freeRent),
    lcd: compLong(c.lcd), executedDate: compLong(c.executedDate), note: c.note ?? "",
    suite: c.suite ?? "", visibility: COMP_VISIBILITY_LABEL[extras.visibilityOf(c.id)], compSet: extras.setNamesOf(c.id)[0] ?? NO_SET,
  }
}

let compCount = 0
function toComp(raw: RecordValues, id?: string, keep?: Pick<Comp, "archived" | "createdDate">): Comp {
  const v: RecordValues = { label: "", currentAddress: "", note: "", escaValue: "", lcd: "", executedDate: "", industry: "", suite: "", ...raw }
  const esca = v.escaValue ? (v.escaType === "Bump" ? `$${v.escaValue} bump` : `${v.escaValue}% fixed`) : null
  return {
    id: id ?? `new-comp-${Date.now()}-${++compCount}`, suite: v.suite?.trim() || undefined, label: v.label.trim(), tenant: v.tenant.trim(), currentAddress: v.currentAddress.trim(), citySubmarket: v.citySubmarket,
    sf: Number(v.sf), term: Number(v.term), rent: Number(v.rent), esca, ti: Number(v.ti || 0), freeRent: Number(v.freeRent || 0),
    lcd: compShort(v.lcd), executedDate: compShort(v.executedDate), createdDate: keep?.createdDate ?? compShort(toMDY(new Date())),
    note: v.note.trim() || null, industry: v.industry || "Other", dealType: (COMP_DEAL_TYPES.includes(v.dealType) ? v.dealType : "New deal") as Comp["dealType"],
    archived: keep?.archived ?? false,
  }
}

// ── Main component ────────────────────────────────────────────────────────────


// ── Main component ────────────────────────────────────────────────────────────

export function CompsPage({ cityFilter, ownedMarkets }: { cityFilter?: string[]; ownedMarkets?: string[] }) {
  const [search, setSearch] = React.useState("")
  const [activeFilters, setActiveFilters] = React.useState<Record<string, string[]>>(() => {
    if (!cityFilter?.length) return { _status: ["Active"] }
    const allMarkets = Array.from(new Set(COMPS.map(c => c.citySubmarket.split(" / ")[0])))
    const matched = allMarkets.filter(m => cityFilter.some(f => m.toLowerCase().includes(f.toLowerCase()) || f.toLowerCase().includes(m.toLowerCase())))
    return { _status: ["Active"], ...(matched.length ? { _market: matched } : {}) }
  })
  const [chartView, setChartView] = React.useState<"executed" | "year" | "market" | "submarket">("executed")
  const [chartVisible, setChartVisible] = React.useState(true)
  const [added, setAdded] = React.useState<Comp[]>([])
  const [edits, setEdits] = React.useState<Record<string, Comp>>({})
  const [archivedIds, setArchivedIds] = React.useState<Record<string, boolean>>({})
  const [removed, setRemoved] = React.useState<string[]>([])
  const [form, setForm] = React.useState<{ mode: "add" } | { mode: "edit"; comp: Comp } | null>(null)
  const [confirmDelete, setConfirmDelete] = React.useState<Comp | null>(null)
  const [aiOpen, setAiOpen] = React.useState(false)
  const extras = useCompExtras()
  const [managingSets, setManagingSets] = React.useState(false)
  const [assignIds, setAssignIds] = React.useState<string[] | null>(null)
  // Rows waiting on a duplicate decision.
  const [dupCheck, setDupCheck] = React.useState<{ rows: RecordValues[]; dupes: number[]; matches: string[] } | null>(null)
  const [ranges, setRanges] = React.useState<Ranges>({})
  const rangeCount = Object.values(ranges).filter(r => r.min !== "" || r.max !== "").length
  const fields = React.useMemo(
    () => compFields(Array.from(new Set(COMPS.map(c => c.industry))).sort(), Array.from(new Set(COMPS.map(c => c.citySubmarket))).sort(), extras.sets.map(s => s.name)),
    [extras.sets],
  )
  const formInitial = React.useMemo<RecordValues>(
    () => (form?.mode === "edit" ? compValues(form.comp, extras) : { dealType: "New deal", leaseType: "Full service", escaType: "Percentage", visibility: COMP_VISIBILITY_LABEL.organization, compSet: NO_SET }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [form],
  )
  const allComps = React.useMemo(
    () => [...added, ...COMPS].filter(c => !removed.includes(c.id)).map(c => {
      const e = edits[c.id] ?? c
      return c.id in archivedIds ? { ...e, archived: archivedIds[c.id] } : e
    }),
    [added, edits, archivedIds, removed],
  )
  const actions = React.useMemo<CompActions>(() => ({
    archive: (ids, archived) => setArchivedIds(prev => ({ ...prev, ...Object.fromEntries(ids.map(id => [id, archived])) })),
    duplicate: ids => setAdded(prev => [
      ...ids.map(id => allComps.find(c => c.id === id)).filter((c): c is Comp => Boolean(c)).map(c => {
        const id = `${c.id}-copy-${++compCount}`
        const meta = COMP_META[c.id]
        if (meta) COMP_META[id] = meta
        return { ...c, id, label: `${c.label} (copy)`, archived: false }
      }),
      ...prev,
    ]),
    edit: c => setForm({ mode: "edit", comp: c }),
    remove: setConfirmDelete,
    addToSet: setAssignIds,
  }), [allComps])

  function onToggle(key: string, value: string) { setActiveFilters(prev => toggleFilterValue(prev, key, value)) }
  function onClear(key: string) { setActiveFilters(prev => clearFilterKey(prev, key)) }
  function onClearAll() { setActiveFilters({}) }
  function onSelectAll(key: string, values: string[]) { setActiveFilters(prev => ({ ...prev, [key]: values })) }

  // Reset filters and pre-select asset markets when the asset selection changes
  const prevCityFilter = React.useRef(cityFilter)
  if (prevCityFilter.current !== cityFilter) {
    prevCityFilter.current = cityFilter
    const allMarkets = Array.from(new Set(COMPS.map(c => c.citySubmarket.split(" / ")[0])))
    const matched = cityFilter?.length
      ? allMarkets.filter(m => cityFilter.some(f => m.toLowerCase().includes(f.toLowerCase()) || f.toLowerCase().includes(m.toLowerCase())))
      : []
    setActiveFilters(matched.length ? { _market: matched } : {})
  }

  // Filter options scoped to asset-selector markets
  const scopedComps = React.useMemo(
    () => cityFilter?.length ? allComps.filter(c => cityFilter.some(city => c.citySubmarket.toLowerCase().includes(city.toLowerCase()))) : allComps,
    [cityFilter, allComps]
  )
  const FILTER_DEFS = React.useMemo(() => {
    const selectedMarkets = activeFilters["_market"] ?? []
    const marketFilteredComps = selectedMarkets.length
      ? scopedComps.filter(c => selectedMarkets.includes(c.citySubmarket.split(" / ")[0] ?? c.citySubmarket))
      : scopedComps
    return [
    { key: "_status", label: "Status", options: [{ label: "Active", value: "Active" }, { label: "Archived", value: "Archived" }] },
    { key: "_market",    label: "Market",     options: (() => {
      const allMarkets = Array.from(new Set(COMPS.map(c => c.citySubmarket.split(" / ")[0]))).sort()
      const assetMarkets = cityFilter?.length
        ? allMarkets.filter(m => cityFilter.some(f => m.toLowerCase().includes(f.toLowerCase()) || f.toLowerCase().includes(m.toLowerCase())))
        : []
      if (!assetMarkets.length) return allMarkets.map(v => ({ label: ownedMarkets?.includes(v) ? v : `${v} (Not owned)`, value: v }))
      const other = allMarkets.filter(m => !assetMarkets.includes(m))
      return [
        ...assetMarkets.map(v => ({ label: v, value: v, group: "This asset" })),
        ...other.map(v => ({ label: ownedMarkets?.includes(v) ? v : `${v} (Not owned)`, value: v, group: "Other markets" })),
      ]
    })() },
    { key: "_compSet", label: "Comp set", options: extras.sets.map(s => ({ label: s.name, value: s.name })) },
    { key: "_visibility", label: "Visibility", options: COMP_VISIBILITY_OPTIONS.map(v => ({ label: v, value: v })) },
    { key: "_submarket", label: "Submarket",  options: Array.from(new Set(marketFilteredComps.map(c => c.citySubmarket.split(" / ")[1]).filter(Boolean))).sort().map(v => ({ label: v, value: v })) },
    { key: "_sfBucket",  label: "SF",         options: SF_BUCKETS.map(v => ({ label: v, value: v })) },
    { key: "_lcdYear",   label: "Executed year", options: Array.from(new Set(COMPS.map(c => `20${c.executedDate.slice(-2)}`))).sort().map(v => ({ label: v, value: v })) },
    { key: "dealType",   label: "Deal type",  options: ALL_DEAL_TYPES.map(v => ({ label: v, value: v })) },
    { key: "_leaseType", label: "Lease type", options: ALL_LEASE_TYPES.map(v => ({ label: v, value: v })) },
  ]}, [scopedComps, activeFilters, ownedMarkets, cityFilter, extras.sets])

  const columns = React.useMemo(() => buildColumns(ownedMarkets, extras), [ownedMarkets, extras])

  const filtered = React.useMemo(() => {
    let r = [...allComps]
    for (const f of RANGE_FIELDS) {
      const { min = "", max = "" } = ranges[f.key] ?? {}
      if (min !== "") r = r.filter(c => c[f.key] >= Number(min))
      if (max !== "") r = r.filter(c => c[f.key] <= Number(max))
    }
    for (const [key, values] of Object.entries(activeFilters)) {
      if (!values.length) continue
      if (key === "_status") { r = r.filter(c => values.includes(c.archived ? "Archived" : "Active")); continue }
      if (key === "_market")     { r = r.filter(c => values.includes(c.citySubmarket.split(" / ")[0] ?? c.citySubmarket)); continue }
      if (key === "_submarket")  { r = r.filter(c => values.includes(c.citySubmarket.split(" / ")[1] ?? c.citySubmarket)); continue }
      if (key === "_compSet")    { r = r.filter(c => extras.setNamesOf(c.id).some(n => values.includes(n))); continue }
      if (key === "_visibility") { r = r.filter(c => values.includes(COMP_VISIBILITY_LABEL[extras.visibilityOf(c.id)])); continue }
      if (key === "_sfBucket")   { r = r.filter(c => values.includes(sfBucket(c.sf)));     continue }
      if (key === "_termBucket") { r = r.filter(c => values.includes(termBucket(c.term))); continue }
      if (key === "_rentBucket") { r = r.filter(c => values.includes(rentBucket(c.rent))); continue }
      if (key === "_lcdYear")    { r = r.filter(c => values.includes(`20${c.executedDate.slice(-2)}`)); continue }
      if (key === "_leaseType")  { r = r.filter(c => values.includes(COMP_META[c.id]?.leaseType ?? "")); continue }
      r = r.filter(c => values.includes(String(c[key as keyof Comp] ?? "")))
    }
    if (search.trim()) r = r.filter(x => matchesSearch(x, search))
    return r
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFilters, search, allComps, ranges, extras])

  // KPIs and chart derive from the same filtered set as the table
  const base          = filtered
  const totalSf       = React.useMemo(() => base.reduce((s, c) => s + c.sf, 0), [base])
  const avgRent       = React.useMemo(() => totalSf > 0 ? base.reduce((s, c) => s + c.rent * c.sf, 0) / totalSf : 0, [base, totalSf])
  const avgTi         = React.useMemo(() => totalSf > 0 ? base.reduce((s, c) => s + c.ti   * c.sf, 0) / totalSf : 0, [base, totalSf])
  const avgNer        = React.useMemo(() => base.length > 0 ? base.reduce((s, c) => s + calcNer(c), 0) / base.length : 0, [base])
  const avgTerm       = React.useMemo(() => base.length > 0 ? base.reduce((s, c) => s + c.term, 0) / base.length : 0, [base])
  const avgFreeRent   = React.useMemo(() => base.length > 0 ? base.reduce((s, c) => s + c.freeRent, 0) / base.length : 0, [base])


  // Chart data - group by year, market, or submarket based on toggle
  const chartGroups = React.useMemo(() => {
    const map = new Map<string, Comp[]>()
    filtered.forEach(c => {
      const key = chartView === "executed"
        ? `20${c.executedDate.slice(-2)}`
        : chartView === "year"
        ? `20${c.lcd.slice(-2)}`
        : chartView === "market"
          ? (c.citySubmarket.split(" / ")[0] ?? c.citySubmarket)
          : (c.citySubmarket.split(" / ")[1] ?? c.citySubmarket)
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(c)
    })
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, comps]) => {
        const sf = comps.reduce((s, c) => s + c.sf, 0)
        return {
          label,
          count: comps.length,
          rent:  sf > 0 ? comps.reduce((s, c) => s + c.rent * c.sf, 0) / sf : 0,
          ner:   comps.reduce((s, c) => s + calcNer(c), 0) / comps.length,
          ti:    sf > 0 ? comps.reduce((s, c) => s + c.ti * c.sf, 0) / sf : 0,
        }
      })
  }, [filtered, chartView])

  function exportCsv() {
    downloadCsv("comps.csv",
      ["Label", "Tenant", "Location", "Submarket", "Deal type", "Lease type", "SF", "Term (mo)", "Rent/SF/yr", "TI/SF", "Free rent (mo)", "Executed", "Commencement", "Suite", "Visibility"],
      filtered.map(c => [c.label, c.tenant, c.currentAddress, c.citySubmarket, c.dealType, COMP_META[c.id]?.leaseType ?? "", c.sf, c.term, c.rent, c.ti, c.freeRent, c.executedDate, c.lcd, c.suite ?? "", COMP_VISIBILITY_LABEL[extras.visibilityOf(c.id)]]))
  }

  /** Adds comps for real, and records the set and visibility each row asked for. */
  function commitRows(rows: RecordValues[]) {
    const next = rows.map(v => {
      const c = toComp(v)
      COMP_META[c.id] = { ...({} as CompMeta), leaseType: (COMP_LEASE_TYPES.includes(v.leaseType) ? v.leaseType : "Full service") as LeaseType }
      setCompVisibility([c.id], visibilityFromLabel(v.visibility))
      const set = v.compSet && v.compSet !== NO_SET ? extras.sets.find(x => x.name === v.compSet) ?? addCompSet(v.compSet) : null
      if (set) setCompSets(c.id, [set.id])
      return c
    })
    setAdded(prev => [...next, ...prev])
    return next.length
  }

  /** Every way of adding comps (form, import, dropped document) passes through here, so duplicates are caught once. */
  function requestAdd(rows: RecordValues[], toastLabel: (n: number) => string) {
    const known: { currentAddress: string; suite?: string; executedDate: string }[] = allComps
    const seen: { currentAddress: string; suite?: string; executedDate: string }[] = []
    const dupes: number[] = []
    const matches: string[] = []
    rows.forEach((v, i) => {
      const probe = { currentAddress: v.currentAddress ?? "", suite: v.suite, executedDate: v.executedDate ?? "" }
      const hit = known.find(c => isDuplicate(probe, c)) ?? seen.find(c => isDuplicate(probe, c))
      if (hit) { dupes.push(i); matches.push(`${v.tenant || "Comp"} at ${probe.currentAddress}${probe.suite ? `, suite ${probe.suite}` : ""}`) }
      seen.push(probe)
    })
    if (dupes.length) { setDupCheck({ rows, dupes, matches }); pendingLabel.current = toastLabel; return }
    toast.success(toastLabel(commitRows(rows)))
  }
  const pendingLabel = React.useRef<(n: number) => string>(n => `${n} comps added`)

  function submitForm(v: RecordValues) {
    if (form?.mode === "edit") {
      const old = form.comp
      const next = toComp(v, old.id, old)
      setEdits(prev => ({ ...prev, [old.id]: next }))
      COMP_META[old.id] = { ...(COMP_META[old.id] ?? ({} as CompMeta)), leaseType: v.leaseType as LeaseType }
      setCompVisibility([old.id], visibilityFromLabel(v.visibility))
      const set = v.compSet && v.compSet !== NO_SET ? extras.sets.find(x => x.name === v.compSet) : null
      setCompSets(old.id, set ? [set.id] : [])
      toast.success("Comp updated")
    } else {
      requestAdd([v], () => "Comp added")
    }
    setForm(null)
  }

  return (
    <CompActionsContext.Provider value={actions}>
    <div className="space-y-4">
      {/* Filter bar above KPIs */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Desktop filters */}
        <FilterBar search={search} onSearchChange={setSearch}
          filters={FILTER_DEFS}
          active={activeFilters}
          onToggle={onToggle}
          onClear={onClear}
          onClearAll={onClearAll}
          onSelectAll={onSelectAll}
          visibleCount={6}
          className="hidden md:flex"
        />

        {/* Mobile filters */}
        <div className="md:hidden">
          <MobileFilterSheet search={search} onSearchChange={setSearch}
            filters={FILTER_DEFS}
            active={activeFilters}
            onToggle={onToggle}
            onClear={onClear}
            onClearAll={onClearAll}
            onSelectAll={onSelectAll}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <Button variant="outline"
            onClick={() => setChartVisible(v => !v)}>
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
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => window.print()}>
                <FileType2 className="h-3.5 w-3.5" />Download as PDF
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-sm" onClick={exportCsv}>
                <FileSpreadsheet className="h-3.5 w-3.5" />Download as Excel
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Popover>
            <PopoverTrigger render={<Button variant="outline" />}>
              Ranges{rangeCount > 0 ? ` (${rangeCount})` : ""}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
              <div className="flex flex-col gap-3">
                {RANGE_FIELDS.map(f => (
                  <div key={f.key} className="flex flex-col gap-1.5">
                    <Label htmlFor={`range-${f.key}-min`}>{f.label}</Label>
                    <div className="flex items-center gap-2">
                      <Input id={`range-${f.key}-min`} inputMode="decimal" placeholder="Min" aria-label={`${f.label} minimum`} value={ranges[f.key]?.min ?? ""}
                        onChange={e => setRanges(prev => ({ ...prev, [f.key]: { min: e.target.value, max: prev[f.key]?.max ?? "" } }))} />
                      <Input id={`range-${f.key}-max`} inputMode="decimal" placeholder="Max" aria-label={`${f.label} maximum`} value={ranges[f.key]?.max ?? ""}
                        onChange={e => setRanges(prev => ({ ...prev, [f.key]: { min: prev[f.key]?.min ?? "", max: e.target.value } }))} />
                    </div>
                  </div>
                ))}
                <Button variant="ghost" size="sm" className="self-start" disabled={rangeCount === 0} onClick={() => setRanges({})}>Clear ranges</Button>
              </div>
            </PopoverContent>
          </Popover>
          <Button variant="outline" onClick={() => setManagingSets(true)}>
            <Layers className="h-3.5 w-3.5" />
            Comp sets
          </Button>
          <AiActionButton label="Comps AI" tooltip="Add comps with VTS AI" onClick={() => setAiOpen(true)} />
        </div>
      </div>

      <Alert>
        <Lock />
        <AlertTitle>Who can see your comps</AlertTitle>
        <AlertDescription>{COMP_PRIVACY_STATEMENT} Each comp shows its visibility in the table, and you can change it when you edit the comp.</AlertDescription>
      </Alert>

      {/* Analytics KPIs */}
      <KpiBar kpis={[
        { label: "Comps",              value: String(filtered.length) },
        { label: "Avg $/SF/yr",        value: `$${avgRent.toFixed(2)}` },
        { label: "Avg NER/SF/yr",      value: `$${avgNer.toFixed(2)}` },
        { label: "Avg TI/SF",          value: `$${avgTi.toFixed(2)}` },
        { label: "Avg term (mo)",      value: avgTerm.toFixed(1) },
        { label: "Avg free rent (mo)", value: avgFreeRent.toFixed(1) },
      ]} />

      {/* Chart card */}
      <div className={cn("grid transition-all duration-300 ease-in-out", chartVisible ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
      <div className="overflow-hidden">
      <div className={cn(cardBase, "min-w-0 mb-0")}>
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 mb-5">
          <div>
            <p className="eyebrow text-xs text-muted-foreground mb-1">Comps</p>
            <h2 className="text-xl font-semibold text-foreground">
              {chartView === "executed" ? "By execution year" : chartView === "year" ? "By commencement year" : chartView === "market" ? "By market" : "By submarket"}
            </h2>
          </div>
          <ToggleGroup type="single" value={chartView}
            onValueChange={v => { if (v) setChartView(v as "executed" | "year" | "market" | "submarket") }}
            className={FILTER_TAB_GROUP_CLS}>
            <ToggleGroupItem value="executed" size="sm" className={FILTER_TAB_ITEM_CLS}>Executed</ToggleGroupItem>
            <ToggleGroupItem value="year" size="sm" className={FILTER_TAB_ITEM_CLS}>Commencement</ToggleGroupItem>
            <ToggleGroupItem value="market" size="sm" className={FILTER_TAB_ITEM_CLS}>Market</ToggleGroupItem>
            <ToggleGroupItem value="submarket" size="sm" className={FILTER_TAB_ITEM_CLS}>Submarket</ToggleGroupItem>
          </ToggleGroup>
        </div>

        <ResponsiveContainer width="100%" height={200} className="[&>svg]:overflow-visible">
          <ComposedChart data={chartGroups} margin={{ top: 48, right: 40, left: 4, bottom: 4 }} barCategoryGap="35%">
            <CartesianGrid vertical={false} stroke="var(--color-border)" strokeOpacity={0.5} />
            <XAxis
              dataKey="label"
              tick={(props: unknown) => {
                const { x, y, payload } = props as { x: number; y: number; payload: { value: string } }
                const entry = chartGroups.find(g => g.label === payload.value)
                return (
                  <g>
                    <text x={x} y={y + 10} textAnchor="middle" fontSize={11} fill="var(--color-muted-foreground)">{payload.value}</text>
                    <text x={x} y={y + 22} textAnchor="middle" fontSize={10} fill="var(--color-muted-foreground)" opacity={0.7}>({entry?.count ?? ""})</text>
                  </g>
                )
              }}
              height={36}
              axisLine={false} tickLine={false}
            />
            <YAxis
              yAxisId="left"
              tickFormatter={v => `$${v}`}
              tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
              axisLine={false} tickLine={false} width={46}
            />
            <YAxis
              yAxisId="right" orientation="right"
              tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
              axisLine={false} tickLine={false} width={28}
            />
            <Tooltip
              cursor={{ fill: "var(--color-muted)", opacity: 0.5 }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null
                const entry = chartGroups.find(g => g.label === label)
                const order = ["$/SF/yr", "NER/SF/yr", "TI/SF"]
                const sorted = [...payload].filter(e => e.name !== "Count").sort((a, b) => order.indexOf(a.name as string) - order.indexOf(b.name as string))
                return (
                  <div className="rounded-lg border border-border bg-popover px-3.5 py-2.5 text-xs text-popover-foreground shadow-md">
                    <p className="mb-1.5 font-semibold">{label}{entry ? ` (${entry.count})` : ""}</p>
                    {sorted.map(e => (
                      <p key={e.name as string} className={cn("my-0.5", SERIES_TEXT[e.name as string])}>
                        {e.name} : ${Number(e.value).toFixed(2)}
                      </p>
                    ))}
                  </div>
                )
              }}
            />
            <Bar yAxisId="right" dataKey="count" name="Count"
              fill="var(--color-muted-foreground)" fillOpacity={0.25} radius={[4, 4, 0, 0]} maxBarSize={72} minPointSize={6} />
            <Line yAxisId="left" type="monotone" dataKey="rent" name="$/SF/yr"
              stroke="var(--color-chart-1)" strokeWidth={2.5}
              dot={{ r: 5, fill: "var(--color-chart-1)", stroke: "var(--color-card)", strokeWidth: 2 }}
              activeDot={{ r: 6, strokeWidth: 0 }}>
              <LabelList dataKey="rent" position="top" formatter={(v: unknown) => `$${Number(v).toFixed(0)}`}
                content={(props: unknown) => {
                  const { x, y, value } = props as { x: number; y: number; value: number }
                  const text = `$${Number(value).toFixed(0)}`
                  return <g><rect x={x - 18} y={y - 22} width={36} height={16} rx={3} fill="var(--color-card)" opacity={0.85} /><text x={x} y={y - 10} textAnchor="middle" fontSize={10} fontWeight={600} fill="var(--color-chart-1)">{text}</text></g>
                }} />
            </Line>
            <Line yAxisId="left" type="monotone" dataKey="ner" name="NER/SF/yr"
              stroke="var(--color-chart-3)" strokeWidth={2.5}
              dot={{ r: 5, fill: "var(--color-chart-3)", stroke: "var(--color-card)", strokeWidth: 2 }}
              activeDot={{ r: 6, strokeWidth: 0 }}>
              <LabelList dataKey="ner" position="bottom" formatter={(v: unknown) => `$${Number(v).toFixed(0)}`}
                content={(props: unknown) => {
                  const { x, y, value } = props as { x: number; y: number; value: number }
                  const text = `$${Number(value).toFixed(0)}`
                  return <g><rect x={x - 18} y={y + 8} width={36} height={16} rx={3} fill="var(--color-card)" opacity={0.85} /><text x={x} y={y + 20} textAnchor="middle" fontSize={10} fontWeight={600} fill="var(--color-chart-3)">{text}</text></g>
                }} />
            </Line>
            <Line yAxisId="left" type="monotone" dataKey="ti" name="TI/SF"
              stroke="var(--color-chart-2)" strokeWidth={2.5}
              dot={{ r: 5, fill: "var(--color-chart-2)", stroke: "var(--color-card)", strokeWidth: 2 }}
              activeDot={{ r: 6, strokeWidth: 0 }}>
              <LabelList dataKey="ti" position="top" formatter={(v: unknown) => `$${Number(v).toFixed(0)}`}
                content={(props: unknown) => {
                  const { x, y, value } = props as { x: number; y: number; value: number }
                  const text = `$${Number(value).toFixed(0)}`
                  return <g><rect x={x - 18} y={y - 40} width={36} height={16} rx={3} fill="var(--color-card)" opacity={0.85} /><text x={x} y={y - 28} textAnchor="middle" fontSize={10} fontWeight={600} fill="var(--color-chart-2)">{text}</text></g>
                }} />
            </Line>
          </ComposedChart>
        </ResponsiveContainer>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full shrink-0 bg-muted-foreground/35" />
            <span className="text-sm text-muted-foreground">Count</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-full shrink-0 bg-[var(--color-chart-1)]" />
            <span className="text-sm text-muted-foreground">$/SF/yr</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-full shrink-0 bg-[var(--color-chart-3)]" />
            <span className="text-sm text-muted-foreground">NER/SF/yr</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-full shrink-0 bg-[var(--color-chart-2)]" />
            <span className="text-sm text-muted-foreground">TI/SF</span>
          </div>
        </div>
      </div>
      </div>
      </div>

      <DataSourceLabel source="VTS entry" updated={null} />

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          data={{
            columns,
            rows: filtered,
            getRowId: c => c.id,
            initialSorting: [{ id: "executedDate", desc: true }],
            pageSize: 10,
            pageSizeOptions: [10, 25, 100],
            emptyMessage: "No comps match your filters.",
            features: { globalFilter: false, rowSelection: true, columnFilters: false, columnOrdering: true },
            initialState: { columnVisibility: INITIAL_VISIBILITY },
          }}
          toolbar={table => <BulkBar table={table} />}
        />
      </div>
      <CompSetsDialog open={managingSets} onOpenChange={setManagingSets}
        countBySet={Object.fromEntries(extras.sets.map(s => [s.id, allComps.filter(c => (extras.membership[c.id] ?? []).includes(s.id)).length]))} />
      <CompSetAssignDialog compIds={assignIds} onClose={() => setAssignIds(null)} onManage={() => setManagingSets(true)} />
      <AlertDialog open={dupCheck !== null} onOpenChange={o => { if (!o) setDupCheck(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{dupCheck?.dupes.length === 1 ? "This comp may already exist" : `${dupCheck?.dupes.length} comps may already exist`}</AlertDialogTitle>
            <AlertDialogDescription>
              The address and suite, or the address and executed date, match a comp you already have: {dupCheck?.matches.slice(0, 4).join("; ")}
              {dupCheck && dupCheck.matches.length > 4 ? `; and ${dupCheck.matches.length - 4} more` : ""}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button variant="outline" onClick={() => {
              if (!dupCheck) return
              const rest = dupCheck.rows.filter((_, i) => !dupCheck.dupes.includes(i))
              const n = rest.length ? commitRows(rest) : 0
              toast.success(n ? pendingLabel.current(n) : "Nothing added", { description: `${dupCheck.dupes.length} skipped as ${dupCheck.dupes.length === 1 ? "a duplicate" : "duplicates"}.` })
              setDupCheck(null)
            }}>Skip {dupCheck?.dupes.length === 1 ? "duplicate" : "duplicates"}</Button>
            <AlertDialogAction onClick={() => { if (dupCheck) toast.success(pendingLabel.current(commitRows(dupCheck.rows))); setDupCheck(null) }}>Add anyway</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <CompsAiDialog open={aiOpen} onOpenChange={setAiOpen} onManual={() => setForm({ mode: "add" })} onConfirm={rows => requestAdd(rows, n => `${n} ${n === 1 ? "comp" : "comps"} added`)} />
      <RecordFormDialog
        open={form !== null}
        onOpenChange={o => { if (!o) setForm(null) }}
        title={form?.mode === "edit" ? "Edit comp" : "Add comp"}
        submitLabel={form?.mode === "edit" ? "Save changes" : "Add comp"}
        fields={fields}
        initial={formInitial}
        description={`Market comparable used for benchmarking. ${COMP_PRIVACY_STATEMENT}`}
        idPrefix="comp"
        onSave={submitForm}
      />
      <AlertDialog open={confirmDelete !== null} onOpenChange={o => { if (!o) setConfirmDelete(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this comp?</AlertDialogTitle>
            <AlertDialogDescription>This removes {confirmDelete?.tenant} from your comps. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (confirmDelete) setRemoved(prev => [...prev, confirmDelete.id]); setConfirmDelete(null); toast.success("Comp deleted") }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
    </CompActionsContext.Provider>
  )
}