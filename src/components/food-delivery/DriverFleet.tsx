// The delivery fleet (food_delivery_drivers): live status counts and the paged driver list.
// Shared by the food delivery dashboard's Drivers tab and the Drivers pages.
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Bike, Star } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { SearchBar, SkeletonRow, Stat, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { foodDeliveryApi } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { ago, codeLabel, num, restaurantLabel } from "@/api/format";
import type { FoodDriverStatus } from "@/api/types";

export function DriverFleet() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<FoodDriverStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const stats = useQuery({ queryKey: ["food-delivery", "drivers", "stats"], queryFn: foodDeliveryApi.driverStats });
  const params = { status: status === "all" ? undefined : status, search: debounced.trim() || undefined, page, per_page: 20 };
  const list = useQuery({ queryKey: ["food-delivery", "drivers", params], queryFn: () => foodDeliveryApi.drivers(params), placeholderData: keepPreviousData });
  const d = stats.data;
  const pending = d?.approval.pending ?? 0;
  const cols = 8;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 xl:grid-cols-6 gap-3.5">
        <Stat label={t("Registered drivers")} value={d ? `${num(d.active)} / ${num(d.total)} ${t("active")}` : "—"} />
        <Stat label={t("Available")} value={d ? num(d.available) : "—"} color={C.green} />
        <Stat label={t("Busy")} value={d ? num(d.busy) : "—"} color={C.orange} />
        <Stat label={t("Offline")} value={d ? num(d.offline) : "—"} color={C.textMuted} />
        <Stat label={t("Carrying orders now")} value={d ? `${num(d.with_open_orders)} · ${num(d.with_open_parcels)} ${t("parcels")}` : "—"} />
        <Stat label={t("Pending approval")} value={d ? num(pending) : "—"} color={pending > 0 ? C.orange : undefined} />
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <FilterSelect label="Status" value={status} onChange={v => { setStatus(v); setPage(1); }} options={[
          { value: "all", label: "All statuses" }, { value: "available", label: "Available" },
          { value: "busy", label: "Busy" }, { value: "offline", label: "Offline" },
        ]} />
        <SearchBar placeholder={t("Search by name, phone, code or email…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <RefreshButton busy={list.isFetching} onClick={() => { list.refetch(); stats.refetch(); }} />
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
                <tr key={dr.id} className="cursor-pointer hover:bg-slate-500/5" onClick={() => navigate(`/operations/food-delivery/drivers/${dr.id}`)}>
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
