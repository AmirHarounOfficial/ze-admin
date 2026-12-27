import React, { useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import {
  DollarSign, CheckCircle2, RefreshCw, Calendar, Activity, ShoppingBag, XCircle, UserPlus, ShieldCheck,
} from "lucide-react";
import {
  ComposedChart, Area, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, SectionHeader, TableWrapper, Th, Td, StatusBadge } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { overviewApi, OverviewPeriod } from "@/api/endpoints";
import { dateTime, money, num, trendOf, verticalLabel, VERTICAL_COLORS } from "@/api/format";

const PERIODS: { key: OverviewPeriod; label: string }[] = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "365d", label: "12 Months" },
];

export function OverviewPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<OverviewPeriod>("30d");

  const summary = useQuery({ queryKey: ["overview", "summary", period], queryFn: () => overviewApi.summary(period) });
  const trend = useQuery({ queryKey: ["overview", "trend"], queryFn: () => overviewApi.trend(12) });
  const recent = useQuery({ queryKey: ["overview", "recent"], queryFn: () => overviewApi.recentBookings(10) });

  const refreshing = summary.isFetching || trend.isFetching || recent.isFetching;
  const refresh = () => { summary.refetch(); trend.refetch(); recent.refetch(); };

  const s = summary.data;
  const currency = s?.currency ?? "EGP";
  const trendLabel = "vs previous period";
  const split = (s?.by_vertical ?? []).filter(v => v.gmv > 0);
  const splitTotal = split.reduce((acc, v) => acc + v.gmv, 0);

  return (
    <div className="space-y-6">
      {/* Filter bar */}
      <div className="p-3.5 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-3"
        style={{ background: C.card, borderColor: C.border }}>
        <div className="flex items-center p-1 rounded-xl gap-1 border" style={{ borderColor: C.border, background: C.bg }}>
          <span className="text-[10px] font-bold uppercase tracking-wider px-2" style={{ color: C.textMuted }}>
            <Calendar size={12} className="inline me-1" />{t("Period")}
          </span>
          {PERIODS.map(p => (
            <button key={p.key} onClick={() => setPeriod(p.key)}
              className="text-xs px-2.5 py-1 rounded-lg font-semibold transition-all"
              style={{ background: period === p.key ? C.gold : "transparent", color: period === p.key ? "#fff" : C.textSecondary }}>
              {t(p.label)}
            </button>
          ))}
        </div>
        <button onClick={refresh} disabled={refreshing}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold"
          style={{ background: C.bg, borderColor: C.border, color: C.textPrimary }}>
          <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
          <span className="hidden sm:inline">{t("Refresh")}</span>
        </button>
      </div>

      {/* KPIs */}
      {summary.isPending ? (
        <LoadingBlock label="Loading metrics…" height={130} />
      ) : summary.isError ? (
        <ErrorBlock error={summary.error} onRetry={() => summary.refetch()} />
      ) : s && (
        <div className="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-3.5">
          <KPICard title={t("Gross GMV")} value={money(s.kpis.gmv.value, currency, true)} sub={t("Completed bookings, all verticals")}
            {...trendOf(s.kpis.gmv)} trendLabel={trendLabel} icon={<DollarSign size={15} />} accent={C.green} />
          <KPICard title={t("Bookings")} value={num(s.kpis.bookings.value)} sub={t("Created in period")}
            {...trendOf(s.kpis.bookings)} trendLabel={trendLabel} icon={<ShoppingBag size={15} />} accent={C.blueMid} />
          <KPICard title={t("Active Now")} value={num(s.kpis.active_now.value)} sub={t("Open bookings and orders")}
            icon={<Activity size={15} />} accent={C.purple} />
          <KPICard title={t("Completed")} value={num(s.kpis.completed.value)} sub={t("Fulfilled in period")}
            {...trendOf(s.kpis.completed)} trendLabel={trendLabel} icon={<CheckCircle2 size={15} />} accent={C.green} />
          <KPICard title={t("Cancellation Rate")} value={`${s.kpis.cancellation_rate.value}%`} sub={t("Cancelled or rejected")}
            {...trendOf(s.kpis.cancellation_rate, true)} trendLabel={trendLabel} icon={<XCircle size={15} />} accent={C.red} />
          <KPICard title={t("New Customers")} value={num(s.kpis.new_customers.value)} sub={`${num(s.kpis.customers_total.value)} ${t("total")}`}
            {...trendOf(s.kpis.new_customers)} trendLabel={trendLabel} icon={<UserPlus size={15} />} accent={C.gold} />
        </div>
      )}

      {s && s.kpis.providers_pending.value > 0 && (
        <button onClick={() => navigate("/providers/queue")}
          className="w-full flex items-center justify-between px-4 py-3 rounded-xl border text-sm"
          style={{ background: C.orangeLight, borderColor: `${C.orange}40`, color: C.orange }}>
          <span className="flex items-center gap-2 font-semibold">
            <ShieldCheck size={16} />
            {num(s.kpis.providers_pending.value)} {t("providers are waiting for verification")}
          </span>
          <span className="text-xs font-bold">{t("Review queue")} →</span>
        </button>
      )}

      {/* Trend + vertical split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border p-5" style={{ background: C.card, borderColor: C.border }}>
          <SectionHeader title={t("GMV & Bookings Trend")} subtitle={t("Last 12 months, all verticals")} />
          {trend.isPending ? <LoadingBlock height={240} /> : trend.isError ? <ErrorBlock error={trend.error} onRetry={() => trend.refetch()} /> : (
            <ResponsiveContainer width="100%" height={240}>
              <ComposedChart data={trend.data} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gmvG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={C.green} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={C.green} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="gmv" tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false}
                  tickFormatter={v => money(v, currency, true)} width={70} />
                <YAxis yAxisId="count" orientation="right" tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} width={36} />
                <Tooltip contentStyle={{ background: C.card, borderColor: C.border, borderRadius: 12, fontSize: 12, color: C.textPrimary }}
                  formatter={(v: number, name: string) => name === t("GMV") ? money(v, currency) : num(v)} />
                <Bar yAxisId="count" dataKey="bookings" name={t("Bookings")} fill={C.blueMid} opacity={0.35} radius={[4, 4, 0, 0]} />
                <Area yAxisId="gmv" type="monotone" dataKey="gmv" name={t("GMV")} stroke={C.green} strokeWidth={2.5} fill="url(#gmvG)" />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="rounded-2xl border p-5 flex flex-col" style={{ background: C.card, borderColor: C.border }}>
          <SectionHeader title={t("Vertical GMV Split")} subtitle={t("Share of GMV in the selected period")} />
          {!s ? <LoadingBlock height={200} /> : split.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs" style={{ color: C.textMuted }}>{t("No completed bookings in this period.")}</div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={165}>
                <PieChart>
                  <Pie data={split} dataKey="gmv" nameKey="key" cx="50%" cy="50%" innerRadius={48} outerRadius={72} paddingAngle={4}>
                    {split.map(v => <Cell key={v.key} fill={VERTICAL_COLORS[v.key]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number, k: string) => [money(v, currency), verticalLabel(k as any)]}
                    contentStyle={{ background: C.card, borderColor: C.border, borderRadius: 10, fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1.5 mt-2 border-t pt-3" style={{ borderColor: C.border }}>
                {s.by_vertical.map(v => (
                  <div key={v.key} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: VERTICAL_COLORS[v.key] }} />
                      <span className="font-medium" style={{ color: C.textSecondary }}>{verticalLabel(v.key)}</span>
                    </div>
                    <span className="font-bold font-mono" style={{ color: C.textPrimary }}>
                      {splitTotal > 0 ? `${((v.gmv / splitTotal) * 100).toFixed(1)}%` : "0%"}
                      <span className="font-normal ms-2" style={{ color: C.textMuted }}>{num(v.bookings)}</span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Recent bookings */}
      <div className="space-y-3">
        <SectionHeader title={t("Latest Bookings")} subtitle={t("Newest bookings and orders across all verticals")} />
        {recent.isError ? <ErrorBlock error={recent.error} onRetry={() => recent.refetch()} /> : (
          <TableWrapper>
            <thead>
              <tr>
                <Th>{t("Reference")}</Th>
                <Th>{t("Vertical")}</Th>
                <Th>{t("Customer")}</Th>
                <Th>{t("Amount")}</Th>
                <Th>{t("Status")}</Th>
                <Th>{t("Created")}</Th>
              </tr>
            </thead>
            <tbody>
              {recent.isPending ? (
                <tr><td colSpan={6}><LoadingBlock height={120} /></td></tr>
              ) : recent.data.length === 0 ? <EmptyRow cols={6} label="No bookings yet." /> : recent.data.map(b => (
                <tr key={`${b.vertical}-${b.id}`} className="hover:bg-slate-500/5 transition-colors">
                  <Td mono><span className="font-bold text-xs" style={{ color: C.gold }}>{b.reference}</span></Td>
                  <Td><span className="text-xs" style={{ color: C.textSecondary }}>{verticalLabel(b.vertical)}</span></Td>
                  <Td>
                    {b.customer ? (
                      <button onClick={() => navigate(`/customers/${b.customer!.id}`)} className="text-xs font-semibold hover:underline" style={{ color: C.textPrimary }}>
                        {b.customer.name || `#${b.customer.id}`}
                      </button>
                    ) : <span className="text-xs" style={{ color: C.textMuted }}>{t("Guest")}</span>}
                  </Td>
                  <Td mono><span className="text-xs font-bold">{money(b.amount, currency)}</span></Td>
                  <Td><StatusBadge status={b.status} /></Td>
                  <Td><span className="text-xs font-mono" style={{ color: C.textMuted }}>{dateTime(b.created_at)}</span></Td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
        )}
      </div>
    </div>
  );
}
