// Service categories as a tree, one module at a time.
import React, { useMemo, useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { OutlineBtn, PrimaryBtn } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { Choice, Field, Text } from "@/components/hr/shared";
import { Check, ImageField, LongText, ModuleChoice, Thumb, inLanguage, useCatalogueAction } from "@/components/catalogue/shared";
import { catalogueApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { num } from "@/api/format";
import type { AppModule, Category } from "@/api/types";

const LEVELS = 3;
type Row = { category: Category; level: number };
const titleOf = (c: Category) => inLanguage({ en: c.title_en, ar: c.title_ar });

/** Parents before their children. A child whose parent is missing (hidden and not shown) starts at the top. */
function tree(categories: Category[]): Row[] {
  const ids = new Set(categories.map(c => c.id));
  const walk = (parent: number | null, level: number): Row[] => categories
    .filter(c => (c.parent_id !== null && ids.has(c.parent_id) ? c.parent_id : null) === parent)
    .flatMap(c => [{ category: c, level }, ...walk(c.id, level + 1)]);
  return walk(null, 1);
}

export function CategoriesPage() {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const canEdit = useAuth().can("dashboard.catalogue.manage");
  const [params, setParams] = useSearchParams();
  const [showHidden, setShowHidden] = useState(false);
  const [editing, setEditing] = useState<Category | { parent: Category | null } | null>(null);
  const [toggling, setToggling] = useState<Category | null>(null);
  const q = useQuery({ queryKey: ["catalogue", "categories"], queryFn: catalogueApi.categories });

  const modules = q.data?.meta.modules ?? [];
  const module = params.get("module") ?? String((modules.find(m => q.data!.data.some(c => c.module_id === m.id)) ?? modules[0])?.id ?? "");
  const inModule = useMemo(() => (q.data?.data ?? []).filter(c => String(c.module_id) === module), [q.data, module]);
  const rows = tree(inModule.filter(c => showHidden || !c.is_hidden));
  const hidden = inModule.filter(c => c.is_hidden).length;

  if (q.isPending) return <LoadingBlock height={280} />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <ModuleChoice modules={modules} value={module} onChange={v => setParams({ module: v }, { replace: true })} className="px-3 py-2 rounded-lg border text-sm outline-none" />
        {hidden > 0 && <Check label={`${t("Show hidden")} (${num(hidden)})`} checked={showHidden} onChange={setShowHidden} />}
        <div className="flex-1" />
        {canEdit && <PrimaryBtn small onClick={() => setEditing({ parent: null })}><Plus size={13} /> {t("New category")}</PrimaryBtn>}
      </div>
      <div className="rounded-xl border overflow-hidden" style={{ background: C.card, borderColor: C.border }}>
        {rows.length === 0 && <div className="text-center text-sm py-10" style={{ color: C.textMuted }}>{t("This module has no categories.")}</div>}
        {rows.map(({ category: c, level }) => (
          <div key={c.id} className="flex items-center gap-3 border-b last:border-b-0 px-4 py-2.5 flex-wrap"
            style={{ borderColor: C.border, paddingInlineStart: 16 + (level - 1) * 28, opacity: c.is_hidden ? 0.6 : 1 }}>
            <Thumb url={c.image_url} className="w-9 h-9 rounded-lg" />
            <div className="flex-1 min-w-40">
              <div className={level === 1 ? "text-sm font-semibold" : "text-sm"} style={{ color: C.textPrimary }}>
                {titleOf(c)} {c.is_hidden && <span className="text-[11px]" style={{ color: C.orange }}>({t("Hidden")})</span>}
              </div>
              <button className="text-[11px] hover:underline" style={{ color: C.textMuted }} onClick={() => navigate(`/catalogue/services?module=${c.module_id}&category=${c.id}`)}>
                {num(c.services_count)} {t("services")}
              </button>
            </div>
            {canEdit && (
              <div className="flex gap-1.5">
                {level < LEVELS && !c.is_hidden && <OutlineBtn small onClick={() => setEditing({ parent: c })}><Plus size={12} /> {t("Add inside")}</OutlineBtn>}
                <OutlineBtn small onClick={() => setEditing(c)}><Pencil size={12} /> {t("Edit")}</OutlineBtn>
                <OutlineBtn small onClick={() => setToggling(c)}>{c.is_hidden ? <Eye size={12} /> : <EyeOff size={12} />} {t(c.is_hidden ? "Show" : "Hide")}</OutlineBtn>
              </div>
            )}
          </div>
        ))}
      </div>
      {editing && (
        <CategoryDialog category={"id" in editing ? editing : undefined} parent={"parent" in editing ? editing.parent : null} all={q.data.data} modules={modules} module={module}
          onClose={() => setEditing(null)} onDone={showToast} />
      )}
      {toggling && <ToggleDialog category={toggling} onClose={() => setToggling(null)} onDone={showToast} />}
    </div>
  );
}

const FIELDS = { title_en: "Enter the name in English.", title_ar: "Enter the name in Arabic.", image: "Choose an image." };

function CategoryDialog({ category: c, parent, all, modules, module, onClose, onDone }: {
  category?: Category; parent: Category | null; all: Category[]; modules: AppModule[]; module: string; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [f, setF] = useState({ title_en: c?.title_en ?? "", title_ar: c?.title_ar ?? "", description_en: c?.description_en ?? "", description_ar: c?.description_ar ?? "" });
  const [moduleId, setModuleId] = useState(c ? String(c.module_id) : module);
  const [parentId, setParentId] = useState(String(c?.parent_id ?? parent?.id ?? ""));
  const [image, setImage] = useState<File | null>(null);
  const set = (key: keyof typeof f) => (v: string) => setF(p => ({ ...p, [key]: v }));
  // The server refuses moves that go too deep; its own branch is left out here.
  const branch = new Set(c ? [c.id] : []);
  tree(all).forEach(r => { if (r.category.parent_id !== null && branch.has(r.category.parent_id)) branch.add(r.category.id); });
  const places = tree(all.filter(x => String(x.module_id) === moduleId && !x.is_hidden && !branch.has(x.id))).filter(r => r.level < LEVELS);
  const a = useCatalogueAction(
    () => catalogueApi.saveCategory(c?.id ?? null, { ...f, module_id: Number(moduleId), parent_id: parentId ? Number(parentId) : null, image }),
    () => { onDone(t("Category saved.")); onClose(); }, "catalogue", FIELDS);

  function submit() {
    if (!f.title_en.trim()) return a.setError(t(FIELDS.title_en));
    if (!f.title_ar.trim()) return a.setError(t(FIELDS.title_ar));
    if (!c && !image) return a.setError(t(FIELDS.image));
    a.submit();
  }
  return (
    <ActionDialog open wide title={t(c ? "Edit category" : "New category")} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={submit}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Name in English"><Text value={f.title_en} onChange={set("title_en")} dir="ltr" maxLength={255} autoFocus /></Field>
        <Field label="Name in Arabic"><Text value={f.title_ar} onChange={set("title_ar")} dir="rtl" maxLength={255} /></Field>
        <Field label="Module"><ModuleChoice modules={modules} value={moduleId} onChange={v => { setModuleId(v); setParentId(""); }} /></Field>
        <Field label="Inside">
          <Choice label="Inside" value={parentId} onChange={setParentId}
            options={[{ value: "", label: t("Top level") }, ...places.map(r => ({ value: String(r.category.id), label: `${"— ".repeat(r.level - 1)}${titleOf(r.category)}` }))]} />
        </Field>
        <Field label="Description in English (optional)"><LongText value={f.description_en} onChange={set("description_en")} maxLength={1000} dir="ltr" /></Field>
        <Field label="Description in Arabic (optional)"><LongText value={f.description_ar} onChange={set("description_ar")} maxLength={1000} dir="rtl" /></Field>
      </div>
      <ImageField label="Picture" current={c?.image_url} file={image} onPick={setImage} onError={a.setError} />
    </ActionDialog>
  );
}

function ToggleDialog({ category: c, onClose, onDone }: { category: Category; onClose: () => void; onDone: (msg: string) => void }) {
  const hide = !c.is_hidden;
  const a = useCatalogueAction(() => catalogueApi.setCategoryHidden(c.id, hide), () => { onDone(t(hide ? "Category hidden." : "Category shown.")); onClose(); }, "catalogue", {});
  return (
    <ActionDialog open title={`${t(hide ? "Hide category" : "Show category")}: ${titleOf(c)}`} confirmLabel={t(hide ? "Hide" : "Show")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}
      description={t(hide ? "Customers and providers stop seeing it. You can show it again later." : "Customers and providers see it again.")} />
  );
}
