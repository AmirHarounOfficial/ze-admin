// Beauty categories: main ones, and the ready-made services inside them that salons pick from.
import React, { useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { OutlineBtn, PrimaryBtn } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { Choice, Field, Text, nameOf } from "@/components/hr/shared";
import { Check, ImageField, LongText, Thumb, useCatalogueAction } from "@/components/catalogue/shared";
import { salonsApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { num } from "@/api/format";
import type { SalonCategory } from "@/api/types";
import { SALONS_KEY } from "./shared";

const AUDIENCES = { men: "Men", women: "Women", kids: "Kids" };

export function SalonCategories() {
  const { showToast } = useOutletContext<RootCtx>();
  const canEdit = useAuth().can("dashboard.catalogue.manage");
  const [showHidden, setShowHidden] = useState(false);
  const [editing, setEditing] = useState<{ category?: SalonCategory; parent?: SalonCategory } | null>(null);
  const [toggling, setToggling] = useState<SalonCategory | null>(null);
  const q = useQuery({ queryKey: [SALONS_KEY, "categories"], queryFn: salonsApi.categories });

  if (q.isPending) return <LoadingBlock height={280} />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  const all = q.data;
  const shown = all.filter(c => showHidden || !c.is_hidden);
  const hidden = all.filter(c => c.is_hidden).length;
  const mains = shown.filter(c => c.parent_id === null);
  const rows = mains.flatMap(main => [main, ...shown.filter(c => c.parent_id === main.id)]);

  // Services sit in the inner categories, so a main one counts those too.
  const servicesIn = (c: SalonCategory) => all.filter(x => x.id === c.id || x.parent_id === c.id).reduce((sum, x) => sum + x.services_count, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        {hidden > 0 && <Check label={`${t("Show hidden")} (${num(hidden)})`} checked={showHidden} onChange={setShowHidden} />}
        <div className="flex-1" />
        {canEdit && <PrimaryBtn small onClick={() => setEditing({})}><Plus size={13} /> {t("New category")}</PrimaryBtn>}
      </div>
      <div className="rounded-xl border overflow-hidden" style={{ background: C.card, borderColor: C.border }}>
        {rows.length === 0 && <div className="text-center text-sm py-10" style={{ color: C.textMuted }}>{t("No beauty categories yet.")}</div>}
        {rows.map(c => (
          <div key={c.id} className="flex items-center gap-3 border-b last:border-b-0 px-4 py-2.5 flex-wrap"
            style={{ borderColor: C.border, paddingInlineStart: c.parent_id === null ? 16 : 44, opacity: c.is_hidden ? 0.6 : 1 }}>
            <Thumb url={c.image_url} className="w-9 h-9 rounded-lg" />
            <div className="flex-1 min-w-40">
              <div className={c.parent_id === null ? "text-sm font-semibold" : "text-sm"} style={{ color: C.textPrimary }}>
                {nameOf(c)} {c.is_hidden && <span className="text-[11px]" style={{ color: C.orange }}>({t("Hidden")})</span>}
              </div>
              <div className="text-[11px]" style={{ color: C.textMuted }}>
                {num(servicesIn(c))} {t("services")}{c.audience && <> · {t(AUDIENCES[c.audience])}</>}
              </div>
            </div>
            {canEdit && (
              <div className="flex gap-1.5">
                {c.parent_id === null && !c.is_hidden && <OutlineBtn small onClick={() => setEditing({ parent: c })}><Plus size={12} /> {t("Add inside")}</OutlineBtn>}
                <OutlineBtn small onClick={() => setEditing({ category: c })}><Pencil size={12} /> {t("Edit")}</OutlineBtn>
                <OutlineBtn small onClick={() => setToggling(c)}>{c.is_hidden ? <Eye size={12} /> : <EyeOff size={12} />} {t(c.is_hidden ? "Show" : "Hide")}</OutlineBtn>
              </div>
            )}
          </div>
        ))}
      </div>
      {editing && <CategoryDialog {...editing} all={all} onClose={() => setEditing(null)} onDone={showToast} />}
      {toggling && <ToggleDialog category={toggling} onClose={() => setToggling(null)} onDone={showToast} />}
    </div>
  );
}

const FIELDS = { name_en: "Enter the name in English.", name_ar: "Enter the name in Arabic.", sort_order: "Enter a whole number from 0 to 9,999." };

function CategoryDialog({ category: c, parent, all, onClose, onDone }: {
  category?: SalonCategory; parent?: SalonCategory; all: SalonCategory[]; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [f, setF] = useState({
    name_en: c?.name_en ?? "", name_ar: c?.name_ar ?? "", description_en: c?.description_en ?? "", description_ar: c?.description_ar ?? "",
    parent_id: String(c?.parent_id ?? parent?.id ?? ""), audience: c?.audience ?? "", sort_order: String(c?.sort_order ?? 0),
  });
  const [image, setImage] = useState<File | null>(null);
  const set = (key: keyof typeof f) => (v: string) => setF(p => ({ ...p, [key]: v }));
  // Two levels only: a category with others inside it stays a main one.
  const hasChildren = !!c && all.some(x => x.parent_id === c.id);
  const mains = all.filter(x => x.parent_id === null && x.id !== c?.id && (!x.is_hidden || x.id === c?.parent_id));
  const a = useCatalogueAction(
    () => salonsApi.saveCategory(c?.id ?? null, {
      ...f, parent_id: f.parent_id ? Number(f.parent_id) : null, audience: (f.audience || null) as SalonCategory["audience"], sort_order: Number(f.sort_order), image,
    }),
    () => { onDone(t("Category saved.")); onClose(); }, SALONS_KEY, FIELDS);

  function submit() {
    if (!f.name_en.trim()) return a.setError(t(FIELDS.name_en));
    if (!f.name_ar.trim()) return a.setError(t(FIELDS.name_ar));
    if (!/^\d{1,4}$/.test(f.sort_order.trim())) return a.setError(t(FIELDS.sort_order));
    a.submit();
  }
  return (
    <ActionDialog open wide title={t(c ? "Edit category" : "New category")} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={submit}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Name in English"><Text value={f.name_en} onChange={set("name_en")} dir="ltr" maxLength={255} autoFocus /></Field>
        <Field label="Name in Arabic"><Text value={f.name_ar} onChange={set("name_ar")} dir="rtl" maxLength={255} /></Field>
        {!hasChildren && (
          <Field label="Inside">
            <Choice label="Inside" value={f.parent_id} onChange={set("parent_id")} options={[{ value: "", label: t("Main category") }, ...mains.map(m => ({ value: String(m.id), label: nameOf(m) }))]} />
          </Field>
        )}
        <Field label="For whom" hint="Salons that pick it start with this choice.">
          <Choice label="For whom" value={f.audience} onChange={set("audience")} options={[{ value: "", label: t("Everyone") }, ...Object.entries(AUDIENCES).map(([value, label]) => ({ value, label: t(label) }))]} />
        </Field>
        <Field label="Position" hint="Lower numbers come first."><Text value={f.sort_order} onChange={set("sort_order")} dir="ltr" inputMode="numeric" maxLength={4} /></Field>
        <div className="hidden sm:block" />
        <Field label="Description in English (optional)"><LongText value={f.description_en} onChange={set("description_en")} maxLength={500} dir="ltr" /></Field>
        <Field label="Description in Arabic (optional)"><LongText value={f.description_ar} onChange={set("description_ar")} maxLength={500} dir="rtl" /></Field>
      </div>
      <ImageField label="Picture (the app has no icon for new main categories)" current={c?.image_url} file={image} onPick={setImage} onError={a.setError} />
    </ActionDialog>
  );
}

function ToggleDialog({ category: c, onClose, onDone }: { category: SalonCategory; onClose: () => void; onDone: (msg: string) => void }) {
  const hide = !c.is_hidden;
  const a = useCatalogueAction(() => salonsApi.setCategoryHidden(c.id, hide), () => { onDone(t(hide ? "Category hidden." : "Category shown.")); onClose(); }, SALONS_KEY, {});
  return (
    <ActionDialog open title={`${t(hide ? "Hide category" : "Show category")}: ${nameOf(c)}`} confirmLabel={t(hide ? "Hide" : "Show")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}
      description={t(hide ? "Customers and salons stop seeing it. You can show it again later." : "Customers and salons see it again.")} />
  );
}
