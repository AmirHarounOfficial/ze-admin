// Plans that providers subscribe to.
import React, { useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Check as Tick, Pencil, Plus, Trash2, X } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { OutlineBtn, PrimaryBtn } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { Choice, Field, Text } from "@/components/hr/shared";
import { LongText, Note, inLanguage, useCatalogueAction } from "@/components/catalogue/shared";
import { catalogueApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { money, num } from "@/api/format";
import type { Plan } from "@/api/types";

const MONTHS: Record<string, string> = { 1: "1 month", 3: "3 months", 6: "6 months", 12: "1 year" };
const AUDIENCE: Record<Plan["package_type"], string> = { individual: "Individuals", company: "Companies and centers" };
const PAYMENT: Record<Plan["type"], string> = { prepaid: "Paid in advance", postpaid: "Paid afterwards" };
const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label: t(label) }));

export function PlansPage() {
  const { showToast } = useOutletContext<RootCtx>();
  const canEdit = useAuth().can("dashboard.catalogue.manage");
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  const [deleting, setDeleting] = useState<Plan | null>(null);
  const q = useQuery({ queryKey: ["catalogue", "plans"], queryFn: catalogueApi.plans });

  if (q.isPending) return <LoadingBlock height={280} />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data.meta.ready) return <Note>{t("The plans table on this server is missing columns that the provider app uses. Run the database migrations, then open this page again.")}</Note>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-xs" style={{ color: C.textSecondary }}>{t("Changes apply to new subscriptions. Providers keep the points and dates they already bought.")}</p>
        {canEdit && <PrimaryBtn small onClick={() => setEditing("new")}><Plus size={13} /> {t("New plan")}</PrimaryBtn>}
      </div>
      {q.data.data.length === 0 && <div className="text-center text-sm py-10 rounded-xl border" style={{ background: C.card, borderColor: C.border, color: C.textMuted }}>{t("No plans yet.")}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {q.data.data.map(p => (
          <div key={p.id} className="rounded-xl border p-4 flex flex-col gap-3" style={{ background: C.card, borderColor: C.border }}>
            <div>
              <div className="text-sm font-semibold" style={{ color: C.textPrimary }}>{inLanguage(p.name)}</div>
              <div className="text-xs" style={{ color: C.textSecondary }}>{t(AUDIENCE[p.package_type])} · {t(PAYMENT[p.type])}</div>
            </div>
            <div style={{ color: C.textPrimary }}><b className="text-xl">{money(p.price)}</b> <span className="text-xs" style={{ color: C.textMuted }}>/ {t(MONTHS[p.duration_months] ?? `${p.duration_months} months`)}</span></div>
            {(p.description.en || p.description.ar) && <p className="text-xs" style={{ color: C.textSecondary }}>{inLanguage(p.description)}</p>}
            <div className="text-xs space-y-1" style={{ color: C.textSecondary }}>
              <Line label="Points" value={num(p.points)} />
              <Line label="Branches" value={p.branches_limit === null ? t("No limit") : num(p.branches_limit)} />
              <Line label="Staff" value={p.staff_limit === null ? t("No limit") : num(p.staff_limit)} />
              <Line label="Subscriptions" value={num(p.subscriptions_count)} />
            </div>
            {p.features.length > 0 && (
              <ul className="text-xs space-y-1" style={{ color: C.textPrimary }}>
                {p.features.map((f, i) => <li key={i} className="flex gap-1.5"><Tick size={13} color={C.green} className="shrink-0 mt-0.5" /> {inLanguage(f)}</li>)}
              </ul>
            )}
            <div className="flex-1" />
            {canEdit && (
              <div className="flex gap-1.5">
                <OutlineBtn small onClick={() => setEditing(p)}><Pencil size={12} /> {t("Edit")}</OutlineBtn>
                {p.subscriptions_count === 0 && <OutlineBtn small onClick={() => setDeleting(p)}><Trash2 size={12} /> {t("Delete")}</OutlineBtn>}
              </div>
            )}
          </div>
        ))}
      </div>
      {editing && <PlanDialog plan={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onDone={showToast} />}
      {deleting && <DeleteDialog plan={deleting} onClose={() => setDeleting(null)} onDone={showToast} />}
    </div>
  );
}

const Line = ({ label, value }: { label: string; value: string }) => <div className="flex justify-between gap-2"><span>{t(label)}</span><span style={{ color: C.textPrimary }}>{value}</span></div>;

const FIELDS = {
  name_en: "Enter the name in English.", name_ar: "Enter the name in Arabic.", price: "Enter a price with at most 2 decimals.",
  points: "Enter whole points, zero or more.", branches_limit: "Enter a whole number, or leave it empty for no limit.",
  staff_limit: "Enter a whole number, or leave it empty for no limit.", features: "Write each feature in both languages, or remove it.",
};
const WHOLE = /^\d{1,5}$/;

