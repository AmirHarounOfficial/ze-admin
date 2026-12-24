// One employee: job, sign-in, leave balance and leave history. No salaries or documents are stored.
import React, { useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { KeyRound, Link2, LogOut, Pencil, Plus, SlidersHorizontal } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { BackBtn, InfoCard, InfoRow, OutlineBtn, PrimaryBtn, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { Notice } from "@/components/treasury/shared";
import { AdjustDialog, AdminLinkDialog, EmployeeDialog, MarkLeftDialog, SignInLinkDialog } from "@/components/hr/employeeDialogs";
import { LeaveTable, RecordLeaveDialog } from "@/components/hr/leave";
import { BalanceCards, CONTRACT_LABELS, LEAVE_TYPE_LABELS, cairoToday, day, nameOf } from "@/components/hr/shared";
import { hrApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { date, dateTime, num } from "@/api/format";
import type { HrEmployeeDetail } from "@/api/types";

type Dialog = "edit" | "left" | "signin" | "admin" | "adjust" | "record";

const SIGN_IN_LABELS = { none: "Not set up", link_sent: "Link sent, password not set yet", link_expired: "Link expired", ready: "Ready" };

export function HRMEmployeeDetailPage() {
  const { id = "" } = useParams();
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [year, setYear] = useState(Number(cairoToday().slice(0, 4)));
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ["hr", "employee", id], queryFn: () => hrApi.employee(id) });
  const balance = useQuery({ queryKey: ["hr", "balance", Number(id), year], queryFn: () => hrApi.balance(id, year) });

  if (q.isPending) return <LoadingBlock />;
  if (q.isError) return <div className="space-y-4"><BackBtn to="/hrm/employees" /><ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;
  const e = q.data;
  const left = e.status === "left";
  const canManage = can("dashboard.hr.manage");
  const close = { onClose: () => setDialog(null), onDone: showToast };
  const thisYear = Number(cairoToday().slice(0, 4));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <BackBtn to="/hrm/employees" />
        <div className="flex-1 min-w-48">
          <div className="flex items-center gap-2 flex-wrap"><h1 className="text-lg font-bold" dir="auto" style={{ color: C.textPrimary }}>{nameOf(e)}</h1><StatusBadge status={e.status} /></div>
          <div className="text-xs" style={{ color: C.textMuted }}><bdi>{e.employee_number}</bdi> · <bdi>{e.job_title}</bdi></div>
        </div>
        {canManage && (
          <div className="flex gap-2 flex-wrap">
            <OutlineBtn small onClick={() => setDialog("edit")}><Pencil size={13} /> {t("Edit")}</OutlineBtn>
            {!left && e.email && <OutlineBtn small onClick={() => setDialog("signin")}><KeyRound size={13} /> {t("Sign-in link")}</OutlineBtn>}
            {!left && !e.is_self && <PrimaryBtn small danger onClick={() => setDialog("left")}><LogOut size={13} /> {t("Mark as left")}</PrimaryBtn>}
          </div>
        )}
      </div>

      {left && e.admin?.active && (
        <Notice tone="warn">
          <b>{t("Has left, but their dashboard login still works")}</b> (<bdi>{e.admin.email}</bdi>). {t("Turn it off in Access Control.")}{" "}
          {can("dashboard.system.view") && <AccessLink />}
        </Notice>
      )}
      {e.is_self && <Notice>{t("This is your own record. Another admin has to decide your leave, adjust your balance or change your linked login.")}</Notice>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <InfoCard title="Job">
          <InfoRow label="Name in English" value={<bdi>{e.name_en}</bdi>} />
          <InfoRow label="Name in Arabic" value={<bdi>{e.name_ar}</bdi>} />
          <InfoRow label="Department" value={<bdi>{e.department ? nameOf(e.department) : "—"}</bdi>} />
          <InfoRow label="Direct manager" value={<>{e.manager ? <bdi>{nameOf(e.manager)}</bdi> : "—"}{e.manager?.has_left && ` – ${t("Left")}`}</>} />
          {e.reports.length > 0 && <InfoRow label="Manages" value={e.reports.map(nameOf).join(t(", "))} />}
          <InfoRow label="Start date" value={day(e.start_date)} />
          <InfoRow label="Contract type" value={CONTRACT_LABELS[e.contract_type]} />
          {e.contract_end_date && <InfoRow label="Contract end date" value={day(e.contract_end_date)} />}
          {e.annual_days_override !== null && <InfoRow label="Fixed annual days" value={num(e.annual_days_override)} />}
          {e.equipment.length > 0 && <InfoRow label={left ? "Equipment to return" : "Company equipment"} value={<bdi>{e.equipment.map(x => `${x.name} (${x.tag})`).join(t(", "))}</bdi>} />}
          {left && <InfoRow label="Last day" value={day(e.left_on)} />}
          {left && <InfoRow label="Reason for leaving" value={<bdi>{e.left_reason}</bdi>} />}
        </InfoCard>
        <InfoCard title="Contact and sign-in">
          <InfoRow label="Work email" value={<bdi>{e.email ?? "—"}</bdi>} />
          <InfoRow label="Work phone" value={<span dir="ltr">{e.phone ?? "—"}</span>} />
          <InfoRow label="Staff page sign-in" value={t(left ? "Stopped" : SIGN_IN_LABELS[e.sign_in.state])} />
          {!left && e.sign_in.state === "link_sent" && <InfoRow label="Link works until" value={dateTime(e.sign_in.link_expires_at)} />}
          <InfoRow label="Last staff sign-in" value={dateTime(e.sign_in.last_login_at)} />
          <InfoRow label="Dashboard login" value={<LinkedAdmin e={e} onEdit={canManage && !e.is_self ? () => setDialog("admin") : undefined} />} />
          {!e.email && !left && <p className="text-[11px] mt-3" style={{ color: C.textMuted }}>{t("Without a work email they can't sign in. HR can record their leave.")}</p>}
        </InfoCard>
      </div>

      <div className="flex items-center gap-3 flex-wrap pt-2">
        <h2 className="text-base font-semibold flex-1" style={{ color: C.textPrimary }}>{t("Leave balance")}</h2>
        <select value={year} onChange={ev => setYear(Number(ev.target.value))} aria-label={t("Year")} className="px-3 py-1.5 rounded-lg border text-xs" style={{ borderColor: C.border, background: C.card, color: C.textPrimary }}>
          {[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        {canManage && !e.is_self && balance.data && <OutlineBtn small onClick={() => setDialog("adjust")}><SlidersHorizontal size={13} /> {t("Adjust balance")}</OutlineBtn>}
      </div>
      {balance.isPending ? <LoadingBlock /> : balance.isError ? <ErrorBlock error={balance.error} onRetry={() => balance.refetch()} /> : (
        <>
          <BalanceCards balance={balance.data} />
          {balance.data.adjustments.length > 0 && (
            <InfoCard title="Adjustments">
              {balance.data.adjustments.map(a => (
                <div key={a.id} className="text-xs py-2 border-b last:border-b-0" style={{ borderColor: C.border, color: C.textSecondary }}>
                  <b dir="ltr" style={{ color: C.textPrimary }}>{a.days > 0 ? "+" : ""}{num(a.days)}</b> {t(LEAVE_TYPE_LABELS[a.type])} · <bdi>{a.reason}</bdi> · <bdi>{a.admin ?? "—"}</bdi> · {date(a.created_at)}
                </div>
              ))}
            </InfoCard>
          )}
        </>
      )}

      <div className="flex items-center gap-3 pt-2">
        <h2 className="text-base font-semibold flex-1" style={{ color: C.textPrimary }}>{t("Leave history")}</h2>
        {can("dashboard.hr.leave.approve") && !left && !e.is_self && <PrimaryBtn small onClick={() => setDialog("record")}><Plus size={13} /> {t("Record leave")}</PrimaryBtn>}
      </div>
      <LeaveTable params={{ employee_id: e.id, page }} onPage={setPage} onDone={showToast} hideEmployee />

      {dialog === "edit" && <EmployeeDialog employee={e} {...close} />}
      {dialog === "left" && <MarkLeftDialog employee={e} {...close} />}
      {dialog === "signin" && <SignInLinkDialog employee={e} {...close} />}
      {dialog === "admin" && <AdminLinkDialog employee={e} {...close} />}
      {dialog === "adjust" && balance.data && <AdjustDialog employee={e} year={year} types={balance.data.types.filter(r => r.entitlement !== null).map(r => r.type)} {...close} />}
      {dialog === "record" && <RecordLeaveDialog employee={{ ...e, has_left: left }} {...close} />}
    </div>
  );
}

function LinkedAdmin({ e, onEdit }: { e: HrEmployeeDetail; onEdit?: () => void }) {
  return (
    <span className="inline-flex items-center gap-2">
      {e.admin ? <span><bdi>{e.admin.email}</bdi> ({t(e.admin.active ? "Active" : "Inactive")})</span> : t("Not linked")}
      {onEdit && <button onClick={onEdit} className="text-xs inline-flex items-center gap-1 hover:underline" style={{ color: C.blueMid }}><Link2 size={12} /> {t("Change")}</button>}
    </span>
  );
}

function AccessLink() {
  const navigate = useNavigate();
  return <button onClick={() => navigate("/system/permissions")} className="text-xs underline font-semibold">{t("Open Access Control")}</button>;
}
