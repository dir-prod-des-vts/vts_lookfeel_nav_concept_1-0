import { Badge } from "@/components/ui/badge"
import { DataSourceLabel, latestUpdate } from "@/components/data-source-label"
import * as React from "react"
import { type BudgetInputs } from "@/lib/budget-profile-data"
import { cardBase } from "@/lib/utils"
import { matchesSearch } from "@/lib/search"
import { Button } from "@/components/ui/button"
import { AiActionButton } from "@/components/ai-action-button"
import { FilterBar, toggleFilterValue, clearFilterKey } from "@/components/filter-chip"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  ExternalLink, MoreHorizontal, X,
} from "lucide-react"
import { AgentBtn } from "@/components/agent-btn"
import { DataTable, DataTableColumnHeader, type ColumnDef } from "@/components/ui/data-table"
import type { Table as TanTable } from "@tanstack/react-table"

// ── Types ──────────────────────────────────────────────────────────────────────

export interface Budget {
  id: string
  label: string
  asset: string
  budgetYear: number | null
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
  /** Set on budgets created with the add budget form, so the profile shows what was entered. */
  inputs?: BudgetInputs
}

// ── Mock data ─────────────────────────────────────────────────────────────────

export const BUDGETS: Budget[] = [
  // VTS Tower HQ - 2026 budget
  { id: "b01", label: "2026 Budget",        asset: "VTS Tower HQ",         budgetYear: 2026, floor: "Floor 14", space: "1400", size: 12500, startDate: "01/01/26", term: 84,  baseRent: 92.00, baseRentStep: { month: 37, rent: 105.00 }, esca: "3% fixed", ti: 85.00, freeRent: 6,  nerSizeYr: 88.40, dateEntered: "11/15/25", archived: false },
  { id: "b02", label: "2026 Budget",        asset: "VTS Tower HQ",         budgetYear: 2026, floor: "Floor 15", space: "1500", size: 8200,  startDate: "01/01/26", term: 84,  baseRent: 94.00, baseRentStep: { month: 37, rent: 108.00 }, esca: "3% fixed", ti: 85.00, freeRent: 6,  nerSizeYr: 90.10, dateEntered: "11/15/25", archived: false },
  { id: "b03", label: "High-rent scenario", asset: "VTS Tower HQ",         budgetYear: 2026, floor: "Floor 14", space: "1400", size: 12500, startDate: "01/01/26", term: 84,  baseRent: 100.00, baseRentStep: { month: 37, rent: 115.00 }, esca: "3.5% fixed", ti: 90.00, freeRent: 4, nerSizeYr: 96.20, dateEntered: "12/02/25", archived: false },
  { id: "b04", label: "Concession scenario",asset: "VTS Tower HQ",         budgetYear: 2026, floor: "Floor 14", space: "1400", size: 12500, startDate: "04/01/26", term: 120, baseRent: 88.00, baseRentStep: { month: 61, rent: 102.00 }, esca: "CPI capped 3%", ti: 100.00, freeRent: 12, nerSizeYr: 82.50, dateEntered: "12/10/25", archived: false },

  // Salesforce Tower - multi-floor
  { id: "b05", label: "Floors 22–24",       asset: "Salesforce Tower",     budgetYear: 2026, floor: "Floor 22", space: "2200", size: 18600, startDate: "06/01/26", term: 96,  baseRent: 115.00, baseRentStep: { month: 49, rent: 132.00 }, esca: "3% fixed", ti: 95.00, freeRent: 9,  nerSizeYr: 110.30, dateEntered: "01/08/26", archived: false },
  { id: "b06", label: "Floors 22–24",       asset: "Salesforce Tower",     budgetYear: 2026, floor: "Floor 23", space: "2300", size: 18600, startDate: "06/01/26", term: 96,  baseRent: 115.00, baseRentStep: { month: 49, rent: 132.00 }, esca: "3% fixed", ti: 95.00, freeRent: 9,  nerSizeYr: 110.30, dateEntered: "01/08/26", archived: false },
  { id: "b07", label: "Floors 22–24",       asset: "Salesforce Tower",     budgetYear: 2026, floor: "Floor 24", space: "2400", size: 18600, startDate: "06/01/26", term: 96,  baseRent: 118.00, baseRentStep: { month: 49, rent: 135.00 }, esca: "3% fixed", ti: 95.00, freeRent: 9,  nerSizeYr: 113.00, dateEntered: "01/08/26", archived: false },
  { id: "b08", label: "Sublease option",    asset: "Salesforce Tower",     budgetYear: 2026, floor: "Floor 22", space: "2200", size: 9300,  startDate: "09/01/26", term: 60,  baseRent: 98.00,  esca: "Market", ti: 60.00, freeRent: 3,  nerSizeYr: 95.50, dateEntered: "02/14/26", archived: false },

  // One Financial Plaza
  { id: "b09", label: "Tower floors",       asset: "One Financial Plaza",  budgetYear: 2025, floor: "Floor 8",  space: "800",  size: 7400,  startDate: "03/01/25", term: 72,  baseRent: 78.00, baseRentStep: { month: 37, rent: 88.00 }, esca: "3% fixed", ti: 75.00, freeRent: 6,  nerSizeYr: 74.80, dateEntered: "09/20/24", archived: false },
  { id: "b10", label: "Tower floors",       asset: "One Financial Plaza",  budgetYear: 2025, floor: "Floor 9",  space: "900",  size: 7400,  startDate: "03/01/25", term: 72,  baseRent: 78.00, baseRentStep: { month: 37, rent: 88.00 }, esca: "3% fixed", ti: 75.00, freeRent: 6,  nerSizeYr: 74.80, dateEntered: "09/20/24", archived: false },
  { id: "b11", label: "Lower floors",       asset: "One Financial Plaza",  budgetYear: 2025, floor: "Floor 3",  space: "300",  size: 5200,  startDate: "03/01/25", term: 60,  baseRent: 68.00, esca: "CPI capped 3%", ti: 65.00, freeRent: 4,  nerSizeYr: 65.20, dateEntered: "09/20/24", archived: false },

  // Empire State Bldg
  { id: "b12", label: "Full floor",         asset: "Empire State Bldg",    budgetYear: 2026, floor: "Floor 31", space: "3100", size: 21000, startDate: "07/01/26", term: 120, baseRent: 82.00, baseRentStep: { month: 61, rent: 96.00 }, esca: "3.5% fixed", ti: 80.00, freeRent: 10, nerSizeYr: 78.90, dateEntered: "03/01/26", archived: false },
  { id: "b13", label: "Partial floor",      asset: "Empire State Bldg",    budgetYear: 2026, floor: "Floor 31", space: "3101", size: 10500, startDate: "07/01/26", term: 84,  baseRent: 84.00, esca: "3% fixed", ti: 80.00, freeRent: 6,  nerSizeYr: 80.50, dateEntered: "03/15/26", archived: false },

  // Willis Tower (Chicago)
  { id: "b16", label: "Base case",          asset: "Willis Tower",         budgetYear: 2026, floor: "Floor 42", space: "4200", size: 16800, startDate: "04/01/26", term: 84,  baseRent: 65.00, baseRentStep: { month: 37, rent: 75.00 }, esca: "3% fixed",    ti: 55.00, freeRent: 6,  nerSizeYr: 61.40, dateEntered: "01/10/26", archived: false },
  { id: "b17", label: "High-rent scenario", asset: "Willis Tower",         budgetYear: 2026, floor: "Floor 42", space: "4200", size: 16800, startDate: "04/01/26", term: 84,  baseRent: 73.00, baseRentStep: { month: 37, rent: 84.00 }, esca: "3.5% fixed",  ti: 60.00, freeRent: 5,  nerSizeYr: 69.50, dateEntered: "01/24/26", archived: false },
  { id: "b18", label: "Sublease option",    asset: "Willis Tower",         budgetYear: 2026, floor: "Floor 38", space: "3800", size: 8400,  startDate: "07/01/26", term: 60,  baseRent: 58.00, esca: "Market",      ti: 40.00, freeRent: 3,  nerSizeYr: 55.30, dateEntered: "02/05/26", archived: false },

  // 30 Hudson Yards (NYC Hudson Yards)
  { id: "b19", label: "Base case",          asset: "30 Hudson Yards",      budgetYear: 2026, floor: "Floor 55", space: "5500", size: 22000, startDate: "06/01/26", term: 96,  baseRent: 112.00, baseRentStep: { month: 49, rent: 128.00 }, esca: "3% fixed",   ti: 95.00, freeRent: 9,  nerSizeYr: 107.20, dateEntered: "02/18/26", archived: false },
  { id: "b20", label: "High-rent scenario", asset: "30 Hudson Yards",      budgetYear: 2026, floor: "Floor 57", space: "5700", size: 22000, startDate: "06/01/26", term: 120, baseRent: 128.00, baseRentStep: { month: 61, rent: 146.00 }, esca: "3.5% fixed", ti: 110.00, freeRent: 12, nerSizeYr: 122.40, dateEntered: "03/01/26", archived: false },
  { id: "b21", label: "Partial floor",      asset: "30 Hudson Yards",      budgetYear: 2026, floor: "Floor 55", space: "5501", size: 11000, startDate: "09/01/26", term: 84,  baseRent: 118.00, esca: "3% fixed",     ti: 100.00, freeRent: 8,  nerSizeYr: 113.50, dateEntered: "03/15/26", archived: false },

  // One World Trade Ctr (NYC Downtown)
  { id: "b22", label: "Base case",          asset: "One World Trade Ctr",  budgetYear: 2026, floor: "Floor 68", space: "6800", size: 19500, startDate: "05/01/26", term: 96,  baseRent: 82.00, baseRentStep: { month: 49, rent: 94.00 }, esca: "3% fixed",    ti: 85.00, freeRent: 8,  nerSizeYr: 78.30, dateEntered: "01/28/26", archived: false },
  { id: "b23", label: "High-rent scenario", asset: "One World Trade Ctr",  budgetYear: 2026, floor: "Floor 70", space: "7000", size: 19500, startDate: "05/01/26", term: 120, baseRent: 93.00, baseRentStep: { month: 61, rent: 108.00 }, esca: "3.5% fixed", ti: 95.00, freeRent: 10, nerSizeYr: 89.10, dateEntered: "02/12/26", archived: false },
  { id: "b24", label: "Sublease option",    asset: "One World Trade Ctr",  budgetYear: 2026, floor: "Floor 65", space: "6500", size: 9750,  startDate: "08/01/26", term: 60,  baseRent: 75.00, esca: "Market",      ti: 65.00, freeRent: 4,  nerSizeYr: 72.20, dateEntered: "03/10/26", archived: false },

  // Transamerica Pyramid (San Francisco)
  { id: "b25", label: "Base case",          asset: "Transamerica Pyramid",  budgetYear: 2026, floor: "Floor 28", space: "2800", size: 14200, startDate: "07/01/26", term: 84,  baseRent: 96.00, baseRentStep: { month: 37, rent: 110.00 }, esca: "3% fixed",    ti: 90.00, freeRent: 7,  nerSizeYr: 91.80, dateEntered: "03/05/26", archived: false },
  { id: "b26", label: "High-rent scenario", asset: "Transamerica Pyramid",  budgetYear: 2026, floor: "Floor 30", space: "3000", size: 14200, startDate: "07/01/26", term: 96,  baseRent: 108.00, baseRentStep: { month: 49, rent: 124.00 }, esca: "3.5% fixed", ti: 100.00, freeRent: 9,  nerSizeYr: 103.50, dateEntered: "03/20/26", archived: false },
  { id: "b27", label: "Short-term option",  asset: "Transamerica Pyramid",  budgetYear: 2026, floor: "Floor 26", space: "2600", size: 7100,  startDate: "10/01/26", term: 48,  baseRent: 88.00, esca: "CPI capped 3%", ti: 70.00, freeRent: 4,  nerSizeYr: 85.20, dateEntered: "04/02/26", archived: false },

  // 200 Berkeley St (Boston)
  { id: "b28", label: "Base case",          asset: "200 Berkeley St",      budgetYear: 2026, floor: "Floor 12", space: "1200", size: 10500, startDate: "04/01/26", term: 72,  baseRent: 86.00, baseRentStep: { month: 37, rent: 98.00 }, esca: "3% fixed",    ti: 78.00, freeRent: 6,  nerSizeYr: 82.40, dateEntered: "01/15/26", archived: false },
  { id: "b29", label: "High-rent scenario", asset: "200 Berkeley St",      budgetYear: 2026, floor: "Floor 14", space: "1400", size: 10500, startDate: "04/01/26", term: 84,  baseRent: 96.00, baseRentStep: { month: 37, rent: 110.00 }, esca: "3.5% fixed", ti: 88.00, freeRent: 7,  nerSizeYr: 91.90, dateEntered: "02/01/26", archived: false },

  // One Peachtree Ctr (Atlanta)
  { id: "b30", label: "Base case",          asset: "One Peachtree Ctr",    budgetYear: 2026, floor: "Floor 22", space: "2200", size: 12000, startDate: "03/01/26", term: 72,  baseRent: 50.00, baseRentStep: { month: 37, rent: 57.00 }, esca: "3% fixed",    ti: 48.00, freeRent: 5,  nerSizeYr: 47.20, dateEntered: "11/20/25", archived: false },
  { id: "b31", label: "High-rent scenario", asset: "One Peachtree Ctr",    budgetYear: 2026, floor: "Floor 24", space: "2400", size: 12000, startDate: "03/01/26", term: 84,  baseRent: 56.00, baseRentStep: { month: 37, rent: 64.00 }, esca: "3.5% fixed", ti: 55.00, freeRent: 6,  nerSizeYr: 52.80, dateEntered: "12/05/25", archived: false },
  { id: "b32", label: "Sublease option",    asset: "One Peachtree Ctr",    budgetYear: 2026, floor: "Floor 18", space: "1800", size: 6000,  startDate: "06/01/26", term: 48,  baseRent: 44.00, esca: "Market",      ti: 35.00, freeRent: 3,  nerSizeYr: 42.10, dateEntered: "12/20/25", archived: false },

  // Two Union Square (Seattle)
  { id: "b33", label: "Base case",          asset: "Two Union Square",     budgetYear: 2026, floor: "Floor 36", space: "3600", size: 14500, startDate: "05/01/26", term: 84,  baseRent: 62.00, baseRentStep: { month: 37, rent: 71.00 }, esca: "3% fixed",    ti: 58.00, freeRent: 6,  nerSizeYr: 58.80, dateEntered: "01/05/26", archived: false },
  { id: "b34", label: "High-rent scenario", asset: "Two Union Square",     budgetYear: 2026, floor: "Floor 38", space: "3800", size: 14500, startDate: "05/01/26", term: 96,  baseRent: 70.00, baseRentStep: { month: 49, rent: 80.00 }, esca: "3.5% fixed", ti: 65.00, freeRent: 7,  nerSizeYr: 66.80, dateEntered: "01/22/26", archived: false },
  { id: "b35", label: "Partial floor",      asset: "Two Union Square",     budgetYear: 2026, floor: "Floor 34", space: "3400", size: 7250,  startDate: "08/01/26", term: 60,  baseRent: 55.00, esca: "CPI capped 3%", ti: 48.00, freeRent: 4,  nerSizeYr: 52.50, dateEntered: "02/10/26", archived: false },

  // Port Newark DC (Northern New Jersey) and Harbor Square (Fairfield County)
  { id: "b37", label: "Base case", asset: "Port Newark DC", budgetYear: 2026, floor: "Ground", space: "Bldg 1", size: 412000, startDate: "03/01/27", term: 132, baseRent: 16.75, esca: "3% fixed", ti: 3.50, freeRent: 0, nerSizeYr: 16.20, dateEntered: "02/12/26", archived: false },
  { id: "b38", label: "Expansion pad", asset: "Port Newark DC", budgetYear: 2026, floor: "Ground", space: "Expansion pad", size: 96000, startDate: "01/01/27", term: 120, baseRent: 17.25, esca: "3% fixed", ti: 12.00, freeRent: 3, nerSizeYr: 16.70, dateEntered: "03/04/26", archived: false },
  { id: "b39", label: "Base case", asset: "Harbor Square", budgetYear: 2026, floor: "Ground", space: "A2", size: 26500, startDate: "03/01/27", term: 60, baseRent: 16.00, baseRentStep: { month: 37, rent: 17.00 }, esca: "2% fixed", ti: 8.00, freeRent: 2, nerSizeYr: 14.60, dateEntered: "01/22/26", archived: false },
  { id: "b40", label: "In-line shop", asset: "Harbor Square", budgetYear: 2026, floor: "Ground", space: "C5", size: 2400, startDate: "01/01/27", term: 84, baseRent: 40.00, esca: "3% fixed", ti: 35.00, freeRent: 3, nerSizeYr: 35.80, dateEntered: "02/20/26", archived: false },
  // Meadowlands LC, Lehigh Commerce, Ontario Terminal and Alliance Flex
  { id: "b41", label: "Base case", asset: "Meadowlands LC", budgetYear: 2026, floor: "Ground", space: "200", size: 180000, startDate: "09/01/27", term: 84, baseRent: 15.75, esca: "3% fixed", ti: 3.00, freeRent: 0, nerSizeYr: 15.56, dateEntered: "01/10/26", archived: false },
  { id: "b42", label: "Suite 300 lease-up", asset: "Meadowlands LC", budgetYear: 2026, floor: "Ground", space: "300", size: 150000, startDate: "04/01/27", term: 120, baseRent: 16.00, esca: "3% fixed", ti: 6.00, freeRent: 4, nerSizeYr: 15.11, dateEntered: "02/11/26", archived: false },
  { id: "b43", label: "Base case", asset: "Lehigh Commerce", budgetYear: 2026, floor: "Ground", space: "B2", size: 75000, startDate: "07/01/27", term: 60, baseRent: 9.25, esca: "3% fixed", ti: 2.50, freeRent: 0, nerSizeYr: 8.89, dateEntered: "03/12/26", archived: false },
  { id: "b44", label: "Suite A3 lease-up", asset: "Lehigh Commerce", budgetYear: 2026, floor: "Ground", space: "A3", size: 60000, startDate: "03/01/27", term: 84, baseRent: 9.50, esca: "3% fixed", ti: 4.00, freeRent: 3, nerSizeYr: 8.73, dateEntered: "04/13/26", archived: false },
  { id: "b45", label: "Base case", asset: "Ontario Terminal", budgetYear: 2026, floor: "Ground", space: "Bldg 1", size: 285000, startDate: "02/01/27", term: 84, baseRent: 14.90, esca: "3% fixed", ti: 3.00, freeRent: 1, nerSizeYr: 14.52, dateEntered: "05/14/26", archived: false },
  { id: "b46", label: "Lot 1 expansion", asset: "Ontario Terminal", budgetYear: 2026, floor: "Yard", space: "Lot 1", size: 50000, startDate: "04/01/27", term: 60, baseRent: 3.75, esca: "3% fixed", ti: 0.00, freeRent: 0, nerSizeYr: 3.81, dateEntered: "06/15/26", archived: false },
  { id: "b47", label: "Suite 103 lease-up", asset: "Alliance Flex", budgetYear: 2026, floor: "Ground", space: "103", size: 8000, startDate: "02/01/27", term: 60, baseRent: 12.25, esca: "3% fixed", ti: 6.00, freeRent: 2, nerSizeYr: 10.83, dateEntered: "07/16/26", archived: false },
  { id: "b48", label: "Carrier renewal", asset: "Alliance Flex", budgetYear: 2026, floor: "Ground", space: "301", size: 20000, startDate: "08/01/27", term: 60, baseRent: 11.75, esca: "3% fixed", ti: 3.00, freeRent: 1, nerSizeYr: 11.13, dateEntered: "08/17/26", archived: false },

  // Cedar Grove PC, Lakeshore Village, Sunset Plaza and Bayfront Mkt
  { id: "b49", label: "Base case", asset: "Cedar Grove PC", budgetYear: 2026, floor: "Ground", space: "A5", size: 14000, startDate: "05/01/27", term: 84, baseRent: 22.80, esca: "3% fixed", ti: 34.00, freeRent: 3, nerSizeYr: 17.13, dateEntered: "05/14/26", archived: false },
  { id: "b50", label: "B5 lease-up", asset: "Cedar Grove PC", budgetYear: 2026, floor: "Ground", space: "B5", size: 6200, startDate: "02/01/27", term: 120, baseRent: 22.08, esca: "3% fixed", ti: 39.00, freeRent: 3, nerSizeYr: 17.63, dateEntered: "06/15/26", archived: false },
  { id: "b51", label: "Renewal", asset: "Cedar Grove PC", budgetYear: 2026, floor: "Ground", space: "A2", size: 32000, startDate: "09/01/28", term: 60, baseRent: 17.00, esca: "3% fixed", ti: 8.00, freeRent: 2, nerSizeYr: 14.83, dateEntered: "07/16/26", archived: false },
  { id: "b52", label: "Base case", asset: "Lakeshore Village", budgetYear: 2026, floor: "Ground", space: "A5", size: 8000, startDate: "05/01/27", term: 84, baseRent: 28.80, esca: "3% fixed", ti: 42.00, freeRent: 3, nerSizeYr: 21.77, dateEntered: "08/17/26", archived: false },
  { id: "b53", label: "B8 lease-up", asset: "Lakeshore Village", budgetYear: 2026, floor: "Ground", space: "B8", size: 2200, startDate: "03/01/27", term: 120, baseRent: 29.70, esca: "3% fixed", ti: 35.00, freeRent: 3, nerSizeYr: 25.46, dateEntered: "09/18/26", archived: false },
  { id: "b54", label: "Renewal", asset: "Lakeshore Village", budgetYear: 2026, floor: "Ground", space: "A2", size: 22000, startDate: "04/01/29", term: 60, baseRent: 14.00, esca: "3% fixed", ti: 8.00, freeRent: 2, nerSizeYr: 11.93, dateEntered: "01/19/26", archived: false },
  { id: "b55", label: "Base case", asset: "Sunset Plaza", budgetYear: 2026, floor: "Ground", space: "B5", size: 4200, startDate: "02/01/27", term: 84, baseRent: 60.60, esca: "3% fixed", ti: 31.00, freeRent: 3, nerSizeYr: 54.01, dateEntered: "02/20/26", archived: false },
  { id: "b56", label: "C4 lease-up", asset: "Sunset Plaza", budgetYear: 2026, floor: "Ground", space: "C4", size: 5400, startDate: "03/01/27", term: 120, baseRent: 58.80, esca: "3% fixed", ti: 37.00, freeRent: 3, nerSizeYr: 53.63, dateEntered: "03/21/26", archived: false },
  { id: "b57", label: "Renewal", asset: "Sunset Plaza", budgetYear: 2026, floor: "Ground", space: "A3", size: 8000, startDate: "05/01/28", term: 60, baseRent: 62.00, esca: "3% fixed", ti: 8.00, freeRent: 2, nerSizeYr: 58.33, dateEntered: "04/22/26", archived: false },
  { id: "b58", label: "Base case", asset: "Bayfront Mkt", budgetYear: 2026, floor: "Ground", space: "A5", size: 12000, startDate: "05/01/27", term: 84, baseRent: 18.90, esca: "3% fixed", ti: 20.00, freeRent: 3, nerSizeYr: 15.37, dateEntered: "05/23/26", archived: false },
  { id: "b59", label: "B7 lease-up", asset: "Bayfront Mkt", budgetYear: 2026, floor: "Ground", space: "B7", size: 2600, startDate: "04/01/27", term: 120, baseRent: 19.95, esca: "3% fixed", ti: 20.00, freeRent: 3, nerSizeYr: 17.45, dateEntered: "06/24/26", archived: false },
  { id: "b60", label: "Renewal", asset: "Bayfront Mkt", budgetYear: 2026, floor: "Ground", space: "A2", size: 28000, startDate: "08/01/28", term: 60, baseRent: 12.50, esca: "3% fixed", ti: 8.00, freeRent: 2, nerSizeYr: 10.48, dateEntered: "07/10/26", archived: false },
  // Archived
  { id: "b14", label: "2024 initial draft", asset: "VTS Tower HQ",         budgetYear: 2024, floor: "Floor 14", space: "1400", size: 12500, startDate: "01/01/24", term: 84,  baseRent: 82.00, esca: "3% fixed", ti: 75.00, freeRent: 6,  nerSizeYr: 79.10, dateEntered: "08/10/23", archived: true  },
  { id: "b15", label: "2023 base case",     asset: "One Financial Plaza",  budgetYear: 2023, floor: "Floor 8",  space: "800",  size: 7400,  startDate: "01/01/23", term: 60,  baseRent: 70.00, esca: "3% fixed", ti: 65.00, freeRent: 4,  nerSizeYr: 67.30, dateEntered: "06/05/22", archived: true  },
  { id: "b36", label: "2024 base case",     asset: "Willis Tower",         budgetYear: 2024, floor: "Floor 40", space: "4000", size: 16800, startDate: "01/01/24", term: 72,  baseRent: 58.00, esca: "3% fixed", ti: 50.00, freeRent: 5,  nerSizeYr: 54.90, dateEntered: "07/15/23", archived: true  },
]

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtRent(n: number) { return `$${n.toFixed(2)}` }
function fmtNer(n: number)  { return `$${n.toFixed(2)}` }
function fmtSize(n: number) { return n.toLocaleString() }
/** MM/DD/YY to a sortable YYMMDD string. */
function dateKey(s: string) { return s ? `${s.slice(6, 8)}${s.slice(0, 2)}${s.slice(3, 5)}` : "" }

