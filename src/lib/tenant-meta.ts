// Tenant industry and parent company lookups. Kept free of imports so the leases page can use them without a cycle.

const INDUSTRY_TENANTS: Record<string, string[]> = {
  "Financial services": [
    "Acadian Asset Mgmt", "American Express", "Apollo Global Mgmt", "Blackrock", "Blackstone", "Blackstone Inc.",
    "Charles Schwab", "Citi", "Citi Private Bank", "Citigroup", "Deutsche Bank", "Fidelity Investments", "First Republic",
    "Goldman Sachs", "HSBC Holdings", "Invesco", "JPMorgan Chase", "KKR & Co.", "MFS Investment Mgmt", "Morgan Stanley",
    "Nuveen", "Pacific Wealth Management", "Putnam Investments", "State Street Corp", "The Carlyle Group Inc.",
    "Truist Financial", "Vantage Point Capital LP", "Wellington Mgmt", "Wells Fargo", "Equifax",
  ],
  "Insurance": ["Aon plc", "John Hancock", "Liberty Mutual", "Liberty Mutual (Berk)", "Marsh & McLennan"],
  "Technology": [
    "Adobe Systems", "Amazon Web Services", "Brightcove", "ByteDance", "Cloudflare", "Cloudflare (WTC)", "Databricks",
    "DocuSign", "Dropbox Inc.", "F5 Networks", "GE Digital", "LinkedIn", "Meta Platforms", "Microsoft", "NCR Corporation",
    "OpenAI", "Rapid7", "Ripple Labs", "Snap Inc.", "Stripe", "Tableau Software", "Twitter/X (Pyramid)", "Uber Technologies",
    "Lyft", "DraftKings", "Spotify (WTC)",
  ],
  "Legal services": ["Arthur & Brennan LLP", "Latham & Watkins", "Skadden Arps", "Sullivan & Cromwell LLP"],
  "Professional services": ["Accenture", "Deloitte LLP", "Ernst & Young", "KPMG", "McKinsey & Co.", "PwC"],
  "Healthcare": ["Abbott Laboratories", "Biogen", "CVS Health Corporation", "Meridian Health Partners", "Pfizer", "Vertex Pharmaceuticals"],
  "Retail": ["Amazon.com Inc.", "Whole Foods Market", "Zappos.com LLC", "Gap Inc.", "L'Oreal USA", "Levi Strauss", "Nordstrom", "PVH Corp", "REI Co-op", "Wayfair Inc.", "Grainger"],
  "Transportation": ["Alaska Airlines", "Delta Air Lines", "Expeditors Intl", "Norfolk Southern", "United Airlines"],
  "Media and telecom": ["Audible, Inc.", "Twitch Interactive", "Conde Nast", "Conde Nast (WTC)", "Cox Enterprises", "T-Mobile", "Verizon", "Verizon Media"],
  "Consumer goods": ["Kraft Heinz"],
  "Hospitality": ["Hyatt Hotels"],
  "Energy and materials": ["Exelon", "Weyerhaeuser"],
}

export const TENANT_INDUSTRY: Record<string, string> = Object.fromEntries(
  Object.entries(INDUSTRY_TENANTS).flatMap(([industry, names]) => names.map(n => [n, industry]))
)

export const INDUSTRIES = [...Object.keys(INDUSTRY_TENANTS), "Other"]

export const TENANT_PARENT: Record<string, string> = {
  "Amazon.com Inc.": "Amazon.com, Inc.",
  "Amazon Web Services": "Amazon.com, Inc.",
  "Whole Foods Market": "Amazon.com, Inc.",
  "Audible, Inc.": "Amazon.com, Inc.",
  "Zappos.com LLC": "Amazon.com, Inc.",
  "Twitch Interactive": "Amazon.com, Inc.",
  "Blackrock": "BlackRock, Inc.",
  "Blackstone": "Blackstone Inc.",
  "Citi": "Citigroup Inc.",
  "Citi Private Bank": "Citigroup Inc.",
  "Citigroup": "Citigroup Inc.",
  "Conde Nast": "Advance Publications",
  "Conde Nast (WTC)": "Advance Publications",
  "Liberty Mutual (Berk)": "Liberty Mutual",
  "LinkedIn": "Microsoft",
  "Tableau Software": "Salesforce, Inc.",
  "Twitter/X (Pyramid)": "X Corp.",
  "Verizon Media": "Verizon",
  "John Hancock": "Manulife Financial",
}

export function stripLocation(name: string) {
  return name.replace(/\s*\(.*?\)\s*/g, "").trim()
}

export function tenantMeta(tenant: string) {
  return {
    parent: TENANT_PARENT[tenant] ?? stripLocation(tenant),
    industry: TENANT_INDUSTRY[tenant] ?? "Other",
  }
}

