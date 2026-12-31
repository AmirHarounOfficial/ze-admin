import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { C } from "@/theme";
import { t } from "@/i18n";
import { Stat, SearchBar, TableWrapper, Th, Td, Avatar, StatusBadge, SkeletonRow } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { supportApi, type TicketListParams } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { ago, duration, num } from "@/api/format";
import { REQUESTER_LABEL } from "@/components/support/request";
import type { TicketStatus } from "@/api/types";

type StatusTab = TicketStatus | "open";
type Assigned = NonNullable<TicketListParams["assigned"]>;

export function SupportPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<StatusTab>("open");
  const [assigned, setAssigned] = useState<Assigned>("any");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const stats = useQuery({ queryKey: ["support", "stats"], queryFn: supportApi.stats, refetchInterval: 60_000 });
  const params: TicketListParams = { status, assigned, search: debounced.trim() || undefined, page, per_page: 20 };
  const list = useQuery({
    queryKey: ["support", "tickets", params],
    queryFn: () => supportApi.tickets(params),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
  const c = stats.data?.counts;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={t("Waiting for an agent")} value={c ? num(c.new + c.awaiting_agent) : "—"} color={C.red} />
        <Stat label={t("Waiting for the customer")} value={c ? num(c.awaiting_customer) : "—"} color={C.blueMid} />
        <Stat label={t("Assigned to me")} value={c ? num(c.mine) : "—"} color={C.gold} />
        <Stat label={t("Median first response (30 days)")} value={stats.data ? duration(stats.data.first_response_minutes_30d) : "—"} />
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={status} onChange={v => { setStatus(v); setPage(1); }} tabs={[
          { key: "open", label: "Open", count: c?.open ?? null },
          { key: "new", label: "New", count: c?.new ?? null },
          { key: "awaiting_agent", label: "Awaiting agent", count: c?.awaiting_agent ?? null },
          { key: "awaiting_customer", label: "Awaiting customer", count: c?.awaiting_customer ?? null },
          { key: "closed", label: "Closed" },
        ]} />
        <FilterSelect label="Assigned to" value={assigned} onChange={v => { setAssigned(v); setPage(1); }} options={[
          { value: "any", label: "Any agent" }, { value: "me", label: "Assigned to me" }, { value: "unassigned", label: "Unassigned" },
        ]} />
        <SearchBar placeholder={t("Search by customer, phone, message or ticket number…")} value={search}
          onChange={v => { setSearch(v); setPage(1); }} />
        <RefreshButton busy={list.isFetching} onClick={() => { list.refetch(); stats.refetch(); }} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr><Th>{t("Ticket")}</Th><Th>{t("Customer")}</Th><Th>{t("First message")}</Th><Th>{t("Agent")}</Th>
              <Th>{t("Status")}</Th><Th>{t("Last activity")}</Th></tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} cols={6} />)
              : list.data.data.length === 0 ? <EmptyRow cols={6} label="No tickets here." />
              : list.data.data.map(tk => (
                <tr key={tk.id} className="cursor-pointer hover:bg-slate-50/60 transition-colors"
                  onClick={() => navigate(`/support/tickets/${tk.id}`)}>
                  <Td mono>
                    <span className="whitespace-nowrap">{tk.reference}</span>
                    {tk.unread > 0 && (
                      <span className="ms-2 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white"
                        style={{ background: C.red }} title={t("Unread messages")}>{tk.unread}</span>
                    )}
                  </Td>
                  <Td>
                    {tk.customer ? (
                      <div className="flex items-center gap-2">
                        {tk.customer.image_url ? <img src={tk.customer.image_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                          : <Avatar name={tk.customer.name || "?"} size={24} />}
                        <span>
                          <span className="block">{tk.customer.name || "—"}</span>
                          {tk.customer.phone && <span className="block text-xs" style={{ color: C.textMuted }} dir="ltr">{tk.customer.phone}</span>}
                        </span>
                      </div>
                    ) : tk.request ? (
                      <div className="flex items-center gap-2">
                        <Avatar name={tk.request.name} size={24} />
                        <span>
                          <span className="block">{tk.request.name} <span className="text-[11px]" style={{ color: C.textMuted }}>({t(REQUESTER_LABEL[tk.request.requester_type])})</span></span>
                          <span className="block text-xs" style={{ color: C.textMuted }}><bdi dir="ltr">{tk.request.phone ?? tk.request.email}</bdi></span>
                        </span>
                      </div>
                    ) : <span style={{ color: C.textMuted }}>{t("Deleted customer")}</span>}
                  </Td>
                  <Td><span className="block max-w-[320px] truncate" title={tk.subject ?? ""}>{tk.subject ?? "—"}</span></Td>
                  <Td>{tk.agent?.name ?? <span className="text-xs" style={{ color: C.textMuted }}>{t("Unassigned")}</span>}</Td>
                  <Td><StatusBadge status={tk.status} /></Td>
                  <Td><span className="text-xs" style={{ color: C.textMuted }}>{ago(tk.last_message_at ?? tk.created_at)}</span></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}
