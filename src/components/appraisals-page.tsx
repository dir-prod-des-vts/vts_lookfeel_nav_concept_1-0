import { Badge } from "@/components/ui/badge"
import { DataSourceLabel, latestUpdate } from "@/components/data-source-label"
import * as React from "react"
import type { Table as TanTable } from "@tanstack/react-table"
import { cn, cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { KpiBar } from "@/components/kpi-bar"
import { Button } from "@/components/ui/button"
import { DataTable, DataTableColumnHeader, DataTableRowActions, type ColumnDef } from "@/components/ui/data-table"
import { FilterBar, toggleFilterValue, clearFilterKey } from "@/components/filter-chip"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { ChevronDown, X, Download, FileType2, FileSpreadsheet, Paperclip } from "lucide-react"
import { AgentBtn } from "@/components/agent-btn"
import { RecordFormDialog, type RecordField, type RecordValues } from "@/components/record-form-dialog"
import { downloadCsv } from "@/lib/export-csv"
import { AiActionButton } from "@/components/ai-action-button"
import { AiAddDialog, useFileQueue } from "@/components/ai-add-dialog"
import { AppraisalDocumentsDialog } from "@/components/appraisal-documents-dialog"
import { APPRAISAL_VISIBILITY, DEFAULT_APPRAISAL_VISIBILITY, docsOf, useAppraisalDocs, type AppraisalVisibility } from "@/lib/appraisal-extras"
import { toMDY } from "@/components/date-field"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"

// ── Types ──────────────────────────────────────────────────────────────────────

export interface Appraisal {
  id: string
  label: string
  asset: string
  appraisalYear: number | null
  floor: string
  space: string
  size: number
  startDate: string
  term: number
  baseRent: number
  baseRentStep?: { month: number; rent: number }
  esca: string | null
  ti: number
  freeRent: number
  nerSizeYr: number
  dateEntered: string
  archived: boolean
  /** Who can see this appraisal. Everyone in the organization when not set. */
  visibility?: AppraisalVisibility
}

// ── Mock data ─────────────────────────────────────────────────────────────────

export const APPRAISALS: Appraisal[] = [
  // VTS Tower HQ
  { id: "a01", label: "2026 appraisal",      asset: "VTS Tower HQ",        appraisalYear: 2026, floor: "Floor 14", space: "1400", size: 12500, startDate: "01/01/26", term: 84,  baseRent: 92.00, baseRentStep: { month: 37, rent: 105.00 }, esca: "3% fixed",    ti: 85.00, freeRent: 6,  nerSizeYr: 88.40, dateEntered: "11/15/25", archived: false },
  { id: "a02", label: "Lender scenario",      asset: "VTS Tower HQ",        appraisalYear: 2026, floor: "Floor 15", space: "1500", size: 8200,  startDate: "01/01/26", term: 84,  baseRent: 94.00, baseRentStep: { month: 37, rent: 108.00 }, esca: "3% fixed",    ti: 85.00, freeRent: 6,  nerSizeYr: 90.10, dateEntered: "11/15/25", archived: false },
  { id: "a03", label: "High-rent scenario",   asset: "VTS Tower HQ",        appraisalYear: 2026, floor: "Floor 14", space: "1400", size: 12500, startDate: "01/01/26", term: 84,  baseRent: 100.00, baseRentStep: { month: 37, rent: 115.00 }, esca: "3.5% fixed", ti: 90.00, freeRent: 4,  nerSizeYr: 96.20, dateEntered: "12/02/25", archived: false },
  { id: "a04", label: "Concession scenario",  asset: "VTS Tower HQ",        appraisalYear: 2026, floor: "Floor 14", space: "1400", size: 12500, startDate: "04/01/26", term: 120, baseRent: 88.00, baseRentStep: { month: 61, rent: 102.00 }, esca: "CPI capped 3%", ti: 100.00, freeRent: 12, nerSizeYr: 82.50, dateEntered: "12/10/25", archived: false },
  // Salesforce Tower
  { id: "a05", label: "Floors 22-24",         asset: "Salesforce Tower",    appraisalYear: 2026, floor: "Floor 22", space: "2200", size: 18600, startDate: "06/01/26", term: 96,  baseRent: 115.00, baseRentStep: { month: 49, rent: 132.00 }, esca: "3% fixed",    ti: 95.00, freeRent: 9,  nerSizeYr: 110.30, dateEntered: "01/08/26", archived: false },
  { id: "a06", label: "Floors 22-24",         asset: "Salesforce Tower",    appraisalYear: 2026, floor: "Floor 23", space: "2300", size: 18600, startDate: "06/01/26", term: 96,  baseRent: 118.00, baseRentStep: { month: 49, rent: 135.00 }, esca: "3% fixed",    ti: 95.00, freeRent: 9,  nerSizeYr: 113.00, dateEntered: "01/08/26", archived: false },
  { id: "a07", label: "Sublease option",       asset: "Salesforce Tower",    appraisalYear: 2026, floor: "Floor 22", space: "2200", size: 9300,  startDate: "09/01/26", term: 60,  baseRent: 98.00,  esca: "Market",      ti: 60.00, freeRent: 3,  nerSizeYr: 95.50, dateEntered: "02/14/26", archived: false },
  // One Financial Plaza
  { id: "a08", label: "Tower floors",          asset: "One Financial Plaza", appraisalYear: 2025, floor: "Floor 8",  space: "800",  size: 7400,  startDate: "03/01/25", term: 72,  baseRent: 78.00, baseRentStep: { month: 37, rent: 88.00 }, esca: "3% fixed",    ti: 75.00, freeRent: 6,  nerSizeYr: 74.80, dateEntered: "09/20/24", archived: false },
  { id: "a09", label: "Lower floors",          asset: "One Financial Plaza", appraisalYear: 2025, floor: "Floor 3",  space: "300",  size: 5200,  startDate: "03/01/25", term: 60,  baseRent: 68.00, esca: "CPI capped 3%", ti: 65.00, freeRent: 4,  nerSizeYr: 65.20, dateEntered: "09/20/24", archived: false },
  // Empire State Bldg
  { id: "a10", label: "Full floor",            asset: "Empire State Bldg",   appraisalYear: 2026, floor: "Floor 31", space: "3100", size: 21000, startDate: "07/01/26", term: 120, baseRent: 82.00, baseRentStep: { month: 61, rent: 96.00 }, esca: "3.5% fixed",  ti: 80.00, freeRent: 10, nerSizeYr: 78.90, dateEntered: "03/01/26", archived: false },
  // Willis Tower (Chicago)
  { id: "a13", label: "Base case",             asset: "Willis Tower",        appraisalYear: 2026, floor: "Floor 42", space: "4200", size: 16800, startDate: "04/01/26", term: 84,  baseRent: 65.00, baseRentStep: { month: 37, rent: 75.00 }, esca: "3% fixed",    ti: 55.00, freeRent: 6,  nerSizeYr: 61.40, dateEntered: "01/10/26", archived: false },
  { id: "a14", label: "Lender scenario",        asset: "Willis Tower",        appraisalYear: 2026, floor: "Floor 42", space: "4200", size: 16800, startDate: "04/01/26", term: 84,  baseRent: 62.00, baseRentStep: { month: 37, rent: 71.00 }, esca: "3% fixed",    ti: 52.00, freeRent: 5,  nerSizeYr: 58.80, dateEntered: "01/20/26", archived: false },
  { id: "a15", label: "Stressed scenario",      asset: "Willis Tower",        appraisalYear: 2026, floor: "Floor 38", space: "3800", size: 16800, startDate: "07/01/26", term: 72,  baseRent: 58.00, esca: "3% fixed",    ti: 48.00, freeRent: 4,  nerSizeYr: 55.20, dateEntered: "02/05/26", archived: false },

  // 30 Hudson Yards (NYC Hudson Yards)
  { id: "a16", label: "Base case",             asset: "30 Hudson Yards",     appraisalYear: 2026, floor: "Floor 55", space: "5500", size: 22000, startDate: "06/01/26", term: 96,  baseRent: 112.00, baseRentStep: { month: 49, rent: 128.00 }, esca: "3% fixed",   ti: 95.00, freeRent: 9,  nerSizeYr: 107.20, dateEntered: "02/18/26", archived: false },
  { id: "a17", label: "Lender scenario",        asset: "30 Hudson Yards",     appraisalYear: 2026, floor: "Floor 55", space: "5500", size: 22000, startDate: "06/01/26", term: 96,  baseRent: 108.00, baseRentStep: { month: 49, rent: 124.00 }, esca: "3% fixed",   ti: 92.00, freeRent: 8,  nerSizeYr: 103.50, dateEntered: "03/01/26", archived: false },
  { id: "a18", label: "Stressed scenario",      asset: "30 Hudson Yards",     appraisalYear: 2026, floor: "Floor 52", space: "5200", size: 22000, startDate: "09/01/26", term: 84,  baseRent: 105.00, esca: "3% fixed",     ti: 88.00, freeRent: 7,  nerSizeYr: 100.80, dateEntered: "03/15/26", archived: false },

  // One World Trade Ctr (NYC Downtown)
  { id: "a19", label: "Base case",             asset: "One World Trade Ctr", appraisalYear: 2026, floor: "Floor 68", space: "6800", size: 19500, startDate: "05/01/26", term: 96,  baseRent: 82.00, baseRentStep: { month: 49, rent: 94.00 }, esca: "3% fixed",    ti: 85.00, freeRent: 8,  nerSizeYr: 78.30, dateEntered: "01/28/26", archived: false },
  { id: "a20", label: "Lender scenario",        asset: "One World Trade Ctr", appraisalYear: 2026, floor: "Floor 68", space: "6800", size: 19500, startDate: "05/01/26", term: 96,  baseRent: 80.00, baseRentStep: { month: 49, rent: 92.00 }, esca: "3% fixed",    ti: 82.00, freeRent: 7,  nerSizeYr: 76.20, dateEntered: "02/10/26", archived: false },
  { id: "a21", label: "Stressed scenario",      asset: "One World Trade Ctr", appraisalYear: 2026, floor: "Floor 65", space: "6500", size: 19500, startDate: "08/01/26", term: 72,  baseRent: 75.00, esca: "3% fixed",     ti: 72.00, freeRent: 5,  nerSizeYr: 71.80, dateEntered: "03/10/26", archived: false },

  // Transamerica Pyramid (San Francisco)
  { id: "a22", label: "Base case",             asset: "Transamerica Pyramid", appraisalYear: 2026, floor: "Floor 28", space: "2800", size: 14200, startDate: "07/01/26", term: 84,  baseRent: 96.00, baseRentStep: { month: 37, rent: 110.00 }, esca: "3% fixed",    ti: 90.00, freeRent: 7,  nerSizeYr: 91.80, dateEntered: "03/05/26", archived: false },
  { id: "a23", label: "Lender scenario",        asset: "Transamerica Pyramid", appraisalYear: 2026, floor: "Floor 28", space: "2800", size: 14200, startDate: "07/01/26", term: 84,  baseRent: 92.00, baseRentStep: { month: 37, rent: 105.00 }, esca: "3% fixed",    ti: 86.00, freeRent: 6,  nerSizeYr: 88.10, dateEntered: "03/18/26", archived: false },
  { id: "a24", label: "Stressed scenario",      asset: "Transamerica Pyramid", appraisalYear: 2026, floor: "Floor 25", space: "2500", size: 14200, startDate: "10/01/26", term: 60,  baseRent: 88.00, esca: "CPI capped 3%", ti: 75.00, freeRent: 4,  nerSizeYr: 84.50, dateEntered: "04/02/26", archived: false },

  // 200 Berkeley St (Boston)
  { id: "a25", label: "Base case",             asset: "200 Berkeley St",     appraisalYear: 2026, floor: "Floor 12", space: "1200", size: 10500, startDate: "04/01/26", term: 72,  baseRent: 86.00, baseRentStep: { month: 37, rent: 98.00 }, esca: "3% fixed",    ti: 78.00, freeRent: 6,  nerSizeYr: 82.40, dateEntered: "01/15/26", archived: false },
  { id: "a26", label: "Lender scenario",        asset: "200 Berkeley St",     appraisalYear: 2026, floor: "Floor 12", space: "1200", size: 10500, startDate: "04/01/26", term: 72,  baseRent: 84.00, baseRentStep: { month: 37, rent: 96.00 }, esca: "3% fixed",    ti: 76.00, freeRent: 5,  nerSizeYr: 80.50, dateEntered: "01/28/26", archived: false },
  { id: "a27", label: "Stressed scenario",      asset: "200 Berkeley St",     appraisalYear: 2026, floor: "Floor 10", space: "1000", size: 10500, startDate: "07/01/26", term: 60,  baseRent: 82.00, esca: "3% fixed",     ti: 70.00, freeRent: 4,  nerSizeYr: 78.80, dateEntered: "02/10/26", archived: false },

  // One Peachtree Ctr (Atlanta)
  { id: "a28", label: "Base case",             asset: "One Peachtree Ctr",   appraisalYear: 2026, floor: "Floor 22", space: "2200", size: 12000, startDate: "03/01/26", term: 72,  baseRent: 50.00, baseRentStep: { month: 37, rent: 57.00 }, esca: "3% fixed",    ti: 48.00, freeRent: 5,  nerSizeYr: 47.20, dateEntered: "11/20/25", archived: false },
  { id: "a29", label: "Lender scenario",        asset: "One Peachtree Ctr",   appraisalYear: 2026, floor: "Floor 22", space: "2200", size: 12000, startDate: "03/01/26", term: 72,  baseRent: 48.00, baseRentStep: { month: 37, rent: 55.00 }, esca: "3% fixed",    ti: 46.00, freeRent: 4,  nerSizeYr: 45.50, dateEntered: "12/05/25", archived: false },
  { id: "a30", label: "Stressed scenario",      asset: "One Peachtree Ctr",   appraisalYear: 2026, floor: "Floor 18", space: "1800", size: 12000, startDate: "06/01/26", term: 60,  baseRent: 44.00, esca: "3% fixed",     ti: 40.00, freeRent: 3,  nerSizeYr: 42.10, dateEntered: "12/20/25", archived: false },

  // Two Union Square (Seattle)
  { id: "a31", label: "Base case",             asset: "Two Union Square",    appraisalYear: 2026, floor: "Floor 36", space: "3600", size: 14500, startDate: "05/01/26", term: 84,  baseRent: 62.00, baseRentStep: { month: 37, rent: 71.00 }, esca: "3% fixed",    ti: 58.00, freeRent: 6,  nerSizeYr: 58.80, dateEntered: "01/05/26", archived: false },
  { id: "a32", label: "Lender scenario",        asset: "Two Union Square",    appraisalYear: 2026, floor: "Floor 36", space: "3600", size: 14500, startDate: "05/01/26", term: 84,  baseRent: 60.00, baseRentStep: { month: 37, rent: 69.00 }, esca: "3% fixed",    ti: 56.00, freeRent: 5,  nerSizeYr: 57.00, dateEntered: "01/20/26", archived: false },
  { id: "a33", label: "Stressed scenario",      asset: "Two Union Square",    appraisalYear: 2026, floor: "Floor 32", space: "3200", size: 14500, startDate: "08/01/26", term: 60,  baseRent: 55.00, esca: "3% fixed",     ti: 48.00, freeRent: 4,  nerSizeYr: 52.50, dateEntered: "02/10/26", archived: false },

  // Port Newark DC (Northern New Jersey) and Harbor Square (Fairfield County)
  { id: "a34", label: "Base case", asset: "Port Newark DC", appraisalYear: 2026, floor: "Ground", space: "Bldg 1", size: 412000, startDate: "03/01/27", term: 132, baseRent: 16.75, esca: "3% fixed", ti: 3.50, freeRent: 0, nerSizeYr: 16.20, dateEntered: "02/12/26", archived: false },
  { id: "a35", label: "Lender scenario", asset: "Port Newark DC", appraisalYear: 2026, floor: "Ground", space: "Bldg 1", size: 412000, startDate: "03/01/27", term: 132, baseRent: 16.25, esca: "3% fixed", ti: 3.50, freeRent: 0, nerSizeYr: 15.75, dateEntered: "03/04/26", archived: false },
  { id: "a36", label: "Base case", asset: "Harbor Square", appraisalYear: 2026, floor: "Ground", space: "A2", size: 26500, startDate: "03/01/27", term: 60, baseRent: 16.00, baseRentStep: { month: 37, rent: 17.00 }, esca: "2% fixed", ti: 8.00, freeRent: 2, nerSizeYr: 14.60, dateEntered: "01/22/26", archived: false },
  { id: "a37", label: "Lender scenario", asset: "Harbor Square", appraisalYear: 2026, floor: "Ground", space: "A2", size: 26500, startDate: "03/01/27", term: 60, baseRent: 15.00, esca: "3% fixed", ti: 6.00, freeRent: 1, nerSizeYr: 13.80, dateEntered: "02/20/26", archived: false },
  // Meadowlands LC, Lehigh Commerce, Ontario Terminal and Alliance Flex
  { id: "a38", label: "Base case", asset: "Meadowlands LC", appraisalYear: 2026, floor: "Ground", space: "200", size: 180000, startDate: "09/01/27", term: 84, baseRent: 15.75, esca: "3% fixed", ti: 3.00, freeRent: 0, nerSizeYr: 15.56, dateEntered: "01/20/26", archived: false },
  { id: "a39", label: "Lender scenario", asset: "Meadowlands LC", appraisalYear: 2026, floor: "Ground", space: "300", size: 150000, startDate: "04/01/27", term: 120, baseRent: 15.50, esca: "3% fixed", ti: 6.00, freeRent: 4, nerSizeYr: 14.62, dateEntered: "02/21/26", archived: false },
  { id: "a40", label: "Base case", asset: "Lehigh Commerce", appraisalYear: 2026, floor: "Ground", space: "B2", size: 75000, startDate: "07/01/27", term: 60, baseRent: 9.25, esca: "3% fixed", ti: 2.50, freeRent: 0, nerSizeYr: 8.89, dateEntered: "03/22/26", archived: false },
  { id: "a41", label: "Lender scenario", asset: "Lehigh Commerce", appraisalYear: 2026, floor: "Ground", space: "A3", size: 60000, startDate: "03/01/27", term: 84, baseRent: 9.00, esca: "3% fixed", ti: 4.00, freeRent: 3, nerSizeYr: 8.24, dateEntered: "04/23/26", archived: false },
  { id: "a42", label: "Base case", asset: "Ontario Terminal", appraisalYear: 2026, floor: "Ground", space: "Bldg 1", size: 285000, startDate: "02/01/27", term: 84, baseRent: 14.90, esca: "3% fixed", ti: 3.00, freeRent: 1, nerSizeYr: 14.52, dateEntered: "05/24/26", archived: false },
  { id: "a43", label: "Lender scenario", asset: "Ontario Terminal", appraisalYear: 2026, floor: "Yard", space: "Lot 1", size: 50000, startDate: "04/01/27", term: 60, baseRent: 3.25, esca: "3% fixed", ti: 0.00, freeRent: 0, nerSizeYr: 3.30, dateEntered: "06/25/26", archived: false },
  { id: "a44", label: "Base case", asset: "Alliance Flex", appraisalYear: 2026, floor: "Ground", space: "103", size: 8000, startDate: "02/01/27", term: 60, baseRent: 12.25, esca: "3% fixed", ti: 6.00, freeRent: 2, nerSizeYr: 10.83, dateEntered: "07/26/26", archived: false },
  { id: "a45", label: "Lender scenario", asset: "Alliance Flex", appraisalYear: 2026, floor: "Ground", space: "301", size: 20000, startDate: "08/01/27", term: 60, baseRent: 11.25, esca: "3% fixed", ti: 3.00, freeRent: 1, nerSizeYr: 10.63, dateEntered: "08/27/26", archived: false },

  // Cedar Grove PC, Lakeshore Village, Sunset Plaza and Bayfront Mkt
  { id: "a46", label: "Base case", asset: "Cedar Grove PC", appraisalYear: 2026, floor: "Ground", space: "A5", size: 14000, startDate: "05/01/27", term: 84, baseRent: 22.32, esca: "3% fixed", ti: 22.00, freeRent: 3, nerSizeYr: 18.38, dateEntered: "02/16/26", archived: false },
  { id: "a47", label: "Lender scenario", asset: "Cedar Grove PC", appraisalYear: 2026, floor: "Ground", space: "B5", size: 6200, startDate: "05/01/27", term: 120, baseRent: 22.56, esca: "3% fixed", ti: 22.00, freeRent: 3, nerSizeYr: 19.80, dateEntered: "03/17/26", archived: false },
  { id: "a48", label: "Base case", asset: "Lakeshore Village", appraisalYear: 2026, floor: "Ground", space: "A5", size: 8000, startDate: "05/01/27", term: 84, baseRent: 26.10, esca: "3% fixed", ti: 22.00, freeRent: 3, nerSizeYr: 22.03, dateEntered: "04/18/26", archived: false },
  { id: "a49", label: "Lender scenario", asset: "Lakeshore Village", appraisalYear: 2026, floor: "Ground", space: "B8", size: 2200, startDate: "01/01/27", term: 120, baseRent: 27.00, esca: "3% fixed", ti: 22.00, freeRent: 3, nerSizeYr: 24.12, dateEntered: "05/19/26", archived: false },
  { id: "a50", label: "Base case", asset: "Sunset Plaza", appraisalYear: 2026, floor: "Ground", space: "B5", size: 4200, startDate: "05/01/27", term: 84, baseRent: 57.00, esca: "3% fixed", ti: 22.00, freeRent: 3, nerSizeYr: 51.82, dateEntered: "06/20/26", archived: false },
  { id: "a51", label: "Lender scenario", asset: "Sunset Plaza", appraisalYear: 2026, floor: "Ground", space: "C4", size: 5400, startDate: "03/01/27", term: 120, baseRent: 55.80, esca: "3% fixed", ti: 22.00, freeRent: 3, nerSizeYr: 52.20, dateEntered: "07/21/26", archived: false },
  { id: "a52", label: "Base case", asset: "Bayfront Mkt", appraisalYear: 2026, floor: "Ground", space: "A5", size: 12000, startDate: "05/01/27", term: 84, baseRent: 18.27, esca: "3% fixed", ti: 22.00, freeRent: 3, nerSizeYr: 14.47, dateEntered: "08/22/26", archived: false },
  { id: "a53", label: "Lender scenario", asset: "Bayfront Mkt", appraisalYear: 2026, floor: "Ground", space: "B7", size: 2600, startDate: "01/01/27", term: 120, baseRent: 18.06, esca: "3% fixed", ti: 22.00, freeRent: 3, nerSizeYr: 15.41, dateEntered: "09/23/26", archived: false },
  // Archived
  { id: "a11", label: "2024 initial draft",    asset: "VTS Tower HQ",        appraisalYear: 2024, floor: "Floor 14", space: "1400", size: 12500, startDate: "01/01/24", term: 84,  baseRent: 82.00, esca: "3% fixed",    ti: 75.00, freeRent: 6,  nerSizeYr: 79.10, dateEntered: "08/10/23", archived: true  },
  { id: "a12", label: "2023 base case",        asset: "One Financial Plaza", appraisalYear: 2023, floor: "Floor 8",  space: "800",  size: 7400,  startDate: "01/01/23", term: 60,  baseRent: 70.00, esca: "3% fixed",    ti: 65.00, freeRent: 4,  nerSizeYr: 67.30, dateEntered: "06/05/22", archived: true  },
]

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtRent(n: number) { return `$${n.toFixed(2)}` }
function fmtNer(n: number)  { return `$${n.toFixed(2)}` }
function fmtSize(n: number) { return n.toLocaleString() }

// ── Columns ───────────────────────────────────────────────────────────────────

const Dash = () => <span className="text-muted-foreground/40">Not set</span>

function textHeader(title: string): ColumnDef<Appraisal>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} />
}
function numHeader(title: string): ColumnDef<Appraisal>["header"] {
  return ({ column, table }) => <DataTableColumnHeader column={column} table={table} title={title} className="justify-end" />
}
function NumCell({ children }: { children: React.ReactNode }) {
  return <div className="text-right tabular-nums text-sm text-muted-foreground whitespace-nowrap">{children}</div>
}
function TextCell({ children, strong }: { children: React.ReactNode; strong?: boolean }) {
  return <span className={cn("text-sm whitespace-nowrap", strong ? "text-foreground" : "text-muted-foreground")}>{children}</span>
}

