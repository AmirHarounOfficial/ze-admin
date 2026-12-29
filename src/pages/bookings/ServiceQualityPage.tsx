// Service quality over a period: customer ratings (every review source) with their trend, booking outcomes
// per vertical (completion / cancellation / no-show), food delivery timeliness, ratings by service category,
// providers needing attention and the latest low ratings. Read-only; reviews are moderated on the Reviews page.
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Ban, Clock, Star, ThumbsDown } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, StarRating, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs, PeriodSwitch, RefreshButton } from "@/components/ui/Toolbar";
import { EmptyNote, Panel } from "@/components/service-modules/Panels";
import { bookingsApi, contentApi, foodDeliveryApi } from "@/api/endpoints";
import { ago, date, duration, localized, num, verticalLabel } from "@/api/format";
import type { QualityProvider, ReviewSource, ServiceModulePeriod, ServiceQuality } from "@/api/types";
import { opsVerticalColor, opsVerticalLabel } from "@/components/operations/ops";

const PERIODS: { key: ServiceModulePeriod; label: string }[] = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "365d", label: "12 Months" },
  { key: "all", label: "All time" },
];

const SOURCE_LABELS: Record<ReviewSource, string> = {
  services: "Services",
  food: "Food Delivery",
  property: "Property Rentals",
  salons: "Beauty Salons",
};

type Tab = "Verticals" | "Providers" | "Categories" | "Low ratings";

