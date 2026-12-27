// Affiliate programme overview: marketer funnel, commission flow (earned → held → released →
// withdrawn), referrals per month, top marketers, discount coupons and provider plan mix.
// Read-only: there is no commission-rate table in the backend, so no rule editing here.
import React from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { DollarSign, ExternalLink, Megaphone, Users, Wallet } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, OutlineBtn, SectionHeader, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { RefreshButton } from "@/components/ui/Toolbar";
import { EmptyNote, Panel } from "@/components/service-modules/Panels";
import { ReferralTrend } from "@/components/marketers/ReferralTrend";
import { marketersApi } from "@/api/endpoints";
import { ago, localized, money, num } from "@/api/format";
import { partyName } from "./MarketersPage";

function Bar({ label, value, max, color, hint }: { label: string; value: number; max: number; color: string; hint?: string }) {
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between text-xs mb-1">
        <span style={{ color: C.textSecondary }}>{t(label)}{hint && <span className="ms-1" style={{ color: C.textMuted }}>· {t(hint)}</span>}</span>
        <span className="font-mono font-semibold" style={{ color: C.textPrimary }}>{num(value)}</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: C.bg }}>
        <div className="h-full rounded-full" style={{ width: `${max > 0 ? (value / max) * 100 : 0}%`, background: color }} />
      </div>
    </div>
  );
}

function FlowRow({ label, hint, value, currency, color }: { label: string; hint: string; value: number; currency: string; color: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0" style={{ borderColor: C.border }}>
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: color }} />
        <div className="min-w-0">
          <div className="text-xs font-medium" style={{ color: C.textPrimary }}>{t(label)}</div>
          <div className="text-[11px]" style={{ color: C.textMuted }}>{t(hint)}</div>
        </div>
      </div>
      <span className="text-xs font-mono font-semibold shrink-0" style={{ color: C.textPrimary }}>{money(value, currency)}</span>
    </div>
  );
}

