// /staff: an employee's sign-in, or their own leave once signed in.
import React, { useEffect, useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { StaffButton, StaffError, StaffShell, staffInput } from "@/components/hr/StaffShell";
import { BalanceCards, Choice, Field, LEAVE_TYPE_LABELS, Period, PreviewBox, Text, cairoToday, day, hrError, leaveTypeOptions, nameOf, useHrAction } from "@/components/hr/shared";
import { num } from "@/api/format";
import { staffApi, useStaffSignedIn, type StaffLeave } from "@/api/staff";
import type { LeaveInput, LeaveTypeCode } from "@/api/types";

export function StaffHomePage() {
  const signedIn = useStaffSignedIn();
  const queryClient = useQueryClient();
  const wasSignedIn = useRef(signedIn);
  const signingOut = useRef(false);
  const [ended, setEnded] = useState(false);

  // Nothing of one person may stay in memory for the next one on a shared phone.
  useEffect(() => {
    if (!signedIn) queryClient.removeQueries({ queryKey: ["staff"] });
    setEnded(!signedIn && wasSignedIn.current && !signingOut.current);
    signingOut.current = false;
    wasSignedIn.current = signedIn;
  }, [signedIn, queryClient]);

  if (!signedIn) return <StaffShell><SignIn ended={ended} /></StaffShell>;
  return <StaffShell onSignOut={() => { signingOut.current = true; staffApi.logout(); }}><MyLeave /></StaffShell>;
}

function SignIn({ ended }: { ended: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return setError(t("Enter your work email and password."));
    setError(null);
    setBusy(true);
    staffApi.login(email.trim(), password).catch(err => { setError(hrError(err)); setBusy(false); });
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <h1 className="text-xl font-bold" style={{ color: C.textPrimary }}>{t("Staff sign-in")}</h1>
        <p className="text-sm mt-1" style={{ color: C.textSecondary }}>{t("For ZeTime employees: request leave and see your balance.")}</p>
      </div>
      {ended && !error && <p className="text-sm px-3 py-2.5 rounded-xl" role="status" style={{ background: C.orangeLight, color: C.orange }}>{t("Your session has ended. Please sign in again.")}</p>}
      <Field label="Work email"><Text type="email" value={email} onChange={setEmail} autoComplete="username" className={staffInput} dir="ltr" /></Field>
      <Field label="Password"><Text type="password" value={password} onChange={setPassword} autoComplete="current-password" className={staffInput} dir="ltr" /></Field>
      {error && <StaffError>{error}</StaffError>}
      <StaffButton type="submit" busy={busy}>{t("Sign in")}</StaffButton>
      <p className="text-xs text-center" style={{ color: C.textSecondary }}>{t("Forgot your password or don't have one yet? Ask HR for a new link.")}</p>
    </form>
  );
}

function MyLeave() {
  const thisYear = Number(cairoToday().slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const [page, setPage] = useState(1);
  const [requesting, setRequesting] = useState(false);
  const [cancelling, setCancelling] = useState<StaffLeave | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const me = useQuery({ queryKey: ["staff", "me"], queryFn: staffApi.me });
  const balance = useQuery({ queryKey: ["staff", "balance", year], queryFn: () => staffApi.balance(year), placeholderData: keepPreviousData });
  const leaves = useQuery({ queryKey: ["staff", "leaves", page], queryFn: () => staffApi.leaves(page), placeholderData: keepPreviousData });
  const holidays = useQuery({ queryKey: ["staff", "holidays"], queryFn: staffApi.holidays });
  const upcoming = holidays.data?.filter(h => h.date >= cairoToday()) ?? [];
  const heading = (text: string) => <h2 className="text-base font-semibold" style={{ color: C.textPrimary }}>{t(text)}</h2>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold" style={{ color: C.textPrimary }}><bdi>{me.data ? nameOf(me.data) : "…"}</bdi></h1>
        <p className="text-sm" style={{ color: C.textSecondary }}><bdi>{me.data?.job_title ?? " "}</bdi></p>
      </div>
      {message && <p role="status" className="text-sm px-3 py-2.5 rounded-xl" style={{ background: C.greenLight, color: C.greenText }}>{message}</p>}
      <StaffButton onClick={() => { setMessage(null); setRequesting(true); }}><CalendarPlus size={16} /> {t("Request leave")}</StaffButton>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          {heading("My leave balance")}
          <select value={year} onChange={e => setYear(Number(e.target.value))} aria-label={t("Year")} className="px-3 py-2 rounded-lg border text-base" style={{ borderColor: C.border, background: C.card, color: C.textPrimary }}>
            {[thisYear, thisYear + 1].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        {balance.isPending ? <LoadingBlock /> : balance.isError ? <ErrorBlock error={balance.error} onRetry={() => balance.refetch()} /> : <BalanceCards balance={balance.data} />}
      </section>

      <section className="space-y-3">
        {heading("My requests")}
        {leaves.isPending ? <LoadingBlock /> : leaves.isError ? <ErrorBlock error={leaves.error} onRetry={() => leaves.refetch()} /> : (
          <>
            {leaves.data.data.length === 0 && <p className="text-sm py-6 text-center rounded-xl border" style={{ background: C.card, borderColor: C.border, color: C.textMuted }}>{t("You haven't requested any leave yet.")}</p>}
            {leaves.data.data.map(l => <LeaveCard key={l.id} leave={l} onCancel={() => { setMessage(null); setCancelling(l); }} />)}
            {leaves.data.meta.last_page > 1 && <Pager page={leaves.data.meta.current_page} lastPage={leaves.data.meta.last_page} total={leaves.data.meta.total} onChange={setPage} />}
          </>
        )}
      </section>

      {upcoming.length > 0 && (
        <section className="space-y-3">
          {heading("Public holidays")}
          <ul className="rounded-xl border px-4" style={{ background: C.card, borderColor: C.border }}>
            {upcoming.map(h => (
              <li key={h.date} className="flex justify-between gap-3 py-3 border-b last:border-b-0 text-sm" style={{ borderColor: C.border, color: C.textPrimary }}>
                <span dir="auto">{nameOf(h)}</span><span style={{ color: C.textSecondary }}>{day(h.date)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {requesting && <RequestDialog onClose={() => setRequesting(false)} onDone={setMessage} />}
      {cancelling && <CancelDialog leave={cancelling} onClose={() => setCancelling(null)} onDone={setMessage} />}
    </div>
  );
}

function LeaveCard({ leave: l, onCancel }: { leave: StaffLeave; onCancel: () => void }) {
  return (
    <div className="rounded-xl border p-4 text-sm space-y-1" style={{ background: C.card, borderColor: C.border, color: C.textSecondary }}>
      <div className="flex items-center justify-between gap-2">
        <b style={{ color: C.textPrimary }}>{t(LEAVE_TYPE_LABELS[l.type])}</b><StatusBadge status={l.status} />
      </div>
      <div><Period from={l.start_date} to={l.end_date} /> · {t("Working days")}: {num(l.days)}</div>
      {l.note && <div>{t("Note")}: <bdi>{l.note}</bdi></div>}
      {l.reject_reason && <div style={{ color: C.red }}>{t("Reason")}: <bdi>{l.reject_reason}</bdi></div>}
      {l.cancel_reason && <div>{t("Reason for cancelling")}: <bdi>{t(l.cancel_reason)}</bdi></div>}
      {l.status === "pending" && <button onClick={onCancel} className="mt-1 py-2 text-sm font-semibold" style={{ color: C.red }}>{t("Cancel request")}</button>}
    </div>
  );
}

function RequestDialog({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const [type, setType] = useState<string>("annual");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const input: LeaveInput = { type: type as LeaveTypeCode, start_date: from, end_date: to };
  const ready = !!from && !!to && to >= from;
  const preview = useQuery({ queryKey: ["staff", "preview", type, from, to], queryFn: () => staffApi.preview(input), enabled: ready, retry: false });
  const a = useHrAction(() => staffApi.request({ ...input, note: note.trim() || undefined }), () => { onDone(t("Request sent. You will see the decision here.")); onClose(); }, "staff");
  return (
    <ActionDialog open title={t("Request leave")} confirmLabel={t("Send request")} busy={a.busy} error={a.error} onClose={onClose}
      onConfirm={() => ready ? a.submit() : a.setError(t("Choose the first and last day of your leave."))}>
      <Field label="Leave type"><Choice value={type} onChange={setType} label="Leave type" options={leaveTypeOptions()} className={staffInput} /></Field>
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
        <Field label="First day"><Text type="date" value={from} onChange={v => { setFrom(v); if (!to || to < v) setTo(v); }} className={staffInput} /></Field>
        <Field label="Last day off"><Text type="date" value={to} onChange={setTo} min={from} className={staffInput} /></Field>
      </div>
      <PreviewBox preview={preview.data} loading={preview.isFetching} error={preview.error} />
      <Field label="Note (optional)" hint="Don't write medical details."><Text value={note} onChange={setNote} dir="auto" maxLength={500} className={staffInput} /></Field>
    </ActionDialog>
  );
}

function CancelDialog({ leave: l, onClose, onDone }: { leave: StaffLeave; onClose: () => void; onDone: (msg: string) => void }) {
  const a = useHrAction(() => staffApi.cancel(l.id), () => { onDone(t("Request cancelled.")); onClose(); }, "staff");
  return (
    <ActionDialog open danger title={t("Cancel request")} confirmLabel={t("Cancel request")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}>
      <p className="text-sm" style={{ color: C.textPrimary }}>{t(LEAVE_TYPE_LABELS[l.type])} · <Period from={l.start_date} to={l.end_date} /></p>
    </ActionDialog>
  );
}
