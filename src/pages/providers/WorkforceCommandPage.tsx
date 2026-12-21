// Workforce: the supply side across verticals. Providers by role and status, availability (app flags and weekly
// schedules), utilization now (providers with open jobs), jobs per provider in the period, sign-ups, modules
// covered, handymen per company, delivery drivers and roadside captains, top / weakest / idle providers.
// Read-only; there are no shift rosters or payroll in the platform.
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, Briefcase, CalendarCheck, Users } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs, PeriodSwitch, RefreshButton } from "@/components/ui/Toolbar";
import { EmptyNote, Panel } from "@/components/service-modules/Panels";
import { foodDeliveryApi, handymenApi, providersApi, roadsideApi } from "@/api/endpoints";
import { codeLabel, date, localized, num } from "@/api/format";
import type { Workforce, WorkforcePerformer, WorkforcePeriod, WorkforceRole } from "@/api/types";

const PERIODS: { key: WorkforcePeriod; label: string }[] = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "365d", label: "12 Months" },
];

const ROLE_LABELS: Record<WorkforceRole, string> = {
  company: "Company", freelance: "Freelance", handyman: "Handyman", provider: "Provider", other: "No role",
};
// A function so the colours follow the light / dark theme.
const roleColor = (r: WorkforceRole | "drivers") => ({
  company: C.blueMid, freelance: C.purple, handyman: C.gold, provider: C.green, other: C.textMuted, drivers: C.orange,
})[r];
const DAY_LABELS: Record<string, string> = {
  Saturday: "Sat", Sunday: "Sun", Monday: "Mon", Tuesday: "Tue", Wednesday: "Wed", Thursday: "Thu", Friday: "Fri",
};

type Tab = "Top" | "Lowest completion" | "Idle";

const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");
const tooltipStyle = () => ({ background: C.card, borderColor: C.border, borderRadius: 12, fontSize: 12, color: C.textPrimary });

