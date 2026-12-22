// Badge compliance guard. Run by `npm run lint`.
// Source of truth: src/lib/badge-guide.ts
//  1. Badge variant literals must exist in the guide and must not be banned.
//  2. Badge className must not set color (bg-, text-<color>, border-<color>); color comes from the variant.
//  3. Badge className must not set size (h-, px-, py-, p-, size-, text-xxs/xs/sm...); use the size prop (default, sm, lg, icon).
//     A deliberate exception needs `badge-ok: <reason>` on the same line or the line above.
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { BADGE_GUIDE } from "../src/lib/badge-guide.ts"

const root = new URL("..", import.meta.url).pathname
const SKIP = new Set(["ui", "_saved"])
const COLOR_CLASS = /(?:^|\s)(?:[\w-]+:)*(?:bg-|border-(?!0|2|4|8|t|b|l|r|x|y|s|e|dashed|solid)|text-(?!xxs|xs|sm|base|lg|xl|\dxl|left|right|center|wrap|nowrap|ellipsis|balance|pretty))[\w/[\].-]+/

const SIZE_CLASS = /(?:^|\s)(?:(?:h|px|py|p|size)-[\d.[]+|text-(?:xxs|xs|sm|base|lg|xl))(?=\s|$)/

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) { if (!SKIP.has(name)) walk(p, out) }
    else if (p.endsWith(".tsx")) out.push(p)
  }
  return out
}

const errors = []
for (const file of walk(join(root, "src"))) {
  const src = readFileSync(file, "utf8")
  const lines = src.split("\n")
  const lineOf = i => src.slice(0, i).split("\n").length
  for (const m of src.matchAll(/<Badge\b((?:[^>{]|\{(?:[^{}]|\{[^{}]*\})*\})*)>/g)) {
    const props = m[1]
    const line = lineOf(m.index)
    const exempt = /badge-ok:/.test(lines[line - 1] ?? "") || /badge-ok:/.test(lines[line - 2] ?? "")
    const where = `${relative(root, file)}:${line}`
    const v = props.match(/\bvariant="([^"]+)"/)
    if (v) {
      const entry = BADGE_GUIDE[v[1]]
      if (!entry) errors.push(`${where}  unknown Badge variant "${v[1]}"`)
      else if (entry.banned) errors.push(`${where}  Badge variant "${v[1]}" is not for badges. ${entry.avoid}`)
    }
    const cn = props.match(/\bclassName="([^"]*)"/)
    if (cn && !exempt && COLOR_CLASS.test(cn[1])) {
      errors.push(`${where}  Badge className sets color ("${cn[1]}"). Pick a variant from src/lib/badge-guide.ts, or add "badge-ok: reason".`)
    }
    if (cn && !exempt && SIZE_CLASS.test(cn[1])) {
      errors.push(`${where}  Badge className sets size ("${cn[1]}"). Use size="sm" | "lg" | "icon", or add "badge-ok: reason".`)
    }
  }
}

if (errors.length) {
  console.error(`Badge guard: ${errors.length} problem(s)\n` + errors.map(e => "  " + e).join("\n"))
  process.exit(1)
}
console.log("Badge guard: ok")
