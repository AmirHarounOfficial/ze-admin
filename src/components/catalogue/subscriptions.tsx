// Pieces shared by the provider subscription pages.
import React from "react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { num } from "@/api/format";
import type { ProviderSubscription } from "@/api/types";

export const SUBSCRIPTIONS_URL = "/catalogue/subscriptions";

export const PAYMENT_SOURCE: Record<NonNullable<ProviderSubscription["payment_source"]>, string> = {
  card: "Paid by card", free: "Free", unverified: "Not verified",
};

export const providerLabel = (p: ProviderSubscription["provider"]) => p?.name ?? (p ? `#${p.id}` : "—");

/** Why a subscription that still had time left is off. */
export const stoppedNote = (s: ProviderSubscription) => (s.next_id ? "Replaced by a newer plan" : "Stopped early");

export function DaysLeft({ days }: { days: number | null }) {
  if (days === null) return null;
  return <div className="text-[11px]" style={{ color: days <= 14 ? C.orange : C.textMuted }}>{days === 0 ? t("Ends today") : `${num(days)} ${t("days left")}`}</div>;
}
