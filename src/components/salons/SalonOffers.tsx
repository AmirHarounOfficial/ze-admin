// "Special offers" banners on the beauty screen of the customer app.
import React, { useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { OutlineBtn, PrimaryBtn, SkeletonRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock } from "@/components/ui/DataStates";
import { Choice, Field, Text, day } from "@/components/hr/shared";
import { Check, ImageField, LongText, Note, Thumb, inLanguage, useCatalogueAction } from "@/components/catalogue/shared";
import { salonsApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import type { SalonOffer, SalonRef } from "@/api/types";
import { SALONS_KEY, salonLabel } from "./shared";

const titleOf = (o: SalonOffer) => inLanguage({ en: o.title_en, ar: o.title_ar });

/** `salons`: regular salons only; the app leaves freelancers out of the banner. */
export function SalonOffers({ salons }: { salons: SalonRef[] }) {
  const { showToast } = useOutletContext<RootCtx>();
  const canEdit = useAuth().can("dashboard.bookings.salons.manage");
  const [editing, setEditing] = useState<SalonOffer | "new" | null>(null);
  const [deleting, setDeleting] = useState<SalonOffer | null>(null);
  const q = useQuery({ queryKey: [SALONS_KEY, "offers"], queryFn: salonsApi.offers });
  const cols = canEdit ? 6 : 5;

  return (
    <div className="space-y-4">
      <Note>{t("An offer only advertises a discount. What customers pay comes from the sale price that the salon sets on the service.")}</Note>
      {canEdit && <div className="flex justify-end"><PrimaryBtn small onClick={() => setEditing("new")}><Plus size={13} /> {t("New offer")}</PrimaryBtn></div>}
      {q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>{t("Offer")}</Th><Th>{t("Salon")}</Th><Th>{t("Discount")}</Th><Th>{t("Runs")}</Th><Th>{t("Status")}</Th>{canEdit && <Th>{t("Actions")}</Th>}</tr></thead>
          <tbody>
            {q.isPending && [1, 2, 3].map(i => <SkeletonRow key={i} cols={cols} />)}
            {q.data?.length === 0 && <EmptyRow cols={cols} label="No offers yet." />}
            {q.data?.map(o => (
              <tr key={o.id}>
                <Td><div className="flex items-center gap-2"><Thumb url={o.image_url} className="w-12 h-8 rounded-lg" /><span className="font-medium" dir="auto">{titleOf(o)}</span></div></Td>
                <Td>
                  <span className="block" dir="auto">{o.salon ? salonLabel(o.salon) : t("All salons")}</span>
                  {o.service && <span className="block text-xs" style={{ color: C.textMuted }} dir="auto">{salonLabel(o.service)}</span>}
                </Td>
                <Td mono>{o.discount_percentage === null ? "—" : `${o.discount_percentage}%`}</Td>
                <Td><span className="text-xs">{o.starts_on || o.ends_on ? <>{o.starts_on ? day(o.starts_on) : t("Now")} – {o.ends_on ? day(o.ends_on) : t("No end")}</> : t("Always")}</span></Td>
                <Td><StatusBadge status={o.status === "off" ? "inactive" : o.status} /></Td>
                {canEdit && (
                  <Td>
                    <div className="flex gap-1.5">
                      <OutlineBtn small onClick={() => setEditing(o)}><Pencil size={12} /> {t("Edit")}</OutlineBtn>
                      <OutlineBtn small onClick={() => setDeleting(o)}><Trash2 size={12} /> {t("Delete")}</OutlineBtn>
                    </div>
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </TableWrapper>
      )}
      {editing && <OfferDialog offer={editing === "new" ? undefined : editing} salons={salons} onClose={() => setEditing(null)} onDone={showToast} />}
      {deleting && <DeleteDialog offer={deleting} onClose={() => setDeleting(null)} onDone={showToast} />}
    </div>
  );
}

const FIELDS = {
  title_en: "Enter the title in English.", title_ar: "Enter the title in Arabic.", discount_percentage: "Enter a percentage from 1 to 100.",
  starts_on: "Choose a valid start date.", ends_on: "Choose an end date on or after the start date.",
  salon_id: "Choose a salon.", service_id: "Choose a service of this salon.", sort_order: "Enter a whole number from 0 to 9,999.",
};

function OfferDialog({ offer: o, salons, onClose, onDone }: { offer?: SalonOffer; salons: SalonRef[]; onClose: () => void; onDone: (msg: string) => void }) {
  const [f, setF] = useState({
    title_en: o?.title_en ?? "", title_ar: o?.title_ar ?? "", description_en: o?.description_en ?? "", description_ar: o?.description_ar ?? "",
    salon_id: String(o?.salon?.id ?? ""), service_id: String(o?.service?.id ?? ""), discount: o?.discount_percentage ? String(o.discount_percentage) : "",
    starts_on: o?.starts_on ?? "", ends_on: o?.ends_on ?? "", sort_order: String(o?.sort_order ?? 0),
  });
  const [active, setActive] = useState(o?.is_active ?? true);
  const [image, setImage] = useState<File | null>(null);
  const set = (key: keyof typeof f) => (v: string) => setF(p => ({ ...p, [key]: v }));
  const params = { salon_id: Number(f.salon_id), per_page: 100 };
  const services = useQuery({ queryKey: [SALONS_KEY, "services", params], queryFn: () => salonsApi.services(params), enabled: !!f.salon_id });
  const a = useCatalogueAction(
    () => salonsApi.saveOffer(o?.id ?? null, {
      title_en: f.title_en, title_ar: f.title_ar, description_en: f.description_en, description_ar: f.description_ar,
      salon_id: f.salon_id ? Number(f.salon_id) : null, service_id: f.service_id ? Number(f.service_id) : null, discount_percentage: f.discount ? Number(f.discount) : null,
      starts_on: f.starts_on || null, ends_on: f.ends_on || null, sort_order: Number(f.sort_order), is_active: active, image,
    }),
    () => { onDone(t("Offer saved.")); onClose(); }, SALONS_KEY, FIELDS);

  function submit() {
    if (!f.title_en.trim()) return a.setError(t(FIELDS.title_en));
    if (!f.title_ar.trim()) return a.setError(t(FIELDS.title_ar));
    if (f.discount && !(Number(f.discount) >= 1 && Number(f.discount) <= 100)) return a.setError(t(FIELDS.discount_percentage));
    if (f.starts_on && f.ends_on && f.ends_on < f.starts_on) return a.setError(t(FIELDS.ends_on));
    if (!/^\d{1,4}$/.test(f.sort_order.trim())) return a.setError(t(FIELDS.sort_order));
    a.submit();
  }
  // The saved service may be past the first 100, or removed since.
  const options = (services.data?.data ?? []).map(s => ({ value: String(s.id), label: salonLabel(s) }));
  if (o?.service && f.salon_id === String(o.salon?.id) && !options.some(x => x.value === String(o.service!.id))) options.unshift({ value: String(o.service.id), label: salonLabel(o.service) });
  return (
    <ActionDialog open wide title={t(o ? "Edit offer" : "New offer")} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={submit}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Title in English"><Text value={f.title_en} onChange={set("title_en")} dir="ltr" maxLength={255} autoFocus /></Field>
        <Field label="Title in Arabic"><Text value={f.title_ar} onChange={set("title_ar")} dir="rtl" maxLength={255} /></Field>
        <Field label="Salon">
          <Choice label="Salon" value={f.salon_id} onChange={v => setF(p => ({ ...p, salon_id: v, service_id: "" }))} options={[{ value: "", label: t("All salons") }, ...salons.map(s => ({ value: String(s.id), label: salonLabel(s) }))]} />
        </Field>
        {f.salon_id ? (
          <Field label="Service (optional)"><Choice label="Service (optional)" value={f.service_id} onChange={set("service_id")} options={[{ value: "", label: t("Any service") }, ...options]} /></Field>
        ) : <div className="hidden sm:block" />}
        <Field label="Discount % (optional)"><Text value={f.discount} onChange={set("discount")} dir="ltr" inputMode="decimal" maxLength={5} /></Field>
        <Field label="Position" hint="Lower numbers come first."><Text value={f.sort_order} onChange={set("sort_order")} dir="ltr" inputMode="numeric" maxLength={4} /></Field>
        <Field label="First day (optional)"><Text type="date" value={f.starts_on} onChange={set("starts_on")} dir="ltr" /></Field>
        <Field label="Last day (optional)"><Text type="date" value={f.ends_on} onChange={set("ends_on")} dir="ltr" min={f.starts_on || undefined} /></Field>
        <Field label="Description in English (optional)"><LongText value={f.description_en} onChange={set("description_en")} maxLength={1000} dir="ltr" /></Field>
        <Field label="Description in Arabic (optional)"><LongText value={f.description_ar} onChange={set("description_ar")} maxLength={1000} dir="rtl" /></Field>
      </div>
      <ImageField label="Picture" current={o?.image_url} file={image} onPick={setImage} onError={a.setError} />
      <Check label="Show this offer in the app" checked={active} onChange={setActive} />
    </ActionDialog>
  );
}

function DeleteDialog({ offer, onClose, onDone }: { offer: SalonOffer; onClose: () => void; onDone: (msg: string) => void }) {
  const a = useCatalogueAction(() => salonsApi.deleteOffer(offer.id), () => { onDone(t("Offer deleted.")); onClose(); }, SALONS_KEY, {});
  return (
    <ActionDialog open danger title={`${t("Delete offer")}: ${titleOf(offer)}`} confirmLabel={t("Delete offer")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}
      description={t("It can't be brought back. To hide it for now, edit it and turn it off instead.")} />
  );
}
