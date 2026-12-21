// Labels for dashboard permissions (same wording as app/Support/AdminPermissions.php)
// and for the admin audit-log actions written by the admin API.
import { t } from "@/i18n";
import type { Permission } from "./types";

export const PERMISSION_LABELS: Record<Permission, string> = {
  "dashboard.overview.view": "View overview dashboard",
  "dashboard.customers.view": "View customers",
  "dashboard.customers.wallet.adjust": "Adjust customer wallets",
  "dashboard.providers.view": "View providers",
  "dashboard.providers.verify": "Approve or reject providers and documents",
  "dashboard.providers.manage": "Suspend or reactivate providers",
  "dashboard.bookings.view": "View bookings across all verticals",
  "dashboard.finance.view": "View finance: payments, refunds, payouts, reports",
  "dashboard.finance.refunds.manage": "Approve or reject refunds",
  "dashboard.finance.payouts.manage": "Process provider and marketer payouts",
  "dashboard.finance.settings.manage": "Change fee, tax and payout settings",
  "dashboard.support.view": "View support tickets",
  "dashboard.support.reply": "Reply to, assign and close support tickets",
  "dashboard.support.chats.view": "Read customer chats with providers and drivers",
  "dashboard.content.view": "View reviews, banners and translations",
  "dashboard.content.reviews.manage": "Delete or hide reviews",
  "dashboard.content.banners.manage": "Create, edit and delete banners",
  "dashboard.content.translations.manage": "Edit app translations",
};

export const ALL_PERMISSIONS = Object.keys(PERMISSION_LABELS) as Permission[];

/** Area of a permission ("dashboard.finance.refunds.manage" → "Finance"). */
export function permissionArea(p: string): string {
  const area = p.split(".")[1] ?? p;
  return t(area.charAt(0).toUpperCase() + area.slice(1));
}

const ACTION_LABELS: Record<string, string> = {
  "auth.login": "Signed in",
  "auth.2fa_enabled": "Turned on two-factor authentication",
  "auth.2fa_disabled": "Turned off two-factor authentication",
  "auth.password_changed": "Changed password",
  "auth.profile_updated": "Updated profile",
  "customer.wallet_credit": "Credited a customer wallet",
  "customer.wallet_debit": "Debited a customer wallet",
  "provider.approve": "Approved a provider",
  "provider.reject": "Rejected a provider",
  "provider.suspend": "Suspended a provider",
  "provider.reactivate": "Reactivated a provider",
  "refund.approve": "Approved a refund",
  "refund.reject": "Rejected a refund",
  "payout.complete": "Completed a provider payout",
  "payout.reject": "Rejected a provider payout",
  "marketer_withdrawal.approve": "Approved a marketer withdrawal",
  "marketer_withdrawal.reject": "Rejected a marketer withdrawal",
  "finance.settings_updated": "Changed finance settings",
  "support.reply": "Replied to a support ticket",
  "support.assign": "Assigned a support ticket",
  "support.close": "Closed a support ticket",
  "support.reopen": "Reopened a support ticket",
  "support.chat_viewed": "Read a customer chat",
  "provider.document_approve": "Approved a provider document",
  "provider.document_reject": "Rejected a provider document",
  "review.delete": "Deleted a review",
  "review.hide": "Hid a review",
  "review.show": "Made a review visible again",
  "banner.create": "Created a banner",
  "banner.update": "Edited a banner",
  "banner.delete": "Deleted a banner",
  "translation.update": "Edited a translation",
};

export function actionLabel(action: string): string {
  const label = ACTION_LABELS[action];
  if (label) return t(label);
  const tail = action.split(".").slice(1).join(" ").replace(/_/g, " ");
  return `${action.split(".")[0]}: ${tail}`;
}
