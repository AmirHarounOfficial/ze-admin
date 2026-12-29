// Plans that providers bought: who is running, who ends soon, and how it was paid.
import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BadgeCheck, CalendarClock, CreditCard, Eye, Sparkles } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, OutlineBtn, SearchBar, SkeletonRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect } from "@/components/ui/Toolbar";
import { ExportButton } from "@/components/ui/ExportButton";
import { day } from "@/components/hr/shared";
import { Note, inLanguage } from "@/components/catalogue/shared";
import { DaysLeft, PAYMENT_SOURCE, SUBSCRIPTIONS_URL, providerLabel, stoppedNote } from "@/components/catalogue/subscriptions";
import { catalogueApi } from "@/api/endpoints";
import { subscriptionsCsv } from "@/api/exports";
import { useDebounced } from "@/api/useDebounced";
import { localized, money, num } from "@/api/format";
import type { SubscriptionFilter } from "@/api/types";

const TABS: { key: SubscriptionFilter | "all"; label: string }[] = [
  { key: "all", label: "All" }, { key: "active", label: "Running" }, { key: "ending", label: "Ending soon" },
  { key: "ended", label: "Ended" }, { key: "stopped", label: "Stopped early" }, { key: "unpaid", label: "Unpaid" },
];

export function SubscriptionsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const plan = params.get("plan") ?? "all";
  const state = TABS.find(x => x.key === params.get("state"))?.key ?? "all";
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const filter = (key: string, value: string) => {
    setParams(prev => { const next = new URLSearchParams(prev); value === "all" ? next.delete(key) : next.set(key, value); return next; }, { replace: true });
    setPage(1);
  };

  const query = { search: useDebounced(search).trim() || undefined, state: state === "all" ? undefined : state, plan_id: plan === "all" ? undefined : plan };
  const q = useQuery({ queryKey: ["catalogue", "subscriptions", query, page], queryFn: () => catalogueApi.subscriptions({ ...query, page }), placeholderData: keepPreviousData });
  const plans = useQuery({ queryKey: ["catalogue", "plans"], queryFn: catalogueApi.plans }).data?.data ?? [];
  const { counts, stats, ending_soon_days: soon } = q.data?.meta ?? {};
  const unverified = stats ? (stats.fees_this_month ?? 0) - (stats.card_fees_this_month ?? 0) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KPICard title="Running subscriptions" value={num(stats?.active)} sub="Paid and not ended" icon={<BadgeCheck size={15} />} accent={C.green} />
        <KPICard title="Ending soon" value={num(stats?.ending_soon)} sub={`${t("In the next")} ${num(soon)} ${t("days")}`} icon={<CalendarClock size={15} />} accent={C.orange} />
        <KPICard title="New this month" value={num(stats?.new_this_month)} sub={`${money(stats?.fees_this_month)} ${t("in plan prices")}`} icon={<Sparkles size={15} />} accent={C.purple} />
        <KPICard title="Paid by card this month" value={money(stats?.card_fees_this_month)} sub="Money that really came in" icon={<CreditCard size={15} />} accent={C.blueMid} />
      </div>
      {unverified > 0.004 && <Note>{t("“Not verified” means the provider app marked the plan as paid without charging a card. Don't count it as income.")}</Note>}

      <div className="flex items-center gap-3 flex-wrap">
        <div className="max-w-full overflow-x-auto"><CountTabs value={state} onChange={v => filter("state", v)} tabs={TABS.map(x => ({ ...x, count: counts?.[x.key] }))} /></div>
        <div className="flex-1 min-w-48"><SearchBar placeholder="Search by provider, phone, transaction or ID…" value={search} onChange={v => { setSearch(v); setPage(1); }} /></div>
        <FilterSelect label="Plan" value={plan} onChange={v => filter("plan", v)} options={[{ value: "all", label: "All plans" }, ...plans.map(p => ({ value: String(p.id), label: inLanguage(p.name) }))]} />
        <ExportButton sheet={subscriptionsCsv} load={paging => catalogueApi.subscriptions({ ...query, ...paging })} />
      </div>

      {q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>Provider</Th><Th>Plan</Th><Th>Period</Th><Th>Points</Th><Th>Paid</Th><Th>Status</Th><Th>Actions</Th></tr></thead>
          <tbody style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }}>
            {q.isPending && [1, 2, 3, 4].map(i => <SkeletonRow key={i} cols={7} />)}
            {q.data?.data.length === 0 && <EmptyRow cols={7} label="No subscriptions match." />}
            {q.data?.data.map(s => (
              <tr key={s.id}>
                <Td>
                  <div className="text-sm font-medium"><bdi>{providerLabel(s.provider)}</bdi></div>
                  <div className="text-[11px]" style={{ color: C.textMuted }}>#{s.id}{s.provider?.phone && <> · <bdi dir="ltr">{s.provider.phone}</bdi></>}</div>
                </Td>
                <Td><span className="text-xs" dir="auto">{s.plan ? localized(s.plan.name) : "—"}</span></Td>
                <Td><div className="text-xs whitespace-nowrap">{day(s.start_date)} – {day(s.end_date)}</div><DaysLeft days={s.days_left} /></Td>
                <Td><span className="text-xs">{num(s.points)}</span></Td>
                <Td>
                  <div className="font-mono text-xs whitespace-nowrap">{money(s.fee)}</div>
                  {s.payment_source && <div className="text-[11px]" style={{ color: s.payment_source === "unverified" ? C.orange : C.textMuted }}>{t(PAYMENT_SOURCE[s.payment_source])}</div>}
                </Td>
                <Td>
                  <StatusBadge status={s.state} />
                  {s.state === "stopped" && s.next_id && <div className="text-[11px] mt-1" style={{ color: C.textMuted }}>{t(stoppedNote(s))}</div>}
                </Td>
                <Td><OutlineBtn small onClick={() => navigate(`${SUBSCRIPTIONS_URL}/${s.id}`)}><Eye size={12} /> {t("View")}</OutlineBtn></Td>
              </tr>
            ))}
          </tbody>
        </TableWrapper>
      )}
      {q.data && q.data.meta.last_page > 1 && <Pager page={q.data.meta.current_page} lastPage={q.data.meta.last_page} total={q.data.meta.total} onChange={setPage} />}
    </div>
  );
}
