// Downloads rows as a CSV file the user can open in Excel. Used by the table export menus.
export function downloadCsv(filename: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const cell = (v: string | number | null | undefined) => {
    let s = v == null ? "" : String(v)
    // Exports use ISO dates (YYYY-MM-DD), as the legacy API does.
    const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s)
    if (us) s = `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const text = [header, ...rows].map(r => r.map(cell).join(",")).join("\n")
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }))
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
