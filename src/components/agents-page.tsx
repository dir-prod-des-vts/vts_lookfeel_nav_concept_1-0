import * as React from "react"
import { cn } from "@/lib/utils"
import {
  CheckCircle2, Loader2, Clock, Copy, Check,
  Lock, Zap, Activity, ArrowLeft, LayoutGrid, List, X, ChevronDown,
  Database, SlidersHorizontal, ChevronRight, HeartPulse, CalendarCheck,
  FileText, BarChart2, ClipboardCheck,
  BrainCircuit, Scale, GitMerge, FileCheck2, Building2, DatabaseZap, PenLine,
  Inbox, Truck, SmilePlus, FileWarning, TrendingUp, Wrench, UserCheck, Leaf,
  BookOpen, BadgeCheck, Radio, Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible"
import { AiControlsPanel } from "@/components/ai-controls-panel"
import { ForwardedEmailDialog } from "@/components/forwarded-email-dialog"
import { agentIsOn, takeAgentsTabRequest, useAiControls } from "@/lib/ai-controls"
import { FilterBar, toggleFilterValue, clearFilterKey, type FilterDef } from "@/components/filter-chip"

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AgentDef {
  id: string
  name: string
  tagline: string
  description: string
  impact: string
  category: string
  capabilities: string[]
  icon: React.ElementType
  available: boolean
  active?: boolean
}

interface AgentRun {
  id: string
  title: string
  asset: string
  dealId?: string
  status: "complete" | "running" | "pending"
  agentId: string
  category: string
  time: string
  summary?: string
  output?: string
  actionLabel?: string
  actionKind?: "confirm" | "review" | "dismiss" | "approve"
}

// ─── Data ─────────────────────────────────────────────────────────────────────

export const AGENTS: AgentDef[] = [
  {
    id: "deal-momentum",
    name: "Deal Monitor",
    tagline: "Each week, the deals that need a push and why",
    description:
      "Each week, on the day they choose, each leasing lead gets a short list of live deals that have sat in their stage longer than 3 in 4 similar deals (same stage and size). Each flag says why it is stuck and comes with a drafted comment. The lead posts, edits, snoozes or rejects each one. Deal Monitor reads and drafts only. It never changes a deal.",
    impact:
      "Leads walk into the pipeline meeting with a short, reasoned list instead of rebuilding the same view. Comparing with similar deals cuts a 30-day idle alert from 75 flags a week to 8, and finds live deals about 7 times as often.",
    category: "Cross-Cutting",
    capabilities: [
      "Stall Watch: flag live deals idle 14 to 180 days that sit longer in stage than 3 in 4 similar deals",
      "Reason on every flag: stage, days in stage, the peer number, days idle and last activity",
      "Drafted follow-up: one comment per deal, mentioning the deal lead, for the lead to post",
      "Pipeline Drift: one headline when cycle time or stage aging moves outside its normal range",
    ],
    icon: Activity,
    available: true,
    active: true,
  },
  {
    id: "deal-capture",
    name: "Deal Capture",
    tagline: "Draft deals and updates from the work already happening",
    description:
      "Parse calls, emails, texts, calendars, TIMs, and documents to draft new deals, requirements, tour logs and stage changes. Each one waits for you to confirm before it reaches a deal. Planned for a later wave, once an email connector clears security review.",
    impact:
      "Less admin overhead, a more accurate pipeline, and deal records that reflect reality without anyone having to enter data manually.",
    category: "Cross-Cutting",
    capabilities: [
      "Detect new deals from inbound emails, calls, and calendar events",
      "Capture tenant requirements from conversations and documents",
      "Suggest tour logs and stage changes for you to confirm",
      "Parse TIMs, LOIs, and lease documents to keep records current",
    ],
    icon: Database,
    available: true,
    active: true,
  },
  {
    id: "deal-health",
    name: "Deal Hygiene",
    tagline: "Keep the pipeline true: dead, duplicate and out-of-date deals",
    description:
      "Every week, before the pipeline review, each deal owner gets one Clean-up list: deals idle 180+ days, likely duplicates, and leases past expiry still marked active. Each item has a reason and a suggested fix. The owner keeps, closes or merges each one, through the deal mass edit they already use. Deal Hygiene never changes a deal on its own.",
    impact:
      "Dead deals stop burying live ones. 98.1% of deals idle 180+ days were still dead or untouched six months later, so clearing them shortens every list built on top.",
    category: "Cross-Cutting",
    capabilities: [
      "Stale deals: list deals in an active stage with no user activity for 180+ days",
      "Close in bulk: open the deal mass edit with the chosen deals and a dead stage prefilled",
      "Duplicates: propose likely pairs to review side by side, keep one and close the other",
      "Expired leases: list leases past expiration still marked active",
    ],
    icon: HeartPulse,
    available: true,
    active: true,
  },
  {
    id: "doc-drafting",
    name: "Doc Drafting",
    tagline: "Draft, revise, and finalize leasing documents from deal context",
    description:
      "Generate LOIs, lease amendments, options notices, and first draft leases directly from proposal terms and VTS deal records. Export to Word, Google Docs, or send as email attachments.",
    impact:
      "Faster document turnaround, fewer drafting errors, and leasing documents that stay in sync with deal terms throughout negotiation.",
    category: "Cross-Cutting",
    capabilities: [
      "Draft LOIs from proposal terms with policy flags pre-annotated",
      "Generate lease amendments that carry forward defined terms from the executed lease",
      "Create options and rights notices with correct delivery requirements",
      "Export to Word, PDF, Google Docs, or Word Online",
    ],
    icon: PenLine,
    available: true,
    active: true,
  },
  {
    id: "proposal-builder",
    name: "Proposal Builder",
    tagline: "Build the proposal from everything VTS already knows",
    description:
      "Pull from active deals, executed leases, and market data to assemble a proposal and supporting context automatically.",
    impact:
      "Less time assembling documents, more time on strategy — proposals built from real data without starting from scratch.",
    category: "Cross-Cutting",
    capabilities: [
      "Pull deal terms, space details, and market comps into a proposal automatically",
      "Reference executed leases and precedent to support proposed economics",
      "Assemble supporting context including availability, market positioning, and tenant profile",
      "Update the proposal as deal terms evolve",
    ],
    icon: FileText,
    available: true,
    active: true,
  },
  {
    id: "space-match",
    name: "Space Match",
    tagline: "Turn requirements into the best available space options",
    description:
      "Rank spaces against tenant needs, surface non-obvious fits, refine options over time, and identify what would need to change to create a viable block.",
    impact:
      "Faster shortlisting, fewer missed opportunities, and proposals built on a clearer understanding of what actually fits.",
    category: "Cross-Cutting",
    capabilities: [
      "Rank available spaces against tenant size, floor, and budget requirements",
      "Surface non-obvious fits based on contiguous availability and configuration",
      "Identify what would need to change to make a partial match viable",
      "Refine space options as requirements evolve through the deal",
    ],
    icon: SlidersHorizontal,
    available: true,
  },
  {
    id: "tour-agent",
    name: "Tour Coordinator",
    tagline: "Coordinate the tour and capture what happened",
    description:
      "Schedule across participants, send logistics and collateral, prompt stakeholders, log the tour, and summarize engagement afterward.",
    impact:
      "Fewer scheduling gaps, complete tour records, and a faster path from showing to follow-up.",
    category: "Cross-Cutting",
    capabilities: [
      "Coordinate scheduling across brokers, tenants, and property contacts",
      "Send tour logistics, collateral, and access instructions automatically",
      "Prompt stakeholders for confirmation and outstanding prep items",
      "Log the tour and generate an engagement summary afterward",
    ],
    icon: CalendarCheck,
    available: true,
  },
  {
    id: "scenario-modeling",
    name: "Scenario Modeling",
    tagline: "Model the deal before committing to a position",
    description:
      "Run different deal structures and financial scenarios so teams can understand the impact of changing terms and compare alternatives quickly.",
    impact:
      "Faster positioning decisions, clearer trade-off analysis, and less manual spreadsheet work when terms change.",
    category: "Cross-Cutting",
    capabilities: [
      "Model multiple deal structures side by side",
      "Calculate the financial impact of changing rent, TI, free rent, and term",
      "Compare scenarios against budget and underwriting assumptions",
      "Surface the break-even and key sensitivity points for each structure",
    ],
    icon: BarChart2,
    available: true,
  },
  {
    id: "approval-readiness",
    name: "Approval Readiness",
    tagline: "Turn a proposal into a decision-ready package",
    description:
      "Bring together the economics, precedent, scenarios, and key risks so stakeholders can approve, reject, or redirect the deal with less back-and-forth.",
    impact:
      "Fewer approval rounds, clearer decisions, and a package that gives stakeholders what they need without chasing down context.",
    category: "Cross-Cutting",
    capabilities: [
      "Consolidate economics, scenarios, and precedent into a single approval package",
      "Summarize key risks and open items for stakeholder review",
      "Flag anything that deviates from policy or underwriting thresholds",
      "Track approval status and surface outstanding decisions",
    ],
    icon: ClipboardCheck,
    available: true,
  },
  {
    id: "deal-intelligence",
    name: "Deal Intelligence",
    tagline: "Build the full picture before anyone has to ask",
    description:
      "Pull credit, comps, market trends, precedent, and deal history together automatically so teams walk in with context instead of questions.",
    impact:
      "Faster positioning, fewer surprises in negotiation, and a complete picture assembled before the first meeting.",
    category: "Cross-Cutting",
    capabilities: [
      "Aggregate credit, comps, market trends, and precedent into one view",
      "Surface relevant deal history and prior lease terms for the tenant",
      "Flag risks and anomalies before they surface in negotiations",
      "Refresh the intelligence package as new data becomes available",
    ],
    icon: BrainCircuit,
    available: true,
  },
  {
    id: "counsel-handoff",
    name: "Counsel Handoff",
    tagline: "Give counsel a package, not a blank page",
    description:
      "Extract LOI terms, flag unusual positions, attach relevant comps and context, and prepare the first-draft package so legal can start fast.",
    impact:
      "Faster legal turnaround, fewer back-and-forth clarification rounds, and less time spent translating deal context into legal briefs.",
    category: "Cross-Cutting",
    capabilities: [
      "Extract and structure all LOI terms into a clean handoff summary",
      "Flag positions that deviate from standard or prior executed leases",
      "Attach comparable transactions and relevant market context",
      "Draft the initial legal brief so counsel starts with structure",
    ],
    icon: Scale,
    available: true,
  },
  {
    id: "negotiation-guidance",
    name: "Negotiation Guidance",
    tagline: "Help teams resolve open terms faster",
    description:
      "Track positions and redlines, detect scope drift, surface precedent and market data, and recommend specific tradeoffs or responses.",
    impact:
      "Shorter negotiation cycles, better-supported positions, and fewer redline rounds before reaching agreement.",
    category: "Cross-Cutting",
    capabilities: [
      "Track open redlines and positions across all negotiation rounds",
      "Detect scope drift and flag terms that moved without agreement",
      "Surface precedent from comparable executed transactions",
      "Recommend specific tradeoffs and response strategies based on market data",
    ],
    icon: GitMerge,
    available: true,
  },
  {
    id: "execution-management",
    name: "Execution Management",
    tagline: "Take the deal from final terms through signature",
    description:
      "Verify documents and authority, assemble the execution set, route signatures, and track what is missing so nothing delays close.",
    impact:
      "Faster time from agreed terms to signed lease, with fewer errors and missed steps in the execution process.",
    category: "Cross-Cutting",
    capabilities: [
      "Verify signatory authority and document completeness before routing",
      "Assemble the full execution package in the correct order",
      "Route documents for signature and track outstanding approvals",
      "Alert on anything blocking execution and recommend resolution",
    ],
    icon: FileCheck2,
    available: true,
  },
  {
    id: "operational-handoff",
    name: "Operational Handoff",
    tagline: "Turn the executed lease into work automatically",
    description:
      "Notify property teams, create buildout and compliance tasks, carry forward constraints, dates, obligations, and owners.",
    impact:
      "No deals lost in the transition from signing to operations, with every obligation assigned and tracked from day one.",
    category: "Cross-Cutting",
    capabilities: [
      "Notify property management and operations teams at execution",
      "Create buildout, compliance, and move-in tasks from lease terms",
      "Carry forward key dates, obligations, and responsible parties",
      "Surface items that need owner assignment before the tenant moves in",
    ],
    icon: Building2,
    available: true,
  },
  {
    id: "data-writeback",
    name: "Data Writeback",
    tagline: "Make execution the end of data entry",
    description:
      "Extract final terms and write them back into VTS, reporting, financial models, and downstream systems automatically.",
    impact:
      "Accurate data in every system from day one, with no manual re-entry and no version drift across reporting and finance.",
    category: "Cross-Cutting",
    capabilities: [
      "Extract final economic terms from executed lease documents",
      "Write terms back into VTS deal records and reporting fields",
      "Sync data to financial models and downstream systems automatically",
      "Flag discrepancies between agreed terms and what was captured",
    ],
    icon: DatabaseZap,
    available: true,
  },
]

export const AGENT_ICON_MAP: Record<string, React.ElementType> =
  Object.fromEntries(AGENTS.map(a => [a.name, a.icon]))

export const PM_AGENTS: AgentDef[] = [
  {
    id: "pm-triage",
    name: "Triage",
    tagline: "Intake and classify every inbound work order automatically",
    description:
      "Parse inbound requests from tenants, vendors, and staff across email, portal, and phone logs. Classify by type and urgency, extract space and asset context, and generate clean work orders ready for dispatch — without PM involvement.",
    impact:
      "PMs stop triaging tickets. Structured work orders flow to dispatch from day one, and nothing gets lost in an inbox.",
    category: "Operations",
    capabilities: [
      "Parse inbound requests from email, tenant portal, and voicemail transcripts",
      "Classify by category (HVAC, electrical, janitorial, structural) and urgency",
      "Extract asset, floor, suite, and contact context automatically",
      "Generate clean, structured work orders ready for dispatch",
    ],
    icon: Inbox,
    available: true,
  },
  {
    id: "pm-dispatch",
    name: "Dispatch",
    tagline: "Route work orders to the right vendor and keep tenants informed",
    description:
      "Assign work orders to preferred vendors based on trade, availability, and asset preference lists. Confirm arrival windows, notify affected tenants, and track job status through to completion.",
    impact:
      "Faster vendor assignment, fewer missed notifications, and a complete audit trail from intake to close.",
    category: "Operations",
    capabilities: [
      "Match work orders to preferred vendors by trade and asset",
      "Confirm estimated arrival windows and alert tenants automatically",
      "Track job status and escalate if a vendor goes unresponsive",
      "Close out work orders and log completion notes",
    ],
    icon: Truck,
    available: true,
  },
  {
    id: "pm-aria",
    name: "Aria",
    tagline: "Monitor tenant satisfaction and surface issues before they escalate",
    description:
      "Continuously track satisfaction scores, open work order aging, and service level trends across every tenant. Flag sudden drops, identify root causes, and surface the context needed to act before a tenant relationship deteriorates.",
    impact:
      "Tenant issues surface days earlier, with context attached — so teams can respond before a complaint becomes a retention problem.",
    category: "Operations",
    capabilities: [
      "Monitor satisfaction scores by tenant, floor, and asset on a rolling basis",
      "Detect sudden drops and correlate with open work orders or lease events",
      "Surface a prioritized list of at-risk tenants with root cause context",
      "Draft outreach or escalation summaries for PM review",
    ],
    icon: SmilePlus,
    available: true,
  },
  {
    id: "pm-clause",
    name: "Clause",
    tagline: "Track landlord obligations and flag SLA breaches before they become defaults",
    description:
      "Parse executed leases for landlord obligations, service windows, and HVAC commitments. Monitor open work orders against contracted SLAs and flag any breach — with a draft response or remedy ready for PM review.",
    impact:
      "Lease obligation breaches surface the moment they happen, with a remedy draft attached — before a tenant has grounds to escalate.",
    category: "Operations",
    capabilities: [
      "Extract service obligations and response windows from executed leases",
      "Monitor open work orders against each tenant's contracted SLA",
      "Flag breaches with time elapsed, tenant context, and obligation detail",
      "Draft notice responses or remedy summaries for PM review",
    ],
    icon: FileWarning,
    available: true,
  },
  {
    id: "pm-sentinel",
    name: "Sentinel",
    tagline: "Identify renewal risks and surface market context before it is too late",
    description:
      "Score every lease for renewal probability using space utilization, satisfaction trends, co-tenancy changes, and lease economics. Alert the leasing team when risk crosses a threshold and package the full operating context alongside the alert.",
    impact:
      "Renewal risks surface months earlier — with the utilization data, satisfaction history, and market comps already assembled.",
    category: "Operations",
    capabilities: [
      "Score each lease for renewal probability on a rolling basis",
      "Detect risk triggers: satisfaction drops, utilization decline, co-tenancy changes",
      "Alert the leasing team when probability falls below a configurable threshold",
      "Package operating context, market comps, and recommended next actions",
    ],
    icon: TrendingUp,
    available: true,
  },
  {
    id: "pm-scout",
    name: "Scout",
    tagline: "Turn occupancy and badge data into utilization insights",
    description:
      "Aggregate sensor, badge, and access data to produce weekly utilization reports by floor and suite. Identify space that is consistently underused relative to lease capacity and surface findings to the property and leasing teams.",
    impact:
      "Underutilized floors surface on a schedule instead of at lease renewal — early enough to inform retention, reconfiguration, or re-leasing decisions.",
    category: "Operations",
    capabilities: [
      "Aggregate badge, sensor, and access data by floor and suite",
      "Calculate utilization relative to lease capacity on a weekly basis",
      "Flag floors and suites consistently below occupancy thresholds",
      "Deliver structured weekly reports to PM and leasing teams",
    ],
    icon: Users,
    available: true,
  },
  {
    id: "pm-groundskeeper",
    name: "Property manager",
    tagline: "Plan and schedule preventive maintenance without PM coordination",
    description:
      "Build and maintain a rolling 90-day preventive maintenance calendar across all systems and floors. Coordinate vendor schedules, confirm availability, and create work orders in advance — so scheduled servicing happens without reactive PM involvement.",
    impact:
      "Preventive maintenance runs on schedule without PM coordination overhead, and reactive repairs drop as a result.",
    category: "Operations",
    capabilities: [
      "Build a 90-day PM calendar from system type, age, and service history",
      "Coordinate vendor availability and confirm scheduling in advance",
      "Create structured work orders ahead of each scheduled service",
      "Track completion and reschedule missed appointments automatically",
    ],
    icon: Wrench,
    available: true,
  },
  {
    id: "pm-lobby",
    name: "Lobby",
    tagline: "Pre-clear visitors, issue credentials, and coordinate access automatically",
    description:
      "Process visitor pre-clearance requests from tenants, issue building credentials, reserve parking, and notify the lobby and security teams — all before the visitor arrives. Handles recurring vendor access and one-time guest registration.",
    impact:
      "Visitors arrive to a prepared building, credentials are issued before they park, and the security desk has the list before the front door opens.",
    category: "Operations",
    capabilities: [
      "Process pre-clearance requests and issue visitor credentials",
      "Reserve parking and notify lobby and security in advance",
      "Handle recurring vendor access and one-time guest registration",
      "Log access events and flag unregistered arrivals",
    ],
    icon: UserCheck,
    available: true,
  },
  {
    id: "pm-pulse",
    name: "Pulse",
    tagline: "Suggest programming and activations based on occupancy patterns",
    description:
      "Analyze occupancy patterns across the week and identify low-engagement windows where programming could drive traffic and tenant satisfaction. Generate activation ideas, draft the PM communication for approval, and track engagement after each event.",
    impact:
      "Community programming decisions are driven by data rather than intuition — and tenant engagement rises as a result.",
    category: "Operations",
    capabilities: [
      "Identify occupancy dips that suggest programming opportunity",
      "Suggest activation types aligned to tenant demographics and historical response",
      "Draft PM communication for review before distribution",
      "Track event attendance and satisfaction lift after each activation",
    ],
    icon: Radio,
    available: true,
  },
  {
    id: "pm-ledger",
    name: "Ledger",
    tagline: "Generate owner reports and custom analytics without manual data pulls",
    description:
      "Automate monthly and quarterly owner reporting by pulling financials, occupancy, work order activity, and key events directly from VTS and connected systems. Build custom reports on request and handle month-end billing by consolidating charges, exceptions, and adjustments automatically.",
    impact:
      "Owner reports go out on schedule without analyst hours, and month-end billing closes faster with fewer manual reconciliations.",
    category: "Operations",
    capabilities: [
      "Automate monthly and quarterly owner report generation from live data",
      "Build custom reports from natural-language requests",
      "Consolidate month-end billing charges, adjustments, and exceptions",
      "Flag discrepancies and surface items requiring PM sign-off before distribution",
    ],
    icon: BookOpen,
    available: true,
  },
  {
    id: "pm-carbon",
    name: "Carbon",
    tagline: "Automate ESG data collection and energy reporting across the portfolio",
    description:
      "Pull energy, water, and waste data from building systems and utility accounts on a scheduled basis. Generate ESG reports, benchmark assets against portfolio and market averages, and flag consumption anomalies before they affect scores.",
    impact:
      "ESG reporting becomes a scheduled output rather than a quarterly sprint, and consumption anomalies surface early enough to fix.",
    category: "Operations",
    capabilities: [
      "Pull energy, water, and waste data from building systems and utilities",
      "Benchmark assets against portfolio averages and market peers",
      "Generate ESG disclosure reports on a scheduled basis",
      "Flag anomalies and equipment inefficiencies before they affect scores",
    ],
    icon: Leaf,
    available: true,
  },
  {
    id: "pm-coi",
    name: "Certificate",
    tagline: "Chase COI renewals and keep compliance current without manual follow-up",
    description:
      "Track certificate of insurance expiration dates across all tenants and vendors. Send automated renewal requests, follow up on non-responses, and log received certificates — so the compliance record stays current without PM involvement.",
    impact:
      "No expired COIs slip through. Renewals are requested on schedule and followed up automatically until the certificate is on file.",
    category: "Operations",
    capabilities: [
      "Track COI expiration dates across tenants and vendors in real time",
      "Send renewal requests 30, 14, and 7 days before expiration",
      "Follow up via email conversation until a compliant certificate is received",
      "Log received certificates and flag non-compliant submissions",
    ],
    icon: BadgeCheck,
    available: true,
  },
]

const ALL_RUNS: AgentRun[] = [
  // Deal Capture
  {
    id: "dc-1",
    title: "Amazon inquiry captured from forwarded email",
    asset: "VTS Tower – Floor 8",
    dealId: "d00",
    status: "complete",
    agentId: "deal-capture",
    category: "Deal Capture",
    time: "Just now",
    summary: "New deal drafted for Amazon.com (18,000 sf, Inquiry stage). Linked to Sarah Okonkwo at CBRE.",
    output: "Parsed inbound email from Sarah Okonkwo. Extracted tenant: Amazon.com, space: Suite 0800 Floor 8, size: 18,000 sf, rep: CBRE. Draft deal ready at Inquiry. Nothing is created until you confirm.",
    actionLabel: "Review and create",
    actionKind: "confirm",
  },
  {
    id: "dc-2",
    title: "KPMG expansion interest logged",
    asset: "VTS Tower – Floor 22",
    status: "complete",
    agentId: "deal-capture",
    category: "Deal Capture",
    time: "14 min ago",
    summary: "Inbound interest from Laura Chen at KPMG. New deal drafted for Floor 22 (est. 12,000 sf).",
    output: "Email from Laura Chen (lchen@example.com) indicated expansion interest in Floor 22. No existing deal found. Draft deal ready at Inquiry stage. Requirements not yet captured.",
    actionLabel: "Capture requirements",
    actionKind: "confirm",
  },
  {
    id: "dc-3",
    title: "Apex Capital stage change suggested",
    asset: "VTS Tower – Floor 12",
    status: "complete",
    agentId: "deal-capture",
    category: "Deal Capture",
    time: "1 hr ago",
    summary: "Calendar event confirmed tour on Sep 5. Suggests moving the deal from Inquiry to Touring.",
    output: "Tour confirmation detected in calendar (Sep 5, 10am). Suggested change: Apex Capital from Inquiry to Touring. Space: Floor 12, 45,000 sf. The stage stays as is until you confirm.",
    actionLabel: "Review change",
    actionKind: "confirm",
  },
  {
    id: "dc-4",
    title: "Scanning today's email and calendar",
    asset: "VTS Tower Headquarters",
    status: "running",
    agentId: "deal-capture",
    category: "Deal Capture",
    time: "Running now",
    summary: "Monitoring inbound channels for new deal signals.",
  },
  // Space Match
  {
    id: "sm-1",
    title: "Amazon space ranking complete",
    asset: "VTS Tower",
    dealId: "d08",
    status: "complete",
    agentId: "space-match",
    category: "Space Match",
    time: "8 min ago",
    summary: "4 spaces ranked. Suite 0800 is the strongest fit. Suite 0900 viable with minor reconfiguration.",
    output: "Ranked against Amazon requirement (18,000 sf, Floor 6+, open plan). Top match: Suite 0800 (18,000 sf, Floor 8) — meets all criteria. Suite 0900 (19,400 sf) viable with partial demise. Floors 2-3 excluded — below floor preference.",
    actionLabel: "Send to deal",
    actionKind: "confirm",
  },
  {
    id: "sm-2",
    title: "KPMG requirement needs clarification",
    asset: "VTS Tower – Floor 22",
    status: "complete",
    agentId: "space-match",
    category: "Space Match",
    time: "12 min ago",
    summary: "Size range unclear. Agent paused ranking pending requirement confirmation.",
    output: "Requirement captured from email: Floor 22 interest. Size not specified. Cannot rank spaces without size range. Flagged for broker confirmation before proceeding.",
    actionLabel: "Confirm requirements",
    actionKind: "confirm",
  },
  {
    id: "sm-3",
    title: "Refreshing rankings for Meridian Health",
    asset: "Northeast Corridor Portfolio",
    status: "running",
    agentId: "space-match",
    category: "Space Match",
    time: "Running now",
    summary: "Requirement updated — reranking available spaces.",
  },
  // Tour
  {
    id: "ta-1",
    title: "Amazon tour scheduled for Sep 3",
    asset: "VTS Tower – Floor 8",
    status: "complete",
    agentId: "tour-agent",
    category: "Tour Coordinator",
    time: "22 min ago",
    summary: "Tour confirmed with Sarah Okonkwo and Ryan Chen. Logistics and collateral sent.",
    output: "Scheduling coordinated across 4 participants. Calendar invite sent and accepted. Tour packet sent: floorplan, building overview, access instructions. Stakeholder prompts sent for outstanding prep items.",
    actionLabel: "View tour record",
    actionKind: "review",
  },
  {
    id: "ta-2",
    title: "Deloitte tour summary generated",
    asset: "VTS Tower – Suite 500",
    status: "complete",
    agentId: "tour-agent",
    category: "Tour Coordinator",
    time: "Yesterday",
    summary: "Tour completed. Positive feedback captured. Follow-up prompt sent to Marcus Bell.",
    output: "Tour logged Sep 1. Feedback from Marcus Bell: positive response to layout, concern about natural light on north side. Follow-up prompt sent. Deal stage eligible for Proposal.",
    actionLabel: "Move to proposal",
    actionKind: "confirm",
  },
  {
    id: "ta-3",
    title: "Apex Capital tour logistics pending",
    asset: "VTS Tower – Floor 12",
    status: "pending",
    agentId: "tour-agent",
    category: "Tour Coordinator",
    time: "Queued for Sep 5",
    summary: "Logistics package queued. Sending 48 hours before tour.",
  },
  // Deal Hygiene
  {
    id: "dh-1",
    title: "Clean-up list ready: 14 stale deals",
    asset: "VTS Tower Headquarters",
    status: "complete",
    agentId: "deal-health",
    category: "Deal Hygiene",
    time: "Sunday, 9:00 PM",
    summary: "14 deals in an active stage with no user activity for 180+ days. Keep or close each one.",
    output: "Deal Hygiene · Stale Deals. 14 deals idle 180+ days, oldest 2 years 3 months. 98.1% of deals idle this long were still dead or untouched six months later. Suggested fix: close as dead. Nothing changes until the owner confirms in the deal mass edit.",
    actionLabel: "Open Clean-up list",
    actionKind: "review",
  },
  {
    id: "dh-2",
    title: "Possible duplicate: Meridian Health",
    asset: "VTS Tower – Suite 1800",
    status: "complete",
    agentId: "deal-health",
    category: "Deal Hygiene",
    time: "Sunday, 9:00 PM",
    summary: "Two Meridian Health deals for Suite 1800, created 6 days apart. Review side by side.",
    output: "Deal Hygiene · Duplicates. Same account, matching tenant name, same suite, created 6 days apart. Keep one and close the other as Duplicate Deal, or mark them as not a duplicate.",
    actionLabel: "Send follow-up",
    actionKind: "confirm",
  },
  {
    id: "dh-3",
    title: "Expired leases still marked active",
    asset: "VTS Tower Headquarters",
    status: "running",
    agentId: "deal-health",
    category: "Deal Hygiene",
    time: "Running now",
    summary: "Checking leases past expiration that are still marked active.",
  },
  {
    id: "dh-4",
    title: "Weekly clean-up run",
    asset: "Northeast Corridor Portfolio",
    status: "pending",
    agentId: "deal-health",
    category: "Deal Hygiene",
    time: "Sunday, 9:00 PM",
    summary: "Runs weekly so the Clean-up count is fresh for the pipeline review.",
  },
  // Doc Drafting
  {
    id: "dd-1",
    title: "Amazon LOI drafted",
    asset: "VTS Tower – Floor 8",
    dealId: "d00",
    status: "complete",
    agentId: "doc-drafting",
    category: "Doc Drafting",
    time: "9:41 AM",
    summary: "LOI drafted from current proposal terms. TI allowance flagged — $85 PSF exceeds $75 PSF policy threshold.",
    output: "Pulled proposal terms for Amazon.com (Suite 0800, Floor 8, 18,000 sf). Drafted LOI with all economic terms pre-filled. One flag: TI allowance of $85 PSF exceeds standard policy ($75 PSF). VP sign-off recommended before sending. Document ready for review.",
    actionLabel: "Review LOI",
    actionKind: "review",
  },
  {
    id: "dd-2",
    title: "KPMG Lease Amendment No. 3 drafted",
    asset: "VTS Tower – Floor 34",
    status: "complete",
    agentId: "doc-drafting",
    category: "Doc Drafting",
    time: "Yesterday",
    summary: "Amendment drafted to add Floor 22 expansion space. Rent for expansion premises left as TBD pending landlord input.",
    output: "Pulled executed KPMG lease (Amendment No. 2). Drafted Amendment No. 3 adding Suite 2200, Floor 22 (~12,000 sf) as expansion premises. Existing defined terms carried forward. Expansion rent left as [TBD]. Document ready for economics to be inserted.",
    actionLabel: "Open in Doc Drafting",
    actionKind: "review",
  },
  {
    id: "dd-3",
    title: "Deloitte expansion option notice drafted",
    asset: "VTS Tower – Floor 20",
    status: "complete",
    agentId: "doc-drafting",
    category: "Doc Drafting",
    time: "Aug 20",
    summary: "Options notice drafted for Deloitte expansion right on Floor 20. Delivery deadline is Sep 15 per lease.",
    output: "Reviewed Deloitte lease (Article 42 — Expansion Option). Drafted exercise notice for Floor 20 expansion (approx. 10,000 sf). Certified mail delivery required by Sep 15. Cover letter draft included.",
    actionLabel: "Review notice",
    actionKind: "review",
  },
  {
    id: "dd-4",
    title: "Monitoring executed leases for upcoming option deadlines",
    asset: "VTS Tower Headquarters",
    status: "running",
    agentId: "doc-drafting",
    category: "Doc Drafting",
    time: "Running now",
    summary: "Scanning active leases for renewal, expansion, and termination option windows opening in the next 90 days.",
  },
  // Proposal Builder
  {
    id: "pb-1",
    title: "Amazon proposal assembled",
    asset: "VTS Tower – Floor 8",
    status: "complete",
    agentId: "proposal-builder",
    category: "Proposal Builder",
    time: "18 min ago",
    summary: "Proposal drafted for Amazon.com (18,000 sf, Inquiry stage). Comps pulled from 3 executed leases.",
    output: "Pulled deal terms, space details, and market comps. Referenced 3 executed leases on comparable floors. Assembled proposal draft with economics, availability context, and tenant profile. Ready for broker review.",
    actionLabel: "Review proposal",
    actionKind: "review",
  },
  {
    id: "pb-2",
    title: "Apex Capital proposal updated",
    asset: "VTS Tower – Floor 12",
    status: "complete",
    agentId: "proposal-builder",
    category: "Proposal Builder",
    time: "2 hr ago",
    summary: "Proposal updated after rent revision. TI allowance and free rent period refreshed.",
    output: "Deal terms changed: rent revised from $78 to $82 PSF. Proposal updated to reflect new economics. TI allowance and free rent period recalculated against updated term sheet. Precedent comps remain valid.",
    actionLabel: "Review change",
    actionKind: "review",
  },
  {
    id: "pb-3",
    title: "Building proposal context for Deloitte",
    asset: "VTS Tower – Suite 500",
    status: "running",
    agentId: "proposal-builder",
    category: "Proposal Builder",
    time: "Running now",
    summary: "Pulling executed leases and market data for Deloitte renewal proposal.",
  },
  {
    id: "pb-4",
    title: "KPMG proposal queued",
    asset: "VTS Tower – Floor 22",
    status: "pending",
    agentId: "proposal-builder",
    category: "Proposal Builder",
    time: "Queued",
    summary: "Waiting for requirements confirmation before building proposal.",
  },
  // Scenario Modeling
  {
    id: "sm2-1",
    title: "Amazon deal — 3 scenarios modeled",
    asset: "VTS Tower – Floor 8",
    status: "complete",
    agentId: "scenario-modeling",
    category: "Scenario Modeling",
    time: "30 min ago",
    summary: "Base, aggressive, and blended structures compared. Blended structure meets NER target with 2-month free rent.",
    output: "Scenario A (base): $82 PSF, 7-year term, 6 months free rent. Scenario B (aggressive): $86 PSF, 5-year term, 3 months free rent. Scenario C (blended): $84 PSF, 7-year term, 2 months free rent — meets NER target. Recommend Scenario C.",
    actionLabel: "Save to deal",
    actionKind: "confirm",
  },
  {
    id: "sm2-2",
    title: "Apex Capital — sensitivity analysis complete",
    asset: "VTS Tower – Floor 12",
    status: "complete",
    agentId: "scenario-modeling",
    category: "Scenario Modeling",
    time: "3 hr ago",
    summary: "Break-even rent identified at $79 PSF on a 7-year term. Deal is viable at proposed terms.",
    output: "Break-even analysis: $79 PSF at 7-year term with standard TI. Current proposal at $82 PSF provides $3 PSF margin. Sensitivity to TI: each $5 PSF increase in TI shifts break-even up $1.20 PSF. Deal viable as structured.",
    actionLabel: "View scenarios",
    actionKind: "review",
  },
  {
    id: "sm2-3",
    title: "Modeling Deloitte renewal structures",
    asset: "VTS Tower – Suite 500",
    status: "running",
    agentId: "scenario-modeling",
    category: "Scenario Modeling",
    time: "Running now",
    summary: "Running 4 term and rent combinations against underwriting.",
  },
  // Approval Readiness
  {
    id: "ar-1",
    title: "Amazon deal package ready for review",
    asset: "VTS Tower – Floor 8",
    status: "complete",
    agentId: "approval-readiness",
    category: "Approval Readiness",
    time: "10 min ago",
    summary: "Economics, scenarios, and precedent compiled. One open item flagged: TI above policy threshold.",
    output: "Package assembled: deal economics, 3 scenarios, 4 precedent comps, and risk summary. One deviation flagged: TI allowance ($85 PSF) exceeds standard policy ($75 PSF) — requires VP sign-off. All other terms within guidelines. Package routed to Sarah Chen for approval.",
    actionLabel: "Submit for approval",
    actionKind: "confirm",
  },
  {
    id: "ar-2",
    title: "Apex Capital package approved",
    asset: "VTS Tower – Floor 12",
    status: "complete",
    agentId: "approval-readiness",
    category: "Approval Readiness",
    time: "Yesterday",
    summary: "Package approved by Marcus Bell. Deal cleared for LOI.",
    output: "Approval received from Marcus Bell (VP Leasing) on Aug 24. All terms within policy. Deal cleared to proceed to LOI stage. No conditions attached to approval.",
    actionLabel: "Move to LOI",
    actionKind: "confirm",
  },
  {
    id: "ar-3",
    title: "Building Deloitte approval package",
    asset: "VTS Tower – Suite 500",
    status: "running",
    agentId: "approval-readiness",
    category: "Approval Readiness",
    time: "Running now",
    summary: "Compiling economics, scenarios, and risk summary for Deloitte renewal.",
  },
  {
    id: "ar-4",
    title: "KPMG approval package queued",
    asset: "VTS Tower – Floor 22",
    status: "pending",
    agentId: "approval-readiness",
    category: "Approval Readiness",
    time: "Queued",
    summary: "Waiting for proposal and scenarios to be finalized before assembling package.",
  },
  // Deal Intelligence
  {
    id: "di-1",
    title: "Amazon intelligence package assembled",
    asset: "VTS Tower – Floor 8",
    status: "complete",
    agentId: "deal-intelligence",
    category: "Deal Intelligence",
    time: "3 hours ago",
    summary: "Pulled credit profile, 6 comparable transactions, and prior lease history for Amazon.",
    output: "Credit: A+. Prior leases: 3 transactions in market (avg $52/sf NNN). Comps: 6 deals in submarket, avg $48–$54/sf. Market trend: absorption positive, concessions tightening. No adverse signals.",
    actionLabel: "View package",
    actionKind: "review",
  },
  {
    id: "di-2",
    title: "Salesforce deal intelligence running",
    asset: "One Market Plaza",
    status: "running",
    agentId: "deal-intelligence",
    category: "Deal Intelligence",
    time: "Running now",
    summary: "Aggregating credit, market trends, and precedent for Salesforce renewal.",
  },
  {
    id: "di-3",
    title: "Deloitte intelligence queued",
    asset: "VTS Tower – Suite 500",
    status: "pending",
    agentId: "deal-intelligence",
    category: "Deal Intelligence",
    time: "Queued",
    summary: "Waiting for deal record confirmation before pulling intelligence package.",
  },
  // Counsel Handoff
  {
    id: "ch-1",
    title: "CBRE LOI handoff package ready",
    asset: "VTS Tower – Floor 8",
    dealId: "d09",
    status: "complete",
    agentId: "counsel-handoff",
    category: "Counsel Handoff",
    time: "Yesterday",
    summary: "Extracted LOI terms, flagged 2 unusual positions, and prepared first-draft brief for outside counsel.",
    output: "LOI terms extracted: 10-year term, $50/sf NNN, $80/sf TI, 6 months free rent. Flags: Free rent above market (comparable avg 4 months); TI escalation clause non-standard. Comps attached: 3 transactions. Draft legal brief: ready.",
    actionLabel: "View handoff",
    actionKind: "review",
  },
  {
    id: "ch-2",
    title: "Deloitte renewal handoff running",
    asset: "VTS Tower – Suite 500",
    status: "running",
    agentId: "counsel-handoff",
    category: "Counsel Handoff",
    time: "Running now",
    summary: "Extracting LOI terms and preparing brief for Deloitte renewal negotiation.",
  },
  {
    id: "ch-3",
    title: "KPMG handoff queued",
    asset: "VTS Tower – Floor 22",
    status: "pending",
    agentId: "counsel-handoff",
    category: "Counsel Handoff",
    time: "Queued",
    summary: "LOI pending signature. Handoff package will run once LOI is executed.",
  },
  // Negotiation Guidance
  {
    id: "ng-1",
    title: "Amazon redline analysis complete",
    asset: "VTS Tower – Floor 8",
    status: "complete",
    agentId: "negotiation-guidance",
    category: "Negotiation Guidance",
    time: "2 hours ago",
    summary: "Tracked 14 open redlines, flagged 3 scope drifts, and recommended 2 tradeoff strategies.",
    output: "Open redlines: 14 (down from 22). Scope drift: Free rent moved from 4→6 months without agreement; TI carve-out introduced in round 3. Recommendations: Accept TI carve-out, push back on free rent using Q4 comps showing 3.8-month average. Precedent: 2 comparable deals at 4-month free rent in this submarket.",
    actionLabel: "View guidance",
    actionKind: "review",
  },
  {
    id: "ng-2",
    title: "Salesforce negotiation tracking active",
    asset: "One Market Plaza",
    status: "running",
    agentId: "negotiation-guidance",
    category: "Negotiation Guidance",
    time: "Running now",
    summary: "Monitoring open terms and redline history for Salesforce renewal.",
  },
  {
    id: "ng-3",
    title: "Deloitte negotiation guidance queued",
    asset: "VTS Tower – Suite 500",
    status: "pending",
    agentId: "negotiation-guidance",
    category: "Negotiation Guidance",
    time: "Queued",
    summary: "Guidance will activate once counsel returns first redline set.",
  },
  // Deal Monitor
  {
    id: "dm-1",
    title: "Pipeline review ready: 6 deals need a push",
    asset: "VTS Tower",
    dealId: "d10",
    status: "complete",
    agentId: "deal-momentum",
    category: "Deal Monitor",
    time: "Monday, 7:00 AM",
    summary: "6 live deals have sat in stage longer than 3 in 4 similar deals. A comment is drafted for each.",
    output: "Deal Monitor · Stall Watch. KPMG: Proposal, 74 days. 3 in 4 similar deals left Proposal by day 52. No activity in 26 days. Five more on the list. Drafts are waiting for the lead to post, edit, snooze or reject. Nothing has been posted.",
    actionLabel: "Open pipeline review",
    actionKind: "review",
  },
  {
    id: "dm-2",
    title: "Peer statistics refreshed",
    asset: "All assets",
    status: "complete",
    agentId: "deal-momentum",
    category: "Deal Monitor",
    time: "Last night",
    summary: "Nightly refresh of how long similar deals sit in each stage. Each flag records the date it used.",
  },
  {
    id: "dm-3",
    title: "Next pipeline review",
    asset: "All assets",
    status: "pending",
    agentId: "deal-momentum",
    category: "Deal Monitor",
    time: "Monday, 7:00 AM",
    summary: "Runs in each lead's timezone, after the weekly clean-up run.",
  },
  // Execution Management
  {
    id: "em-1",
    title: "Amazon lease execution package ready",
    asset: "VTS Tower – Floor 8",
    dealId: "d20",
    status: "complete",
    agentId: "execution-management",
    category: "Execution Management",
    time: "Yesterday",
    summary: "Assembled execution set, verified signatory authority, and routed for signature.",
    output: "Signatory verified: John Smith (VP Real Estate, authorized >$10M). Execution set: lease, exhibits A–D, guaranty. Routed: landlord signed 2/14, tenant routing 2/15. Outstanding: tenant CFO counter-signature.",
    actionLabel: "View execution set",
    actionKind: "review",
  },
  {
    id: "em-2",
    title: "Salesforce execution running",
    asset: "One Market Plaza",
    status: "running",
    agentId: "execution-management",
    category: "Execution Management",
    time: "Running now",
    summary: "Verifying signatory authority and assembling Salesforce renewal execution package.",
  },
  {
    id: "em-3",
    title: "Deloitte execution queued",
    asset: "VTS Tower – Suite 500",
    status: "pending",
    agentId: "execution-management",
    category: "Execution Management",
    time: "Queued",
    summary: "Execution management will begin once final terms are agreed.",
  },
  // Operational Handoff
  {
    id: "oh-1",
    title: "Amazon operational handoff complete",
    asset: "VTS Tower – Floor 8",
    status: "complete",
    agentId: "operational-handoff",
    category: "Operational Handoff",
    time: "3 days ago",
    summary: "Notified property team, created 12 buildout and compliance tasks, and assigned key dates.",
    output: "Notifications sent: Property Manager (James Lee), Compliance (Dana Park), Facilities (Mike Torres). Tasks created: 12 (buildout: 5, compliance: 4, move-in: 3). Key dates loaded: possession 4/1, rent commencement 6/1, expiration 5/31/2034. All owners assigned.",
    actionLabel: "View handoff summary",
    actionKind: "review",
  },
  {
    id: "oh-2",
    title: "Salesforce handoff running",
    asset: "One Market Plaza",
    status: "running",
    agentId: "operational-handoff",
    category: "Operational Handoff",
    time: "Running now",
    summary: "Creating operational tasks and notifying property team for Salesforce renewal.",
  },
  {
    id: "oh-3",
    title: "KPMG handoff queued",
    asset: "VTS Tower – Floor 22",
    status: "pending",
    agentId: "operational-handoff",
    category: "Operational Handoff",
    time: "Queued",
    summary: "Handoff will run automatically when lease execution is confirmed.",
  },
  // Data Writeback
  {
    id: "dw-1",
    title: "Amazon final terms written back",
    asset: "VTS Tower – Floor 8",
    dealId: "d22",
    status: "complete",
    agentId: "data-writeback",
    category: "Data Writeback",
    time: "3 days ago",
    summary: "Extracted 22 final economic terms and synced across VTS, financial model, and reporting.",
    output: "Terms extracted: 22. Written to VTS deal record: ✓. Reporting fields updated: ✓. Financial model sync: ✓. Discrepancies found: 1 (free rent duration: LOI 6 months, lease 5.5 months — flagged for review).",
    actionLabel: "Review discrepancies",
    actionKind: "approve",
  },
  {
    id: "dw-2",
    title: "Salesforce writeback running",
    asset: "One Market Plaza",
    status: "running",
    agentId: "data-writeback",
    category: "Data Writeback",
    time: "Running now",
    summary: "Extracting final terms from Salesforce renewal execution and syncing to VTS.",
  },
  {
    id: "dw-3",
    title: "KPMG writeback queued",
    asset: "VTS Tower – Floor 22",
    status: "pending",
    agentId: "data-writeback",
    category: "Data Writeback",
    time: "Queued",
    summary: "Will run automatically once lease execution is complete.",
  },
]

void ALL_RUNS // keep reference live

const STATUS_CONFIG = {
  complete: { icon: CheckCircle2, color: "text-success", label: "Complete" },
  running:  { icon: Loader2,      color: "text-primary", label: "Running" },
  pending:  { icon: Clock,        color: "text-muted-foreground", label: "Queued" },
}

const WORKFLOW_STEPS: Record<string, string[]> = {
  "deal-monitor": [
    "Choose a monitor type and define its scope — all assets, a portfolio, or a specific asset",
    "Set the trigger — run on a schedule, on threshold breach, or both",
    "Configure recipients per role: asset manager, broker, tenant rep, lawyer, or owner",
    "Set tone and customize the subject line with dynamic variables like asset name and date",
    "Monitor runs automatically and sends tailored emails to each recipient",
  ],
  "deal-capture": [
    "Monitor email, calendar, texts, and calls for deal signals",
    "Create or match deal records from inbound activity",
    "Parse documents and TIMs to capture requirements and terms",
    "Suggest tour logs and stage changes for you to confirm",
    "Nothing reaches a deal record until you confirm it",
  ],
  "space-match": [
    "Ingest tenant requirements from the deal record",
    "Rank available spaces against size, floor, and budget criteria",
    "Surface non-obvious fits including partial and contiguous blocks",
    "Identify what changes would make a marginal space viable",
    "Refresh rankings as requirements or availability evolve",
  ],
  "tour-agent": [
    "Detect tour intent from deal activity or broker request",
    "Coordinate scheduling across all participants",
    "Send logistics, access instructions, and collateral",
    "Prompt stakeholders for outstanding confirmation items",
    "Log the completed tour and generate an engagement summary",
  ],
  "deal-health": [
    "Runs weekly, before the pipeline review, reading deals live as the owner",
    "Lists deals in an active stage with no user activity for 180+ days",
    "Proposes likely duplicates and leases past expiry still marked active",
    "Gives each owner one Clean-up list, each item with a reason and a suggested fix",
    "The owner keeps, closes in bulk or merges. Deal Hygiene changes nothing itself",
  ],
  "doc-drafting": [
    "Pull proposal terms and deal context from the VTS record",
    "Draft the document using the appropriate VTS template",
    "Flag any terms outside policy thresholds before the document is sent",
    "Revise specific sections based on deal changes or user edits",
    "Export or email the finalized document in the requested format",
  ],
  "proposal-builder": [
    "Pull deal terms, space details, and leasing context from VTS",
    "Reference executed leases and market data to support proposed economics",
    "Assemble the proposal document and supporting materials automatically",
    "Update the proposal as deal terms evolve through negotiation",
    "Flag missing information before the proposal goes to the tenant",
  ],
  "scenario-modeling": [
    "Ingest the current deal structure and economic assumptions",
    "Generate alternative deal structures based on defined variables",
    "Calculate the financial impact of each scenario against underwriting",
    "Surface break-even points and key sensitivities across structures",
    "Save and compare scenarios as the deal moves through negotiation",
  ],
  "approval-readiness": [
    "Consolidate deal economics, scenarios, and precedent into one package",
    "Summarize key risks, deviations, and open items for stakeholders",
    "Flag anything outside policy or underwriting thresholds",
    "Route the package to the appropriate approvers based on deal size",
    "Track approval status and surface outstanding decisions",
  ],
  "deal-intelligence": [
    "Identify the tenant and deal from the active record",
    "Pull credit profile, market data, comps, and deal history automatically",
    "Synthesize findings into a structured intelligence package",
    "Flag anomalies, risks, and items that need team attention",
    "Refresh the package as new data or deal context becomes available",
  ],
  "counsel-handoff": [
    "Extract all LOI and deal terms into a structured summary",
    "Identify positions that deviate from standard or prior transactions",
    "Attach comparable executed transactions and relevant market context",
    "Draft the initial legal brief with all required background",
    "Flag missing information before the package is sent to counsel",
  ],
  "negotiation-guidance": [
    "Ingest the current redline set and track changes across rounds",
    "Detect terms that moved without agreement and flag scope drift",
    "Surface precedent from comparable deals in the submarket",
    "Generate specific tradeoff recommendations based on market data",
    "Update guidance as new redlines and positions come in",
  ],
  "deal-momentum": [
    "Runs weekly on the lead's chosen day and time (Monday morning by default), or on demand",
    "Compares each live deal with similar deals in the same stage and size",
    "Flags deals idle 14 to 180 days that sit longer than 3 in 4 of their peers",
    "States the reason for each flag and drafts one comment for the deal lead",
    "The lead posts, edits, snoozes or rejects each draft. Deal Monitor posts nothing",
  ],
  "execution-management": [
    "Verify signatory authority against the authorized signer list",
    "Check document completeness before assembling the execution set",
    "Assemble exhibits, guaranties, and lease documents in the correct order",
    "Route the package for signature and track each outstanding step",
    "Alert on anything blocking execution and recommend next actions",
  ],
  "operational-handoff": [
    "Detect lease execution and trigger the handoff workflow",
    "Notify property management, compliance, and facilities teams",
    "Create buildout, compliance, and move-in tasks from lease terms",
    "Load key dates and obligations into the property management system",
    "Assign owners and confirm all items are tracked before move-in",
  ],
  "data-writeback": [
    "Extract final economic terms from the executed lease document",
    "Map terms to the correct fields in VTS deal records",
    "Sync data to reporting, financial models, and downstream systems",
    "Flag any discrepancies between agreed terms and what was captured",
    "Confirm sync completion and surface items that need manual review",
  ],
  "pm-triage": [
    "Monitor inbound channels — email, tenant portal, and voicemail transcripts",
    "Parse each request and extract asset, suite, contact, and issue context",
    "Classify by trade category and urgency using property-specific rules",
    "Generate a clean, structured work order and pass it to Dispatch",
    "Log the original request and classification for PM audit and review",
  ],
  "pm-dispatch": [
    "Receive structured work orders from Triage or PM intake",
    "Match to preferred vendors by trade, asset, and availability",
    "Confirm estimated arrival window and send tenant notification",
    "Track job status and escalate if the vendor goes unresponsive",
    "Close out the work order and log completion notes automatically",
  ],
  "pm-aria": [
    "Pull satisfaction scores and open work order counts by tenant each cycle",
    "Detect score drops above a configured threshold within a rolling window",
    "Correlate drops with open tickets, aging work orders, or recent lease events",
    "Surface at-risk tenants with root cause context and days since last contact",
    "Draft outreach or PM escalation summaries ready for review",
  ],
  "pm-clause": [
    "Parse executed leases for landlord obligations, response windows, and SLAs",
    "Monitor open work orders against each tenant's contracted service terms",
    "Detect breaches the moment the contracted window is exceeded",
    "Generate a breach alert with time elapsed, tenant info, and obligation text",
    "Draft a remedy summary or notice response for PM sign-off",
  ],
  "pm-sentinel": [
    "Score each lease for renewal probability using utilization, satisfaction, and lease economics",
    "Detect risk triggers — satisfaction drops, utilization decline, co-tenancy changes",
    "Alert the leasing team when probability falls below the configured threshold",
    "Package operating context: satisfaction history, utilization data, and market comps",
    "Refresh scores every 6 hours and surface changes in the risk leaderboard",
  ],
  "pm-scout": [
    "Ingest badge, sensor, and access data by floor and suite on a weekly schedule",
    "Calculate utilization as a percentage of lease capacity for each space",
    "Identify floors and suites averaging below the configured threshold",
    "Generate the weekly utilization report and deliver to PM and leasing teams",
    "Flag significant week-over-week changes for immediate review",
  ],
  "pm-groundskeeper": [
    "Build the 90-day PM calendar from system type, age, and service history",
    "Identify vendor availability and send scheduling requests in advance",
    "Create structured work orders for each scheduled service before it is due",
    "Track completion and flag any missed appointments for rescheduling",
    "Surface the upcoming 30-day schedule in a weekly PM digest",
  ],
  "pm-lobby": [
    "Receive pre-clearance requests from tenants via email or portal",
    "Issue visitor credentials and send building access instructions",
    "Reserve parking and notify the lobby and security desk",
    "Log all pre-cleared visitors for same-day security briefing",
    "Flag unregistered arrivals and alert the PM or security team",
  ],
  "pm-pulse": [
    "Analyze occupancy patterns by day and time across the current week",
    "Identify low-engagement windows where programming could drive traffic",
    "Generate activation suggestions aligned to tenant demographics",
    "Draft the PM communication and queue it for review before distribution",
    "Track event attendance and satisfaction lift after each activation",
  ],
  "pm-ledger": [
    "Pull financials, occupancy, and work order activity from VTS and connected systems",
    "Assemble the owner report using the configured template and delivery schedule",
    "Process month-end billing by consolidating charges, credits, and adjustments",
    "Flag exceptions and discrepancies requiring PM review before distribution",
    "Deliver the final report or invoice package on schedule without manual intervention",
  ],
  "pm-carbon": [
    "Connect to building systems and utility accounts to pull energy, water, and waste data",
    "Calculate consumption benchmarks against portfolio and market peers",
    "Flag anomalies — consumption spikes or equipment inefficiencies",
    "Assemble the ESG disclosure report on the configured schedule",
    "Deliver the report to the sustainability team and flag items requiring action",
  ],
  "pm-coi": [
    "Track COI expiration dates across all tenants and vendors in real time",
    "Send renewal requests 30, 14, and 7 days before each expiration",
    "Follow up by email until a compliant certificate is received or the PM escalates",
    "Log received certificates and flag submissions that fail coverage requirements",
    "Generate a compliance summary showing current, pending, and expired COIs",
  ],
}

// ─── Left Panel: Agent List ───────────────────────────────────────────────────

function AgentListItem({
  agent,
  selected,
  onSelect,
}: {
  agent: AgentDef
  selected: boolean
  onSelect: () => void
}) {
  const Icon = agent.icon
  const off = !agentIsOn(useAiControls(), agent.id)
  return (
    <button
      onClick={agent.available ? onSelect : undefined}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all",
        agent.available ? "cursor-pointer" : "cursor-default opacity-60",
        selected
          ? "bg-primary/10 text-primary"
          : "hover:bg-muted/60 text-foreground"
      )}
    >
      <div className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
        selected ? "bg-primary/10 border-primary/20" : "bg-muted/60 border-border/50"
      )}>
        <Icon className={cn("h-4 w-4", selected ? "text-primary" : "text-muted-foreground")} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate">
          {agent.name}
        </p>
        <p className="text-xxs text-muted-foreground leading-snug">{agent.tagline}</p>
      </div>
      <div className="shrink-0 flex items-center gap-1">
        {off && agent.available && <Badge size="sm" variant="neutral">Off</Badge>}
        {agent.active && !off && (
          <span className="h-1.5 w-1.5 rounded-full bg-success" />
        )}
        {!agent.available && (
          <Lock className="h-3 w-3 text-muted-foreground/40" />
        )}
      </div>
    </button>
  )
}

