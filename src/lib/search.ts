/** True when any text, number or boolean field on the row contains the search text. */
export function matchesSearch(row: object, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return Object.values(row).some(
    v => (typeof v === "string" || typeof v === "number" || typeof v === "boolean") && String(v).toLowerCase().includes(needle),
  )
}
