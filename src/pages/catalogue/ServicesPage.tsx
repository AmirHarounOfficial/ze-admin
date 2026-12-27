// Services that providers offer in the app. Providers create them; admins correct, switch off or remove them.
import React, { useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Pencil, RotateCcw, Trash2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { InfoRow, OutlineBtn, SearchBar, SkeletonRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { Choice, Field, Text } from "@/components/hr/shared";
import { Check, ModuleChoice, inLanguage, useCatalogueAction } from "@/components/catalogue/shared";
import { catalogueApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { localized, money, num } from "@/api/format";
import type { CatalogueService, CatalogueServiceDetail, Category } from "@/api/types";

type Status = CatalogueService["status"];
const PRICE = /^\d{1,6}(\.\d{1,2})?$/;

export function ServicesPage() {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const canEdit = can("dashboard.catalogue.manage");
  const [params, setParams] = useSearchParams();
  const module = params.get("module") ?? "", category = params.get("category") ?? "";
  const [status, setStatus] = useState<Status>("live");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CatalogueService | null>(null);
  const [removing, setRemoving] = useState<CatalogueService | null>(null);

  const query = { search: useDebounced(search).trim() || undefined, module_id: module || undefined, category_id: category || undefined, status, page };
  const q = useQuery({ queryKey: ["catalogue", "services", query], queryFn: () => catalogueApi.services(query), placeholderData: keepPreviousData });
  const tree = useQuery({ queryKey: ["catalogue", "categories"], queryFn: catalogueApi.categories });
  const categories = (tree.data?.data ?? []).filter(c => String(c.module_id) === module && !c.is_hidden);
  const counts = q.data?.meta.counts;
  const cols = canEdit ? 7 : 6;
  const filter = (next: Record<string, string>) => { setParams(Object.fromEntries(Object.entries(next).filter(([, v]) => v)), { replace: true }); setPage(1); };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={status} onChange={s => { setStatus(s); setPage(1); }} tabs={[
          { key: "live", label: "Live", count: counts?.live }, { key: "off", label: "Off", count: counts?.off }, { key: "removed", label: "Removed", count: counts?.removed },
        ]} />
        <div className="flex-1 min-w-48"><SearchBar placeholder="Search by service, provider or ID…" value={search} onChange={v => { setSearch(v); setPage(1); }} /></div>
        <ModuleChoice modules={tree.data?.meta.modules ?? []} value={module} onChange={v => filter({ module: v })} empty="All modules" className="px-3 py-2 rounded-lg border text-xs outline-none" />
        {module && <Choice label="Category" value={category} onChange={v => filter({ module, category: v })} className="px-3 py-2 rounded-lg border text-xs outline-none max-w-48"
          options={[{ value: "", label: t("All categories") }, ...categories.map(categoryOption)]} />}
      </div>
      {q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>Service</Th><Th>Provider</Th><Th>Module</Th><Th>Category</Th><Th>Price</Th><Th>Status</Th>{canEdit && <Th>Actions</Th>}</tr></thead>
          <tbody style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }}>
            {q.isPending && [1, 2, 3, 4].map(i => <SkeletonRow key={i} cols={cols} />)}
            {q.data?.data.length === 0 && <EmptyRow cols={cols} label="No services match." />}
            {q.data?.data.map(s => (
              <tr key={s.id}>
                <Td>
                  <div className="text-sm font-medium max-w-xs" dir="auto">{localized(s.title) || "—"}</div>
                  <div className="text-[11px]" style={{ color: C.textMuted }}>#{s.id}</div>
                </Td>
                <Td>
                  {can("dashboard.providers.view")
                    ? <button className="text-xs text-start hover:underline" onClick={() => navigate(`/providers/registry/${s.provider.id}`)}><bdi>{s.provider.name ?? `#${s.provider.id}`}</bdi></button>
                    : <bdi className="text-xs">{s.provider.name ?? `#${s.provider.id}`}</bdi>}
                </Td>
                <Td><span className="text-xs">{inLanguage(s.module)}</span></Td>
                <Td><span className="text-xs">{inLanguage(s.category)}</span></Td>
                <Td>
                  <div className="font-mono text-xs whitespace-nowrap">
                    {money(s.sale_price ?? s.price)}
                    {s.sale_price !== null && <div className="line-through" style={{ color: C.textMuted }}>{money(s.price)}</div>}
                  </div>
                </Td>
                <Td><StatusBadge status={{ live: "active", off: "inactive", removed: "removed" }[s.status]} /></Td>
                {canEdit && (
                  <Td>
                    <div className="flex gap-1.5">
                      {s.status !== "removed" && <OutlineBtn small onClick={() => setEditing(s)}><Pencil size={12} /> {t("Edit")}</OutlineBtn>}
                      <OutlineBtn small onClick={() => setRemoving(s)}>{s.status === "removed" ? <RotateCcw size={12} /> : <Trash2 size={12} />} {t(s.status === "removed" ? "Restore" : "Remove")}</OutlineBtn>
                    </div>
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </TableWrapper>
      )}
      {q.data && q.data.meta.last_page > 1 && <Pager page={q.data.meta.current_page} lastPage={q.data.meta.last_page} total={q.data.meta.total} onChange={setPage} />}
      {editing && <EditDialog id={editing.id} categories={(tree.data?.data ?? []).filter(c => c.module_id === editing.module.id && !c.is_hidden)} onClose={() => setEditing(null)} onDone={showToast} />}
      {removing && <RemoveDialog service={removing} onClose={() => setRemoving(null)} onDone={showToast} />}
    </div>
  );
}

const categoryOption = (c: Category) => ({ value: String(c.id), label: inLanguage({ en: c.title_en, ar: c.title_ar }) });

const FIELDS = {
  title_en: "Enter the name in English, or in Arabic if it only has one.", price: "Enter a price with at most 2 decimals.",
  sale_price: "The sale price must be lower than the price.", inspection_price: "Enter a price with at most 2 decimals.",
  category_id: "Pick a visible category.", reason: "Write a reason (at least 3 characters).",
};

/** The list row has no full text, so the dialog loads the service first. */
function EditDialog({ id, ...rest }: { id: number; categories: Category[]; onClose: () => void; onDone: (msg: string) => void }) {
  const q = useQuery({ queryKey: ["catalogue", "service", id], queryFn: () => catalogueApi.service(id), gcTime: 0 });
  if (q.data && !q.isFetching) return <EditForm service={q.data} {...rest} />;
  return (
    <ActionDialog open title={t("Edit service")} confirmLabel={t("Save")} busy={!q.isError} onClose={rest.onClose} onConfirm={rest.onClose}>
      {q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : <LoadingBlock height={160} />}
    </ActionDialog>
  );
}

function EditForm({ service: s, categories, onClose, onDone }: { service: CatalogueServiceDetail; categories: Category[]; onClose: () => void; onDone: (msg: string) => void }) {
  const text = (n: number | null) => (n === null ? "" : String(n));
  const [f, setF] = useState({
    title_en: s.title_text.en, title_ar: s.title_text.ar, price: text(s.price), sale_price: text(s.sale_price), inspection_price: text(s.inspection_price),
    category: categories.some(c => c.id === s.category.id) ? String(s.category.id) : "", reason: "",
  });
  const [active, setActive] = useState(s.status === "live");
  const set = (key: keyof typeof f) => (v: string) => setF(p => ({ ...p, [key]: v }));
  const a = useCatalogueAction(() => catalogueApi.saveService(s.id, {
    title_en: f.title_en.trim() || null, title_ar: f.title_ar.trim() || null, category_id: Number(f.category), price: f.price.trim(),
    sale_price: f.sale_price.trim() || null, inspection_price: f.inspection_price.trim() || null, is_active: active, reason: f.reason.trim(),
  }), () => { onDone(t("Service saved.")); onClose(); }, "catalogue", FIELDS);

  function submit() {
    const problem = !f.title_en.trim() && !f.title_ar.trim() ? "title_en" : !f.category ? "category_id" : !PRICE.test(f.price.trim()) ? "price"
      : f.sale_price.trim() && (!PRICE.test(f.sale_price.trim()) || Number(f.sale_price) >= Number(f.price)) ? "sale_price"
      : f.inspection_price.trim() && !PRICE.test(f.inspection_price.trim()) ? "inspection_price" : f.reason.trim().length < 3 ? "reason" : null;
    problem ? a.setError(t(FIELDS[problem])) : a.submit();
  }
  return (
    <ActionDialog open wide title={`${t("Edit service")} #${s.id}`} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={submit}
      description={t("The provider sees these changes in their app. New bookings use the new price.")}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
        <InfoRow label={t("Provider")} value={<bdi>{s.provider.name ?? `#${s.provider.id}`}</bdi>} />
        <InfoRow label={t("Bookings")} value={num(s.bookings_count)} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Name in English"><Text value={f.title_en} onChange={set("title_en")} dir="ltr" maxLength={200} /></Field>
        <Field label="Name in Arabic"><Text value={f.title_ar} onChange={set("title_ar")} dir="rtl" maxLength={200} /></Field>
        <Field label="Category"><Choice label="Category" value={f.category} onChange={set("category")} options={[...(f.category ? [] : [{ value: "", label: t("Pick a category") }]), ...categories.map(categoryOption)]} /></Field>
        <Field label="Price (EGP)"><Text value={f.price} onChange={set("price")} dir="ltr" inputMode="decimal" /></Field>
        <Field label="Sale price (optional)"><Text value={f.sale_price} onChange={set("sale_price")} dir="ltr" inputMode="decimal" /></Field>
        <Field label="Inspection price (optional)"><Text value={f.inspection_price} onChange={set("inspection_price")} dir="ltr" inputMode="decimal" /></Field>
      </div>
      <Check label="Customers can book this service" checked={active} onChange={setActive} />
      <Field label="Reason" hint="Kept in the audit log."><Text value={f.reason} onChange={set("reason")} dir="auto" maxLength={300} /></Field>
    </ActionDialog>
  );
}

function RemoveDialog({ service: s, onClose, onDone }: { service: CatalogueService; onClose: () => void; onDone: (msg: string) => void }) {
  const remove = s.status !== "removed";
  const [reason, setReason] = useState("");
  const a = useCatalogueAction(() => catalogueApi.setServiceRemoved(s.id, remove, reason.trim()), () => { onDone(t(remove ? "Service removed." : "Service restored.")); onClose(); }, "catalogue", FIELDS);
  return (
    <ActionDialog open danger={remove} title={`${t(remove ? "Remove service" : "Restore service")}: ${localized(s.title) || `#${s.id}`}`} confirmLabel={t(remove ? "Remove service" : "Restore")}
      busy={a.busy} error={a.error} onClose={onClose} onConfirm={() => reason.trim().length < 3 ? a.setError(t(FIELDS.reason)) : a.submit()}
      description={t(remove ? "It disappears from the customer and provider apps. Its bookings stay, and you can restore it." : "It comes back to the customer and provider apps.")}>
      <Field label="Reason" hint="Kept in the audit log."><Text value={reason} onChange={setReason} dir="auto" maxLength={300} autoFocus /></Field>
    </ActionDialog>
  );
}
