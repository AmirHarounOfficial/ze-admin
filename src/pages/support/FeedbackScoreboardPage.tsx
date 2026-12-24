// Customer feedback: ratings and their trend per vertical, star distribution, review volume, low-rating reasons
// (plain keyword groups over the comments, not sentiment analysis), providers with the most low ratings and the
// latest low ratings. Read-only; reviews are moderated on the Reviews page.
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MessageSquareReply, MessagesSquare, Star, ThumbsDown } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, StarRating, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { PeriodSwitch, RefreshButton } from "@/components/ui/Toolbar";
import { EmptyNote, Panel } from "@/components/service-modules/Panels";
import { contentApi } from "@/api/endpoints";
import { ago, date, localized, num } from "@/api/format";
import type { FeedbackInsights, FeedbackReason, ReviewSource, ServiceModulePeriod } from "@/api/types";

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

const REASON_LABELS: Record<FeedbackReason, string> = {
  delay: "Delay or slow service",
  no_show: "Cancelled or did not show up",
  behaviour: "Behaviour or attitude",
  quality: "Poor quality",
  wrong_order: "Wrong or missing items",
  cleanliness: "Cleanliness",
  price: "Price or refund",
};

const stars = (v: number | null | undefined) => (v === null || v === undefined ? "—" : v.toFixed(2));
const share = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");

export function FeedbackScoreboardPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<ServiceModulePeriod>("90d");
  const q = useQuery({ queryKey: ["content", "reviews", "insights", period], queryFn: () => contentApi.reviewInsights(period) });
  const d = q.data;

  const delta = d && d.ratings.average !== null && d.ratings.previous_average !== null ? d.ratings.average - d.ratings.previous_average : null;
  const prevLowShare = d && d.ratings.previous_count ? (d.ratings.previous_low ?? 0) / d.ratings.previous_count : null;
  const lowShare = d && d.ratings.count ? d.ratings.low / d.ratings.count : null;

  return (
    <div className="space-y-6">
      <div className="p-3.5 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-3"
        style={{ background: C.card, borderColor: C.border }}>
        <PeriodSwitch value={period} options={PERIODS} onChange={setPeriod} />
        <div className="flex items-center gap-2">
          <button onClick={() => navigate("/support/reviews")} className="text-xs font-semibold hover:underline" style={{ color: C.gold }}>{t("Open reviews")}</button>
          <RefreshButton busy={q.isFetching} onClick={() => q.refetch()} />
        </div>
      </div>

      {q.isPending ? <LoadingBlock label="Loading feedback…" height={130} /> : q.isError ? (
        <ErrorBlock error={q.error} onRetry={() => q.refetch()} />
      ) : d && (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <KPICard title="Average rating" value={d.ratings.average === null ? "—" : `${d.ratings.average.toFixed(2)} / 5`}
              sub={`${num(d.ratings.count)} ${t("ratings in period")}`}
              trend={delta === null ? null : `${delta >= 0 ? "+" : ""}${delta.toFixed(2)}`} trendUp={(delta ?? 0) >= 0} trendLabel="vs previous period"
              icon={<Star size={15} />} accent={C.orange} />
            <KPICard title="Low ratings" value={num(d.ratings.low)}
              sub={`${lowShare === null ? "—" : `${Math.round(lowShare * 100)}%`} ${t("of ratings are 2 stars or less")}`}
              trend={lowShare === null || prevLowShare === null ? null : `${lowShare - prevLowShare > 0 ? "+" : ""}${Math.round((lowShare - prevLowShare) * 100)} pt`}
              trendUp={lowShare === null || prevLowShare === null || lowShare <= prevLowShare} trendLabel="vs previous period"
              icon={<ThumbsDown size={15} />} accent={C.red} />
            <KPICard title="Written comments" value={share(d.ratings.commented, d.ratings.count)}
              sub={`${num(d.ratings.commented)} ${t("of")} ${num(d.ratings.count)} ${t("ratings have a comment")}`}
              icon={<MessagesSquare size={15} />} accent={C.blueMid} />
            <KPICard title="Reply rate" value={share(d.replies.replied, d.replies.reviews)}
              sub={`${num(d.replies.replied)} ${t("of")} ${num(d.replies.reviews)} ${t("food and salon reviews answered by the business")}`}
              icon={<MessageSquareReply size={15} />} accent={C.green} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2">
              <Panel title="Rating trend" subtitle={`${t("Average rating, ratings and low ratings")} ${t(d.bucket === "day" ? "per day" : d.bucket === "week" ? "per week" : "per month")}`}>
                {d.trend.length === 0 ? <EmptyNote label="No ratings in this period." /> : (
                  <ResponsiveContainer width="100%" height={260}>
                    <ComposedChart data={d.trend.map(p => ({ ...p, label: date(p.bucket) }))} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} />
                      <YAxis yAxisId="count" orientation="right" allowDecimals={false} tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} width={36} />
                      <YAxis yAxisId="avg" domain={[1, 5]} tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} width={30} />
                      <Tooltip contentStyle={{ background: C.card, borderColor: C.border, borderRadius: 12, fontSize: 12, color: C.textPrimary }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar yAxisId="count" dataKey="count" name={t("Ratings")} fill={C.border} radius={[4, 4, 0, 0]} />
                      <Bar yAxisId="count" dataKey="low" name={t("Low ratings")} fill={C.red} radius={[4, 4, 0, 0]} />
                      <Line yAxisId="avg" dataKey="average" name={t("Average rating")} stroke={C.gold} strokeWidth={2} dot={{ r: 3 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </Panel>
            </div>
            <Panel title="Star distribution" subtitle="Ratings in the period, rounded to whole stars">
              {[...d.distribution].reverse().map(s => (
                <div key={s.stars} className="flex items-center gap-2 py-1 text-xs">
                  <span className="w-10 font-mono" style={{ color: C.textPrimary }}>{s.stars} ★</span>
                  <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: C.bg }}>
                    <div className="h-full rounded-full" style={{ width: d.ratings.count ? `${(s.count / d.ratings.count) * 100}%` : 0, background: s.stars <= 2 ? C.red : s.stars === 3 ? C.orange : C.green }} />
                  </div>
                  <span className="w-16 text-end font-mono" style={{ color: C.textSecondary }}>{num(s.count)} · {share(s.count, d.ratings.count)}</span>
                </div>
              ))}
            </Panel>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <VerticalsPanel d={d} />
            <ReasonsPanel d={d} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <ProvidersPanel d={d} />
            <LowRatings from={d.period.from} />
          </div>
        </>
      )}
    </div>
  );
}

