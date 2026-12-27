// Leave settings: yearly days, working week and public holidays.
import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { InfoCard, OutlineBtn, PrimaryBtn } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { Notice } from "@/components/treasury/shared";
import { Field, LEAVE_TYPE_LABELS, Text, WEEKDAYS, day, nameOf, useHrAction } from "@/components/hr/shared";
import { hrApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { dateTime } from "@/api/format";
import type { HrHoliday, HrSettings, LeaveTypeCode } from "@/api/types";

const formKey = (s: HrSettings) => JSON.stringify([s.annual_first_year, s.annual_after_one_year, s.annual_after_ten_years, s.weekly_days_off, s.leave_types]);

const useSettings = () => useQuery({ queryKey: ["hr", "settings"], queryFn: hrApi.settings });

/** Shown on the leave pages until an admin confirms the numbers. */
export function UnconfirmedNotice() {
  const navigate = useNavigate();
  const q = useSettings();
  if (!q.data || q.data.confirmed_at) return null;
  return (
    <Notice tone="warn">
      {t("The yearly leave days are suggestions. A lawyer or accountant has to confirm them before staff use this.")}{" "}
      <button onClick={() => navigate("/hrm/settings")} className="text-xs underline font-semibold">{t("Open leave settings")}</button>
    </Notice>
  );
}

export function HRMSettingsPage() {
  const { showToast } = useOutletContext<RootCtx>();
  const canManage = useAuth().can("dashboard.hr.manage");
  const q = useSettings();
  if (q.isPending) return <LoadingBlock />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  return (
    <div className="space-y-4 max-w-4xl">
      <Confirmation s={q.data} canManage={canManage} onDone={showToast} />
      {/* Starts again from the stored values when they change, and keeps typing safe from other refreshes. */}
      <SettingsForm key={formKey(q.data)} s={q.data} canManage={canManage} onDone={showToast} />
      <Holidays holidays={q.data.holidays} canManage={canManage} onDone={showToast} />
    </div>
  );
}

function Confirmation({ s, canManage, onDone }: { s: HrSettings; canManage: boolean; onDone: (msg: string) => void }) {
  const [open, setOpen] = useState(false);
  const a = useHrAction(hrApi.confirmSettings, () => { onDone(t("Settings confirmed.")); setOpen(false); });
  if (s.confirmed_at) {
    return (
      <div className="flex items-center gap-2 text-xs px-4 py-3 rounded-xl border" style={{ background: C.greenLight, borderColor: C.border, color: C.greenText }}>
        <CheckCircle2 size={14} className="shrink-0" /> <span>{t("Confirmed by")} <bdi>{s.confirmed_by ?? "—"}</bdi> · {dateTime(s.confirmed_at)}. {t("Changing a number asks for confirmation again.")}</span>
      </div>
    );
  }
  return (
    <Notice tone="warn">
      <p>{t("These numbers are suggestions from law firm summaries of Labour Law 14 of 2025, not legal advice. Ask your lawyer or accountant to check them, casual days (6 or 7) in particular, before staff use this.")}</p>
      {canManage && <button onClick={() => setOpen(true)} className="text-xs mt-2 underline font-semibold">{t("Confirm the numbers")}</button>}
      <ActionDialog open={open} title={t("Confirm the numbers")} confirmLabel={t("Confirm")} busy={a.busy} error={a.error} onClose={() => setOpen(false)} onConfirm={a.submit}
        description={t("Confirm only after your lawyer or accountant has checked the saved numbers. Your name and the date are recorded.")} />
    </Notice>
  );
}

const PER_TYPE: LeaveTypeCode[] = ["casual", "sick", "maternity", "paternity"];

function SettingsForm({ s, canManage, onDone }: { s: HrSettings; canManage: boolean; onDone: (msg: string) => void }) {
  const typeDays = (code: LeaveTypeCode) => { const d = s.leave_types.find(x => x.code === code)?.days_per_year; return d == null ? "" : String(d); };
  const [f, setF] = useState<Record<string, string>>({
    first: String(s.annual_first_year), one: String(s.annual_after_one_year), ten: String(s.annual_after_ten_years), ...Object.fromEntries(PER_TYPE.map(c => [c, typeDays(c)])),
  });
  const [off, setOff] = useState(s.weekly_days_off);
  const a = useHrAction(() => hrApi.updateSettings({
    annual_first_year: Number(f.first), annual_after_one_year: Number(f.one), annual_after_ten_years: Number(f.ten), weekly_days_off: off,
    leave_types: Object.fromEntries(PER_TYPE.map(c => [c, f[c].trim() === "" ? null : Number(f[c])])),
  }), () => onDone(t("Leave settings saved.")));
  const input = (key: string, placeholder?: string) => (
    <Text value={f[key]} onChange={v => setF(p => ({ ...p, [key]: v }))} disabled={!canManage} inputMode="numeric" dir="ltr" maxLength={3} placeholder={placeholder && t(placeholder)} />
  );
  const save = () => {
    const bad = ["first", "one", "ten"].some(k => !/^\d{1,3}$/.test(f[k].trim())) || PER_TYPE.some(k => !/^\d{0,3}$/.test(f[k].trim()));
    if (bad) return a.setError(t("Enter whole days between 0 and 366."));
    if (off.length > 6) return a.setError(t("At least one day must be a working day."));
    a.submit();
  };
  return (
    <InfoCard title="Yearly days and working week">
      <div className="space-y-5">
        <section className="space-y-3">
          <h3 className="text-sm font-semibold" style={{ color: C.textPrimary }}>{t(LEAVE_TYPE_LABELS.annual)}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="In the first year">{input("first")}</Field>
            <Field label="After one year of service">{input("one")}</Field>
            <Field label="After ten years of service">{input("ten")}</Field>
          </div>
          <p className="text-xs" style={{ color: C.textSecondary }}>{t("Someone who starts during the year gets the full first-year days: they aren't reduced for the months already gone. Use an adjustment to correct a balance. Unused days aren't carried over.")}</p>
        </section>
        <section className="space-y-3">
          <h3 className="text-sm font-semibold" style={{ color: C.textPrimary }}>{t("Other leave types")}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {PER_TYPE.map(c => <React.Fragment key={c}><Field label={LEAVE_TYPE_LABELS[c]}>{input(c, "No limit")}</Field></React.Fragment>)}
          </div>
          <p className="text-xs" style={{ color: C.textSecondary }}>{t("Days are working days per calendar year. Empty means no limit. Casual days are taken out of annual leave. Unpaid leave has no limit.")}</p>
        </section>
        <section className="space-y-2">
          <h3 className="text-sm font-semibold" style={{ color: C.textPrimary }}>{t("Weekly days off")}</h3>
          <div className="flex gap-x-4 gap-y-2 flex-wrap">
            {WEEKDAYS.map((name, i) => (
              <label key={name} className="flex items-center gap-1.5 text-xs" style={{ color: C.textPrimary }}>
                <input type="checkbox" checked={off.includes(i)} disabled={!canManage} onChange={ev => setOff(p => ev.target.checked ? [...p, i].sort() : p.filter(d => d !== i))} /> {t(name)}
              </label>
            ))}
          </div>
          <p className="text-xs" style={{ color: C.textSecondary }}>{t("Leave that is already decided keeps its number of days when the working week or a holiday changes.")}</p>
        </section>
        {a.error && <p role="alert" className="text-xs" style={{ color: C.red }}>{a.error}</p>}
        {canManage && <PrimaryBtn small onClick={() => !a.busy && save()}>{t(a.busy ? "Saving…" : "Save")}</PrimaryBtn>}
      </div>
    </InfoCard>
  );
}

function Holidays({ holidays, canManage, onDone }: { holidays: HrHoliday[]; canManage: boolean; onDone: (msg: string) => void }) {
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<HrHoliday | null>(null);
  return (
    <InfoCard title="Public holidays">
      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="text-xs" style={{ color: C.textSecondary }}>{t("Add each day when it is officially announced. Holidays aren't counted as leave days.")}</p>
        {canManage && <OutlineBtn small onClick={() => setAdding(true)}><Plus size={13} /> {t("Add holiday")}</OutlineBtn>}
      </div>
      {holidays.length === 0 && <p className="text-xs py-4 text-center" style={{ color: C.textMuted }}>{t("No holidays yet. Until you add them, they count as working days.")}</p>}
      {holidays.map(h => (
        <div key={h.id} className="flex items-center gap-3 py-2.5 border-b last:border-b-0 text-sm" style={{ borderColor: C.border, color: C.textPrimary }}>
          <span className="w-32 shrink-0 text-xs" style={{ color: C.textSecondary }}>{day(h.date)}</span>
          <span className="flex-1" dir="auto">{nameOf(h)}</span>
          {canManage && <button onClick={() => setRemoving(h)} aria-label={`${t("Remove holiday")}: ${nameOf(h)}`} style={{ color: C.red }}><Trash2 size={14} /></button>}
        </div>
      ))}
      {adding && <HolidayDialog onClose={() => setAdding(false)} onDone={onDone} />}
      {removing && <RemoveHolidayDialog holiday={removing} onClose={() => setRemoving(null)} onDone={onDone} />}
    </InfoCard>
  );
}

function HolidayDialog({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const [date, setDate] = useState("");
  const [en, setEn] = useState("");
  const [ar, setAr] = useState("");
  const a = useHrAction(() => hrApi.addHoliday({ date, name_en: en.trim(), name_ar: ar.trim() }), () => { onDone(t("Holiday added.")); onClose(); });
  return (
    <ActionDialog open title={t("Add holiday")} description={t("One entry per day: add a three-day holiday as three days.")} confirmLabel={t("Add holiday")} busy={a.busy} error={a.error} onClose={onClose}
      onConfirm={() => !date ? a.setError(t("Choose a date that is not in the list yet.")) : en.trim().length < 2 || ar.trim().length < 2 ? a.setError(t("Enter the name in English and in Arabic.")) : a.submit()}>
      <Field label="Date"><Text type="date" value={date} onChange={setDate} autoFocus /></Field>
      <Field label="Name in English"><Text value={en} onChange={setEn} dir="ltr" maxLength={100} /></Field>
      <Field label="Name in Arabic"><Text value={ar} onChange={setAr} dir="rtl" maxLength={100} /></Field>
    </ActionDialog>
  );
}

function RemoveHolidayDialog({ holiday: h, onClose, onDone }: { holiday: HrHoliday; onClose: () => void; onDone: (msg: string) => void }) {
  const a = useHrAction(() => hrApi.deleteHoliday(h.id), () => { onDone(t("Holiday removed.")); onClose(); });
  return (
    <ActionDialog open danger title={t("Remove holiday")} description={t("Pending requests will count this as a working day. Leave that is already decided doesn't change.")}
      confirmLabel={t("Remove holiday")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}>
      <p className="text-sm" style={{ color: C.textPrimary }}><bdi>{nameOf(h)}</bdi> · {day(h.date)}</p>
    </ActionDialog>
  );
}
