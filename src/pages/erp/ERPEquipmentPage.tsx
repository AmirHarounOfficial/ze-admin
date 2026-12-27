// What the company owns, who has it, and every handover.
import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Pencil, Plus } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { InfoRow, OutlineBtn, PrimaryBtn, SearchBar, SkeletonRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect } from "@/components/ui/Toolbar";
import { Notice, day, parseAmount } from "@/components/treasury/shared";
import { Choice, Field, Text, cairoToday, nameOf, personLabel } from "@/components/hr/shared";
import { EQUIPMENT_STATUSES, EQUIPMENT_TYPES, labelOptions, useErpAction, useErpOptions } from "@/components/erp/shared";
import { erpApi, type EquipmentListParams } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { dateTime, money } from "@/api/format";
import type { Equipment, EquipmentStatus, EquipmentType, HrPerson } from "@/api/types";

type Dialog = { kind: "add" } | { kind: "open" | "edit" | "move"; item: Equipment };

function Holder({ employee, place }: { employee: HrPerson | null; place: string | null }) {
  if (!employee && !place) return <>—</>;
  return <>{employee && <bdi>{nameOf(employee)}</bdi>}{employee?.has_left && <span style={{ color: C.orange }}> – {t("Left")}</span>}{employee && place && " · "}{place && <bdi>{place}</bdi>}</>;
}

export function ERPEquipmentPage() {
  const { showToast } = useOutletContext<RootCtx>();
  const canManage = useAuth().can("dashboard.erp.manage");
  const [status, setStatus] = useState<NonNullable<EquipmentListParams["status"]> | "">("");
  const [type, setType] = useState<EquipmentType | "">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const params: EquipmentListParams = { status: status || undefined, type: type || undefined, search: useDebounced(search) || undefined, page };
  const q = useQuery({ queryKey: ["erp", "equipment", params], queryFn: () => erpApi.equipment(params), placeholderData: keepPreviousData });
  const counts = q.data?.meta.counts;
  const reset = <V,>(set: (v: V) => void) => (v: V) => { set(v); setPage(1); };
  const common = { onClose: () => setDialog(null), onDone: showToast };
  const cols = canManage ? 6 : 5;

  return (
    <div className="space-y-4">
      {!!counts?.held_by_left && (
        <Notice tone="warn">{t("Some equipment is still with people who left.")}{" "}
          <button className="underline font-semibold" onClick={() => reset(setStatus)("held_by_left")}>{t("Show it")}</button></Notice>
      )}
      <div className="overflow-x-auto">
        <CountTabs value={status} onChange={reset(setStatus)} tabs={[
          { key: "", label: "All" },
          ...(Object.keys(EQUIPMENT_STATUSES) as EquipmentStatus[]).map(key => ({ key, label: EQUIPMENT_STATUSES[key], count: counts?.[key] ?? null })),
          ...(counts?.held_by_left || status === "held_by_left" ? [{ key: "held_by_left" as const, label: "With people who left", count: counts?.held_by_left ?? null }] : []),
        ]} />
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-48"><SearchBar placeholder="Search by number, name, serial, person or place…" value={search} onChange={reset(setSearch)} /></div>
        <FilterSelect value={type} onChange={reset(setType)} label="Type" options={[{ value: "" as const, label: "All types" }, ...Object.entries(EQUIPMENT_TYPES).map(([value, label]) => ({ value: value as EquipmentType, label }))]} />
        {canManage && <PrimaryBtn small onClick={() => setDialog({ kind: "add" })}><Plus size={13} /> {t("Add equipment")}</PrimaryBtn>}
      </div>
      {q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>Equipment</Th><Th>Type</Th><Th>With</Th><Th>Cost</Th><Th>Status</Th>{canManage && <Th>Actions</Th>}</tr></thead>
          <tbody style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }}>
            {q.isPending && [1, 2, 3].map(i => <SkeletonRow key={i} cols={cols} />)}
            {q.data?.data.length === 0 && <EmptyRow cols={cols} label={status || type || params.search ? "No equipment matches." : "No equipment yet."} />}
            {q.data?.data.map(item => (
              <tr key={item.id}>
                <Td>
                  <button className="text-start hover:underline" onClick={() => setDialog({ kind: "open", item })}>
                    <span className="text-sm font-medium block" dir="auto">{item.name}</span>
                    <span className="text-[11px]" style={{ color: C.textMuted }}><bdi>{item.tag}</bdi>{item.serial_number && <> · <bdi>{item.serial_number}</bdi></>}</span>
                  </button>
                </Td>
                <Td><span className="text-xs">{t(EQUIPMENT_TYPES[item.type])}</span></Td>
                <Td><span className="text-xs"><Holder employee={item.employee} place={item.place} /></span></Td>
                <Td><span className="font-mono text-xs whitespace-nowrap">{money(item.cost)}</span></Td>
                <Td><StatusBadge status={item.status} /></Td>
                {canManage && (
                  <Td>
                    <div className="flex gap-1.5">
                      {item.status !== "disposed" && <OutlineBtn small onClick={() => setDialog({ kind: "move", item })}><ArrowLeftRight size={12} /> {t("Hand over")}</OutlineBtn>}
                      <OutlineBtn small onClick={() => setDialog({ kind: "edit", item })}><Pencil size={12} /> {t("Edit")}</OutlineBtn>
                    </div>
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </TableWrapper>
      )}
      {q.data && q.data.meta.last_page > 1 && <Pager page={q.data.meta.current_page} lastPage={q.data.meta.last_page} total={q.data.meta.total} onChange={setPage} />}
      {dialog?.kind === "open" && <EquipmentHistory item={dialog.item} onClose={common.onClose} />}
      {(dialog?.kind === "add" || dialog?.kind === "edit") && <EquipmentDialog item={dialog.kind === "edit" ? dialog.item : undefined} {...common} />}
      {dialog?.kind === "move" && <MoveDialog item={dialog.item} {...common} />}
    </div>
  );
}

function EquipmentHistory({ item, onClose }: { item: Equipment; onClose: () => void }) {
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ["erp", "equipment", "one", item.id], queryFn: () => erpApi.oneEquipment(item.id) });
  const e = q.data;
  return (
    <ActionDialog open wide title={`${item.name} (${item.tag})`} confirmLabel={t("Done")} onClose={onClose} onConfirm={onClose}>
      {q.isPending ? <LoadingBlock /> : q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : e && (
        <>
          <div>
            <InfoRow label="Type" value={EQUIPMENT_TYPES[e.type]} />
            <InfoRow label="Serial number" value={<bdi>{e.serial_number ?? "—"}</bdi>} />
            <InfoRow label="Purchase date" value={<span>{day(e.purchase_date)}</span>} />
            <InfoRow label="Cost" value={<span dir="ltr">{money(e.cost)}</span>} />
            {e.expense && <InfoRow label="Paid by expense" value={<button type="button" className="underline" onClick={() => navigate(`/erp/expenses/${e.expense!.id}`)}><bdi>{e.expense.reference}</bdi></button>} />}
            {e.note && <InfoRow label="Note" value={<bdi>{e.note}</bdi>} />}
          </div>
          <h4 className="text-sm font-semibold" style={{ color: C.textPrimary }}>{t("Handovers")}</h4>
          <ol className="space-y-2">
            {e.moves.map(m => (
              <li key={m.id} className="text-xs px-3 py-2 rounded-lg" style={{ background: C.bg, color: C.textSecondary }}>
                <div style={{ color: C.textPrimary }}><b>{t(EQUIPMENT_STATUSES[m.status])}</b>{(m.employee || m.place) && <> · <Holder employee={m.employee} place={m.place} /></>}</div>
                {m.note && <div dir="auto">{m.note}</div>}
                <div style={{ color: C.textMuted }}>{dateTime(m.created_at)} · <bdi>{m.admin ?? "—"}</bdi></div>
              </li>
            ))}
          </ol>
        </>
      )}
    </ActionDialog>
  );
}