interface AppraisalActions {
  archive: (ids: string[], archived: boolean) => void
  duplicate: (ids: string[]) => void
  edit: (a: Appraisal) => void
  remove: (a: Appraisal) => void
  documents: (a: Appraisal) => void
}
const AppraisalActionsContext = React.createContext<AppraisalActions | null>(null)

function RowMenu({ a, row }: { a: Appraisal; row: Parameters<typeof DataTableRowActions<Appraisal>>[0]["row"] }) {
  const actions = React.useContext(AppraisalActionsContext)
  return (
    <DataTableRowActions row={row} actions={[
      { label: a.archived ? "Unarchive" : "Archive", onClick: () => actions?.archive([a.id], !a.archived) },
      { label: "Edit", onClick: () => actions?.edit(a) },
      { label: "Duplicate", onClick: () => actions?.duplicate([a.id]) },
      { label: "Documents", onClick: () => actions?.documents(a) },
      { label: "Delete", onClick: () => actions?.remove(a) },
    ]} />
  )
}

function DocumentsCell({ a }: { a: Appraisal }) {
  const actions = React.useContext(AppraisalActionsContext)
  const count = docsOf(useAppraisalDocs(), a.id).length
  return (
    <Button variant="ghost" size="sm" aria-label={`Documents for ${a.label || "this appraisal"}`} onClick={() => actions?.documents(a)}>
      <Paperclip />{count === 0 ? "Attach" : `${count} ${count === 1 ? "file" : "files"}`}
    </Button>
  )
}

