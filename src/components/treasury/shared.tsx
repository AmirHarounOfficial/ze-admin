// Small pieces shared by the Treasury page and the Payouts page.
import React from "react";
import { useNavigate } from "react-router";
import { AlertTriangle, Banknote, Info, Landmark, Layers, PauseCircle, Smartphone } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { ApiError } from "@/api/client";
import { date, money } from "@/api/format";
import { useAuth } from "@/api/useAuth";
import type {
  PayoutBatchRef, PayoutHold, TreasuryAccountRef, TreasuryAccountType, TreasuryCategory, TreasuryPayout,
} from "@/api/types";

export const ACCOUNT_TYPE_LABELS: Record<TreasuryAccountType, string> = {
  bank: "Bank account", wallet: "Mobile wallet", cash: "Cash box",
};

export const CATEGORY_LABELS: Record<TreasuryCategory, string> = {
  customer_collection: "Customer collection",
  provider_payout: "Provider payout",
  marketer_payout: "Marketer payout",
  mixed_payout: "Provider and marketer payouts",
  refund: "Refund",
  bank_fee: "Bank fee",
  tax: "Tax",
  expense: "Company expense",
  transfer: "Transfer between accounts",
  other: "Other",
};

export function accountLabel(a: TreasuryAccountRef): string {
  return a.last4 ? `${a.name} ·· ${a.last4}` : a.name;
}

export function AccountIcon({ type, size = 16 }: { type: TreasuryAccountType; size?: number }) {
  const Icon = { bank: Landmark, wallet: Smartphone, cash: Banknote }[type];
  return <Icon size={size} />;
}

export function AccountSelect({ accounts, value, onChange, placeholder = "Choose an account" }: {
  accounts: TreasuryAccountRef[]; value: string; onChange: (id: string) => void; placeholder?: string;
}) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className={inputCls} style={inputStyle()} aria-label={t("Account")}>
      <option value="">{t(placeholder)}</option>
      {accounts.map(a => <option key={a.id} value={a.id}>{accountLabel(a)}</option>)}
    </select>
  );
}

/** A calendar day ("2026-12-24"); noon keeps it the same day in every time zone. */
export const day = (d: string | null | undefined) => (d ? date(`${d}T12:00:00`) : "—");

/** "1,234.5" or "١٢٣٤٫٥" → "1234.5"; null when it isn't an amount with at most 2 decimals. */
export function parseAmount(input: string, allowNegative = false): string | null {
  const s = input.trim()
    .replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/٫/g, ".").replace(/[,٬\s]/g, "");
  return (allowNegative ? /^-?\d{1,10}(\.\d{1,2})?$/ : /^\d{1,10}(\.\d{1,2})?$/).test(s) ? s : null;
}

/** Sums API amounts without float drift. */
export const sumAmounts = (values: number[]) => values.reduce((s, v) => s + Math.round(v * 100), 0) / 100;

const FIELD_ERRORS: Record<string, string> = {
  amount: "Enter an amount above zero with at most 2 decimals.",
  opening_balance: "Enter an amount with at most 2 decimals.",
  statement_balance: "Enter an amount with at most 2 decimals.",
  opening_date: "Choose a date that is not in the future.",
  entry_date: "Choose a valid date.",
  statement_date: "Choose a valid date.",
  name: "Use a short name without the full account number.",
  last4: "Enter only the last 4 digits. Cash boxes have none.",
  account_id: "Choose an account.",
  from_account_id: "Choose an account.",
  to_account_id: "Choose two different accounts.",
  bank_reference: "Enter the bank reference of the transfer (at least 3 characters).",
  reason: "Write a reason (at least 3 characters).",
  items: "Choose at least one payout, and at most 200.",
};

/** Treasury refusals arrive translated from the API; validation errors are worded here. */
export function treasuryError(err: unknown): string {
  if (!(err instanceof ApiError)) return t("Something went wrong");
  const field = Object.keys(err.fieldErrors)[0]?.split(".")[0];
  return t((field && FIELD_ERRORS[field]) || err.message);
}

/** Why a pending payout can't be decided on its own: on hold, or in a Treasury batch. */
export function PayoutLock({ hold, batch }: { hold?: PayoutHold | null; batch?: PayoutBatchRef | null }) {
  const navigate = useNavigate();
  const canOpen = useAuth().can("dashboard.treasury.view");
  return (
    <div className="flex flex-col items-start gap-1">
      {hold && (
        <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md" style={{ background: C.orangeLight, color: C.orange }}>
          <PauseCircle size={11} className="shrink-0" /> <span>{t("Payout on hold")}: <bdi>{hold.reason}</bdi></span>
        </span>
      )}
      {batch && (
        <button disabled={!canOpen} onClick={() => navigate(`/financial/treasury?tab=batches&batch=${batch.id}`)}
          className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md" style={{ background: C.blueLight, color: C.blueMid }}>
          <Layers size={11} /> {t("In batch")} <span dir="ltr">{batch.reference}</span>
        </button>
      )}
    </div>
  );
}

const INCOME_LABELS = { food: "Food and restaurant orders", property: "Property stays", salon: "Salon bookings", parcel: "Parcel deliveries" };

/** Earned minus already paid for a provider's pending request. Never blocks: some income isn't recorded as earnings. */
export function EarningsNote({ payout }: { payout: TreasuryPayout }) {
  const e = payout.earnings;
  if (!e || payout.status !== "pending") return null;
  const together = !payout.earnings!.exceeds && e.pending_total > e.available;
  const over = e.exceeds || together;
  const incomplete = e.unrecorded.length > 0;
  const color = !over ? C.textMuted : incomplete ? C.orange : C.red;
  const Icon = over ? (incomplete ? Info : AlertTriangle) : null;
  return (
    <div className="flex items-start gap-1 text-[11px] max-w-xs" style={{ color }}>
      {Icon && <Icon size={12} className="shrink-0 mt-0.5" />}
      <span>
        {t("Earned minus paid")}: <b dir="ltr" className="whitespace-nowrap">{money(e.available)}</b> ({money(e.earned)} − {money(e.paid)})
        {e.exceeds && !incomplete && <span className="block">{t("The request is higher than this. Check before paying.")}</span>}
        {together && !incomplete && <span className="block">{t("All pending requests of this provider together are higher than this")}: {money(e.pending_total)}</span>}
        {incomplete && (
          <span className="block">
            {t("Not the full picture. This income isn't recorded as earnings")}: {e.unrecorded.map(k => t(INCOME_LABELS[k])).join(t(", "))}
          </span>
        )}
      </span>
    </div>
  );
}

export function Notice({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "warn" }) {
  const warn = tone === "warn";
  const Icon = warn ? AlertTriangle : Info;
  return (
    <div className="flex items-start gap-2 text-xs px-4 py-3 rounded-xl border"
      style={{ background: warn ? C.orangeLight : C.bg, borderColor: C.border, color: warn ? C.orange : C.textSecondary }}>
      <Icon size={14} className="shrink-0 mt-0.5" /> <div>{children}</div>
    </div>
  );
}
