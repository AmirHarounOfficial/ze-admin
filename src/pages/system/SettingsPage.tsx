// General platform settings (table "settings"). Editable fields are the ones the old admin panel
// edits, with its validation; fees/tax/payouts link to the commissions page; the rest is read-only.
import React, { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowUpRight, Lock, RotateCcw, Save, Settings2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { OutlineBtn, PrimaryBtn, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { systemApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { useAuth } from "@/api/useAuth";
import { dateTime, localized, money } from "@/api/format";
import type { GeneralSettingsInput, SystemSettings } from "@/api/types";

type Form = { [K in keyof GeneralSettingsInput]: string };

const toForm = (s: SystemSettings): Form => ({
  app_name: s.general.app_name ?? "",
  email: s.general.email ?? "",
  contact_number: s.general.contact_number ?? "",
  timezone: s.general.timezone ?? "",
  default_language: s.general.default_language ?? "",
  currency: s.general.currency ?? "",
});

const FIELD_ERRORS: Record<keyof Form, string> = {
  app_name: "Enter the app name (up to 255 characters).",
  email: "Enter a valid contact email.",
  contact_number: "Enter a contact number (up to 20 characters).",
  timezone: "Pick a timezone.",
  default_language: "Pick a default language.",
  currency: "Enter a currency code (up to 10 characters).",
};

export function SettingsPage() {
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const canEdit = can("dashboard.system.settings.manage");
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ["system", "settings"], queryFn: systemApi.settings });
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (q.data) setForm(toForm(q.data)); }, [q.data]);

  const save = useMutation({
    mutationFn: (f: Form) => systemApi.updateSettings(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])) as GeneralSettingsInput),
    onSuccess: data => {
      queryClient.setQueryData(["system", "settings"], data);
      setForm(toForm(data));
      setError(null);
      showToast(t("Settings saved."));
    },
    onError: err => {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        const field = Object.keys(err.fieldErrors)[0] as keyof Form;
        setError(t(FIELD_ERRORS[field] ?? err.message));
      } else setError(err instanceof ApiError ? t(err.message) : t("Something went wrong"));
    },
  });

  if (q.isPending || !form) return q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : <LoadingBlock />;
  const s = q.data!;
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(s));
  const set = (k: keyof Form, v: string) => setForm(f => f && { ...f, [k]: v });

  function submit() {
    const f = form!;
    const bad = (Object.keys(f) as (keyof Form)[]).find(k => !f[k].trim());
    if (bad) { setError(t(FIELD_ERRORS[bad])); return; }
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) { setError(t(FIELD_ERRORS.email)); return; }
    if (f.contact_number.trim().length > 20) { setError(t(FIELD_ERRORS.contact_number)); return; }
    save.mutate(f);
  }

  const timezones = s.options.timezones.includes(form.timezone) || !form.timezone ? s.options.timezones : [form.timezone, ...s.options.timezones];

  return (
    <div className="w-full space-y-6">
      {!canEdit && (
        <div className="flex items-center gap-2 text-xs px-4 py-3 rounded-xl border" style={{ background: C.bg, borderColor: C.border, color: C.textSecondary }}>
          <Lock size={14} /> {t("You can view these settings. Changing them needs the general settings permission.")}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Section title="General" desc="App identity and contact details shown in the apps and emails.">
            <TextRow label="App name" value={form.app_name} max={255} disabled={!canEdit} onChange={v => set("app_name", v)} />
            <TextRow label="Contact email" value={form.email} max={255} type="email" ltr disabled={!canEdit} onChange={v => set("email", v)} />
            <TextRow label="Contact number" value={form.contact_number} max={20} ltr disabled={!canEdit} onChange={v => set("contact_number", v)} />
            <Row label="Timezone">
              <select value={form.timezone} disabled={!canEdit} onChange={e => set("timezone", e.target.value)} dir="ltr"
                className="w-56 px-3 py-1.5 rounded-lg border text-sm outline-none" style={{ borderColor: C.border, background: C.bg, color: C.textPrimary }}>
                {timezones.map(z => <option key={z} value={z}>{z}</option>)}
              </select>
            </Row>
            <Row label="Default language">
              <select value={form.default_language} disabled={!canEdit} onChange={e => set("default_language", e.target.value)}
                className="w-56 px-3 py-1.5 rounded-lg border text-sm outline-none" style={{ borderColor: C.border, background: C.bg, color: C.textPrimary }}>
                {Array.from(new Set([form.default_language, ...s.options.languages])).filter(Boolean).map(l => (
                  <option key={l} value={l}>{l === "ar" ? t("Arabic") : l === "en" ? t("English") : l}</option>
                ))}
              </select>
            </Row>
            <TextRow label="Currency" value={form.currency} max={10} ltr disabled={!canEdit} onChange={v => set("currency", v.toUpperCase())} />
          </Section>

          {error && (
            <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg" style={{ background: C.redLight, color: C.red }}>
              <AlertCircle size={13} /> {error}
            </div>
          )}
          {canEdit && (
            <div className="flex items-center gap-3">
              <PrimaryBtn onClick={submit}><Save size={14} />{save.isPending ? t("Saving…") : t("Save Changes")}</PrimaryBtn>
              <OutlineBtn onClick={() => { setForm(toForm(s)); setError(null); }}><RotateCcw size={14} />{t("Discard changes")}</OutlineBtn>
              {dirty && <span className="text-xs" style={{ color: C.orange }}>{t("Unsaved changes")}</span>}
              <span className="ms-auto text-[11px]" style={{ color: C.textMuted }}>{t("Last saved")} {dateTime(s.general.updated_at)}</span>
            </div>
          )}

          <Section title="Platform rules" desc="Read-only here: these are set in the database or by other tools.">
            <Info label="Support phone" value={s.platform.support_phone} ltr />
            <Info label="Support email" value={s.platform.support_email} ltr />
            <Info label="Minimum document validity" value={s.platform.minimum_document_validity_days !== null ? `${s.platform.minimum_document_validity_days} ${t("days")}` : null} />
            <Info label="Providers can register by phone" value={s.platform.provider_phone_registration_enabled ? t("Yes") : t("No")} />
            <Info label="Delivery price per km" value={s.platform.delivery_km_price !== null ? money(s.platform.delivery_km_price, s.general.currency ?? "EGP") : null} />
            <Info label="Street assistant module" value={s.platform.street_assistant_module ? localized(s.platform.street_assistant_module.name) : null} />
          </Section>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border p-5 space-y-3" style={{ background: C.card, borderColor: C.border }}>
            <h3 className="text-sm font-bold" style={{ color: C.textPrimary }}>{t("Brand images")}</h3>
            <div className="flex items-center gap-4">
              {[["Logo", s.general.logo_url], ["App icon", s.general.icon_url]].map(([label, url]) => (
                <div key={label} className="text-center">
                  <div className="w-16 h-16 rounded-xl border flex items-center justify-center overflow-hidden" style={{ borderColor: C.border, background: C.bg }}>
                    {url ? <img src={url} alt={t(label!)} className="max-w-full max-h-full object-contain" /> : <span className="text-[10px]" style={{ color: C.textMuted }}>—</span>}
                  </div>
                  <div className="text-[11px] mt-1" style={{ color: C.textSecondary }}>{t(label!)}</div>
                </div>
              ))}
            </div>
            <p className="text-[11px]" style={{ color: C.textMuted }}>{t("Logo and icon uploads are still done in the old admin panel.")}</p>
          </div>

          <div className="rounded-xl border p-5 space-y-2" style={{ background: C.card, borderColor: C.border }}>
            <h3 className="text-sm font-bold" style={{ color: C.textPrimary }}>{t("Fees, tax and payouts")}</h3>
            <Info label="Tax (VAT)" value={`${s.finance.tax_percentage}%`} />
            <Info label="Service fee" value={`${s.finance.service_fee_percentage}%`} />
            <Info label="Payout frequency" value={t(s.finance.payout_frequency.charAt(0).toUpperCase() + s.finance.payout_frequency.slice(1))} />
            <Link to="/financial/commissions" className="inline-flex items-center gap-1 text-xs font-semibold pt-1" style={{ color: C.blueMid }}>
              {t("Manage on the commissions page")} <ArrowUpRight size={12} />
            </Link>
          </div>

          <div className="rounded-xl border p-5 space-y-2" style={{ background: C.card, borderColor: C.border }}>
            <h3 className="text-sm font-bold" style={{ color: C.textPrimary }}>{t("App modules")}</h3>
            {s.modules.map(m => (
              <div key={m.id} className="flex items-center justify-between text-xs py-1">
                <span dir="auto">{localized(m.name)}</span>
                <StatusBadge status={m.is_active ? "active" : "inactive"} />
              </div>
            ))}
          </div>

          <div className="rounded-xl border p-5 space-y-2" style={{ background: C.card, borderColor: C.border }}>
            <h3 className="text-sm font-bold" style={{ color: C.textPrimary }}>{t("Provider-level settings")}</h3>
            <p className="text-[11px]" style={{ color: C.textMuted }}>{t("Each provider sets these in their own app. Number of providers with saved settings:")}</p>
            {s.provider_settings.map(p => (
              <div key={p.table} className="flex items-center justify-between text-xs py-1">
                <span>{t(p.label)}</span>
                <span className="font-mono" style={{ color: p.rows ? C.textPrimary : C.textMuted }}>{p.rows}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: C.card, borderColor: C.border }}>
      <div className="px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: C.border, background: C.bg }}>
        <div>
          <div className="text-sm font-bold" style={{ color: C.textPrimary }}>{t(title)}</div>
          <div className="text-xs mt-0.5" style={{ color: C.textSecondary }}>{t(desc)}</div>
        </div>
        <Settings2 size={16} color={C.textMuted} />
      </div>
      <div className="px-6">{children}</div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-3.5 border-b last:border-0 gap-6" style={{ borderColor: C.border }}>
      <div className="text-sm font-medium" style={{ color: C.textPrimary }}>{t(label)}</div>
      {children}
    </div>
  );
}

function TextRow({ label, value, max, type = "text", ltr, disabled, onChange }: {
  label: string; value: string; max: number; type?: string; ltr?: boolean; disabled: boolean; onChange: (v: string) => void;
}) {
  return (
    <Row label={label}>
      <input type={type} value={value} maxLength={max} disabled={disabled} onChange={e => onChange(e.target.value)} aria-label={t(label)}
        dir={ltr ? "ltr" : "auto"} className="w-56 px-3 py-1.5 rounded-lg border text-sm outline-none"
        style={{ borderColor: C.border, background: C.bg, color: C.textPrimary }} />
    </Row>
  );
}

function Info({ label, value, ltr }: { label: string; value: string | null; ltr?: boolean }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b last:border-0 gap-6 text-xs" style={{ borderColor: C.border }}>
      <span style={{ color: C.textSecondary }}>{t(label)}</span>
      <span className="font-medium" style={{ color: value ? C.textPrimary : C.textMuted }} dir={ltr ? "ltr" : undefined}>{value ?? t("Not set")}</span>
    </div>
  );
}
