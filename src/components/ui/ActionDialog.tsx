// Small confirm dialog used for admin actions that need a reason or amount.
import React, { useEffect } from "react";
import { X, RefreshCw, AlertCircle } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";

export function ActionDialog({
  open, title, description, confirmLabel, danger, busy, error, wide, onConfirm, onClose, children,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  error?: string | null;
  /** For dialogs that hold a list or table. */
  wide?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(15,23,42,0.45)" }}
      onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`w-full rounded-2xl border shadow-xl max-h-[92vh] overflow-y-auto ${wide ? "max-w-3xl" : "max-w-md"}`}
        style={{ background: C.card, borderColor: C.border }}>
        <div className="flex items-start justify-between px-5 pt-5">
          <div>
            <h3 className="text-base font-semibold" style={{ color: C.textPrimary }}>{title}</h3>
            {description && <p className="text-xs mt-1" style={{ color: C.textSecondary }}>{description}</p>}
          </div>
          <button onClick={onClose} disabled={busy} aria-label={t("Close")} className="opacity-60 hover:opacity-100">
            <X size={16} color={C.textSecondary} />
          </button>
        </div>
        <form className="px-5 pb-5 pt-4 space-y-4" onSubmit={e => { e.preventDefault(); if (!busy) onConfirm(); }}>
          {children}
          {error && (
            <div role="alert" className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg" style={{ background: C.redLight, color: C.red }}>
              <AlertCircle size={13} className="shrink-0" /> {error}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={busy}
              className="px-3.5 py-2 rounded-lg border text-xs font-semibold" style={{ borderColor: C.border, color: C.textPrimary }}>
              {/* "Cancel" beside a red "Cancel batch" would read as the same thing. */}
              {t(danger ? "Back" : "Cancel")}
            </button>
            <button type="submit" disabled={busy}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5"
              style={{ background: danger ? C.red : C.gold, opacity: busy ? 0.7 : 1 }}>
              {busy && <RefreshCw size={12} className="animate-spin" />}
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="text-xs font-semibold block mb-1.5" style={{ color: C.textSecondary }}>{children}</label>;
}

export const inputStyle = () => ({ borderColor: C.border, background: C.bg, color: C.textPrimary });
export const inputCls = "w-full px-3 py-2 rounded-lg border text-sm outline-none";