const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${v}%`);
const stars = (v: number | null | undefined) => (v === null || v === undefined ? "—" : v.toFixed(2));

export function ServiceQualityPage() {
  const [period, setPeriod] = useState<ServiceModulePeriod>("365d");
  const [tab, setTab] = useState<Tab>("Verticals");
  const q = useQuery({ queryKey: ["bookings", "quality", period], queryFn: () => bookingsApi.quality(period) });
  // Delivery timeliness comes from the food delivery dashboard endpoint (same period).
  const food = useQuery({ queryKey: ["food-delivery", "stats", period], queryFn: () => foodDeliveryApi.stats(period) });
  const d = q.data;

  const closed = (d?.verticals ?? []).reduce((a, v) => a + v.completed + v.cancelled + v.no_show, 0);
  const cancelled = (d?.verticals ?? []).reduce((a, v) => a + v.cancelled, 0);
  const noShow = (d?.verticals ?? []).reduce((a, v) => a + v.no_show, 0);
  const ratingTrend = d && d.ratings.previous_average !== null && d.ratings.average !== null
    ? { trend: `${(d.ratings.average - d.ratings.previous_average >= 0 ? "+" : "")}${(d.ratings.average - d.ratings.previous_average).toFixed(2)}`, trendUp: d.ratings.average >= d.ratings.previous_average }
    : { trend: null, trendUp: true };

  return (
    <div className="space-y-6">
      <div className="p-3.5 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-3"
        style={{ background: C.card, borderColor: C.border }}>
        <PeriodSwitch value={period} options={PERIODS} onChange={setPeriod} />
        <RefreshButton busy={q.isFetching} onClick={() => { q.refetch(); food.refetch(); }} />
      </div>

      {q.isPending ? <LoadingBlock label="Loading metrics…" height={130} /> : q.isError ? (
        <ErrorBlock error={q.error} onRetry={() => q.refetch()} />
      ) : d && (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <KPICard title={t("Average rating")} value={d.ratings.average === null ? "—" : `${d.ratings.average.toFixed(2)} / 5`}
              sub={`${num(d.ratings.count)} ${t("ratings in period")}`} {...ratingTrend} trendLabel={t("vs previous period")}
              icon={<Star size={15} />} accent={C.orange} />
            <KPICard title={t("Low ratings")} value={num(d.ratings.low)}
              sub={d.ratings.count ? `${Math.round((d.ratings.low / d.ratings.count) * 100)}% ${t("of ratings are 2 stars or less")}` : t("2 stars or less")}
              icon={<ThumbsDown size={15} />} accent={C.red} />
            <KPICard title={t("Cancellation Rate")} value={closed ? `${((cancelled / closed) * 100).toFixed(1)}%` : "—"}
              sub={`${num(cancelled)} ${t("cancelled")} · ${num(noShow)} ${t("no-shows")} · ${num(closed)} ${t("closed bookings")}`}
              icon={<Ban size={15} />} accent={C.purple} />
            <KPICard title={t("Food on-time rate")} value={food.data?.timings.on_time_rate == null ? "—" : `${food.data.timings.on_time_rate}%`}
              sub={food.data ? `${t("Avg delivery time")} ${duration(food.data.timings.delivery_minutes)}` : t("Delivered within the promised time")}
              icon={<Clock size={15} />} accent={C.green} />
          </div>

          <CountTabs value={tab} onChange={setTab} tabs={[
            { key: "Verticals", label: "Verticals" },
            { key: "Providers", label: "Providers", count: d.providers.lowest_rated.length + d.providers.most_cancelled.length || null },
            { key: "Categories", label: "Categories", count: d.categories.length || null },
            { key: "Low ratings", label: "Low ratings", count: d.ratings.low || null },
          ]} />

          {tab === "Verticals" && <VerticalsTab d={d} />}
          {tab === "Providers" && <ProvidersTab d={d} />}
          {tab === "Categories" && <CategoriesTab d={d} />}
          {tab === "Low ratings" && <LowRatings from={d.period.from} />}
        </>
      )}
    </div>
  );
}

function VerticalsTab({ d }: { d: ServiceQuality }) {
  const bucketLabel = d.ratings.bucket === "day" ? "per day" : d.ratings.bucket === "week" ? "per week" : "per month";
  return (
    <div className="space-y-4">
      <Panel title="Booking outcomes by vertical" subtitle="Bookings created in the period. Rates use closed bookings (completed, cancelled, no-show).">
        <TableWrapper>
          <thead><tr>
            <Th>{t("Vertical")}</Th><Th right>{t("Bookings")}</Th><Th right>{t("Open")}</Th><Th right>{t("Completion")}</Th>
            <Th right>{t("Cancellation Rate")}</Th><Th right>{t("No-show rate")}</Th><Th right>{t("Rating")}</Th>
          </tr></thead>
          <tbody>
            {d.verticals.length === 0 ? <EmptyRow cols={7} label="No bookings in this period." /> : d.verticals.map(v => (
              <tr key={v.key}>
                <Td><span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: opsVerticalColor(v.key) }} />{opsVerticalLabel(v.key)}</span></Td>
                <Td right mono>{num(v.bookings)}</Td>
                <Td right mono>{num(v.open)}</Td>
                <Td right mono>{pct(v.completion_rate)}</Td>
                <Td right mono><span style={{ color: (v.cancellation_rate ?? 0) >= 20 ? C.red : undefined }}>{pct(v.cancellation_rate)}</span> <span style={{ color: C.textMuted }}>({num(v.cancelled)})</span></Td>
                <Td right mono>{v.key === "restaurant" || v.key === "salon" || v.key === "property" ? `${pct(v.no_show_rate)} (${num(v.no_show)})` : "—"}</Td>
                <Td right mono>{v.rating.count ? `${stars(v.rating.average)} (${num(v.rating.count)})` : "—"}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrapper>
        <div className="text-[11px] mt-2" style={{ color: C.textMuted }}>{t("No-shows are recorded only for restaurant reservations and property stays.")}</div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          <Panel title="Rating trend" subtitle={`${t("Average rating and number of ratings")} ${t(bucketLabel)}`}>
            {d.ratings.trend.length === 0 ? <EmptyNote label="No ratings in this period." /> : (
              <ResponsiveContainer width="100%" height={260}>
                <ComposedChart data={d.ratings.trend.map(p => ({ ...p, label: date(p.bucket) }))} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="count" orientation="right" tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} width={36} allowDecimals={false} />
                  <YAxis yAxisId="avg" domain={[1, 5]} tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} width={30} />
                  <Tooltip contentStyle={{ background: C.card, borderColor: C.border, borderRadius: 12, fontSize: 12, color: C.textPrimary }} />
                  <Bar yAxisId="count" dataKey="count" name={t("Ratings")} fill={C.border} radius={[4, 4, 0, 0]} />
                  <Line yAxisId="avg" dataKey="average" name={t("Average rating")} stroke={C.gold} strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </Panel>
        </div>
        <Panel title="Ratings by source" subtitle="Same ratings as the Reviews page">
          {d.ratings.by_source.map(s => (
            <div key={s.source} className="flex items-center justify-between py-2 border-b last:border-b-0 text-xs" style={{ borderColor: C.border }}>
              <div>
                <div className="font-semibold" style={{ color: C.textPrimary }}>{t(SOURCE_LABELS[s.source])}</div>
                <div className="text-[11px]" style={{ color: C.textMuted }}>
                  {num(s.count)} {t("ratings")} · {num(s.low)} {t("low")}
                  {s.previous_average !== null && ` · ${t("previous")} ${stars(s.previous_average)}`}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {s.average !== null && <StarRating rating={Math.round(s.average)} />}
                <span className="font-mono" style={{ color: C.textPrimary }}>{stars(s.average)}</span>
              </div>
            </div>
          ))}
        </Panel>
      </div>
    </div>
  );
}

function ProvidersTab({ d }: { d: ServiceQuality }) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <Panel title="Lowest rated providers" subtitle={`${t("Average rating in the period, at least")} ${d.thresholds.min_reviews} ${t("ratings")}`}>
        <ProviderTable rows={d.providers.lowest_rated} empty="No provider has enough ratings in this period." />
      </Panel>
      <Panel title="Highest cancellation rate" subtitle={`${t("Cancelled or no-show over closed bookings, at least")} ${d.thresholds.min_bookings} ${t("closed bookings")}`}>
        <ProviderTable rows={d.providers.most_cancelled} empty="No provider has cancellations in this period." />
      </Panel>
    </div>
  );
}

function ProviderTable({ rows, empty }: { rows: QualityProvider[]; empty: string }) {
  const navigate = useNavigate();
  return (
    <TableWrapper>
      <thead><tr><Th>{t("Provider")}</Th><Th right>{t("Rating")}</Th><Th right>{t("Closed")}</Th><Th right>{t("Cancellation Rate")}</Th></tr></thead>
      <tbody>
        {rows.length === 0 ? <EmptyRow cols={4} label={empty} /> : rows.map(p => (
          <tr key={p.id} className="cursor-pointer hover:bg-slate-500/5" onClick={() => navigate(`/providers/registry/${p.id}`)}>
            <Td>
              <div className="text-xs font-semibold" dir="auto">{p.name ?? `#${p.id}`}</div>
              <div className="text-[11px]" style={{ color: C.textMuted }}>{p.verticals.map(v => verticalLabel(v)).join(" · ") || "—"}</div>
            </Td>
            <Td right mono>{p.rating.count ? <>{stars(p.rating.average)} <span style={{ color: C.textMuted }}>({num(p.rating.count)}, {num(p.rating.low)} {t("low")})</span></> : "—"}</Td>
            <Td right mono>{num(p.closed)}</Td>
            <Td right mono><span style={{ color: (p.cancellation_rate ?? 0) >= 20 ? C.red : undefined }}>{pct(p.cancellation_rate)}</span></Td>
          </tr>
        ))}
      </tbody>
    </TableWrapper>
  );
}

