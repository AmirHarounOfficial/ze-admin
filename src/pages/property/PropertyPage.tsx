// Property rentals: listings with occupancy, stays happening now, the booking list and its pipeline.
// Read-only — listing approval/suspension is not an admin action anywhere in the backend (hosts toggle
// their own listings active/inactive).
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BarChart3, DollarSign, Home, Star } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, OccupancyBar, SearchBar, SkeletonRow, Stat, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, PeriodSwitch, RefreshButton } from "@/components/ui/Toolbar";
import { EmptyNote, Panel, StatusPipeline } from "@/components/service-modules/Panels";
import { PropertyBookingsTable } from "@/components/property/PropertyBookingsTable";
import { propertiesApi } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { codeLabel, date, localized, money, num, trendOf } from "@/api/format";
import type { OccupancyPeriod, PropertyListingStatus, PropertyRating, PropertyStats, ServiceModulePeriod } from "@/api/types";

const PERIODS: { key: ServiceModulePeriod; label: string }[] = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "365d", label: "12 Months" },
  { key: "all", label: "All time" },
];

type Tab = "Listings" | "Bookings" | "Pipeline";

/** "4.9 (24)" from the listing, with the computed review average when one exists. */
export function ratingLabel(r: PropertyRating): string {
  if (r.average !== null) return `${r.average.toFixed(2)} (${num(r.count)})`;
  if (r.listed_average !== null && r.listed_count > 0) return `${r.listed_average.toFixed(1)} (${num(r.listed_count)})`;
  return "—";
}

export function PropertyPage() {
  const [period, setPeriod] = useState<ServiceModulePeriod>("90d");
  const [tab, setTab] = useState<Tab>("Listings");
  const stats = useQuery({ queryKey: ["properties", "stats", period], queryFn: () => propertiesApi.stats(period) });
  const s = stats.data;
  const occupancyPeriod: OccupancyPeriod = period === "all" ? "365d" : period;
  const trendLabel = "vs previous period";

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
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <KPICard title={t("Listings")} value={`${num(s.listings.by_status.active)} / ${num(s.listings.total)}`}
              sub={`${t("active")} · ${num(s.listings.rooms)} ${t("rooms")} · ${num(s.listings.cities)} ${t("cities")}`}
              icon={<Home size={15} />} accent={C.green} />
            <KPICard title={t("Bookings")} value={num(s.totals.bookings.value)} sub={t("Created in period")}
              {...trendOf(s.totals.bookings)} trendLabel={trendLabel} icon={<BarChart3 size={15} />} accent={C.blueMid} />
            <KPICard title={t("Gross GMV")} value={money(s.totals.gmv.value, s.currency, true)} sub={t("Completed stays booked in period")}
              {...trendOf(s.totals.gmv)} trendLabel={trendLabel} icon={<DollarSign size={15} />} accent={C.purple} />
            <KPICard title={t("Occupancy")} value={s.occupancy.rate === null ? "—" : `${s.occupancy.rate}%`}
              sub={`${num(s.occupancy.booked_nights)} / ${num(s.occupancy.bookable_nights)} ${t("nights")} · ${date(s.occupancy.from)} – ${date(s.occupancy.to)}`}
              icon={<Star size={15} />} accent={C.orange} />
          </div>
          <div className="grid grid-cols-2 xl:grid-cols-6 gap-3.5">
            <Stat label={t("In house now")} value={num(s.now.in_house)} color={C.blueMid} />
            <Stat label={t("Arrivals next 7 days")} value={num(s.now.arrivals_next_7_days)} />
            <Stat label={t("Pending requests")} value={num(s.now.pending_requests)} color={s.now.pending_requests > 0 ? C.orange : undefined} />
            <Stat label={t("Check-in date passed, still open")} value={num(s.now.overdue_check_ins)} color={s.now.overdue_check_ins > 0 ? C.red : undefined} />
            <Stat label={t("Average stay")} value={s.totals.average_stay_nights === null ? "—" : `${s.totals.average_stay_nights} ${t("nights")}`} />
            <Stat label={t("Average nightly rate")} value={money(s.totals.average_nightly_rate, s.currency)} />
          </div>
        </>
      )}

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Listings", label: "Listings", count: s?.listings.total ?? null },
        { key: "Bookings", label: "Bookings" },
        { key: "Pipeline", label: "Pipeline" },
      ]} />

      {tab === "Listings" && <ListingsTable stats={s} period={occupancyPeriod} />}
      {tab === "Bookings" && <PropertyBookingsTable />}
      {tab === "Pipeline" && s && <Pipeline stats={s} />}
    </div>
  );
}

