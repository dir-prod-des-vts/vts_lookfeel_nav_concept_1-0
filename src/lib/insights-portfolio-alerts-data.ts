export interface PortfolioAlert {
  id: number
  title: string
}

export const PORTFOLIO_ALERTS: PortfolioAlert[] = [
  { id: 3101, title: "Leases expiring in the next 90 days" },
  { id: 3102, title: "Tenants more than 30 days in arrears" },
  { id: 3103, title: "Vacancy above portfolio target" },
  { id: 3104, title: "Rent below market by more than 10%" },
  { id: 3105, title: "Large block expiring within 12 months" },
  { id: 3106, title: "Deals stalled for 60+ days" },
  { id: 3107, title: "Missing lease abstraction data" },
  { id: 3108, title: "Options exercisable this quarter" },
]

export const BI_DATA_LATENCY = {
  updatedAt: "Dec 18, 2026 6:00 AM",
  hoursSinceUpdate: 5,
}

export const BI_LATENCY_TOOLTIP =
  "This time indicates how recent BI's data update occurred, hence changes after this time are not yet available in BI."
