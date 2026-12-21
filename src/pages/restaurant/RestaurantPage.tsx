// Restaurants and table reservations: registry with floor capacity, reservation and order
// counts and ratings, the reservation pipeline, and the reservations list. Read-only: the old
// admin panel has no restaurant or reservation actions (restaurants manage them in the provider app).
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CalendarClock, LayoutGrid, Star, UtensilsCrossed } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, SearchBar, SkeletonRow, Stat, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { StatusPipeline } from "@/components/service-modules/Panels";
import { ReservationsTable } from "@/components/restaurant/ReservationsTable";
import { restaurantsApi } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { localized, money, num } from "@/api/format";
import type { RestaurantStatus } from "@/api/types";

type Tab = "Restaurants" | "Reservations" | "Pipeline";
type Sort = "newest" | "name" | "reservations" | "orders";

export function RestaurantPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("Restaurants");
  const stats = useQuery({ queryKey: ["restaurants", "stats"], queryFn: restaurantsApi.stats });
  const s = stats.data;

  return (
    <div className="space-y-6">
      {stats.isPending ? <LoadingBlock label="Loading metrics…" height={130} /> : stats.isError ? (
        <ErrorBlock error={stats.error} onRetry={() => stats.refetch()} />
      ) : s && (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <KPICard title={t("Restaurants")} value={num(s.restaurants.total)}
              sub={`${num(s.restaurants.active)} ${t("active")} · ${num(s.restaurants.taking_reservations)} ${t("taking reservations")}`}
              icon={<UtensilsCrossed size={15} />} accent={C.gold} />
            <KPICard title={t("Upcoming reservations")} value={num(s.reservations.upcoming)}
              sub={`${num(s.reservations.today)} ${t("today")} · ${num(s.reservations.guests_upcoming)} ${t("guests expected")}`}
              icon={<CalendarClock size={15} />} accent={C.green} />
            <KPICard title={t("Seating capacity")} value={`${num(s.floor.seats)} ${t("seats")}`}
              sub={`${num(s.floor.tables)} ${t("tables")} · ${num(s.floor.halls)} ${t("halls")}`}
              icon={<LayoutGrid size={15} />} accent={C.blueMid} />
            <KPICard title={t("Average rating")} value={s.rating.average === null ? "—" : s.rating.average.toFixed(2)}
              sub={`${num(s.rating.count)} ${t("ratings (orders and reservations)")}`} icon={<Star size={15} />} accent={C.orange} />
          </div>
          <div className="grid grid-cols-2 xl:grid-cols-5 gap-3.5">
            <Stat label={t("Reservations (all time)")} value={num(s.reservations.total)} />
            <Stat label={t("Open reservations past their date")} value={num(s.reservations.overdue_open)} color={s.reservations.overdue_open > 0 ? C.orange : undefined} />
            <Stat label={t("Deposits paid")} value={`${num(s.reservations.deposits_paid.count)} · ${money(s.reservations.deposits_paid.amount, s.currency)}`} />
            <Stat label={t("Waitlist now")} value={num(s.waitlist_now)} />
            <Stat label={t("Tables in use now")} value={num(s.dining_now)} />
          </div>
        </>
      )}

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <CountTabs value={tab} onChange={setTab} tabs={[
          { key: "Restaurants", label: "Restaurants", count: s?.restaurants.total ?? null },
          { key: "Reservations", label: "Reservations", count: s?.reservations.total ?? null },
          { key: "Pipeline", label: "Pipeline" },
        ]} />
        {tab === "Pipeline" && <RefreshButton busy={stats.isFetching} onClick={() => stats.refetch()} />}
      </div>

      {tab === "Restaurants" && <RestaurantsList />}
      {tab === "Reservations" && (
        <ReservationsTable restaurants={s?.options} onOpen={r => navigate(`/bookings/restaurant/${r.id}`)} />
      )}
      {tab === "Pipeline" && s && (
        <StatusPipeline title="Reservation pipeline" subtitle="All reservations, by current status" pipeline={s.pipeline}
          totals={{ active: s.reservations.open, completed: s.reservations.completed, cancelled: s.reservations.cancelled }}
          cancellationRate={s.reservations.cancellation_rate} emptyLabel="No reservations yet." />
      )}
    </div>
  );
}