const COLUMNS: ColumnDef<Appraisal>[] = [
  {
    id: "status",
    accessorFn: a => (a.archived ? "Archived" : "Active"),
    header: textHeader("Status"),
    meta: { label: "Status" },
    enableSorting: false,
    cell: ({ row }) => (
      <Badge variant={row.original.archived ? "neutral" : "success"}>{row.original.archived ? "Archived" : "Active"}</Badge>
    ),
  },
  { accessorKey: "label", header: textHeader("Label"), meta: { label: "Label" }, cell: ({ row }) => <TextCell strong>{row.original.label || <Dash />}</TextCell> },
  { accessorKey: "asset", header: textHeader("Asset"), meta: { label: "Asset" }, cell: ({ row }) => <TextCell>{row.original.asset}</TextCell> },
  { accessorKey: "appraisalYear", header: textHeader("Appraisal year"), meta: { label: "Appraisal year" }, cell: ({ row }) => <TextCell>{row.original.appraisalYear ?? <Dash />}</TextCell> },
  { accessorKey: "floor", header: textHeader("Floor"), meta: { label: "Floor" }, cell: ({ row }) => <TextCell>{row.original.floor}</TextCell> },
  { accessorKey: "space", header: textHeader("Space"), meta: { label: "Space" }, cell: ({ row }) => <TextCell>{row.original.space}</TextCell> },
  { accessorKey: "size", header: numHeader("Size"), meta: { label: "Size" }, cell: ({ row }) => <NumCell>{fmtSize(row.original.size)}</NumCell> },
  { accessorKey: "startDate", header: textHeader("Start date"), meta: { label: "Start date" }, cell: ({ row }) => <TextCell>{row.original.startDate}</TextCell> },
  { accessorKey: "term", header: numHeader("Term (Mo.)"), meta: { label: "Term (Mo.)" }, cell: ({ row }) => <NumCell>{row.original.term}</NumCell> },
  {
    accessorKey: "baseRent",
    header: numHeader("Base rent"),
    meta: { label: "Base rent" },
    cell: ({ row }) => {
      const a = row.original
      return (
        <NumCell>
          <div>{fmtRent(a.baseRent)}</div>
          {a.baseRentStep && <div className="text-xs text-muted-foreground/60">{a.baseRentStep.month} - {a.term}: {fmtRent(a.baseRentStep.rent)}</div>}
        </NumCell>
      )
    },
  },
  { accessorKey: "esca", header: textHeader("ESCA"), meta: { label: "ESCA" }, cell: ({ row }) => <TextCell>{row.original.esca ?? <Dash />}</TextCell> },
  { accessorKey: "ti", header: numHeader("TI"), meta: { label: "TI" }, cell: ({ row }) => <NumCell>{fmtRent(row.original.ti)}</NumCell> },
  { accessorKey: "freeRent", header: numHeader("Free rent (Mo.)"), meta: { label: "Free rent (Mo.)" }, cell: ({ row }) => <NumCell>{row.original.freeRent}</NumCell> },
  { accessorKey: "nerSizeYr", header: numHeader("NER/size/yr"), meta: { label: "NER/size/yr" }, cell: ({ row }) => <NumCell>{fmtNer(row.original.nerSizeYr)}</NumCell> },
  {
    id: "visibility",
    accessorFn: a => a.visibility ?? DEFAULT_APPRAISAL_VISIBILITY,
    header: textHeader("Visibility"),
    meta: { label: "Visibility" },
    cell: ({ row }) => <Badge variant="secondary">{row.original.visibility ?? DEFAULT_APPRAISAL_VISIBILITY}</Badge>,
  },
  {
    id: "documents",
    accessorFn: () => 0,
    header: textHeader("Documents"),
    meta: { label: "Documents" },
    enableSorting: false,
    cell: ({ row }) => <DocumentsCell a={row.original} />,
  },
  { accessorKey: "dateEntered", header: textHeader("Date entered"), meta: { label: "Date entered" }, cell: ({ row }) => <TextCell>{row.original.dateEntered}</TextCell> },
  {
    id: "actions",
    header: () => null,
    enableSorting: false,
    enableHiding: false,
    cell: ({ row }) => {
      const a = row.original
      return (
        <div className="flex items-center justify-end gap-1">
          <AgentBtn entity="Appraisal" label={`${a.label || "Unlabeled"} · ${a.asset} · ${a.floor} · ${a.space} · ${a.size.toLocaleString()} sf · base rent ${fmtRent(a.baseRent)} · NER ${fmtNer(a.nerSizeYr)}/sf/yr`} />
          <RowMenu a={a} row={row} />
        </div>
      )
    },
  },
]

