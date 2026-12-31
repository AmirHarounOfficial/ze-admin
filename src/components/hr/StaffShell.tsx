// Layout of the staff area and the public support form: a plain phone-first page with language and theme switches. Not the admin shell.
import React, { useState } from "react";
import { LogOut, Moon, RefreshCw, Sun, AlertCircle } from "lucide-react";
import { C, _dark, _lang, applyTheme, setDark, setLang } from "@/theme";
import { t } from "@/i18n";
import { ImageWithFallback } from "@/app/components/figma/ImageWithFallback";
import zeTimeLogo from "@/imports/ZETIME_Logo_Symbol.png";

export function StaffShell({ children, onSignOut, title = "ZeTime staff" }: { children: React.ReactNode; onSignOut?: () => void; title?: string }) {
  const [, setVersion] = useState(0);
  const change = (fn: () => void) => () => { fn(); applyTheme(); setVersion(v => v + 1); };
  const btn = "h-10 min-w-10 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5";
  const style = { borderColor: C.border, background: C.card, color: C.textPrimary };
  return (
    <div className="min-h-screen" dir={_lang === "ar" ? "rtl" : "ltr"}
      style={{ background: C.bg, colorScheme: _dark ? "dark" : "light", fontFamily: _lang === "ar" ? "'Alexandria', 'Inter', sans-serif" : "'Satoshi', 'Inter', sans-serif" }}>
      <header className="border-b" style={{ background: C.card, borderColor: C.border }}>
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center gap-2">
          <ImageWithFallback src={zeTimeLogo} alt="ZeTime" className="w-8 h-8 object-contain" />
          <span className="flex-1 text-sm font-bold" style={{ color: C.textPrimary }}>{t(title)}</span>
          <button className={btn} style={style} onClick={change(() => setLang(_lang === "ar" ? "en" : "ar"))} lang={_lang === "ar" ? "en" : "ar"}>{_lang === "ar" ? "English" : "العربية"}</button>
          <button className={btn} style={style} onClick={change(() => setDark(!_dark))} aria-label={t(_dark ? "Light mode" : "Dark mode")}>{_dark ? <Sun size={16} /> : <Moon size={16} />}</button>
          {onSignOut && <button className={btn} style={style} onClick={onSignOut} aria-label={t("Sign out")}><LogOut size={16} className="rtl:rotate-180" /></button>}
        </div>
      </header>
      {/* The key redraws the page in the new language and colours, so `children` must be one component. */}
      <main className="max-w-2xl mx-auto px-4 py-5"><React.Fragment key={`${_lang}${_dark}`}>{children}</React.Fragment></main>
    </div>
  );
}

/** 16px text, so phones don't zoom into the field. */
export const staffInput = "w-full px-3 py-3 rounded-xl border text-base outline-none";

export function StaffButton({ children, busy, onClick, type = "button" }: { children: React.ReactNode; busy?: boolean; onClick?: () => void; type?: "button" | "submit" }) {
  return (
    <button type={type} disabled={busy} onClick={onClick} className="w-full py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2" style={{ background: C.gold, color: "#fff", opacity: busy ? 0.7 : 1 }}>
      {busy && <RefreshCw size={14} className="animate-spin" />}{children}
    </button>
  );
}

export function StaffError({ children }: { children: React.ReactNode }) {
  return <div role="alert" className="flex items-start gap-2 text-sm px-3 py-2.5 rounded-xl" style={{ background: C.redLight, color: C.red }}><AlertCircle size={15} className="shrink-0 mt-0.5" /> {children}</div>;
}