function RestaurantsList() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<RestaurantStatus | "all">("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const params = { status: status === "all" ? undefined : status, sort, search: debounced.trim() || undefined, page, per_page: 20 };
  const list = useQuery({ queryKey: ["restaurants", "list", params], queryFn: () => restaurantsApi.list(params), placeholderData: keepPreviousData });
  const cols = 8;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <FilterSelect label="Status" value={status} onChange={v => { setStatus(v); setPage(1); }} options={[
          { value: "all", label: "All statuses" }, { value: "active", label: "Active" },
          { value: "busy", label: "Busy" }, { value: "maintenance", label: "Maintenance" },
        ]} />
        <FilterSelect label="Sort" value={sort} onChange={v => { setSort(v); setPage(1); }} options={[
          { value: "newest", label: "Newest first" }, { value: "name", label: "Name" },
          { value: "reservations", label: "Most reservations" }, { value: "orders", label: "Most orders" },
        ]} />
        <SearchBar placeholder={t("Search by name, branch, city, phone or provider…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <RefreshButton busy={list.isFetching} onClick={() => list.refetch()} />
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("Restaurant")}</Th><Th>{t("Provider")}</Th><Th>{t("City")}</Th><Th>{t("Halls / tables")}</Th>
              <Th>{t("Reservations")}</Th><Th>{t("Delivery orders")}</Th><Th>{t("Rating")}</Th><Th>{t("Status")}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No restaurants match these filters." />
              : list.data.data.map(r => (
                <tr key={r.id} onClick={() => navigate(`/operations/restaurant/providers/${r.id}`)} className="hover:bg-slate-500/5 transition-colors cursor-pointer">
                  <Td>
                    <div className="flex items-center gap-2">
                      {r.image_url
                        ? <img src={r.image_url} alt="" className="w-8 h-8 rounded-lg object-cover shrink-0" />
                        : <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: C.bg }}><UtensilsCrossed size={13} color={C.textMuted} /></span>}
                      <div className="min-w-0">
                        <span className="block font-medium max-w-[240px] truncate" dir="auto">{localized(r.name) === "—" ? `#${r.id}` : localized(r.name)}</span>
                        <span className="block text-xs" style={{ color: C.textMuted }} dir="auto">
                          {[r.branch ? localized(r.branch) : null, r.type ? localized(r.type.name) : null].filter(Boolean).join(" · ") || `#${r.id}`}
                        </span>
                      </div>
                    </div>
                  </Td>
                  <Td><span dir="auto">{r.provider?.name ?? "—"}</span></Td>
                  <Td><span className="text-xs" style={{ color: C.textSecondary }}>{[r.area, r.city].filter(Boolean).join(", ") || "—"}</span></Td>
                  <Td>
                    <span className="font-mono">{num(r.floor.halls)} / {num(r.floor.tables)}</span>
                    <span className="block text-xs" style={{ color: C.textMuted }}>{num(r.floor.seats)} {t("seats")}</span>
                  </Td>
                  <Td>
                    <span className="font-mono">{num(r.reservations.total)}</span>
                    <span className="block text-xs" style={{ color: C.textMuted }}>{num(r.reservations.upcoming)} {t("upcoming")}</span>
                  </Td>
                  <Td>
                    {r.is_delivery || r.orders.total > 0 ? (
                      <>
                        <span className="font-mono">{num(r.orders.total)}</span>
                        <span className="block text-xs" style={{ color: C.textMuted }}>{money(r.orders.gmv, "EGP", true)} · {num(r.orders.open)} {t("open")}</span>
                      </>
                    ) : <span className="text-xs" style={{ color: C.textMuted }}>{t("No delivery")}</span>}
                  </Td>
                  <Td>
                    {r.rating.average === null ? <span style={{ color: C.textMuted }}>—</span> : (
                      <span className="flex items-center gap-1 text-xs"><Star size={11} fill={C.orange} color={C.orange} />{r.rating.average.toFixed(1)} ({num(r.rating.count)})</span>
                    )}
                  </Td>
                  <Td><StatusBadge status={r.status} /></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}