// ── Bulk action bar ───────────────────────────────────────────────────────────

function BulkBar({ table }: { table: TanTable<Appraisal> }) {
  const actions = React.useContext(AppraisalActionsContext)
  const selected = table.getSelectedRowModel().rows.map(r => r.original)
  const count = selected.length
  if (count === 0) return null
  const allArchived = selected.every(a => a.archived)
  const ids = selected.map(a => a.id)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => table.resetRowSelection()}>
        {count} selected<X className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>
      <Button size="sm" variant="outline" onClick={() => { actions?.archive(ids, !allArchived); table.resetRowSelection() }}>{allArchived ? "Unarchive" : "Archive"}</Button>
      <Button size="sm" variant="outline" onClick={() => { actions?.duplicate(ids); table.resetRowSelection() }}>Duplicate</Button>
      <Button size="sm" variant="outline" disabled={count !== 1} onClick={() => actions?.edit(selected[0])}>Edit</Button>
    </div>
  )
}

// ── Filter definitions ────────────────────────────────────────────────────────

const UNIQUE_ASSETS  = Array.from(new Set(APPRAISALS.map(a => a.asset))).sort()
const UNIQUE_FLOORS  = Array.from(new Set(APPRAISALS.map(a => a.floor))).sort()
const UNIQUE_YEARS   = Array.from(new Set(APPRAISALS.map(a => a.appraisalYear).filter(Boolean))).sort() as number[]

