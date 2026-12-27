// Paged, filterable list of services-vertical bookings (a module's bookings or a handyman's jobs).
import React, { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Car, Wrench } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { SearchBar, StatusBadge, TableWrapper, Th, Td, SkeletonRow } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import type { ServiceBookingListParams } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { date, dateTime, localized, money } from "@/api/format";
import type { Paginated, ServiceBooking, StatusGroup } from "@/api/types";

type Group = StatusGroup | "all";

export function ServiceBookingsTable({ queryKey, fetch, statuses, showCar, showProvider = true, onOpen, groupCounts, searchPlaceholder }: {
  queryKey: unknown[];
  fetch: (params: ServiceBookingListParams) => Promise<Paginated<ServiceBooking>>;
  /** Raw statuses offered in the status filter (e.g. from the module pipeline). */
  statuses?: string[];
  showCar?: boolean;
  showProvider?: boolean;
  onOpen: (b: ServiceBooking) => void;
  groupCounts?: Partial<Record<Group, number>>;
  searchPlaceholder?: string;
}) {
  const [group, setGroup] = useState<Group>("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const params: ServiceBookingListParams = {
    status_group: group === "all" ? undefined : group,
    status: status === "all" ? undefined : status,
    search: debounced.trim() || undefined,
    page,
    per_page: 20,
  };
  const list = useQuery({ queryKey: [...queryKey, params], queryFn: () => fetch(params), placeholderData: keepPreviousData });
  const cols = 7 + (showCar ? 1 : 0) + (showProvider ? 1 : 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={group} onChange={v => { setGroup(v); setStatus("all"); setPage(1); }} tabs={[
          { key: "all", label: "All", count: groupCounts?.all ?? null },
          { key: "active", label: "Open", count: groupCounts?.active ?? null },
          { key: "completed", label: "Completed", count: groupCounts?.completed ?? null },
          { key: "cancelled", label: "Cancelled", count: groupCounts?.cancelled ?? null },
        ]} />
        {statuses && statuses.length > 0 && (
          <FilterSelect label="Status" value={status} onChange={v => { setStatus(v); setPage(1); }}
            options={[{ value: "all", label: "All statuses" }, ...statuses.map(s => ({ value: s, label: statusLabel(s) }))]} />
        )}
        <SearchBar placeholder={t(searchPlaceholder ?? "Search by reference, service, customer, phone, provider…")} value={search}
          onChange={v => { setSearch(v); setPage(1); }} />
        <RefreshButton busy={list.isFetching} onClick={() => list.refetch()} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("Reference")}</Th><Th>{t("Service")}</Th><Th>{t("Customer")}</Th>
              {showProvider && <Th>{t("Provider")}</Th>}
              {showCar && <Th>{t("Car")}</Th>}
              <Th>{t("Amount")}</Th><Th>{t("Status")}</Th><Th>{t("Visit date")}</Th><Th>{t("Created")}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No bookings match these filters." />
              : list.data.data.map(b => (
                <tr key={b.id} onClick={() => onOpen(b)} className="hover:bg-slate-500/5 transition-colors cursor-pointer">
                  <Td mono>{b.reference}</Td>
                  <Td>
                    <span className="block max-w-[260px] truncate font-medium" dir="auto" title={localized(b.service?.title)}>{localized(b.service?.title)}</span>
                    {b.category?.name && <span className="block text-xs" style={{ color: C.textMuted }}>{localized(b.category.name)}</span>}
                  </Td>
                  <Td>
                    <span className="block" dir="auto">{b.customer?.name ?? "—"}</span>
                    {b.customer?.phone && <span className="block text-xs" style={{ color: C.textMuted }} dir="ltr">{b.customer.phone}</span>}
                  </Td>
                  {showProvider && (
                    <Td>
                      <span className="block" dir="auto" style={{ color: b.provider ? C.textPrimary : C.textMuted }}>{b.provider?.name ?? "—"}</span>
                      {b.handyman && (
                        <span className="flex items-center gap-1 text-xs" style={{ color: C.textMuted }}>
                          <Wrench size={10} /><span dir="auto">{b.handyman.name ?? `#${b.handyman.id}`}</span>
                        </span>
                      )}
                    </Td>
                  )}
                  {showCar && (
                    <Td>
                      {b.car ? (
                        <span className="flex items-center gap-1 text-xs">
                          <Car size={11} color={C.textSecondary} />
                          <span>{b.car.label ?? `#${b.car.id}`}</span>
                          {b.car.plate && <span className="font-mono" style={{ color: C.textMuted }} dir="ltr">{b.car.plate}</span>}
                        </span>
                      ) : <span style={{ color: C.textMuted }}>—</span>}
                    </Td>
                  )}
                  <Td mono>{money(b.amount)}</Td>
                  <Td><StatusBadge status={b.status} /></Td>
                  <Td><span style={{ color: C.textSecondary }}>{date(b.scheduled_for)}</span></Td>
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

/** Dictionary key for a raw booking status (matches the StatusBadge labels where they exist). */
export function statusLabel(status: string): string {
  return status.replace(/_/g, " ").replace(/^\w/, c => c.toUpperCase());
}
