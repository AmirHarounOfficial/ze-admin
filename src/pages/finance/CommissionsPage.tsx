import React, { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save, RotateCcw, Info, Settings2, Lock, AlertCircle } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { PrimaryBtn, OutlineBtn } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { financeApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { useAuth } from "@/api/useAuth";
import type { FinanceSettings } from "@/api/types";

type Form = { tax_percentage: string; service_fee_percentage: string; payout_frequency: FinanceSettings["payout_frequency"]; payout_day: string; payout_processing_days: string };

const toForm = (s: FinanceSettings): Form => ({
  tax_percentage: String(s.tax_percentage),
  service_fee_percentage: String(s.service_fee_percentage),
  payout_frequency: s.payout_frequency,
  payout_day: s.payout_day ?? "",
  payout_processing_days: String(s.payout_processing_days),
});

const WEEKDAYS = ["saturday", "sunday", "monday", "tuesday", "wednesday", "thursday", "friday"];

export function CommissionsPage() {
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const canEdit = can("dashboard.finance.settings.manage");

  const settings = useQuery({ queryKey: ["finance", "settings"], queryFn: financeApi.settings });
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (settings.data) setForm(toForm(settings.data)); }, [settings.data]);

  const save = useMutation({
    mutationFn: (f: Form) => financeApi.updateSettings({
      tax_percentage: Number(f.tax_percentage),
      service_fee_percentage: Number(f.service_fee_percentage),
      payout_frequency: f.payout_frequency,
      payout_day: f.payout_frequency === "daily" ? null : (f.payout_day || null),
      payout_processing_days: Number(f.payout_processing_days),
    }),
    onSuccess: data => {
      queryClient.setQueryData(["finance", "settings"], data);
      setForm(toForm(data));
      setError(null);
      showToast(t("Settings saved. New bookings use them right away."));
    },
    onError: err => setError(err instanceof ApiError ? t(err.message) : t("Something went wrong")),
  });

  if (settings.isPending || !form) return settings.isError ? <ErrorBlock error={settings.error} onRetry={() => settings.refetch()} /> : <LoadingBlock />;

  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(settings.data!));
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm(f => f && { ...f, [k]: v });

  function submit() {
    const pct = (v: string) => v.trim() !== "" && !Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 100;
    if (!pct(form!.tax_percentage) || !pct(form!.service_fee_percentage)) { setError(t("Percentages must be between 0 and 100.")); return; }
    const days = Number(form!.payout_processing_days);
    if (!Number.isInteger(days) || days < 0 || days > 60) { setError(t("Processing days must be a whole number from 0 to 60.")); return; }
    save.mutate(form!);
  }

  return (
    <div className="w-full space-y-6">
      {!canEdit && (
        <div className="flex items-center gap-2 text-xs px-4 py-3 rounded-xl border" style={{ background: C.bg, borderColor: C.border, color: C.textSecondary }}>
          <Lock size={14} /> {t("You can view these settings. Changing them needs the finance settings permission.")}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Section title="Platform fees" desc="Applied when a customer books. Changes affect new bookings only.">
            <NumberRow label="Tax (VAT) percentage" description="Added to property, parcel and beauty salon bookings."
              value={form.tax_percentage} suffix="%" disabled={!canEdit} onChange={v => set("tax_percentage", v)} />
            <NumberRow label="Service fee percentage" description="Platform fee on property, parcel and beauty salon bookings."
              value={form.service_fee_percentage} suffix="%" disabled={!canEdit} onChange={v => set("service_fee_percentage", v)} />
          </Section>

          <Section title="Provider payout schedule" desc="When provider earnings are paid out.">
            <Row label="Payout frequency" description="How often payouts are processed.">
              <select value={form.payout_frequency} disabled={!canEdit} onChange={e => set("payout_frequency", e.target.value as Form["payout_frequency"])}
                className="w-40 px-3 py-1.5 rounded-lg border text-sm outline-none" style={{ borderColor: C.border, background: C.bg, color: C.textPrimary }}>
                <option value="daily">{t("Daily")}</option>
                <option value="weekly">{t("Weekly")}</option>
                <option value="monthly">{t("Monthly")}</option>
              </select>
            </Row>
            {form.payout_frequency !== "daily" && (
              <Row label="Payout day" description={form.payout_frequency === "weekly" ? "Day of the week payouts go out." : "Day of the month payouts go out (1–28)."}>
                {form.payout_frequency === "weekly" ? (
                  <select value={form.payout_day} disabled={!canEdit} onChange={e => set("payout_day", e.target.value)}
                    className="w-40 px-3 py-1.5 rounded-lg border text-sm outline-none" style={{ borderColor: C.border, background: C.bg, color: C.textPrimary }}>
                    <option value="">{t("Not set")}</option>
                    {WEEKDAYS.map(d => <option key={d} value={d}>{t(d.charAt(0).toUpperCase() + d.slice(1))}</option>)}
                  </select>
                ) : (
                  <input type="number" min={1} max={28} value={form.payout_day} disabled={!canEdit} onChange={e => set("payout_day", e.target.value)}
                    className="w-40 px-3 py-1.5 rounded-lg border text-sm text-end outline-none" style={{ borderColor: C.border, background: C.bg, color: C.textPrimary }} />
                )}
              </Row>
            )}
            <NumberRow label="Processing days" description="Days between a payout request and the transfer."
              value={form.payout_processing_days} suffix={t("days")} disabled={!canEdit} onChange={v => set("payout_processing_days", v)} />
          </Section>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border p-5 space-y-3" style={{ background: C.card, borderColor: C.border }}>
            <h3 className="text-sm font-bold" style={{ color: C.textPrimary }}>{t("Where these apply")}</h3>
            <p className="text-xs leading-relaxed" style={{ color: C.textSecondary }}>
              {t("Property rentals, parcel delivery and beauty salon bookings read these percentages at checkout.")}
            </p>
            <div className="p-3.5 rounded-lg border text-xs space-y-1" style={{ background: C.orangeLight, borderColor: `${C.orange}40` }}>
              <div className="font-semibold flex items-center gap-1.5" style={{ color: C.orange }}>
                <Info size={14} /> {t("Home, car and roadside services")}
              </div>
              <p className="text-[11px]" style={{ color: C.textSecondary }}>
                {t("These still use fixed rates in the booking code (14% tax, 1% commission) and ignore these settings.")}
              </p>
            </div>
            <p className="text-[11px]" style={{ color: C.textMuted }}>{t("Every change is recorded in the audit log with the old and new values.")}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg" style={{ background: C.redLight, color: C.red }}>
          <AlertCircle size={13} /> {error}
        </div>
      )}

      {canEdit && (
        <div className="flex items-center gap-3 pt-2 border-t" style={{ borderColor: C.border }}>
          <PrimaryBtn onClick={submit}>
            <Save size={14} />{save.isPending ? t("Saving…") : t("Save Changes")}
          </PrimaryBtn>
          <OutlineBtn onClick={() => { setForm(toForm(settings.data!)); setError(null); }}>
            <RotateCcw size={14} />{t("Discard changes")}
          </OutlineBtn>
          {dirty && <span className="text-xs" style={{ color: C.orange }}>{t("Unsaved changes")}</span>}
        </div>
      )}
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

function Row({ label, description, children }: { label: string; description: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-4 border-b last:border-0 gap-6" style={{ borderColor: C.border }}>
      <div className="flex-1">
        <div className="text-sm font-medium" style={{ color: C.textPrimary }}>{t(label)}</div>
        <div className="text-xs mt-0.5" style={{ color: C.textSecondary }}>{t(description)}</div>
      </div>
      {children}
    </div>
  );
}

function NumberRow({ label, description, value, suffix, disabled, onChange }: {
  label: string; description: string; value: string; suffix: string; disabled: boolean; onChange: (v: string) => void;
}) {
  return (
    <Row label={label} description={description}>
      <div className="relative">
        <input inputMode="decimal" value={value} disabled={disabled} onChange={e => onChange(e.target.value)} aria-label={t(label)}
          className="w-40 px-3 py-1.5 rounded-lg border text-sm text-end pe-12 outline-none" style={{ borderColor: C.border, background: C.bg, color: C.textPrimary }} />
        <span className="absolute end-2.5 top-1/2 -translate-y-1/2 text-xs pointer-events-none" style={{ color: C.textMuted }}>{suffix}</span>
      </div>
    </Row>
  );
}
