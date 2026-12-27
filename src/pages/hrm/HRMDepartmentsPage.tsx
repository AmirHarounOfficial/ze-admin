// Departments. Headcount is counted from employees, never typed.
import React, { useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { OutlineBtn, PrimaryBtn, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { PersonSelect } from "@/components/hr/employeeDialogs";
import { Field, Text, nameOf, useHrAction } from "@/components/hr/shared";
import { hrApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { num } from "@/api/format";
import type { HrDepartment } from "@/api/types";

export function HRMDepartmentsPage() {
  const { showToast } = useOutletContext<RootCtx>();
  const canManage = useAuth().can("dashboard.hr.manage");
  const [editing, setEditing] = useState<HrDepartment | "new" | null>(null);
  const q = useQuery({ queryKey: ["hr", "departments"], queryFn: hrApi.departments });
  if (q.isPending) return <LoadingBlock />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs" style={{ color: C.textSecondary }}>{t("Headcount is counted from employees who work here now.")}</p>
        {canManage && <PrimaryBtn small onClick={() => setEditing("new")}><Plus size={13} /> {t("Add department")}</PrimaryBtn>}
      </div>
      <TableWrapper>
        <thead><tr><Th>Department</Th><Th>Department manager</Th><Th>Headcount</Th>{canManage && <Th>Actions</Th>}</tr></thead>
        <tbody>
          {q.data.length === 0 && <EmptyRow cols={canManage ? 4 : 3} label="No departments yet." />}
          {q.data.map(d => (
            <tr key={d.id}>
              <Td><span className="font-medium" dir="auto">{nameOf(d)}</span></Td>
              <Td>{d.manager ? <><bdi>{nameOf(d.manager)}</bdi>{d.manager.has_left && <span style={{ color: C.orange }}> – {t("Left")}</span>}</> : "—"}</Td>
              <Td>{num(d.headcount)}</Td>
              {canManage && <Td><OutlineBtn small onClick={() => setEditing(d)}><Pencil size={12} /> {t("Edit")}</OutlineBtn></Td>}
            </tr>
          ))}
        </tbody>
      </TableWrapper>
      {editing && <DepartmentDialog department={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onDone={showToast} />}
    </div>
  );
}

function DepartmentDialog({ department: d, onClose, onDone }: { department?: HrDepartment; onClose: () => void; onDone: (msg: string) => void }) {
  const [en, setEn] = useState(d?.name_en ?? "");
  const [ar, setAr] = useState(d?.name_ar ?? "");
  const [manager, setManager] = useState(String(d?.manager?.id ?? ""));
  const a = useHrAction(() => hrApi.saveDepartment(d?.id ?? null, { name_en: en.trim(), name_ar: ar.trim(), manager_id: Number(manager) || null }), () => { onDone(t("Department saved.")); onClose(); });
  return (
    <ActionDialog open title={t(d ? "Edit department" : "Add department")} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose}
      onConfirm={() => en.trim().length < 2 || ar.trim().length < 2 ? a.setError(t("Enter the name in English and in Arabic.")) : a.submit()}>
      <Field label="Name in English"><Text value={en} onChange={setEn} dir="ltr" maxLength={100} autoFocus /></Field>
      <Field label="Name in Arabic"><Text value={ar} onChange={setAr} dir="rtl" maxLength={100} /></Field>
      <Field label="Department manager"><PersonSelect value={manager} onChange={setManager} current={d?.manager} label="Department manager" empty="No manager" /></Field>
    </ActionDialog>
  );
}
