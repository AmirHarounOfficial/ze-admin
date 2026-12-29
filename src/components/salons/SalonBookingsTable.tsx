// Paged, filterable list of salon appointments (all, or one salon's).
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Home } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { SearchBar, SkeletonRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { ExportButton } from "@/components/ui/ExportButton";
import { statusLabel } from "@/components/service-modules/ServiceBookingsTable";
import { salonsApi, type SalonBookingListParams } from "@/api/endpoints";
import { salonBookingsCsv } from "@/api/exports";
import { useDebounced } from "@/api/useDebounced";
import { codeLabel, date, localized, money } from "@/api/format";
import type { SalonBookingStatus, SalonRef, StatusGroup } from "@/api/types";
import { SALONS_KEY, SalonFilter, salonLabel } from "./shared";

const STATUSES: SalonBookingStatus[] = ["pending", "confirmed", "in_progress", "completed", "cancelled", "no_show", "rejected"];
type When = "all" | "upcoming" | "past";

export function SalonBookingsTable({ salonId, salons = [] }: { salonId?: number; salons?: SalonRef[] }) {
  const navigate = useNavigate();
  const [when, setWhen] = useState<When>("all");
  const [status, setStatus] = useState<SalonBookingStatus | StatusGroup | "all">("all");
  const [place, setPlace] = useState<"all" | "salon" | "home">("all");
  const [salon, setSalon] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const pick = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  const params: SalonBookingListParams = {
    when: when === "all" ? undefined : when,
    // "active" is a group; every other choice is a status of its own.
    ...(status === "all" ? {} : status === "active" ? { status_group: "active" } : { status: status as SalonBookingStatus }),
    place: place === "all" ? undefined : place,
    salon_id: salonId ?? (salon === "all" ? undefined : Number(salon)),
    search: debounced.trim() || undefined, page, per_page: 20,
  };
  const list = useQuery({ queryKey: [SALONS_KEY, "bookings", params], queryFn: () => salonsApi.bookings(params), placeholderData: keepPreviousData });
  const one = salonId !== undefined;
  const cols = one ? 7 : 8;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={when} onChange={pick(setWhen)} tabs={[{ key: "all", label: "All dates" }, { key: "upcoming", label: "Upcoming" }, { key: "past", label: "Past" }]} />
        <FilterSelect label="Status" value={status} onChange={pick(setStatus)}
          options={[{ value: "all", label: "All statuses" }, { value: "active", label: "Open" }, ...STATUSES.map(s => ({ value: s, label: statusLabel(s) }))]} />
        <FilterSelect label="Place" value={place} onChange={pick(setPlace)}
          options={[{ value: "all", label: "Salon and home" }, { value: "salon", label: "At the salon" }, { value: "home", label: "At home" }]} />
        {!one && salons.length > 1 && <SalonFilter salons={salons} value={salon} onChange={pick(setSalon)} />}
        <SearchBar placeholder={t("Search by number, customer, phone, salon…")} value={search} onChange={pick(setSearch)} />
        <ExportButton sheet={salonBookingsCsv} load={paging => salonsApi.bookings({ ...params, ...paging })} />
        <RefreshButton busy={list.isFetching} onClick={() => list.refetch()} />
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("Reference")}</Th>{!one && <Th>{t("Salon")}</Th>}<Th>{t("Customer")}</Th><Th>{t("Services")}</Th>
              <Th>{t("Date & time")}</Th><Th>{t("Stylist")}</Th><Th>{t("Amount")}</Th><Th>{t("Status")}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? [1, 2, 3, 4].map(i => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No appointments match these filters." />
              : list.data.data.map(b => (
                <tr key={b.id} onClick={() => navigate(`/bookings/salon/${b.id}`)} className="hover:bg-slate-500/5 transition-colors cursor-pointer">
                  <Td mono>{b.reference}</Td>
                  {!one && <Td><span className="block max-w-[200px] truncate" dir="auto">{salonLabel(b.salon)}</span></Td>}
                  <Td>
                    <span className="block" dir="auto">{b.customer?.name ?? "—"}</span>
                    {b.customer?.phone && <span className="block text-xs" style={{ color: C.textMuted }}><bdi dir="ltr">{b.customer.phone}</bdi></span>}
                    {b.is_walk_in && <span className="block text-[11px]" style={{ color: C.purple }}>{t("Walk-in")}</span>}
                  </Td>
                  <Td><span className="block max-w-[220px] truncate text-xs" dir="auto">{b.services.map(s => localized(s)).join(" + ") || "—"}</span></Td>
                  <Td>
                    <span className="block whitespace-nowrap">{date(b.date)}</span>
                    <span className="flex items-center gap-1 text-xs font-mono" style={{ color: C.textMuted }}>
                      <bdi dir="ltr">{b.start_time}{b.end_time && `–${b.end_time}`}</bdi>
                      {b.place === "home" && <Home size={11} aria-label={t("At home")} />}
                    </span>
                  </Td>
                  <Td><span dir="auto">{salonLabel(b.stylist)}</span></Td>
                  <Td>
                    <span className="font-mono">{money(b.amount)}</span>
                    <span className="block text-xs" style={{ color: b.payment_status === "paid" ? C.green : C.textMuted }}>{codeLabel(b.payment_status)}</span>
                  </Td>
                  <Td><StatusBadge status={b.arrived && b.status === "confirmed" ? "arrived" : b.status} /></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}
