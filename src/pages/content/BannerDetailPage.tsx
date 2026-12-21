import React, { useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, RefreshCw, Save } from "lucide-react";
import { C, _lang } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { BackBtn, DetailHeader, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { FieldLabel, inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { contentApi, type BannerInput } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { useAuth } from "@/api/useAuth";
import { dateTime } from "@/api/format";
import type { AppModule, Banner } from "@/api/types";
import { LINK_TYPE_LABELS } from "./BannersPage";

const MAX_IMAGE_MB = 5;

const LINK_HINTS: Record<Banner["link_type"], string> = {
  module: "Pick the module the banner opens.",
  service: "Enter the service ID (from the provider's service list).",
  provider: "Enter the provider ID (from the provider registry).",
  external: "Enter a full web address starting with https://.",
};

function inMonths(n: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + n);
  return d.toISOString().slice(0, 10);
}

export function BannerDetailPage() {
  const { id = "new" } = useParams();
  const creating = id === "new";
  // Modules come with any banner request; the list endpoint is used for a new banner.
  const existing = useQuery({ queryKey: ["content", "banner", id], queryFn: () => contentApi.banner(id), enabled: !creating });
  const listing = useQuery({ queryKey: ["content", "banners"], queryFn: contentApi.banners, enabled: creating });
  const source = creating ? listing : existing;

  if (source.isPending) return <LoadingBlock height={320} />;
  if (source.isError) return <div className="space-y-4"><BackBtn to="/support/banners" /><ErrorBlock error={source.error} onRetry={() => source.refetch()} /></div>;

  const banner = creating ? null : (existing.data!.data as Banner);
  return <BannerForm key={banner?.updated_at ?? "new"} banner={banner} modules={source.data.meta.modules} />;
}

function BannerForm({ banner, modules }: { banner: Banner | null; modules: AppModule[] }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const canEdit = can("dashboard.content.banners.manage");

  const [form, setForm] = useState<Omit<BannerInput, "image">>({
    available_until: banner?.available_until ?? inMonths(1),
    link_type: banner?.link_type ?? "module",
    link: banner?.link ?? "",
    module_id: banner?.module_id ?? null,
    is_prom: banner?.is_prom ?? false,
  });
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(banner?.image_url ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => { if (image && preview) URL.revokeObjectURL(preview); }, [image, preview]);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm(f => ({ ...f, [key]: value }));
    setErrors(e => ({ ...e, [key]: "" }));
  };
  const moduleName = (m: AppModule) => (_lang === "ar" ? m.name_ar : m.name_en) || m.name_en;

  const save = useMutation({
    mutationFn: (input: BannerInput) => banner ? contentApi.updateBanner(banner.id, input) : contentApi.createBanner(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["content", "banners"] });
      queryClient.invalidateQueries({ queryKey: ["content", "banner"] });
      showToast(t(banner ? "Banner saved." : "Banner created."));
      navigate("/support/banners");
    },
    onError: err => {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        setErrors(Object.fromEntries(Object.entries(err.fieldErrors).map(([k, v]) => [k, t(v[0])])));
        setError(null);
      } else {
        setError(err instanceof ApiError ? t(err.message) : t("Something went wrong"));
      }
    },
  });

  function pickImage(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { setErrors(e => ({ ...e, image: t("Use a JPG, PNG or WebP image.") })); return; }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) { setErrors(e => ({ ...e, image: t("The image must be 5 MB or smaller.") })); return; }
    setImage(file);
    setPreview(URL.createObjectURL(file));
    setErrors(e => ({ ...e, image: "" }));
  }

  function submit() {
    const next: Record<string, string> = {};
    if (!banner && !image) next.image = t("Choose an image.");
    if (!form.available_until) next.available_until = t("Choose an end date.");
    if (!form.link.trim()) next.link = t(form.link_type === "module" ? "Pick a module." : "This field is required.");
    if (Object.values(next).some(Boolean)) { setErrors(next); return; }
    save.mutate({ ...form, link: form.link.trim(), image });
  }

  const fieldError = (key: string) => errors[key] ? <div className="text-[11px] mt-1" style={{ color: C.red }}>{errors[key]}</div> : null;

  return (
    <div className="space-y-4">
      <BackBtn to="/support/banners" />
      <DetailHeader title={banner ? "Edit banner" : "New banner"} id={banner ? `#${banner.id}` : "—"} badge={banner?.status}
        subtitle={banner ? `${t("Last changed")} ${dateTime(banner.updated_at)}` : undefined} />

      <form className="grid grid-cols-1 lg:grid-cols-2 gap-4" onSubmit={e => { e.preventDefault(); if (canEdit && !save.isPending) submit(); }}>
        <div className="rounded-xl border p-5 space-y-3" style={{ background: C.card, borderColor: C.border }}>
          <FieldLabel>{t("Image")}</FieldLabel>
          <label className="block aspect-[2/1] rounded-lg border-2 border-dashed overflow-hidden cursor-pointer"
            style={{ borderColor: errors.image ? C.red : C.border, background: C.bg }}>
            {preview
              ? <img src={preview} alt="" className="w-full h-full object-cover" />
              : <span className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs" style={{ color: C.textMuted }}>
                  <ImagePlus size={22} /> {t("Click to choose an image")}
                </span>}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={!canEdit}
              onChange={e => pickImage(e.target.files?.[0])} />
          </label>
          {fieldError("image")}
          <div className="text-[11px]" style={{ color: C.textMuted }}>
            {t("JPG, PNG or WebP, up to 5 MB. A wide image (about 2:1) fits the app carousel best.")}
            {banner && ` ${t("Leave it as is to keep the current image.")}`}
          </div>
        </div>

        <div className="rounded-xl border p-5 space-y-4" style={{ background: C.card, borderColor: C.border }}>
          <div>
            <FieldLabel>{t("Where it shows")}</FieldLabel>
            <div className="grid grid-cols-2 gap-2">
              {([false, true] as const).map(prom => (
                <button type="button" key={String(prom)} disabled={!canEdit} onClick={() => set("is_prom", prom)}
                  className="px-3 py-2 rounded-lg border text-xs font-semibold"
                  style={{ borderColor: form.is_prom === prom ? C.gold : C.border, color: form.is_prom === prom ? C.gold : C.textSecondary, background: C.bg }}>
                  {t(prom ? "Promotions screen" : "Home carousel")}
                </button>
              ))}
            </div>
          </div>

          <div>
            <FieldLabel>{t("Show in")}</FieldLabel>
            <select value={form.module_id ?? ""} disabled={!canEdit} onChange={e => set("module_id", e.target.value ? Number(e.target.value) : null)}
              className={inputCls} style={inputStyle()}>
              <option value="">{t("All modules")}</option>
              {modules.map(m => <option key={m.id} value={m.id}>{moduleName(m)}{m.is_active ? "" : ` (${t("inactive")})`}</option>)}
            </select>
            {fieldError("module_id")}
          </div>

          <div>
            <FieldLabel>{t("When tapped")}</FieldLabel>
            <select value={form.link_type} disabled={!canEdit} onChange={e => { set("link_type", e.target.value as Banner["link_type"]); set("link", ""); }}
              className={inputCls} style={inputStyle()}>
              {(Object.keys(LINK_TYPE_LABELS) as Banner["link_type"][]).map(k => <option key={k} value={k}>{t(LINK_TYPE_LABELS[k])}</option>)}
            </select>
          </div>

          <div>
            {form.link_type === "module" ? (
              <select value={form.link} disabled={!canEdit} onChange={e => set("link", e.target.value)} aria-label={t("Module")}
                className={inputCls} style={inputStyle()}>
                <option value="">{t("Pick a module")}</option>
                {modules.map(m => <option key={m.id} value={String(m.id)}>{moduleName(m)}</option>)}
              </select>
            ) : (
              <input value={form.link} disabled={!canEdit} onChange={e => set("link", e.target.value)} dir="ltr" maxLength={500}
                inputMode={form.link_type === "external" ? "url" : "numeric"}
                placeholder={form.link_type === "external" ? "https://" : t("ID")} aria-label={t("Link")}
                className={inputCls} style={inputStyle()} />
            )}
            {fieldError("link")}
            <div className="text-[11px] mt-1" style={{ color: C.textMuted }}>{t(LINK_HINTS[form.link_type])}</div>
          </div>

          <div>
            <FieldLabel>{t("Show until")}</FieldLabel>
            <input type="date" value={form.available_until} disabled={!canEdit} onChange={e => set("available_until", e.target.value)}
              className={inputCls} style={inputStyle()} />
            {fieldError("available_until")}
            <div className="text-[11px] mt-1" style={{ color: C.textMuted }}>{t("The banner stops showing after this day.")}</div>
          </div>

          {error && <div className="text-xs px-3 py-2 rounded-lg" style={{ background: C.redLight, color: C.red }}>{error}</div>}

          {canEdit ? (
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => navigate("/support/banners")} disabled={save.isPending}
                className="px-3.5 py-2 rounded-lg border text-xs font-semibold" style={{ borderColor: C.border, color: C.textPrimary }}>
                {t("Cancel")}
              </button>
              <button type="submit" disabled={save.isPending}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white"
                style={{ background: C.gold, opacity: save.isPending ? 0.7 : 1 }}>
                {save.isPending ? <RefreshCw size={13} className="animate-spin" /> : <Save size={13} />}
                {t(banner ? "Save changes" : "Create banner")}
              </button>
            </div>
          ) : (
            <div className="text-xs" style={{ color: C.textMuted }}>
              {banner && <StatusBadge status={banner.status} />} {t("You can view banners but not change them.")}
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
