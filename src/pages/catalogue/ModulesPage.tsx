// The app's main sections: name, picture, colours, and whether customers see them.
import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { OutlineBtn, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { Field, Text } from "@/components/hr/shared";
import { Check, ImageField, Note, Thumb, moduleName, useCatalogueAction } from "@/components/catalogue/shared";
import { catalogueApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { num } from "@/api/format";
import type { CatalogueModule, ModuleColour } from "@/api/types";

const COLOURS: Record<ModuleColour, string> = {
  primary_color: "Main colour", secondary_color: "Second colour", primary_two: "Main colour 2", secondary_two: "Second colour 2", dominant_color: "Strongest colour",
};
const COLOUR_KEYS = Object.keys(COLOURS) as ModuleColour[];

export function ModulesPage() {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const canEdit = useAuth().can("dashboard.catalogue.manage");
  const [editing, setEditing] = useState<CatalogueModule | null>(null);
  const q = useQuery({ queryKey: ["catalogue", "modules"], queryFn: catalogueApi.modules });

  if (q.isPending) return <LoadingBlock height={280} />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  return (
    <div className="space-y-4">
      <p className="text-xs" style={{ color: C.textSecondary }}>{t("The apps know each module by a fixed number, so modules can be edited or switched off but not added here.")}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {q.data.map(m => (
          <div key={m.id} className="rounded-xl border p-4 flex gap-3" style={{ background: C.card, borderColor: C.border }}>
            <Thumb url={m.image_url} className="w-14 h-14 rounded-xl" contain />
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate" style={{ color: C.textPrimary }}>{moduleName(m)}</div>
                  <div className="text-[11px]" style={{ color: C.textMuted }}>#{m.id}</div>
                </div>
                <StatusBadge status={m.is_active ? "active" : "inactive"} />
              </div>
              <div className="text-xs flex gap-3 flex-wrap" style={{ color: C.textSecondary }}>
                <button className="text-xs hover:underline" onClick={() => navigate(`/catalogue/categories?module=${m.id}`)}>{num(m.categories_count)} {t("categories")}</button>
                <button className="text-xs hover:underline" onClick={() => navigate(`/catalogue/services?module=${m.id}`)}>{num(m.services_count)} {t("live services")}</button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1" aria-hidden="true">
                  {COLOUR_KEYS.map(k => m[k] && <span key={k} title={t(COLOURS[k])} className="w-4 h-4 rounded-full border" style={{ background: m[k]!, borderColor: C.border }} />)}
                </div>
                {canEdit && <OutlineBtn small onClick={() => setEditing(m)}><Pencil size={12} /> {t("Edit")}</OutlineBtn>}
              </div>
            </div>
          </div>
        ))}
      </div>
      {editing && <ModuleDialog module={editing} onClose={() => setEditing(null)} onDone={showToast} />}
    </div>
  );
}

const FIELDS = {
  name_en: "Enter the name in English.", name_ar: "Enter the name in Arabic.", image: "Use a JPG, PNG or WebP image.",
  ...Object.fromEntries(COLOUR_KEYS.map(k => [k, "Write colours like #10B981."])),
};

function ModuleDialog({ module: m, onClose, onDone }: { module: CatalogueModule; onClose: () => void; onDone: (msg: string) => void }) {
  const [f, setF] = useState({ name_en: m.name_en, name_ar: m.name_ar });
  const [colours, setColours] = useState(() => Object.fromEntries(COLOUR_KEYS.map(k => [k, m[k] ?? ""])) as Record<ModuleColour, string>);
  const [active, setActive] = useState(m.is_active);
  const [image, setImage] = useState<File | null>(null);
  const a = useCatalogueAction(() => catalogueApi.saveModule(m.id, { ...f, ...colours, is_active: active, image }), () => { onDone(t("Module saved.")); onClose(); }, "catalogue", FIELDS);

  function submit() {
    if (!f.name_en.trim()) return a.setError(t(FIELDS.name_en));
    if (!f.name_ar.trim()) return a.setError(t(FIELDS.name_ar));
    if (Object.values(colours).some(c => c && !/^#[0-9a-f]{6}$/i.test(c))) return a.setError(t("Write colours like #10B981."));
    a.submit();
  }
  return (
    <ActionDialog open wide title={`${t("Edit module")}: ${moduleName(m)}`} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={submit}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Name in English"><Text value={f.name_en} onChange={v => setF(p => ({ ...p, name_en: v }))} dir="ltr" maxLength={255} /></Field>
        <Field label="Name in Arabic"><Text value={f.name_ar} onChange={v => setF(p => ({ ...p, name_ar: v }))} dir="rtl" maxLength={255} /></Field>
      </div>
      <ImageField label="Picture" current={m.image_url} file={image} onPick={setImage} onError={a.setError} />
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {COLOUR_KEYS.map(k => (
          <Field key={k} label={COLOURS[k]}>
            <span className="flex items-center gap-2">
              <span className="w-6 h-6 rounded border shrink-0" style={{ background: colours[k] || "transparent", borderColor: C.border }} />
              <Text value={colours[k]} onChange={v => setColours(p => ({ ...p, [k]: v.trim() }))} dir="ltr" maxLength={7} placeholder="#" />
            </span>
          </Field>
        ))}
      </div>
      <Check label="Customers see this module" checked={active} onChange={setActive} />
      {m.is_active && !active && <Note>{t("The module disappears from the apps' lists. Its bookings and services stay.")}</Note>}
    </ActionDialog>
  );
}
