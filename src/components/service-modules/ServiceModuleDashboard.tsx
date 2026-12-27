// Operations view of one service module (Home Services, Car Services): KPIs for the
// period, status pipeline, top categories / services / providers, and the module's bookings.
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, DollarSign, ShoppingBag, Star } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, Stat } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs, PeriodSwitch, RefreshButton } from "@/components/ui/Toolbar";
import { serviceModulesApi } from "@/api/endpoints";
import { localized, money, num, trendOf } from "@/api/format";
import type { ServiceModuleKey, ServiceModulePeriod, ServiceModuleStats } from "@/api/types";
import { ServiceBookingsTable } from "./ServiceBookingsTable";
import { EmptyNote, Panel, RankRow, StatusPipeline } from "./Panels";

const PERIODS: { key: ServiceModulePeriod; label: string }[] = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "365d", label: "12 Months" },
  { key: "all", label: "All time" },
];

type Tab = "Bookings" | "Pipeline" | "Top performers";

export function ServiceModuleDashboard({ module, bookingPath }: {
  module: ServiceModuleKey;
  /** Detail route for one booking, e.g. id => `/operations/home-services/bookings/${id}`. */
  bookingPath: (id: number) => string;
}) {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<ServiceModulePeriod>("90d");
  const [tab, setTab] = useState<Tab>("Bookings");
  const stats = useQuery({ queryKey: ["service-module", module, "stats", period], queryFn: () => serviceModulesApi.stats(module, period) });
  const s = stats.data;
  const trendLabel = "vs previous period";
  const isCar = module === "car";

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
            <KPICard title={t("Bookings")} value={num(s.totals.bookings.value)} sub={t("Created in period")}
              {...trendOf(s.totals.bookings)} trendLabel={trendLabel} icon={<ShoppingBag size={15} />} accent={C.blueMid} />
            <KPICard title={t("Gross GMV")} value={money(s.totals.gmv.value, s.currency, true)} sub={t("Completed bookings in period")}
              {...trendOf(s.totals.gmv)} trendLabel={trendLabel} icon={<DollarSign size={15} />} accent={C.green} />
            <KPICard title={t("Completion Rate")} value={s.totals.completion_rate === null ? "—" : `${s.totals.completion_rate}%`}
              sub={`${num(s.totals.completed)} ${t("completed")} · ${num(s.totals.cancelled)} ${t("cancelled")}`}
              icon={<CheckCircle2 size={15} />} accent={C.purple} />
            <KPICard title={t("Average rating")} value={s.totals.rating.average === null ? "—" : s.totals.rating.average.toFixed(2)}
              sub={`${num(s.totals.rating.count)} ${t("ratings in period")}`} icon={<Star size={15} />} accent={C.orange} />
          </div>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <Stat label={t("Open now")} value={num(s.totals.open_now)} color={C.blueMid} />
            <Stat label={t("Providers with bookings in period")} value={num(s.totals.active_providers)} />
            <Stat label={t("Services listed")} value={`${num(s.catalogue.services_active)} / ${num(s.catalogue.services_total)}`} />
            <Stat label={t("Providers listing services")} value={`${num(s.catalogue.providers_listing)} · ${num(s.catalogue.categories)} ${t("categories")}`} />
          </div>
        </>
      )}

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Bookings", label: "Bookings" },
        { key: "Pipeline", label: "Pipeline" },
        { key: "Top performers", label: "Top performers" },
      ]} />

      {tab === "Bookings" && (
        <ServiceBookingsTable
          queryKey={["service-module", module, "bookings"]}
          fetch={params => serviceModulesApi.bookings(module, params)}
          statuses={s?.pipeline.map(p => p.status)}
          showCar={isCar}
          onOpen={b => navigate(bookingPath(b.id))}
        />
      )}
      {tab === "Pipeline" && s && (
        <StatusPipeline subtitle="Bookings created in the selected period, by current status" pipeline={s.pipeline}
          totals={s.totals} cancellationRate={s.totals.cancellation_rate} />
      )}
      {tab === "Top performers" && s && <TopPerformers stats={s} />}
    </div>
  );
}

function TopPerformers({ stats }: { stats: ServiceModuleStats }) {
  const navigate = useNavigate();
  const maxOf = (rows: { bookings: number }[]) => Math.max(1, ...rows.map(r => r.bookings));
  const cur = stats.currency;
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <Panel title="Top categories" subtitle="By bookings in the selected period">
        {stats.top_categories.length === 0 ? <EmptyNote /> : stats.top_categories.map(c => (
          <RankRow key={c.id} label={localized(c.name) === "—" ? `#${c.id}` : localized(c.name)} max={maxOf(stats.top_categories)} currency={cur} {...c} />
        ))}
      </Panel>
      <Panel title="Top services" subtitle="By bookings in the selected period">
        {stats.top_services.length === 0 ? <EmptyNote /> : stats.top_services.map(sv => (
          <RankRow key={sv.id} label={localized(sv.title)} max={maxOf(stats.top_services)} currency={cur} {...sv}
            extra={sv.rating !== null ? (
              <span className="flex items-center gap-1 text-[11px]" style={{ color: C.textSecondary }}>
                <Star size={11} fill={C.orange} color={C.orange} />{sv.rating.toFixed(1)} ({sv.ratings_count})
              </span>
            ) : undefined} />
        ))}
      </Panel>
      <Panel title="Top providers" subtitle="By bookings in the selected period">
        {stats.top_providers.length === 0 ? <EmptyNote /> : stats.top_providers.map(p => (
          <div key={p.id} className="cursor-pointer hover:bg-slate-500/5 rounded-lg px-1" onClick={() => navigate(`/providers/registry/${p.id}`)}>
            <RankRow label={p.name ?? `#${p.id}`} sub={t(roleLabel(p.role))} max={maxOf(stats.top_providers)} currency={cur} {...p} />
          </div>
        ))}
      </Panel>
      {stats.vehicles && (
        <Panel title="Customer vehicles" subtitle="Cars attached to bookings in the selected period">
          <div className="grid grid-cols-2 gap-2 mb-3 text-center">
            <div className="rounded-lg py-2" style={{ background: C.bg }}>
              <div className="text-base font-bold" style={{ color: C.textPrimary }}>{num(stats.vehicles.bookings_with_car)}</div>
              <div className="text-[10px] uppercase tracking-wide" style={{ color: C.textMuted }}>{t("Bookings with a car")}</div>
            </div>
            <div className="rounded-lg py-2" style={{ background: C.bg }}>
              <div className="text-base font-bold" style={{ color: C.textPrimary }}>{num(stats.vehicles.cars_serviced)}</div>
              <div className="text-[10px] uppercase tracking-wide" style={{ color: C.textMuted }}>{t("Cars serviced")}</div>
            </div>
          </div>
          {stats.vehicles.top_brands.length === 0 ? <EmptyNote /> : stats.vehicles.top_brands.map(b => (
            <div key={b.brand} className="flex items-center justify-between py-1.5 text-xs border-b last:border-b-0" style={{ borderColor: C.border }}>
              <span style={{ color: C.textPrimary }} dir="auto">{b.brand}</span>
              <span className="font-mono" style={{ color: C.textSecondary }}>{num(b.bookings)}</span>
            </div>
          ))}
        </Panel>
      )}
    </div>
  );
}

function roleLabel(role: string): string {
  return { company: "Company", freelance: "Freelancer", handyman: "Handyman", provider: "Provider" }[role] ?? (role || "Provider");
}