// ─── Center Panel: Agent Detail ───────────────────────────────────────────────

const AGENT_STATS: Record<string, { label: string; value: string }[]> = {
  "deal-capture": [
    { label: "Deals created",   value: "12" },
    { label: "Stage updates",   value: "8"  },
    { label: "Sources watched", value: "5"  },
  ],
  "space-match": [
    { label: "Deals ranked",  value: "9"  },
    { label: "Spaces scored", value: "34" },
    { label: "Clarifications", value: "2" },
  ],
  "tour-agent": [
    { label: "Tours scheduled", value: "6" },
    { label: "Tours logged",    value: "4" },
    { label: "Pending",         value: "2" },
  ],
  "deal-health": [
    { label: "Stale deals",  value: "14" },
    { label: "Duplicates",   value: "2"  },
    { label: "Expired leases", value: "1" },
  ],
  "doc-drafting": [
    { label: "Docs drafted",  value: "14" },
    { label: "Policy flags",  value: "3"  },
    { label: "Exported",      value: "9"  },
  ],
  "proposal-builder": [
    { label: "Proposals built", value: "7"  },
    { label: "Deals active",    value: "14" },
    { label: "Updated today",   value: "2"  },
  ],
  "scenario-modeling": [
    { label: "Scenarios run",  value: "18" },
    { label: "Deals modeled",  value: "6"  },
    { label: "Structures saved", value: "11" },
  ],
  "approval-readiness": [
    { label: "Packages ready", value: "3"  },
    { label: "Pending review", value: "2"  },
    { label: "Approved",       value: "8"  },
  ],
  "deal-intelligence": [
    { label: "Packages built",  value: "11" },
    { label: "Risks flagged",   value: "4"  },
    { label: "Comps pulled",    value: "38" },
  ],
  "counsel-handoff": [
    { label: "Packages sent",   value: "6"  },
    { label: "Flags raised",    value: "9"  },
    { label: "Avg turnaround",  value: "1.2d" },
  ],
  "negotiation-guidance": [
    { label: "Redlines tracked",  value: "84" },
    { label: "Drift detected",    value: "7"  },
    { label: "Recommendations",   value: "23" },
  ],
  "deal-momentum": [
    { label: "Flagged this week", value: "6"   },
    { label: "Drafts acted on",   value: "58%" },
    { label: "Rejected",          value: "1"   },
  ],
  "execution-management": [
    { label: "Leases executed",  value: "5"  },
    { label: "Packages routed",  value: "8"  },
    { label: "Items resolved",   value: "11" },
  ],
  "operational-handoff": [
    { label: "Handoffs complete",  value: "5"  },
    { label: "Tasks created",      value: "58" },
    { label: "Dates loaded",       value: "34" },
  ],
  "data-writeback": [
    { label: "Terms extracted",    value: "112" },
    { label: "Discrepancies",      value: "3"   },
    { label: "Systems synced",     value: "4"   },
  ],
}