function ListingsTable({ stats, period }: { stats?: PropertyStats; period: OccupancyPeriod }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState<PropertyListingStatus | "all">("all");
  const [type, setType] = useState("all");
  const [city, setCity] = useState("all");
  const [sort, setSort] = useState<"newest" | "oldest" | "price" | "bookings">("newest");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const params = {
    status: status === "all" ? undefined : status,
    type_id: type === "all" ? undefined : Number(type),
    city: city === "all" ? undefined : city,
    search: debounced.trim() || undefined,
    sort, period, page, per_page: 20,
  };
  const list = useQuery({ queryKey: ["properties", "list", params], queryFn: () => propertiesApi.list(params), placeholderData: keepPreviousData });
  const cols = 9;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <FilterSelect label="Status" value={status} onChange={v => { setStatus(v); setPage(1); }} options={[
          { value: "all", label: "All statuses" }, { value: "active", label: "Active" }, { value: "pending", label: "Pending" },
          { value: "inactive", label: "Inactive" }, { value: "rejected", label: "Rejected" },
        ]} />
        {stats && (
          <FilterSelect label="Type" value={type} onChange={v => { setType(v); setPage(1); }}
            options={[{ value: "all", label: "All types" }, ...stats.types.map(tp => ({ value: String(tp.id), label: localized(tp.name) }))]} />
        )}
        {stats && (
          <FilterSelect label="City" value={city} onChange={v => { setCity(v); setPage(1); }}
            options={[{ value: "all", label: "All cities" }, ...stats.cities.map(c => ({ value: c, label: c }))]} />
        )}
        <FilterSelect label="Sort" value={sort} onChange={v => { setSort(v); setPage(1); }} options={[
          { value: "newest", label: "Newest" }, { value: "oldest", label: "Oldest" },
          { value: "price", label: "Highest price" }, { value: "bookings", label: "Most bookings" },
        ]} />
        <SearchBar placeholder={t("Search by title, city, area or host…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <RefreshButton busy={list.isFetching} onClick={() => list.refetch()} />
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("Listing")}</Th><Th>{t("Location")}</Th><Th>{t("Host")}</Th><Th>{t("Rooms")}</Th><Th>{t("Base price")}</Th>
              <Th>{t("Bookings")}</Th><Th>{t("Occupancy")}</Th><Th>{t("Rating")}</Th><Th>{t("Status")}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No listings match these filters." />
              : list.data.data.map(p => (
                <tr key={p.id} className="cursor-pointer hover:bg-slate-500/5" onClick={() => navigate(`/operations/property/listings/${p.id}`)}>
                  <Td>
                    <div className="flex items-center gap-2.5">
                      {p.image_url
                        ? <img src={p.image_url} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" style={{ background: C.bg }} />
                        : <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: C.bg, color: C.textMuted }}><Home size={14} /></div>}
                      <div className="min-w-0">
                        <span className="block max-w-[240px] truncate font-medium" dir="auto" title={p.title}>{p.title}</span>
                        <span className="block text-xs" style={{ color: C.textMuted }} dir="auto">{p.type ? localized(p.type.name) : "—"}</span>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <span className="block text-xs" dir="auto">{p.city ?? "—"}</span>
                    {p.area && <span className="block text-xs" style={{ color: C.textMuted }} dir="auto">{p.area}</span>}
                  </Td>
                  <Td><span className="block max-w-[160px] truncate" dir="auto">{p.provider?.name ?? "—"}</span></Td>
                  <Td mono>{num(p.rooms)}</Td>
                  <Td mono>{money(p.base_price, p.currency)}</Td>
                  <Td>
                    <span className="font-mono">{num(p.bookings.total)}</span>
                    <span className="block text-xs" style={{ color: C.textMuted }}>{num(p.bookings.upcoming)} {t("upcoming")} · {num(p.bookings.completed)} {t("completed")}</span>
                  </Td>
                  <Td>{p.occupancy?.rate != null ? <OccupancyBar pct={Math.round(p.occupancy.rate)} /> : <span style={{ color: C.textMuted }} title={t("No bookable nights in the window")}>—</span>}</Td>
                  <Td><span className="flex items-center gap-1 text-xs"><Star size={11} fill={C.orange} color={C.orange} />{ratingLabel(p.rating)}</span></Td>
                  <Td><StatusBadge status={p.status} /></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
      <div className="text-[11px]" style={{ color: C.textMuted }}>
        {t("Occupancy = nights held by confirmed, checked-in or completed stays ÷ nights open in the host calendar (minus blocked nights), over the selected period.")}
      </div>
    </div>
  );
}

function Pipeline({ stats }: { stats: PropertyStats }) {
  const r = stats.rating;
  const split = (title: string, values: Record<string, number>) => (
    <Panel title={title} subtitle="Bookings created in the selected period">
      {Object.keys(values).length === 0 ? <EmptyNote /> : Object.entries(values).map(([k, n]) => (
        <div key={k} className="flex items-center justify-between py-1.5 text-xs border-b last:border-b-0" style={{ borderColor: C.border }}>
          <span style={{ color: C.textPrimary }}>{k === "unknown" ? t("Not recorded") : codeLabel(k)}</span>
          <span className="font-mono" style={{ color: C.textSecondary }}>{num(n)}</span>
        </div>
      ))}
    </Panel>
  );
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <StatusPipeline subtitle="Bookings created in the selected period, by current status" pipeline={stats.pipeline}
        totals={stats.totals} cancellationRate={stats.totals.cancellation_rate} />
      <div className="space-y-4">
        {split("Payment methods", stats.split.payment_method)}
        {split("Payment status", stats.split.payment_status)}
        <Panel title="Ratings" subtitle="Stored on listings vs. guest reviews">
          <div className="flex items-center justify-between py-1.5 text-xs border-b" style={{ borderColor: C.border }}>
            <span style={{ color: C.textSecondary }}>{t("Shown on listings")}</span>
            <span className="font-mono">{r.listed_average === null ? "—" : `${r.listed_average.toFixed(2)} (${num(r.listed_count)})`}</span>
          </div>
          <div className="flex items-center justify-between py-1.5 text-xs">
            <span style={{ color: C.textSecondary }}>{t("From guest reviews")}</span>
            <span className="font-mono">{r.average === null ? `— (${num(r.count)})` : `${r.average.toFixed(2)} (${num(r.count)})`}</span>
          </div>
        </Panel>
      </div>
    </div>
  );
}