const Dash = () => <span className="text-muted-foreground/40">{"-"}</span>
const Muted = ({ children }: { children: React.ReactNode }) => <span className="text-muted-foreground">{children}</span>
const Num = ({ children }: { children: React.ReactNode }) => (
  <span className="block text-right tabular-nums text-muted-foreground">{children}</span>
)

// ── Columns ───────────────────────────────────────────────────────────────────

/** Column widths in px, sized to each header and its longest value. */
const COLUMN_WIDTHS: Record<string, number> = {
  status: 96, label: 176, asset: 176, budgetYear: 128, floor: 96, space: 136, size: 96, startDate: 120,
  term: 120, baseRent: 152, esca: 144, ti: 88, freeRent: 152, nerSizeYr: 136, dateEntered: 128,
}

/** Builds one column. Only label, asset, floor and space take part in the search box, as before. */
function col(
  id: string,
  label: string,
  accessor: (b: Budget) => string | number,
  cell: (b: Budget) => React.ReactNode,
  opts: { right?: boolean; search?: boolean } = {},
): ColumnDef<Budget> {
  return {
    id,
    accessorFn: accessor,
    header: ({ column, table }) => (
      <DataTableColumnHeader column={column} table={table} title={label} className={opts.right ? "justify-end" : undefined} />
    ),
    cell: ({ row }) => cell(row.original),
    enableGlobalFilter: opts.search ?? false,
    size: COLUMN_WIDTHS[id],
    meta: { label },
  }
}

