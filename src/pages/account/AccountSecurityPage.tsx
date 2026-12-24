// Own account security: change password (signs out every other session), two-factor
// authentication with an authenticator app, and recent sign-ins from the audit trail.
import React, { useState } from "react";
import { useOutletContext } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Copy, Download, Eye, EyeOff, KeyRound, Lock, LogIn, Shield } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { OutlineBtn, PrimaryBtn, StatusBadge } from "@/components/ui/CommonUI";
import { LoadingBlock } from "@/components/ui/DataStates";
import { OwnActivity, useFreshProfile } from "@/components/account/OwnActivity";
import { authApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { session } from "@/api/session";
import { useAuth } from "@/api/useAuth";
import { ago, dateTime, num } from "@/api/format";
import { saveBlob } from "@/api/csv";
import type { AdminProfile } from "@/api/types";

const MIN_LENGTH = 8; // same rule as the backend (POST /auth/password)

function errorText(e: unknown): string {
  if (!(e instanceof ApiError)) return t("Something went wrong");
  if (e.code === "invalid_current_password") return t("The current password is incorrect.");
  if (e.code === "invalid_code") return t("The verification code is incorrect.");
  if (e.fieldErrors.password) return t("Use at least 8 characters, different from your current password, and type it twice.");
  if (e.fieldErrors.recovery_code) return t("A recovery code has 12 letters and numbers.");
  if (e.fieldErrors.code) return t("Enter the 6-digit code from your authenticator app.");
  return t(e.message);
}

function Card({ icon, iconBg, title, subtitle, badge, children }: {
  icon: React.ReactNode; iconBg: string; title: string; subtitle?: string; badge?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: C.card, borderColor: C.border }}>
      <div className="px-5 py-4 border-b flex items-center justify-between gap-3" style={{ borderColor: C.border }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: iconBg }}>{icon}</div>
          <div>
            <div className="text-sm font-semibold" style={{ color: C.textPrimary }}>{t(title)}</div>
            {subtitle && <div className="text-xs" style={{ color: C.textMuted }}>{subtitle}</div>}
          </div>
        </div>
        {badge}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function PasswordInput({ label, value, onChange, show, onToggle, autoComplete }: {
  label: string; value: string; onChange: (v: string) => void; show: boolean; onToggle?: () => void; autoComplete: string;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-medium mb-1.5" style={{ color: C.textSecondary }}>{t(label)}</span>
      <span className="relative block">
        <input type={show ? "text" : "password"} value={value} onChange={e => onChange(e.target.value)} autoComplete={autoComplete} dir="ltr"
          className="w-full outline-none focus:ring-1" maxLength={255}
          style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: "9px 40px 9px 12px", fontSize: 13, color: C.textPrimary }} />
        {onToggle && (
          <button type="button" onClick={onToggle} aria-label={t(show ? "Hide password" : "Show password")}
            className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: C.textMuted }}>
            {show ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        )}
      </span>
    </label>
  );
}

function CodeInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input value={value} onChange={e => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code"
      placeholder="123456" aria-label={t("Verification code")} dir="ltr"
      className="font-mono tracking-[0.3em] text-center outline-none"
      style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 12px", fontSize: 15, color: C.textPrimary, width: 150 }} />
  );
}