export function WorkforceCommandPage() {
  const [period, setPeriod] = useState<WorkforcePeriod>("30d");
  const q = useQuery({ queryKey: ["providers", "workforce", period], queryFn: () => providersApi.workforce(period) });
  const handymen = useQuery({ queryKey: ["handymen", "stats"], queryFn: handymenApi.stats });
  const drivers = useQuery({ queryKey: ["food-delivery", "drivers", "stats"], queryFn: foodDeliveryApi.driverStats });
  const captains = useQuery({ queryKey: ["roadside", "captains", "stats"], queryFn: roadsideApi.captainStats });
  const d = q.data;

  return (
    <div className="space-y-6">
      <div className="p-3.5 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-3"
        style={{ background: C.card, borderColor: C.border }}>
        <PeriodSwitch value={period} options={PERIODS} onChange={setPeriod} />
        <RefreshButton busy={q.isFetching} onClick={() => { q.refetch(); handymen.refetch(); drivers.refetch(); captains.refetch(); }} />
      </div>

      {q.isPending ? <LoadingBlock label="Loading workforce…" height={130} /> : q.isError ? (
        <ErrorBlock error={q.error} onRetry={() => q.refetch()} />
      ) : d && (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <KPICard title="Active providers" value={num(d.totals.active)}
              sub={`${num(d.totals.providers)} ${t("accounts")} · ${num(d.totals.new_in_period)} ${t("new in period")}`}
              icon={<Users size={15} />} accent={C.blueMid} />
            <KPICard title="Available today" value={num(d.availability.available_today)}
              sub={`${num(d.availability.scheduled_today)} ${t("with a schedule for")} ${t(d.availability.today)}`}
              icon={<CalendarCheck size={15} />} accent={C.green} />
            <KPICard title="Busy now" value={pct(d.utilization.with_open_jobs, d.utilization.active)}
              sub={`${num(d.utilization.with_open_jobs)} ${t("active providers with open jobs")}`}
              icon={<Activity size={15} />} accent={C.orange} />
            <KPICard title="Jobs per active provider" value={d.performers.jobs_per_active_provider === null ? "—" : String(d.performers.jobs_per_active_provider)}
              sub={`${num(d.performers.jobs_in_period)} ${t("jobs")} · ${num(d.performers.active_with_jobs)} ${t("providers with jobs")}`}
              icon={<Briefcase size={15} />} accent={C.purple} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <Panel title="Providers by role" subtitle="Accounts that are not deleted">
              <TableWrapper>
                <thead><tr><Th>{t("Role")}</Th><Th right>{t("Total")}</Th><Th right>{t("Active")}</Th><Th right>{t("Pending")}</Th><Th right>{t("Suspended")}</Th><Th right>{t("Rejected")}</Th></tr></thead>
                <tbody>
                  {d.roles.length === 0 ? <EmptyRow cols={6} label="No providers yet." /> : d.roles.map(r => (
                    <tr key={r.role}>
                      <Td><span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: roleColor(r.role) }} />{t(ROLE_LABELS[r.role])}</span></Td>
                      <Td right mono>{num(r.total)}</Td>
                      <Td right mono>{num(r.active)}</Td>
                      <Td right mono>{num(r.pending)}</Td>
                      <Td right mono>{num(r.suspended)}</Td>
                      <Td right mono>{num(r.rejected)}</Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrapper>
            </Panel>
            <Panel title="Utilization now" subtitle="Active providers with at least one open booking (any vertical)">
              {d.utilization.by_role.map(r => (
                <div key={r.role} className="py-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span style={{ color: C.textPrimary }}>{t(ROLE_LABELS[r.role])}</span>
                    <span className="font-mono" style={{ color: C.textSecondary }}>{num(r.busy)} / {num(r.active)} · {pct(r.busy, r.active)}</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden mt-1" style={{ background: C.bg }}>
                    <div className="h-full rounded-full" style={{ width: r.active ? `${(r.busy / r.active) * 100}%` : 0, background: roleColor(r.role) }} />
                  </div>
                </div>
              ))}
              <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                <MiniStat label="Open jobs" value={d.utilization.open_jobs} />
                <MiniStat label="Scheduled today" value={d.utilization.open_jobs_today} />
                <MiniStat label="No provider yet" value={d.utilization.unassigned_open_jobs} danger />
              </div>
            </Panel>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Panel title="Weekly schedules" subtitle={`${num(d.availability.with_schedule)} ${t("of")} ${num(d.availability.active)} ${t("active providers set working days")}`}>
              {d.availability.with_schedule === 0 ? <EmptyNote label="No provider has set a weekly schedule." /> : (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={d.availability.by_weekday.map(w => ({ ...w, label: t(DAY_LABELS[w.day] ?? w.day) }))} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} width={28} />
                    <Tooltip contentStyle={tooltipStyle()} />
                    <Bar dataKey="providers" name={t("Providers")} fill={C.gold} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
              <div className="text-[11px] mt-2" style={{ color: C.textMuted }}>
                {t("Availability flags from the app")}: {num(d.availability.available_today)} {t("today")} · {num(d.availability.available_tomorrow)} {t("tomorrow")}
              </div>
            </Panel>
            <div className="xl:col-span-2">
              <Panel title="Sign-ups" subtitle={`${t("New provider accounts and delivery drivers")} ${t(d.bucket === "day" ? "per day" : d.bucket === "week" ? "per week" : "per month")}`}>
                {d.signups.length === 0 ? <EmptyNote label="No sign-ups in this period." /> : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={d.signups.map(s => ({ ...s, label: date(s.bucket) }))} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: C.textMuted }} axisLine={false} tickLine={false} width={28} />
                      <Tooltip contentStyle={tooltipStyle()} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      {(["company", "freelance", "handyman", "provider", "other"] as WorkforceRole[]).map(r => (
                        <Bar key={r} dataKey={r} name={t(ROLE_LABELS[r])} stackId="p" fill={roleColor(r)} />
                      ))}
                      <Bar dataKey="drivers" name={t("Delivery drivers")} fill={roleColor("drivers")} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Panel>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Panel title="Modules covered" subtitle="Active providers per module">
              {d.modules.map(m => (
                <div key={m.id} className="flex items-center justify-between py-1.5 border-b last:border-b-0 text-xs" style={{ borderColor: C.border }}>
                  <span dir="auto" style={{ color: C.textPrimary }}>{localized(m.name)}</span>
                  <span className="font-mono" style={{ color: m.providers ? C.textPrimary : C.red }}>{num(m.providers)}</span>
                </div>
              ))}
            </Panel>
            <Panel title="Handymen per company" subtitle={handymen.data ? `${num(handymen.data.total)} ${t("handymen")} · ${num(handymen.data.with_jobs)} ${t("with jobs")}` : undefined}>
              {handymen.isPending ? <LoadingBlock height={100} /> : handymen.isError ? <ErrorBlock error={handymen.error} onRetry={() => handymen.refetch()} /> : (
                handymen.data.companies.length === 0 ? <EmptyNote label="No handyman belongs to a company." /> : (
                  <CompanyList companies={handymen.data.companies} />
                )
              )}
            </Panel>
            <Panel title="Drivers and captains" subtitle="Live status from the delivery and roadside apps">
              {drivers.data && (
                <>
                  <FleetRow label="Delivery drivers available" value={drivers.data.available} total={drivers.data.active} color={C.green} />
                  <FleetRow label="Delivery drivers busy" value={drivers.data.busy} total={drivers.data.active} color={C.orange} />
                  <FleetRow label="Delivery drivers offline" value={drivers.data.offline} total={drivers.data.active} color={C.textMuted} />
                  <div className="text-[11px] mb-2" style={{ color: C.textMuted }}>
                    {t("Approval")}: {Object.entries(drivers.data.approval).map(([k, v]) => `${codeLabel(k)} ${num(v)}`).join(" · ") || "—"}
                  </div>
                </>
              )}
              {captains.data && (
                <FleetRow label="Roadside captains online" value={captains.data.online} total={captains.data.total} color={C.blueMid} />
              )}
              {(drivers.isError || captains.isError) && <div className="text-[11px]" style={{ color: C.red }}>{t("Some fleet figures could not be loaded.")}</div>}
            </Panel>
          </div>

          <Performers d={d} />
        </>
      )}
    </div>
  );
}

function MiniStat({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className="rounded-lg py-2" style={{ background: C.bg }}>
      <div className="text-sm font-bold font-mono" style={{ color: danger && value ? C.red : C.textPrimary }}>{num(value)}</div>
      <div className="text-[10px]" style={{ color: C.textMuted }}>{t(label)}</div>
    </div>
  );
}

function FleetRow({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between text-xs">
        <span style={{ color: C.textPrimary }}>{t(label)}</span>
        <span className="font-mono" style={{ color: C.textSecondary }}>{num(value)} / {num(total)}</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden mt-1" style={{ background: C.bg }}>
        <div className="h-full rounded-full" style={{ width: total ? `${(value / total) * 100}%` : 0, background: color }} />
      </div>
    </div>
  );
}

function CompanyList({ companies }: { companies: { id: number; name: string; handymen: number }[] }) {
  const navigate = useNavigate();
  const max = Math.max(...companies.map(c => c.handymen), 1);
  return (
    <div>
      {companies.slice(0, 8).map(c => (
        <button key={c.id} onClick={() => navigate(`/providers/registry/${c.id}`)} className="w-full text-start py-1.5 hover:opacity-80">
          <div className="flex items-center justify-between text-xs">
            <span className="truncate" dir="auto" style={{ color: C.textPrimary }}>{c.name}</span>
            <span className="font-mono" style={{ color: C.textSecondary }}>{num(c.handymen)}</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden mt-1" style={{ background: C.bg }}>
            <div className="h-full rounded-full" style={{ width: `${(c.handymen / max) * 100}%`, background: C.gold }} />
          </div>
        </button>
      ))}
    </div>
  );
}

function Performers({ d }: { d: Workforce }) {
  const [tab, setTab] = useState<Tab>("Top");
  const rows = tab === "Top" ? d.performers.top : tab === "Idle" ? d.performers.idle : d.performers.lowest_completion;
  const subtitle = tab === "Top" ? "Most completed jobs in the period"
    : tab === "Idle" ? `${num(d.performers.idle_count)} ${t("active providers had no job in the period; longest registered first")}`
    : "Lowest completion rate in the period, at least 3 closed jobs";
  return (
    <Panel title="Providers" subtitle={subtitle}
      actions={<CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Top", label: "Top" },
        { key: "Lowest completion", label: "Lowest completion", count: d.performers.lowest_completion.length || null },
        { key: "Idle", label: "Idle", count: d.performers.idle_count || null },
      ]} />}>
      <PerformerTable rows={rows} />
    </Panel>
  );
}

