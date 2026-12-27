// The signed-in admin's own profile: name (editable), email, roles, dashboard permissions
// and their own audit trail. Email, roles and permissions are managed in Access Control.
import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { useMutation } from "@tanstack/react-query";
import { Activity, CheckCircle2, Edit, KeyRound, LogIn, Save, Shield, ShieldCheck, XCircle } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { InfoCard, InfoRow, OutlineBtn, PrimaryBtn } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { OwnActivity, useActivityStats, useFreshProfile } from "@/components/account/OwnActivity";
import { authApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { session } from "@/api/session";
import { useAuth } from "@/api/useAuth";
import { ALL_PERMISSIONS, PERMISSION_LABELS, permissionArea } from "@/api/permissions";
import { ago, dateTime, num } from "@/api/format";

type Tab = "Overview" | "Permissions" | "Activity";

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?";
}

export function MyProfilePage() {
  const { showToast } = useOutletContext<RootCtx>();
  const navigate = useNavigate();
  const { admin } = useAuth();
  const me = useFreshProfile();
  const stats = useActivityStats();
  const [tab, setTab] = useState<Tab>("Overview");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: (value: string) => authApi.updateProfile({ name: value }),
    onSuccess: profile => {
      session.setAdmin(profile);
      setEditing(false);
      setError(null);
      showToast(t("Profile updated."));
    },
    onError: e => setError(e instanceof ApiError ? (e.fieldErrors.name?.[0] ? t("Enter a name of 2 to 255 characters.") : e.message) : t("Something went wrong")),
  });

  const a = me.data ?? admin;
  if (!a) return me.isError ? <ErrorBlock error={me.error} onRetry={() => me.refetch()} /> : <LoadingBlock label="Loading profile…" />;

  const st = stats.data?.meta.stats;
  const granted = new Set(a.permissions);
  const roleLabel = a.is_super_admin ? t("Super Administrator") : a.roles.map(r => t(r)).join(", ") || t("No role");

  const startEdit = () => { setName(a.name); setError(null); setEditing(true); };
  const submit = () => {
    const v = name.trim();
    if (v.length < 2 || v.length > 255) { setError(t("Enter a name of 2 to 255 characters.")); return; }
    save.mutate(v);
  };

  const tiles = [
    { label: "Actions (30 days)", value: st ? num(st.actions_30d) : "—", sub: st ? `${num(st.actions_total)} ${t("in total")}` : "", icon: <Activity size={16} />, color: C.blueMid, bg: C.blueLight },
    { label: "Sign-ins (30 days)", value: st ? num(st.logins_30d) : "—", sub: st ? `${num(st.distinct_ips_30d)} ${t("IP addresses")}` : "", icon: <LogIn size={16} />, color: C.green, bg: C.greenLight },
    { label: "Permissions", value: a.is_super_admin ? t("All") : num(a.permissions.length), sub: `${t("of")} ${num(ALL_PERMISSIONS.length)}`, icon: <KeyRound size={16} />, color: C.purple, bg: C.purpleLight },
    { label: "Two-factor", value: a.two_factor_enabled ? t("On") : t("Off"), sub: a.two_factor_enabled ? t("Authenticator app") : t("Recommended"), icon: <ShieldCheck size={16} />, color: a.two_factor_enabled ? C.gold : C.orange, bg: a.two_factor_enabled ? C.goldLight : C.orangeLight },
  ];

  const inputStyle = {
    background: C.bg, border: `1px solid ${error ? C.red : C.border}`, borderRadius: 10, padding: "8px 12px",
    fontSize: 14, color: C.textPrimary, outline: "none", minWidth: 260,
  };

  return (
    <div className="space-y-6 w-full">
      <div className="rounded-2xl border overflow-hidden shadow-sm w-full" style={{ background: C.card, borderColor: C.border }}>
        <div className="h-28 relative overflow-hidden"
          style={{ background: `linear-gradient(135deg, ${C.sidebar} 0%, #0a4a7a 50%, ${C.gold}30 100%)` }} />

        <div className="px-6 pb-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between -mt-10 mb-5 gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0 flex-1">
              <div className="w-20 h-20 rounded-2xl border-4 flex items-center justify-center text-2xl font-black shadow-md shrink-0"
                style={{ background: C.sidebar, color: "#fff", borderColor: C.card, boxShadow: `0 0 0 3px ${C.gold}` }}>
                {initials(a.name)}
              </div>
              <div className="flex-1 min-w-0 mb-1">
                {editing ? (
                  <div className="space-y-1">
                    <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && submit()}
                      aria-label={t("Name")} style={inputStyle} dir="auto" autoFocus maxLength={255} />
                    {error && <div className="text-xs" style={{ color: C.red }}>{error}</div>}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-2xl font-bold tracking-tight" style={{ color: C.textPrimary }} dir="auto">{a.name}</h1>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold" style={{ background: C.goldLight, color: C.gold, border: `1px solid ${C.gold}40` }}>
                      {roleLabel}
                    </span>
                  </div>
                )}
                <div className="text-xs mt-1.5 font-medium flex items-center gap-2 flex-wrap" style={{ color: C.textSecondary }}>
                  <span dir="ltr">{a.email}</span>
                  {a.last_login_at && <><span className="opacity-40">•</span><span>{t("Last sign-in")} {ago(a.last_login_at)}</span></>}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 ms-auto shrink-0">
              {editing ? (
                <>
                  <OutlineBtn small onClick={() => { setEditing(false); setError(null); }}>{t("Cancel")}</OutlineBtn>
                  <PrimaryBtn small onClick={submit}><Save size={13} />{save.isPending ? t("Saving…") : t("Save Changes")}</PrimaryBtn>
                </>
              ) : (
                <>
                  <OutlineBtn small onClick={startEdit}><Edit size={13} />{t("Edit name")}</OutlineBtn>
                  <OutlineBtn small onClick={() => navigate("/account/security")}><Shield size={13} />{t("Account Security")}</OutlineBtn>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t" style={{ borderColor: C.border }}>
            {tiles.map(s => (
              <div key={s.label} className="rounded-xl p-3.5 flex items-center gap-3.5 border" style={{ background: C.bg, borderColor: C.border }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: s.bg, color: s.color }}>{s.icon}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-lg font-bold leading-tight truncate" style={{ color: C.textPrimary }}>{s.value}</div>
                  <div className="text-xs font-medium truncate" style={{ color: C.textSecondary }}>{t(s.label)}</div>
                  {s.sub && <div className="text-[10px] truncate" style={{ color: C.textMuted }}>{s.sub}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Overview", label: "Overview" },
        { key: "Permissions", label: "Permissions", count: a.is_super_admin ? ALL_PERMISSIONS.length : a.permissions.length },
        { key: "Activity", label: "Activity Log", count: st?.actions_total },
      ]} />

      {tab === "Overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <InfoCard title="Account">
            <InfoRow label="Name" value={<span dir="auto">{a.name}</span>} />
            <InfoRow label="Email" value={<span dir="ltr">{a.email}</span>} />
            <InfoRow label="Role" value={<span>{roleLabel}</span>} />
            <InfoRow label="Admin since" value={<span>{a.created_at ? dateTime(a.created_at) : "—"}</span>} />
          </InfoCard>
          <InfoCard title="Sign-in">
            <InfoRow label="Last sign-in" value={<span>{a.last_login_at ? dateTime(a.last_login_at) : "—"}</span>} />
            <InfoRow label="From IP address" value={<span className="font-mono" dir="ltr">{a.last_login_ip ?? "—"}</span>} />
            <InfoRow label="Password last changed" value={<span>{a.password_changed_at ? dateTime(a.password_changed_at) : t("Not changed from the dashboard")}</span>} />
            <InfoRow label="Two-factor authentication" value={a.two_factor_enabled ? "On" : "Off"} />
          </InfoCard>
          <div className="lg:col-span-2 text-[11px] px-1" style={{ color: C.textMuted }}>
            {t("Your email, role and permissions are managed by a super admin in Access Control.")}
          </div>
        </div>
      )}

      {tab === "Permissions" && (
        <div className="rounded-xl border overflow-hidden" style={{ background: C.card, borderColor: C.border }}>
          {a.is_super_admin && (
            <div className="px-5 py-3 text-xs border-b" style={{ borderColor: C.border, background: C.goldLight, color: C.textPrimary }}>
              {t("Super admins hold every dashboard permission.")}
            </div>
          )}
          <div className="divide-y" style={{ borderColor: C.border }}>
            {ALL_PERMISSIONS.map(p => {
              const ok = a.is_super_admin || granted.has(p);
              return (
                <div key={p} className="px-5 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium" style={{ color: ok ? C.textPrimary : C.textMuted }}>{t(PERMISSION_LABELS[p])}</div>
                    <div className="text-[11px] font-mono" style={{ color: C.textMuted }}>{permissionArea(p)} · {p}</div>
                  </div>
                  {ok ? <CheckCircle2 size={15} color={C.green} aria-label={t("Granted")} /> : <XCircle size={15} color={C.textMuted} aria-label={t("Not granted")} />}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "Activity" && <OwnActivity />}
    </div>
  );
}
