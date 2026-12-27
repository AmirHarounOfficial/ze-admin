// Dialogs that change an employee record: details, leaving, sign-in link, linked admin login, balance adjustment.
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { ActionDialog, inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { Notice } from "@/components/treasury/shared";
import { hrApi } from "@/api/endpoints";
import { dateTime } from "@/api/format";
import type { ContractType, HrEmployee, HrEmployeeDetail, LeaveTypeCode } from "@/api/types";
import { CONTRACT_LABELS, Choice, Field, LEAVE_TYPE_LABELS, Text, cairoToday, nameOf, personLabel, useHrAction } from "./shared";

interface Common { onClose: () => void; onDone: (msg: string) => void }

export function useCurrentStaff() {
  return useQuery({ queryKey: ["hr", "employees", "options"], queryFn: () => hrApi.employees({ status: "current", per_page: 500 }) });
}

/** Everyone who works here now, plus the current choice if that person has left. */
export function PersonSelect({ value, onChange, exclude, current, label, empty }: {
  value: string; onChange: (id: string) => void; exclude?: number; current?: { id: number; name_en: string; name_ar: string; employee_number: string; has_left: boolean } | null; label: string; empty: string;
}) {
  const staff = useCurrentStaff().data?.data ?? [];
  const options = staff.filter(e => e.id !== exclude).map(e => ({ value: String(e.id), label: `${nameOf(e)} (${e.employee_number})` }));
  if (current && !options.some(o => o.value === String(current.id))) options.unshift({ value: String(current.id), label: personLabel(current) + (current.has_left ? ` – ${t("Left")}` : "") });
  return <Choice value={value} onChange={onChange} label={label} options={[{ value: "", label: t(empty) }, ...options]} />;
}

export function EmployeeDialog({ employee: e, onClose, onDone }: { employee?: HrEmployeeDetail; onClose: () => void; onDone: (msg: string, saved: HrEmployeeDetail) => void }) {
  const departments = useQuery({ queryKey: ["hr", "departments"], queryFn: hrApi.departments });
  const [f, setF] = useState({
    employee_number: e?.employee_number ?? "", name_en: e?.name_en ?? "", name_ar: e?.name_ar ?? "", job_title: e?.job_title ?? "",
    department_id: String(e?.department?.id ?? ""), manager_id: String(e?.manager?.id ?? ""), phone: e?.phone ?? "", email: e?.email ?? "",
    start_date: e?.start_date ?? cairoToday(), contract_type: e?.contract_type ?? "permanent", contract_end_date: e?.contract_end_date ?? "",
    annual_days_override: e?.annual_days_override == null ? "" : String(e.annual_days_override),
  });
  const set = (key: keyof typeof f) => (v: string) => setF(p => ({ ...p, [key]: v }));
  const text = (key: keyof typeof f, props: Partial<React.ComponentProps<typeof Text>> = {}) => <Text value={f[key]} onChange={set(key)} {...props} />;
  const a = useHrAction(() => {
    const body = {
      ...f, contract_type: f.contract_type as ContractType,
      department_id: Number(f.department_id) || null, manager_id: Number(f.manager_id) || null,
      phone: f.phone.trim() || null, email: f.email.trim() || null, contract_end_date: f.contract_end_date || null,
      annual_days_override: f.annual_days_override.trim() === "" ? null : Number(f.annual_days_override),
    };
    return e ? hrApi.updateEmployee(e.id, body) : hrApi.createEmployee(body);
  }, saved => { onDone(t(e ? "Employee saved." : "Employee added."), saved); onClose(); });
  const own = !!e?.is_self;

  function confirm() {
    if (!f.employee_number.trim()) return a.setError(t("Enter an employee number that nobody else has."));
    if (f.name_en.trim().length < 2 || f.name_ar.trim().length < 2) return a.setError(t("Enter the name in English and in Arabic."));
    if (f.job_title.trim().length < 2) return a.setError(t("Enter a job title."));
    if (f.annual_days_override.trim() && !/^\d{1,3}$/.test(f.annual_days_override.trim())) return a.setError(t("Enter whole days between 0 and 365."));
    a.submit();
  }

  return (
    <ActionDialog open wide title={t(e ? "Edit employee" : "Add employee")} description={t("Don't enter salaries, ID numbers or medical details. This system doesn't store them.")}
      confirmLabel={t(e ? "Save" : "Add employee")} busy={a.busy} error={a.error} onConfirm={confirm} onClose={onClose}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Name in English">{text("name_en", { dir: "ltr", maxLength: 150, autoFocus: true })}</Field>
        <Field label="Name in Arabic">{text("name_ar", { dir: "rtl", maxLength: 150 })}</Field>
        <Field label="Employee number">{text("employee_number", { dir: "ltr", maxLength: 30 })}</Field>
        <Field label="Job title">{text("job_title", { dir: "auto", maxLength: 150 })}</Field>
        <Field label="Department">
          <Choice value={f.department_id} onChange={set("department_id")} label="Department"
            options={[{ value: "", label: t("No department") }, ...(departments.data ?? []).map(d => ({ value: String(d.id), label: nameOf(d) }))]} />
        </Field>
        <Field label="Direct manager"><PersonSelect value={f.manager_id} onChange={set("manager_id")} exclude={e?.id} current={e?.manager} label="Direct manager" empty="No manager" /></Field>
        <Field label="Work email" hint={e ? "The employee signs in with it. Changing it signs them out." : "The employee signs in with it. Leave it empty if they won't sign in."}>{text("email", { type: "email", dir: "ltr", maxLength: 190 })}</Field>
        <Field label="Work phone">{text("phone", { type: "tel", dir: "ltr", maxLength: 30 })}</Field>
        <Field label="Start date">{text("start_date", { type: "date", disabled: own })}</Field>
        <Field label="Contract type">
          <Choice value={f.contract_type} onChange={set("contract_type")} label="Contract type" options={Object.entries(CONTRACT_LABELS).map(([value, l]) => ({ value, label: t(l) }))} />
        </Field>
        <Field label={f.contract_type === "fixed_term" ? "Contract end date" : "Contract end date (optional)"}>{text("contract_end_date", { type: "date", min: f.start_date })}</Field>
        <Field label="Fixed annual days (optional)" hint="Replaces the days from length of service, for example 30 or 45 where the law gives more. Don't note why: age and disability aren't stored.">
          {text("annual_days_override", { inputMode: "numeric", dir: "ltr", maxLength: 3, disabled: own })}
        </Field>
      </div>
      {own && <Notice>{t("This is your own record, so another admin has to change the start date and the fixed annual days.")}</Notice>}
    </ActionDialog>
  );
}

export function MarkLeftDialog({ employee: e, onClose, onDone }: Common & { employee: HrEmployeeDetail }) {
  const [leftOn, setLeftOn] = useState(cairoToday());
  const [reason, setReason] = useState("");
  const a = useHrAction(() => hrApi.markLeft(e.id, { left_on: leftOn, reason: reason.trim() }), () => { onDone(t("Employee marked as left.")); onClose(); });
  return (
    <ActionDialog open danger title={`${t("Mark as left")}: ${nameOf(e)}`} confirmLabel={t("Mark as left")} busy={a.busy} error={a.error} onClose={onClose}
      description={t("Their staff sign-in stops now and their pending leave requests are cancelled. The record stays. This can't be undone.")}
      onConfirm={() => reason.trim().length < 3 ? a.setError(t("Write a reason (at least 3 characters).")) : a.submit()}>
      <Field label="Last day"><Text type="date" value={leftOn} onChange={setLeftOn} min={e.start_date} max={cairoToday()} /></Field>
      <Field label="Reason"><Text value={reason} onChange={setReason} dir="auto" maxLength={500} autoFocus /></Field>
      {e.equipment.length > 0 && <Notice tone="warn">{t("They still have company equipment")}: <bdi>{e.equipment.map(x => `${x.name} (${x.tag})`).join(t(", "))}</bdi></Notice>}
      {e.admin?.active && <Notice tone="warn">{t("Their dashboard login stays active. Turn it off separately in Access Control.")}</Notice>}
    </ActionDialog>
  );
}

/** Shows the link once. It exists only in this dialog: the server keeps a hash of it. */
export function SignInLinkDialog({ employee: e, onClose, onDone }: Common & { employee: HrEmployee }) {
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState<{ url: string; expires: string } | null>(null);
  const a = useHrAction(() => hrApi.issueSignInLink(e.id), r => setLink({ url: `${window.location.origin}/staff/setup#${r.token}`, expires: r.expires_at }));
  const replacing = e.sign_in.state === "ready" || e.sign_in.state === "link_sent";

  if (link) {
    const copy = () => navigator.clipboard.writeText(link.url).then(() => setCopied(true), () => a.setError(t("Couldn't copy. Select the link and copy it.")));
    return (
      <ActionDialog open title={t("Sign-in link")} confirmLabel={t("Done")} error={a.error} onClose={onClose} onConfirm={() => { onDone(t("Sign-in link created.")); onClose(); }}
        description={t("Send this to the employee yourself, privately. It is shown only once: anyone who has it can set the password.")}>
        <textarea readOnly rows={3} value={link.url} dir="ltr" onFocus={ev => ev.target.select()} aria-label={t("Sign-in link")} className={`${inputCls} font-mono text-xs break-all`} style={inputStyle()} />
        <div className="flex items-center justify-between gap-2 text-xs" style={{ color: C.textSecondary }}>
          <span>{t("Works once, until")} {dateTime(link.expires)}</span>
          <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold" style={{ borderColor: C.border, color: C.textPrimary }}>
            {copied ? <Check size={13} /> : <Copy size={13} />} {t(copied ? "Copied" : "Copy link")}
          </button>
        </div>
      </ActionDialog>
    );
  }
  return (
    <ActionDialog open danger={replacing} title={`${t("Sign-in link")}: ${nameOf(e)}`} confirmLabel={t(replacing ? "Replace the link" : "Create link")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}
      description={t("The employee opens the link and sets their own password for the staff page. It works once, for 7 days.")}>
      {replacing && <Notice tone="warn">{t("This ends their current password, link and sessions. They can't sign in until they use the new link.")}</Notice>}
      <p className="text-xs" style={{ color: C.textSecondary }}>{t("They sign in with")} <bdi className="font-semibold" style={{ color: C.textPrimary }}>{e.email}</bdi></p>
    </ActionDialog>
  );
}

export function AdminLinkDialog({ employee: e, onClose, onDone }: Common & { employee: HrEmployee }) {
  const admins = useQuery({ queryKey: ["hr", "admins"], queryFn: hrApi.admins });
  const [value, setValue] = useState(String(e.admin?.id ?? ""));
  const a = useHrAction(() => hrApi.linkAdmin(e.id, Number(value) || null), () => { onDone(t("Dashboard login updated.")); onClose(); });
  const options = (admins.data ?? []).filter(x => !x.employee_id || x.employee_id === e.id).map(x => ({ value: String(x.id), label: `${x.name} (${x.email})` }));
  return (
    <ActionDialog open title={t("Linked dashboard login")} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}
      description={t("If this employee is also a dashboard admin, link the two so they can't approve their own leave. Linking gives no access.")}>
      <Field label="Dashboard login"><Choice value={value} onChange={setValue} label="Dashboard login" options={[{ value: "", label: t("Not a dashboard admin") }, ...options]} /></Field>
    </ActionDialog>
  );
}

