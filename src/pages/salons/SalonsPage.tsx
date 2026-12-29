// Beauty salons and freelancers: registry, appointments, services, team, categories and offers.
import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CalendarClock, Scissors, Sparkles, Star, Users2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, ModuleTag, SearchBar, SkeletonRow, Stat, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { ExportButton } from "@/components/ui/ExportButton";
import { StatusPipeline } from "@/components/service-modules/Panels";
import { Thumb } from "@/components/catalogue/shared";
import { SalonBookingsTable } from "@/components/salons/SalonBookingsTable";
import { SalonCategories } from "@/components/salons/SalonCategories";
import { SalonOffers } from "@/components/salons/SalonOffers";
import { SalonServicesTable } from "@/components/salons/SalonServicesTable";
import { SalonStylistsTable } from "@/components/salons/SalonStylistsTable";
import { Rating, SALONS_KEY, SALONS_URL, salonLabel } from "@/components/salons/shared";
import { salonsApi } from "@/api/endpoints";
import { salonsCsv } from "@/api/exports";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { money, num } from "@/api/format";
import type { SalonStatus, SalonType } from "@/api/types";

const TABS = ["salons", "bookings", "services", "team", "categories", "offers", "pipeline"] as const;
type Tab = (typeof TABS)[number];

export function SalonsPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const stats = useQuery({ queryKey: [SALONS_KEY, "stats"], queryFn: salonsApi.stats });
  const s = stats.data;
  const seesCategories = can("dashboard.catalogue.view");
  const wanted = TABS.find(x => x === params.get("tab")) ?? "salons";
  const tab: Tab = wanted === "categories" && !seesCategories ? "salons" : wanted;

  return (
    <div className="space-y-6">
      {stats.isPending ? <LoadingBlock label="Loading metrics…" height={130} /> : stats.isError ? <ErrorBlock error={stats.error} onRetry={() => stats.refetch()} /> : s && (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <KPICard title={t("Salons and freelancers")} value={num(s.salons.total)} sub={`${num(s.salons.active)} ${t("active")} · ${num(s.salons.freelancers)} ${t("freelancers")}`} icon={<Scissors size={15} />} accent={C.gold} />
            <KPICard title={t("Upcoming appointments")} value={num(s.bookings.upcoming)} sub={`${num(s.bookings.today)} ${t("today")}`} icon={<CalendarClock size={15} />} accent={C.green} />
            <KPICard title={t("Team")} value={num(s.stylists)} sub={`${num(s.services)} ${t("services")} · ${num(s.branches)} ${t("branches")}`} icon={<Users2 size={15} />} accent={C.blueMid} />
            <KPICard title={t("Average rating")} value={s.rating.average === null ? "—" : s.rating.average.toFixed(2)} sub={`${num(s.rating.count)} ${t("reviews")}`} icon={<Star size={15} />} accent={C.orange} />
          </div>
          <div className="grid grid-cols-2 xl:grid-cols-5 gap-3.5">
            <Stat label={t("Appointments (all time)")} value={num(s.bookings.total)} />
            <Stat label={t("Completed value")} value={money(s.bookings.gmv, s.currency)} />
            <Stat label={t("Open appointments past their date")} value={num(s.bookings.overdue_open)} color={s.bookings.overdue_open > 0 ? C.orange : undefined} />
            <Stat label={t("Turned off or paused")} value={num(s.salons.inactive + s.salons.paused)} />
            <Stat label={t("Walk-ins waiting now")} value={num(s.queue_now)} />
          </div>
        </>
      )}

      <CountTabs value={tab} onChange={v => setParams(v === "salons" ? {} : { tab: v }, { replace: true })} tabs={[
        { key: "salons", label: "Salons", count: s?.salons.total ?? null },
        { key: "bookings", label: "Appointments", count: s?.bookings.total ?? null },
        { key: "services", label: "Services" }, { key: "team", label: "Team" },
        ...(seesCategories ? [{ key: "categories" as const, label: "Categories" }] : []),
        { key: "offers", label: "Offers" }, { key: "pipeline", label: "Pipeline" },
      ]} />

      {tab === "salons" && <SalonsList />}
      {tab === "bookings" && <SalonBookingsTable salons={s?.options} />}
      {tab === "services" && <SalonServicesTable salons={s?.options} />}
      {tab === "team" && <SalonStylistsTable salons={s?.options} />}
      {tab === "categories" && <SalonCategories />}
      {tab === "offers" && <SalonOffers salons={(s?.options ?? []).filter(x => x.type === "salon")} />}
      {tab === "pipeline" && s && (
        <StatusPipeline title="Appointment pipeline" subtitle="All appointments, by current status" pipeline={s.pipeline}
          totals={{ active: s.bookings.open, completed: s.bookings.completed, cancelled: s.bookings.cancelled }} cancellationRate={s.bookings.cancellation_rate} emptyLabel="No appointments yet." />
      )}
    </div>
  );
}