function PerformerTable({ rows }: { rows: WorkforcePerformer[] }) {
  const navigate = useNavigate();
  const open = (p: WorkforcePerformer) => navigate(p.role === "handyman" ? `/staff/handyman/${p.id}` : `/providers/registry/${p.id}`);
  return (
    <TableWrapper>
      <thead><tr>
        <Th>{t("Provider")}</Th><Th right>{t("Jobs")}</Th><Th right>{t("Completed")}</Th><Th right>{t("Cancelled")}</Th>
        <Th right>{t("Open")}</Th><Th right>{t("Completion")}</Th><Th right>{t("Rating")}</Th>
      </tr></thead>
      <tbody>
        {rows.length === 0 ? <EmptyRow cols={7} label="No provider in this list for the period." /> : rows.map(p => (
          <tr key={p.id} className="cursor-pointer hover:bg-slate-500/5" onClick={() => open(p)}>
            <Td>
              <div className="text-xs font-semibold" dir="auto">{p.name || `#${p.id}`}</div>
              <div className="text-[11px]" style={{ color: C.textMuted }}>
                {p.role ? codeLabel(p.role) : "—"}{p.city && <span dir="auto"> · {p.city}</span>}
              </div>
            </Td>
            <Td right mono>{num(p.jobs)}</Td>
            <Td right mono>{num(p.completed)}</Td>
            <Td right mono>{num(p.cancelled)}</Td>
            <Td right mono>{num(p.open)}</Td>
            <Td right mono>{p.completion_rate === null ? "—" : `${p.completion_rate}%`}</Td>
            <Td right mono>{p.rating.count ? `${p.rating.average?.toFixed(2)} (${num(p.rating.count)})` : "—"}</Td>
          </tr>
        ))}
      </tbody>
    </TableWrapper>
  );
}
