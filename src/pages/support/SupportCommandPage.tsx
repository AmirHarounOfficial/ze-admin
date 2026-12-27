// Support desk command center: live ticket counts by status, volume over the period (tickets, customer messages,
// agent replies, customer chats), first-response times, agent load, the tickets waiting longest and the customers
// writing most. Read-only overview; tickets are answered from the Tickets page.
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Inbox, MessageSquare, RotateCcw, Timer } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { PeriodSwitch, RefreshButton } from "@/components/ui/Toolbar";
import { EmptyNote, Panel } from "@/components/service-modules/Panels";
import { supportApi } from "@/api/endpoints";
import { ago, date, duration, num } from "@/api/format";
import type { SupportAnalytics, SupportPeriod, SupportStats } from "@/api/types";

const PERIODS: { key: SupportPeriod; label: string }[] = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "365d", label: "12 Months" },
];

const BAND_LABELS: Record<SupportAnalytics["first_response"]["distribution"][number]["key"], string> = {
  under_15m: "Under 15 min",
  under_1h: "15 min – 1 hour",
  under_4h: "1 – 4 hours",
  under_24h: "4 – 24 hours",
  over_24h: "Over 24 hours",
};

export function SupportCommandPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<SupportPeriod>("30d");
  const stats = useQuery({ queryKey: ["support", "stats"], queryFn: supportApi.stats, refetchInterval: 60_000 });
  const q = useQuery({ queryKey: ["support", "analytics", period], queryFn: () => supportApi.analytics(period) });
  const waiting = useQuery({
    queryKey: ["support", "tickets", "waiting"],
    queryFn: () => supportApi.tickets({ status: "open", per_page: 10 }),
    refetchInterval: 60_000,
  });
  const d = q.data;
  const c = stats.data?.counts;

  return (
    <div className="space-y-6">
      <div className="p-3.5 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-3"
        style={{ background: C.card, borderColor: C.border }}>
        <PeriodSwitch value={period} options={PERIODS} onChange={setPeriod} />
        <div className="flex items-center gap-2">
          <button onClick={() => navigate("/support/tickets")} className="text-xs font-semibold hover:underline" style={{ color: C.gold }}>{t("Open tickets list")}</button>
          <RefreshButton busy={q.isFetching || stats.isFetching} onClick={() => { q.refetch(); stats.refetch(); waiting.refetch(); }} />
        </div>
      </div>

      {q.isPending ? <LoadingBlock label="Loading support desk…" height={130} /> : q.isError ? (
        <ErrorBlock error={q.error} onRetry={() => q.refetch()} />
      ) : d && (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <KPICard title="Open tickets" value={c ? num(c.open) : "—"}
              sub={c ? `${num(c.new + c.awaiting_agent)} ${t("waiting for an agent")} · ${num(c.awaiting_customer)} ${t("waiting for the customer")}` : "—"}
              icon={<Inbox size={15} />} accent={C.red} />
            <KPICard title="Median first response" value={duration(d.first_response.median_minutes)}
              sub={`${t("90% within")} ${duration(d.first_response.p90_minutes)} · ${num(d.first_response.unanswered)} ${t("unanswered")}`}
              icon={<Timer size={15} />} accent={C.gold} />
            <KPICard title="Tickets opened" value={num(d.totals.tickets_opened)}
              sub={`${num(d.totals.customer_messages)} ${t("customer messages")} · ${num(d.totals.agent_replies)} ${t("agent replies")}`}
              icon={<MessageSquare size={15} />} accent={C.blueMid} />
            <KPICard title="Reopen rate" value={d.totals.reopen_rate === null ? "—" : `${d.totals.reopen_rate}%`}
              sub={`${num(d.totals.reopens)} ${t("reopened")} / ${num(d.totals.closes)} ${t("closed by agents")}`}
              icon={<RotateCcw size={15} />} accent={C.purple} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2">
              <Panel title="Desk volume" subtitle={`${t("Tickets opened, customer messages and agent replies")} ${t(d.bucket === "day" ? "per day" : d.bucket === "week" ? "per week" : "per month")}`}>
                {d.volume.length === 0 ? <EmptyNote label="No support activity in this period." /> : (
                  <ResponsiveContainer width="100%" height={260}>
                    <ComposedChart data={d.volume.map(p => ({ ...p, label: date(p.bucket) }))} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} width={30} />
                      <Tooltip contentStyle={{ background: C.card, borderColor: C.border, borderRadius: 12, fontSize: 12, color: C.textPrimary }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="tickets" name={t("Tickets opened")} fill={C.gold} radius={[4, 4, 0, 0]} />
                      <Line dataKey="customer_messages" name={t("Customer messages")} stroke={C.blueMid} strokeWidth={2} dot={{ r: 2 }} />
                      <Line dataKey="agent_replies" name={t("Agent replies")} stroke={C.green} strokeWidth={2} dot={{ r: 2 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </Panel>
            </div>
            <StatusPanel stats={stats.data} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Panel title="First response time" subtitle={`${num(d.first_response.answered)} ${t("of")} ${num(d.first_response.tickets)} ${t("tickets answered, first message in the period")}`}>
              {d.first_response.tickets === 0 ? <EmptyNote label="No new customer tickets in this period." /> : d.first_response.distribution.map(b => (
                <Bar1 key={b.key} label={BAND_LABELS[b.key]} value={b.count} total={d.first_response.answered}
                  color={b.key === "over_24h" ? C.red : b.key === "under_24h" ? C.orange : C.green} />
              ))}
            </Panel>
            <div className="xl:col-span-2">
              <AgentsPanel d={d} />
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <div className="xl:col-span-2">
              <Panel title="Waiting longest" subtitle="Open tickets, customers waiting longest first"
                actions={<button onClick={() => navigate("/support/tickets")} className="text-xs font-semibold hover:underline" style={{ color: C.gold }}>{t("View all")}</button>}>
                {waiting.isPending ? <LoadingBlock height={100} /> : waiting.isError ? <ErrorBlock error={waiting.error} onRetry={() => waiting.refetch()} /> : (
                  <TableWrapper>
                    <thead><tr><Th>{t("Ticket")}</Th><Th>{t("Customer")}</Th><Th>{t("Status")}</Th><Th>{t("Agent")}</Th><Th right>{t("Last message")}</Th></tr></thead>
                    <tbody>
                      {waiting.data.data.length === 0 ? <EmptyRow cols={5} label="No open tickets." /> : waiting.data.data.map(tk => (
                        <tr key={tk.id} className="cursor-pointer hover:bg-slate-500/5" onClick={() => navigate(`/support/tickets/${tk.id}`)}>
                          <Td>
                            <div className="text-xs font-mono font-semibold">{tk.reference}</div>
                            <div className="text-[11px] truncate max-w-[220px]" dir="auto" style={{ color: C.textMuted }}>{tk.subject ?? "—"}</div>
                          </Td>
                          <Td><span className="text-xs" dir="auto">{tk.customer?.name ?? "—"}</span></Td>
                          <Td><StatusBadge status={tk.status} /></Td>
                          <Td><span className="text-xs">{tk.agent?.name ?? t("Unassigned")}</span></Td>
                          <Td right><span className="text-xs">{ago(tk.last_message_at ?? tk.created_at)}</span></Td>
                        </tr>
                      ))}
                    </tbody>
                  </TableWrapper>
                )}
              </Panel>
            </div>
            <div className="space-y-4">
              <Panel title="Customers writing most" subtitle="Messages to support in the period">
                {d.customers.length === 0 ? <EmptyNote label="No customer messages in this period." /> : d.customers.map(cu => (
                  <button key={cu.id} onClick={() => navigate(`/customers/${cu.id}`)}
                    className="w-full flex items-center justify-between py-1.5 border-b last:border-b-0 text-xs hover:opacity-80" style={{ borderColor: C.border }}>
                    <span dir="auto" style={{ color: C.textPrimary }}>{cu.name ?? `#${cu.id}`}</span>
                    <span className="font-mono" style={{ color: C.textSecondary }}>{num(cu.messages)} {t("messages")} · {ago(cu.last_at)}</span>
                  </button>
                ))}
              </Panel>
              <Panel title="Customer chats" subtitle="Customers talking to providers and drivers (read-only on the Chat page)">
                <div className="grid grid-cols-2 gap-2 text-center">
                  <Mini label="Chats started" value={d.totals.chats_started} />
                  <Mini label="Chat messages" value={d.totals.chat_messages} />
                  <Mini label="With providers (all time)" value={stats.data?.chats.provider ?? null} />
                  <Mini label="With drivers (all time)" value={stats.data?.chats.driver ?? null} />
                </div>
              </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StatusPanel({ stats }: { stats?: SupportStats }) {
  const c = stats?.counts;
  const rows: { key: "new" | "awaiting_agent" | "awaiting_customer" | "closed"; color: string }[] = [
    { key: "new", color: C.red }, { key: "awaiting_agent", color: C.orange },
    { key: "awaiting_customer", color: C.blueMid }, { key: "closed", color: C.textMuted },
  ];
  const total = c ? c.open + c.closed : 0;
  return (
    <Panel title="Tickets by status" subtitle="All support tickets right now">
      {!c ? <LoadingBlock height={100} /> : rows.map(r => (
        <Bar1 key={r.key} label={r.key} value={c[r.key]} total={total} color={r.color} badge />
      ))}
      {c && <div className="text-[11px] mt-2" style={{ color: C.textMuted }}>{t("Assigned to me")}: {num(c.mine)}</div>}
    </Panel>
  );
}

function AgentsPanel({ d }: { d: SupportAnalytics }) {
  return (
    <Panel title="Agents" subtitle="Replies, closes and reopens in the period; open tickets assigned now">
      <TableWrapper>
        <thead><tr>
          <Th>{t("Agent")}</Th><Th right>{t("Replies")}</Th><Th right>{t("Tickets answered")}</Th><Th right>{t("Closed")}</Th>
          <Th right>{t("Reopened")}</Th><Th right>{t("Open now")}</Th><Th right>{t("Last login")}</Th>
        </tr></thead>
        <tbody>
          {d.agents.length === 0 ? <EmptyRow cols={7} label="No agent activity in this period." /> : d.agents.map(a => (
            <tr key={a.id}>
              <Td><span className="text-xs font-semibold" dir="auto" style={{ color: a.active ? undefined : C.textMuted }}>{a.name}</span></Td>
              <Td right mono>{num(a.replies)}</Td>
              <Td right mono>{num(a.tickets_replied)}</Td>
              <Td right mono>{num(a.closed)}</Td>
              <Td right mono>{num(a.reopened)}</Td>
              <Td right mono>{num(a.open_tickets)}</Td>
              <Td right><span className="text-xs">{a.last_login_at ? ago(a.last_login_at) : "—"}</span></Td>
            </tr>
          ))}
        </tbody>
      </TableWrapper>
      <div className="text-[11px] mt-2" style={{ color: C.textMuted }}>
        {t("A customer writing to a closed ticket reopens it in the app without a record, so reopens count agent reopens only.")}
      </div>
    </Panel>
  );
}

function Bar1({ label, value, total, color, badge }: { label: string; value: number; total: number; color: string; badge?: boolean }) {
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between text-xs">
        {badge ? <StatusBadge status={label} /> : <span style={{ color: C.textPrimary }}>{t(label)}</span>}
        <span className="font-mono" style={{ color: C.textSecondary }}>{num(value)}</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden mt-1" style={{ background: C.bg }}>
        <div className="h-full rounded-full" style={{ width: total ? `${(value / total) * 100}%` : 0, background: color }} />
      </div>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-lg py-2" style={{ background: C.bg }}>
      <div className="text-sm font-bold font-mono" style={{ color: C.textPrimary }}>{value === null ? "—" : num(value)}</div>
      <div className="text-[10px]" style={{ color: C.textMuted }}>{t(label)}</div>
    </div>
  );
}