function buildAboutText(agent: AgentDef, steps: string[]) {
  const parts: string[] = [agent.name, agent.tagline, "", agent.description]
  if (agent.impact) parts.push("", agent.impact)
  if (agent.capabilities.length) {
    parts.push("", "Capabilities")
    agent.capabilities.forEach((c, i) => parts.push(`${i + 1}. ${c}`))
  }
  if (steps.length) {
    parts.push("", "How it works")
    steps.forEach((s, i) => parts.push(`${i + 1}. ${s}`))
  }
  return parts.join("\n")
}

function AboutTab({ agent, onCopy, copied }: { agent: AgentDef; onCopy?: () => void; copied?: boolean }) {
  const steps = WORKFLOW_STEPS[agent.id] ?? []
  return (
    <div className="space-y-6">
      {/* Description + impact */}
      <div className="space-y-3">
        <div className="flex items-center justify-between mb-3">
          <p className="text-lg font-semibold text-foreground">About</p>
          {onCopy && (
            <Button variant="outline" size="sm" className="h-7 gap-1.5" onClick={onCopy}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          )}
        </div>
        <p className="text-sm text-foreground leading-relaxed">{agent.description}</p>
        {agent.impact && (
          <div className="flex items-start gap-2.5 rounded-xl bg-primary/5 border border-primary/15 px-4 py-3">
            <Zap className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
            <p className="text-sm text-foreground leading-snug">{agent.impact}</p>
          </div>
        )}
      </div>

      {/* Capabilities */}
      <div className="space-y-2">
        <p className="text-lg font-semibold text-foreground mb-3">Capabilities</p>
        {agent.capabilities.map((cap, i) => (
          <div key={i} className="flex items-start gap-3 rounded-xl border border-border/60 px-4 py-3 bg-muted/20">
            <div className="h-5 w-5 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
              <span className="text-xxs font-semibold text-primary">{i + 1}</span>
            </div>
            <p className="text-sm text-foreground leading-snug">{cap}</p>
          </div>
        ))}
      </div>

      {/* How it works */}
      {steps.length > 0 && (
        <div className="space-y-2">
          <p className="text-lg font-semibold text-foreground mb-3">How it works</p>
          {steps.map((step, i) => (
            <div key={i} className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/20 px-4 py-3">
              <div className="h-5 w-5 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-xxs font-semibold text-primary">{i + 1}</span>
              </div>
              <p className="text-sm text-foreground leading-snug">{step}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function RunRow({ run, defaultOpen = false }: { run: AgentRun; defaultOpen?: boolean }) {
  const [open, setOpen] = React.useState(defaultOpen)
  const cfg = STATUS_CONFIG[run.status]
  const StatusIcon = cfg.icon
  return (
    <div className={cn("rounded-xl border transition-all", open ? "border-border bg-muted/30" : "border-border/60 hover:bg-muted/40 hover:border-border")}>
      <button
        className="w-full flex items-start gap-3 px-4 py-3 text-left"
        onClick={() => setOpen(o => !o)}
      >
        <StatusIcon className={cn("h-4 w-4 mt-0.5 shrink-0", cfg.color, run.status === "running" && "animate-spin")} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground leading-snug">{run.title}</p>
          <p className="text-xxs text-muted-foreground mt-0.5">
            {run.dealId ? (
              <Button variant="link" size="sm" className="h-auto p-0" onClick={e => { e.stopPropagation(); window.location.hash = `#/deals?deal=${run.dealId}` }}>{run.asset}</Button>
            ) : run.asset}
            {" · "}{run.time}
          </p>
          {!open && run.summary && <p className="text-xs text-muted-foreground mt-1 leading-snug">{run.summary}</p>}
        </div>
        <ChevronRight className={cn("h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5 transition-transform", open && "rotate-90")} />
      </button>
      {open && (
        <div className="px-4 pb-3 pt-0 border-t border-border/60">
          {run.status === "running" && (
            <div className="flex items-center gap-2 py-2">
              <Loader2 className="h-3.5 w-3.5 text-primary animate-spin" />
              <p className="text-xs text-muted-foreground">Running now — results will appear when complete.</p>
            </div>
          )}
          {run.status === "pending" && (
            <p className="text-xs text-muted-foreground py-2">{run.summary ?? "Queued and waiting to run."}</p>
          )}
          {run.status === "complete" && run.output && (
            <div className="mt-2 space-y-3">
              <p className="text-xs text-foreground leading-relaxed whitespace-pre-line">{run.output}</p>
              {run.actionLabel && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className={cn("gap-1.5 h-7 px-3", run.actionKind ==="confirm"&&"bg-primary")}
                    onClick={() => { if (run.dealId) window.location.hash = `#/deals?deal=${run.dealId}` }}
                  >{run.actionLabel}</Button>
                  {run.actionKind !== "review" && <Button size="sm" variant="outline" className="h-7 px-3">Dismiss</Button>}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ActivityDetailTab({ agentId }: { agentId: string }) {
  const runs = ALL_RUNS.filter(r => r.agentId === agentId)
  if (runs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <Activity className="h-6 w-6 text-muted-foreground/30 mb-2" />
        <p className="text-sm text-muted-foreground">No runs yet</p>
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <p className="text-lg font-semibold text-foreground mb-3">Recent runs</p>
      {runs.map((run, i) => <RunRow key={run.id} run={run} defaultOpen={i === 0 && run.status === "complete"} />)}
    </div>
  )
}

export function AgentDetailPanel({ agent }: { agent: AgentDef }) {
  const [tab, setTab] = React.useState("about")
  const [copied, setCopied] = React.useState(false)
  const Icon = agent.icon
  function handleCopy() {
    const steps = WORKFLOW_STEPS[agent.id] ?? []
    navigator.clipboard.writeText(buildAboutText(agent, steps))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!agent.available) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-64 text-center px-6">
        <div className="h-12 w-12 rounded-2xl bg-muted/60 border border-border/50 flex items-center justify-center mb-4">
          <Icon className="h-6 w-6 text-muted-foreground/50" />
        </div>
        <p className="text-base font-medium text-foreground mb-1">{agent.name}</p>
        <p className="text-sm text-muted-foreground mb-4 max-w-xs leading-relaxed">{agent.description}</p>
        <Badge variant="secondary" className="gap-1">
          <Lock className="h-3 w-3" />
          Coming Soon
        </Badge>
      </div>
    )
  }

  const stats = AGENT_STATS[agent.id] ?? []

  return (
    <div className="flex flex-col h-full">
      {/* Agent header */}
      <div className="flex items-center gap-3 mb-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 shrink-0">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-xl font-semibold text-foreground">{agent.name}</p>
            {agent.active && (
              <Badge variant="success">Active</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">{agent.tagline}</p>
        </div>
      </div>

      {/* Stats */}
      {stats.length > 0 && (
        <div className="grid grid-cols-3 gap-2 mb-5">
          {stats.map(s => (
            <div key={s.label} className="rounded-xl bg-muted/40 border border-border/60 px-3 py-3 text-center">
              <p className="eyebrow text-xs text-muted-foreground mb-1">{s.label}</p>
              <p className="text-2xl font-medium text-foreground">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab} className="w-full flex flex-col flex-1 min-h-0">
        <TabsList variant="line">
          <TabsTrigger value="about">About</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>
        <div className="flex-1 overflow-y-auto">
          <TabsContent value="about"    className="mt-0"><AboutTab agent={agent} onCopy={handleCopy} copied={copied} /></TabsContent>
          <TabsContent value="activity" className="mt-0"><ActivityDetailTab agentId={agent.id} /></TabsContent>
        </div>
      </Tabs>
    </div>
  )
}

// ─── Full Page Activity Tab ───────────────────────────────────────────────────

const PAGE_SIZE = 8

const ACTIVITY_FILTER_DEFS: FilterDef[] = [
  {
    key: "agent",
    label: "Agent",
    options: AGENTS.map(a => ({ label: a.name, value: a.id })),
  },
  {
    key: "status",
    label: "Status",
    options: [
      { label: "Complete", value: "complete" },
      { label: "Running",  value: "running"  },
      { label: "Queued",   value: "pending"  },
    ],
  },
]

function FullActivityTab() {
  const [activeFilters, setActiveFilters] = React.useState<Record<string, string[]>>({})
  const [page, setPage] = React.useState(0)

  function toggleFilter(key: string, value: string) {
    setActiveFilters(f => toggleFilterValue(f, key, value))
  }
  function clearFilter(key: string) {
    setActiveFilters(f => clearFilterKey(f, key))
  }
  function clearAll() { setActiveFilters({}) }

  const filtered = ALL_RUNS.filter(r => {
    const agents   = activeFilters["agent"]  ?? []
    const statuses = activeFilters["status"] ?? []
    return (agents.length   === 0 || agents.includes(r.agentId)) &&
           (statuses.length === 0 || statuses.includes(r.status))
  })

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)
  const paged = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)

  React.useEffect(() => { setPage(0) }, [activeFilters])

  return (
    <div className="rounded-2xl bg-card/70 backdrop-blur-md border border-border/70 p-5">
      {/* Header */}
      <div className="mb-5">
        <p className="eyebrow text-xs text-muted-foreground mb-1">Activity</p>
        <h2 className="text-xl font-semibold text-foreground">Recent agent runs</h2>
      </div>

      {/* Filters */}
      <div className="mb-5">
        <FilterBar
          filters={ACTIVITY_FILTER_DEFS}
          active={activeFilters}
          onToggle={toggleFilter}
          onClear={clearFilter}
          onClearAll={clearAll}
        />
      </div>

      {/* Runs */}
      <div className="flex flex-col gap-2 mb-4">
        {paged.length === 0 ? (
          <div className="flex items-center justify-center py-10">
            <p className="text-sm text-muted-foreground">No runs match the current filters</p>
          </div>
        ) : (
          paged.map(run => <RunRow key={run.id} run={run} />)
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t border-border/60">
          <p className="text-xs text-muted-foreground">
            {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} of {filtered.length} runs
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Grid card ───────────────────────────────────────────────────────────────

function AgentGridCard({ agent, onClick }: { agent: AgentDef; onClick: () => void }) {
  const Icon = agent.icon
  return (
    <button
      onClick={onClick}
      className="group text-left rounded-2xl bg-card/70 backdrop-blur-md border border-border/70 p-5 flex flex-col gap-3 hover:border-primary/40 hover:bg-card transition-colors"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 shrink-0">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        {agent.active && (
          <Badge variant="success" className="shrink-0">Active</Badge>
        )}
        {!agent.available && (
          <Badge variant="secondary" className="shrink-0 gap-1">
            <Lock className="h-3 w-3" />
            Soon
          </Badge>
        )}
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold text-foreground leading-snug">{agent.name}</p>
        <p className="text-xs text-muted-foreground mt-1 leading-relaxed line-clamp-2">{agent.tagline}</p>
      </div>
    </button>
  )
}

// ─── Agent modal ─────────────────────────────────────────────────────────────

function AgentModal({ agent, onClose }: { agent: AgentDef; onClose: () => void }) {
  const [copied, setCopied] = React.useState(false)
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])
  function handleCopy() {
    const steps = WORKFLOW_STEPS[agent.id] ?? []
    navigator.clipboard.writeText(buildAboutText(agent, steps))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-background/60 backdrop-blur-sm" />
      <div
        className="relative z-10 w-full max-w-lg max-h-[85vh] rounded-2xl bg-card border border-border/70 shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between p-5 pb-4 border-b border-border/50 shrink-0">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            {(() => { const Icon = agent.icon; return (
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 shrink-0">
                <Icon className="h-5 w-5 text-primary" />
              </div>
            )})()}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-base font-semibold text-foreground">{agent.name}</p>
                {agent.active && <Badge variant="success">Active</Badge>}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{agent.tagline}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 shrink-0" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="overflow-y-auto p-5">
          <AboutTab agent={agent} onCopy={handleCopy} copied={copied} />
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function AgentsPage({ className, defaultAgentId, defaultView, onViewChange }: { className?: string; defaultAgentId?: string; defaultView?: "list" | "grid"; onViewChange?: (v: "list" | "grid") => void }) {
  const [tab, setTab] = React.useState(() => takeAgentsTabRequest() ?? "catalog")
  const [viewMode, setViewMode] = React.useState<"list" | "grid">(defaultView ?? "list")

  function setView(v: "list" | "grid") {
    setViewMode(v)
    onViewChange?.(v)
  }
  const [listOpen, setListOpen] = React.useState(true)
  const [pmListOpen, setPmListOpen] = React.useState(true)
  const [selectedId, setSelectedId] = React.useState<string | null>(defaultAgentId ?? null)
  const [mobileShowDetail, setMobileShowDetail] = React.useState(false)
  const [modalAgentId, setModalAgentId] = React.useState<string | null>(null)

  const ALL_AGENT_DEFS = [...AGENTS, ...PM_AGENTS]
  const selectedAgent = ALL_AGENT_DEFS.find(a => a.id === selectedId) ?? AGENTS[0]
  const modalAgent = ALL_AGENT_DEFS.find(a => a.id === modalAgentId) ?? null

  function selectAgent(id: string) {
    setSelectedId(id)
    setMobileShowDetail(true)
  }

  return (
    <div className={cn("flex flex-col gap-4", className)}>

      {/* Top bar */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* Mobile back button */}
        {mobileShowDetail && tab === "catalog" && viewMode === "list" && (
          <Button variant="ghost" size="sm" className="md:hidden gap-1.5 -ml-1 shrink-0"
            onClick={() => setMobileShowDetail(false)}>
            <ArrowLeft className="h-4 w-4" />
            Agents
          </Button>
        )}
        <Tabs value={tab} onValueChange={v => setTab(v as typeof tab)} className={cn("w-full", mobileShowDetail && viewMode === "list" && "hidden md:flex")}>
          <TabsList variant="line">
            <TabsTrigger value="catalog">Agents</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="ml-auto shrink-0"><ForwardedEmailDialog /></div>
        {tab === "catalog" && (
          <div className="flex items-center gap-1 shrink-0">
            <Button variant={viewMode === "list" ? "secondary" : "ghost"} size="sm" className="h-7 w-7 p-0" onClick={() => setView("list")}>
              <List className="h-3.5 w-3.5" />
            </Button>
            <Button variant={viewMode === "grid" ? "secondary" : "ghost"} size="sm" className="h-7 w-7 p-0" onClick={() => setView("grid")}>
              <LayoutGrid className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>

      {tab === "activity" && <FullActivityTab />}

      {tab === "settings" && (
        <div className="overflow-y-auto min-h-0 flex-1">
          <AiControlsPanel groups={[
            { title: "LAM agents", agents: AGENTS },
            { title: "PM agents", agents: PM_AGENTS },
          ]} />
        </div>
      )}

      {tab === "catalog" && viewMode === "list" && (
        <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] grid-rows-[1fr] gap-4 flex-1 min-h-0">

          {/* ── Left: Agent list (hidden on mobile when detail is showing) ── */}
          <div className={cn(
            "rounded-2xl bg-card/70 backdrop-blur-md border border-border/70 p-4 flex flex-col gap-2 min-h-0 overflow-y-auto",
            mobileShowDetail ? "hidden md:flex" : "flex"
          )}>
            <Collapsible open={listOpen} onOpenChange={setListOpen}>
              <CollapsibleTrigger className="flex items-center justify-between w-full mb-1 shrink-0">
                <span className="text-sm font-medium text-foreground">LAM Agents</span>
                <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", !listOpen && "-rotate-90")} />
              </CollapsibleTrigger>
              <CollapsibleContent className="flex flex-col gap-1">
                {AGENTS.map(agent => (
                  <AgentListItem
                    key={agent.id}
                    agent={agent}
                    selected={selectedAgent?.id === agent.id}
                    onSelect={() => selectAgent(agent.id)}
                  />
                ))}
              </CollapsibleContent>
            </Collapsible>

            <div>
              <Collapsible open={pmListOpen} onOpenChange={setPmListOpen}>
                <CollapsibleTrigger className="flex items-center justify-between w-full mb-1 shrink-0">
                  <span className="text-sm font-medium text-foreground">PM Agents</span>
                  <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", !pmListOpen && "-rotate-90")} />
                </CollapsibleTrigger>
                <CollapsibleContent className="flex flex-col gap-1">
                  {PM_AGENTS.map(agent => (
                    <AgentListItem
                      key={agent.id}
                      agent={agent}
                      selected={selectedAgent?.id === agent.id}
                      onSelect={() => selectAgent(agent.id)}
                    />
                  ))}
                </CollapsibleContent>
              </Collapsible>
            </div>
          </div>

          {/* ── Right: Agent detail (hidden on mobile when list is showing) ── */}
          <div className={cn(
            "rounded-2xl bg-card/70 backdrop-blur-md border border-border/70 p-5 overflow-y-auto min-h-0",
            mobileShowDetail ? "flex flex-col" : "hidden md:flex md:flex-col"
          )}>
            <AgentDetailPanel key={selectedAgent?.id} agent={selectedAgent!} />
          </div>

        </div>
      )}

      {tab === "catalog" && viewMode === "grid" && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <p className="text-base font-semibold text-foreground">LAM Agents</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {AGENTS.map(agent => (
                <AgentGridCard key={agent.id} agent={agent} onClick={() => setModalAgentId(agent.id)} />
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-base font-semibold text-foreground">PM Agents</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {PM_AGENTS.map(agent => (
                <AgentGridCard key={agent.id} agent={agent} onClick={() => setModalAgentId(agent.id)} />
              ))}
            </div>
          </div>
        </div>
      )}

      {modalAgent && <AgentModal agent={modalAgent} onClose={() => setModalAgentId(null)} />}
    </div>
  )
}
