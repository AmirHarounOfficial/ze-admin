// Roadside captains: providers serving the Street Assistant module, with their switch-on state,
// listed services and roadside jobs. Read-only (approval and suspension live in the provider registry).
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { SearchBar, SkeletonRow, Stat, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { ExportButton } from "@/components/ui/ExportButton";
import { roadsideApi } from "@/api/endpoints";
import { captainsCsv } from "@/api/exports";
import { useDebounced } from "@/api/useDebounced";
import { date, money, num } from "@/api/format";

type Online = "all" | "1" | "0";

export function CaptainsPage() {
  const navigate = useNavigate();
  const [online, setOnline] = useState<Online>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const stats = useQuery({ queryKey: ["roadside", "captains", "stats"], queryFn: roadsideApi.captainStats });
  const params = { online: online === "all" ? undefined : (Number(online) as 0 | 1), search: debounced.trim() || undefined, page, per_page: 20 };
  const list = useQuery({ queryKey: ["roadside", "captains", params], queryFn: () => roadsideApi.captains(params), placeholderData: keepPreviousData });
  const s = stats.data;
  const cols = 8;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 xl:grid-cols-5 gap-3.5">
        <Stat label={t("Captains")} value={s ? num(s.total) : "—"} />
        <Stat label={t("Street assistance on")} value={s ? num(s.online) : "—"} color={C.green} />
        <Stat label={t("On a job now")} value={s ? num(s.with_open_jobs) : "—"} color={C.orange} />
        <Stat label={t("Roadside services listed")} value={s ? num(s.services_listed) : "—"} />
        <Stat label={t("Average rating")} value={s?.rating.average != null ? `${s.rating.average.toFixed(2)} (${num(s.rating.count)})` : "—"} />
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <FilterSelect label="Street assistance" value={online} onChange={v => { setOnline(v); setPage(1); }} options={[
          { value: "all", label: "All captains" }, { value: "1", label: "Street assistance on" }, { value: "0", label: "Street assistance off" },
        ]} />
        <SearchBar placeholder={t("Search by name, company, phone or email…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <ExportButton sheet={captainsCsv} load={paging => roadsideApi.captains({ ...params, ...paging })} />
        <RefreshButton busy={list.isFetching} onClick={() => { list.refetch(); stats.refetch(); }} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("Captain")}</Th><Th>{t("Account")}</Th><Th>{t("Street assistance")}</Th><Th>{t("Services")}</Th>
              <Th>{t("Jobs")}</Th><Th>{t("Completed value")}</Th><Th>{t("Rating")}</Th><Th>{t("Joined")}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No roadside captains match these filters." />
              : list.data.data.map(c => (
                <tr key={c.id} className="cursor-pointer hover:bg-slate-500/5" onClick={() => navigate(`/operations/roadside/captains/${c.id}`)}>
                  <Td>
                    <span className="block font-medium" dir="auto">{c.name}</span>
                    {c.company_name && <span className="block text-xs" style={{ color: C.textMuted }} dir="auto">{c.company_name}</span>}
                    {c.phone && <span className="block text-xs" style={{ color: C.textMuted }} dir="ltr">{c.phone}</span>}
                  </Td>
                  <Td><StatusBadge status={c.status} /></Td>
                  <Td><StatusBadge status={c.online ? "online" : "offline"} /></Td>
                  <Td mono>{num(c.services_listed)}</Td>
                  <Td>
                    <span className="font-mono">{num(c.jobs.total)}</span>
                    <span className="block text-xs" style={{ color: C.textMuted }}>{num(c.jobs.open)} {t("open")} · {num(c.jobs.completed)} {t("completed")}</span>
                  </Td>
                  <Td mono>{money(c.jobs.gmv)}</Td>
                  <Td>{c.rating.average !== null
                    ? <span className="flex items-center gap-1 text-xs"><Star size={11} fill={C.orange} color={C.orange} />{c.rating.average.toFixed(2)} ({c.rating.count})</span>
                    : <span style={{ color: C.textMuted }}>—</span>}</Td>
                  <Td><span style={{ color: C.textMuted }}>{date(c.created_at)}</span></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}
