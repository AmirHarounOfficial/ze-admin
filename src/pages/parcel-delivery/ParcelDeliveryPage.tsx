// Parcel delivery operations: period KPIs, bookings open right now, the booking list, the offer
// (bidding) market and drop-off stops, and breakdowns by category, vehicle and courier.
// Read-only: no admin action exists on parcel bookings.
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CheckCircle2, DollarSign, Gavel, Package } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, SearchBar, SkeletonRow, Stat, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, PeriodSwitch, RefreshButton } from "@/components/ui/Toolbar";
import { EmptyNote, Panel, RankRow, StatusPipeline } from "@/components/service-modules/Panels";
import { parcelApi, type ParcelBookingListParams } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { ago, codeLabel, dateTime, duration, localized, money, num, trendOf } from "@/api/format";
import type { ParcelCourier, ParcelStats, ParcelStatus, ServiceModulePeriod, StatusGroup } from "@/api/types";

const PERIODS: { key: ServiceModulePeriod; label: string }[] = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "365d", label: "12 Months" },
  { key: "all", label: "All time" },
];

export const PARCEL_STATUSES: ParcelStatus[] = ["pending", "broadcasting", "offer_accepted", "arrived_at_pickup", "picked_up", "arrived_at_dropoff", "delivered", "cancelled"];

type Tab = "Bookings" | "Offers & stops" | "Breakdown" | "Pipeline";

/** Courier name, or "#id" with its kind when the booking's driver can't be resolved. */
export function courierLabel(c: ParcelCourier | null): string {
  if (!c) return "—";
  return c.name ?? `#${c.id}`;
}

export function courierKind(c: ParcelCourier): string {
  return t(c.kind === "provider" ? "Provider" : c.kind === "fleet_driver" ? "Fleet driver" : "Courier type not recorded");
}

