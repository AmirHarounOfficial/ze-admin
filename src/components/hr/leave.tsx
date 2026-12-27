// Leave as HR sees it: the table with its actions, and the approve, reject, cancel and record dialogs.
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { C } from "@/theme";
import { t } from "@/i18n";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { Notice } from "@/components/treasury/shared";
import { hrApi, type HrLeaveListParams } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { date, num } from "@/api/format";
import type { HrLeave, HrPerson, LeaveInput, LeaveTypeCode } from "@/api/types";
import { PersonSelect } from "./employeeDialogs";
import { Choice, Field, LEAVE_TYPE_LABELS, Period, PreviewBox, Text, cairoToday, leaveTypeOptions, nameOf, personLabel, useHrAction } from "./shared";

type Action = { kind: "approve" | "reject" | "cancel"; leave: HrLeave };

export function LeaveTable({ params, onPage, onDone, hideEmployee, empty = "No leave found." }: {
  params: HrLeaveListParams; onPage: (page: number) => void; onDone: (msg: string) => void; hideEmployee?: boolean; empty?: string;
}) {
  const navigate = useNavigate();
  const canDecide = useAuth().can("dashboard.hr.leave.approve");
  const [action, setAction] = useState<Action | null>(null);
  const q = useQuery({ queryKey: ["hr", "leaves", params], queryFn: () => hrApi.leaves(params), placeholderData: keepPreviousData });
  if (q.isPending) return <LoadingBlock />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  const { data: rows, meta } = q.data;
  const cols = hideEmployee ? 5 : 6;

  return (
    <div className="space-y-3">
      <TableWrapper>
        <thead><tr>{!hideEmployee && <Th>Employee</Th>}<Th>Leave type</Th><Th>Dates</Th><Th>Working days</Th><Th>Status</Th><Th>Actions</Th></tr></thead>
        <tbody>
          {rows.length === 0 && <EmptyRow cols={cols} label={empty} />}
          {rows.map(l => (
            <tr key={l.id}>
              {!hideEmployee && (
                <Td>
                  <button onClick={() => navigate(`/hrm/employees/${l.employee.id}`)} className="text-sm text-start hover:underline">
                    <span className="font-medium" dir="auto">{nameOf(l.employee)}</span>
                    <span className="block text-[11px]" style={{ color: C.textMuted }}><bdi>{l.employee.employee_number}</bdi></span>
                  </button>
                </Td>
              )}
              <Td>{t(LEAVE_TYPE_LABELS[l.type])}</Td>
              <Td><Period from={l.start_date} to={l.end_date} /><Details leave={l} /></Td>
              <Td>{num(l.days)}</Td>
              <Td><StatusBadge status={l.status} /></Td>
              <Td><Actions leave={l} canDecide={canDecide} onAction={kind => setAction({ kind, leave: l })} /></Td>
            </tr>
          ))}
        </tbody>
      </TableWrapper>
      {meta.last_page > 1 && <Pager page={meta.current_page} lastPage={meta.last_page} total={meta.total} onChange={onPage} />}
      {action?.kind === "approve" && <ApproveDialog leave={action.leave} onClose={() => setAction(null)} onDone={onDone} />}
      {action && action.kind !== "approve" && <ReasonDialog kind={action.kind} leave={action.leave} onClose={() => setAction(null)} onDone={onDone} />}
    </div>
  );
}

function Details({ leave: l }: { leave: HrLeave }) {
  const lines: [string, string | null][] = [
    ["Note", l.note], ["Recorded by", l.recorded_by], ["Over the balance because", l.override_reason],
    ["Approved by", l.status !== "rejected" && !l.recorded_by ? l.decided_by : null],
    ["Rejected by", l.status === "rejected" ? l.decided_by : null], ["Reason", l.reject_reason],
    ["Cancelled by", l.status === "cancelled" ? l.cancelled_by ?? t("The employee") : null],
    ["Reason for cancelling", l.cancel_reason && t(l.cancel_reason)],
    ["Requested on", l.status === "pending" ? date(l.created_at) : null],
  ];
  return (
    <div className="text-[11px] mt-0.5 max-w-xs" style={{ color: C.textMuted }}>
      {lines.filter(([, v]) => v).map(([label, v]) => <div key={label}>{t(label)}: <bdi>{v}</bdi></div>)}
    </div>
  );
}

function Actions({ leave: l, canDecide, onAction }: { leave: HrLeave; canDecide: boolean; onAction: (kind: Action["kind"]) => void }) {
  if (!canDecide || (l.status !== "pending" && l.status !== "approved")) return <span style={{ color: C.textMuted }}>—</span>;
  if (l.is_own) return <span className="text-[11px]" style={{ color: C.textSecondary }}>{t("This is your own leave. Another admin has to decide it.")}</span>;
  const btn = (kind: Action["kind"], label: string, bg: string, color: string) => (
    <button onClick={() => onAction(kind)} className="text-xs px-2.5 py-1 rounded-md font-medium whitespace-nowrap" style={{ background: bg, color }}>{t(label)}</button>
  );
  return (
    <div className="flex gap-1.5">
      {l.status === "pending" ? <>{btn("approve", "Approve", C.greenLight, C.greenText)}{btn("reject", "Reject", C.redLight, C.red)}</> : btn("cancel", "Cancel leave", C.redLight, C.red)}
    </div>
  );
}

