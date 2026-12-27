import React, { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, DollarSign, ExternalLink, MapPin, Package, Star } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { Avatar, BackBtn, InfoCard, InfoRow, KPICard, ModuleTag, OutlineBtn, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { ServiceBookingsTable } from "@/components/service-modules/ServiceBookingsTable";
import { handymenApi } from "@/api/endpoints";
import { ago, date, localized, money, num } from "@/api/format";
import type { HandymanDetail } from "@/api/types";

type Tab = "Overview" | "Jobs" | "Reviews";

const DAYS = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export function HandymanDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("Overview");
  const valid = /^\d+$/.test(id);
  const q = useQuery({ queryKey: ["handyman", id], queryFn: () => handymenApi.get(id), enabled: valid });

  if (!valid) return <Navigate to="/staff/handyman" replace />;
  if (q.isPending) return <LoadingBlock label="Loading handyman…" />;
  if (q.isError) return <div className="space-y-4"><BackBtn to="/staff/handyman" /><ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;

  const h = q.data;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <BackBtn to="/staff/handyman" />
          {h.image_url ? <img src={h.image_url} alt="" className="w-11 h-11 rounded-full object-cover" /> : <Avatar name={h.name} size={44} />}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold" style={{ color: C.textPrimary }} dir="auto">{h.name}</h1>
              <StatusBadge status={h.status} />
              {!h.enabled_by_company && <ModuleTag label="Disabled by company" />}
            </div>
            <div className="text-xs mt-0.5" style={{ color: C.textMuted }}>
              <span className="font-mono">#{h.id}</span>
              {h.company && <> · {t("Works for")} <span dir="auto">{h.company.name}</span></>}
              {h.designation && <> · {localized(h.designation)}</>}
            </div>
          </div>
        </div>
        <OutlineBtn small onClick={() => navigate(`/providers/registry/${h.id}`)}>
          <ExternalLink size={12} />{t("Provider profile")}
        </OutlineBtn>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KPICard title={t("Jobs")} value={num(h.jobs.total)} sub={`${num(h.jobs.open)} ${t("open")} · ${h.last_job_at ? `${t("last")} ${ago(h.last_job_at)}` : t("no jobs yet")}`}
          icon={<Package size={15} />} accent={C.blueMid} />
        <KPICard title={t("Completion Rate")} value={h.jobs.completion_rate === null ? "—" : `${h.jobs.completion_rate}%`}
          sub={`${num(h.jobs.completed)} ${t("completed")} · ${num(h.jobs.cancelled)} ${t("cancelled")}`} icon={<CheckCircle2 size={15} />} accent={C.green} />
        <KPICard title={t("Completed job value")} value={money(h.completed_value)}
          sub={h.handyman_fees !== null ? `${t("Handyman fees")}: ${money(h.handyman_fees)}` : t("Booking value of completed jobs")}
          icon={<DollarSign size={15} />} accent={C.purple} />
        <KPICard title={t("Average rating")} value={h.rating.average === null ? "—" : h.rating.average.toFixed(2)}
          sub={`${num(h.rating.count)} ${t("ratings on their jobs")}`} icon={<Star size={15} />} accent={C.orange} />
      </div>

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Overview", label: "Overview" },
        { key: "Jobs", label: "Jobs", count: h.jobs.total },
        { key: "Reviews", label: "Reviews", count: h.rating.count },
      ]} />

      {tab === "Overview" && <Overview h={h} />}
      {tab === "Jobs" && (
        <ServiceBookingsTable
          queryKey={["handyman", id, "jobs"]}
          fetch={params => handymenApi.jobs(id, params)}
          groupCounts={{ all: h.jobs.total, active: h.jobs.open, completed: h.jobs.completed, cancelled: h.jobs.cancelled }}
          onOpen={b => navigate(`/bookings/services/${b.id}`)}
        />
      )}
      {tab === "Reviews" && <Reviews h={h} />}
    </div>
  );
}

