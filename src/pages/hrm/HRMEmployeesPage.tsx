// ZeTime's own staff. Drivers, handymen and salon staff work for providers and have their own pages.
import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertTriangle, Plus } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { Avatar, PrimaryBtn, SearchBar, SkeletonRow, Stat, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { FilterSelect } from "@/components/ui/Toolbar";
import { EmployeeDialog } from "@/components/hr/employeeDialogs";
import { day, nameOf } from "@/components/hr/shared";
import { hrApi, type HrEmployeeListParams } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";

type Status = NonNullable<HrEmployeeListParams["status"]> | "";

export function HRMEmployeesPage() {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const canManage = useAuth().can("dashboard.hr.manage");
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState<Status>("current");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const term = useDebounced(search);
  const params: HrEmployeeListParams = { search: term || undefined, department_id: Number(department) || undefined, status: status || undefined, page };
  const q = useQuery({ queryKey: ["hr", "employees", params], queryFn: () => hrApi.employees(params), placeholderData: keepPreviousData });
  const stats = useQuery({ queryKey: ["hr", "stats"], queryFn: hrApi.stats });
  const departments = useQuery({ queryKey: ["hr", "departments"], queryFn: hrApi.departments });
  const reset = <V,>(set: (v: V) => void) => (v: V) => { set(v); setPage(1); };
  const filtered = !!term || !!department || status !== "current";

  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat label="Employees" value={stats.data?.employees ?? "—"} />
        <Stat label="On leave today" value={stats.data?.on_leave_today ?? "—"} color={C.orange} />
        <Stat label="Departments" value={stats.data?.departments ?? "—"} />
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-48"><SearchBar placeholder="Search by name, number, job title, email or phone…" value={search} onChange={reset(setSearch)} /></div>
        <select value={department} onChange={e => reset(setDepartment)(e.target.value)} aria-label={t("Department")} className="px-3 py-2 rounded-lg border text-xs font-medium outline-none"
          style={{ borderColor: C.border, background: C.card, color: C.textPrimary }}>
          <option value="">{t("All departments")}</option>
          {departments.data?.map(d => <option key={d.id} value={d.id}>{nameOf(d)}</option>)}
        </select>
        <FilterSelect value={status} onChange={reset(setStatus)} label="Status" options={[
          { value: "current", label: "Works here now" }, { value: "on_leave", label: "On leave today" }, { value: "left", label: "Left" }, { value: "", label: "Everyone" },
        ]} />
        {canManage && <PrimaryBtn small onClick={() => setAdding(true)}><Plus size={13} /> {t("Add employee")}</PrimaryBtn>}
      </div>

      <TableWrapper>
        <thead><tr><Th>Name</Th><Th>Job title</Th><Th>Department</Th><Th>Direct manager</Th><Th>Start date</Th><Th>Status</Th></tr></thead>
        <tbody>
          {q.isPending && [1, 2, 3].map(i => <SkeletonRow key={i} cols={6} />)}
          {q.data?.data.length === 0 && <EmptyRow cols={6} label={filtered ? "No employees match." : "No employees yet. Add ZeTime's own staff here."} />}
          {q.data?.data.map(e => (
            <tr key={e.id} onClick={() => navigate(`/hrm/employees/${e.id}`)} className="cursor-pointer">
              <Td>
                <button className="text-sm flex items-center gap-2 text-start" onClick={ev => { ev.stopPropagation(); navigate(`/hrm/employees/${e.id}`); }}>
                  <Avatar name={nameOf(e)} size={28} />
                  <span><span className="font-medium block"><bdi>{nameOf(e)}</bdi></span><span className="text-[11px]" style={{ color: C.textMuted }}><bdi>{e.employee_number}</bdi></span></span>
                </button>
              </Td>
              <Td><span dir="auto">{e.job_title}</span></Td>
              <Td>{e.department ? nameOf(e.department) : "—"}</Td>
              <Td>{e.manager ? nameOf(e.manager) : "—"}</Td>
              <Td><span className="whitespace-nowrap">{day(e.start_date)}</span></Td>
              <Td>
                <span className="inline-flex items-center gap-1.5"><StatusBadge status={e.status} />
                  {e.status === "left" && e.admin?.active && <span title={t("Has left, but their dashboard login still works")}><AlertTriangle size={14} color={C.orange} aria-label={t("Has left, but their dashboard login still works")} /></span>}
                </span>
              </Td>
            </tr>
          ))}
        </tbody>
      </TableWrapper>
      {q.data && q.data.meta.last_page > 1 && <Pager page={q.data.meta.current_page} lastPage={q.data.meta.last_page} total={q.data.meta.total} onChange={setPage} />}
      {adding && <EmployeeDialog onClose={() => setAdding(false)} onDone={(msg, saved) => { showToast(msg); navigate(`/hrm/employees/${saved.id}`); }} />}
    </div>
  );
}