function CategoriesTab({ d }: { d: ServiceQuality }) {
  return (
    <Panel title="Ratings by service category" subtitle="Home, car and roadside service ratings, lowest average first">
      <TableWrapper>
        <thead><tr><Th>{t("Category")}</Th><Th>{t("Vertical")}</Th><Th right>{t("Average rating")}</Th><Th right>{t("Ratings")}</Th><Th right>{t("Low ratings")}</Th></tr></thead>
        <tbody>
          {d.categories.length === 0 ? <EmptyRow cols={5} label="No ratings in this period." /> : d.categories.map(c => (
            <tr key={`${c.id}-${c.vertical}`}>
              <Td><span dir="auto">{localized(c.name)}</span></Td>
              <Td>{opsVerticalLabel(c.vertical)}</Td>
              <Td right mono>{stars(c.average)}</Td>
              <Td right mono>{num(c.count)}</Td>
              <Td right mono><span style={{ color: c.low ? C.red : undefined }}>{num(c.low)}</span></Td>
            </tr>
          ))}
        </tbody>
      </TableWrapper>
    </Panel>
  );
}

/** Latest ratings of 2 stars or less in the period, from the reviews list endpoint. */
function LowRatings({ from }: { from: string | null }) {
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: ["content", "reviews", "low", from],
    queryFn: () => contentApi.reviews({ max_rating: 2, per_page: 20, from: from ? from.slice(0, 10) : undefined }),
  });
  return (
    <Panel title="Latest low ratings" subtitle="2 stars or less, newest first. Moderate them on the Reviews page."
      actions={<button onClick={() => navigate("/support/reviews")} className="text-xs font-semibold hover:underline" style={{ color: C.gold }}>{t("Open reviews")}</button>}>
      {q.isPending ? <LoadingBlock height={100} /> : q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : (
        q.data.data.length === 0 ? <EmptyNote label="No low ratings in this period." /> : (
          <div>
            {q.data.data.map(r => (
              <div key={`${r.source}-${r.id}`} className="py-2.5 border-b last:border-b-0" style={{ borderColor: C.border }}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <StarRating rating={Math.round(r.rating)} />
                    <span className="text-xs font-semibold truncate" dir="auto" style={{ color: C.textPrimary }}>{r.target_name ?? "—"}</span>
                    <span className="text-[11px]" style={{ color: C.textMuted }}>{t(SOURCE_LABELS[r.source])}</span>
                  </div>
                  <span className="text-[11px] shrink-0" style={{ color: C.textMuted }}>{ago(r.created_at)}</span>
                </div>
                {r.comment && <div className="text-xs mt-1" dir="auto" style={{ color: C.textSecondary }}>{r.comment}</div>}
                <div className="text-[11px] mt-1 flex gap-3" style={{ color: C.textMuted }}>
                  {r.customer?.name && <span dir="auto">{r.customer.name}</span>}
                  {r.provider?.name && <span dir="auto">{t("Provider")}: {r.provider.name}</span>}
                  {r.booking && (
                    <button className="hover:underline" style={{ color: C.gold }} onClick={() => navigate(`/bookings/${r.booking!.vertical}/${r.booking!.id}`)}>
                      {t("Open booking")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </Panel>
  );
}