export function AdjustDialog({ employee: e, year, types, onClose, onDone }: Common & { employee: HrEmployee; year: number; types: LeaveTypeCode[] }) {
  const [type, setType] = useState<string>("annual");
  const [days, setDays] = useState("");
  const [reason, setReason] = useState("");
  const a = useHrAction(() => hrApi.adjust(e.id, { type: type as LeaveTypeCode, year, days: Number(days), reason: reason.trim() }), () => { onDone(t("Balance adjusted.")); onClose(); });
  return (
    <ActionDialog open title={`${t("Adjust balance")}: ${year}`} confirmLabel={t("Adjust balance")} busy={a.busy} error={a.error} onClose={onClose}
      description={t("Adds or takes days for this year only, for example days carried over. To undo one, add the opposite.")}
      onConfirm={() => !/^-?\d{1,3}$/.test(days.trim()) || Number(days) === 0 ? a.setError(t("Enter whole days, for example 3 or -2.")) : reason.trim().length < 3 ? a.setError(t("Write a reason (at least 3 characters).")) : a.submit()}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Leave type"><Choice value={type} onChange={setType} label="Leave type" options={types.map(c => ({ value: c, label: t(LEAVE_TYPE_LABELS[c]) }))} /></Field>
        <Field label="Days (+ or -)"><Text value={days} onChange={setDays} dir="ltr" maxLength={4} placeholder="3" autoFocus /></Field>
      </div>
      <Field label="Reason"><Text value={reason} onChange={setReason} dir="auto" maxLength={500} /></Field>
    </ActionDialog>
  );
}
