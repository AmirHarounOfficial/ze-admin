// Who ZeTime buys from, when contracts renew, and what is still owed to them.
import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Pencil, Plus } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { OutlineBtn, PrimaryBtn, SearchBar, SkeletonRow, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { FilterSelect } from "@/components/ui/Toolbar";
import { day } from "@/components/treasury/shared";
import { Field, Text, cairoToday } from "@/components/hr/shared";
import { useErpAction } from "@/components/erp/shared";
import { erpApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { money } from "@/api/format";
import type { ErpSupplier } from "@/api/types";

export function ERPSuppliersPage() {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const canManage = useAuth().can("dashboard.erp.manage");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"active" | "archived">("active");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<ErpSupplier | "new" | null>(null);
  const [archiving, setArchiving] = useState<ErpSupplier | null>(null);
  const params = { search: useDebounced(search) || undefined, status, page };
  const q = useQuery({ queryKey: ["erp", "suppliers", params], queryFn: () => erpApi.suppliers(params), placeholderData: keepPreviousData });
  const today = cairoToday();
  const soon = new Date(Date.parse(today) + 30 * 86_400_000).toISOString().slice(0, 10);
  const cols = canManage ? 6 : 5;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-48"><SearchBar placeholder="Search by name, contact, phone or tax number…" value={search} onChange={v => { setSearch(v); setPage(1); }} /></div>
        <FilterSelect value={status} onChange={v => { setStatus(v); setPage(1); }} label="Status" options={[{ value: "active", label: "Active" }, { value: "archived", label: "Archived" }]} />
        {canManage && <PrimaryBtn small onClick={() => setEditing("new")}><Plus size={13} /> {t("Add supplier")}</PrimaryBtn>}
      </div>
      {q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>Supplier</Th><Th>Contact</Th><Th>Contract renews</Th><Th>Billed this year</Th><Th>Still to pay</Th>{canManage && <Th>Actions</Th>}</tr></thead>
          <tbody style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }}>
            {q.isPending && [1, 2, 3].map(i => <SkeletonRow key={i} cols={cols} />)}
            {q.data?.data.length === 0 && <EmptyRow cols={cols} label={params.search ? "No suppliers match." : status === "archived" ? "No archived suppliers." : "No suppliers yet."} />}
            {q.data?.data.map(s => (
              <tr key={s.id}>
                <Td>
                  <button className="text-sm font-medium text-start hover:underline" onClick={() => navigate(`/erp/expenses?supplier=${s.id}`)} title={t("Show their expenses")}><bdi>{s.name}</bdi></button>
                  {s.tax_number && <div className="text-[11px]" style={{ color: C.textMuted }}>{t("Tax registration number")}: <bdi>{s.tax_number}</bdi></div>}
                  {s.note && <div className="text-[11px] max-w-xs" style={{ color: C.textMuted }} dir="auto">{s.note}</div>}
                </Td>
                <Td>
                  <div className="text-xs space-y-0.5">
                    {s.contact_name && <div dir="auto">{s.contact_name}</div>}
                    {s.phone && <div><bdi dir="ltr">{s.phone}</bdi></div>}
                    {s.email && <div><bdi>{s.email}</bdi></div>}
                    {!s.contact_name && !s.phone && !s.email && "—"}
                  </div>
                </Td>
                <Td>
                  <span className="text-xs whitespace-nowrap" style={{ color: s.renewal_date && !s.archived_at && s.renewal_date <= soon ? C.orange : undefined }}>{day(s.renewal_date)}
                    {s.renewal_date && !s.archived_at && s.renewal_date <= soon && <span className="block text-[11px]">{t(s.renewal_date < today ? "Date has passed" : "Within 30 days")}</span>}
                  </span>
                </Td>
                <Td><span className="font-mono text-xs whitespace-nowrap">{money(s.billed_this_year)}</span></Td>
                <Td><span className="font-mono text-xs whitespace-nowrap">{money(s.owed)}</span></Td>
                {canManage && (
                  <Td>
                    <div className="flex gap-1.5">
                      <OutlineBtn small onClick={() => setEditing(s)}><Pencil size={12} /> {t("Edit")}</OutlineBtn>
                      <OutlineBtn small onClick={() => setArchiving(s)}>{s.archived_at ? <ArchiveRestore size={12} /> : <Archive size={12} />} {t(s.archived_at ? "Restore" : "Archive")}</OutlineBtn>
                    </div>
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </TableWrapper>
      )}
      {q.data && q.data.meta.last_page > 1 && <Pager page={q.data.meta.current_page} lastPage={q.data.meta.last_page} total={q.data.meta.total} onChange={setPage} />}
      {editing && <SupplierDialog supplier={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onDone={showToast} />}
      {archiving && <ArchiveDialog supplier={archiving} onClose={() => setArchiving(null)} onDone={showToast} />}
    </div>
  );
}

function SupplierDialog({ supplier: s, onClose, onDone }: { supplier?: ErpSupplier; onClose: () => void; onDone: (msg: string) => void }) {
  const [f, setF] = useState({
    name: s?.name ?? "", contact_name: s?.contact_name ?? "", phone: s?.phone ?? "", email: s?.email ?? "",
    tax_number: s?.tax_number ?? "", renewal_date: s?.renewal_date ?? "", note: s?.note ?? "",
  });
  const input = (key: keyof typeof f, props: Partial<React.ComponentProps<typeof Text>> = {}) => <Text value={f[key]} onChange={v => setF(p => ({ ...p, [key]: v }))} {...props} />;
  const a = useErpAction(() => {
    const { name, ...rest } = f;
    const optional = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v.trim() || null])) as Record<keyof typeof rest, string | null>;
    return erpApi.saveSupplier(s?.id ?? null, { name: name.trim(), ...optional });
  }, () => { onDone(t("Supplier saved.")); onClose(); });
  return (
    <ActionDialog open wide title={t(s ? "Edit supplier" : "Add supplier")} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose}
      description={t("Don't enter bank account or card numbers.")}
      onConfirm={() => f.name.trim().length < 2 ? a.setError(t("Enter a name that isn't used here yet.")) : a.submit()}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Supplier name">{input("name", { dir: "auto", maxLength: 150, autoFocus: true })}</Field>
        <Field label="Contact person (optional)">{input("contact_name", { dir: "auto", maxLength: 150 })}</Field>
        <Field label="Phone (optional)">{input("phone", { type: "tel", dir: "ltr", maxLength: 30 })}</Field>
        <Field label="Email (optional)">{input("email", { type: "email", dir: "ltr", maxLength: 190 })}</Field>
        <Field label="Tax registration number (optional)">{input("tax_number", { dir: "ltr", maxLength: 30 })}</Field>
        <Field label="Contract renews on (optional)" hint="A reminder appears in the bell 30 days before.">{input("renewal_date", { type: "date" })}</Field>
        <div className="sm:col-span-2"><Field label="Note (optional)">{input("note", { dir: "auto", maxLength: 500 })}</Field></div>
      </div>
    </ActionDialog>
  );
}

function ArchiveDialog({ supplier: s, onClose, onDone }: { supplier: ErpSupplier; onClose: () => void; onDone: (msg: string) => void }) {
  const archive = !s.archived_at;
  const a = useErpAction(() => erpApi.archiveSupplier(s.id, archive), () => { onDone(t(archive ? "Supplier archived." : "Supplier restored.")); onClose(); });
  return (
    <ActionDialog open title={`${t(archive ? "Archive" : "Restore")}: ${s.name}`} confirmLabel={t(archive ? "Archive" : "Restore")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}
      description={t(archive ? "New expenses can't use this supplier. Existing ones stay and can still be paid." : "New expenses can use this supplier again.")} />
  );
}
