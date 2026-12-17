// A shareable version of the prototype with only Doc vault and Abstraction in the nav.
// It is chosen by `mode=docs` in the address when the page loads.
export const DOCS_ONLY = typeof window !== "undefined" && new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("mode") === "docs"
export const DOCS_ONLY_PAGES = ["doc-vault", "abstraction"]
export const DOCS_ONLY_HASH = "#/doc-vault/vts-tower?nav=expanded&mode=docs"
export const FULL_HASH = "#/dashboard?nav=expanded"
