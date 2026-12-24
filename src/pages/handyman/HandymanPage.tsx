import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { MapPin } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { Stat, SearchBar, TableWrapper, Th, Td, Avatar, ModuleTag, StarRating, StatusBadge, SkeletonRow } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { ExportButton } from "@/components/ui/ExportButton";
import { handymenApi, type HandymanListParams } from "@/api/endpoints";
import { handymenCsv } from "@/api/exports";
import { useDebounced } from "@/api/useDebounced";
import { date, localized, num } from "@/api/format";
import type { HandymanArea, ProviderStatus } from "@/api/types";

type StatusTab = ProviderStatus | "all";

export function HandymanPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<StatusTab>("all");
  const [company, setCompany] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const stats = useQuery({ queryKey: ["handymen", "stats"], queryFn: handymenApi.stats });
  const params: HandymanListParams = {
    status: status === "all" ? undefined : status,
    company_id: company === "all" ? undefined : Number(company),
    search: debounced.trim() || undefined,
    page,
    per_page: 20,
  };
  const list = useQuery({ queryKey: ["handymen", "list", params], queryFn: () => handymenApi.list(params), placeholderData: keepPreviousData });
  const s = stats.data;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={t("Handymen")} value={s ? num(s.total) : "—"} />
        <Stat label={t("Active")} value={s ? num(s.active) : "—"} color={C.green} />
        <Stat label={t("With jobs")} value={s ? num(s.with_jobs) : "—"} color={C.blueMid} />
        <Stat label={t("Average job rating")} value={s?.rating.average != null ? `${s.rating.average.toFixed(2)} (${num(s.rating.count)})` : "—"} color={C.orange} />
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={status} onChange={v => { setStatus(v); setPage(1); }} tabs={[
          { key: "all", label: "All", count: s?.total ?? null },
          { key: "active", label: "Active", count: s?.active ?? null },
          { key: "pending", label: "Pending", count: s?.pending ?? null },
          { key: "suspended", label: "Suspended", count: s?.suspended ?? null },
          { key: "rejected", label: "Rejected", count: s?.rejected ?? null },
        ]} />
        {s && s.companies.length > 0 && (
          <FilterSelect label="Company" value={company} onChange={v => { setCompany(v); setPage(1); }}
            options={[{ value: "all", label: "All companies" }, ...s.companies.map(c => ({ value: String(c.id), label: `${c.name} (${c.handymen})` }))]} />
        )}
        <SearchBar placeholder={t("Search by name, phone, email or skill…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <ExportButton sheet={handymenCsv} load={paging => handymenApi.list({ ...params, ...paging })} />
        <RefreshButton busy={list.isFetching} onClick={() => { list.refetch(); stats.refetch(); }} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr><Th>{t("Handyman")}</Th><Th>{t("Company")}</Th><Th>{t("Skills")}</Th><Th>{t("Areas")}</Th>
              <Th>{t("Jobs")}</Th><Th>{t("Rating")}</Th><Th>{t("Status")}</Th><Th>{t("Joined")}</Th></tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} cols={8} />)
              : list.data.data.length === 0 ? <EmptyRow cols={8} label="No handymen match these filters." />
              : list.data.data.map(h => (
                <tr key={h.id} onClick={() => navigate(`/staff/handyman/${h.id}`)} className="hover:bg-slate-500/5 transition-colors cursor-pointer">
                  <Td>
                    <div className="flex items-center gap-2">
                      {h.image_url ? <img src={h.image_url} alt="" className="w-7 h-7 rounded-full object-cover" /> : <Avatar name={h.name} size={28} />}
                      <span>
                        <span className="block font-medium" dir="auto">{h.name}</span>
                        <span className="block text-xs" style={{ color: C.textMuted }}>
                          {h.phone && <span dir="ltr">{h.phone}</span>}
                          {h.designation && <> · {localized(h.designation)}</>}
                        </span>
                      </span>
                    </div>
                  </Td>
                  <Td><span dir="auto">{h.company?.name ?? "—"}</span></Td>
                  <Td>
                    {h.skills.length === 0 ? <span style={{ color: C.textMuted }}>—</span> : (
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {h.skills.slice(0, 3).map(sk => <span key={sk} dir="auto"><ModuleTag label={sk} /></span>)}
                        {h.skills.length > 3 && <span className="text-xs" style={{ color: C.textMuted }}>+{h.skills.length - 3}</span>}
                      </div>
                    )}
                  </Td>
                  <Td><AreasCell areas={h.areas} /></Td>
                  <Td>
                    <span className="font-medium">{num(h.jobs.total)}</span>
                    {h.jobs.total > 0 && (
                      <span className="block text-xs" style={{ color: C.textMuted }}>
                        {num(h.jobs.open)} {t("open")} · {num(h.jobs.completed)} {t("completed")}
                      </span>
                    )}
                  </Td>
                  <Td>{h.rating.average !== null ? <span className="flex items-center gap-1"><StarRating rating={h.rating.average} /><span className="text-xs" style={{ color: C.textMuted }}>({h.rating.count})</span></span> : <span style={{ color: C.textMuted }}>—</span>}</Td>
                  <Td>
                    <StatusBadge status={h.status} />
                    {!h.enabled_by_company && <span className="block text-[11px] mt-0.5" style={{ color: C.textMuted }}>{t("Disabled by company")}</span>}
                  </Td>
                  <Td><span className="text-xs" style={{ color: C.textMuted }}>{date(h.created_at)}</span></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}

function AreasCell({ areas }: { areas: HandymanArea[] }) {
  const active = areas.filter(a => a.is_active);
  if (active.length === 0) return <span style={{ color: C.textMuted }}>—</span>;
  return (
    <span className="flex items-center gap-1 text-xs" style={{ color: C.textSecondary }} title={active.map(a => a.city).join(", ")}>
      <MapPin size={10} />
      <span dir="auto">{active[0].city}</span>
      {active.length > 1 && <span style={{ color: C.textMuted }}>+{active.length - 1}</span>}
    </span>
  );
}
