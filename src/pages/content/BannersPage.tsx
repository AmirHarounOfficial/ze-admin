import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Calendar, Edit, ExternalLink, ImageOff, Plus, Trash2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { Stat, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { ActionChip, DecisionCopy, useDecision } from "@/components/ui/DecisionDialog";
import { contentApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { date, num } from "@/api/format";
import type { Banner } from "@/api/types";

export const LINK_TYPE_LABELS: Record<Banner["link_type"], string> = {
  module: "Opens a module",
  service: "Opens a service",
  provider: "Opens a provider",
  external: "Opens a web page",
};

const DELETE_COPY: Record<"delete", DecisionCopy> = {
  delete: {
    title: "Delete banner", confirm: "Delete banner", done: "Banner deleted.", danger: true,
    description: "The banner disappears from the apps right away. To stop showing it only for now, set an earlier end date instead.",
  },
};

type Filter = "active" | "expired" | "all";

export function BannersPage() {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const canEdit = can("dashboard.content.banners.manage");
  const [filter, setFilter] = useState<Filter>("active");
  const list = useQuery({ queryKey: ["content", "banners"], queryFn: contentApi.banners });

  const decision = useDecision<"delete">({
    copy: DELETE_COPY,
    run: id => contentApi.deleteBanner(id),
    invalidate: [["content", "banners"]],
    onDone: showToast,
  });

  if (list.isPending) return <LoadingBlock height={280} />;
  if (list.isError) return <ErrorBlock error={list.error} onRetry={() => list.refetch()} />;

  const all = list.data.data;
  const active = all.filter(b => b.status === "active");
  const shown = filter === "all" ? all : all.filter(b => b.status === filter);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={t("Live banners")} value={num(active.length)} color={C.green} />
        <Stat label={t("On the home carousel")} value={num(active.filter(b => !b.is_prom).length)} />
        <Stat label={t("On the promotions screen")} value={num(active.filter(b => b.is_prom).length)} color={C.purple} />
        <Stat label={t("Expired")} value={num(all.length - active.length)} color={C.textMuted} />
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <CountTabs value={filter} onChange={setFilter} tabs={[
          { key: "active", label: "Live", count: active.length }, { key: "expired", label: "Expired", count: all.length - active.length },
          { key: "all", label: "All", count: all.length },
        ]} />
        {canEdit && (
          <button onClick={() => navigate("/support/banners/new")}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white" style={{ background: C.gold }}>
            <Plus size={14} /> {t("New banner")}
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="text-center text-sm py-10 rounded-xl border" style={{ background: C.card, borderColor: C.border, color: C.textMuted }}>
          {t("No banners here.")}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {shown.map(b => (
            <div key={b.id} className="rounded-xl border overflow-hidden flex flex-col" style={{ background: C.card, borderColor: C.border }}>
              <div className="aspect-[2/1] flex items-center justify-center" style={{ background: C.bg }}>
                {b.image_url
                  ? <img src={b.image_url} alt="" className="w-full h-full object-cover" style={{ opacity: b.status === "active" ? 1 : 0.5 }} />
                  : <ImageOff size={24} color={C.textMuted} />}
              </div>
              <div className="p-4 space-y-2 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono" style={{ color: C.textMuted }}>#{b.id}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold"
                      style={{ background: b.is_prom ? C.purpleLight : C.blueLight, color: b.is_prom ? C.purple : C.blueMid }}>
                      {t(b.is_prom ? "Promotions" : "Home carousel")}
                    </span>
                    <StatusBadge status={b.status} />
                  </div>
                </div>
                <div className="text-sm" style={{ color: C.textPrimary }}>
                  {t(LINK_TYPE_LABELS[b.link_type])}:{" "}
                  {b.link_type === "external"
                    ? <a href={b.link} target="_blank" rel="noreferrer" className="underline break-all" dir="ltr">{b.link} <ExternalLink size={11} className="inline" /></a>
                    : <span className="font-semibold">{b.link_label ?? `#${b.link}`}</span>}
                </div>
                <div className="text-xs flex items-center gap-1.5 flex-wrap" style={{ color: C.textSecondary }}>
                  <Calendar size={12} /> {t("Until")} {date(b.available_until)}
                  <span>·</span>
                  {b.module_name ? `${t("Only in")} ${b.module_name}` : t("All modules")}
                </div>
                <div className="flex-1" />
                {canEdit && (
                  <div className="flex items-center gap-1 pt-2">
                    <ActionChip tone="blue" onClick={() => navigate(`/support/banners/${b.id}`)}><Edit size={12} />{t("Edit")}</ActionChip>
                    <ActionChip tone="red" onClick={() => decision.start(b.id, "delete", `#${b.id}`)}><Trash2 size={12} />{t("Delete")}</ActionChip>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {decision.dialog}
    </div>
  );
}
