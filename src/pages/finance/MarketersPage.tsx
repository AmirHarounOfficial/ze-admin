// Marketers (affiliate programme): users and providers who applied with an InstaPay number and
// earn a share for every subscriber that signs up with their code. Read-only; withdrawal
// decisions are made in the payouts queue.
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { Avatar, OutlineBtn, SearchBar, SkeletonRow, Stat, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { ExportButton } from "@/components/ui/ExportButton";
import { marketersApi, type MarketerListParams } from "@/api/endpoints";
import { marketersCsv } from "@/api/exports";
import { useDebounced } from "@/api/useDebounced";
import { ago, date, money, num } from "@/api/format";
import type { MarketerParty, MarketerStatus, MarketerType } from "@/api/types";

type Sort = NonNullable<MarketerListParams["sort"]>;

export function partyName(p: MarketerParty | null): string {
  if (!p) return t("Unknown account");
  return p.company_name || p.name || p.email || `#${p.id}`;
}

export function MarketersPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<MarketerStatus | "all">("all");
  const [type, setType] = useState<MarketerType | "all">("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const stats = useQuery({ queryKey: ["marketers", "stats"], queryFn: marketersApi.stats });
  const params: MarketerListParams = {
    status: status === "all" ? undefined : status,
    type: type === "all" ? undefined : type,
    sort, search: debounced.trim() || undefined, page, per_page: 20,
  };
  const list = useQuery({ queryKey: ["marketers", "list", params], queryFn: () => marketersApi.list(params), placeholderData: keepPreviousData });
  const s = stats.data;
  const cur = s?.currency ?? "EGP";
  const cols = 9;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 xl:grid-cols-5 gap-3.5">
        <Stat label={t("Marketers")} value={s ? `${num(s.total)} · ${num(s.by_status.active)} ${t("active")}` : "—"} />
        <Stat label={t("Attributed subscribers")} value={s ? `${num(s.subscribers)} (+${num(s.subscribers_this_month)} ${t("this month")})` : "—"} color={C.green} />
        <Stat label={t("Commission earned")} value={s ? money(s.profit.earned, cur) : "—"} color={C.purple} />
        <Stat label={t("Available to withdraw")} value={s ? money(s.profit.available, cur) : "—"} color={C.orange} />
        <Stat label={t("Withdrawn")} value={s ? money(s.profit.withdrawn, cur) : "—"} />
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={status} onChange={v => { setStatus(v); setPage(1); }} tabs={[
          { key: "all", label: "All", count: s?.total },
          { key: "pending", label: "Pending", count: s?.by_status.pending },
          { key: "active", label: "Active", count: s?.by_status.active },
          { key: "inactive", label: "Inactive", count: s?.by_status.inactive },
          { key: "rejected", label: "Rejected", count: s?.by_status.rejected },
        ]} />
        <FilterSelect label="Account type" value={type} onChange={v => { setType(v); setPage(1); }} options={[
          { value: "all", label: "Users and providers" }, { value: "user", label: "Users" }, { value: "provider", label: "Providers" },
        ]} />
        <FilterSelect label="Sort" value={sort} onChange={v => { setSort(v); setPage(1); }} options={[
          { value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" },
          { value: "subscribers", label: "Most subscribers" }, { value: "earned", label: "Most earned" }, { value: "available", label: "Highest balance" },
        ]} />
        <SearchBar placeholder={t("Search by code, InstaPay, name, phone or email…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <ExportButton sheet={marketersCsv} load={paging => marketersApi.list({ ...params, ...paging })} />
        <RefreshButton busy={list.isFetching} onClick={() => { list.refetch(); stats.refetch(); }} />
        <OutlineBtn small onClick={() => navigate("/financial/payouts?tab=marketers")}>
          <ExternalLink size={12} />{t("Withdrawal queue")}{s && s.profit.requested_count > 0 ? ` (${num(s.profit.requested_count)})` : ""}
        </OutlineBtn>
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("Marketer")}</Th><Th>{t("Code")}</Th><Th>{t("Type")}</Th><Th>{t("Subscribers")}</Th>
              <Th>{t("Earned")}</Th><Th>{t("Available")}</Th><Th>{t("Withdrawn")}</Th><Th>{t("Status")}</Th><Th>{t("Joined")}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No marketers match these filters." />
              : list.data.data.map(m => (
                <tr key={m.id} className="cursor-pointer hover:bg-slate-500/5" onClick={() => navigate(`/financial/marketers/${m.id}`)}>
                  <Td>
                    <div className="flex items-center gap-2">
                      {m.owner?.image_url ? <img src={m.owner.image_url} alt="" className="w-7 h-7 rounded-full object-cover" /> : <Avatar name={partyName(m.owner)} size={28} />}
                      <div className="min-w-0">
                        <span className="block font-medium" dir="auto">{partyName(m.owner)}</span>
                        {m.owner?.phone && <span className="block text-xs" style={{ color: C.textMuted }} dir="ltr">{m.owner.phone}</span>}
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <span className="font-mono text-xs">{m.code}</span>
                    {m.instapay && <span className="block text-xs font-mono" style={{ color: C.textMuted }} dir="ltr">{m.instapay}</span>}
                  </Td>
                  <Td>{m.type ? t(m.type === "user" ? "User" : "Provider") : "—"}</Td>
                  <Td>
                    <span className="font-mono">{num(m.subscribers)}</span>
                    {m.last_referral_at && <span className="block text-xs" style={{ color: C.textMuted }}>{t("last")} {ago(m.last_referral_at)}</span>}
                  </Td>
                  <Td>
                    <span className="font-mono">{money(m.profit.earned, cur)}</span>
                    {m.profit.pending > 0 && <span className="block text-xs" style={{ color: C.orange }}>{money(m.profit.pending, cur)} {t("on hold")}</span>}
                  </Td>
                  <Td>
                    <span className="font-mono">{money(m.profit.available, cur)}</span>
                    {m.profit.requested > 0 && <span className="block text-xs" style={{ color: C.purple }}>{money(m.profit.requested, cur)} {t("requested")}</span>}
                  </Td>
                  <Td mono>{money(m.profit.withdrawn, cur)}</Td>
                  <Td><StatusBadge status={m.status} /></Td>
                  <Td><span style={{ color: C.textMuted }}>{date(m.created_at)}</span></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}
