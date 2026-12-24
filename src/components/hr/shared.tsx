// Pieces shared by the HR pages and the staff area (/staff).
import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { C, _lang } from "@/theme";
import { t } from "@/i18n";
import { ApiError } from "@/api/client";
import { inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { day } from "@/components/treasury/shared";
import { num } from "@/api/format";
import type { ContractType, HrPerson, LeaveBalance, LeaveBalanceRow, LeavePreview, LeaveTypeCode } from "@/api/types";

export { day };

export const LEAVE_TYPES: LeaveTypeCode[] = ["annual", "casual", "sick", "maternity", "paternity", "unpaid"];

export const LEAVE_TYPE_LABELS: Record<LeaveTypeCode, string> = {
  annual: "Annual leave", casual: "Casual leave", sick: "Sick leave", maternity: "Maternity leave", paternity: "Paternity leave", unpaid: "Unpaid leave",
};

export const CONTRACT_LABELS: Record<ContractType, string> = { permanent: "Permanent", fixed_term: "Fixed term", part_time: "Part time" };

/** Indexed like the API: 0 = Sunday. */
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const nameOf = (x: { name_en: string; name_ar: string }) => (_lang === "ar" ? x.name_ar : x.name_en);

export const personLabel = (p: HrPerson) => `${nameOf(p)} (${p.employee_number})`;

/** Today's calendar day in Egypt, like the backend's. */
export const cairoToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());

export function Period({ from, to }: { from: string; to: string }) {
  return <span className="whitespace-nowrap">{from === to ? day(from) : <>{day(from)} – {day(to)}</>}</span>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      {/* The field sits inside its label, which names it for screen readers. */}
      <label className="block">
        <span className="text-xs font-semibold block mb-1.5" style={{ color: C.textSecondary }}>{t(label)}</span>
        {children}
      </label>
      {hint && <p className="text-[11px] mt-1" style={{ color: C.textMuted }}>{t(hint)}</p>}
    </div>
  );
}

export function Text({ value, onChange, className, ...rest }: { value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return <input value={value} onChange={e => onChange(e.target.value)} className={className ?? inputCls} style={{ ...inputStyle(), colorScheme: "inherit" }} {...rest} />;
}

export function Choice({ value, onChange, options, label, className }: {
  value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; label: string; className?: string;
}) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className={className ?? inputCls} style={inputStyle()} aria-label={t(label)}>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export const leaveTypeOptions = () => LEAVE_TYPES.map(code => ({ value: code, label: t(LEAVE_TYPE_LABELS[code]) }));

const FIELD_ERRORS: Record<string, string> = {
  employee_number: "Enter an employee number that nobody else has.",
  name_en: "Enter the name in English. It can't be one that is already used here.",
  name_ar: "Enter the name in Arabic.",
  job_title: "Enter a job title.",
  phone: "Enter a valid phone number.",
  email: "Enter a valid work email that nobody else has.",
  start_date: "Choose a valid start date.",
  end_date: "Choose an end date on or after the start date, no later than next year.",
  contract_end_date: "A fixed term contract needs an end date after the start date.",
  annual_days_override: "Enter whole days between 0 and 365.",
  left_on: "Choose a leaving date that is not in the future.",
  reason: "Write a reason (at least 3 characters).",
  override_reason: "Write a reason (at least 3 characters).",
  days: "Enter whole days, for example 3 or -2.",
  date: "Choose a date that is not in the list yet.",
  weekly_days_off: "At least one day must be a working day.",
  leave_types: "Enter whole days between 0 and 366.",
  annual_first_year: "Enter whole days between 0 and 366.",
  annual_after_one_year: "Enter whole days between 0 and 366.",
  annual_after_ten_years: "Enter whole days between 0 and 366.",
  password: "Use at least 10 characters, the same in both fields.",
};

/** Refusals arrive translated from the API; validation errors are worded here. */
export function hrError(err: unknown): string {
  if (!(err instanceof ApiError)) return t("Something went wrong");
  if (err.status === 429) return t("Too many attempts. Wait a minute and try again.");
  const field = Object.keys(err.fieldErrors)[0]?.split(".")[0];
  return t((field && FIELD_ERRORS[field]) || err.message);
}

/** Runs a write, refreshes everything that shows its effect, then reports and closes. */
export function useHrAction<T>(run: () => Promise<T>, onDone: (result: T) => void, queryKey: string | string[] = "hr", describe = hrError) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const refresh = () => [queryKey].flat().forEach(key => queryClient.invalidateQueries({ queryKey: [key] }));
  const m = useMutation({
    mutationFn: run,
    onSuccess: result => { refresh(); onDone(result); },
    onError: e => {
      setError(describe(e));
      // A refusal usually means someone else changed this first.
      if (e instanceof ApiError && e.code !== "validation_error" && e.status >= 400 && e.status < 500) refresh();
    },
  });
  return { busy: m.isPending, error, setError, submit: () => { setError(null); m.mutate(); } };
}

