// One marketer: who they are, their referral code and InstaPay details, profit breakdown,
// referral trend, attributed subscribers and withdrawal history. Read-only; withdrawal
// decisions are made in the payouts queue.
import React, { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { DollarSign, ExternalLink, FileText, Hourglass, Users, Wallet } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { Avatar, BackBtn, InfoCard, InfoRow, KPICard, OutlineBtn, SkeletonRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { Panel } from "@/components/service-modules/Panels";
import { ReferralTrend } from "@/components/marketers/ReferralTrend";
import { financeApi, marketersApi } from "@/api/endpoints";
import { ago, date, dateTime, money, num } from "@/api/format";
import type { MarketerParty, MarketerWithdrawalStatus } from "@/api/types";
import { partyName } from "./MarketersPage";

const BACK = "/financial/marketers";
const QUEUE = "/financial/payouts?tab=marketers";
type Tab = "Overview" | "Subscribers" | "Withdrawals";

function partyLink(p: MarketerParty | null): string | null {
  if (!p) return null;
  return p.kind === "provider" ? `/providers/registry/${p.id}` : `/customers/${p.id}`;
}

const PROFIT_STATE: Record<string, { label: string; color: string }> = {
  pending: { label: "On hold (14 days)", color: C.orange },
  releasing: { label: "Releasing tonight", color: C.blueMid },
  released: { label: "Released", color: C.green },
};

export function MarketerDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("Overview");
  const valid = /^\d+$/.test(id);
  const q = useQuery({ queryKey: ["marketers", "detail", id], queryFn: () => marketersApi.get(id), enabled: valid });

  if (!valid) return <Navigate to={BACK} replace />;
  if (q.isPending) return <LoadingBlock label="Loading marketer…" />;
  if (q.isError) return <div className="space-y-4"><BackBtn to={BACK} /><ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;

  const m = q.data;
  const cur = m.currency;
  const name = partyName(m.owner);
  const ownerLink = partyLink(m.owner);
  const w = m.withdrawals;
  const withdrawalCount = w.pending.count + w.approved.count + w.rejected.count + w.cancelled.count;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <BackBtn to={BACK} />
          {m.owner?.image_url ? <img src={m.owner.image_url} alt="" className="w-11 h-11 rounded-full object-cover" /> : <Avatar name={name} size={44} />}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold" style={{ color: C.textPrimary }} dir="auto">{name}</h1>
              <StatusBadge status={m.status} />
            </div>
            <div className="text-xs mt-0.5" style={{ color: C.textMuted }}>
              <span className="font-mono">#{m.id}</span> · {t("Referral code")} <span className="font-mono" style={{ color: C.textPrimary }}>{m.code}</span>
              {m.type && <> · {t(m.type === "user" ? "User" : "Provider")}</>}
              {" · "}{t("Joined")} {date(m.created_at)}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          {ownerLink && (
            <OutlineBtn small onClick={() => navigate(ownerLink)}>
              <ExternalLink size={12} />{t(m.owner?.kind === "provider" ? "Provider profile" : "Customer profile")}
            </OutlineBtn>
          )}
          <OutlineBtn small onClick={() => navigate(QUEUE)}>
            <Wallet size={12} />{t("Withdrawal queue")}{w.pending.count > 0 ? ` (${num(w.pending.count)})` : ""}
          </OutlineBtn>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KPICard title={t("Attributed subscribers")} value={num(m.subscribers)}
          sub={m.last_referral_at ? `${t("last")} ${ago(m.last_referral_at)}` : t("no referrals yet")} icon={<Users size={15} />} accent={C.green} />
        <KPICard title={t("Commission earned")} value={money(m.profit.earned, cur)}
          sub={`${money(m.profit.pending, cur)} ${t("on hold for 14 days")}`} icon={<Hourglass size={15} />} accent={C.purple} />
        <KPICard title={t("Available to withdraw")} value={money(m.profit.available, cur)}
          sub={m.profit.requested > 0 ? `${money(m.profit.requested, cur)} ${t("requested, awaiting payout")}` : t("No open withdrawal request")}
          icon={<Wallet size={15} />} accent={C.orange} />
        <KPICard title={t("Withdrawn")} value={money(m.profit.withdrawn, cur)}
          sub={`${num(w.approved.count)} ${t("approved withdrawals")}`} icon={<DollarSign size={15} />} accent={C.blueMid} />
      </div>

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Overview", label: "Overview" },
        { key: "Subscribers", label: "Subscribers", count: m.subscribers },
        { key: "Withdrawals", label: "Withdrawals", count: withdrawalCount },
      ]} />

      {tab === "Overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <Panel title="Referral performance" subtitle="Subscribers who signed up with this code, per month">
              <ReferralTrend points={m.trend} currency={cur} />
            </Panel>
            <Panel title="Withdrawals" subtitle="Requests by status">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {(["pending", "approved", "rejected", "cancelled"] as MarketerWithdrawalStatus[]).map(s => (
                  <div key={s} className="rounded-lg border p-3" style={{ borderColor: C.border, background: C.bg }}>
                    <StatusBadge status={s} />
                    <div className="text-sm font-bold font-mono mt-2" style={{ color: C.textPrimary }}>{money(w[s].amount, cur)}</div>
                    <div className="text-[11px]" style={{ color: C.textMuted }}>{num(w[s].count)} {t("requests")}</div>
                  </div>
                ))}
              </div>
            </Panel>
            {m.reject_reasons.length > 0 && (
              <Panel title="Rejection history">
                {m.reject_reasons.map((r, i) => (
                  <div key={i} className="py-2 border-b last:border-b-0 text-xs" style={{ borderColor: C.border }}>
                    <div style={{ color: C.textPrimary }} dir="auto">{r.reason}</div>
                    <div style={{ color: C.textMuted }}>{dateTime(r.created_at)}</div>
                  </div>
                ))}
              </Panel>
            )}
          </div>
          <div className="space-y-4">
            <InfoCard title="Marketer account">
              <InfoRow label="Referral code" value={<span className="font-mono">{m.code}</span>} />
              <InfoRow label="InstaPay" value={<span className="font-mono" dir="ltr">{m.instapay ?? "—"}</span>} />
              <InfoRow label="Account type" value={m.type ? (m.type === "user" ? "User" : "Provider") : "—"} />
              <InfoRow label="Email" value={<span>{m.owner?.email ?? "—"}</span>} />
              <InfoRow label="Phone" value={<span dir="ltr">{m.owner?.phone ?? "—"}</span>} />
              <InfoRow label="Status" value={<StatusBadge status={m.status} />} />
            </InfoCard>
            <InfoCard title="Documents">
              {!m.documents.instapay_image_url && !m.documents.file_url
                ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No documents uploaded.")}</div>
                : (
                  <div className="space-y-2">
                    {m.documents.instapay_image_url && (
                      <a href={m.documents.instapay_image_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-xs font-medium" style={{ color: C.blueMid }}>
                        <FileText size={13} />{t("InstaPay screenshot")}
                      </a>
                    )}
                    {m.documents.file_url && (
                      <a href={m.documents.file_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-xs font-medium" style={{ color: C.blueMid }}>
                        <FileText size={13} />{t("Supporting document")}
                      </a>
                    )}
                  </div>
                )}
            </InfoCard>
            <div className="text-[11px] leading-relaxed px-1" style={{ color: C.textMuted }}>
              {t("Commission is held for 14 days after each referral, then released to the available balance by the nightly job. A withdrawal request reserves the amount immediately.")}
            </div>
          </div>
        </div>
      )}

      {tab === "Subscribers" && <SubscribersTab id={m.id} currency={cur} />}
      {tab === "Withdrawals" && <WithdrawalsTab id={m.id} currency={cur} />}
    </div>
  );
}

