// One roadside captain: switch-on state, the Street Assistant services they list and their roadside jobs.
import React, { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, DollarSign, ExternalLink, Package, Star } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { Avatar, BackBtn, InfoCard, InfoRow, KPICard, OutlineBtn, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { ServiceBookingsTable } from "@/components/service-modules/ServiceBookingsTable";
import { roadsideApi, serviceModulesApi } from "@/api/endpoints";
import { ago, date, localized, money, num } from "@/api/format";

const BACK = "/operations/roadside/captains";
type Tab = "Overview" | "Jobs";

export function CaptainDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("Overview");
  const valid = /^\d+$/.test(id);
  const q = useQuery({ queryKey: ["roadside", "captain", id], queryFn: () => roadsideApi.captain(id), enabled: valid });

  if (!valid) return <Navigate to={BACK} replace />;
  if (q.isPending) return <LoadingBlock label="Loading captain…" />;
  if (q.isError) return <div className="space-y-4"><BackBtn to={BACK} /><ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;

  const c = q.data;
  const closed = c.jobs.completed + c.jobs.cancelled;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <BackBtn to={BACK} />
          {c.image_url ? <img src={c.image_url} alt="" className="w-11 h-11 rounded-full object-cover" /> : <Avatar name={c.name} size={44} />}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold" style={{ color: C.textPrimary }} dir="auto">{c.name}</h1>
              <StatusBadge status={c.status} />
              <StatusBadge status={c.online ? "online" : "offline"} />
            </div>
            <div className="text-xs mt-0.5" style={{ color: C.textMuted }}>
              <span className="font-mono">#{c.id}</span>
              {c.company_name && <> · <span dir="auto">{c.company_name}</span></>}
              {" · "}{t("Joined")} {date(c.created_at)}
            </div>
          </div>
        </div>
        <OutlineBtn small onClick={() => navigate(`/providers/registry/${c.id}`)}>
          <ExternalLink size={12} />{t("Provider profile")}
        </OutlineBtn>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KPICard title={t("Roadside jobs")} value={num(c.jobs.total)}
          sub={`${num(c.jobs.open)} ${t("open")} · ${c.last_job_at ? `${t("last")} ${ago(c.last_job_at)}` : t("no jobs yet")}`}
          icon={<Package size={15} />} accent={C.blueMid} />
        <KPICard title={t("Completion Rate")} value={closed > 0 ? `${Math.round((c.jobs.completed * 1000) / closed) / 10}%` : "—"}
          sub={`${num(c.jobs.completed)} ${t("completed")} · ${num(c.jobs.cancelled)} ${t("cancelled")}`} icon={<CheckCircle2 size={15} />} accent={C.green} />
        <KPICard title={t("Completed job value")} value={money(c.completed_value)} sub={t("Booking value of completed jobs")}
          icon={<DollarSign size={15} />} accent={C.purple} />
        <KPICard title={t("Average rating")} value={c.rating.average === null ? "—" : c.rating.average.toFixed(2)}
          sub={`${num(c.rating.count)} ${t("ratings on their jobs")}`} icon={<Star size={15} />} accent={C.orange} />
      </div>

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Overview", label: "Overview" },
        { key: "Jobs", label: "Jobs", count: c.jobs.total },
      ]} />

      {tab === "Overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <InfoCard title={t("Roadside services")}>
              {c.services.length === 0 ? <div className="text-xs py-4 text-center" style={{ color: C.textMuted }}>{t("This captain lists no roadside services.")}</div>
                : c.services.map(s => (
                  <div key={s.id} className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0 text-xs" style={{ borderColor: C.border }}>
                    <span className="font-medium" style={{ color: C.textPrimary }} dir="auto">{localized(s.title)}</span>
                    <span className="flex items-center gap-3 shrink-0" style={{ color: C.textSecondary }}>
                      <span className="font-mono">{money(s.price)}</span>
                      <span>{num(s.jobs)} {t("jobs")}</span>
                      <StatusBadge status={s.is_active ? "active" : "inactive"} />
                    </span>
                  </div>
                ))}
            </InfoCard>
          </div>
          <div className="space-y-4">
            <InfoCard title={t("Contact")}>
              <InfoRow label={t("Phone")} value={c.phone ? <span dir="ltr">{c.phone}</span> : "—"} />
              <InfoRow label={t("Email")} value={c.email ?? "—"} />
              <InfoRow label={t("City")} value={c.city ? <span dir="auto">{c.city}</span> : "—"} />
              <InfoRow label={t("Address")} value={c.address ? <span dir="auto">{c.address}</span> : "—"} />
            </InfoCard>
            <InfoCard title={t("Jobs by status")}>
              {c.statuses.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No roadside jobs yet.")}</div>
                : c.statuses.map(s => (
                  <div key={s.status} className="flex items-center justify-between py-1.5 text-xs">
                    <StatusBadge status={s.status} />
                    <span className="font-mono" style={{ color: C.textPrimary }}>{num(s.count)}</span>
                  </div>
                ))}
            </InfoCard>
          </div>
        </div>
      )}
      {tab === "Jobs" && (
        <ServiceBookingsTable
          queryKey={["roadside", "captain", id, "jobs"]}
          fetch={params => serviceModulesApi.bookings("roadside", { ...params, provider_id: c.id })}
          statuses={c.statuses.map(s => s.status)}
          showProvider={false}
          groupCounts={{ all: c.jobs.total, active: c.jobs.open, completed: c.jobs.completed, cancelled: c.jobs.cancelled }}
          onOpen={b => navigate(`/bookings/services/${b.id}`)}
        />
      )}
    </div>
  );
}