const COLUMNS: ColumnDef<Budget>[] = [
  col("status", "Status", b => (b.archived ? "Archived" : "Active"), b => (
    <Badge variant={b.archived ? "neutral" : "success"}>{b.archived ? "Archived" : "Active"}</Badge>
  )),
  col("label", "Label", b => b.label.toLowerCase(), b => b.label ? <span className="text-foreground">{b.label}</span> : <Dash />, { search: true }),
  col("asset", "Asset", b => b.asset.toLowerCase(), b => <Muted>{b.asset}</Muted>, { search: true }),
  col("budgetYear", "Budget year", b => b.budgetYear ?? 0, b => b.budgetYear != null ? <Muted>{b.budgetYear}</Muted> : <Dash />),
  col("floor", "Floor", b => b.floor, b => <Muted>{b.floor}</Muted>, { search: true }),
  col("space", "Space", b => b.space, b => <Muted>{b.space}</Muted>, { search: true }),
  col("size", "Size", b => b.size, b => <Num>{fmtSize(b.size)}</Num>, { right: true }),
  col("startDate", "Start date", b => dateKey(b.startDate), b => <Muted>{b.startDate}</Muted>),
  col("term", "Term (Mo.)", b => b.term, b => <Num>{b.term}</Num>, { right: true }),
  col("baseRent", "Base rent", b => b.baseRent, b => (
    <Num>
      <span className="block">{fmtRent(b.baseRent)}</span>
      {b.baseRentStep && <span className="block text-xs text-muted-foreground/60">{b.baseRentStep.month} - {b.term}: {fmtRent(b.baseRentStep.rent)}</span>}
    </Num>
  ), { right: true }),
  col("esca", "ESCA", b => b.esca ?? "", b => b.esca ? <Muted>{b.esca}</Muted> : <Dash />),
  col("ti", "TI", b => b.ti, b => <Num>{fmtRent(b.ti)}</Num>, { right: true }),
  col("freeRent", "Free rent (Mo.)", b => b.freeRent, b => <Num>{b.freeRent}</Num>, { right: true }),
  col("nerSizeYr", "NER/size/yr", b => b.nerSizeYr, b => <Num>{fmtNer(b.nerSizeYr)}</Num>, { right: true }),
  col("dateEntered", "Date entered", b => dateKey(b.dateEntered), b => <Muted>{b.dateEntered}</Muted>),
  {
    id: "actions",
    header: () => null,
    enableSorting: false,
    enableHiding: false,
    enableGlobalFilter: false,
    size: 80,
    cell: ({ row }) => {
      const b = row.original
      return (
        <div className="flex items-center justify-end gap-1">
          <AgentBtn entity="Budget" label={`${b.label || "Unlabeled"} · ${b.asset} · ${b.floor} · ${b.space} · ${b.size.toLocaleString()} sf · base rent ${fmtRent(b.baseRent)} · NER ${fmtNer(b.nerSizeYr)}/sf/yr`} />
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-7 text-muted-foreground hover:text-foreground" aria-label={`Actions for ${b.label || "budget"}`} />}>
              <MoreHorizontal className="h-3.5 w-3.5" />
            </DropdownMenuTrigger>
            <RowMenuItems b={b} />
          </DropdownMenu>
        </div>
      )
    },
  },
]

