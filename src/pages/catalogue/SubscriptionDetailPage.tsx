// One provider subscription: period, points, payments, the provider's other plans and what admins changed.
import React, { useState } from "react";
import { Navigate, useNavigate, useOutletContext, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, ExternalLink, OctagonX } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { BackBtn, InfoCard, InfoRow, OutlineBtn, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { Field, Text, cairoToday, day } from "@/components/hr/shared";
import { Note, useCatalogueAction } from "@/components/catalogue/shared";
import { DaysLeft, PAYMENT_SOURCE, SUBSCRIPTIONS_URL, providerLabel, stoppedNote } from "@/components/catalogue/subscriptions";
import { catalogueApi } from "@/api/endpoints";
import { actionLabel } from "@/api/permissions";
import { useAuth } from "@/api/useAuth";
import { dateTime, localized, money, num } from "@/api/format";
import type { ProviderSubscriptionDetail } from "@/api/types";

export function SubscriptionDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const [dialog, setDialog] = useState<"date" | "stop" | null>(null);
  const valid = /^\d+$/.test(id);
  const q = useQuery({ queryKey: ["catalogue", "subscriptions", "one", id], queryFn: () => catalogueApi.subscription(id), enabled: valid });

  if (!valid) return <Navigate to={SUBSCRIPTIONS_URL} replace />;
  if (q.isPending) return <LoadingBlock height={280} />;
  if (q.isError) return <div className="space-y-4"><BackBtn to={SUBSCRIPTIONS_URL} /><ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;
  const s = q.data;
  const canChange = can("dashboard.catalogue.subscriptions.manage") && s.state === "active";

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <BackBtn to={SUBSCRIPTIONS_URL} />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold" style={{ color: C.textPrimary }} dir="auto">{providerLabel(s.provider)}</h1>
              <StatusBadge status={s.state} />
            </div>
            <div className="text-xs mt-0.5" style={{ color: C.textMuted }}><span className="font-mono">#{s.id}</span> · <bdi>{s.plan ? localized(s.plan.name) : "—"}</bdi></div>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {canChange && s.end_date && <OutlineBtn small onClick={() => setDialog("date")}><CalendarPlus size={12} /> {t("Change end date")}</OutlineBtn>}
          {canChange && <OutlineBtn small onClick={() => setDialog("stop")}><OctagonX size={12} /> {t("Stop subscription")}</OutlineBtn>}
          {s.provider && can("dashboard.providers.view") && <OutlineBtn small onClick={() => navigate(`/providers/registry/${s.provider!.id}`)}><ExternalLink size={12} /> {t("Provider profile")}</OutlineBtn>}
        </div>
      </div>
      {s.payment_source === "unverified" && <Note>{t("“Not verified” means the provider app marked the plan as paid without charging a card. Don't count it as income.")}</Note>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <InfoCard title="Period">
          <InfoRow label="Started on" value={<>{day(s.start_date)}</>} />
          <InfoRow label="Ends on" value={<div className="text-end">{day(s.end_date)}<DaysLeft days={s.days_left} /></div>} />
          <InfoRow label="Bought" value={<>{dateTime(s.created_at)}</>} />
          {s.state === "stopped" && <InfoRow label="Why it is off" value={stoppedNote(s)} />}
        </InfoCard>
        <InfoCard title="Points">
          <InfoRow label="Points balance" value={<>{num(s.points)}</>} />
          <InfoRow label="Used" value={<>{num(s.used_points)}</>} />
          {s.carried_points > 0 && <InfoRow label="Carried over from the last plan" value={<>{num(s.carried_points)} · {t("until")} {day(s.carried_until)}</>} />}
        </InfoCard>
        <InfoCard title="Payment">
          <InfoRow label="Amount with tax" value={<>{money(s.fee)}</>} />
          <InfoRow label="Tax" value={<span dir="ltr">{num(s.tax)}%</span>} />
          <InfoRow label="Payment" value={s.payment_source ? PAYMENT_SOURCE[s.payment_source] : <StatusBadge status={s.payment_status} />} />
          <InfoRow label="Transaction" value={<bdi className="font-mono break-all">{s.transaction_id ?? "—"}</bdi>} />
          {s.invoice_url && /^https?:\/\//.test(s.invoice_url) && <InfoRow label="Invoice" value={<a href={s.invoice_url} target="_blank" rel="noreferrer" className="underline">{t("Open")}</a>} />}
        </InfoCard>
      </div>

      <Section title="Payments">
        <thead><tr><Th>ID</Th><Th>Date</Th><Th>Amount</Th><Th>Status</Th></tr></thead>
        <tbody>
          {s.payments.length === 0 && <EmptyRow cols={4} label="No payments recorded." />}
          {s.payments.map(p => <tr key={p.id}><Td mono>#{p.id}</Td><Td>{day(p.date)}</Td><Td mono>{money(p.amount)}</Td><Td><StatusBadge status={p.status} /></Td></tr>)}
        </tbody>
      </Section>

      <Section title="Other subscriptions of this provider">
        <thead><tr><Th>Plan</Th><Th>Period</Th><Th>Paid</Th><Th>Status</Th></tr></thead>
        <tbody>
          {s.others.length === 0 && <EmptyRow cols={4} label="This is the only one." />}
          {s.others.map(o => (
            <tr key={o.id}>
              <Td><button className="text-xs text-start hover:underline" onClick={() => navigate(`${SUBSCRIPTIONS_URL}/${o.id}`)}><bdi>{o.plan ? localized(o.plan.name) : `#${o.id}`}</bdi></button></Td>
              <Td><span className="text-xs whitespace-nowrap">{day(o.start_date)} – {day(o.end_date)}</span></Td><Td mono>{money(o.fee)}</Td><Td><StatusBadge status={o.state} /></Td>
            </tr>
          ))}
        </tbody>
      </Section>

      <Section title="Changes by admins">
        <thead><tr><Th>When</Th><Th>Admin</Th><Th>Change</Th><Th>Reason</Th></tr></thead>
        <tbody>
          {s.changes.length === 0 && <EmptyRow cols={4} label="No admin has changed it." />}
          {s.changes.map(c => (
            <tr key={c.id}>
              <Td><span className="text-xs whitespace-nowrap">{dateTime(c.at)}</span></Td><Td><bdi className="text-xs">{c.admin ?? "—"}</bdi></Td>
              <Td><span className="text-xs">{actionLabel(c.action)}{c.to && <>: {day(c.from)} {t("to")} {day(c.to)}</>}</span></Td><Td><span className="text-xs" dir="auto">{c.reason ?? "—"}</span></Td>
            </tr>
          ))}
        </tbody>
      </Section>

      {dialog === "date" && <DateDialog s={s} onClose={() => setDialog(null)} onDone={showToast} />}
      {dialog === "stop" && <StopDialog s={s} onClose={() => setDialog(null)} onDone={showToast} />}
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="space-y-2"><h2 className="text-sm font-semibold" style={{ color: C.textPrimary }}>{t(title)}</h2><TableWrapper>{children}</TableWrapper></div>
);

type DialogProps = { s: ProviderSubscriptionDetail; onClose: () => void; onDone: (msg: string) => void };
const FIELDS = { end_date: "Choose a day after today, at most 3 years ahead.", reason: "Write a reason (at least 3 characters)." };

function DateDialog({ s, onClose, onDone }: DialogProps) {
  const [end, setEnd] = useState(s.end_date ?? "");
  const [reason, setReason] = useState("");
  const a = useCatalogueAction(() => catalogueApi.setSubscriptionEnd(s.id, end, reason.trim()), () => { onDone(t("End date changed.")); onClose(); }, "catalogue", FIELDS);
  return (
    <ActionDialog open title={t("Change end date")} description={t("The provider keeps the plan until this day. Nothing is charged or refunded.")} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose}
      onConfirm={() => (!end || end <= cairoToday() ? a.setError(t(FIELDS.end_date)) : reason.trim().length < 3 ? a.setError(t(FIELDS.reason)) : a.submit())}>
      <Field label="New last day"><Text type="date" value={end} onChange={setEnd} dir="ltr" /></Field>
      <Field label="Reason" hint="Kept in the audit log."><Text value={reason} onChange={setReason} dir="auto" maxLength={300} /></Field>
    </ActionDialog>
  );
}

function StopDialog({ s, onClose, onDone }: DialogProps) {
  const [reason, setReason] = useState("");
  const a = useCatalogueAction(() => catalogueApi.stopSubscription(s.id, reason.trim()), () => { onDone(t("Subscription stopped.")); onClose(); }, "catalogue", FIELDS);
  return (
    <ActionDialog open danger title={`${t("Stop subscription")}: ${providerLabel(s.provider)}`} confirmLabel={t("Stop subscription")} busy={a.busy} error={a.error} onClose={onClose}
      description={t("The provider loses the plan at once and may stop appearing to customers. It can't be turned back on, and nothing is refunded.")}
      onConfirm={() => (reason.trim().length < 3 ? a.setError(t(FIELDS.reason)) : a.submit())}>
      <Field label="Reason" hint="Kept in the audit log."><Text value={reason} onChange={setReason} dir="auto" maxLength={300} autoFocus /></Field>
    </ActionDialog>
  );
}