export function ParcelDeliveryPage() {
  const [period, setPeriod] = useState<ServiceModulePeriod>("90d");
  const [tab, setTab] = useState<Tab>("Bookings");
  const [pickedStatus, setPickedStatus] = useState<ParcelStatus | undefined>();
  const stats = useQuery({ queryKey: ["parcel", "stats", period], queryFn: () => parcelApi.stats(period) });
  const s = stats.data;
  const trendLabel = "vs previous period";

  const openStatus = (status: string) => { setPickedStatus(status as ParcelStatus); setTab("Bookings"); };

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
            <KPICard title={t("Parcel bookings")} value={num(s.totals.bookings.value)} sub={t("Created in period")}
              {...trendOf(s.totals.bookings)} trendLabel={trendLabel} icon={<Package size={15} />} accent={C.blueMid} />
            <KPICard title={t("Gross GMV")} value={money(s.totals.gmv.value, s.currency, true)}
              sub={`${t("Average delivered booking")} ${money(s.totals.average_value, s.currency)}`}
              {...trendOf(s.totals.gmv)} trendLabel={trendLabel} icon={<DollarSign size={15} />} accent={C.green} />
            <KPICard title={t("Delivered rate")} value={s.totals.completion_rate === null ? "—" : `${s.totals.completion_rate}%`}
              sub={`${num(s.totals.completed)} ${t("delivered")} · ${num(s.totals.cancelled)} ${t("cancelled")}`}
              icon={<CheckCircle2 size={15} />} accent={C.purple} />
            <KPICard title={t("Offers")} value={num(s.offers.total)}
              sub={s.offers.offers_per_booking === null ? t("No offers in this period") : `${s.offers.offers_per_booking} ${t("per booking with offers")}`}
              icon={<Gavel size={15} />} accent={C.orange} />
          </div>
          <div className="grid grid-cols-2 xl:grid-cols-6 gap-3.5">
            <Stat label={t("Average rating")} value={s.totals.rating.average === null ? "—" : `${s.totals.rating.average.toFixed(2)} (${num(s.totals.rating.count)})`} color={C.orange} />
            <Stat label={t("Cancellation Rate")} value={s.totals.cancellation_rate === null ? "—" : `${s.totals.cancellation_rate}%`} color={C.red} />
            <Stat label={t("Average accepted offer")} value={money(s.offers.average_accepted_price, s.currency)} />
            <Stat label={t("Average courier ETA")} value={duration(s.offers.average_eta_minutes)} />
            <Stat label={t("Drop-off stops")} value={`${num(s.stops.by_status.delivered)} / ${num(s.stops.total)} ${t("delivered")}`} />
            <Stat label={t("Instant / scheduled")} value={`${num(s.split.delivery_type.instant ?? 0)} / ${num(s.split.delivery_type.scheduled ?? 0)}`} />
          </div>
        </>
      )}

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Bookings", label: "Bookings" },
        { key: "Offers & stops", label: "Offers & stops" },
        { key: "Breakdown", label: "Breakdown" },
        { key: "Pipeline", label: "Pipeline" },
      ]} />

      {tab === "Bookings" && <ParcelBookingsTable key={pickedStatus ?? "all"} initialStatus={pickedStatus} stats={s} />}
      {tab === "Offers & stops" && s && <OffersAndStops stats={s} />}
      {tab === "Breakdown" && s && <Breakdown stats={s} />}
      {tab === "Pipeline" && s && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <StatusPipeline subtitle="Bookings created in the selected period, by current status" pipeline={s.pipeline}
            totals={s.totals} cancellationRate={s.totals.cancellation_rate} onPick={openStatus} />
          <Panel title="Payment methods" subtitle="Bookings created in the selected period">
            {Object.keys(s.split.payment_method).length === 0 ? <EmptyNote /> : (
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

/** Bookings open right now, by status (independent of the period). */
function LiveStrip({ stats, onPick }: { stats: ParcelStats; onPick: (status: string) => void }) {
  const open = stats.live.reduce((acc, l) => acc + l.count, 0);
  return (
    <div className="rounded-2xl border p-4" style={{ background: C.card, borderColor: C.border }}>
      <div className="flex items-center justify-between mb-3 gap-3 flex-wrap">
        <div className="text-sm font-bold flex items-center gap-2" style={{ color: C.textPrimary }}>
          <span className="w-2 h-2 rounded-full" style={{ background: open > 0 ? C.green : C.textMuted }} />
          {t("Open parcel bookings now")} <span className="font-mono">{num(open)}</span>
        </div>
        <div className="text-xs" style={{ color: C.textMuted }}>
          {num(stats.offers.open_for_offers_now)} {t("open for offers")} · {num(stats.offers.waiting_first_offer_now)} {t("still without any offer")}
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
        {stats.live.map(l => (
          <button key={l.status} onClick={() => onPick(l.status)} className="rounded-xl p-3 text-start border hover:opacity-80"
            style={{ background: C.bg, borderColor: C.border }}>
            <div className="flex items-center justify-between gap-2">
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

type Group = StatusGroup | "all";

function ParcelBookingsTable({ initialStatus, stats }: { initialStatus?: ParcelStatus; stats?: ParcelStats }) {
  const navigate = useNavigate();
  const [group, setGroup] = useState<Group>("all");
  const [status, setStatus] = useState<ParcelStatus | "all">(initialStatus ?? "all");
  const [deliveryType, setDeliveryType] = useState<"all" | "instant" | "scheduled">("all");
  const [category, setCategory] = useState("all");
  const [vehicle, setVehicle] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const reset = () => setPage(1);

  const params: ParcelBookingListParams = {
    status_group: group === "all" ? undefined : group,
    status: status === "all" ? undefined : status,
    delivery_type: deliveryType === "all" ? undefined : deliveryType,
    category_id: category === "all" ? undefined : Number(category),
    vehicle_type_id: vehicle === "all" ? undefined : Number(vehicle),
    search: debounced.trim() || undefined,
    page,
    per_page: 20,
  };
  const list = useQuery({ queryKey: ["parcel", "bookings", params], queryFn: () => parcelApi.bookings(params), placeholderData: keepPreviousData });
  const cols = 9;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={group} onChange={v => { setGroup(v); setStatus("all"); reset(); }} tabs={[
          { key: "all", label: "All" }, { key: "active", label: "Open" },
          { key: "completed", label: "Delivered" }, { key: "cancelled", label: "Cancelled" },
        ]} />
        <FilterSelect label="Status" value={status} onChange={v => { setStatus(v); setGroup("all"); reset(); }}
          options={[{ value: "all", label: "All statuses" }, ...PARCEL_STATUSES.map(s => ({ value: s, label: codeLabel(s) }))]} />
        <FilterSelect label="Delivery type" value={deliveryType} onChange={v => { setDeliveryType(v); reset(); }} options={[
          { value: "all", label: "Instant & scheduled" }, { value: "instant", label: "Instant" }, { value: "scheduled", label: "Scheduled" },
        ]} />
        {stats && (
          <FilterSelect label="Category" value={category} onChange={v => { setCategory(v); reset(); }}
            options={[{ value: "all", label: "All categories" }, ...stats.categories.map(c => ({ value: String(c.id), label: localized(c.name) }))]} />
        )}
        {stats && (
          <FilterSelect label="Vehicle" value={vehicle} onChange={v => { setVehicle(v); reset(); }}
            options={[{ value: "all", label: "All vehicles" }, ...stats.vehicle_types.map(c => ({ value: String(c.id), label: localized(c.name) }))]} />
        )}
        <SearchBar placeholder={t("Search by booking number, customer or phone…")} value={search} onChange={v => { setSearch(v); reset(); }} />
        <RefreshButton busy={list.isFetching} onClick={() => list.refetch()} />
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("Booking")}</Th><Th>{t("Customer")}</Th><Th>{t("Parcel")}</Th><Th>{t("Stops")}</Th><Th>{t("Offers")}</Th>
              <Th>{t("Courier")}</Th><Th>{t("Amount")}</Th><Th>{t("Status")}</Th><Th>{t("Created")}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No parcel bookings match these filters." />
              : list.data.data.map(b => (
                <tr key={b.id} className="cursor-pointer hover:bg-slate-500/5" onClick={() => navigate(`/operations/parcel-delivery/parcels/${b.id}`)}>
                  <Td>
                    <span className="block font-mono text-xs">{b.reference}</span>
                    <span className="block text-xs" style={{ color: C.textMuted }}>
                      {codeLabel(b.delivery_type)}{b.scheduled_for && <> · {dateTime(b.scheduled_for)}</>}
                    </span>
                  </Td>
                  <Td>
                    <span className="block" dir="auto">{b.customer?.name ?? "—"}</span>
                    {b.customer?.phone && <span className="block text-xs" style={{ color: C.textMuted }} dir="ltr">{b.customer.phone}</span>}
                  </Td>
                  <Td>
                    <span className="block text-xs" dir="auto">{b.category ? localized(b.category.name) : "—"}</span>
                    <span className="block text-xs" style={{ color: C.textMuted }} dir="auto">
                      {b.vehicle_type ? localized(b.vehicle_type.name) : "—"}{b.weight_kg !== null && <> · {b.weight_kg} {t("kg")}</>}
                    </span>
                  </Td>
                  <Td mono>{num(b.stops_delivered)} / {num(b.stops)}</Td>
                  <Td mono>{num(b.offers)}</Td>
                  <Td>
                    {b.courier ? <>
                      <span className="block" dir="auto">{courierLabel(b.courier)}</span>
                      <span className="block text-xs" style={{ color: C.textMuted }}>{courierKind(b.courier)}</span>
                    </> : <span style={{ color: C.textMuted }}>{t("Not assigned")}</span>}
                  </Td>
                  <Td mono>{b.amount ? money(b.amount) : <span style={{ color: C.textMuted }}>{t("Not priced yet")}</span>}</Td>
                  <Td><StatusBadge status={b.status} /></Td>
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

function OffersAndStops({ stats }: { stats: ParcelStats }) {
  const o = stats.offers;
  const st = stats.stops;
  const row = (label: string, value: React.ReactNode) => (
    <div className="flex items-center justify-between py-1.5 text-xs border-b last:border-b-0" style={{ borderColor: C.border }}>
      <span style={{ color: C.textSecondary }}>{t(label)}</span>
      <span className="font-mono" style={{ color: C.textPrimary }}>{value}</span>
    </div>
  );
  const bars = (counts: Record<string, number>) => {
    const max = Math.max(1, ...Object.values(counts));
    return Object.entries(counts).map(([status, n]) => (
      <div key={status} className="flex items-center gap-2 mb-2">
        <div className="w-28 shrink-0"><StatusBadge status={status} /></div>
        <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: C.bg }}>
          <div className="h-full rounded-full" style={{ width: `${(n / max) * 100}%`, background: C.gold }} />
        </div>
        <span className="w-8 text-end text-xs font-mono" style={{ color: C.textPrimary }}>{n}</span>
      </div>
    ));
  };
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <Panel title="Offer market" subtitle="Courier offers on bookings created in the selected period">
        {o.total === 0 ? <EmptyNote label="No offers in this period." /> : bars(o.by_status)}
        <div className="mt-3">
          {row("Bookings that received offers", num(o.bookings_with_offers))}
          {row("Offers per booking", o.offers_per_booking ?? "—")}
          {row("Average offer", money(o.average_price, stats.currency))}
          {row("Average accepted offer", money(o.average_accepted_price, stats.currency))}
          {row("Average courier ETA", duration(o.average_eta_minutes))}
          {row("Open for offers now", num(o.open_for_offers_now))}
          {row("Still without any offer now", num(o.waiting_first_offer_now))}
        </div>
      </Panel>
      <Panel title="Drop-off stops" subtitle="Stops of bookings created in the selected period">
        {st.total === 0 ? <EmptyNote label="No stops in this period." /> : bars(st.by_status)}
        <div className="mt-3">
          {row("Stops", num(st.total))}
          {row("Multi-stop bookings", num(st.multi_stop_bookings))}
        </div>
      </Panel>
    </div>
  );
}

function Breakdown({ stats }: { stats: ParcelStats }) {
  const navigate = useNavigate();
  const maxOf = (rows: { bookings: number }[]) => Math.max(1, ...rows.map(r => r.bookings));
  const cur = stats.currency;
  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
      <Panel title="Categories" subtitle="By bookings in the selected period">
        {stats.top_categories.length === 0 ? <EmptyNote /> : stats.top_categories.map((c, i) => (
          <RankRow key={c.id ?? `none-${i}`} label={c.id === null ? t("No category") : localized(c.name)} max={maxOf(stats.top_categories)} currency={cur} {...c} />
        ))}
      </Panel>
      <Panel title="Vehicle types" subtitle="By bookings in the selected period">
        {stats.top_vehicle_types.length === 0 ? <EmptyNote /> : stats.top_vehicle_types.map((v, i) => (
          <RankRow key={v.id ?? `none-${i}`} label={v.id === null ? t("No vehicle type") : localized(v.name)} max={maxOf(stats.top_vehicle_types)} currency={cur} {...v} />
        ))}
      </Panel>
      <Panel title="Top couriers" subtitle="By assigned bookings in the selected period">
        {stats.top_couriers.length === 0 ? <EmptyNote /> : stats.top_couriers.map(c => {
          const link = c.kind === "provider" ? `/providers/registry/${c.id}` : c.kind === "fleet_driver" ? `/operations/food-delivery/drivers/${c.id}` : null;
          return (
            <div key={`${c.kind}:${c.id}`} className={link ? "cursor-pointer hover:bg-slate-500/5 rounded-lg px-1" : "px-1"} onClick={link ? () => navigate(link) : undefined}>
              <RankRow label={courierLabel(c)} sub={courierKind(c)} max={maxOf(stats.top_couriers)} currency={cur} {...c} />
            </div>
          );
        })}
      </Panel>
    </div>
  );
}