const FILTER_DEFS = [
  { key: "_status", label: "Status", options: [{ label: "Active", value: "Active" }, { label: "Archived", value: "Archived" }] },
  { key: "asset",         label: "Asset",          options: UNIQUE_ASSETS.map(v => ({ label: v, value: v })) },
  { key: "floor",         label: "Floor",          options: UNIQUE_FLOORS.map(v => ({ label: v, value: v })) },
  { key: "appraisalYear", label: "Appraisal year", options: UNIQUE_YEARS.map(v => ({ label: String(v), value: String(v) })) },
]

const INITIAL_VISIBILITY = { esca: false, freeRent: false }

// ── Add and edit form ────────────────────────────────────────────────────────

const ESCA_TYPES = ["Percentage", "Bump"]

const fieldsFor = (assets: string[]): RecordField[] => [
  { key: "label", label: "Label", section: "Appraisal", type: "text", span: true },
  { key: "asset", label: "Asset", section: "Appraisal", type: "select", options: assets, required: true },
  { key: "appraisalYear", label: "Appraisal year", section: "Appraisal", type: "number", required: true },
  { key: "floor", label: "Floor", section: "Space", type: "text", required: true },
  { key: "space", label: "Space", section: "Space", type: "text", required: true },
  { key: "size", label: "Size", section: "Space", type: "number", suffix: "sf", required: true, positive: true },
  { key: "startDate", label: "Commencement date", section: "Lease terms", type: "date", required: true },
  { key: "term", label: "Total lease term", section: "Lease terms", type: "number", suffix: "months", required: true, positive: true },
  { key: "baseRent", label: "Base rent", section: "Lease terms", type: "number", suffix: "/sf/yr", required: true, positive: true },
  { key: "escaType", label: "Escalation type", section: "Lease terms", type: "select", options: ESCA_TYPES },
  { key: "escaValue", label: "Escalation", section: "Lease terms", type: "number", suffix: "% or $/sf", hint: "Percentage per year, or a bump in $/sf" },
  { key: "ti", label: "Tenant improvements", section: "Lease terms", type: "number", suffix: "/sf" },
  { key: "freeRent", label: "Free rent", section: "Lease terms", type: "number", suffix: "months" },
  { key: "visibility", label: "Who can see this appraisal", section: "Sharing", type: "select", options: APPRAISAL_VISIBILITY, span: true },
]

