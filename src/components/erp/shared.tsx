// Labels, errors and actions shared by the expenses, suppliers and equipment pages.
import { useQuery } from "@tanstack/react-query";
import { t } from "@/i18n";
import { ApiError } from "@/api/client";
import { erpApi } from "@/api/endpoints";
import { useHrAction } from "@/components/hr/shared";
import type { EquipmentStatus, EquipmentType, ErpExpense, ExpenseCategory, Permission } from "@/api/types";

export const EXPENSE_CATEGORIES: Record<ExpenseCategory, string> = {
  software: "Hosting and software", telecom: "SMS and telecom", marketing: "Marketing", rent: "Rent and utilities",
  equipment: "Equipment", professional: "Professional fees", travel: "Travel", other: "Other",
};

export const EQUIPMENT_TYPES: Record<EquipmentType, string> = {
  computer: "Computer", phone: "Phone", network: "Network device", furniture: "Furniture", vehicle: "Vehicle", other: "Other",
};

export const EQUIPMENT_STATUSES: Record<EquipmentStatus, string> = {
  in_use: "In use", in_storage: "In storage", repair: "In repair", disposed: "Disposed of",
};

export const labelOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, l]) => ({ value, label: t(l) }));

export const useErpOptions = () => useQuery({ queryKey: ["erp", "options"], queryFn: erpApi.options });

const FIELD_ERRORS: Record<string, string> = {
  category: "Choose a category.",
  description: "Describe the expense in at least 3 characters.",
  amount: "Enter an amount above zero with at most 2 decimals.",
  vat_amount: "The tax must be less than the amount of the bill.",
  tax_withheld: "The tax must be less than the amount of the bill.",
  original_amount: "Enter both the original amount and its currency, for example 120 and USD.",
  original_currency: "Enter both the original amount and its currency, for example 120 and USD.",
  bill_date: "Choose a bill date that is not in the future.",
  due_date: "The due date can't be before the bill date.",
  payment_date: "Choose a valid date.",
  account_id: "Choose an account.",
  reason: "Write a reason (at least 3 characters).",
  note: "Write a reason (at least 3 characters).",
  file: "Choose a PDF or a photo (JPG, PNG, WebP) up to 10 MB.",
  name: "Enter a name that isn't used here yet.",
  phone: "Enter a valid phone number.",
  email: "Enter a valid email address.",
  tax_number: "Use only letters, digits and dashes in the tax number.",
  renewal_date: "Choose a valid date.",
  tag: "Enter an equipment number that isn't used yet.",
  purchase_date: "Choose a date that is not in the future.",
  cost: "Enter an amount with at most 2 decimals.",
  approval_limit: "Enter an amount with at most 2 decimals.",
};

/** Refusals arrive translated from the API; validation errors are worded here. */
export function erpError(err: unknown): string {
  if (!(err instanceof ApiError)) return t("Something went wrong");
  if (err.status === 429) return t("Too many attempts. Wait a minute and try again.");
  const field = Object.keys(err.fieldErrors)[0]?.split(".")[0];
  return t((field && FIELD_ERRORS[field]) || err.message);
}

/** Paying changes the treasury ledger, and equipment shows on employee pages. */
export const useErpAction = <T,>(run: () => Promise<T>, onDone: (result: T) => void) => useHrAction(run, onDone, ["erp", "treasury", "hr"], erpError);

/** What the signed-in admin can do next with an expense, following the API's rules. */
export function expenseActions(e: ErpExpense, can: (permission: Permission) => boolean) {
  const manage = can("dashboard.erp.manage");
  const treasury = manage && can("dashboard.treasury.manage");
  const open = e.status === "draft" || e.status === "approved";
  return {
    edit: manage && e.status === "draft" && e.is_own,
    approve: can("dashboard.erp.approve") && e.needs_approval && !e.is_own,
    pay: treasury && open && !e.needs_approval,
    undo: treasury && e.status === "paid",
    cancel: manage && open,
    copy: manage,
    addFile: manage && e.status !== "cancelled" && e.files.length < 5,
    removeFile: manage && e.status === "draft" && e.is_own,
  };
}
