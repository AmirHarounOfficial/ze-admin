import React, { useRef, useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, MessageSquareReply, Star, Trash2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { Stat, SearchBar } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect } from "@/components/ui/Toolbar";
import { ActionChip, DecisionCopy, useDecision } from "@/components/ui/DecisionDialog";
import { contentApi, type ReviewListParams } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { dateTime, num } from "@/api/format";
import type { Review, ReviewSource } from "@/api/types";

const SOURCE_LABELS: Record<ReviewSource, string> = {
  services: "Services",
  food: "Food Delivery",
  property: "Property Rentals",
  salons: "Beauty Salons",
};

type Rating = "all" | "low" | "high";
type Action = "delete" | "hide" | "show";

const COPY: Record<Action, DecisionCopy> = {
  delete: {
    title: "Delete review", confirm: "Delete review", done: "Review deleted.", danger: true,
    description: "The review disappears from the app and stops counting in the rating. A copy is kept in the audit log.",
    reason: { label: "Reason", placeholder: "e.g. Abusive language, or posted on the wrong booking" },
  },
  hide: {
    title: "Hide review", confirm: "Hide review", done: "Review hidden.", danger: true,
    description: "The review is hidden in the app and stops counting in the salon's and stylist's rating. You can show it again later.",
    reason: { label: "Reason", placeholder: "e.g. Contains a phone number" },
  },
  show: {
    title: "Show review again", confirm: "Show review", done: "Review is visible again.",
    description: "The review appears in the app again and counts in the rating.",
  },
};

