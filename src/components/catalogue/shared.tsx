// Pieces shared by the marketing and catalogue pages.
import React, { useEffect, useState } from "react";
import { ImageOff, ImagePlus } from "lucide-react";
import { C, _lang } from "@/theme";
import { t } from "@/i18n";
import { ApiError } from "@/api/client";
import { Choice, useHrAction } from "@/components/hr/shared";
import type { AppModule } from "@/api/types";

const MAX_IMAGE_MB = 5;

/** Refusals arrive as English sentences with an Arabic translation here; field errors are worded by the page. */
export function useCatalogueAction<T>(run: () => Promise<T>, onDone: (result: T) => void, queryKey: string, fields: Record<string, string>) {
  return useHrAction(run, onDone, queryKey, err => {
    if (!(err instanceof ApiError)) return t("Something went wrong");
    if (err.status === 429) return t("Too many attempts. Wait a minute and try again.");
    const field = Object.keys(err.fieldErrors)[0];
    return t((field && fields[field.split(".")[0]]) || (field && err.fieldErrors[field][0]) || err.message);
  });
}

/** `both` may miss a language: older rows were saved with one. */
export const inLanguage = (both: { en: string | null; ar: string | null }) => (_lang === "ar" ? both.ar || both.en : both.en || both.ar) || "—";

export const moduleName = (m: Pick<AppModule, "name_en" | "name_ar">) => inLanguage({ en: m.name_en, ar: m.name_ar });

export function ModuleChoice({ modules, value, onChange, empty, className }: {
  modules: AppModule[]; value: string; onChange: (v: string) => void; empty?: string; className?: string;
}) {
  return (
    <Choice label="Module" value={value} onChange={onChange} className={className}
      options={[...(empty ? [{ value: "", label: t(empty) }] : []), ...modules.map(m => ({ value: String(m.id), label: moduleName(m) + (m.is_active ? "" : ` (${t("inactive")})`) }))]} />
  );
}

/** Picks one image and shows it; `current` is the saved one. */
export function ImageField({ label, current, file, onPick, onError }: {
  label: string; current?: string | null; file: File | null; onPick: (f: File) => void; onError: (msg: string) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const shown = preview ?? current;

  function pick(f: File | undefined) {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) onError(t("Use a JPG, PNG or WebP image."));
    else if (f.size > MAX_IMAGE_MB * 1024 * 1024) onError(t("The image must be 5 MB or smaller."));
    else onPick(f);
  }
  return (
    <div>
      <span className="text-xs font-semibold block mb-1.5" style={{ color: C.textSecondary }}>{t(label)}</span>
      <label className="flex items-center gap-3 rounded-lg border border-dashed p-2 cursor-pointer focus-within:ring-2" style={{ borderColor: C.border, background: C.bg }}>
        <span className="w-14 h-14 rounded-lg overflow-hidden flex items-center justify-center shrink-0" style={{ background: C.card }}>
          {shown ? <img src={shown} alt="" className="w-full h-full object-contain" /> : <ImagePlus size={18} color={C.textMuted} />}
        </span>
        <span className="text-xs" style={{ color: C.textSecondary }}>
          {t(shown ? "Click to choose another image" : "Click to choose an image")}
          <span className="block text-[11px]" style={{ color: C.textMuted }}>{t("JPG, PNG or WebP, up to 5 MB.")}</span>
        </span>
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => pick(e.target.files?.[0])} />
      </label>
    </div>
  );
}

export function Check({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-2 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="mt-0.5" />
      <span className="text-sm" style={{ color: C.textPrimary }}>
        {t(label)}
        {hint && <span className="block text-[11px]" style={{ color: C.textMuted }}>{t(hint)}</span>}
      </span>
    </label>
  );
}

export function LongText({ value, onChange, maxLength, rows = 3, dir = "auto" }: { value: string; onChange: (v: string) => void; maxLength: number; rows?: number; dir?: string }) {
  return (
    <textarea value={value} onChange={e => onChange(e.target.value)} maxLength={maxLength} rows={rows} dir={dir}
      className="w-full px-3 py-2 rounded-lg border text-sm outline-none" style={{ borderColor: C.border, background: C.bg, color: C.textPrimary }} />
  );
}

export function Note({ children }: { children: React.ReactNode }) {
  return <div className="text-xs px-3 py-2.5 rounded-lg" style={{ background: C.orangeLight, color: C.orange }}>{children}</div>;
}

/** A stored picture, or an icon when there is none or its file is gone. */
export function Thumb({ url, className, contain }: { url: string | null; className: string; contain?: boolean }) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <div className={`${className} overflow-hidden shrink-0 flex items-center justify-center`} style={{ background: C.bg }}>
      {url && url !== broken
        ? <img src={url} alt="" loading="lazy" onError={() => setBroken(url)} className={`w-full h-full ${contain ? "object-contain" : "object-cover"}`} />
        : <ImageOff size={16} color={C.textMuted} />}
    </div>
  );
}
