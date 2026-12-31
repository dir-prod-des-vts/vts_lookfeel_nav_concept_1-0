// A hand-off from other pages to the add budget form: the form reads it when it opens, so a budget can start
// from a scenario or a space instead of a blank form.

export interface BudgetPrefill {
  /** Where the terms came from, shown at the top of the form. */
  source: string
  label?: string
  /** Asset name, short or full. */
  asset?: string
  /** Floor and suite, for the spaces picker. */
  floor?: string
  suite?: string
  size?: number
  /** Base rent in $/sf/yr. */
  rent?: number
  /** Term in months. */
  term?: number
  /** Tenant improvement allowance in $/sf. */
  ti?: number
  /** Free rent in months. */
  freeRent?: number
}

let pending: BudgetPrefill | null = null

export const setBudgetPrefill = (p: BudgetPrefill | null) => { pending = p }
export const peekBudgetPrefill = () => pending
export const clearBudgetPrefill = () => { pending = null }

/** Stores the prefill and opens the add budget form. The page reads the route, so setting the hash is enough. */
export function openBudgetFormWith(p: BudgetPrefill) {
  pending = p
  const raw = window.location.hash.replace(/^#\//, "").split("?")[0].split("/")
  const asset = raw[1] || "vts-tower"
  window.location.hash = `/budgets/${asset}?budget=new&nav=expanded&mode=full`
}

/** Pulls a term in months out of text like "120 months" or "10 years". Returns undefined when it cannot tell. */
export function monthsFromTerm(term: string | undefined): number | undefined {
  if (!term) return undefined
  const m = term.match(/(\d+(?:\.\d+)?)\s*(yr|year|y\b|mo|month|m\b)?/i)
  if (!m) return undefined
  const n = Number(m[1])
  return /^y/i.test(m[2] ?? "") ? Math.round(n * 12) : Math.round(n)
}
