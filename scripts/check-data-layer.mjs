// Doc vault and Abstraction screens read and write data only through src/api hooks.
// Fails when a component imports store state or mutators from src/data, or calls fetch directly.
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

const ROOTS = ["src/components"]
const AREA = /(doc-vault|doc-upload|abstraction|abstract|document-viewer)/
const FORBIDDEN = /\b(getSnapshot|subscribe|useSyncExternalStore|queryTasks|queryDocSets|querySubtable|deleteDocument|requestDownload|simulateFailure|resetStore|resetDocVault|resetAbstraction)\b/

const files = []
const walk = d => { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) && AREA.test(p) && files.push(p) } }
ROOTS.forEach(walk)

const bad = []
for (const f of files) {
  const src = readFileSync(f, "utf8")
  src.split("\n").forEach((line, i) => {
    if (/^\s*\/\//.test(line)) return
    const importsStore = /from "@\/data\/(doc-vault|abstraction)"/.test(line) && FORBIDDEN.test(line)
    if (importsStore || (FORBIDDEN.test(line) && /@\/data\//.test(src) && /^\s*(getSnapshot|subscribe)\b/.test(line.trim()))) bad.push(`${f}:${i + 1} store state or mutator in a component: ${line.trim()}`)
    if (/\bfetch\(/.test(line)) bad.push(`${f}:${i + 1} direct fetch in a component: ${line.trim()}`)
  })
  // Multi line imports from the stores
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from "@\/data\/(?:doc-vault|abstraction)"/g)) {
    const hit = m[1].match(FORBIDDEN)
    if (hit) bad.push(`${f}: imports ${hit[0]} from a store`)
  }
}
if (bad.length) { console.error(bad.join("\n")); process.exit(1) }
console.log(`data layer ok: ${files.length} files checked`)
