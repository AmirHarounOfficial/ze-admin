// "Download CSV" for a list: loads every page of the current filter, then saves one file.
import React, { useState } from "react";
import { useOutletContext } from "react-router";
import { Download, RefreshCw } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ApiError } from "@/api/client";
import { saveCsv } from "@/api/csv";
import { num } from "@/api/format";
import type { CsvSheet } from "@/api/exports";
import type { Paginated } from "@/api/types";

const PER_PAGE = 100;
const MAX_PAGES = 100;

export function ExportButton<T extends { id: number | string }>({ sheet, load }: {
  sheet: CsvSheet<T>;
  /** The list's own request, with the filters now on screen. */
  load: (paging: { page: number; per_page: number }) => Promise<Paginated<T>>;
}) {
  const { showToast } = useOutletContext<RootCtx>();
  const [progress, setProgress] = useState<string | null>(null);

  async function run() {
    setProgress("0%");
    try {
      // By row key: a row added while the pages load moves others to the next page.
      const rows = new Map<string, T>();
      let page = 1, last = 1, total = 0;
      do {
        const result = await load({ page, per_page: PER_PAGE });
        result.data.forEach(row => rows.set(sheet.key?.(row) ?? String(row.id), row));
        ({ last_page: last, total } = result.meta);
        setProgress(`${Math.round((page / Math.max(1, Math.min(last, MAX_PAGES))) * 100)}%`);
      } while (++page <= Math.min(last, MAX_PAGES));

      if (rows.size === 0) return showToast(t("There is nothing to download."));
      saveCsv(sheet.name, sheet.columns.map(([label]) => t(label)), [...rows.values()].map(row => sheet.columns.map(([, cell]) => cell(row))));
      showToast(last > MAX_PAGES
        ? `${t("The file has the first")} ${num(rows.size)} ${t("of")} ${num(total)} ${t("rows. Filter the list to get the rest.")}`
        : `${t("Downloaded rows:")} ${num(rows.size)}`);
    } catch (e) {
      showToast(e instanceof ApiError ? t(e.message) : t("The download failed. Try again."));
    } finally {
      setProgress(null);
    }
  }

  return (
    <button type="button" onClick={run} disabled={progress !== null}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold"
      style={{ background: C.bg, borderColor: C.border, color: C.textPrimary }}>
      {progress === null ? <Download size={13} /> : <RefreshCw size={13} className="animate-spin" />}
      {progress ?? t("Download CSV")}
    </button>
  );
}