const shortDate = (mdy: string) => { const [m, d, y] = mdy.split("/"); return `${m}/${d}/${y.slice(-2)}` }
const longDate = (short: string) => { const [m, d, y] = short.split("/"); return `${m}/${d}/20${y}` }

function valuesOf(a: Appraisal): RecordValues {
  const pct = a.esca?.match(/^([\d.]+)%/)
  const bump = a.esca?.match(/^\$([\d.]+) bump/)
  return {
    label: a.label, asset: a.asset, appraisalYear: a.appraisalYear == null ? "" : String(a.appraisalYear), floor: a.floor, space: a.space,
    size: String(a.size), startDate: longDate(a.startDate), term: String(a.term), baseRent: String(a.baseRent),
    escaType: bump ? "Bump" : pct ? "Percentage" : "", escaValue: bump?.[1] ?? pct?.[1] ?? "", ti: String(a.ti), freeRent: String(a.freeRent), visibility: a.visibility ?? DEFAULT_APPRAISAL_VISIBILITY,
  }
}

/** Net effective rent per sf per year: base rent over the paid months, less the improvement allowance spread over the term. */
function netEffective(baseRent: number, term: number, ti: number, freeRent: number) {
  return Math.round((baseRent * (term - freeRent) / term - ti / (term / 12)) * 100) / 100
}