interface Place { status: EquipmentStatus; employee: string; place: string }

/** Who has it or where it is, for new equipment and for a handover. */
function PlaceFields({ value: v, onChange, statuses }: { value: Place; onChange: (v: Place) => void; statuses: EquipmentStatus[] }) {
  const employees = useErpOptions().data?.employees ?? [];
  return (
    <>
      <Field label="Status"><Choice value={v.status} onChange={s => onChange({ ...v, status: s as EquipmentStatus })} label="Status" options={statuses.map(s => ({ value: s, label: t(EQUIPMENT_STATUSES[s]) }))} /></Field>
      {v.status === "in_use" && (
        <Field label="Who has it"><Choice value={v.employee} onChange={employee => onChange({ ...v, employee })} label="Who has it" options={[{ value: "", label: t("Nobody in particular") }, ...employees.map(e => ({ value: String(e.id), label: personLabel(e) }))]} /></Field>
      )}
      {v.status !== "disposed" && <Field label={v.status === "in_use" && !v.employee ? "Where it is" : "Where it is (optional)"}><Text value={v.place} onChange={place => onChange({ ...v, place })} dir="auto" maxLength={150} /></Field>}
    </>
  );
}

const placeError = (v: Place) => (v.status === "in_use" && !v.employee && !v.place.trim() ? t("Choose who has it or write where it is.") : null);
const placeBody = (v: Place) => ({ status: v.status, employee_id: v.status === "in_use" ? Number(v.employee) || null : null, place: v.status === "disposed" ? null : v.place.trim() || null });