function SubscribersTab({ id, currency }: { id: number; currency: string }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ["marketers", "subscribers", id, page], queryFn: () => marketersApi.subscribers(id, page), placeholderData: keepPreviousData });
  const cols = 6;

  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;

  return (
    <div className="space-y-3">
      <TableWrapper>
        <thead>
          <tr><Th>{t("Subscriber")}</Th><Th>{t("Type")}</Th><Th>{t("Subscription")}</Th><Th>{t("Commission")}</Th><Th>{t("Commission state")}</Th><Th>{t("Joined")}</Th></tr>
        </thead>
        <tbody style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }}>
          {q.isPending ? Array.from({ length: 3 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
            : q.data.data.length === 0 ? <EmptyRow cols={cols} label="Nobody has signed up with this code yet." />
            : q.data.data.map(r => {
              const link = partyLink(r.subscriber);
              const state = PROFIT_STATE[r.profit_state];
              return (
                <tr key={r.id} className={link ? "cursor-pointer hover:bg-slate-500/5" : ""} onClick={() => link && navigate(link)}>
                  <Td>
                    <span className="block font-medium" dir="auto">{partyName(r.subscriber)}</span>
                    {r.subscriber?.phone && <span className="block text-xs" style={{ color: C.textMuted }} dir="ltr">{r.subscriber.phone}</span>}
                  </Td>
                  <Td>{r.subscriber ? t(r.subscriber.kind === "user" ? "User" : "Provider") : "—"}</Td>
                  <Td>
                    {r.subscription ? (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-medium">{r.subscription.plan ?? "—"}</span>
                        <StatusBadge status={r.subscription.status} />
                        <StatusBadge status={r.subscription.payment_status} />
                      </div>
                    ) : <span style={{ color: C.textMuted }}>—</span>}
                  </Td>
                  <Td mono>{money(r.profit, currency)}</Td>
                  <Td><span className="text-xs font-medium" style={{ color: state?.color ?? C.textSecondary }}>{t(state?.label ?? r.profit_state)}</span></Td>
                  <Td><span style={{ color: C.textMuted }}>{dateTime(r.created_at)}</span></Td>
                </tr>
              );
            })}
        </tbody>
      </TableWrapper>
      {q.data && <Pager page={q.data.meta.current_page} lastPage={q.data.meta.last_page} total={q.data.meta.total} onChange={setPage} />}
    </div>
  );
}