export function ReviewsPage() {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const canModerate = can("dashboard.content.reviews.manage");
  const [source, setSource] = useState<ReviewSource | "all">("all");
  const [rating, setRating] = useState<Rating>("all");
  const [withComment, setWithComment] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const stats = useQuery({ queryKey: ["content", "review-stats"], queryFn: contentApi.reviewStats });
  const params: ReviewListParams = {
    source: source === "all" ? undefined : source,
    max_rating: rating === "low" ? 2 : undefined,
    min_rating: rating === "high" ? 4 : undefined,
    with_comment: withComment || undefined,
    search: debounced.trim() || undefined,
    page, per_page: 20,
  };
  const list = useQuery({ queryKey: ["content", "reviews", params], queryFn: () => contentApi.reviews(params), placeholderData: keepPreviousData });

  // Review IDs repeat across sources, so the row being acted on is kept here.
  const target = useRef<Review | null>(null);
  const decision = useDecision<Action>({
    copy: COPY,
    run: (id, action, input) => {
      const r = target.current!;
      return action === "delete" ? contentApi.deleteReview(r.source, id, input.reason!) : contentApi.setReviewVisibility(id, action, input.reason);
    },
    invalidate: [["content", "reviews"], ["content", "review-stats"]],
    onDone: showToast,
  });
  const act = (r: Review, action: Action) => {
    target.current = r;
    decision.start(r.id, action, `${r.customer?.name ?? t("Customer")} · ${r.rating}★`);
  };

  const s = stats.data;
  const delta = s && s.average_30d !== null && s.average_prev_30d !== null ? s.average_30d - s.average_prev_30d : null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={t("Average rating (all time)")} value={s?.average != null ? `${s.average.toFixed(2)} ★` : "—"} color={C.orange} />
        <Stat label={t("Average rating (30 days)")}
          value={s?.average_30d != null ? `${s.average_30d.toFixed(2)} ★${delta !== null ? ` (${delta >= 0 ? "+" : ""}${delta.toFixed(2)})` : ""}` : "—"}
          color={delta !== null && delta < 0 ? C.red : C.green} />
        <Stat label={t("Reviews in the last 30 days")} value={s ? num(s.count_30d) : "—"} />
        <Stat label={t("1–2 star reviews (30 days)")} value={s ? num(s.low_30d) : "—"} color={C.red} />
      </div>

      {s && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {s.by_source.map(b => {
            const max = Math.max(1, ...Object.values(b.distribution));
            return (
              <button key={b.key} onClick={() => { setSource(b.key); setPage(1); }}
                className="text-start rounded-xl border p-4 transition-colors"
                style={{ background: C.card, borderColor: source === b.key ? C.gold : C.border }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold" style={{ color: C.textSecondary }}>{t(SOURCE_LABELS[b.key])}</span>
                  <span className="text-sm font-bold" style={{ color: C.textPrimary }}>{b.average != null ? `${b.average.toFixed(2)} ★` : "—"}</span>
                </div>
                <div className="text-[11px] mb-2" style={{ color: C.textMuted }}>{num(b.count)} {t("reviews")}</div>
                {[5, 4, 3, 2, 1].map(star => (
                  <div key={star} className="flex items-center gap-1.5 text-[10px]" style={{ color: C.textMuted }}>
                    <span className="w-2">{star}</span>
                    <div className="flex-1 h-1.5 rounded-full" style={{ background: C.bg }}>
                      <div className="h-1.5 rounded-full" style={{ width: `${(b.distribution[star] / max) * 100}%`, background: star <= 2 ? C.red : C.orange }} />
                    </div>
                    <span className="w-8 text-end">{num(b.distribution[star])}</span>
                  </div>
                ))}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={source} onChange={v => { setSource(v); setPage(1); }} tabs={[
          { key: "all", label: "All" }, { key: "services", label: SOURCE_LABELS.services }, { key: "food", label: SOURCE_LABELS.food },
          { key: "property", label: SOURCE_LABELS.property }, { key: "salons", label: SOURCE_LABELS.salons },
        ]} />
        <FilterSelect label="Rating" value={rating} onChange={v => { setRating(v); setPage(1); }} options={[
          { value: "all", label: "Any rating" }, { value: "low", label: "1–2 stars" }, { value: "high", label: "4–5 stars" },
        ]} />
        <label className="flex items-center gap-1.5 text-xs" style={{ color: C.textSecondary }}>
          <input type="checkbox" checked={withComment} onChange={e => { setWithComment(e.target.checked); setPage(1); }} />
          {t("With a comment")}
        </label>
        <SearchBar placeholder={t("Search comment, customer, provider…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} />
        : list.isPending ? <LoadingBlock height={240} />
        : list.data.data.length === 0 ? <div className="text-center text-sm py-10 rounded-xl border" style={{ background: C.card, borderColor: C.border, color: C.textMuted }}>{t("No reviews match these filters.")}</div>
        : (
          <div className="space-y-3" style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.data.data.map(r => (
              <div key={`${r.source}-${r.id}`} className="rounded-xl border p-4" style={{ background: C.card, borderColor: C.border, opacity: r.visible ? 1 : 0.65 }}>
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map(i => <Star key={i} size={13} fill={i <= Math.round(r.rating) ? C.orange : "none"} color={C.orange} />)}
                      </span>
                      <span className="text-xs font-semibold" style={{ color: r.rating <= 2 ? C.red : C.textPrimary }}>{r.rating}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: C.bg, color: C.textMuted }}>{t(SOURCE_LABELS[r.source])}</span>
                      {!r.visible && <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold" style={{ background: C.redLight, color: C.red }}>{t("Hidden")}</span>}
                    </div>
                    <div className="text-xs" style={{ color: C.textSecondary }}>
                      {r.customer ? <button className="hover:underline" onClick={() => navigate(`/customers/${r.customer!.id}`)}>{r.customer.name || "—"}</button> : t("Deleted customer")}
                      {" → "}
                      <span style={{ color: C.textPrimary }}>{r.target_name ?? "—"}</span>
                      {r.provider && <> · <button className="hover:underline" onClick={() => navigate(`/providers/registry/${r.provider!.id}`)}>{r.provider.name || "—"}</button></>}
                      {r.booking && <> · <button className="hover:underline font-mono" onClick={() => navigate(`/bookings/${r.booking!.vertical}/${r.booking!.id}`)}>#{r.booking.id}</button></>}
                      {" · "}{dateTime(r.created_at)}
                    </div>
                  </div>
                  {canModerate && (
                    <div className="flex items-center gap-1">
                      {r.can_delete && <ActionChip tone="red" onClick={() => act(r, "delete")}><Trash2 size={12} />{t("Delete")}</ActionChip>}
                      {r.can_hide && (r.visible
                        ? <ActionChip tone="red" onClick={() => act(r, "hide")}><EyeOff size={12} />{t("Hide")}</ActionChip>
                        : <ActionChip tone="green" onClick={() => act(r, "show")}><Eye size={12} />{t("Show")}</ActionChip>)}
                    </div>
                  )}
                </div>
                {r.comment
                  ? <p dir="auto" className="text-sm mt-2 whitespace-pre-wrap" style={{ color: C.textPrimary }}>{r.comment}</p>
                  : <p className="text-xs mt-2 italic" style={{ color: C.textMuted }}>{t("No comment, rating only.")}</p>}
                {r.reply && (
                  <div className="mt-2 ms-4 ps-3 border-s-2 text-xs" style={{ borderColor: C.border, color: C.textSecondary }}>
                    <MessageSquareReply size={12} className="inline me-1" />{t("Provider's reply")}: {r.reply}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
      {decision.dialog}
    </div>
  );
}