function Overview({ h }: { h: HandymanDetail }) {
  const byDay = new Map(h.schedule.map(s => [s.day, s]));
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 space-y-4">
        <InfoCard title="Skills">
          {h.skills.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No skills listed.")}</div> : (
            <div className="flex flex-wrap gap-1.5">{h.skills.map(s => <span key={s} dir="auto"><ModuleTag label={s} /></span>)}</div>
          )}
        </InfoCard>
        <InfoCard title="Service areas">
          {h.areas.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No service areas set.")}</div> : (
            <div className="space-y-1.5">
              {h.areas.map(a => (
                <div key={a.id} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5" style={{ color: a.is_active ? C.textPrimary : C.textMuted }}>
                    <MapPin size={11} /><span dir="auto">{a.city}{a.state ? `, ${a.state}` : ""}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span style={{ color: C.textMuted }}>{t(a.source === "assigned" ? "Assigned by company" : "Own area")}</span>
                    <StatusBadge status={a.is_active ? "active" : "inactive"} />
                  </span>
                </div>
              ))}
            </div>
          )}
        </InfoCard>
        <InfoCard title="Weekly schedule">
          {h.schedule.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No working hours set.")}</div> : (
            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2">
              {DAYS.map(d => {
                const s = byDay.get(d);
                return (
                  <div key={d} className="rounded-lg p-2 text-center border" style={{ borderColor: C.border, background: s ? C.bg : "transparent" }}>
                    <div className="text-[11px] font-semibold" style={{ color: C.textSecondary }}>{t(d)}</div>
                    <div className="text-xs font-mono mt-1" style={{ color: s ? C.textPrimary : C.textMuted }} dir="ltr">{s ? `${s.from}–${s.to}` : t("Off")}</div>
                  </div>
                );
              })}
            </div>
          )}
        </InfoCard>
      </div>
      <div className="space-y-4">
        <InfoCard title="Profile">
          <InfoRow label="Phone" value={h.phone ? <span dir="ltr">{h.phone}</span> : "—"} />
          <InfoRow label="Email" value={h.email ?? "—"} />
          <InfoRow label="City" value={h.city ?? "—"} />
          <InfoRow label="Years of experience" value={h.years_of_experience !== null ? String(h.years_of_experience) : "—"} />
          <InfoRow label="Available today" value={h.available_today ? "Yes" : "No"} />
          <InfoRow label="Available tomorrow" value={h.available_tomorrow ? "Yes" : "No"} />
          <InfoRow label="Joined" value={date(h.created_at)} />
        </InfoCard>
        {h.bio && (
          <InfoCard title="Bio">
            <div className="text-xs whitespace-pre-line" style={{ color: C.textSecondary }} dir="auto">{h.bio}</div>
          </InfoCard>
        )}
      </div>
    </div>
  );
}

function Reviews({ h }: { h: HandymanDetail }) {
  const navigate = useNavigate();
  if (h.reviews.length === 0) {
    return <InfoCard><div className="text-xs text-center py-6" style={{ color: C.textMuted }}>{t("No ratings on this handyman's jobs yet.")}</div></InfoCard>;
  }
  return (
    <InfoCard title="Latest ratings">
      <div className="space-y-3">
        {h.reviews.map(r => (
          <div key={r.id} className="pb-3 border-b last:border-b-0" style={{ borderColor: C.border }}>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1">
                {Array.from({ length: 5 }).map((_, i) => <Star key={i} size={12} fill={i < r.rating ? C.orange : "transparent"} color={C.orange} />)}
                <span className="text-xs ms-2" dir="auto" style={{ color: C.textPrimary }}>{r.customer?.name ?? t("Deleted customer")}</span>
              </span>
              <span className="text-xs" style={{ color: C.textMuted }}>
                <button className="font-mono underline me-2" onClick={() => navigate(`/bookings/services/${r.booking_id}`)}>#{r.booking_id}</button>
                {ago(r.created_at)}
              </span>
            </div>
            {r.review && <div className="text-xs mt-1" style={{ color: C.textSecondary }} dir="auto">{r.review}</div>}
          </div>
        ))}
      </div>
    </InfoCard>
  );
}
