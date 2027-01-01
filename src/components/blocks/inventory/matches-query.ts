// Synced from reimagined @ 6cb94c6e (design-system/src/blocks/inventory/matches-query.ts). Edit only to fix imports.
// Case- and accent-insensitive, so "montreal" finds "Montréal".
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function matchesQuery(query: string, ...fields: string[]) {
  const needle = normalize(query.trim());
  return fields.some((field) => normalize(field).includes(needle));
}
