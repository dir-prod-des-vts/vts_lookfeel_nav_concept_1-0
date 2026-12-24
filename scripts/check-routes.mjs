// Live mode needs the real API routes. src/api/routes.ts ships placeholders (`__ROUTE_<name>__`).
// Run this before a live build: it fails while any placeholder is left. Also fails if a real route string
// is found anywhere in src/, so they stay out of the public repo.
// The patterns below are built from pieces on purpose, so this file does not spell the routes out itself.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

const live = process.argv.includes("--live")
const files = []
const walk = d => { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) && files.push(p) } }
walk("src")

const pieces = [["/ap", "i/ho", "rse"], ["/report", "ing/"], ["pdf_", "exports"], ["/lease_", "abstract/"], ["/document_", "vault/"]]
const REAL = new RegExp(pieces.map(p => p.join("").replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|"))

const bad = []
for (const f of files) {
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    if (REAL.test(line)) bad.push(`${f}:${i + 1} real route string: ${line.trim().slice(0, 100)}`)
  })
}
if (live) {
  const left = readFileSync("src/api/routes.ts", "utf8").match(/__ROUTE_\w+__/g) ?? []
  if (left.length) bad.push(`src/api/routes.ts still has ${new Set(left).size} placeholder route(s): replace them with the real routes (see the route key page)`)
}
if (bad.length) { console.error(bad.join("\n")); process.exit(1) }
console.log(live ? "routes ok for live" : `routes ok: no real route strings in ${files.length} files`)