function ChangePassword() {
  const { showToast } = useOutletContext<RootCtx>();
  const { admin } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checks: [boolean, string][] = [
    [next.length >= MIN_LENGTH, "At least 8 characters"],
    [/[A-Z]/.test(next) && /[a-z]/.test(next), "Upper and lower case letters (recommended)"],
    [/[0-9]/.test(next), "A number (recommended)"],
    [/[^A-Za-z0-9]/.test(next), "A symbol (recommended)"],
  ];

  const change = useMutation({
    mutationFn: () => authApi.changePassword({ current_password: current, password: next, password_confirmation: confirm }),
    onSuccess: res => {
      // Every token issued before the change is now refused; keep this session on the new one.
      session.setToken(res.access_token);
      session.setAdmin(res.admin);
      setCurrent(""); setNext(""); setConfirm(""); setError(null);
      showToast(t("Password changed. Your other sessions were signed out."));
    },
    onError: e => setError(errorText(e)),
  });

  const submit = () => {
    if (!current) return setError(t("Enter your current password."));
    if (next.length < MIN_LENGTH) return setError(t("The new password must have at least 8 characters."));
    if (next === current) return setError(t("The new password must be different from the current one."));
    if (next !== confirm) return setError(t("Passwords do not match"));
    setError(null);
    change.mutate();
  };

  return (
    <Card icon={<Lock size={15} color={C.blueMid} />} iconBg={C.blueLight} title="Change Password"
      subtitle={admin?.password_changed_at ? `${t("Last changed")} ${ago(admin.password_changed_at)}` : t("Changing it signs you out on every other device.")}>
      <div className="space-y-4 max-w-md">
        <PasswordInput label="Current Password" value={current} onChange={setCurrent} show={show} onToggle={() => setShow(s => !s)} autoComplete="current-password" />
        <PasswordInput label="New Password" value={next} onChange={setNext} show={show} autoComplete="new-password" />
        {next && (
          <div className="space-y-1">
            {checks.map(([ok, label]) => (
              <div key={label} className="flex items-center gap-1.5 text-xs" style={{ color: ok ? C.green : C.textMuted }}>
                {ok ? <CheckCircle2 size={11} /> : <AlertCircle size={11} />}{t(label)}
              </div>
            ))}
          </div>
        )}
        <PasswordInput label="Confirm New Password" value={confirm} onChange={setConfirm} show={show} autoComplete="new-password" />
        {error && <div className="text-xs flex items-center gap-1" style={{ color: C.red }}><AlertCircle size={11} />{error}</div>}
        <PrimaryBtn onClick={submit}><KeyRound size={13} />{change.isPending ? t("Saving…") : t("Update Password")}</PrimaryBtn>
      </div>
    </Card>
  );
}

/** New codes, shown once. */
function RecoveryCodes({ codes, onClose }: { codes: string[]; onClose: () => void }) {
  const { showToast } = useOutletContext<RootCtx>();
  const text = codes.join("\n");
  return (
    <div className="rounded-xl border p-4 space-y-3" style={{ background: C.orangeLight, borderColor: C.border }}>
      <div className="text-sm font-semibold" style={{ color: C.textPrimary }}>{t("Save these recovery codes now")}</div>
      <p className="text-xs" style={{ color: C.textSecondary }}>
        {t("If you lose your phone, one of these signs you in. Each works once. Keep them somewhere safe, away from the phone: they won't be shown again.")}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 font-mono text-sm w-fit" dir="ltr" style={{ color: C.textPrimary }}>
        {codes.map(c => <code key={c}>{c}</code>)}
      </div>
      <div className="flex gap-2 flex-wrap">
        <OutlineBtn small onClick={() => { navigator.clipboard?.writeText(text); showToast(t("Copied to clipboard.")); }}><Copy size={12} />{t("Copy")}</OutlineBtn>
        <OutlineBtn small onClick={() => saveBlob(new Blob([text], { type: "text/plain" }), "zetime-recovery-codes.txt")}><Download size={12} />{t("Download")}</OutlineBtn>
        <PrimaryBtn small onClick={onClose}>{t("I saved them")}</PrimaryBtn>
      </div>
    </div>
  );
}

