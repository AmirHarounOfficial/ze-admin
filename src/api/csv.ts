// CSV files written in the browser from rows the API returned.

type Cell = string | number | null | undefined;

/** Quotes a cell and stops spreadsheet programs from running text that starts like a formula. */
function csvCell(value: Cell): string {
  const s = String(value ?? "");
  const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** `name` gets today's date and .csv. */
export function saveCsv(name: string, header: string[], lines: Cell[][]) {
  // The byte order mark makes Excel read Arabic correctly.
  const csv = "\uFEFF" + [header, ...lines].map(r => r.map(csvCell).join(",")).join("\r\n");
  saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${name}-${new Date().toISOString().slice(0, 10)}.csv`);
}
