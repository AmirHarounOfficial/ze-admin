// Pieces shared by the provider plan pages: labels, the feature library and the card preview.
import React from "react";
import { CalendarDays, Check as Tick, Layers, X, Zap } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { money, num } from "@/api/format";
import type { AppModule, Localized, Plan } from "@/api/types";
import { inLanguage, moduleName } from "./shared";

export const PLANS_URL = "/catalogue/plans";

/** The provider app can only ask for plans of these lengths. */
export const MONTHS: Record<string, string> = { 1: "1 month", 3: "3 months", 6: "6 months", 12: "1 year" };
export const AUDIENCE: Record<Plan["package_type"], string> = { individual: "Individuals", company: "Companies and centers" };
export const PAYMENT: Record<Plan["type"], string> = { prepaid: "Paid in advance", postpaid: "Paid afterwards" };
export const lengthLabel = (months: number) => t(MONTHS[months] ?? `${months} months`);

/** Ready-made lines by module ID; module IDs are fixed on the server. "all" fits every plan. */
export const FEATURE_LIBRARY: { module: number | "all"; en: string; ar: string }[] = [
  { module: "all", en: "Priority support", ar: "دعم فني بأولوية" },
  { module: "all", en: "Performance reports", ar: "تقارير الأداء" },
  { module: 1, en: "Receive home cleaning requests", ar: "استقبال طلبات تنظيف المنزل" },
  { module: 1, en: "Repair and maintenance bookings", ar: "حجوزات الإصلاح والصيانة" },
  { module: 1, en: "Home improvement jobs", ar: "أعمال تحسين المنزل" },
  { module: 2, en: "Car wash bookings", ar: "حجوزات غسيل السيارات" },
  { module: 2, en: "Car maintenance requests", ar: "طلبات صيانة السيارات" },
  { module: 3, en: "List properties for rent", ar: "عرض العقارات للإيجار" },
  { module: 3, en: "Viewing appointments", ar: "مواعيد معاينة العقارات" },
  { module: 3, en: "Receive rental applications", ar: "استقبال طلبات الإيجار" },
  { module: 4, en: "Table reservations", ar: "حجوزات الطاولات" },
  { module: 4, en: "Floor plan management", ar: "إدارة مخطط الصالة" },
  { module: 5, en: "Receive parcel deliveries", ar: "استقبال طلبات توصيل الطرود" },
  { module: 5, en: "Shipment tracking", ar: "تتبع الشحنات" },
  { module: 5, en: "Express delivery", ar: "التوصيل السريع" },
  { module: 6, en: "Emergency roadside requests", ar: "طلبات المساعدة الطارئة على الطريق" },
  { module: 6, en: "Local errands and tasks", ar: "المهام والخدمات المحلية" },
  { module: 7, en: "Receive food orders", ar: "استقبال طلبات الطعام" },
  { module: 7, en: "Live order tracking", ar: "تتبع الطلبات لحظيًا" },
];

export const sameFeature = (a: Localized, b: Localized) => a.en === b.en && a.ar === b.ar;

export function Pill({ children, tone = "purple" }: { children: React.ReactNode; tone?: "purple" | "plain" }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
      style={tone === "purple" ? { background: C.purpleLight, color: C.purple } : { background: C.bg, color: C.textSecondary, border: `1px solid ${C.border}` }}>{children}</span>
  );
}

export interface CardPlan {
  name: Localized;
  description: Localized;
  price: number;
  duration_months: number;
  points: number;
  package_type: Plan["package_type"];
  features: Localized[];
}

/** How the plan reads as a card. With `onRemove`, its features can be taken off. */
export function PlanCard({ plan: p, modules, onRemove, dropping }: { plan: CardPlan; modules: AppModule[]; onRemove?: (index: number) => void; dropping?: boolean }) {
  return (
    <div className="rounded-2xl border overflow-hidden shadow-sm" style={{ background: C.card, borderColor: dropping ? C.purple : C.border }}>
      <div className="h-2" style={{ background: "linear-gradient(90deg, #7C3AED, #6366F1)" }} />
      <div className="p-5 space-y-4 text-center">
        <span className="w-12 h-12 mx-auto rounded-2xl flex items-center justify-center" style={{ background: "linear-gradient(135deg, #7C3AED, #5B21B6)" }}><Zap size={22} color="#fff" /></span>
        <div className="space-y-1.5">
          <div className="text-lg font-bold break-words" dir="auto" style={{ color: C.textPrimary }}>{p.name.en || p.name.ar ? inLanguage(p.name) : t("New plan")}</div>
          {(p.description.en || p.description.ar) && <p className="text-xs break-words" dir="auto" style={{ color: C.textSecondary }}>{inLanguage(p.description)}</p>}
          <Pill>{t(AUDIENCE[p.package_type])}</Pill>
        </div>
        <div>
          <span className="text-3xl font-bold" style={{ color: C.textPrimary }}>{money(p.price)}</span>
          <div className="text-xs mt-1 flex items-center justify-center gap-1" style={{ color: C.textMuted }}><CalendarDays size={12} /> {lengthLabel(p.duration_months)} · {t("before tax")}</div>
        </div>
        <div className="rounded-xl px-4 py-3 flex items-center gap-3 text-start" style={{ background: C.purpleLight }}>
          <Zap size={18} color={C.purple} className="shrink-0" />
          <div><div className="text-[11px]" style={{ color: C.purple }}>{t("Points balance")}</div><b style={{ color: C.textPrimary }}>{num(p.points)} {t("points")}</b></div>
        </div>
        <div className="space-y-2">
          <div className="text-[11px]" style={{ color: C.textMuted }}>{t("Modules")}</div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {modules.length ? modules.map(m => <Pill key={m.id}>{moduleName(m)}</Pill>) : <Pill><Layers size={11} /> {t("All modules")}</Pill>}
          </div>
        </div>
        {(p.features.length > 0 || onRemove) && (
          <div className="border-t pt-3 text-start space-y-2" style={{ borderColor: C.border }}>
            <div className="text-[11px]" style={{ color: C.textMuted }}>{t("Included features")}{p.features.length > 0 && ` (${num(p.features.length)})`}</div>
            {p.features.map((f, i) => (
              <div key={i} className="flex items-start gap-2 text-xs" style={{ color: C.textPrimary }}>
                <Tick size={14} color={C.green} className="shrink-0 mt-0.5" /><span className="flex-1 break-words" dir="auto">{inLanguage(f)}</span>
                {onRemove && <button type="button" aria-label={`${t("Remove")}: ${inLanguage(f)}`} onClick={() => onRemove(i)}><X size={14} color={C.red} /></button>}
              </div>
            ))}
            {onRemove && (
              <div className="rounded-xl border-2 border-dashed p-4 text-center text-xs" style={{ borderColor: dropping ? C.purple : C.border, color: dropping ? C.purple : C.textMuted }}>{t("Drag features here, or press + in the library")}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
