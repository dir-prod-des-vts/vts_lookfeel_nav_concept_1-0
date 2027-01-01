import {
  calculateCashFlow,
  type BaseRent, type BudgetInputs, type CashFlowInput, type CostItem, type EscalationItem, type OtherRevenue, type ReimbursableExpense,
} from "@/lib/budget-profile-data"
import { COST_TYPES, OTHER_TYPES, labelOf, month, pos, toAnnualPsf, type CostType, type CurrentValues } from "@/lib/proposal-form-model"

/** Turns one term of the form into the cash flow input and the line items the proposal cards and details read. */
export function buildBudget(v: CurrentValues, area: number, term: number, discountRate: number): Pick<BudgetInputs, "cashFlow" | "lineItems"> {
  // Base rent periods: each runs until the next one starts.
  const steps = v.baseRents
    .map((r, i) => ({ start: i === 0 ? 1 : month(r.beginIn), rent: toAnnualPsf(pos(r.rent), r.period, area) }))
    .filter(s => s.rent > 0 && s.start <= term)
    .sort((a, b) => a.start - b.start)
  const baseRents: BaseRent[] = steps.map((s, i) => {
    const next = steps[i + 1]?.start ?? term + 1
    return { beginIn: s.start, duration: Math.max(1, next - s.start), period: "monthly", rent: s.rent, yearlyTotal: s.rent * area, monthlyTotal: (s.rent * area) / 12 }
  })
  const escalations: EscalationItem[] = v.escalations
    .filter(e => pos(e.escalation))
    .map(e => ({ beginIn: month(e.beginIn, 13), escalation: pos(e.escalation), escalationType: e.escalationType, recurrenceInterval: e.recurrence === "12" ? 12 : 0 }))
  const freeRents = v.freeRents
    .filter(f => pos(f.duration))
    .map(f => ({ beginIn: month(f.beginIn), duration: Math.round(pos(f.duration)), freeRentType: f.freeRentType, percentage: Math.min(100, pos(f.percentage) || 100) }))

  // What the tenant pays back, per area unit per year, by recovery method. A row with no growth of its own uses the term's.
  const termGrowth = pos(v.expenseGrowth)
  const reimbursableExpenses: ReimbursableExpense[] = v.expenses
    .map(e => {
      const expense = e.period === "rsf/month" ? pos(e.amount) * 12 : pos(e.amount)
      const recovered = e.recoveryMethod === "net" ? expense
        : e.recoveryMethod === "modified_gross" ? Math.max(0, expense - pos(e.expenseStop))
        : e.recoveryMethod === "amount" ? pos(e.recoveryAmount) : 0
      const method: ReimbursableExpense["recoveryMethod"] = e.recoveryMethod === "modified_gross" ? "modified gross" : e.recoveryMethod
      return { label: e.description.trim() || e.type || "Expense", recoveryMethod: method, units: "rsf" as const, amount: recovered, growthRate: e.growth.trim() === "" ? termGrowth : pos(e.growth) }
    })
    .filter(e => e.amount > 0)

  // Percentage rent becomes other income: overage on sales above the breakpoint, growing with sales.
  // A stepped rate runs year ranges, each with its own rate, from the first year it applies.
  const firstYearRent = (baseRents[0]?.rent ?? 0) * area
  const years = Math.max(1, Math.ceil(term / 12))
  const percentageIncome: OtherRevenue[] = v.percentageRents
    .filter(p => pos(p.sales) && (pos(p.rate) || p.steps.some(s => pos(s.rate))))
    .flatMap(p => {
      const growth = pos(p.salesGrowth)
      const minimumAnnual = p.minimumUnit === "month" ? pos(p.minimumGuarantee) * 12 : p.minimumUnit === "rsf/year" ? pos(p.minimumGuarantee) * area : pos(p.minimumGuarantee)
      const stepRows = p.steps.filter(s => pos(s.rate) && pos(s.fromYear)).map(s => ({ from: Math.round(pos(s.fromYear)), rate: pos(s.rate) })).sort((a, b) => a.from - b.from)
      const ranges = [{ from: 1, rate: pos(p.rate) || stepRows[0]?.rate || 0 }, ...stepRows.filter(s => s.from > 1)]
      const start = month(p.beginIn)
      return ranges.map(r => {
        const rate = r.rate / 100
        const sales = pos(p.sales) * Math.pow(1 + growth / 100, Math.max(0, r.from - 1))
        const breakpoint = p.breakpoint === "natural" ? firstYearRent / rate : pos(p.unnaturalBreakpoint)
        const annual = Math.max(Math.max(0, sales - breakpoint) * rate, minimumAnnual)
        return { from: r.from, annual, begin: Math.max(start, (r.from - 1) * 12 + 1) }
      }).map((r, i, all) => {
        const next = all[i + 1]
        return {
          otherRevenueType: "other" as const, label: "Percentage rent", monthly: r.annual / 12, beginIn: r.begin,
          duration: next ? Math.max(1, next.begin - r.begin) : undefined, growthRate: growth,
        } satisfies OtherRevenue
      })
    })
    .filter(x => x.monthly > 0 && years > 0)
  const otherRevenues: OtherRevenue[] = [
    ...v.otherIncome
      .filter(x => pos(x.amount))
      .map(x => {
        const a = pos(x.amount)
        const qty = pos(x.quantity) || 1
        const monthly = x.period === "quantity/month" ? a * qty : x.period === "quantity/year" ? (a * qty) / 12
          : x.period === "rsf/year" ? (a * area) / 12 : x.period === "rsf/month" ? a * area : x.period === "year" ? a / 12 : a
        const label = x.type === "parking" && pos(x.quantity) ? `${pos(x.quantity)} parking spaces` : labelOf(OTHER_TYPES, x.type)
        return { otherRevenueType: x.type, label, monthly, beginIn: month(x.beginIn), duration: pos(x.duration) ? Math.round(pos(x.duration)) : undefined, growthRate: pos(x.growth) }
      }),
    ...percentageIncome,
  ]

  const firstMonthlyRent = ((baseRents[0]?.rent ?? 0) * area) / 12
  const costRows = v.costs.filter(c => pos(c.amount)).map(c => ({
    ...c,
    total: c.unit === "rsf" ? pos(c.amount) * area : c.unit === "months_rent" ? pos(c.amount) * firstMonthlyRent : pos(c.amount),
    m: month(c.occurs),
  }))
  const costCategory: Record<CostType, CostItem["category"]> = { tenant_improvement: "ti", building_improvement: "bi", lease_incentive: "incentive", other_credit: "other" }

  // Commissions depend on rent, so run the cash flow once without them first.
  const cashFlowBase: CashFlowInput = {
    area, term, baseRents, escalationRate: 0, escalations, freeRents, tiTotal: 0, biTotal: 0, incentiveTotal: 0,
    commissions: [], reimbursableExpenses, otherRevenues, discountRate,
    costs: costRows.map(c => ({ category: costCategory[c.type], month: c.m, amount: c.total })),
  }
  const pre = calculateCashFlow(cashFlowBase)
  const commissionCosts: CostItem[] = []
  const commissions = v.commissions.map(c => {
    let amount = 0
    if (c.structure === "%") {
      for (const p of c.periods) {
        const from = month(p.fromYear)
        const to = pos(p.toYear) ? Math.round(pos(p.toYear)) : Math.ceil(term / 12)
        const rate = pos(p.amount) / 100
        for (const y of pre.years.filter(r => r.year >= from && r.year <= to)) {
          const rent = c.freeRent === "exclude_free_rent" ? y.baseRent - y.freeRent : y.baseRent
          amount += (rent + (c.netOrGross === "gross" ? y.recoveries : 0)) * rate
        }
      }
    } else {
      const a = pos(c.amount)
      amount = c.structure === "months" ? (pre.months[0]?.baseRent ?? 0) * a : c.structure === "total" ? a : c.structure === "rsf" ? a * area : a * area * (term / 12)
    }
    if (amount > 0) {
      if (c.method === "split" && pos(c.splitFirst) && pos(c.splitFirst) < 100) {
        const first = amount * (pos(c.splitFirst) / 100)
        commissionCosts.push({ category: "commission", month: month(c.payoutMonth), amount: first })
        commissionCosts.push({ category: "commission", month: month(c.splitSecondMonth), amount: amount - first })
      } else commissionCosts.push({ category: "commission", month: month(c.payoutMonth), amount })
    }
    return {
      repType: c.repType, firm: c.broker.trim(), unit: "percentage" as const, payoutMonth: month(c.payoutMonth),
      commissionScales: c.structure === "%"
        ? c.periods.filter(p => pos(p.amount)).map(p => ({ fromYear: month(p.fromYear), toYear: pos(p.toYear) ? Math.round(pos(p.toYear)) : null, rate: pos(p.amount) }))
        : [],
    }
  })

  const improvement = (type: CostType) => costRows.filter(c => c.type === type).map(c => ({
    label: c.description.trim() || labelOf(COST_TYPES, c.type), allowance: c.unit === "months_rent" ? c.total : pos(c.amount), allowanceUnit: c.unit === "months_rent" ? ("total" as const) : c.unit, occurrenceMonth: c.m,
  }))
  return {
    cashFlow: { ...cashFlowBase, costs: [...(cashFlowBase.costs ?? []), ...commissionCosts] },
    lineItems: {
      baseRents,
      rentEscalations: escalations.map(e => ({
        escalation: e.escalation, escalationType: e.escalationType, recurrenceInterval: e.recurrenceInterval,
        note: `${e.escalationType === "bump" ? `$${e.escalation}/sf/yr` : `${e.escalation}%`} ${e.recurrenceInterval ? "every year" : "once"}, from month ${e.beginIn}`,
      })),
      freeRents,
      tenantImprovements: improvement("tenant_improvement"),
      buildingImprovements: improvement("building_improvement"),
      leaseIncentives: costRows.filter(c => c.type === "lease_incentive" || c.type === "other_credit").map(c => ({
        label: c.description.trim() || labelOf(COST_TYPES, c.type), amount: c.unit === "months_rent" ? c.total : pos(c.amount), unit: c.unit === "months_rent" ? ("total" as const) : c.unit, occurrenceMonth: c.m,
      })),
      commissions,
      reimbursableExpenses,
      otherRevenues,
    },
  }
}

/** Net effective rent when the tenant leaves at the break date: the cash flow cut at that month. Null without a usable break. */
export function nerToTermination(input: CashFlowInput, breakMonth: number): number | null {
  if (!(breakMonth >= 1) || breakMonth >= input.term) return null
  const cut: CashFlowInput = { ...input, term: breakMonth, costs: (input.costs ?? []).filter(c => c.month <= breakMonth) }
  return calculateCashFlow(cut).ner
}

/** Net effective rent spread over the downtime as well as the term. Null without downtime. */
export function nerWithDowntime(ner: number, term: number, downtime: number): number | null {
  return downtime > 0 && term > 0 ? (ner * term) / (term + downtime) : null
}