const Summary = ({ leave: l }: { leave: HrLeave }) => (
  <div className="text-sm" style={{ color: C.textPrimary }}>
    <b dir="auto">{nameOf(l.employee)}</b>
    <div className="text-xs mt-0.5" style={{ color: C.textSecondary }}>{t(LEAVE_TYPE_LABELS[l.type])} · <Period from={l.start_date} to={l.end_date} /> · {t("Working days")}: {num(l.days)}</div>
  </div>
);

function ApproveDialog({ leave: l, onClose, onDone }: { leave: HrLeave; onClose: () => void; onDone: (msg: string) => void }) {
  const a = useHrAction(() => hrApi.approveLeave(l.id), () => { onDone(t("Leave approved.")); onClose(); });
  const years = [...new Set([l.start_date, l.end_date].map(d => Number(d.slice(0, 4))))];
  const balances = useQueries({ queries: years.map(y => ({ queryKey: ["hr", "balance", l.employee.id, y], queryFn: () => hrApi.balance(l.employee.id, y) })) });
  return (
    <ActionDialog open title={t("Approve leave")} confirmLabel={t("Approve")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}>
      <Summary leave={l} />
      {l.note && <p className="text-xs" style={{ color: C.textSecondary }}>{t("Note")}: <bdi>{l.note}</bdi></p>}
      <div className="text-xs space-y-1" style={{ color: C.textSecondary }}>
        {balances.map((b, i) => {
          const row = b.data?.types.find(r => r.type === l.type);
          return <div key={years[i]}>{t("Left before this request")} (<bdi>{years[i]}</bdi>): <b dir="ltr" style={{ color: C.textPrimary }}>{!row ? "…" : row.remaining === null ? t("No limit") : num(row.remaining)}</b></div>;
        })}
      </div>
    </ActionDialog>
  );
}

function ReasonDialog({ kind, leave: l, onClose, onDone }: { kind: "reject" | "cancel"; leave: HrLeave; onClose: () => void; onDone: (msg: string) => void }) {
  const [reason, setReason] = useState("");
  const reject = kind === "reject";
  const a = useHrAction(() => (reject ? hrApi.rejectLeave : hrApi.cancelLeave)(l.id, reason.trim()), () => { onDone(t(reject ? "Leave rejected." : "Leave cancelled.")); onClose(); });
  return (
    <ActionDialog open danger title={t(reject ? "Reject leave" : "Cancel approved leave")} confirmLabel={t(reject ? "Reject" : "Cancel leave")} busy={a.busy} error={a.error} onClose={onClose}
      description={t(reject ? "The employee sees the reason on their page." : "The days go back to the balance. The employee sees the reason on their page.")}
      onConfirm={() => reason.trim().length < 3 ? a.setError(t("Write a reason (at least 3 characters).")) : a.submit()}>
      <Summary leave={l} />
      <Field label="Reason"><Text value={reason} onChange={setReason} dir="auto" maxLength={500} autoFocus /></Field>
    </ActionDialog>
  );
}

/** Leave for someone who can't sign in, or over the balance with a reason. Approved at once. */
export function RecordLeaveDialog({ employee, onClose, onDone }: { employee?: HrPerson; onClose: () => void; onDone: (msg: string) => void }) {
  const [who, setWho] = useState(String(employee?.id ?? ""));
  const [type, setType] = useState<string>("annual");
  const [from, setFrom] = useState(cairoToday());
  const [to, setTo] = useState(cairoToday());
  const [note, setNote] = useState("");
  const [override, setOverride] = useState("");
  const input: LeaveInput = { type: type as LeaveTypeCode, start_date: from, end_date: to };
  const ready = !!who && !!from && !!to && to >= from;
  const preview = useQuery({ queryKey: ["hr", "leave-preview", who, type, from, to], queryFn: () => hrApi.previewLeave(Number(who), input), enabled: ready, retry: false });
  const over = ready && !!preview.data?.over_balance;
  const a = useHrAction(() => hrApi.recordLeave({ ...input, employee_id: Number(who), note: note.trim() || undefined, override_reason: over ? override.trim() || undefined : undefined }),
    () => { onDone(t("Leave recorded.")); onClose(); });

  function confirm() {
    if (!who) return a.setError(t("Choose an employee."));
    if (!ready) return a.setError(t("Choose an end date on or after the start date, no later than next year."));
    if (over && override.trim().length < 3) return a.setError(t("Write why this goes over the balance."));
    a.submit();
  }
  return (
    <ActionDialog open title={t("Record leave")} description={t("For someone who can't sign in. The leave is approved at once.")}
      confirmLabel={t("Record leave")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={confirm}>
      <Field label="Employee">
        {employee ? <div className="text-sm" dir="auto" style={{ color: C.textPrimary }}>{personLabel(employee)}</div> : <PersonSelect value={who} onChange={setWho} label="Employee" empty="Choose an employee" />}
      </Field>
      <Field label="Leave type"><Choice value={type} onChange={setType} label="Leave type" options={leaveTypeOptions()} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="First day"><Text type="date" value={from} onChange={v => { setFrom(v); if (to < v) setTo(v); }} /></Field>
        <Field label="Last day off"><Text type="date" value={to} onChange={setTo} min={from} /></Field>
      </div>
      <PreviewBox preview={preview.data} loading={preview.isFetching} error={preview.error} />
      {over && <Field label="Why it goes over the balance"><Text value={override} onChange={setOverride} dir="auto" maxLength={500} /></Field>}
      <Field label="Note (optional)" hint="Don't write medical details."><Text value={note} onChange={setNote} dir="auto" maxLength={500} /></Field>
      {type === "sick" && <Notice>{t("Only the leave type is stored for sick leave. Don't write medical details.")}</Notice>}
    </ActionDialog>
  );
}