function SalonsList() {
  const navigate = useNavigate();
  const [type, setType] = useState<SalonType | "all">("all");
  const [status, setStatus] = useState<SalonStatus | "all">("all");
  const [sort, setSort] = useState<"newest" | "name" | "bookings" | "rating">("newest");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const params = { type: type === "all" ? undefined : type, status: status === "all" ? undefined : status, sort, search: debounced.trim() || undefined, page, per_page: 20 };
  const list = useQuery({ queryKey: [SALONS_KEY, "list", params], queryFn: () => salonsApi.list(params), placeholderData: keepPreviousData });
  const cols = 7;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <FilterSelect label="Type" value={type} onChange={v => { setType(v); setPage(1); }}
          options={[{ value: "all", label: "Salons and freelancers" }, { value: "salon", label: "Salons" }, { value: "freelance", label: "Freelancers" }]} />
        <FilterSelect label="Status" value={status} onChange={v => { setStatus(v); setPage(1); }} options={[
          { value: "all", label: "All statuses" }, { value: "active", label: "Active" }, { value: "paused", label: "Bookings paused" }, { value: "inactive", label: "Turned off" }, { value: "removed", label: "Removed" },
        ]} />
        <FilterSelect label="Sort" value={sort} onChange={v => { setSort(v); setPage(1); }}
          options={[{ value: "newest", label: "Newest first" }, { value: "name", label: "Name" }, { value: "bookings", label: "Most appointments" }, { value: "rating", label: "Best rated" }]} />
        <SearchBar placeholder={t("Search by name, city, phone or provider…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <ExportButton sheet={salonsCsv} load={paging => salonsApi.list({ ...params, ...paging })} />
        <RefreshButton busy={list.isFetching} onClick={() => list.refetch()} />
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>{t("Salon")}</Th><Th>{t("Provider")}</Th><Th>{t("City")}</Th><Th>{t("Team / services")}</Th><Th>{t("Appointments")}</Th><Th>{t("Rating")}</Th><Th>{t("Status")}</Th></tr></thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? [1, 2, 3, 4].map(i => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No salons match these filters." />
              : list.data.data.map(s => (
                <tr key={s.id} onClick={() => navigate(`${SALONS_URL}/${s.id}`)} className="hover:bg-slate-500/5 transition-colors cursor-pointer">
                  <Td>
                    <div className="flex items-center gap-2">
                      <Thumb url={s.image_url} className="w-8 h-8 rounded-lg" />
                      <div className="min-w-0">
                        <span className="flex items-center gap-1.5 font-medium"><bdi className="max-w-[220px] truncate">{salonLabel(s)}</bdi>{s.is_featured && <Sparkles size={12} color={C.gold} aria-label={t("Featured")} />}</span>
                        <span className="block text-xs" style={{ color: C.textMuted }}>{s.type === "freelance" ? t("Freelancer") : `${num(s.branches_count)} ${t("branches")}`}</span>
                      </div>
                      {s.is_premium && <ModuleTag label={t("Premium")} />}
                    </div>
                  </Td>
                  <Td><span dir="auto">{s.provider.name ?? `#${s.provider.id}`}</span></Td>
                  <Td><span className="text-xs" style={{ color: C.textSecondary }} dir="auto">{[s.area, s.city].filter(Boolean).join(", ") || "—"}</span></Td>
                  <Td mono>{num(s.stylists_count)} / {num(s.services_count)}</Td>
                  <Td>
                    <span className="font-mono">{num(s.bookings.total)}</span>
                    <span className="block text-xs" style={{ color: C.textMuted }}>{money(s.bookings.gmv, "EGP", true)} · {num(s.bookings.open)} {t("open")}</span>
                  </Td>
                  <Td><Rating rating={s.rating} /></Td>
                  <Td><StatusBadge status={s.status} /></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}