function WithdrawalsTab({ id, currency }: { id: number; currency: string }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const params = { marketer_id: id, page, per_page: 20 };
  const q = useQuery({ queryKey: ["finance", "marketer-withdrawals", params], queryFn: () => financeApi.marketerWithdrawals(params), placeholderData: keepPreviousData });
  const cols = 5;

  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="text-xs" style={{ color: C.textMuted }}>{t("Approve or reject pending requests from the payouts queue.")}</div>
        <OutlineBtn small onClick={() => navigate(QUEUE)}><ExternalLink size={12} />{t("Open payouts queue")}</OutlineBtn>
      </div>
      <TableWrapper>
        <thead>
          <tr><Th>{t("ID")}</Th><Th>{t("Amount")}</Th><Th>{t("Requested")}</Th><Th>{t("Processed")}</Th><Th>{t("Status")}</Th></tr>
        </thead>
        <tbody style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }}>
          {q.isPending ? Array.from({ length: 3 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
            : q.data.data.length === 0 ? <EmptyRow cols={cols} label="No withdrawal requests yet." />
            : q.data.data.map(r => (
              <tr key={r.id}>
                <Td mono>#{r.id}</Td>
                <Td mono>{money(r.amount, currency)}</Td>
                <Td>{dateTime(r.requested_at)}</Td>
                <Td><span style={{ color: C.textMuted }}>{r.processed_at ? dateTime(r.processed_at) : "—"}</span></Td>
                <Td><StatusBadge status={r.status} /></Td>
              </tr>
            ))}
        </tbody>
      </TableWrapper>
      {q.data && <Pager page={q.data.meta.current_page} lastPage={q.data.meta.last_page} total={q.data.meta.total} onChange={setPage} />}
    </div>
  );
}
