// Display helpers for API values (money, dates, localized labels).
import { _lang } from "@/theme";
import { t } from "@/i18n";
import type { Localized, Metric, VerticalKey } from "./types";

/** Arabic words with English digits (0-9), never ٠-٩. Use it for every Intl call. */
export const locale = () => (_lang === "ar" ? "ar-EG-u-nu-latn" : "en-US");

/** "٠١٢" typed on an Arabic keyboard → "012". */
export const englishDigits = (s: string) => s.replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x660));

export function money(value: number | null | undefined, currency = "EGP", compact = false): string {
  if (value === null || value === undefined) return "—";
  // Intl throws on anything but a three-letter code, which would take the whole page down.
  if (!/^[A-Za-z]{3}$/.test(currency)) return `${num(value)} ${currency ?? ""}`.trim();
  return new Intl.NumberFormat(locale(), {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 1 : 2,
  }).format(value);
}

export function num(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat(locale()).format(value);
}

/** The date, or null when it is empty or unreadable. Old rows can hold MySQL's "0000-00-00", and Intl throws on it. */
export function parseDate(iso: string | null | undefined): Date | null {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
}

export function dateTime(iso: string | null | undefined): string {
  const d = parseDate(iso);
  return d ? new Intl.DateTimeFormat(locale(), { dateStyle: "medium", timeStyle: "short" }).format(d) : "—";
}

export function date(iso: string | null | undefined): string {
  const d = parseDate(iso);
  return d ? new Intl.DateTimeFormat(locale(), { dateStyle: "medium" }).format(d) : "—";
}

/** "5 min ago", "3 h ago", "2 d ago" in the current language; a plain date after a month. */
export function ago(iso: string | null | undefined): string {
  const d = parseDate(iso);
  if (!d) return "—";
  const minutes = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
  if (minutes > 60 * 24 * 30) return date(iso);
  const rtf = new Intl.RelativeTimeFormat(locale(), { numeric: "auto", style: "short" });
  if (minutes < 60) return rtf.format(-minutes, "minute");
  if (minutes < 60 * 24) return rtf.format(-Math.round(minutes / 60), "hour");
  return rtf.format(-Math.round(minutes / (60 * 24)), "day");
}

/** "45 min", "3.2 h", "1.5 days" for a duration in minutes. */
export function duration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return "—";
  if (minutes < 60) return `${Math.round(minutes)} ${t("min")}`;
  if (minutes < 60 * 24) return `${(minutes / 60).toFixed(1)} ${t("hours")}`;
  return `${(minutes / 60 / 24).toFixed(1)} ${t("days")}`;
}

export function localized(value: Localized | string | null | undefined): string {
  if (!value) return "—";
  return typeof value === "string" ? value : (_lang === "ar" ? value.ar : value.en) || value.en;
}

/** "+12.5%" and whether that is good news. `lowerIsBetter` for e.g. cancellation rate. */
export function trendOf(metric: Metric, lowerIsBetter = false): { trend: string | null; trendUp: boolean } {
  if (metric.change_pct === null || metric.change_pct === undefined) return { trend: null, trendUp: true };
  const up = metric.change_pct >= 0;
  return {
    trend: `${up ? "+" : ""}${metric.change_pct}%`,
    trendUp: lowerIsBetter ? !up : up,
  };
}

const VERTICAL_LABELS: Record<VerticalKey, string> = {
  services: "Services",
  property: "Property Rentals",
  food: "Food Delivery",
  parcel: "Parcel Delivery",
  restaurant: "Restaurant Bookings",
  salon: "Beauty Salons",
};

export function verticalLabel(key: VerticalKey): string {
  return t(VERTICAL_LABELS[key] ?? key);
}

export const VERTICAL_COLORS: Record<VerticalKey, string> = {
  services: "#2563EB",
  property: "#7C3AED",
  food: "#DB8C00",
  parcel: "#06854d",
  restaurant: "#EF4444",
  salon: "#DB2777",
};

const CODE_LABELS: Record<string, string> = {
  bank_transfer: "Bank transfer",
  instapay: "InstaPay",
  cash: "Cash",
  card: "Card",
  wallet: "Wallet",
  online: "Online payment",
  visa: "Card",
  system: "System",
};

/** Human label for a backend code such as a payment method ("bank_transfer" → "Bank transfer"). */
export function codeLabel(code: string | null | undefined): string {
  if (!code) return "—";
  const key = code.toLowerCase();
  const label = CODE_LABELS[key] ?? key.replace(/_/g, " ").replace(/^\w/, c => c.toUpperCase());
  return t(label);
}

/** "Restaurant · Branch" for a translatable restaurant name. */
export function restaurantLabel(r: { id: number; name: Localized | string | null; branch?: Localized | string | null } | null | undefined): string {
  if (!r) return "—";
  const name = localized(r.name);
  const base = name === "—" ? `#${r.id}` : name;
  return r.branch ? `${base} · ${localized(r.branch)}` : base;
}
