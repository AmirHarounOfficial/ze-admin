// Food delivery operations: period KPIs and timings, live order pipeline, the order list,
// top restaurants and dishes, and the driver fleet. Read-only (no admin actions exist for orders).
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Bike, CheckCircle2, Clock, DollarSign, ShoppingBag, Star } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, SearchBar, SkeletonRow, Stat, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, PeriodSwitch, RefreshButton } from "@/components/ui/Toolbar";
import { EmptyNote, Panel, RankRow, StatusPipeline } from "@/components/service-modules/Panels";
import { FoodOrdersTable } from "@/components/food-delivery/FoodOrdersTable";
import { foodDeliveryApi } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { ago, codeLabel, duration, localized, money, num, restaurantLabel, trendOf } from "@/api/format";
import type { FoodDeliveryStats, FoodDriverStatus, FoodOrderStatus, ServiceModulePeriod } from "@/api/types";

const PERIODS: { key: ServiceModulePeriod; label: string }[] = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "365d", label: "12 Months" },
  { key: "all", label: "All time" },
];

type Tab = "Orders" | "Restaurants" | "Drivers" | "Pipeline";

export function FoodDeliveryPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<ServiceModulePeriod>("90d");
  const [tab, setTab] = useState<Tab>("Orders");
  // Clicking a live status opens the order list on that status (remounts the table with it).
  const [orderStatus, setOrderStatus] = useState<FoodOrderStatus | undefined>();
  const stats = useQuery({ queryKey: ["food-delivery", "stats", period], queryFn: () => foodDeliveryApi.stats(period) });
  const s = stats.data;
  const trendLabel = "vs previous period";

  const openStatus = (status: string) => { setOrderStatus(status as FoodOrderStatus); setTab("Orders"); };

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
        <>
          <LiveStrip stats={s} onPick={openStatus} />
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <KPICard title={t("Orders")} value={num(s.totals.orders.value)} sub={t("Placed in period")}
              {...trendOf(s.totals.orders)} trendLabel={trendLabel} icon={<ShoppingBag size={15} />} accent={C.blueMid} />
            <KPICard title={t("Gross GMV")} value={money(s.totals.gmv.value, s.currency, true)}
              sub={`${t("Average order")} ${money(s.totals.average_order_value, s.currency)}`}
              {...trendOf(s.totals.gmv)} trendLabel={trendLabel} icon={<DollarSign size={15} />} accent={C.green} />
            <KPICard title={t("Delivered rate")} value={s.totals.completion_rate === null ? "—" : `${s.totals.completion_rate}%`}
              sub={`${num(s.totals.completed)} ${t("completed")} · ${num(s.totals.cancelled)} ${t("cancelled or rejected")}`}
              icon={<CheckCircle2 size={15} />} accent={C.purple} />
            <KPICard title={t("Avg delivery time")} value={duration(s.timings.delivery_minutes)}
              sub={s.timings.on_time_rate === null ? t("Order placed to delivered") : `${s.timings.on_time_rate}% ${t("within the promised time")}`}
              icon={<Clock size={15} />} accent={C.orange} />
          </div>
          <div className="grid grid-cols-2 xl:grid-cols-6 gap-3.5">
            <Stat label={t("Average rating")} value={s.totals.rating.average === null ? "—" : `${s.totals.rating.average.toFixed(2)} (${num(s.totals.rating.count)})`} color={C.orange} />
            <Stat label={t("Cancellation Rate")} value={s.totals.cancellation_rate === null ? "—" : `${s.totals.cancellation_rate}%`} color={C.red} />
            <Stat label={t("Restaurant accept time")} value={duration(s.timings.accept_minutes)} />
            <Stat label={t("Preparation time")} value={duration(s.timings.prep_minutes)} />
            <Stat label={t("Driver ride time")} value={duration(s.timings.ride_minutes)} />
            <Stat label={t("Delivery / pickup")} value={`${num(s.split.type.delivery ?? 0)} / ${num(s.split.type.pickup ?? 0)}`} />
          </div>
        </>
      )}

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Orders", label: "Orders" },
        { key: "Restaurants", label: "Restaurants" },
        { key: "Drivers", label: "Drivers", count: s?.drivers.total ?? null },
        { key: "Pipeline", label: "Pipeline" },
      ]} />

      {tab === "Orders" && (
        <FoodOrdersTable key={orderStatus ?? "all"} initialStatus={orderStatus} restaurants={s?.restaurants}
          onOpen={o => navigate(`/operations/food-delivery/orders/${o.id}`)} />
      )}
      {tab === "Restaurants" && s && <TopRestaurants stats={s} />}
      {tab === "Drivers" && s && <Drivers stats={s} />}
      {tab === "Pipeline" && s && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <StatusPipeline subtitle="Orders placed in the selected period, by current status" pipeline={s.pipeline}
            totals={s.totals} cancellationRate={s.totals.cancellation_rate} emptyLabel="No orders in this period." onPick={openStatus} />
          <Panel title="Payment methods" subtitle="Orders placed in the selected period">
            {Object.keys(s.split.payment_method).length === 0 ? <EmptyNote label="No orders in this period." /> : (
              Object.entries(s.split.payment_method).map(([method, n]) => (
                <div key={method} className="flex items-center justify-between py-1.5 text-xs border-b last:border-b-0" style={{ borderColor: C.border }}>
                  <span style={{ color: C.textPrimary }}>{codeLabel(method)}</span>
                  <span className="font-mono" style={{ color: C.textSecondary }}>{num(n)}</span>
                </div>
              ))
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}

/** Orders open right now, by status (independent of the period). */
function LiveStrip({ stats, onPick }: { stats: FoodDeliveryStats; onPick: (status: string) => void }) {
  const open = stats.live.reduce((acc, l) => acc + l.count, 0);
  return (
    <div className="rounded-2xl border p-4" style={{ background: C.card, borderColor: C.border }}>
      <div className="flex items-center justify-between mb-3">
        <div className="text-sm font-bold flex items-center gap-2" style={{ color: C.textPrimary }}>
          <span className="w-2 h-2 rounded-full" style={{ background: open > 0 ? C.green : C.textMuted }} />
          {t("Open orders now")} <span className="font-mono">{num(open)}</span>
        </div>
        <div className="text-xs" style={{ color: C.textMuted }}>
          {num(stats.drivers.with_open_orders)} {t("drivers carrying orders")} · {num(stats.drivers.available)} {t("available")}
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {stats.live.map(l => (
          <button key={l.status} onClick={() => onPick(l.status)} className="rounded-xl p-3 text-start border hover:opacity-80"
            style={{ background: C.bg, borderColor: C.border }}>
            <div className="flex items-center justify-between">
              <StatusBadge status={l.status} />
              <span className="text-lg font-bold font-mono" style={{ color: C.textPrimary }}>{num(l.count)}</span>
            </div>
            <div className="text-[11px] mt-1" style={{ color: C.textMuted }}>
              {l.oldest_at ? `${t("Oldest")} ${ago(l.oldest_at)}` : t("None waiting")}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function TopRestaurants({ stats }: { stats: FoodDeliveryStats }) {
  const navigate = useNavigate();
  const max = Math.max(1, ...stats.top_restaurants.map(r => r.orders));
  const maxQty = Math.max(1, ...stats.top_items.map(i => i.quantity));
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <Panel title="Top restaurants" subtitle="By orders in the selected period">
        {stats.top_restaurants.length === 0 ? <EmptyNote label="No orders in this period." /> : stats.top_restaurants.map(r => (
          <div key={r.id} className="cursor-pointer hover:bg-slate-500/5 rounded-lg px-1" onClick={() => navigate(`/operations/restaurant/providers/${r.id}`)}>
            <RankRow label={restaurantLabel(r)} bookings={r.orders} completed={r.completed} cancelled={r.cancelled} gmv={r.gmv}
              max={max} currency={stats.currency} unit="orders"
              sub={r.delivery_minutes !== null ? `${t("Avg delivery time")} ${duration(r.delivery_minutes)}` : undefined}
              extra={r.rating !== null ? (
                <span className="flex items-center gap-1 text-[11px]" style={{ color: C.textSecondary }}>
                  <Star size={11} fill={C.orange} color={C.orange} />{r.rating.toFixed(1)} ({r.ratings_count})
                </span>
              ) : undefined} />
          </div>
        ))}
      </Panel>
      <Panel title="Best-selling dishes" subtitle="Quantity sold on non-cancelled orders in the selected period">
        {stats.top_items.length === 0 ? <EmptyNote label="No orders in this period." /> : stats.top_items.map((it, i) => (
          <div key={i} className="py-2 border-b last:border-b-0" style={{ borderColor: C.border }}>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold truncate" style={{ color: C.textPrimary }} dir="auto">{localized(it.name)}</span>
              <span className="shrink-0 font-mono" style={{ color: C.textSecondary }}>
                {num(it.quantity)} × · {money(it.revenue, stats.currency, true)}
              </span>
            </div>
            <div className="h-1.5 mt-1.5 rounded-full overflow-hidden" style={{ background: C.bg }}>
              <div className="h-full rounded-full" style={{ width: `${(it.quantity / maxQty) * 100}%`, background: C.gold }} />
            </div>
          </div>
        ))}
      </Panel>
    </div>
  );
}

function Drivers({ stats }: { stats: FoodDeliveryStats }) {
  const [status, setStatus] = useState<FoodDriverStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const params = { status: status === "all" ? undefined : status, search: debounced.trim() || undefined, page, per_page: 20 };
  const list = useQuery({ queryKey: ["food-delivery", "drivers", params], queryFn: () => foodDeliveryApi.drivers(params), placeholderData: keepPreviousData });
  const d = stats.drivers;
  const cols = 8;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 xl:grid-cols-5 gap-3.5">
        <Stat label={t("Registered drivers")} value={`${num(d.active)} / ${num(d.total)} ${t("active")}`} />
        <Stat label={t("Available")} value={num(d.available)} color={C.green} />
        <Stat label={t("Busy")} value={num(d.busy)} color={C.orange} />
        <Stat label={t("Offline")} value={num(d.offline)} color={C.textMuted} />
        <Stat label={t("Pending approval")} value={num(d.pending_approval)} color={d.pending_approval > 0 ? C.orange : undefined} />
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <FilterSelect label="Status" value={status} onChange={v => { setStatus(v); setPage(1); }} options={[
          { value: "all", label: "All statuses" }, { value: "available", label: "Available" },
          { value: "busy", label: "Busy" }, { value: "offline", label: "Offline" },
        ]} />
        <SearchBar placeholder={t("Search by name, phone, code or email…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <RefreshButton busy={list.isFetching} onClick={() => list.refetch()} />
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("Driver")}</Th><Th>{t("Restaurant")}</Th><Th>{t("Vehicle")}</Th><Th>{t("Rating")}</Th>
              <Th>{t("Orders")}</Th><Th>{t("Last location ping")}</Th><Th>{t("Approval")}</Th><Th>{t("Status")}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No drivers match these filters." />
              : list.data.data.map(dr => (
                <tr key={dr.id}>
                  <Td>
                    <span className="block font-medium" dir="auto">{dr.name}</span>
                    {dr.phone && <span className="block text-xs" style={{ color: C.textMuted }} dir="ltr">{dr.phone}</span>}
                  </Td>
                  <Td><span className="block max-w-[200px] truncate" dir="auto">{dr.restaurant ? restaurantLabel(dr.restaurant) : t("Platform")}</span></Td>
                  <Td>
                    <span className="flex items-center gap-1 text-xs" style={{ color: C.textSecondary }}>
                      <Bike size={11} />{dr.vehicle_type ? codeLabel(dr.vehicle_type) : "—"}
                    </span>
                  </Td>
                  <Td>{dr.rating ? <span className="flex items-center gap-1 text-xs"><Star size={11} fill={C.orange} color={C.orange} />{dr.rating.toFixed(2)}</span> : <span style={{ color: C.textMuted }}>{t("New")}</span>}</Td>
                  <Td>
                    <span className="font-mono">{num(dr.orders.total)}</span>
                    <span className="block text-xs" style={{ color: C.textMuted }}>{num(dr.orders.open)} {t("open")} · {num(dr.orders.completed)} {t("completed")}</span>
                  </Td>
                  <Td><span style={{ color: C.textMuted }}>{ago(dr.last_ping_at)}</span></Td>
                  <Td>{dr.approval_status ? <StatusBadge status={dr.approval_status} /> : "—"}</Td>
                  <Td>{dr.is_active ? <StatusBadge status={dr.status} /> : <StatusBadge status="inactive" />}</Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}
