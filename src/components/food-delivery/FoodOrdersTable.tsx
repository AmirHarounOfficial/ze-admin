// Paged, filterable list of food delivery orders (all orders, or one restaurant's or driver's).
import React, { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Bike, ShoppingBag } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { SearchBar, StatusBadge, TableWrapper, Th, Td, SkeletonRow } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { foodDeliveryApi, type FoodOrderListParams } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { codeLabel, dateTime, duration, money, restaurantLabel } from "@/api/format";
import type { FoodOrder, FoodOrderStatus, RestaurantRef, StatusGroup } from "@/api/types";
import { statusLabel } from "@/components/service-modules/ServiceBookingsTable";

type Group = StatusGroup | "all";

export const FOOD_ORDER_STATUSES: FoodOrderStatus[] = ["new", "preparing", "ready", "delivering", "completed", "rejected", "cancelled"];

export function FoodOrdersTable({ restaurantId, driverId, restaurants, initialStatus, onOpen }: {
  /** Fixed restaurant (restaurant detail page); hides the restaurant filter. */
  restaurantId?: number;
  /** Fixed driver (driver detail page). */
  driverId?: number;
  /** Options for the restaurant filter. */
  restaurants?: RestaurantRef[];
  initialStatus?: FoodOrderStatus;
  onOpen: (o: FoodOrder) => void;
}) {
  const [group, setGroup] = useState<Group>("all");
  const [status, setStatus] = useState<FoodOrderStatus | "all">(initialStatus ?? "all");
  const [restaurant, setRestaurant] = useState("all");
  const [type, setType] = useState<"all" | "delivery" | "pickup">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const params: FoodOrderListParams = {
    status_group: group === "all" ? undefined : group,
    status: status === "all" ? undefined : status,
    restaurant_id: restaurantId ?? (restaurant === "all" ? undefined : Number(restaurant)),
    driver_id: driverId,
    type: type === "all" ? undefined : type,
    search: debounced.trim() || undefined,
    page,
    per_page: 20,
  };
  const list = useQuery({ queryKey: ["food-delivery", "orders", params], queryFn: () => foodDeliveryApi.orders(params), placeholderData: keepPreviousData });
  const showRestaurant = restaurantId === undefined;
  const cols = 8 + (showRestaurant ? 1 : 0);
  const reset = () => setPage(1);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={group} onChange={v => { setGroup(v); setStatus("all"); reset(); }} tabs={[
          { key: "all", label: "All" },
          { key: "active", label: "Open" },
          { key: "completed", label: "Completed" },
          { key: "cancelled", label: "Cancelled" },
        ]} />
        <FilterSelect label="Status" value={status} onChange={v => { setStatus(v); setGroup("all"); reset(); }}
          options={[{ value: "all" as const, label: "All statuses" }, ...FOOD_ORDER_STATUSES.map(s => ({ value: s, label: statusLabel(s) }))]} />
        {showRestaurant && restaurants && restaurants.length > 1 && (
          <FilterSelect label="Restaurant" value={restaurant} onChange={v => { setRestaurant(v); reset(); }}
            options={[{ value: "all", label: "All restaurants" }, ...restaurants.map(r => ({ value: String(r.id), label: restaurantLabel(r) }))]} />
        )}
        <FilterSelect label="Order type" value={type} onChange={v => { setType(v); reset(); }} options={[
          { value: "all", label: "All types" }, { value: "delivery", label: "Delivery" }, { value: "pickup", label: "Pickup" },
        ]} />
        <SearchBar placeholder={t("Search by order number, customer, phone, restaurant…")} value={search}
          onChange={v => { setSearch(v); reset(); }} />
        <RefreshButton busy={list.isFetching} onClick={() => list.refetch()} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("Order")}</Th>
              {showRestaurant && <Th>{t("Restaurant")}</Th>}
              <Th>{t("Customer")}</Th><Th>{t("Type")}</Th><Th>{t("Driver")}</Th>
              <Th>{t("Amount")}</Th><Th>{t("Status")}</Th><Th>{t("Fulfilment")}</Th><Th>{t("Created")}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No orders match these filters." />
              : list.data.data.map(o => (
                <tr key={o.id} onClick={() => onOpen(o)} className="hover:bg-slate-500/5 transition-colors cursor-pointer">
                  <Td mono>
                    <span className="block">{o.reference}</span>
                    <span className="block text-xs" style={{ color: C.textMuted }}>{o.items_count} {t("items")}</span>
                  </Td>
                  {showRestaurant && (
                    <Td><span className="block max-w-[220px] truncate" dir="auto" title={restaurantLabel(o.restaurant)}>{restaurantLabel(o.restaurant)}</span></Td>
                  )}
                  <Td>
                    <span className="block" dir="auto">{o.customer?.name ?? "—"}</span>
                    {o.customer?.phone && <span className="block text-xs" style={{ color: C.textMuted }} dir="ltr">{o.customer.phone}</span>}
                  </Td>
                  <Td>
                    <span className="flex items-center gap-1 text-xs" style={{ color: C.textSecondary }}>
                      {o.type === "pickup" ? <ShoppingBag size={11} /> : <Bike size={11} />}{t(o.type === "pickup" ? "Pickup" : "Delivery")}
                    </span>
                    <span className="block text-xs" style={{ color: C.textMuted }}>{codeLabel(o.payment_method)}</span>
                  </Td>
                  <Td><span dir="auto" style={{ color: o.driver ? C.textPrimary : C.textMuted }}>{o.driver?.name ?? "—"}</span></Td>
                  <Td mono>{money(o.amount)}</Td>
                  <Td><StatusBadge status={o.status} /></Td>
                  <Td>
                    {o.fulfilment_minutes === null ? <span style={{ color: C.textMuted }}>—</span> : (
                      <span className="font-mono text-xs" style={{
                        color: o.estimated_max_minutes !== null && o.fulfilment_minutes > o.estimated_max_minutes ? C.red : C.textPrimary,
                      }}>{duration(o.fulfilment_minutes)}</span>
                    )}
                  </Td>
                  <Td><span style={{ color: C.textMuted }}>{dateTime(o.created_at)}</span></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}
