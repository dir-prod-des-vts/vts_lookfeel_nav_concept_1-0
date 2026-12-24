// The prototype ships as two versions, each with its own address:
//   #/complete  or  #/full-prototype   the complete prototype  (mode=full)
//   #/docs      or  #/doc-vault-only   Doc vault and Abstraction only  (mode=docs)
// The short addresses redirect to the full ones when the page loads, and the mode stays in the address
// afterwards, so any page inside either version can be bookmarked or shared and opens in the same version.
export const DOCS_ONLY_PAGES = ["doc-vault", "abstraction"]
export const DOCS_ONLY_HASH = "#/doc-vault/vts-tower?nav=expanded&mode=docs"
export const FULL_HASH = "#/dashboard?nav=expanded&mode=full"

const SHORT: Record<string, string> = {
  "#/docs": DOCS_ONLY_HASH,
  "#/doc-vault-only": DOCS_ONLY_HASH,
  "#/complete": FULL_HASH,
  "#/full-prototype": FULL_HASH,
}

const modeOf = (hash: string) => new URLSearchParams(hash.split("?")[1] ?? "").get("mode") === "docs"

if (typeof window !== "undefined") {
  const target = SHORT[window.location.hash.replace(/\/$/, "")]
  if (target) window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}${target}`)
}

export const DOCS_ONLY = typeof window !== "undefined" && modeOf(window.location.hash)

// The version is read once at load, so a pasted address for the other version, or the browser's back button
// across versions, reloads the page into the right one.
if (typeof window !== "undefined") {
  window.addEventListener("hashchange", () => {
    const target = SHORT[window.location.hash.replace(/\/$/, "")]
    if (target) { window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}${target}`); window.location.reload(); return }
    if (modeOf(window.location.hash) !== DOCS_ONLY) window.location.reload()
  })
}
