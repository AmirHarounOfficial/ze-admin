// Loading, error, empty and pagination UI for pages backed by the admin API.
import React from "react";
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, Lock, RefreshCw } from "lucide-react";
import { C, _lang } from "@/theme";
import { t } from "@/i18n";
import { ApiError } from "@/api/client";

export function LoadingBlock({ label = "Loading…", height = 160 }: { label?: string; height?: number }) {
  return (
    <div className="flex items-center justify-center gap-2 text-xs rounded-xl border"
      style={{ height, background: C.card, borderColor: C.border, color: C.textMuted }}>
      <RefreshCw size={14} className="animate-spin" /> {t(label)}
    </div>
  );
}

export function ErrorBlock({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const forbidden = error instanceof ApiError && error.status === 403;
  const message = error instanceof ApiError ? error.message : t("Something went wrong");
  return (
    <div className="flex flex-col items-center justify-center gap-2 text-center p-8 rounded-xl border"
      style={{ background: C.card, borderColor: C.border }}>
      {forbidden ? <Lock size={22} color={C.orange} /> : <AlertCircle size={22} color={C.red} />}
      <div className="text-sm font-semibold" style={{ color: C.textPrimary }}>
        {forbidden ? t("You don't have access to this section") : t("Could not load data")}
      </div>
      <div className="text-xs max-w-md" style={{ color: C.textSecondary }}>{t(message)}</div>
      {onRetry && !forbidden && (
        <button onClick={onRetry} className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold"
          style={{ borderColor: C.border, color: C.textPrimary, background: C.bg }}>
          <RefreshCw size={12} /> {t("Try again")}
        </button>
      )}
    </div>
  );
}

export function EmptyRow({ cols, label = "No records found." }: { cols: number; label?: string }) {
  return (
    <tr>
      <td colSpan={cols} className="text-center py-10 text-sm" style={{ color: C.textMuted }}>
        <Inbox size={18} className="mx-auto mb-2 opacity-60" />
        {t(label)}
      </td>
    </tr>
  );
}

export function Pager({ page, lastPage, total, onChange }: {
  page: number; lastPage: number; total: number; onChange: (page: number) => void;
}) {
  const rtl = _lang === "ar";
  const Prev = rtl ? ChevronRight : ChevronLeft;
  const Next = rtl ? ChevronLeft : ChevronRight;
  const btn = (disabled: boolean) => ({
    borderColor: C.border, background: C.card, color: disabled ? C.textMuted : C.textPrimary, opacity: disabled ? 0.5 : 1,
  });
  return (
    <div className="flex items-center justify-between text-xs pt-1" style={{ color: C.textSecondary }}>
      <span>{t("Page")} {page} {t("of")} {Math.max(lastPage, 1)} · {total} {t("records")}</span>
      <div className="flex items-center gap-1">
        <button disabled={page <= 1} onClick={() => onChange(page - 1)}
          className="w-7 h-7 rounded flex items-center justify-center border" style={btn(page <= 1)} aria-label={t("Previous page")}>
          <Prev size={14} />
        </button>
        <button disabled={page >= lastPage} onClick={() => onChange(page + 1)}
          className="w-7 h-7 rounded flex items-center justify-center border" style={btn(page >= lastPage)} aria-label={t("Next page")}>
          <Next size={14} />
        </button>
      </div>
    </div>
  );
}
