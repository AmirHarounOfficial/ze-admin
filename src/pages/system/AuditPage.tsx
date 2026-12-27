// Admin audit log (admin_action_logs): filters, pager and a detail drawer with the JSON context.
import React, { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Info, X } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { Stat, SearchBar, TableWrapper, Th, Td, Avatar, SkeletonRow } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { AuditDrawer, auditSubjectLink } from "@/components/system/AuditDrawer";
import { ExportButton } from "@/components/ui/ExportButton";
import { systemApi } from "@/api/endpoints";
import { auditCsv } from "@/api/exports";
import { actionLabel } from "@/api/permissions";
import { ago, dateTime, num } from "@/api/format";
import { useDebounced } from "@/api/useDebounced";
import type { AuditListParams } from "@/api/types";

const ACTION_TONES: Record<string, { bg: string; text: string }> = {
  auth: { bg: C.bg, text: C.textSecondary },
  access: { bg: C.purpleLight, text: C.purple },
  system: { bg: C.purpleLight, text: C.purple },
  finance: { bg: C.orangeLight, text: C.orange },
  customer: { bg: C.blueLight, text: C.blueMid },
  refund: { bg: C.orangeLight, text: C.orange },
  payout: { bg: C.greenLight, text: C.greenText },
  marketer_withdrawal: { bg: C.greenLight, text: C.greenText },
  treasury: { bg: C.blueLight, text: C.blueMid },
  review: { bg: C.redLight, text: C.red },
};

export function AuditPage() {
  const [adminId, setAdminId] = useState("");
  const [action, setAction] = useState("");
  const [subjectType, setSubjectType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);
  const debounced = useDebounced(search, 350);

  const params: AuditListParams = {
    admin_id: adminId ? Number(adminId) : undefined, action: action || undefined, subject_type: subjectType || undefined,
    from: from || undefined, to: to || undefined, search: debounced || undefined, page, per_page: 25,
  };
  const meta = useQuery({ queryKey: ["system", "audit", "meta"], queryFn: systemApi.auditMeta });
  const list = useQuery({ queryKey: ["system", "audit", params], queryFn: () => systemApi.audit(params), placeholderData: keepPreviousData });

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const filtered = adminId || action || subjectType || from || to || search;
  const cols = 6;

  if (meta.isError && list.isError) return <ErrorBlock error={list.error} onRetry={() => { meta.refetch(); list.refetch(); }} />;

  const s = meta.data?.stats;
  const actionOptions = [{ value: "", label: "All actions" }, ...(meta.data?.action_groups ?? []).flatMap(g => [
    { value: g.group, label: `${g.group} · ${t("all")} (${g.total})` },
    ...g.actions.map(a => ({ value: a.action, label: `   ${actionLabel(a.action)} (${a.total})` })),
  ])];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={t("Entries (last 24h)")} value={s ? num(s.last_24h) : "…"} />
        <Stat label={t("Changes (last 7 days)")} value={s ? num(s.writes_7d) : "…"} color={C.orange} />
        <Stat label={t("Admins active (7 days)")} value={s ? num(s.admins_7d) : "…"} color={C.green} />
        <Stat label={t("Total entries")} value={s ? num(s.total) : "…"} />
      </div>

      <div className="flex items-center gap-2 text-xs px-4 py-2.5 rounded-xl border" style={{ background: C.bg, borderColor: C.border, color: C.textSecondary }}>
        <Info size={14} className="shrink-0" />
        {t("Every change made from this dashboard is recorded here with the old and new values. Successful sign-ins are recorded; failed sign-in attempts are not.")}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex-1 min-w-[220px]"><SearchBar placeholder={t("Search action, admin, IP, record ID or details…")} value={search} onChange={reset(setSearch)} /></div>
        <FilterSelect label="Admin" value={adminId} onChange={reset(setAdminId)}
          options={[{ value: "", label: "All admins" }, ...(meta.data?.admins ?? []).map(a => ({ value: String(a.id), label: `${a.name}${a.deleted ? " ✕" : ""} (${a.total})` }))]} />
        <FilterSelect label="Action" value={action} onChange={reset(setAction)} options={actionOptions} />
        <FilterSelect label="Record type" value={subjectType} onChange={reset(setSubjectType)}
          options={[{ value: "", label: "All record types" }, { value: "none", label: "No record" }, ...(meta.data?.subject_types ?? []).map(st => ({ value: st, label: st }))]} />
        <input type="date" value={from} onChange={e => reset(setFrom)(e.target.value)} aria-label={t("From")}
          className="px-2 py-1.5 rounded-lg border text-xs" style={{ borderColor: C.border, background: C.card, color: C.textPrimary }} />
        <input type="date" value={to} onChange={e => reset(setTo)(e.target.value)} aria-label={t("To")}
          className="px-2 py-1.5 rounded-lg border text-xs" style={{ borderColor: C.border, background: C.card, color: C.textPrimary }} />
        {filtered && (
          <button onClick={() => { setAdminId(""); setAction(""); setSubjectType(""); setFrom(""); setTo(""); setSearch(""); setPage(1); }}
            className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border" style={{ borderColor: C.border, color: C.textSecondary }}>
            <X size={12} /> {t("Clear filters")}
          </button>
        )}
        <RefreshButton busy={list.isFetching} onClick={() => { list.refetch(); meta.refetch(); }} />
        <ExportButton sheet={auditCsv} load={paging => systemApi.audit({ ...params, ...paging })} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>{t("When")}</Th><Th>{t("Admin")}</Th><Th>{t("Action")}</Th><Th>{t("Record")}</Th><Th>{t("IP address")}</Th><Th>{t("Details")}</Th></tr></thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label={filtered ? "No entries match these filters." : "No audit entries yet."} />
              : list.data.data.map(r => {
                const tone = ACTION_TONES[r.action.split(".")[0]] ?? { bg: C.blueLight, text: C.blueMid };
                const link = auditSubjectLink(r.action, r.subject_type, r.subject_id);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/60 transition-colors cursor-pointer" onClick={() => setOpenId(r.id)}>
                    <Td><span className="text-xs" title={dateTime(r.created_at)}>{ago(r.created_at)}</span>
                      <span className="block text-[11px] font-mono" style={{ color: C.textMuted }}>{dateTime(r.created_at)}</span></Td>
                    <Td><div className="flex items-center gap-2"><Avatar name={r.admin.name ?? "?"} size={22} />
                      <span>{r.admin.name ?? `#${r.admin.id}`}</span></div></Td>
                    <Td>
                      <span className="block text-xs font-medium">{actionLabel(r.action)}</span>
                      <span className="inline-block mt-0.5 text-[11px] px-1.5 py-0.5 rounded font-mono" style={{ background: tone.bg, color: tone.text }}>{r.action}</span>
                    </Td>
                    <Td>{r.subject_type ? (
                      <span className={`font-mono text-xs ${link ? "underline underline-offset-2" : ""}`} style={{ color: link ? C.blueMid : C.textSecondary }}>
                        {t(r.subject_type)} #{r.subject_id ?? "—"}
                      </span>) : <span style={{ color: C.textMuted }}>—</span>}</Td>
                    <Td><span className="font-mono text-xs" dir="ltr">{r.ip ?? "—"}</span></Td>
                    <Td><span className="text-xs" style={{ color: r.has_payload ? C.blueMid : C.textMuted }}>{r.has_payload ? t("View details") : t("View")}</span></Td>
                  </tr>
                );
              })}
          </tbody>
        </TableWrapper>
      )}
      {list.data && list.data.meta.total > 0 && (
        <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />
      )}

      <AuditDrawer id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
