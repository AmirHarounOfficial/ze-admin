// Roadside assistance = the Street Assistant service module (fuel delivery, jump-start, tyre change,
// towing, unlock). Captain summary on top, then the shared service-module dashboard for its bookings.
import React from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, UserCheck } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { ServiceModuleDashboard } from "@/components/service-modules/ServiceModuleDashboard";
import { roadsideApi } from "@/api/endpoints";
import { num } from "@/api/format";

export function RoadsidePage() {
  const navigate = useNavigate();
  const captains = useQuery({ queryKey: ["roadside", "captains", "stats"], queryFn: roadsideApi.captainStats });
  const c = captains.data;

  return (
    <div className="space-y-6">
      <button onClick={() => navigate("/operations/roadside/captains")}
        className="w-full rounded-2xl border p-4 flex items-center justify-between gap-4 flex-wrap text-start hover:opacity-90"
        style={{ background: C.card, borderColor: C.border }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: C.greenLight, color: C.green }}>
            <UserCheck size={16} />
          </div>
          <div>
            <div className="text-sm font-bold" style={{ color: C.textPrimary }}>{t("Roadside captains")}</div>
            <div className="text-xs" style={{ color: C.textMuted }}>
              {t("Providers serving the Street Assistant module. Only captains with street assistance switched on receive requests.")}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-5 text-xs" style={{ color: C.textSecondary }}>
          <span><b className="font-mono" style={{ color: C.textPrimary }}>{c ? num(c.total) : "—"}</b> {t("captains")}</span>
          <span><b className="font-mono" style={{ color: C.green }}>{c ? num(c.online) : "—"}</b> {t("online")}</span>
          <span><b className="font-mono" style={{ color: C.orange }}>{c ? num(c.with_open_jobs) : "—"}</b> {t("on a job")}</span>
          <ChevronRight size={14} className="rtl:rotate-180" />
        </div>
      </button>

      <ServiceModuleDashboard module="roadside" bookingPath={id => `/bookings/services/${id}`} />
    </div>
  );
}