function EquipmentDialog({ item: e, onClose, onDone }: { item?: Equipment; onClose: () => void; onDone: (msg: string) => void }) {
  const [f, setF] = useState({
    tag: e?.tag ?? "", name: e?.name ?? "", type: e?.type ?? "computer", serial_number: e?.serial_number ?? "", purchase_date: e?.purchase_date ?? "",
    cost: e?.cost == null ? "" : String(e.cost), expense_reference: e?.expense?.reference ?? "", note: e?.note ?? "",
  });
  const [where, setWhere] = useState<Place>({ status: "in_use", employee: "", place: "" });
  const input = (key: keyof typeof f, props: Partial<React.ComponentProps<typeof Text>> = {}) => <Text value={f[key]} onChange={v => setF(p => ({ ...p, [key]: v }))} {...props} />;
  const cost = parseAmount(f.cost);
  const a = useErpAction(() => erpApi.saveEquipment(e?.id ?? null, {
    tag: f.tag.trim(), name: f.name.trim(), type: f.type as EquipmentType, serial_number: f.serial_number.trim() || null, purchase_date: f.purchase_date || null,
    cost, expense_reference: f.expense_reference.trim() || null, note: f.note.trim() || null, ...(e ? {} : placeBody(where)),
  }), () => { onDone(t("Equipment saved.")); onClose(); });
  function confirm() {
    if (!f.tag.trim()) return a.setError(t("Enter an equipment number that isn't used yet."));
    if (f.name.trim().length < 2) return a.setError(t("Enter what it is, for example its model."));
    if (f.cost.trim() && !cost) return a.setError(t("Enter an amount with at most 2 decimals."));
    const missing = e ? null : placeError(where);
    if (missing) return a.setError(missing);
    a.submit();
  }
  return (
    <ActionDialog open wide title={t(e ? "Edit equipment" : "Add equipment")} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={confirm}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Equipment number" hint="The number on the company's label.">{input("tag", { dir: "ltr", maxLength: 30, autoFocus: true })}</Field>
        <Field label="Name or model">{input("name", { dir: "auto", maxLength: 150 })}</Field>
        <Field label="Type"><Choice value={f.type} onChange={v => setF(p => ({ ...p, type: v as EquipmentType }))} label="Type" options={labelOptions(EQUIPMENT_TYPES)} /></Field>
        <Field label="Serial number (optional)">{input("serial_number", { dir: "ltr", maxLength: 100 })}</Field>
        <Field label="Purchase date (optional)">{input("purchase_date", { type: "date", max: cairoToday() })}</Field>
        <Field label="Cost in EGP (optional)">{input("cost", { inputMode: "decimal", dir: "ltr", maxLength: 16 })}</Field>
        <Field label="Expense that paid for it (optional)" hint="Its number, for example EXP-00012.">{input("expense_reference", { dir: "ltr", maxLength: 20 })}</Field>
        <Field label="Note (optional)">{input("note", { dir: "auto", maxLength: 500 })}</Field>
        {!e && <PlaceFields value={where} onChange={setWhere} statuses={["in_use", "in_storage", "repair"]} />}
      </div>
    </ActionDialog>
  );
}

function MoveDialog({ item, onClose, onDone }: { item: Equipment; onClose: () => void; onDone: (msg: string) => void }) {
  const [where, setWhere] = useState<Place>({ status: "in_use", employee: "", place: "" });
  const [note, setNote] = useState("");
  const disposing = where.status === "disposed";
  const a = useErpAction(() => erpApi.moveEquipment(item.id, { ...placeBody(where), note: note.trim() || null }), () => { onDone(t(disposing ? "Equipment disposed of." : "Handover saved.")); onClose(); });
  return (
    <ActionDialog open danger={disposing} title={`${t("Hand over")}: ${item.name}`} confirmLabel={t(disposing ? "Dispose of it" : "Save")} busy={a.busy} error={a.error} onClose={onClose}
      onConfirm={() => {
        const missing = placeError(where) ?? (disposing && note.trim().length < 3 ? t("Write a reason (at least 3 characters).") : null);
        if (missing) a.setError(missing); else a.submit();
      }}>
      <div className="text-xs" style={{ color: C.textSecondary }}>{t("Now")}: <b style={{ color: C.textPrimary }}>{t(EQUIPMENT_STATUSES[item.status])}</b>{(item.employee || item.place) && <> · <Holder employee={item.employee} place={item.place} /></>}</div>
      <PlaceFields value={where} onChange={setWhere} statuses={["in_use", "in_storage", "repair", "disposed"]} />
      {disposing && <Notice tone="warn">{t("Sold, lost or thrown away. This can't be undone.")}</Notice>}
      <Field label={disposing ? "Reason" : "Note (optional)"}><Text value={note} onChange={setNote} dir="auto" maxLength={500} /></Field>
    </ActionDialog>
  );
}
