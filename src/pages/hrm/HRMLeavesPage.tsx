// Leave requests: decide them, record leave, and look back. Rules live in the backend (docs/HRM.md there).
import React, { useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Lock, Plus } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { PrimaryBtn, SearchBar, Stat } from "@/components/ui/CommonUI";
import { CountTabs, FilterSelect } from "@/components/ui/Toolbar";
import { LeaveTable, RecordLeaveDialog } from "@/components/hr/leave";
import { LEAVE_TYPES, LEAVE_TYPE_LABELS } from "@/components/hr/shared";
import { UnconfirmedNotice } from "@/pages/hrm/HRMSettingsPage";
import { hrApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import type { LeaveStatus, LeaveTypeCode } from "@/api/types";

type Tab = LeaveStatus | "all";

export function HRMLeavesPage() {
  const { showToast } = useOutletContext<RootCtx>();
  const canDecide = useAuth().can("dashboard.hr.leave.approve");
  const [tab, setTab] = useState<Tab>("pending");
  const [type, setType] = useState<LeaveTypeCode | "">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [recording, setRecording] = useState(false);
  const term = useDebounced(search);
  const stats = useQuery({ queryKey: ["hr", "stats"], queryFn: hrApi.stats });
  const reset = <V,>(set: (v: V) => void) => (v: V) => { set(v); setPage(1); };

  return (
    <div className="space-y-4">
      <UnconfirmedNotice />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat label="Waiting for a decision" value={stats.data?.pending ?? "—"} color={C.orange} />
        <Stat label="On leave today" value={stats.data?.on_leave_today ?? "—"} />
        <Stat label="Employees" value={stats.data?.employees ?? "—"} />
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <div className="max-w-full overflow-x-auto">
          <CountTabs value={tab} onChange={reset(setTab)} tabs={[
            { key: "pending", label: "Pending", count: stats.data?.pending || null }, { key: "approved", label: "Approved" },
            { key: "rejected", label: "Rejected" }, { key: "cancelled", label: "Cancelled" }, { key: "all", label: "All" },
          ]} />
        </div>
        <FilterSelect value={type} onChange={reset(setType)} label="Leave type"
          options={[{ value: "" as const, label: "All leave types" }, ...LEAVE_TYPES.map(c => ({ value: c, label: LEAVE_TYPE_LABELS[c] }))]} />
        <div className="flex-1 min-w-48"><SearchBar placeholder="Search by employee name or number…" value={search} onChange={reset(setSearch)} /></div>
        {canDecide && <PrimaryBtn small onClick={() => setRecording(true)}><Plus size={13} /> {t("Record leave")}</PrimaryBtn>}
      </div>
      {!canDecide && (
        <div className="flex items-center gap-2 text-xs px-4 py-3 rounded-xl border" style={{ background: C.bg, borderColor: C.border, color: C.textSecondary }}>
          <Lock size={14} className="shrink-0" /> {t("You can view leave. Deciding it needs the staff leave permission.")}
        </div>
      )}
      <LeaveTable params={{ status: tab === "all" ? undefined : tab, type: type || undefined, search: term || undefined, page }} onPage={setPage} onDone={showToast}
        empty={tab === "pending" && !term && !type ? "No requests are waiting for a decision." : undefined} />
      {recording && <RecordLeaveDialog onClose={() => setRecording(false)} onDone={showToast} />}
    </div>
  );
}