function TwoFactor() {
  const { showToast } = useOutletContext<RootCtx>();
  const { admin } = useAuth();
  const qc = useQueryClient();
  const [setup, setSetup] = useState<{ secret: string; otpauth_url: string } | null>(null);
  const [code, setCode] = useState("");
  const [confirming, setConfirming] = useState<"disable" | "codes" | null>(null);
  const [lostPhone, setLostPhone] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const enabled = !!admin?.two_factor_enabled;

  const left = admin?.recovery_codes_left;

  const onProfile = (profile: AdminProfile, msg: string, newCodes: string[] | null = null) => {
    session.setAdmin(profile);
    qc.setQueryData(["auth", "me"], profile);
    setCodes(newCodes);
    setSetup(null); ask(null);
    showToast(t(msg));
  };
  const ask = (what: typeof confirming) => { setConfirming(what); setLostPhone(false); setCode(""); setError(null); };

  const start = useMutation({ mutationFn: authApi.setupTwoFactor, onSuccess: d => { setSetup(d); setCode(""); setError(null); }, onError: e => setError(errorText(e)) });
  const enable = useMutation({ mutationFn: (c: string) => authApi.enableTwoFactor(c), onSuccess: d => onProfile(d.admin, "Two-factor authentication is on.", d.recovery_codes), onError: e => setError(errorText(e)) });
  const disable = useMutation({ mutationFn: authApi.disableTwoFactor, onSuccess: d => onProfile(d, "Two-factor authentication is off."), onError: e => setError(errorText(e)) });
  const renew = useMutation({ mutationFn: authApi.newRecoveryCodes, onSuccess: d => onProfile(d.admin, "New recovery codes created.", d.recovery_codes), onError: e => setError(errorText(e)) });

  const confirm = () => {
    setError(null);
    if (lostPhone) {
      const recovery_code = code.replace(/[^A-Z0-9]/g, "");
      return recovery_code.length === 12 ? disable.mutate({ recovery_code }) : setError(t("A recovery code has 12 letters and numbers."));
    }
    if (code.length !== 6) return setError(t("Enter the 6-digit code from your authenticator app."));
    confirming === "disable" ? disable.mutate({ code }) : renew.mutate(code);
  };

  const copy = (text: string) => { navigator.clipboard?.writeText(text); showToast(t("Copied to clipboard.")); };
  const grouped = setup?.secret.match(/.{1,4}/g)?.join(" ") ?? "";

  return (
    <Card icon={<Shield size={15} color={C.green} />} iconBg={C.greenLight} title="Two-Factor Authentication (2FA)"
      subtitle={enabled ? t("A code from your authenticator app is required at every sign-in.") : t("Add a second step to sign-in with an authenticator app.")}
      badge={<StatusBadge status={enabled ? "active" : "inactive"} />}>
      {enabled ? (
        codes ? <RecoveryCodes codes={codes} onClose={() => setCodes(null)} /> : confirming ? (
          <div className="space-y-3">
            <div className="text-xs" style={{ color: C.textSecondary }}>{t(lostPhone ? "Enter one of your recovery codes to turn two-factor authentication off."
              : confirming === "disable" ? "Enter a current code from your authenticator app to turn two-factor authentication off."
              : "Enter a current code from your authenticator app. Your old recovery codes stop working.")}</div>
            <div className="flex items-center gap-2 flex-wrap">
              {lostPhone ? (
                <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={14} dir="ltr" placeholder="XXXX-XXXX-XXXX" aria-label={t("Recovery Code")}
                  className="font-mono outline-none" style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 12px", fontSize: 15, color: C.textPrimary, width: 180 }} />
              ) : <CodeInput value={code} onChange={setCode} />}
              <PrimaryBtn small danger={confirming === "disable"} onClick={confirm}>
                {disable.isPending || renew.isPending ? t("Saving…") : t(confirming === "disable" ? "Turn off" : "Create new codes")}
              </PrimaryBtn>
              <OutlineBtn small onClick={() => ask(null)}>{t("Cancel")}</OutlineBtn>
            </div>
            {confirming === "disable" && !lostPhone && (
              <button type="button" className="text-xs underline" style={{ color: C.textMuted }} onClick={() => { setLostPhone(true); setCode(""); setError(null); }}>
                {t("I don't have the phone, use a recovery code")}
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="text-xs space-y-1" style={{ color: C.textSecondary }}>
              <div>{t("Authenticator app (TOTP) is set up for this account.")}</div>
              {typeof left === "number" && (
                <div style={{ color: left < 3 ? C.orange : undefined }}>
                  {left === 0 ? t("You have no recovery codes. Create some, or a lost phone locks you out.") : `${t("Recovery codes left:")} ${num(left)}`}
                </div>
              )}
            </div>
            <div className="flex gap-2 flex-wrap">
              <OutlineBtn small onClick={() => ask("codes")}>{t("New recovery codes")}</OutlineBtn>
              <OutlineBtn small onClick={() => ask("disable")}>{t("Turn off 2FA")}</OutlineBtn>
            </div>
          </div>
        )
      ) : setup ? (
        <div className="space-y-4">
          <ol className="text-xs space-y-1 list-decimal ps-4" style={{ color: C.textSecondary }}>
            <li>{t("Open your authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…) and add an account.")}</li>
            <li>{t("Choose to enter a setup key and type the key below, or open the setup link on a device that has the app.")}</li>
            <li>{t("Enter the 6-digit code the app shows to finish.")}</li>
          </ol>
          <div className="rounded-xl border p-4 space-y-3" style={{ background: C.bg, borderColor: C.border }}>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: C.textMuted }}>{t("Setup key")}</div>
              <div className="flex items-center gap-2">
                <code className="font-mono text-sm break-all" style={{ color: C.textPrimary }} dir="ltr">{grouped}</code>
                <button onClick={() => copy(setup.secret)} aria-label={t("Copy")} style={{ color: C.textMuted }}><Copy size={13} /></button>
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: C.textMuted }}>{t("Setup link")}</div>
              <div className="flex items-center gap-2">
                <code className="font-mono text-[11px] break-all" style={{ color: C.textSecondary }} dir="ltr">{setup.otpauth_url}</code>
                <button onClick={() => copy(setup.otpauth_url)} aria-label={t("Copy")} style={{ color: C.textMuted }}><Copy size={13} /></button>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <CodeInput value={code} onChange={setCode} />
            <PrimaryBtn small onClick={() => code.length === 6 ? enable.mutate(code) : setError(t("Enter the 6-digit code from your authenticator app."))}>
              {enable.isPending ? t("Saving…") : t("Verify and turn on")}
            </PrimaryBtn>
            <OutlineBtn small onClick={() => { setSetup(null); setCode(""); setError(null); }}>{t("Cancel")}</OutlineBtn>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="text-xs" style={{ color: C.textSecondary }}>{t("Two-factor authentication is off for this account.")}</div>
          <PrimaryBtn small onClick={() => start.mutate()}><Shield size={13} />{start.isPending ? t("Preparing…") : t("Set up 2FA")}</PrimaryBtn>
        </div>
      )}
      {error && <div className="text-xs flex items-center gap-1 mt-3" style={{ color: C.red }}><AlertCircle size={11} />{error}</div>}
    </Card>
  );
}

export function AccountSecurityPage() {
  const me = useFreshProfile();
  const { admin } = useAuth();
  if (!admin && me.isPending) return <LoadingBlock label="Loading account…" />;

  return (
    <div className="space-y-5 max-w-4xl">
      <ChangePassword />
      <TwoFactor />
      <Card icon={<LogIn size={15} color={C.purple} />} iconBg={C.purpleLight} title="Recent sign-ins"
        subtitle={admin?.last_login_at ? `${t("Last sign-in")} ${dateTime(admin.last_login_at)}${admin.last_login_ip ? ` · ${admin.last_login_ip}` : ""}` : undefined}>
        <div className="space-y-3">
          <div className="text-[11px]" style={{ color: C.textMuted }}>
            {t("Dashboard sessions are signed tokens that expire after 8 hours. To sign out every other device, change your password.")}
          </div>
          <OwnActivity action="auth.login" perPage={10} emptyLabel="No sign-ins recorded yet." />
        </div>
      </Card>
    </div>
  );
}
