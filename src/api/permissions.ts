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
  "dashboard.treasury.view": "View treasury: accounts, ledger, payout batches, reconciliation",
  "dashboard.treasury.manage": "Manage treasury accounts, entries, payout batches and holds",
  "dashboard.treasury.approve": "Approve payout batches created by another admin",
  "dashboard.hr.view": "View staff, departments and leave",
  "dashboard.hr.manage": "Manage staff, departments, leave settings and staff sign-in links",
  "dashboard.hr.leave.approve": "Decide and record staff leave",
  "dashboard.support.view": "View support tickets",
  "dashboard.support.reply": "Reply to, assign and close support tickets",
  "dashboard.support.chats.view": "Read customer chats with providers and drivers",
  "dashboard.content.view": "View reviews, banners and translations",
  "dashboard.content.reviews.manage": "Delete or hide reviews",
  "dashboard.content.banners.manage": "Create, edit and delete banners",
  "dashboard.content.translations.manage": "Edit app translations",
  "dashboard.system.view": "View system settings, integrations, roles and admins",
  "dashboard.system.audit.view": "View the audit log and security overview",
  "dashboard.system.settings.manage": "Change general platform settings",
  "dashboard.system.access.manage": "Manage admin accounts and roles",
};

export const ALL_PERMISSIONS = Object.keys(PERMISSION_LABELS) as Permission[];

/** Area of a permission ("dashboard.finance.refunds.manage" → "Finance"). */
export function permissionArea(p: string): string {
  const area = p.split(".")[1] ?? p;
  if (area === "hr") return t("Human Resources");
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
  "treasury.account_created": "Added a treasury account",
  "treasury.account_closed": "Closed a treasury account",
  "treasury.entry_recorded": "Recorded a treasury entry",
  "treasury.transfer": "Recorded a transfer between treasury accounts",
  "treasury.entry_reversed": "Reversed a treasury entry",
  "treasury.reconciled": "Checked a treasury account against its statement",
  "treasury.batch_created": "Created a payout batch",
  "treasury.batch_updated": "Edited a payout batch",
  "treasury.batch_approved": "Approved a payout batch",
  "treasury.batch_paid": "Marked a payout batch as paid",
  "treasury.batch_cancelled": "Cancelled a payout batch",
  "treasury.payout_held": "Put a payout on hold",
  "treasury.payout_released": "Released a payout from hold",
  "hr.employee_created": "Added an employee",
  "hr.employee_updated": "Edited an employee",
  "hr.employee_left": "Marked an employee as left",
  "hr.admin_link_changed": "Changed the admin login linked to an employee",
  "hr.sign_in_link_issued": "Issued a staff sign-in link",
  "hr.department_created": "Added a department",
  "hr.department_updated": "Edited a department",
  "hr.leave_recorded": "Recorded leave for an employee",
  "hr.leave_approved": "Approved a leave request",
  "hr.leave_rejected": "Rejected a leave request",
  "hr.leave_cancelled": "Cancelled approved leave",
  "hr.leave_adjusted": "Adjusted a leave balance",
  "hr.settings_updated": "Changed leave settings",
  "hr.settings_confirmed": "Confirmed the leave settings",
  "hr.holiday_added": "Added a public holiday",
  "hr.holiday_removed": "Removed a public holiday",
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
  "access.role_created": "Created a role",
  "access.role_updated": "Changed a role",
  "access.role_deleted": "Deleted a role",
  "access.admin_created": "Created an admin account",
  "access.admin_updated": "Edited an admin account",
  "access.admin_activated": "Activated an admin account",
  "access.admin_deactivated": "Deactivated an admin account",
  "access.admin_role_changed": "Changed an admin's role",
  "access.admin_deleted": "Deleted an admin account",
  "system.settings_updated": "Changed general settings",
};

export function actionLabel(action: string): string {
  const label = ACTION_LABELS[action];
  if (label) return t(label);
  const tail = action.split(".").slice(1).join(" ").replace(/_/g, " ");
  return `${action.split(".")[0]}: ${tail}`;
}
