// Display helpers for API values (money, dates, localized labels).
import { _lang } from "@/theme";
import { t } from "@/i18n";
import type { Localized, Metric, VerticalKey } from "./types";

const locale = () => (_lang === "ar" ? "ar-EG" : "en-US");

export function money(value: number | null | undefined, currency = "EGP", compact = false): string {
  if (value === null || value === undefined) return "—";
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

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(locale(), { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

export function date(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat(locale(), { dateStyle: "medium" }).format(new Date(iso));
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