export function AffiliateEnginePage() {
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ["marketers", "program"], queryFn: marketersApi.program });

  const header = (
    <SectionHeader
      title="Affiliate & Commission Engine"
      subtitle="Referral programme, commission flow, discount coupons and provider plans"
      actions={
        <div className="flex items-center gap-2">
          <RefreshButton busy={q.isFetching} onClick={() => q.refetch()} />
          <OutlineBtn small onClick={() => navigate("/financial/marketers")}><Megaphone size={12} />{t("Marketers")}</OutlineBtn>
          <OutlineBtn small onClick={() => navigate("/financial/payouts?tab=marketers")}><ExternalLink size={12} />{t("Withdrawal queue")}</OutlineBtn>
        </div>
      }
    />
  );

  if (q.isPending) return <div className="space-y-4">{header}<LoadingBlock label="Loading affiliate programme…" /></div>;
  if (q.isError) return <div className="space-y-4">{header}<ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;

  const p = q.data;
  const cur = p.currency;
  const f = p.funnel;
  const referrals12m = p.trend.reduce((a, x) => a + x.subscribers, 0);
  const subsTotal = p.subscription_payments.paid + p.subscription_payments.pending + p.subscription_payments.failed;

  return (
    <div className="space-y-5">
      {header}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KPICard title="Marketers" value={num(f.applied)} sub={`${num(f.active)} ${t("active")} · ${num(f.pending)} ${t("awaiting review")}`}
          icon={<Megaphone size={15} />} accent={C.gold} />
        <KPICard title="Referrals (12 months)" value={num(referrals12m)} sub={`${num(f.with_referrals)} ${t("marketers with at least one referral")}`}
          icon={<Users size={15} />} accent={C.green} />
        <KPICard title="Commission earned" value={money(p.profit.earned, cur)} sub={`${money(p.profit.pending, cur)} ${t("on hold for 14 days")}`}
          icon={<DollarSign size={15} />} accent={C.purple} />
        <KPICard title="Withdrawn" value={money(p.profit.withdrawn, cur)}
          sub={p.profit.requested_count > 0 ? `${money(p.profit.requested, cur)} ${t("requested")} (${num(p.profit.requested_count)})` : t("No open withdrawal request")}
          icon={<Wallet size={15} />} accent={C.blueMid} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Marketer funnel" subtitle="From application to first referral">
          <Bar label="Applied" value={f.applied} max={f.applied} color={C.textMuted} />
          <Bar label="Approved" value={f.approved} max={f.applied} color={C.blueMid} hint="active or paused" />
          <Bar label="Active" value={f.active} max={f.applied} color={C.green} />
          <Bar label="With referrals" value={f.with_referrals} max={f.applied} color={C.gold} />
          <div className="flex gap-4 text-[11px] mt-2" style={{ color: C.textMuted }}>
            <span>{t("Pending")}: <b style={{ color: C.orange }}>{num(f.pending)}</b></span>
            <span>{t("Rejected")}: <b style={{ color: C.red }}>{num(f.rejected)}</b></span>
          </div>
        </Panel>

        <Panel title="Commission flow" subtitle="Where marketer commission currently sits">
          <FlowRow label="Earned" hint="All commission from attributed subscribers" value={p.profit.earned} currency={cur} color={C.purple} />
          <FlowRow label="On hold" hint="Referrals younger than 14 days" value={p.profit.pending} currency={cur} color={C.orange} />
          <FlowRow label="Released" hint="Moved to balances by the nightly job" value={p.profit.released} currency={cur} color={C.green} />
          <FlowRow label="Available balances" hint="What marketers can withdraw now" value={p.profit.available} currency={cur} color={C.gold} />
          <FlowRow label="Requested" hint="Pending withdrawal requests" value={p.profit.requested} currency={cur} color={C.blueMid} />
          <FlowRow label="Withdrawn" hint="Approved withdrawals" value={p.profit.withdrawn} currency={cur} color={C.textSecondary} />
        </Panel>

        <Panel title="Top marketers" subtitle="By commission earned">
          {p.top_marketers.length === 0 ? <EmptyNote label="No marketer has referred anyone yet." /> : p.top_marketers.map(m => (
            <button key={m.id} onClick={() => navigate(`/financial/marketers/${m.id}`)}
              className="w-full flex items-center justify-between gap-3 py-2 border-b last:border-b-0 text-start hover:bg-slate-500/5" style={{ borderColor: C.border }}>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate" style={{ color: C.textPrimary }} dir="auto">{partyName(m.owner)}</div>
                <div className="text-[11px] font-mono" style={{ color: C.textMuted }}>{m.code}</div>
              </div>
              <div className="text-end shrink-0">
                <div className="text-xs font-mono" style={{ color: C.textPrimary }}>{money(m.profit.earned, cur)}</div>
                <div className="text-[11px]" style={{ color: C.textMuted }}>{num(m.subscribers)} {t("subscribers")}</div>
              </div>
            </button>
          ))}
        </Panel>
      </div>

      <Panel title="Referrals per month" subtitle="Subscribers attributed to a marketer code, last 12 months">
        <ReferralTrend points={p.trend} currency={cur} />
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="text-sm font-bold" style={{ color: C.textPrimary }}>{t("Discount coupons")}</div>
          <TableWrapper>
            <thead><tr><Th>{t("Code")}</Th><Th>{t("Module")}</Th><Th>{t("Discount")}</Th><Th>{t("Uses")}</Th><Th>{t("Last used")}</Th><Th>{t("Status")}</Th></tr></thead>
            <tbody>
              {p.coupons.length === 0 ? <EmptyRow cols={6} label="No coupons yet." /> : p.coupons.map(c => (
                <tr key={c.id}>
                  <Td mono>{c.code}</Td>
                  <Td>{c.module ? localized(c.module) : t("All modules")}</Td>
                  <Td mono>{money(c.discount_amount, cur)}</Td>
                  <Td><span className="font-mono">{num(c.uses)}</span><span className="block text-xs" style={{ color: C.textMuted }}>{num(c.users)} {t("customers")}</span></Td>
                  <Td><span style={{ color: C.textMuted }}>{c.last_used_at ? ago(c.last_used_at) : "—"}</span></Td>
                  <Td><StatusBadge status={c.active ? "active" : "inactive"} /></Td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-sm font-bold" style={{ color: C.textPrimary }}>{t("Provider plans")}</div>
            <div className="text-[11px]" style={{ color: C.textMuted }}>
              {num(subsTotal)} {t("subscriptions")} · {num(p.subscription_payments.paid)} {t("paid")} · {num(p.subscription_payments.pending)} {t("payment pending")} · {num(p.subscription_payments.failed)} {t("failed")}
            </div>
          </div>
          <TableWrapper>
            <thead><tr><Th>{t("Plan")}</Th><Th>{t("Price")}</Th><Th>{t("Subscriptions")}</Th><Th>{t("Active")}</Th><Th>{t("Paid")}</Th><Th>{t("Paid monthly fees")}</Th></tr></thead>
            <tbody>
              {p.plans.length === 0 ? <EmptyRow cols={6} label="No plans yet." /> : p.plans.map(pl => (
                <tr key={pl.id}>
                  <Td><span className="font-medium" dir="auto">{pl.name}</span></Td>
                  <Td><span className="font-mono">{money(pl.price, cur)}</span><span className="block text-xs" style={{ color: C.textMuted }}>{t(pl.duration)}</span></Td>
                  <Td mono>{num(pl.subscriptions)}</Td>
                  <Td mono>{num(pl.active)}</Td>
                  <Td mono>{num(pl.paid)}</Td>
                  <Td mono>{money(pl.paid_monthly_fees, cur)}</Td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        </div>
      </div>
    </div>
  );
}
