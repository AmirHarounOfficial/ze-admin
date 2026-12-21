import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Eye, FileText, MapPin, CheckCircle2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { Stat, StatusBadge, OutlineBtn, Avatar, SearchBar } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { ProviderActionButtons, useProviderAction } from "@/components/providers/ProviderActions";
import { providersApi } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { date, localized } from "@/api/format";

export function ProviderQueuePage() {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);

  const stats = useQuery({ queryKey: ["providers", "stats"], queryFn: providersApi.stats });
  const params = { status: "pending" as const, search: debouncedSearch.trim() || undefined, sort: "oldest" as const, page, per_page: 10 };
  const queue = useQuery({ queryKey: ["providers", "list", params], queryFn: () => providersApi.list(params), placeholderData: keepPreviousData });
  const actions = useProviderAction(msg => showToast(msg));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t("Awaiting Review")} value={stats.data?.pending ?? "—"} color={C.orange} />
        <Stat label={t("Approved Today")} value={stats.data?.approved_today ?? "—"} color={C.green} />
        <Stat label={t("Rejected Today")} value={stats.data?.rejected_today ?? "—"} color={C.red} />
      </div>

      <SearchBar placeholder={t("Search by name, company, email, phone…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />

      {queue.isPending ? <LoadingBlock label="Loading queue…" /> : queue.isError ? (
        <ErrorBlock error={queue.error} onRetry={() => queue.refetch()} />
      ) : queue.data.data.length === 0 ? (
        <div className="rounded-xl border p-10 text-center" style={{ background: C.card, borderColor: C.border }}>
          <CheckCircle2 size={28} color={C.green} className="mx-auto mb-2" />
          <div className="text-sm font-semibold" style={{ color: C.textPrimary }}>
            {debouncedSearch ? t("No pending providers match your search.") : t("All caught up — no providers are waiting for review.")}
          </div>
        </div>
      ) : (
        <div className="space-y-3" style={{ opacity: queue.isPlaceholderData ? 0.6 : 1 }}>
          {queue.data.data.map(p => (
            <div key={p.id} className="rounded-xl border p-5 flex items-start justify-between gap-4" style={{ background: C.card, borderColor: C.border }}>
              <div className="flex items-start gap-3 min-w-0">
                {p.image_url ? <img src={p.image_url} alt="" className="w-10 h-10 rounded-full object-cover" /> : <Avatar name={p.name || "?"} size={40} />}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm" style={{ color: C.textPrimary }}>{p.company_name || p.name}</span>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="text-xs mt-1 flex flex-wrap items-center gap-x-2 gap-y-1" style={{ color: C.textSecondary }}>
                    {p.role && <span>{t(p.role)}</span>}
                    {p.module && <span>· {localized(p.module.name)}</span>}
                    {p.city && <span className="inline-flex items-center gap-0.5">· <MapPin size={11} />{p.city}</span>}
                    <span>· {t("Applied")} {date(p.created_at)}</span>
                    {(p.pending_documents ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1" style={{ color: C.orange }}>
                        · <FileText size={11} /> {p.pending_documents} {t("documents to review")}
                      </span>
                    )}
                  </div>
                  <div className="text-xs mt-1" style={{ color: C.textMuted }}>{p.email} <span dir="ltr">{p.phone}</span></div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <OutlineBtn small onClick={() => navigate(`/providers/queue/${p.id}`)}><Eye size={12} />{t("Review Docs")}</OutlineBtn>
                <ProviderActionButtons provider={p} start={actions.start} allowed={actions.allowed} small />
              </div>
            </div>
          ))}
          <Pager page={queue.data.meta.current_page} lastPage={queue.data.meta.last_page} total={queue.data.meta.total} onChange={setPage} />
        </div>
      )}

      {actions.dialog}
    </div>
  );
}
