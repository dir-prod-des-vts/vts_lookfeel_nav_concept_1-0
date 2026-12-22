import React from "react"
import ReactDOM from "react-dom/client"
import "./index.css"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CheckCircle2, AlertTriangle, Clock, Building2, TrendingUp, Star, Bell } from "lucide-react"
import { BADGE_GUIDE, BADGE_ROLES, BADGE_SIZES, type BadgeRole, type BadgeVariant } from "@/lib/badge-guide"

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-8">
      <span className="w-32 shrink-0 pt-2 eyebrow text-xs text-muted-foreground">{label}</span>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  )
}

const ROLE_ORDER: BadgeRole[] = ["status", "category", "label", "count", "emphasis", "unused"]
const VARIANTS = Object.keys(BADGE_GUIDE) as BadgeVariant[]

function App() {
  const [isDark, setIsDark] = React.useState(false)

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark)
  }, [isDark])

  return (
    <div className="min-h-screen bg-background text-foreground px-10 py-12 font-sans">
      {/* Header */}
      <div className="flex items-start justify-between mb-12">
        <div>
          <p className="eyebrow text-xs text-muted-foreground mb-1">VTS design system</p>
          <h1 className="text-3xl font-semibold text-foreground">Badge</h1>
          <p className="mt-2 text-sm text-muted-foreground max-w-prose">
            Small labels for status, category, stage and counts. Every variant has one job; the guide below is generated from src/lib/badge-guide.ts, which the lint guard enforces.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setIsDark(d => !d)}>
          {isDark ? "Light mode" : "Dark mode"}
        </Button>
      </div>

      <div className="flex flex-col gap-10">

        {/* Variants */}
        <section>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.07em] text-primary mb-6">01 · Variants and when to use them</p>
          <div className="flex flex-col gap-10">
            {ROLE_ORDER.map(role => {
              const names = VARIANTS.filter(v => BADGE_GUIDE[v].role === role)
              if (names.length === 0) return null
              return (
                <div key={role} className="flex flex-col gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-foreground">{BADGE_ROLES[role].title}</h2>
                    <p className="text-sm text-muted-foreground max-w-prose">{BADGE_ROLES[role].blurb}</p>
                  </div>
                  <div className="flex flex-col divide-y divide-border rounded-xl border">
                    {names.map(v => {
                      const g: (typeof BADGE_GUIDE)[BadgeVariant] = BADGE_GUIDE[v]
                      return (
                        <div key={v} className="grid grid-cols-[10rem_1fr_1fr] gap-6 px-4 py-4">
                          <div className="flex flex-col items-start gap-2">
                            <span className="font-mono text-xs text-muted-foreground">{v}</span>
                            <div className="flex flex-wrap gap-2">
                              {g.examples.map(e => <Badge key={e} variant={v}>{e}</Badge>)}
                            </div>
                          </div>
                          <div className="flex flex-col gap-1">
                            <p className="text-sm font-medium text-foreground">{g.summary}</p>
                            {g.useFor.length > 0 && <p className="text-sm text-muted-foreground">Use for: {g.useFor.join(", ")}.</p>}
                          </div>
                          <p className="text-sm text-muted-foreground">{g.avoid}</p>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <div className="border-t border-border" />

        {/* Sizes */}
        <section>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.07em] text-primary mb-6">Sizes</p>
          <div className="flex flex-col gap-4">
            {(Object.keys(BADGE_SIZES) as (keyof typeof BADGE_SIZES)[]).map(sz => (
              <Row key={sz} label={sz}>
                <Badge size={sz} variant="secondary">{sz === "icon" ? "3" : "Proposal"}</Badge>
                <span className="text-sm text-muted-foreground">{BADGE_SIZES[sz].spec}. {BADGE_SIZES[sz].useFor}.</span>
              </Row>
            ))}
          </div>
        </section>

        <div className="border-t border-border" />

        {/* With icons */}
        <section>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.07em] text-primary mb-6">02 · With icons</p>
          <Row label="leading icon">
            <Badge variant="success"><CheckCircle2 data-icon="inline-start" />Executed</Badge>
            <Badge variant="warning"><Clock data-icon="inline-start" />Pending review</Badge>
            <Badge variant="destructive"><AlertTriangle data-icon="inline-start" />Critical date</Badge>
            <Badge variant="outline"><Building2 data-icon="inline-start" />Class A</Badge>
          </Row>
          <div className="mt-5" />
          <Row label="trailing icon">
            <Badge variant="info">Trending<TrendingUp data-icon="inline-end" /></Badge>
            <Badge variant="secondary">Featured<Star data-icon="inline-end" /></Badge>
            <Badge variant="outline">Alerts<Bell data-icon="inline-end" /></Badge>
          </Row>
        </section>

        <div className="border-t border-border" />

        {/* Deal status badges */}
        <section>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.07em] text-primary mb-6">03 · Stage, status and type in context</p>
          <Row label="deal stage">
            <Badge variant="secondary">Prospect</Badge>
            <Badge variant="secondary">Touring</Badge>
            <Badge variant="secondary">Proposal</Badge>
            <Badge variant="secondary">LOI</Badge>
            <Badge variant="secondary">Lease out</Badge>
            <Badge variant="neutral">Dead</Badge>
          </Row>
          <div className="mt-5" />
          <Row label="lease status">
            <Badge variant="success">In place</Badge>
            <Badge variant="info">Committed</Badge>
            <Badge variant="warning">Subleased</Badge>
            <Badge variant="neutral">Expired</Badge>
          </Row>
          <div className="mt-5" />
          <Row label="space type">
            <Badge variant="outline">Listed</Badge>
            <Badge variant="outline">Sublease</Badge>
            <Badge variant="outline">Committed lease</Badge>
          </Row>
        </section>

        <div className="border-t border-border" />

        {/* In context: table row */}
        <section>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.07em] text-primary mb-6">04 · Real-world: lease table</p>
          <Row label="table rows">
            <div className="w-full max-w-2xl border rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Tenant</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Building</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Expiration</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { tenant: "Acme Corp", building: "101 Park Ave", expiry: "Dec 31, 2029", badge: <Badge variant="success">Active</Badge> },
                    { tenant: "Globex LLC", building: "Tower SF", expiry: "Mar 15, 2025", badge: <Badge variant="warning"><Clock data-icon="inline-start" />Expiring</Badge> },
                    { tenant: "Initech Inc", building: "One World", expiry: "Jan 1, 2025", badge: <Badge variant="destructive"><AlertTriangle data-icon="inline-start" />Critical</Badge> },
                    { tenant: "Umbrella Co", building: "Park Place", expiry: "Jun 30, 2027", badge: <Badge variant="info">Renewal sent</Badge> },
                  ].map(row => (
                    <tr key={row.tenant} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-medium">{row.tenant}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.building}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.expiry}</td>
                      <td className="px-4 py-3">{row.badge}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Row>
        </section>

        <div className="border-t border-border" />

        {/* Notification count */}
        <section>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.07em] text-primary mb-6">05 · Notification count</p>
          <Row label="count badges">
            <div className="relative inline-flex">
              <Button variant="outline" size="icon"><Bell /></Button>
              <Badge size="sm" variant="destructive" className="absolute -top-1.5 -right-1.5 min-w-4">3</Badge>
            </div>
            <div className="relative inline-flex">
              <Button variant="outline">Critical dates</Button>
              <Badge size="sm" variant="destructive" className="absolute -top-1.5 -right-1.5 min-w-4">12</Badge>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm">Deals needing attention</span>
              <Badge variant="destructive">5</Badge>
            </div>
          </Row>
        </section>

      </div>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById("root")!).render(<App />)
