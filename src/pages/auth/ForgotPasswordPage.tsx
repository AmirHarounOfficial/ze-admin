import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import {
  KeyRound, Info, ChevronLeft, Globe
} from "lucide-react";
import { C, _lang, setLang, applyTheme } from "@/theme";
import { t } from "@/i18n";
import { ImageWithFallback } from "@/app/components/figma/ImageWithFallback";
import zeTimeLogo from "@/imports/ZETIME_Logo_Symbol.png";

export function ForgotPasswordPage({ onBack }: { prefillEmail?: string; onBack?: () => void } = {}) {
  const navigate = useNavigate();
  const [lang, setLangState] = useState<"en" | "ar">(_lang);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setTimeout(() => setMounted(true), 50); }, []);

  function handleSwitchLang(newLang: "en" | "ar") {
    if (lang === newLang) return;
    setLang(newLang);
    applyTheme();
    setLangState(newLang);
  }


  return (
    <div
      key={lang}
      className="min-h-screen flex relative"
      style={{
        background: C.bg,
        direction: lang === "ar" ? "rtl" : "ltr",
        fontFamily: lang === "ar" ? "'Alexandria', 'Inter', sans-serif" : "'Satoshi', 'Inter', sans-serif",
      }}
    >
      {/* Top language switch */}
      <div className="absolute top-5 end-6 z-20 flex items-center gap-2">
        <div
          className="flex items-center p-1 rounded-xl border shadow-sm"
          style={{ borderColor: C.border, background: C.card }}
        >
          <button
            type="button"
            onClick={() => handleSwitchLang("en")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer"
            style={{
              background: lang === "en" ? C.sidebar : "transparent",
              color: lang === "en" ? "#fff" : C.textSecondary,
            }}
          >
            <span>English</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchLang("ar")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer"
            style={{
              background: lang === "ar" ? C.gold : "transparent",
              color: lang === "ar" ? "#fff" : C.textSecondary,
            }}
          >
            <Globe size={13} />
            <span>العربية</span>
          </button>
        </div>
      </div>

      {/* Left brand panel */}
      <div className="hidden lg:flex flex-col w-[480px] shrink-0 relative overflow-hidden"
        style={{ background: C.sidebar }}>
        <div className="absolute inset-0 opacity-5" style={{
          backgroundImage: `linear-gradient(${C.sidebarLabel} 1px, transparent 1px), linear-gradient(90deg, ${C.sidebarLabel} 1px, transparent 1px)`,
          backgroundSize: "48px 48px",
        }} />
        <div className="relative z-10 flex flex-col h-full p-10">
          <div className="flex items-center gap-3">
            <ImageWithFallback src={zeTimeLogo} alt="ZeTime" className="w-9 h-9 object-contain" />
            <span className="text-xl font-bold" style={{ color: "#fff" }}>
              {_lang === "ar" ? <>زي <span style={{ color: C.gold }}>تايم</span></> : <>Ze<span style={{ color: C.gold }}>Time</span></>}
            </span>
          </div>
          <div className="mt-auto mb-auto space-y-6">
            <div className="text-3xl font-bold leading-snug" style={{ color: "#fff" }}>{t("Account")}<br /><span style={{ color: C.gold }}>{t("recovery.")}</span>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: C.sidebarText }}>{t("Admin passwords are reset by a super admin from Access Control. Each reset is recorded in the audit log.")}</p>
          </div>
          <div className="text-xs" style={{ color: "#ffffff40" }}>ZeTime Platform · Security Layer v4.1</div>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className={`w-full max-w-sm transition-all duration-500 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
          <div className="mb-7">
            <button onClick={() => { if (onBack) onBack(); else navigate("/login"); }} className="flex items-center gap-1 text-xs mb-6" style={{ color: C.textMuted }}>
              <ChevronLeft size={14} />{t("Back to sign in")}</button>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
              style={{ background: C.goldLight, color: C.gold }}>
              <KeyRound size={22} />
            </div>
            <h1 className="text-2xl font-bold mb-1" style={{ color: C.textPrimary }}>{t("Forgot your password?")}</h1>
            <p className="text-sm leading-relaxed" style={{ color: C.textSecondary }}>{t("Admin passwords are not reset by email. Ask a super admin to set a new password for your account.")}</p>
          </div>

          <div className="text-left space-y-3 mb-7">
            {[
              t("Contact a super admin of the ZeTime console."),
              t("They open System → Access Control, find your account and choose Edit to set a new password."),
              t("Sign in with the new password, then change it from your profile menu → Account Security."),
            ].map((s, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center text-xs font-bold mt-0.5"
                  style={{ background: C.sidebar, color: C.gold }}>
                  {i + 1}
                </div>
                <p className="text-sm leading-snug" style={{ color: C.textSecondary }}>{s}</p>
              </div>
            ))}
          </div>

          <button onClick={() => { if (onBack) onBack(); else navigate("/login"); }}
            className="w-full py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all"
            style={{ background: C.sidebar, color: "#fff", boxShadow: `0 4px 14px ${C.sidebar}44` }}>
            <ChevronLeft size={14} />{t("Back to Sign In")}</button>

          <div className="mt-5 flex items-start gap-2.5 px-4 py-3 rounded-xl"
            style={{ background: C.bg, border: `1px solid ${C.border}` }}>
            <Info size={13} style={{ color: C.textMuted, marginTop: 1 }} className="shrink-0" />
            <p className="text-xs leading-relaxed" style={{ color: C.textMuted }}>{t("Every password change made by a super admin is recorded in the audit log.")}</p>
          </div>

          <p className="text-center text-xs mt-8" style={{ color: C.textMuted }}>
            ZeTime Platform · Admin Console v4.1.0
          </p>
        </div>
      </div>
    </div>
  );
}
