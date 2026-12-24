import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { SearchBar, TableWrapper, Th, Td, SkeletonRow, Avatar, StatusBadge, ModuleTag } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { ProviderActionButtons, useProviderAction } from "@/components/providers/ProviderActions";
import { ExportButton } from "@/components/ui/ExportButton";
import { providersApi, ProviderListParams } from "@/api/endpoints";
import { providersCsv } from "@/api/exports";
import { useDebounced } from "@/api/useDebounced";
import { date, localized, num } from "@/api/format";
import type { ProviderStatus } from "@/api/types";

const STATUS_TABS: { key: ProviderStatus | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "pending", label: "Pending" },
  { key: "suspended", label: "Suspended" },
  { key: "rejected", label: "Rejected" },
];

export function MerchantRegistryPage() {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ProviderStatus | "all">("all");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);

  const stats = useQuery({ queryKey: ["providers", "stats"], queryFn: providersApi.stats });
  const params: ProviderListParams = {
    status: status === "all" ? undefined : status,
    search: debouncedSearch.trim() || undefined,
    page,
    per_page: 20,
  };
  const list = useQuery({ queryKey: ["providers", "list", params], queryFn: () => providersApi.list(params), placeholderData: keepPreviousData });
  const actions = useProviderAction(msg => showToast(msg));

  const count = (key: ProviderStatus | "all") => {
    if (!stats.data) return null;
    return key === "all" ? stats.data.active + stats.data.pending + stats.data.suspended + stats.data.rejected : stats.data[key];
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1 p-1 rounded-lg border" style={{ borderColor: C.border, background: C.card }}>
          {STATUS_TABS.map(s => (
            <button key={s.key} onClick={() => { setStatus(s.key); setPage(1); }}
              className="px-3 py-1.5 rounded-md text-xs font-semibold"
              style={{ background: status === s.key ? C.gold : "transparent", color: status === s.key ? "#fff" : C.textSecondary }}>
              {t(s.label)}{count(s.key) !== null && <span className="ms-1 opacity-75">{num(count(s.key))}</span>}
            </button>
          ))}
        </div>
        <SearchBar placeholder={t("Search by name, company, email, phone…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <ExportButton sheet={providersCsv} load={paging => providersApi.list({ ...params, ...paging })} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("ID")}</Th><Th>{t("Provider")}</Th><Th>{t("Type")}</Th><Th>{t("Module")}</Th>
              <Th>{t("Bookings")}</Th><Th>{t("Status")}</Th><Th>{t("Since")}</Th><Th>{t("Actions")}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} cols={8} />)
              : list.data.data.length === 0 ? <EmptyRow cols={8} label="No providers match these filters." />
              : list.data.data.map(p => (
                <tr key={p.id} onClick={() => navigate(`/providers/registry/${p.id}`)} className="hover:bg-slate-500/5 transition-colors cursor-pointer">
                  <Td mono>{p.id}</Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      {p.image_url ? <img src={p.image_url} alt="" className="w-6 h-6 rounded-full object-cover" /> : <Avatar name={p.name || "?"} size={24} />}
                      <div>
                        <div className="font-medium">{p.company_name || p.name}</div>
                        {p.company_name && <div className="text-xs" style={{ color: C.textMuted }}>{p.name}</div>}
                      </div>
                    </div>
                  </Td>
                  <Td><span className="text-xs" style={{ color: C.textSecondary }}>{p.role ? t(p.role) : "—"}</span></Td>
                  <Td>{p.module ? <ModuleTag label={localized(p.module.name)} /> : <span style={{ color: C.textMuted }}>—</span>}</Td>
                  <Td mono>{num(p.bookings_count)}</Td>
                  <Td><StatusBadge status={p.status} /></Td>
                  <Td><span style={{ color: C.textMuted }}>{date(p.created_at)}</span></Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      <ProviderActionButtons provider={p} start={actions.start} allowed={actions.allowed} small />
                    </div>
                  </Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}

      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}

      {actions.dialog}
    </div>
  );
}
