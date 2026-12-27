// Security overview from real signals only: admin accounts (2FA, status, last sign-in, password age)
// and the audit log (sign-ins, sensitive actions). Failed sign-ins are not recorded by the backend.
import React, { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Info, KeyRound, ShieldCheck, ShieldOff } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { Avatar, KPICard, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { CountTabs, RefreshButton } from "@/components/ui/Toolbar";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { AuditDrawer } from "@/components/system/AuditDrawer";
import { systemApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { actionLabel } from "@/api/permissions";
import { ago, dateTime, num } from "@/api/format";
import type { SecurityAdminRow, SecurityFlag } from "@/api/types";

const FLAG_LABELS: Record<SecurityFlag, { label: string; color: string; bg: string }> = {
  no_2fa: { label: "2FA off", color: C.orange, bg: C.orangeLight },
  never_signed_in: { label: "Never signed in", color: C.textSecondary, bg: C.bg },
  dormant: { label: "Dormant", color: C.textSecondary, bg: C.bg },
  old_password: { label: "Old password", color: C.red, bg: C.redLight },
  no_role: { label: "No role", color: C.orange, bg: C.orangeLight },
};

type Filter = "all" | "flagged" | "no_2fa" | "inactive";

export function SecurityCommandPage() {
  const { can } = useAuth();
  const q = useQuery({ queryKey: ["system", "security"], queryFn: systemApi.security });
  const [filter, setFilter] = useState<Filter>("flagged");
  const [openId, setOpenId] = useState<number | null>(null);

  if (q.isPending) return <LoadingBlock />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data;

  const rows = d.admin_list.filter((a: SecurityAdminRow) =>
    filter === "flagged" ? a.is_active && a.flags.length > 0
      : filter === "no_2fa" ? a.is_active && !a.two_factor_enabled
      : filter === "inactive" ? !a.is_active
      : true);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs px-4 py-2.5 rounded-xl border flex-1" style={{ background: C.bg, borderColor: C.border, color: C.textSecondary }}>
          <Info size={14} className="shrink-0" />
          {t("Built from admin accounts and the audit log. Failed sign-in attempts are not recorded by the server, so they are not shown.")}
        </div>
        <RefreshButton busy={q.isFetching} onClick={() => q.refetch()} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard title={t("Active admins")} value={num(d.admins.active)} sub={`${d.admins.super_admins} ${t("super admins")} · ${d.admins.inactive} ${t("inactive")}`}
          icon={<ShieldCheck size={16} />} accent={C.green} />
        <KPICard title={t("Without 2FA")} value={num(d.admins.without_2fa)} sub={t("Active admins who sign in with a password only")}
          icon={<ShieldOff size={16} />} accent={d.admins.without_2fa ? C.orange : C.green} />
        <KPICard title={t("Passwords older than")} value={`${num(d.admins.old_password)}`} sub={`${d.policy.password_max_age_days} ${t("days (or never changed)")}`}
          icon={<KeyRound size={16} />} accent={d.admins.old_password ? C.red : C.green} />
        <KPICard title={t("Sign-ins (30 days)")} value={num(d.logins.last_30d)} sub={`${d.logins.last_24h} ${t("in 24h")} · ${d.logins.distinct_ips_30d} ${t("IP addresses")}`}
          icon={<ShieldCheck size={16} />} accent={C.blueMid} />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h3 className="text-sm font-bold" style={{ color: C.textPrimary }}>{t("Admin account hygiene")}</h3>
          <CountTabs value={filter} onChange={setFilter} tabs={[
            { key: "flagged", label: "Needs attention", count: d.admin_list.filter(a => a.is_active && a.flags.length).length },
            { key: "no_2fa", label: "2FA off", count: d.admins.without_2fa },
            { key: "inactive", label: "Inactive", count: d.admins.inactive },
            { key: "all", label: "All", count: d.admins.total },
          ]} />
        </div>
        <TableWrapper>
          <thead><tr><Th>{t("Admin")}</Th><Th>{t("Role")}</Th><Th>{t("Status")}</Th><Th>{t("Last sign-in")}</Th><Th>{t("Password age")}</Th><Th>{t("Flags")}</Th></tr></thead>
          <tbody>
            {rows.length === 0 ? <EmptyRow cols={6} label="Nothing to show here." /> : rows.map(a => (
              <tr key={a.id}>
                <Td><div className="flex items-center gap-2"><Avatar name={a.name} size={24} />
                  <div><div className="font-medium" dir="auto">{a.name}</div><div className="text-[11px]" style={{ color: C.textMuted }} dir="ltr">{a.email}</div></div></div></Td>
                <Td><span className="text-xs font-mono">{a.is_super_admin ? t("Super admin") : a.roles.join(", ") || "—"}</span></Td>
                <Td><StatusBadge status={a.is_active ? "active" : "inactive"} /></Td>
                <Td>{a.last_login_at ? <span className="text-xs" title={dateTime(a.last_login_at)}>{ago(a.last_login_at)}</span>
                  : <span className="text-xs" style={{ color: C.textMuted }}>{t("Never")}</span>}</Td>
                <Td><span className="text-xs">{a.password_age_days !== null ? `${a.password_age_days} ${t("days")}` : "—"}</span>
                  {!a.password_changed_at && <span className="block text-[10px]" style={{ color: C.textMuted }}>{t("never changed")}</span>}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {a.flags.length === 0 ? <span className="text-xs" style={{ color: C.greenText }}>{t("OK")}</span>
                      : a.flags.map(f => (
                        <span key={f} className="text-[11px] px-1.5 py-0.5 rounded" style={{ background: FLAG_LABELS[f].bg, color: FLAG_LABELS[f].color }}>{t(FLAG_LABELS[f].label)}</span>
                      ))}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrapper>
        <p className="text-[11px]" style={{ color: C.textMuted }}>
          {t("Dormant: no sign-in for")} {d.policy.dormant_after_days} {t("days")}. {t("Dashboard sessions expire after")} {d.policy.access_token_hours} {t("hours")}.{" "}
          {can("dashboard.system.view") && <Link to="/system/permissions" className="underline" style={{ color: C.blueMid }}>{t("Manage admin accounts")}</Link>}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: C.textPrimary }}>
              <AlertTriangle size={14} color={C.orange} /> {t("Recent sensitive actions")}
            </h3>
            <span className="text-xs" style={{ color: C.textMuted }}>{num(d.sensitive.last_30d)} {t("in the last 30 days")}</span>
          </div>
          <TableWrapper>
            <thead><tr><Th>{t("When")}</Th><Th>{t("Admin")}</Th><Th>{t("Action")}</Th><Th>{t("IP address")}</Th></tr></thead>
            <tbody>
              {d.sensitive.recent.length === 0 ? <EmptyRow cols={4} label="No sensitive actions recorded." /> : d.sensitive.recent.map(r => (
                <tr key={r.id} className="cursor-pointer hover:bg-slate-50/60" onClick={() => setOpenId(r.id)}>
                  <Td><span className="text-xs" title={dateTime(r.created_at)}>{ago(r.created_at)}</span></Td>
                  <Td>{r.admin.name ?? `#${r.admin.id}`}</Td>
                  <Td><span className="block text-xs font-medium">{actionLabel(r.action ?? "")}</span>
                    <span className="text-[11px] font-mono" style={{ color: C.textMuted }}>{r.action}{r.subject_type ? ` · ${r.subject_type} #${r.subject_id ?? "—"}` : ""}</span></Td>
                  <Td><span className="font-mono text-xs" dir="ltr">{r.ip ?? "—"}</span></Td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
          {d.sensitive.by_action_30d.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {d.sensitive.by_action_30d.map(a => (
                <span key={a.action} className="text-[11px] px-2 py-0.5 rounded-full border" style={{ borderColor: C.border, color: C.textSecondary }}>
                  {actionLabel(a.action)} <b style={{ color: C.textPrimary }}>{a.total}</b>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-bold" style={{ color: C.textPrimary }}>{t("Recent sign-ins")}</h3>
          <div className="rounded-xl border divide-y" style={{ background: C.card, borderColor: C.border }}>
            {d.logins.recent.length === 0 ? <div className="p-4 text-xs" style={{ color: C.textMuted }}>{t("No sign-ins recorded.")}</div>
              : d.logins.recent.map(l => (
                <button key={l.id} onClick={() => setOpenId(l.id)} className="w-full flex items-center gap-2 px-3 py-2 text-start hover:bg-slate-50/60" style={{ borderColor: C.border }}>
                  <Avatar name={l.admin.name ?? "?"} size={22} />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium truncate">{l.admin.name ?? `#${l.admin.id}`}</div>
                    <div className="text-[11px] font-mono" style={{ color: C.textMuted }} dir="ltr">{l.ip ?? "—"}</div>
                  </div>
                  <span className="text-[11px]" style={{ color: C.textSecondary }} title={dateTime(l.created_at)}>{ago(l.created_at)}</span>
                </button>
              ))}
          </div>
          <Link to="/system/audit" className="text-xs font-semibold" style={{ color: C.blueMid }}>{t("Open the full audit log")}</Link>
        </div>
      </div>

      <AuditDrawer id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
