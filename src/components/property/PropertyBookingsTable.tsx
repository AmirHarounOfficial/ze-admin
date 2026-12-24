// Paged, filterable list of property rental bookings (all listings, or one listing's).
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { C } from "@/theme";
import { t } from "@/i18n";
import { SearchBar, SkeletonRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { propertiesApi, type PropertyBookingListParams } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { codeLabel, date, dateTime, money, num } from "@/api/format";
import type { PropertyBookingStatus } from "@/api/types";

export const PROPERTY_BOOKING_STATUSES: PropertyBookingStatus[] = ["pending", "confirmed", "checked_in", "completed", "not_attend", "canceled", "unknown"];

type When = "all" | "upcoming" | "in_house" | "past";

export function PropertyBookingsTable({ propertyId }: { propertyId?: number }) {
  const navigate = useNavigate();
  const [when, setWhen] = useState<When>("all");
  const [status, setStatus] = useState<PropertyBookingStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const params: PropertyBookingListParams = {
    property_id: propertyId,
    when: when === "all" ? undefined : when,
    status: status === "all" ? undefined : status,
    search: debounced.trim() || undefined,
    sort: when === "upcoming" ? "check_in" : undefined,
    page,
    per_page: 20,
  };
  const list = useQuery({ queryKey: ["properties", "bookings", params], queryFn: () => propertiesApi.bookings(params), placeholderData: keepPreviousData });
  const cols = propertyId ? 7 : 8;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={when} onChange={v => { setWhen(v); setPage(1); }} tabs={[
          { key: "all", label: "All" }, { key: "upcoming", label: "Upcoming" },
          { key: "in_house", label: "In house" }, { key: "past", label: "Past stays" },
        ]} />
        <FilterSelect label="Status" value={status} onChange={v => { setStatus(v); setPage(1); }}
          options={[{ value: "all", label: "All statuses" }, ...PROPERTY_BOOKING_STATUSES.map(s => ({ value: s, label: s === "unknown" ? "Status missing" : codeLabel(s) }))]} />
        <SearchBar placeholder={t("Search by booking number, guest or phone…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <RefreshButton busy={list.isFetching} onClick={() => list.refetch()} />
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("Booking")}</Th>{!propertyId && <Th>{t("Listing")}</Th>}<Th>{t("Guest")}</Th><Th>{t("Stay")}</Th>
              <Th>{t("Guests")}</Th><Th>{t("Amount")}</Th><Th>{t("Status")}</Th><Th>{t("Created")}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No bookings match these filters." />
              : list.data.data.map(b => (
                <tr key={b.id} className="cursor-pointer hover:bg-slate-500/5" onClick={() => navigate(`/bookings/property/${b.id}`)}>
                  <Td>
                    <span className="block font-mono text-xs">{b.reference}</span>
                    {b.payment_method && <span className="block text-xs" style={{ color: C.textMuted }}>{codeLabel(b.payment_method)}{b.payment_status && ` · ${codeLabel(b.payment_status)}`}</span>}
                  </Td>
                  {!propertyId && <Td><span className="block max-w-[220px] truncate" dir="auto" title={b.property?.title ?? ""}>{b.property?.title ?? "—"}</span></Td>}
                  <Td>
                    <span className="block" dir="auto">{b.customer?.name ?? "—"}</span>
                    {b.customer?.phone && <span className="block text-xs" style={{ color: C.textMuted }} dir="ltr">{b.customer.phone}</span>}
                  </Td>
                  <Td>
                    <span className="block text-xs">{date(b.check_in)} → {date(b.check_out)}</span>
                    {b.nights !== null && <span className="block text-xs" style={{ color: C.textMuted }}>{num(b.nights)} {t("nights")}</span>}
                  </Td>
                  <Td><span className="text-xs">{b.guests.adults} {t("adults")}{b.guests.children > 0 && ` · ${b.guests.children} ${t("children")}`}</span></Td>
                  <Td mono>{money(b.amount)}</Td>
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