function PlanDialog({ plan: p, onClose, onDone }: { plan?: Plan; onClose: () => void; onDone: (msg: string) => void }) {
  const [f, setF] = useState({
    name_en: p?.name.en ?? "", name_ar: p?.name.ar ?? "", description_en: p?.description.en ?? "", description_ar: p?.description.ar ?? "",
    price: p ? String(p.price) : "", package_type: p?.package_type ?? "individual" as string, type: p?.type ?? "prepaid" as string, duration_months: String(p?.duration_months ?? 1),
    points: p ? String(p.points) : "", branches_limit: String(p?.branches_limit ?? ""), staff_limit: String(p?.staff_limit ?? ""),
  });
  const [features, setFeatures] = useState(p?.features ?? []);
  const set = (key: keyof typeof f) => (v: string) => setF(prev => ({ ...prev, [key]: v }));
  const setFeature = (i: number, lang: "en" | "ar", v: string) => setFeatures(list => list.map((x, j) => (j === i ? { ...x, [lang]: v } : x)));
  const limit = (v: string) => (v.trim() === "" ? null : Number(v));
  const a = useCatalogueAction(() => catalogueApi.savePlan(p?.id ?? null, {
    name_en: f.name_en.trim(), name_ar: f.name_ar.trim(), description_en: f.description_en.trim() || null, description_ar: f.description_ar.trim() || null,
    price: f.price.trim(), package_type: f.package_type as Plan["package_type"], type: f.type as Plan["type"], duration_months: Number(f.duration_months),
    points: Number(f.points), branches_limit: limit(f.branches_limit), staff_limit: limit(f.staff_limit), features,
  }), () => { onDone(t("Plan saved.")); onClose(); }, "catalogue", FIELDS);

  function submit() {
    const problem = !f.name_en.trim() ? "name_en" : !f.name_ar.trim() ? "name_ar" : !/^\d{1,6}(\.\d{1,2})?$/.test(f.price.trim()) ? "price" : !/^\d{1,6}$/.test(f.points.trim()) ? "points"
      : f.branches_limit.trim() && !WHOLE.test(f.branches_limit.trim()) ? "branches_limit" : f.staff_limit.trim() && !WHOLE.test(f.staff_limit.trim()) ? "staff_limit"
      : features.some(x => !x.en.trim() || !x.ar.trim()) ? "features" : null;
    problem ? a.setError(t(FIELDS[problem])) : a.submit();
  }
  return (
    <ActionDialog open wide title={t(p ? "Edit plan" : "New plan")} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={submit}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Name in English"><Text value={f.name_en} onChange={set("name_en")} dir="ltr" maxLength={100} autoFocus /></Field>
        <Field label="Name in Arabic"><Text value={f.name_ar} onChange={set("name_ar")} dir="rtl" maxLength={100} /></Field>
        <Field label="Who can buy it"><Choice label="Who can buy it" value={f.package_type} onChange={set("package_type")} options={options(AUDIENCE)} /></Field>
        <Field label="Payment"><Choice label="Payment" value={f.type} onChange={set("type")} options={options(PAYMENT)} /></Field>
        <Field label="Price (EGP)" hint="Before tax."><Text value={f.price} onChange={set("price")} dir="ltr" inputMode="decimal" /></Field>
        <Field label="Length"><Choice label="Length" value={f.duration_months} onChange={set("duration_months")} options={options(MONTHS)} /></Field>
        <Field label="Points" hint="Providers spend points on bookings, services and staff."><Text value={f.points} onChange={set("points")} dir="ltr" inputMode="numeric" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Branches" hint="Empty means no limit."><Text value={f.branches_limit} onChange={set("branches_limit")} dir="ltr" inputMode="numeric" /></Field>
          <Field label="Staff" hint="Empty means no limit."><Text value={f.staff_limit} onChange={set("staff_limit")} dir="ltr" inputMode="numeric" /></Field>
        </div>
        <Field label="Description in English (optional)"><LongText value={f.description_en} onChange={set("description_en")} maxLength={500} dir="ltr" rows={2} /></Field>
        <Field label="Description in Arabic (optional)"><LongText value={f.description_ar} onChange={set("description_ar")} maxLength={500} dir="rtl" rows={2} /></Field>
      </div>
      <div className="space-y-2">
        <div className="text-xs font-semibold" style={{ color: C.textSecondary }}>{t("Features shown to providers")}</div>
        {features.map((x, i) => (
          <div key={i} className="flex gap-2 items-center">
            <Text value={x.en} onChange={v => setFeature(i, "en", v)} dir="ltr" maxLength={200} placeholder={t("English")} aria-label={`${t("English")} ${i + 1}`} />
            <Text value={x.ar} onChange={v => setFeature(i, "ar", v)} dir="rtl" maxLength={200} placeholder={t("Arabic")} aria-label={`${t("Arabic")} ${i + 1}`} />
            <button type="button" aria-label={`${t("Remove")} ${i + 1}`} onClick={() => setFeatures(list => list.filter((_, j) => j !== i))}><X size={15} color={C.textMuted} /></button>
          </div>
        ))}
        {features.length < 20 && <OutlineBtn small onClick={() => setFeatures(list => [...list, { en: "", ar: "" }])}><Plus size={12} /> {t("Add feature")}</OutlineBtn>}
      </div>
    </ActionDialog>
  );
}

function DeleteDialog({ plan, onClose, onDone }: { plan: Plan; onClose: () => void; onDone: (msg: string) => void }) {
  const a = useCatalogueAction(() => catalogueApi.deletePlan(plan.id), () => { onDone(t("Plan deleted.")); onClose(); }, "catalogue", {});
  return (
    <ActionDialog open danger title={`${t("Delete plan")}: ${inLanguage(plan.name)}`} confirmLabel={t("Delete plan")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}
      description={t("Providers can't choose it any more. It can't be brought back.")} />
  );
}