let createdCount = 0
function toAppraisal(v: RecordValues, id?: string, keep?: Pick<Appraisal, "archived" | "dateEntered">): Appraisal {
  const baseRent = Number(v.baseRent), term = Number(v.term), ti = Number(v.ti || 0), freeRent = Number(v.freeRent || 0)
  const esca = v.escaValue ? (v.escaType === "Bump" ? `$${v.escaValue} bump` : `${v.escaValue}% fixed`) : null
  return {
    id: id ?? `new-appraisal-${++createdCount}`, label: v.label.trim(), asset: v.asset, appraisalYear: Number(v.appraisalYear),
    floor: v.floor.trim(), space: v.space.trim(), size: Number(v.size), startDate: shortDate(v.startDate), term, baseRent, esca, ti, freeRent,
    nerSizeYr: netEffective(baseRent, term, ti, freeRent), dateEntered: keep?.dateEntered ?? shortDate(toMDY(new Date())), archived: keep?.archived ?? false,
    visibility: APPRAISAL_VISIBILITY.includes(v.visibility as AppraisalVisibility) ? (v.visibility as AppraisalVisibility) : DEFAULT_APPRAISAL_VISIBILITY,
  }
}

// ── Main component ────────────────────────────────────────────────────────────

export function AppraisalsPage({ assetFilter }: { assetFilter?: string[] }) {
  const [search, setSearch] = React.useState("")
  const [activeFilters, setActiveFilters] = React.useState<Record<string, string[]>>({ _status: ["Active"] })

  const [added, setAdded] = React.useState<Appraisal[]>([])
  const [edits, setEdits] = React.useState<Record<string, Appraisal>>({})
  const [archivedIds, setArchivedIds] = React.useState<Record<string, boolean>>({})
  const [removed, setRemoved] = React.useState<string[]>([])
  const [form, setForm] = React.useState<{ mode: "add" } | { mode: "edit"; appraisal: Appraisal } | null>(null)
  const [aiOpen, setAiOpen] = React.useState(false)
  const files = useFileQueue()
  const keepOpen = React.useRef(false)
  const [confirmDelete, setConfirmDelete] = React.useState<Appraisal | null>(null)
  const [docsFor, setDocsFor] = React.useState<Appraisal | null>(null)
  const assetNames = React.useMemo(() => Array.from(new Set(APPRAISALS.map(a => a.asset))).sort(), [])
  const fields = React.useMemo(() => fieldsFor(assetNames), [assetNames])
  const formInitial = React.useMemo<RecordValues>(
    () => (form?.mode === "edit" ? valuesOf(form.appraisal) : { escaType: "Percentage", asset: assetFilter?.length === 1 ? assetFilter[0] : "", visibility: DEFAULT_APPRAISAL_VISIBILITY, label: files.current ? files.current.name.replace(/\.[^.]+$/, "") : "" }),
    [form, assetFilter, files.current],
  )
  const all = React.useMemo(
    () => [...added, ...APPRAISALS].filter(a => !removed.includes(a.id)).map(a => {
      const e = edits[a.id] ?? a
      return a.id in archivedIds ? { ...e, archived: archivedIds[a.id] } : e
    }),
    [added, edits, archivedIds, removed],
  )
  const actions = React.useMemo<AppraisalActions>(() => ({
    archive: (ids, archived) => setArchivedIds(prev => ({ ...prev, ...Object.fromEntries(ids.map(id => [id, archived])) })),
    duplicate: ids => setAdded(prev => [
      ...ids.map(id => all.find(a => a.id === id)).filter((a): a is Appraisal => Boolean(a))
        .map(a => ({ ...a, id: `${a.id}-copy-${++createdCount}`, label: `${a.label} (copy)`, archived: false })),
      ...prev,
    ]),
    edit: a => setForm({ mode: "edit", appraisal: a }),
    remove: setConfirmDelete,
    documents: setDocsFor,
  }), [all])

  function onToggle(key: string, value: string) { setActiveFilters(prev => toggleFilterValue(prev, key, value)) }
  function onClear(key: string) { setActiveFilters(prev => clearFilterKey(prev, key)) }
  function onClearAll() { setActiveFilters({}) }

  const filtered = React.useMemo(() => {
    let r = assetFilter?.length ? all.filter(a => assetFilter.includes(a.asset)) : [...all]
    for (const [key, values] of Object.entries(activeFilters)) {
      if (!values.length) continue
      if (key === "_status") { r = r.filter(a => values.includes(a.archived ? "Archived" : "Active")); continue }
      r = r.filter(a => values.includes(String(a[key as keyof Appraisal] ?? "")))
    }
    if (search.trim()) r = r.filter(x => matchesSearch(x, search))
    return r
  }, [all, assetFilter, activeFilters, search])

  const activeAppraisals   = filtered.filter(a => !a.archived)
  const archivedAppraisals = filtered.filter(a => a.archived)
  const avgNer = activeAppraisals.length ? activeAppraisals.reduce((s, a) => s + a.nerSizeYr, 0) / activeAppraisals.length : 0

  const kpis = [
    { label: "Active appraisals",  value: String(activeAppraisals.length) },
    { label: "Archived",           value: String(archivedAppraisals.length) },
    { label: "Total spaces",       value: String(filtered.length) },
    { label: "Avg NER/sf/yr",      value: activeAppraisals.length ? fmtNer(avgNer) : "$–" },
  ]

  return (
    <AppraisalActionsContext.Provider value={actions}>
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
<FilterBar search={search} onSearchChange={setSearch}
          filters={FILTER_DEFS}
          active={activeFilters}
          onToggle={onToggle}
          onClear={onClear}
          onClearAll={onClearAll}
          visibleCount={3}
        />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>
              <Download className="h-3.5 w-3.5" />
              Export
              <ChevronDown />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => window.print()}><FileType2 className="h-3.5 w-3.5" />Download as PDF</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-sm" onClick={() => downloadCsv("appraisals.csv",
                ["Label", "Asset", "Appraisal year", "Floor", "Space", "Size (sf)", "Start date", "Term (months)", "Base rent", "ESCA", "TI", "Free rent (months)", "NER/size/yr", "Date entered", "Status", "Visibility"],
                filtered.map(a => [a.label, a.asset, a.appraisalYear, a.floor, a.space, a.size, a.startDate, a.term, a.baseRent, a.esca, a.ti, a.freeRent, a.nerSizeYr, a.dateEntered, a.archived ? "Archived" : "Active", a.visibility ?? DEFAULT_APPRAISAL_VISIBILITY]))}><FileSpreadsheet className="h-3.5 w-3.5" />Download as Excel</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <AiActionButton label="Appraisals AI" tooltip="Add appraisals with VTS AI" onClick={() => setAiOpen(true)} />
        </div>
      </div>

      <KpiBar kpis={kpis} />

      <DataSourceLabel source="VTS entry" updated={latestUpdate(APPRAISALS.map(a => a.dateEntered))} />

      <div className={cn(cardBase, "min-w-0")}>
        <DataTable
          data={{
            columns: COLUMNS,
            rows: filtered,
            getRowId: a => a.id,
            initialSorting: [{ id: "label", desc: false }],
            pageSize: 10,
            pageSizeOptions: [10, 25, 100],
            emptyMessage: "No appraisals match your filters.",
            features: { globalFilter: false, rowSelection: true, columnFilters: false, columnOrdering: true },
            initialState: { columnVisibility: INITIAL_VISIBILITY },
          }}
          toolbar={table => <BulkBar table={table} />}
        />
      </div>

      <RecordFormDialog
        open={form !== null} onOpenChange={o => { if (o) return; if (keepOpen.current) { keepOpen.current = false; return } setForm(null); files.clear() }} idPrefix="appraisal"
        title={form?.mode === "edit" ? "Edit appraisal" : "Add appraisal"}
        description={files.label ? `${files.label}. Fields marked with an asterisk are required.` : "Appraise a space with its lease terms. Fields marked with an asterisk are required."}
        submitLabel={form?.mode === "edit" ? "Save" : "Add appraisal"} fields={fields} initial={formInitial}
        check={v => { const e: Record<string, string> = {}; if (Number(v.freeRent || 0) >= Number(v.term)) e.freeRent = "Free rent must be shorter than the lease term"; return e }}
        onSave={v => {
          if (form?.mode === "edit") { const a = form.appraisal; setEdits(prev => ({ ...prev, [a.id]: toAppraisal(v, a.id, a) })) }
          else { setAdded(prev => [toAppraisal(v), ...prev]); if (files.advance()) keepOpen.current = true }
        }}
      />
      <AiAddDialog
        open={aiOpen} onOpenChange={setAiOpen} plural="appraisals" singular="appraisal"
        accept=".pdf,.doc,.docx,.xlsx,.xls,.csv" typesLabel="PDF, Word or Excel appraisal documents"
        onFiles={list => { files.start(list); setAiOpen(false); setForm({ mode: "add" }) }}
        onManual={() => { files.clear(); setForm({ mode: "add" }) }}
      />
      <AppraisalDocumentsDialog appraisal={docsFor} onClose={() => setDocsFor(null)} />
      <AlertDialog open={confirmDelete !== null} onOpenChange={o => { if (!o) setConfirmDelete(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this appraisal?</AlertDialogTitle>
            <AlertDialogDescription>{confirmDelete ? `${confirmDelete.label || "Unlabeled"} for ${confirmDelete.asset}, ${confirmDelete.floor}, ${confirmDelete.space} will be removed. Archive it instead to keep it.` : ""}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { if (confirmDelete) setRemoved(prev => [...prev, confirmDelete.id]); setConfirmDelete(null) }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
    </AppraisalActionsContext.Provider>
  )
}
