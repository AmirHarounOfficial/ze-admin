// Side drawer showing one admin_action_logs entry with its JSON context (before/after values).
import React, { useEffect } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { X, ExternalLink } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { systemApi } from "@/api/endpoints";
import { actionLabel } from "@/api/permissions";
import { ago, dateTime } from "@/api/format";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { InfoRow } from "@/components/ui/CommonUI";

/** Dashboard page for the record an audit entry points at, when there is one. */
export function auditSubjectLink(action: string, type: string | null, id: number | null): string | null {
  if (!type || !id) return null;
  switch (type) {
    case "User": return `/customers/${id}`;
    case "Provider": return `/providers/registry/${id}`;
    case "Banner": return action === "banner.delete" ? null : `/support/banners/${id}`;
    case "Conversation": return action.startsWith("support.") && action !== "support.chat_viewed" ? `/support/tickets/${id}` : null;
    case "Refund": return "/financial/transactions";
    case "ProviderTransaction":
    case "MarketerWithdraw": return "/financial/payouts";
    case "TreasuryBatch": return `/financial/treasury?tab=batches&batch=${id}`;
    case "TreasuryEntry": return "/financial/treasury?tab=ledger";
    case "TreasuryReconciliation": return "/financial/treasury?tab=reconciliation";
    case "TreasuryAccount":
    case "TreasuryHold": return "/financial/treasury";
    case "Setting": return action.startsWith("finance.") ? "/financial/commissions" : "/system/settings";
    case "Admin":
    case "Role": return action.startsWith("access.") ? "/system/permissions" : null;
    default: return null;
  }
}

type Diff = { key: string; before: unknown; after: unknown };

/** Turns the payload shapes the API writes into rows: {before, after} objects or {field: {from, to}} maps. */
function diffRows(payload: Record<string, unknown>): { rows: Diff[]; rest: Record<string, unknown> } | null {
  const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
  const { before, after, ...rest } = payload as { before?: unknown; after?: unknown };
  if ((before === undefined || before === null || isObj(before)) && (after === undefined || after === null || isObj(after)) && (before || after)) {
    const b = (before ?? {}) as Record<string, unknown>;
    const a = (after ?? {}) as Record<string, unknown>;
    const keys = Array.from(new Set([...Object.keys(b), ...Object.keys(a)]));
    return { rows: keys.map(k => ({ key: k, before: before ? b[k] : undefined, after: after ? a[k] : undefined })), rest };
  }
  const entries = Object.entries(payload);
  if (entries.length && entries.every(([, v]) => isObj(v) && "from" in v && "to" in v)) {
    return { rows: entries.map(([k, v]) => ({ key: k, before: (v as { from: unknown }).from, after: (v as { to: unknown }).to })), rest: {} };
  }
  return null;
}

function show(v: unknown): string {
  if (v === undefined) return "—";
  if (v === null) return "null";
  if (Array.isArray(v)) return v.length ? v.map(x => (typeof x === "object" ? JSON.stringify(x) : String(x))).join(", ") : "[]";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export function AuditDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
  const q = useQuery({ queryKey: ["system", "audit", "entry", id], queryFn: () => systemApi.auditEntry(id!), enabled: id !== null });

  useEffect(() => {
    if (id === null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [id, onClose]);

  if (id === null) return null;
  const e = q.data;
  const diff = e?.payload ? diffRows(e.payload) : null;
  const link = e ? auditSubjectLink(e.action, e.subject_type, e.subject_id) : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" style={{ background: "rgba(15,23,42,0.35)" }}
      onMouseDown={ev => { if (ev.target === ev.currentTarget) onClose(); }}>
      <aside role="dialog" aria-modal="true" aria-label={t("Audit entry")} className="h-full w-full max-w-xl overflow-y-auto border-s shadow-xl"
        style={{ background: C.card, borderColor: C.border }}>
        <div className="flex items-start justify-between px-5 py-4 border-b sticky top-0" style={{ borderColor: C.border, background: C.card }}>
          <div>
            <div className="text-xs font-mono" style={{ color: C.textMuted }}>#{id}</div>
            <h3 className="text-base font-semibold" style={{ color: C.textPrimary }}>{e ? actionLabel(e.action) : t("Audit entry")}</h3>
            {e && <div className="text-[11px] font-mono" style={{ color: C.textMuted }}>{e.action}</div>}
          </div>
          <button onClick={onClose} aria-label={t("Close")} className="opacity-60 hover:opacity-100"><X size={16} color={C.textSecondary} /></button>
        </div>

        <div className="p-5 space-y-5">
          {q.isPending ? <LoadingBlock /> : q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : e && (
            <>
              <div className="rounded-xl border px-4" style={{ borderColor: C.border }}>
                <InfoRow label="Admin" value={<span>{e.admin.name ?? `#${e.admin.id}`}{e.admin.email && <span className="block text-[11px]" style={{ color: C.textMuted }} dir="ltr">{e.admin.email}</span>}</span>} />
                <InfoRow label="When" value={<span title={ago(e.created_at)}>{dateTime(e.created_at)}</span>} />
                <InfoRow label="IP address" value={<span dir="ltr">{e.ip ?? "—"}</span>} mono />
                <InfoRow label="Record" value={e.subject_type ? (
                  link ? <Link to={link} className="inline-flex items-center gap-1 underline underline-offset-2" style={{ color: C.blueMid }}>
                    {t(e.subject_type)} #{e.subject_id} <ExternalLink size={11} />
                  </Link> : <span>{t(e.subject_type)} #{e.subject_id ?? "—"}</span>
                ) : "—"} />
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: C.textMuted }}>{t("Context")}</div>
                {!e.payload ? (
                  <div className="text-xs" style={{ color: C.textMuted }}>{t("This action stored no extra details.")}</div>
                ) : diff ? (
                  <div className="space-y-3">
                    <div className="rounded-xl border overflow-hidden" style={{ borderColor: C.border }}>
                      <table className="w-full text-xs">
                        <thead><tr style={{ background: C.bg }}>
                          <th className="text-start px-3 py-2 font-semibold">{t("Field")}</th>
                          <th className="text-start px-3 py-2 font-semibold">{t("Before")}</th>
                          <th className="text-start px-3 py-2 font-semibold">{t("After")}</th>
                        </tr></thead>
                        <tbody>
                          {diff.rows.map(r => {
                            const changed = show(r.before) !== show(r.after);
                            return (
                              <tr key={r.key} className="border-t align-top" style={{ borderColor: C.border, background: changed ? C.orangeLight + "55" : undefined }}>
                                <td className="px-3 py-2 font-mono" dir="ltr">{r.key}</td>
                                <td className="px-3 py-2 break-all" dir="auto" style={{ color: C.textSecondary }}>{show(r.before)}</td>
                                <td className="px-3 py-2 break-all font-medium" dir="auto">{show(r.after)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    {Object.keys(diff.rest).length > 0 && <JsonBlock value={diff.rest} />}
                  </div>
                ) : <JsonBlock value={e.payload} />}
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

function JsonBlock({ value }: { value: unknown }) {
  return (
    <pre dir="ltr" className="text-[11px] leading-relaxed p-3 rounded-xl border overflow-x-auto whitespace-pre-wrap break-all"
      style={{ background: C.bg, borderColor: C.border, color: C.textPrimary, fontFamily: "'JetBrains Mono', monospace" }}>
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}
