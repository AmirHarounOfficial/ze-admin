import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Activity, DollarSign, ShoppingBag, XCircle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, SectionHeader, SearchBar, StatusBadge, TableWrapper, Th, Td, SkeletonRow, ModuleTag } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, PeriodSwitch, RefreshButton } from "@/components/ui/Toolbar";
import { ExportButton } from "@/components/ui/ExportButton";
import { bookingsApi, BookingListParams, BookingsPeriod } from "@/api/endpoints";
import { bookingsCsv } from "@/api/exports";
import { useDebounced } from "@/api/useDebounced";
import { codeLabel, dateTime, money, num, trendOf, verticalLabel, VERTICAL_COLORS } from "@/api/format";
import type { BookingStatsVertical, StatusGroup, VerticalKey } from "@/api/types";

const PERIODS: { key: BookingsPeriod; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
];

const VERTICALS: VerticalKey[] = ["services", "property", "food", "parcel", "restaurant", "salon"];
const GROUP_COLORS: Record<StatusGroup, string> = { active: C.blueMid, completed: C.green, cancelled: C.red };

type Tab = "All bookings" | "Pipeline" | "GMV by vertical";

export function BookingsCommandCenterPage() {
  const [period, setPeriod] = useState<BookingsPeriod>("today");
  const [tab, setTab] = useState<Tab>("All bookings");
  const stats = useQuery({ queryKey: ["bookings", "stats", period], queryFn: () => bookingsApi.stats(period) });
  const s = stats.data;
  const trendLabel = period === "today" ? "vs yesterday" : "vs previous period";

  return (
    <div className="space-y-6">
      <div className="p-3.5 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-3"
        style={{ background: C.card, borderColor: C.border }}>
        <PeriodSwitch value={period} options={PERIODS} onChange={setPeriod} />
        <RefreshButton busy={stats.isFetching} onClick={() => stats.refetch()} />
      </div>

      {stats.isPending ? <LoadingBlock label="Loading metrics…" height={130} /> : stats.isError ? (
        <ErrorBlock error={stats.error} onRetry={() => stats.refetch()} />
      ) : s && (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
          <KPICard title={t("Bookings")} value={num(s.totals.bookings.value)} sub={t("Created in period, all verticals")}
            {...trendOf(s.totals.bookings)} trendLabel={trendLabel} icon={<ShoppingBag size={15} />} accent={C.blueMid} />
          <KPICard title={t("Gross GMV")} value={money(s.totals.gmv.value, s.currency, true)} sub={t("Completed bookings in period")}
            {...trendOf(s.totals.gmv)} trendLabel={trendLabel} icon={<DollarSign size={15} />} accent={C.green} />
          <KPICard title={t("Open now")} value={num(s.totals.open_now)} sub={t("Not completed or cancelled yet")}
            icon={<Activity size={15} />} accent={C.purple} />
          <KPICard title={t("Cancellation Rate")} value={s.totals.cancellation_rate === null ? "—" : `${s.totals.cancellation_rate}%`}
            sub={`${num(s.totals.cancelled)} ${t("cancelled")} · ${num(s.totals.completed)} ${t("completed")}`}
            icon={<XCircle size={15} />} accent={C.red} />
        </div>
      )}

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "All bookings", label: "All bookings" },
        { key: "Pipeline", label: "Pipeline" },
        { key: "GMV by vertical", label: "GMV by vertical" },
      ]} />

      {tab === "All bookings" && <BookingsTable />}
      {tab === "Pipeline" && s && <Pipeline verticals={s.verticals} />}
      {tab === "GMV by vertical" && s && <GmvByVertical verticals={s.verticals} currency={s.currency} />}
    </div>
  );
}

