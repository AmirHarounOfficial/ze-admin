// Coupon codes customers type in the app.
import React, { useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { OutlineBtn, PrimaryBtn, SearchBar, SkeletonRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { Field, Text } from "@/components/hr/shared";
import { Check, ModuleChoice, Note, moduleName, useCatalogueAction } from "@/components/catalogue/shared";
import { marketingApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { date, num } from "@/api/format";
import type { AppModule, Coupon } from "@/api/types";

type Filter = "on" | "off" | "all";

export function CouponsPage() {
  const { showToast } = useOutletContext<RootCtx>();
  const canEdit = useAuth().can("dashboard.marketing.coupons.manage");
  const [filter, setFilter] = useState<Filter>("on");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Coupon | "new" | null>(null);
  const [deleting, setDeleting] = useState<Coupon | null>(null);
  const q = useQuery({ queryKey: ["marketing", "coupons"], queryFn: marketingApi.coupons });

  const all = q.data?.data ?? [];
  const modules = q.data?.meta.modules ?? [];
  const on = all.filter(c => c.is_active).length;
  const shown = all.filter(c => (filter === "all" || c.is_active === (filter === "on")) && c.code.includes(search.trim().toUpperCase()));
  const cols = canEdit ? 7 : 6;
  const nameOf = (c: Coupon) => {
    const m = modules.find(x => x.id === c.module_id);
    return m ? moduleName(m) : "—";
  };

  return (
    <div className="space-y-4">
      <Note>{t("The customer app works out the discount and sends the final price. The server records who used a code but doesn't check the price.")}</Note>
      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={filter} onChange={setFilter} tabs={[
          { key: "on", label: "On", count: q.data && on }, { key: "off", label: "Off", count: q.data && all.length - on }, { key: "all", label: "All", count: q.data && all.length },
        ]} />
        <div className="flex-1 min-w-48"><SearchBar placeholder="Search by code…" value={search} onChange={setSearch} /></div>
        {canEdit && <PrimaryBtn small onClick={() => setEditing("new")}><Plus size={13} /> {t("New coupon")}</PrimaryBtn>}
      </div>
      {q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>Code</Th><Th>Discount</Th><Th>Module</Th><Th>Times used</Th><Th>Last used</Th><Th>Status</Th>{canEdit && <Th>Actions</Th>}</tr></thead>
          <tbody>
            {q.isPending && [1, 2, 3].map(i => <SkeletonRow key={i} cols={cols} />)}
            {q.data && shown.length === 0 && <EmptyRow cols={cols} label="No coupons here." />}
            {shown.map(c => (
              <tr key={c.id}>
                <Td><bdi className="font-mono font-semibold">{c.code}</bdi></Td>
                <Td><span className="font-mono text-xs">{num(c.discount_amount)}</span></Td>
                <Td>{nameOf(c)}</Td>
                <Td>{num(c.uses)}</Td>
                <Td>{date(c.last_used_at)}</Td>
                <Td><StatusBadge status={c.is_active ? "active" : "inactive"} /></Td>
                {canEdit && (
                  <Td>
                    <div className="flex gap-1.5">
                      <OutlineBtn small onClick={() => setEditing(c)}><Pencil size={12} /> {t("Edit")}</OutlineBtn>
                      {c.uses === 0 && <OutlineBtn small onClick={() => setDeleting(c)}><Trash2 size={12} /> {t("Delete")}</OutlineBtn>}
                    </div>
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </TableWrapper>
      )}
      {editing && <CouponDialog coupon={editing === "new" ? undefined : editing} modules={modules} onClose={() => setEditing(null)} onDone={showToast} />}
      {deleting && <DeleteDialog coupon={deleting} onClose={() => setDeleting(null)} onDone={showToast} />}
    </div>
  );
}

const FIELDS = {
  code: "Use a code nobody has used yet, with English letters, numbers, dashes or underscores.",
  discount_amount: "Enter a whole number from 1 to 100,000.",
};

function CouponDialog({ coupon: c, modules, onClose, onDone }: { coupon?: Coupon; modules: AppModule[]; onClose: () => void; onDone: (msg: string) => void }) {
  const [code, setCode] = useState(c?.code ?? "");
  const [discount, setDiscount] = useState(c ? String(c.discount_amount) : "");
  const [module, setModule] = useState(String(c?.module_id ?? ""));
  const [active, setActive] = useState(c?.is_active ?? true);
  const used = !!c && c.uses > 0;
  const a = useCatalogueAction(
    () => marketingApi.saveCoupon(c?.id ?? null, { code: code.trim(), discount_amount: Number(discount), module_id: module ? Number(module) : null, is_active: active }),
    () => { onDone(t("Coupon saved.")); onClose(); }, "marketing", FIELDS);

  function submit() {
    if (!/^[A-Za-z0-9_-]{1,30}$/.test(code.trim())) return a.setError(t(FIELDS.code));
    if (!/^\d{1,6}$/.test(discount.trim()) || Number(discount) < 1 || Number(discount) > 100_000) return a.setError(t(FIELDS.discount_amount));
    a.submit();
  }
  return (
    <ActionDialog open title={t(c ? "Edit coupon" : "New coupon")} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={submit}>
      <Field label="Code" hint={used ? "Customers have used this code, so it can't be renamed." : "What customers type in the app."}>
        <Text value={code} onChange={v => setCode(v.toUpperCase())} dir="ltr" maxLength={30} disabled={used} autoFocus={!used} />
      </Field>
      <Field label="Discount" hint="A whole number. The customer app decides how it is applied.">
        <Text value={discount} onChange={setDiscount} dir="ltr" inputMode="numeric" maxLength={6} />
      </Field>
      <Field label="Module (optional)" hint="For your records. The app accepts the code in every module.">
        <ModuleChoice modules={modules} value={module} onChange={setModule} empty="No module" />
      </Field>
      <Check label="Customers can use this code" hint="Each customer can use it once." checked={active} onChange={setActive} />
    </ActionDialog>
  );
}

function DeleteDialog({ coupon, onClose, onDone }: { coupon: Coupon; onClose: () => void; onDone: (msg: string) => void }) {
  const a = useCatalogueAction(() => marketingApi.deleteCoupon(coupon.id), () => { onDone(t("Coupon deleted.")); onClose(); }, "marketing", {});
  return (
    <ActionDialog open danger title={`${t("Delete coupon")}: ${coupon.code}`} confirmLabel={t("Delete coupon")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}
      description={t("Nobody has used this code. It can't be brought back, but you can create it again.")} />
  );
}
