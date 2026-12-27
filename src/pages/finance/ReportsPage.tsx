import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DollarSign, TrendingUp, Wallet, ArrowDownUp, Download, Landmark } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, IconBtn, SectionHeader, TableWrapper, Th, Td } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { PeriodSwitch, RefreshButton } from "@/components/ui/Toolbar";
import { financeApi, OverviewPeriod } from "@/api/endpoints";
import { money, trendOf, verticalLabel, VERTICAL_COLORS } from "@/api/format";
import type { FinanceReportPoint } from "@/api/types";

const PERIODS: { key: OverviewPeriod; label: string }[] = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "365d", label: "12 Months" },
];

export function ReportsPage() {
  const [period, setPeriod] = useState<OverviewPeriod>("30d");
  const summary = useQuery({ queryKey: ["finance", "summary", period], queryFn: () => financeApi.summary(period) });
  const report = useQuery({ queryKey: ["finance", "report", 12], queryFn: () => financeApi.report(12) });
  const s = summary.data;
  const cur = s?.currency ?? "EGP";
  const trendLabel = "vs previous period";

  return (
    <div className="space-y-5">
      <div className="p-3.5 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-3"
        style={{ background: C.card, borderColor: C.border }}>
        <PeriodSwitch value={period} options={PERIODS} onChange={setPeriod} />
        <div className="flex items-center gap-2">
          <IconBtn icon={<Download size={12} />} label={t("Export CSV")} onClick={() => report.data && downloadCsv(report.data)} />
          <RefreshButton busy={summary.isFetching || report.isFetching} onClick={() => { summary.refetch(); report.refetch(); }} />
        </div>
      </div>

      {summary.isPending ? <LoadingBlock label="Loading metrics…" height={130} /> : summary.isError ? (
        <ErrorBlock error={summary.error} onRetry={() => summary.refetch()} />
      ) : s && (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <KPICard title={t("Gross GMV")} value={money(s.kpis.gmv.value, cur, true)} sub={t("Completed bookings, all verticals")}
              {...trendOf(s.kpis.gmv)} trendLabel={trendLabel} icon={<DollarSign size={15} />} accent={C.green} />
            <KPICard title={t("Net Revenue")} value={money(s.kpis.revenue.value, cur)}
              sub={s.take_rate === null ? t("Commission and service fees") : `${s.take_rate}% ${t("take rate")}`}
              {...trendOf(s.kpis.revenue)} trendLabel={trendLabel} icon={<TrendingUp size={15} />} accent={C.blue} />
            <KPICard title={t("Total Payouts")} value={money(s.kpis.payouts.value, cur)} sub={t("Providers and marketers")}
              {...trendOf(s.kpis.payouts)} trendLabel={trendLabel} icon={<Wallet size={15} />} accent={C.purple} />
            <KPICard title={t("Refunds")} value={money(s.kpis.refunds.value, cur)} sub={t("Approved in period")}
              {...trendOf(s.kpis.refunds, true)} trendLabel={trendLabel} icon={<ArrowDownUp size={15} />} accent={C.red} />
          </div>

          <div className="rounded-xl border p-5" style={{ background: C.card, borderColor: C.border }}>
            <SectionHeader title={t("Money the platform holds for others")} subtitle={t("Right now, not limited to the period")} />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-2">
              {[
                { label: "Customer wallet balances", value: s.liabilities.customer_wallets },
                { label: "Pending provider payouts", value: s.liabilities.pending_provider_payouts },
                { label: "Pending marketer withdrawals", value: s.liabilities.pending_marketer_withdrawals },
                { label: "Pending refunds", value: s.liabilities.pending_refunds },
              ].map(l => (
                <div key={l.label} className="rounded-lg p-3" style={{ background: C.bg }}>
                  <div className="text-xs flex items-center gap-1" style={{ color: C.textMuted }}><Landmark size={11} />{t(l.label)}</div>
                  <div className="text-base font-bold font-mono mt-1" style={{ color: C.textPrimary }}>{money(l.value, cur)}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="rounded-xl border p-5" style={{ background: C.card, borderColor: C.border }}>
        <SectionHeader title={t("Monthly Financial Trend")} subtitle={t("GMV, revenue, payouts and refunds — last 12 months")} />
        {report.isPending ? <LoadingBlock height={240} /> : report.isError ? <ErrorBlock error={report.error} onRetry={() => report.refetch()} /> : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={report.data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} tickFormatter={v => money(v, cur, true)} width={70} />
              <Tooltip contentStyle={{ background: C.card, borderColor: C.border, borderRadius: 8, fontSize: 12, color: C.textPrimary }} formatter={(v: number) => money(v, cur)} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="gmv" fill={C.green} name={t("GMV")} radius={[2, 2, 0, 0]} />
              <Bar dataKey="revenue" fill={C.blue} name={t("Revenue")} radius={[2, 2, 0, 0]} />
              <Bar dataKey="payouts" fill={C.purple} name={t("Payouts")} radius={[2, 2, 0, 0]} />
              <Bar dataKey="refunds" fill={C.red} name={t("Refunds")} radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {s && (
        <div className="rounded-xl border overflow-hidden" style={{ background: C.card, borderColor: C.border }}>
          <div className="px-5 py-3.5 border-b text-sm font-semibold" style={{ borderColor: C.border, color: C.textPrimary }}>{t("Revenue by vertical")}</div>
          <TableWrapper>
            <thead><tr><Th>{t("Vertical")}</Th><Th>{t("GMV")}</Th><Th>{t("Revenue")}</Th><Th>{t("Take rate")}</Th><Th>{t("Share of GMV")}</Th></tr></thead>
            <tbody>
              {s.by_vertical.map(v => (
                <tr key={v.key}>
                  <Td>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: VERTICAL_COLORS[v.key] }} />
                      <span className="font-medium text-sm" style={{ color: C.textPrimary }}>{verticalLabel(v.key)}</span>
                    </div>
                  </Td>
                  <Td mono>{money(v.gmv, cur)}</Td>
                  <Td><span className="font-semibold" style={{ color: v.revenue ? C.green : C.textMuted }}>{money(v.revenue, cur)}</span></Td>
                  <Td><span className="font-mono text-xs px-2 py-0.5 rounded" style={{ background: C.bg, color: C.textSecondary }}>{v.take_rate === null ? "—" : `${v.take_rate}%`}</span></Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full" style={{ background: C.border, minWidth: 60 }}>
                        <div className="h-1.5 rounded-full" style={{ width: `${v.share}%`, background: VERTICAL_COLORS[v.key] }} />
                      </div>
                      <span className="text-xs font-medium" style={{ color: C.textSecondary }}>{v.share}%</span>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrapper>
          <p className="px-5 py-3 text-[11px] border-t" style={{ borderColor: C.border, color: C.textMuted }}>
            {t("Food, parcel and restaurant orders don't record a platform fee yet, so their revenue shows as zero.")}
          </p>
        </div>
      )}
    </div>
  );
}

function downloadCsv(rows: FinanceReportPoint[]) {
  const header = ["month", "gmv", "revenue", "taxes", "payouts", "refunds"];
  const csv = [header.join(","), ...rows.map(r => header.map(h => r[h as keyof FinanceReportPoint]).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `zetime-finance-report-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