function BookingsTable() {
  const navigate = useNavigate();
  const [vertical, setVertical] = useState<VerticalKey | "all">("all");
  const [group, setGroup] = useState<StatusGroup | "all">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const params: BookingListParams = {
    vertical: vertical === "all" ? undefined : vertical,
    status_group: group === "all" ? undefined : group,
    search: debounced.trim() || undefined,
    page,
    per_page: 20,
  };
  const list = useQuery({ queryKey: ["bookings", "list", params], queryFn: () => bookingsApi.list(params), placeholderData: keepPreviousData });
  const reset = () => setPage(1);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <SearchBar placeholder={t("Search by reference, customer, phone, provider…")} value={search} onChange={v => { setSearch(v); reset(); }} />
        <ExportButton sheet={bookingsCsv} load={paging => bookingsApi.list({ ...params, ...paging })} />
        <FilterSelect label="Vertical" value={vertical} onChange={v => { setVertical(v); reset(); }}
          options={[{ value: "all", label: "All verticals" }, ...VERTICALS.map(v => ({ value: v, label: verticalLabelKey(v) }))]} />
        <FilterSelect label="Status" value={group} onChange={v => { setGroup(v); reset(); }}
          options={[{ value: "all", label: "All statuses" }, { value: "active", label: "Open" }, { value: "completed", label: "Completed" }, { value: "cancelled", label: "Cancelled" }]} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr><Th>{t("Reference")}</Th><Th>{t("Vertical")}</Th><Th>{t("Customer")}</Th><Th>{t("Provider")}</Th>
              <Th>{t("Amount")}</Th><Th>{t("Status")}</Th><Th>{t("Payment")}</Th><Th>{t("Created")}</Th></tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} cols={8} />)
              : list.data.data.length === 0 ? <EmptyRow cols={8} label="No bookings match these filters." />
              : list.data.data.map(b => (
                <tr key={`${b.vertical}-${b.id}`} onClick={() => navigate(`/bookings/${b.vertical}/${b.id}`)}
                  className="hover:bg-slate-500/5 transition-colors cursor-pointer">
                  <Td mono>{b.reference}</Td>
                  <Td><ModuleTag label={verticalLabel(b.vertical)} /></Td>
                  <Td>{b.customer?.name ?? "—"}</Td>
                  <Td><span style={{ color: b.provider ? C.textPrimary : C.textMuted }}>{b.provider?.name ?? "—"}</span></Td>
                  <Td mono>{money(b.amount)}</Td>
                  <Td><StatusBadge status={b.status} /></Td>
                  <Td>{b.payment_status ? <StatusBadge status={b.payment_status} /> : <span style={{ color: C.textMuted }}>{codeLabel(b.payment_method)}</span>}</Td>
                  <Td><span style={{ color: C.textMuted }}>{dateTime(b.created_at)}</span></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}

function Pipeline({ verticals }: { verticals: BookingStatsVertical[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {verticals.map(v => {
        const max = Math.max(1, ...v.pipeline.map(p => p.count));
        return (
          <div key={v.key} className="rounded-2xl border p-5" style={{ background: C.card, borderColor: C.border }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: VERTICAL_COLORS[v.key] }} />
                <span className="text-sm font-bold" style={{ color: C.textPrimary }}>{verticalLabel(v.key)}</span>
              </div>
              <span className="text-xs" style={{ color: C.textMuted }}>{num(v.open_now)} {t("open now")}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 mb-4 text-center">
              {(["active", "completed", "cancelled"] as StatusGroup[]).map(g => (
                <div key={g} className="rounded-lg py-2" style={{ background: C.bg }}>
                  <div className="text-base font-bold" style={{ color: GROUP_COLORS[g] }}>{num(v[g])}</div>
                  <div className="text-[10px] uppercase tracking-wide" style={{ color: C.textMuted }}>{t(g === "active" ? "Open" : g === "completed" ? "Completed" : "Cancelled")}</div>
                </div>
              ))}
            </div>
            {v.pipeline.length === 0 ? (
              <div className="text-xs text-center py-4" style={{ color: C.textMuted }}>{t("No bookings in this period.")}</div>
            ) : (
              <div className="space-y-2">
                {v.pipeline.map(p => (
                  <div key={p.status} className="flex items-center gap-2">
                    <div className="w-28 shrink-0"><StatusBadge status={p.status} /></div>
                    <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: C.bg }}>
                      <div className="h-full rounded-full" style={{ width: `${(p.count / max) * 100}%`, background: GROUP_COLORS[p.group] }} />
                    </div>
                    <span className="w-8 text-end text-xs font-mono" style={{ color: C.textPrimary }}>{p.count}</span>
                  </div>
                ))}
              </div>
            )}
            {v.cancellation_rate !== null && (
              <div className="text-[11px] mt-3" style={{ color: C.textMuted }}>{t("Cancellation Rate")}: {v.cancellation_rate}%</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function GmvByVertical({ verticals, currency }: { verticals: BookingStatsVertical[]; currency: string }) {
  const data = verticals.map(v => ({ key: v.key, name: verticalLabel(v.key), gmv: v.gmv, bookings: v.bookings }));
  return (
    <div className="rounded-2xl border p-5" style={{ background: C.card, borderColor: C.border }}>
      <SectionHeader title={t("GMV by vertical")} subtitle={t("Completed bookings in the selected period")} />
      {data.every(d => d.gmv === 0) ? (
        <div className="text-xs text-center py-16" style={{ color: C.textMuted }}>{t("No completed bookings in this period.")}</div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} tickFormatter={v => money(v, currency, true)} width={70} />
            <Tooltip formatter={(v: number) => money(v, currency)}
              contentStyle={{ background: C.card, borderColor: C.border, borderRadius: 12, fontSize: 12, color: C.textPrimary }} />
            <Bar dataKey="gmv" name={t("GMV")} radius={[6, 6, 0, 0]}>
              {data.map(d => <Cell key={d.key} fill={VERTICAL_COLORS[d.key]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

// Dictionary keys for the vertical names (translated by FilterSelect).
function verticalLabelKey(v: VerticalKey): string {
  return { services: "Services", property: "Property Rentals", food: "Food Delivery", parcel: "Parcel Delivery", restaurant: "Restaurant Bookings", salon: "Beauty Salons" }[v];
}