/** Columns that start hidden, as before. */
const INITIAL_VISIBILITY = { esca: false, freeRent: false }

// ── Row and bulk actions ──────────────────────────────────────────────────────

interface BudgetActions {
  archive: (ids: string[], archived: boolean) => void
  duplicate: (ids: string[]) => void
  edit: (b: Budget) => void
}
const BudgetActionsContext = React.createContext<BudgetActions | null>(null)

function RowMenuItems({ b }: { b: Budget }) {
  const actions = React.useContext(BudgetActionsContext)
  return (
    <DropdownMenuContent align="end" className="w-36">
      <DropdownMenuItem onClick={() => actions?.archive([b.id], !b.archived)}>{b.archived ? "Unarchive" : "Archive"}</DropdownMenuItem>
      <DropdownMenuItem onClick={() => actions?.edit(b)}>Edit</DropdownMenuItem>
      <DropdownMenuItem onClick={() => actions?.duplicate([b.id])}>Duplicate</DropdownMenuItem>
    </DropdownMenuContent>
  )
}

// ── Bulk action bar ───────────────────────────────────────────────────────────

function BulkBar({ table }: { table: TanTable<Budget> }) {
  const actions = React.useContext(BudgetActionsContext)
  const selected = table.getSelectedRowModel().rows.map(r => r.original)
  const count = selected.length
  if (count === 0) return null
  const allArchived = selected.every(b => b.archived)
  const ids = selected.map(b => b.id)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => table.resetRowSelection()}>
        {count} selected<X className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>
      <Button variant="outline" size="sm" onClick={() => { actions?.archive(ids, !allArchived); table.resetRowSelection() }}>{allArchived ? "Unarchive" : "Archive"}</Button>
      <Button variant="outline" size="sm" onClick={() => { actions?.duplicate(ids); table.resetRowSelection() }}>Duplicate</Button>
      <Button variant="outline" size="sm" disabled={count !== 1} onClick={() => actions?.edit(selected[0])}>Edit</Button>
    </div>
  )
}

