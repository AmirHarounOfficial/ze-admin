// Paged, filterable list of restaurant table reservations (all, or one restaurant's).
import React, { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Users2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { SearchBar, StatusBadge, TableWrapper, Th, Td, SkeletonRow } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { restaurantsApi, type ReservationListParams } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { date, dateTime, money, restaurantLabel } from "@/api/format";
import type { Reservation, ReservationStatus, RestaurantRef, StatusGroup } from "@/api/types";
import { statusLabel } from "@/components/service-modules/ServiceBookingsTable";

type Group = StatusGroup | "all";
type When = "all" | "upcoming" | "past";

export const RESERVATION_STATUSES: ReservationStatus[] = ["pending", "confirmed", "seated", "completed", "cancelled", "no_show", "rejected"];

export function ReservationsTable({ restaurantId, restaurants, onOpen }: {
  /** Fixed restaurant (restaurant detail page); hides the restaurant column and filter. */
  restaurantId?: number;
  restaurants?: RestaurantRef[];
  onOpen: (r: Reservation) => void;
}) {
  const [when, setWhen] = useState<When>("all");
  const [group, setGroup] = useState<Group>("all");
  const [status, setStatus] = useState<ReservationStatus | "all">("all");
  const [restaurant, setRestaurant] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const params: ReservationListParams = {
    when: when === "all" ? undefined : when,
    status_group: group === "all" ? undefined : group,
    status: status === "all" ? undefined : status,
    restaurant_id: restaurantId ?? (restaurant === "all" ? undefined : Number(restaurant)),
    search: debounced.trim() || undefined,
    page,
    per_page: 20,
  };
  const list = useQuery({ queryKey: ["restaurants", "reservations", params], queryFn: () => restaurantsApi.reservations(params), placeholderData: keepPreviousData });
  const showRestaurant = restaurantId === undefined;
  const cols = 8 + (showRestaurant ? 1 : 0);
  const reset = () => setPage(1);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={when} onChange={v => { setWhen(v); reset(); }} tabs={[
          { key: "all", label: "All dates" },
          { key: "upcoming", label: "Upcoming" },
          { key: "past", label: "Past" },
        ]} />
        <FilterSelect label="Status group" value={group} onChange={v => { setGroup(v); setStatus("all"); reset(); }} options={[
          { value: "all", label: "Open, completed & cancelled" },
          { value: "active", label: "Open" },
          { value: "completed", label: "Completed" },
          { value: "cancelled", label: "Cancelled" },
        ]} />
        <FilterSelect label="Status" value={status} onChange={v => { setStatus(v); setGroup("all"); reset(); }}
          options={[{ value: "all" as const, label: "All statuses" }, ...RESERVATION_STATUSES.map(s => ({ value: s, label: statusLabel(s) }))]} />
        {showRestaurant && restaurants && restaurants.length > 1 && (
          <FilterSelect label="Restaurant" value={restaurant} onChange={v => { setRestaurant(v); reset(); }}
            options={[{ value: "all", label: "All restaurants" }, ...restaurants.map(r => ({ value: String(r.id), label: restaurantLabel(r) }))]} />
        )}
        <SearchBar placeholder={t("Search by code, guest, phone, restaurant…")} value={search} onChange={v => { setSearch(v); reset(); }} />
        <RefreshButton busy={list.isFetching} onClick={() => list.refetch()} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("Code")}</Th>
              {showRestaurant && <Th>{t("Restaurant")}</Th>}
              <Th>{t("Guest")}</Th><Th>{t("Party")}</Th><Th>{t("Date & time")}</Th><Th>{t("Hall / table")}</Th>
              <Th>{t("Deposit")}</Th><Th>{t("Status")}</Th><Th>{t("Booked")}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No reservations match these filters." />
              : list.data.data.map(r => (
                <tr key={r.id} onClick={() => onOpen(r)} className="hover:bg-slate-500/5 transition-colors cursor-pointer">
                  <Td mono>{r.reference}</Td>
                  {showRestaurant && (
                    <Td><span className="block max-w-[220px] truncate" dir="auto" title={restaurantLabel(r.restaurant)}>{restaurantLabel(r.restaurant)}</span></Td>
                  )}
                  <Td>
                    <span className="block" dir="auto">{r.customer?.name ?? "—"}</span>
                    {r.customer?.phone && <span className="block text-xs" style={{ color: C.textMuted }} dir="ltr">{r.customer.phone}</span>}
                  </Td>
                  <Td><span className="flex items-center gap-1 text-xs"><Users2 size={11} color={C.textSecondary} />{r.guest_count}</span></Td>
                  <Td>
                    <span className="block">{date(r.date)}</span>
                    {r.start_time && <span className="block text-xs font-mono" style={{ color: C.textMuted }} dir="ltr">{r.start_time}{r.end_time && `–${r.end_time}`}</span>}
                  </Td>
                  <Td>
                    <span className="block" dir="auto">{r.hall?.name ?? "—"}</span>
                    {r.table && <span className="block text-xs font-mono" style={{ color: C.textMuted }}>{r.table.code}</span>}
                  </Td>
                  <Td>
                    {r.deposit ? (
                      <span className="text-xs">
                        <span className="font-mono">{money(r.deposit.amount)}</span>{" "}
                        <span style={{ color: r.deposit.paid ? C.green : C.orange }}>{t(r.deposit.paid ? "Paid" : "Unpaid")}</span>
                      </span>
                    ) : <span style={{ color: C.textMuted }}>—</span>}
                  </Td>
                  <Td><StatusBadge status={r.status} /></Td>
                  <Td><span style={{ color: C.textMuted }}>{dateTime(r.created_at)}</span></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}