function VerticalsPanel({ d }: { d: FeedbackInsights }) {
  return (
    <Panel title="Ratings by vertical" subtitle="Average in the period against the previous period of the same length">
      <TableWrapper>
        <thead><tr><Th>{t("Vertical")}</Th><Th right>{t("Average")}</Th><Th right>{t("Previous")}</Th><Th right>{t("Ratings")}</Th><Th right>{t("Low")}</Th></tr></thead>
        <tbody>
          {d.sources.map(s => (
            <React.Fragment key={s.source}>
              <tr>
                <Td><span className="text-xs font-semibold">{t(SOURCE_LABELS[s.source])}</span></Td>
                <Td right mono>{stars(s.average)}</Td>
                <Td right mono><span style={{ color: s.average !== null && s.previous_average !== null ? (s.average >= s.previous_average ? C.green : C.red) : undefined }}>{stars(s.previous_average)}</span></Td>
                <Td right mono>{num(s.count)}</Td>
                <Td right mono><span style={{ color: s.low ? C.red : undefined }}>{num(s.low)}</span></Td>
              </tr>
              {s.source === "services" && d.services_by_module.map(m => (
                <tr key={`m-${m.module_id ?? "none"}`}>
                  <Td><span className="text-[11px] ps-3" dir="auto" style={{ color: C.textSecondary }}>↳ {m.name ? localized(m.name) : t("No module")}</span></Td>
                  <Td right mono>{stars(m.average)}</Td>
                  <Td right mono>—</Td>
                  <Td right mono>{num(m.count)}</Td>
                  <Td right mono>{num(m.low)}</Td>
                </tr>
              ))}
            </React.Fragment>
          ))}
        </tbody>
      </TableWrapper>
    </Panel>
  );
}

function ReasonsPanel({ d }: { d: FeedbackInsights }) {
  const r = d.reasons;
  const max = Math.max(...r.groups.map(g => g.count), 1);
  return (
    <Panel title="Low-rating reasons" subtitle="Keyword groups found in the comments of ratings of 2 stars or less (English and Arabic). A comment can match several groups.">
      {r.scanned === 0 ? <EmptyNote label="No low ratings in this period." /> : (
        <>
          {r.groups.map(g => (
            <div key={g.key} className="py-1.5" title={g.keywords.join(", ")}>
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: C.textPrimary }}>{t(REASON_LABELS[g.key])}</span>
                <span className="font-mono" style={{ color: C.textSecondary }}>{num(g.count)}</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden mt-1" style={{ background: C.bg }}>
                <div className="h-full rounded-full" style={{ width: `${(g.count / max) * 100}%`, background: C.red }} />
              </div>
            </div>
          ))}
          <div className="text-[11px] mt-2" style={{ color: C.textMuted }}>
            {num(r.scanned)} {t("low ratings")} · {num(r.no_comment)} {t("without a comment")} · {num(r.unmatched)} {t("comments matched no group")}
          </div>
        </>
      )}
    </Panel>
  );
}

function ProvidersPanel({ d }: { d: FeedbackInsights }) {
  const navigate = useNavigate();
  return (
    <Panel title="Providers with most low ratings" subtitle="Ratings of 2 stars or less in the period">
      <TableWrapper>
        <thead><tr><Th>{t("Provider")}</Th><Th right>{t("Low")}</Th><Th right>{t("Ratings")}</Th><Th right>{t("Average")}</Th><Th right>{t("Last low")}</Th></tr></thead>
        <tbody>
          {d.providers.length === 0 ? <EmptyRow cols={5} label="No provider received a low rating in this period." /> : d.providers.map(p => (
            <tr key={p.id} className="cursor-pointer hover:bg-slate-500/5" onClick={() => navigate(`/providers/registry/${p.id}`)}>
              <Td>
                <div className="text-xs font-semibold" dir="auto">{p.name ?? `#${p.id}`}</div>
                <div className="text-[11px]" style={{ color: C.textMuted }}>{p.sources.map(s => t(SOURCE_LABELS[s] ?? s)).join(" · ")}</div>
              </Td>
              <Td right mono><span style={{ color: C.red }}>{num(p.low)}</span> <span style={{ color: C.textMuted }}>({p.low_share ?? 0}%)</span></Td>
              <Td right mono>{num(p.count)}</Td>
              <Td right mono>{stars(p.average)}</Td>
              <Td right><span className="text-xs">{ago(p.last_low_at)}</span></Td>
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
    queryFn: () => contentApi.reviews({ max_rating: 2, per_page: 10, from: from ? from.slice(0, 10) : undefined }),
  });
  return (
    <Panel title="Latest low ratings" subtitle="2 stars or less, newest first"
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
                  {r.customer && (
                    <button className="hover:underline" dir="auto" onClick={() => navigate(`/customers/${r.customer!.id}`)}>{r.customer.name ?? `#${r.customer.id}`}</button>
                  )}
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