/** Working days and what is left, for the dates being entered. */
export function PreviewBox({ preview: p, loading, error }: { preview?: LeavePreview; loading: boolean; error?: unknown }) {
  const box = (children: React.ReactNode, bad = false) => (
    <div className="text-xs px-3 py-2.5 rounded-lg space-y-1" aria-live="polite"
      style={{ background: bad ? C.orangeLight : C.bg, color: bad ? C.orange : C.textSecondary }}>{children}</div>
  );
  if (error) return box(hrError(error), true);
  if (loading || !p) return box(t(loading ? "Counting working days…" : "Choose the dates to see how many working days they take."));
  if (p.days < 1) return box(t("There are no working days between these dates."), true);
  return box(
    <>
      <div><b>{t("Working days")}: {num(p.days)}</b></div>
      {p.years.filter(y => y.days > 0).map(y => (
        <div key={y.year}>
          {p.years.length > 1 && <><bdi>{y.year}</bdi> ({num(y.days)}): </>}
          {t("Available now")}: {y.available === null ? t("No limit") : num(y.available)}
          {y.available !== null && <> · {t("Left afterwards")}: <span dir="ltr">{num(y.available - y.days)}</span></>}
        </div>
      ))}
      {p.overlaps && <div>{t("There is already leave on some of these days.")}</div>}
      {p.over_balance && <div>{t("This is more than the available balance.")}</div>}
    </>, p.overlaps || p.over_balance);
}

const signed = (n: number) => `${n > 0 ? "+" : ""}${num(n)}`;

/** One card per leave type; works from phone width up. Types without a limit appear only once used. */
export function BalanceCards({ balance }: { balance: LeaveBalance }) {
  const rows = balance.types.filter(r => r.entitlement !== null || r.used || r.pending);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">{rows.map(r => <BalanceCard key={r.type} row={r} />)}</div>
      {balance.next_change && (
        <p className="text-xs" style={{ color: C.textSecondary }}>
          {t("Annual leave changes with length of service")}: {num(balance.next_change.days)} {t("days from")} {day(balance.next_change.date)}
        </p>
      )}
    </div>
  );
}

function BalanceCard({ row: r }: { row: LeaveBalanceRow }) {
  const line = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between gap-2"><span>{t(label)}</span><span dir="ltr" style={{ color: C.textPrimary }}>{value}</span></div>
  );
  return (
    <div className="rounded-xl border p-4" style={{ background: C.card, borderColor: C.border }}>
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <span className="text-sm font-semibold" style={{ color: C.textPrimary }}>{t(LEAVE_TYPE_LABELS[r.type])}</span>
        <span>
          <b className="text-xl" dir="ltr" style={{ color: r.available !== null && r.available < 0 ? C.red : C.textPrimary }}>{r.available === null ? t("No limit") : num(r.available)}</b>
          {r.available !== null && <span className="text-[11px] ms-1" style={{ color: C.textMuted }}>{t("available")}</span>}
        </span>
      </div>
      <div className="text-xs space-y-1" style={{ color: C.textSecondary }}>
        {r.entitlement !== null && line("Yearly days", num(r.entitlement))}
        {r.adjustments !== 0 && line("Adjustments", signed(r.adjustments))}
        {line("Approved", num(r.used))}
        {(r.casual_used > 0 || r.casual_pending > 0) && line("Taken as casual leave", num(r.casual_used + r.casual_pending))}
        {line("Waiting for a decision", num(r.pending))}
      </div>
      {r.type === "casual" && <p className="text-[11px] mt-2" style={{ color: C.textMuted }}>{t("Casual days are part of annual leave and reduce it too.")}</p>}
    </div>
  );
}