// ── Filter definitions ────────────────────────────────────────────────────────

const UNIQUE_ASSETS     = Array.from(new Set(BUDGETS.map(b => b.asset))).sort()
const UNIQUE_FLOORS     = Array.from(new Set(BUDGETS.map(b => b.floor))).sort()
const UNIQUE_YEARS      = Array.from(new Set(BUDGETS.map(b => b.budgetYear).filter(Boolean))).sort() as number[]

const FILTER_DEFS = [
  { key: "_status", label: "Status", options: [{ label: "Active", value: "Active" }, { label: "Archived", value: "Archived" }] },
  { key: "asset",      label: "Asset",       options: UNIQUE_ASSETS.map(v => ({ label: v, value: v })) },
  { key: "floor",      label: "Floor",       options: UNIQUE_FLOORS.map(v => ({ label: v, value: v })) },
  { key: "budgetYear", label: "Budget year", options: UNIQUE_YEARS.map(v => ({ label: String(v), value: String(v) })) },
]

// ── Main component ────────────────────────────────────────────────────────────

export function BudgetsPage({ assetFilter, onBudgetClick, onBudgetsAi, extraBudgets = [], overrides }: {
  assetFilter?: string[]
  onBudgetClick?: (b: Budget) => void
  /** Opens the add budget form with the Budgets AI welcome step on top. */
  onBudgetsAi?: () => void
  /** Budgets added this session, shown first. */
  extraBudgets?: Budget[]
  /** Edited versions of list budgets, by id. */
  overrides?: Record<string, Budget>
}) {
  const [archivedIds, setArchivedIds] = React.useState<Record<string, boolean>>({})
  const [copies, setCopies] = React.useState<Budget[]>([])
  const baseBudgets = React.useMemo(() => [...extraBudgets, ...BUDGETS.map(b => overrides?.[b.id] ?? b)], [extraBudgets, overrides])
  const allBudgets = React.useMemo(
    () => [...copies, ...baseBudgets].map(b => (b.id in archivedIds ? { ...b, archived: archivedIds[b.id] } : b)),
    [copies, baseBudgets, archivedIds],
  )
  const actions = React.useMemo<BudgetActions>(() => ({
    archive: (ids, archived) => setArchivedIds(prev => ({ ...prev, ...Object.fromEntries(ids.map(id => [id, archived])) })),
    duplicate: ids => setCopies(prev => [
      ...ids.map(id => {
        const src = [...prev, ...baseBudgets].find(b => b.id === id)
        return src ? { ...src, id: `${id}-copy-${prev.length + 1}-${Math.random().toString(36).slice(2, 6)}`, label: `${src.label} (copy)`, archived: false } : null
      }).filter((b): b is Budget => b !== null),
      ...prev,
    ]),
    edit: b => onBudgetClick?.(b),
  }), [baseBudgets, onBudgetClick])
  const [search, setSearch] = React.useState("")
  const [activeFilters, setActiveFilters] = React.useState<Record<string, string[]>>({ _status: ["Active"] })

  function onToggle(key: string, value: string) { setActiveFilters(prev => toggleFilterValue(prev, key, value)) }
  function onClear(key: string) { setActiveFilters(prev => clearFilterKey(prev, key)) }
  function onClearAll() { setActiveFilters({}) }

  const filtered = React.useMemo(() => {
    let r = assetFilter?.length ? allBudgets.filter(b => assetFilter.includes(b.asset)) : [...allBudgets]
    for (const [key, values] of Object.entries(activeFilters)) {
      if (!values.length) continue
      if (key === "_status") { r = r.filter(b => values.includes(b.archived ? "Archived" : "Active")); continue }
      r = r.filter(b => values.includes(String(b[key as keyof Budget] ?? "")))
    }
    if (search.trim()) r = r.filter(x => matchesSearch(x, search))
    return r
  }, [allBudgets, assetFilter, activeFilters, search])


  return (
    <BudgetActionsContext.Provider value={actions}>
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
          <Button variant="outline" render={<a href="about:blank" target="_blank" rel="noreferrer" />} nativeButton={false}>
            Market rents
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
          <AiActionButton label="Budgets AI" tooltip="Add budgets with VTS AI" onClick={() => onBudgetsAi?.()} />
        </div>
      </div>

      <DataSourceLabel source="VTS entry" updated={latestUpdate(baseBudgets.map(b => b.dateEntered))} />

      <div className={cardBase}>
        <DataTable
          data={{
            columns: COLUMNS,
            rows: filtered,
            getRowId: b => b.id,
            initialSorting: [{ id: "label", desc: false }],
            initialState: { columnVisibility: INITIAL_VISIBILITY, columnPinning: { left: ["status", "label"], right: [] } },
            pageSize: 10,
            pageSizeOptions: [10, 25, 100],
            emptyMessage: "No budgets match your filters.",
            features: { columnResizing: true, globalFilter: false, rowSelection: true, columnOrdering: true, columnFilters: false },
          }}
          onRowClick={onBudgetClick}
          isRowClickable={() => Boolean(onBudgetClick)}
          getRowLabel={b => `Open ${b.label} for ${b.asset}, ${b.floor}`}
          toolbar={table => <BulkBar table={table} />}
        />
      </div>
    </div>
    </BudgetActionsContext.Provider>
  )
}
