// Dialogs that enter, approve, pay, undo and cancel a company expense.
import React, { useState } from "react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { AccountSelect, Notice, day, parseAmount } from "@/components/treasury/shared";
import { Choice, Field, Text, cairoToday, nameOf } from "@/components/hr/shared";
import { erpApi } from "@/api/endpoints";
import { money } from "@/api/format";
import type { ErpExpense, ErpExpenseInput, ExpenseCategory } from "@/api/types";
import { EXPENSE_CATEGORIES, labelOptions, useErpAction, useErpOptions } from "./shared";

interface Common { expense: ErpExpense; onClose: () => void; onDone: (msg: string) => void }

const text = (v: number | string | null | undefined) => (v === null || v === undefined ? "" : String(v));

/** `expense` edits it; `copyOf` starts a new one from another month's bill. */
export function ExpenseDialog({ expense: e, copyOf, onClose, onDone }: {
  expense?: ErpExpense; copyOf?: ErpExpense; onClose: () => void; onDone: (msg: string, saved: ErpExpense) => void;
}) {
  const options = useErpOptions().data;
  const from = e ?? copyOf;
  const [f, setF] = useState({
    category: text(from?.category), description: text(from?.description), supplier_id: text(copyOf?.supplier?.archived ? "" : from?.supplier?.id), department_id: text(from?.department?.id),
    amount: text(from?.amount), vat_amount: text(from?.vat_amount), tax_withheld: text(from?.tax_withheld),
    original_amount: text(from?.original_amount), original_currency: text(from?.original_currency),
    // A copy is a new bill: its number and dates are its own.
    invoice_number: text(e?.invoice_number), bill_date: e?.bill_date ?? cairoToday(), due_date: text(e?.due_date),
  });
  const set = (key: keyof typeof f) => (v: string) => setF(p => ({ ...p, [key]: v }));
  const input = (key: keyof typeof f, props: Partial<React.ComponentProps<typeof Text>> = {}) => <Text value={f[key]} onChange={set(key)} {...props} />;
  const amountInput = (key: keyof typeof f, props: Partial<React.ComponentProps<typeof Text>> = {}) => input(key, { inputMode: "decimal", dir: "ltr", maxLength: 16, ...props });
  const amounts = { amount: parseAmount(f.amount), vat_amount: parseAmount(f.vat_amount), tax_withheld: parseAmount(f.tax_withheld), original_amount: parseAmount(f.original_amount) };
  const a = useErpAction(() => {
    const body: ErpExpenseInput = {
      category: f.category as ExpenseCategory, description: f.description.trim(),
      supplier_id: Number(f.supplier_id) || null, department_id: Number(f.department_id) || null,
      amount: amounts.amount!, vat_amount: amounts.vat_amount, tax_withheld: amounts.tax_withheld,
      original_amount: amounts.original_amount, original_currency: f.original_currency.trim().toUpperCase() || null,
      invoice_number: f.invoice_number.trim() || null, bill_date: f.bill_date, due_date: f.due_date || null,
    };
    return e ? erpApi.updateExpense(e.id, body) : erpApi.createExpense(body);
  }, saved => { onDone(t(e ? "Expense saved." : "Expense added."), saved); onClose(); });

  function confirm() {
    if (!f.category) return a.setError(t("Choose a category."));
    if (f.description.trim().length < 3) return a.setError(t("Describe the expense in at least 3 characters."));
    if (!amounts.amount || Number(amounts.amount) <= 0) return a.setError(t("Enter an amount above zero with at most 2 decimals."));
    if ((["vat_amount", "tax_withheld", "original_amount"] as const).some(k => f[k].trim() && !amounts[k])) return a.setError(t("Enter an amount with at most 2 decimals."));
    if (!!f.original_amount.trim() !== !!f.original_currency.trim()) return a.setError(t("Enter both the original amount and its currency, for example 120 and USD."));
    if (!f.bill_date) return a.setError(t("Choose a bill date that is not in the future."));
    a.submit();
  }
  const suppliers = (options?.suppliers ?? []).filter(s => !s.archived || s.id === e?.supplier?.id);
  const withheld = Number(amounts.tax_withheld ?? 0);

  return (
    <ActionDialog open wide title={t(e ? "Edit expense" : "Add expense")} confirmLabel={t(e ? "Save" : "Add expense")} busy={a.busy} error={a.error} onConfirm={confirm} onClose={onClose}
      description={t("A bill or cost of the company. Don't enter salaries here.")}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2"><Field label="What it is for">{input("description", { dir: "auto", maxLength: 300, autoFocus: true })}</Field></div>
        <Field label="Category"><Choice value={f.category} onChange={set("category")} label="Category" options={[{ value: "", label: t("Choose a category") }, ...labelOptions(EXPENSE_CATEGORIES)]} /></Field>
        <Field label="Amount in EGP, VAT included">{amountInput("amount")}</Field>
        <Field label="Supplier (optional)">
          <Choice value={f.supplier_id} onChange={set("supplier_id")} label="Supplier" options={[{ value: "", label: t("No supplier") }, ...suppliers.map(s => ({ value: String(s.id), label: s.name }))]} />
        </Field>
        <Field label="Department (optional)">
          <Choice value={f.department_id} onChange={set("department_id")} label="Department" options={[{ value: "", label: t("No department") }, ...(options?.departments ?? []).map(d => ({ value: String(d.id), label: nameOf(d) }))]} />
        </Field>
        <Field label="Bill date">{input("bill_date", { type: "date", max: cairoToday() })}</Field>
        <Field label="Due date (optional)">{input("due_date", { type: "date", min: f.bill_date })}</Field>
        <Field label="Invoice number (optional)" hint="Stops the same invoice of a supplier from being entered twice.">{input("invoice_number", { dir: "ltr", maxLength: 60 })}</Field>
        <Field label="VAT in this amount (optional)">{amountInput("vat_amount")}</Field>
        <Field label="Tax withheld from the supplier (optional)" hint="Kept back for the tax authority. Ask your accountant when to use it.">{amountInput("tax_withheld")}</Field>
        <Field label="Original amount, if billed in another currency" hint="A note only. The EGP amount is what counts.">
          <div className="flex gap-2">{amountInput("original_amount")}<div className="w-24 shrink-0">{input("original_currency", { dir: "ltr", maxLength: 3, placeholder: "USD", "aria-label": t("Currency") })}</div></div>
        </Field>
      </div>
      {withheld > 0 && amounts.amount && Number(amounts.amount) > withheld && (
        <Notice>{t("The supplier is paid")} <b dir="ltr">{money((Math.round(Number(amounts.amount) * 100) - Math.round(withheld * 100)) / 100)}</b>.</Notice>
      )}
    </ActionDialog>
  );
}

function Summary({ expense: e }: { expense: ErpExpense }) {
  return (
    <div className="text-xs px-3 py-2.5 rounded-lg space-y-0.5" style={{ background: C.bg, color: C.textSecondary }}>
      <div className="font-semibold" style={{ color: C.textPrimary }}><bdi>{e.description}</bdi></div>
      <div><bdi>{e.reference}</bdi>{e.supplier && <> · <bdi>{e.supplier.name}</bdi></>} · {day(e.bill_date)}</div>
      <div>{t("Bill")}: <b dir="ltr" style={{ color: C.textPrimary }}>{money(e.amount)}</b>{e.tax_withheld ? <> · {t("To pay")}: <b dir="ltr" style={{ color: C.textPrimary }}>{money(e.payable)}</b></> : null}</div>
    </div>
  );
}

export function ApproveExpenseDialog({ expense: e, onClose, onDone }: Common) {
  const a = useErpAction(() => erpApi.approveExpense(e.id, e.version), () => { onDone(t("Expense approved.")); onClose(); });
  return (
    <ActionDialog open title={t("Approve expense")} confirmLabel={t("Approve")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}
      description={t("It can then be paid, and its details can't be changed any more.")}>
      <Summary expense={e} />
      {e.files.length === 0 && <Notice tone="warn">{t("No invoice or receipt is attached.")}</Notice>}
    </ActionDialog>
  );
}

export function PayExpenseDialog({ expense: e, onClose, onDone }: Common) {
  const options = useErpOptions();
  const accounts = options.data?.accounts ?? [];
  const [account, setAccount] = useState("");
  const [paidOn, setPaidOn] = useState(cairoToday());
  const [reference, setReference] = useState("");
  const a = useErpAction(() => erpApi.payExpense(e.id, { version: e.version, account_id: Number(account), payment_date: paidOn, bank_reference: reference.trim() || null }),
    () => { onDone(t("Payment recorded.")); onClose(); });
  return (
    <ActionDialog open title={t("Record payment")} confirmLabel={t("Record payment")} busy={a.busy} error={a.error} onClose={onClose}
      onConfirm={() => !account ? a.setError(t("Choose an account.")) : !paidOn ? a.setError(t("Choose a valid date.")) : a.submit()}
      description={t("This doesn't move money. Make the transfer first, then record it here.")}>
      <Summary expense={e} />
      <Field label="Paid from"><AccountSelect accounts={accounts} value={account} onChange={setAccount} /></Field>
      {options.data && accounts.length === 0 && <Notice tone="warn">{t("Add an account on the Treasury page first.")}</Notice>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Paid on"><Text type="date" value={paidOn} onChange={setPaidOn} max={cairoToday()} /></Field>
        <Field label="Bank reference (optional)"><Text value={reference} onChange={setReference} dir="ltr" maxLength={120} /></Field>
      </div>
    </ActionDialog>
  );
}

export function ExpenseReasonDialog({ kind, expense: e, onClose, onDone }: Common & { kind: "undo" | "cancel" }) {
  const [reason, setReason] = useState("");
  const undo = kind === "undo";
  const a = useErpAction(() => (undo ? erpApi.undoPayment : erpApi.cancelExpense)(e.id, reason.trim()), () => { onDone(t(undo ? "Payment undone." : "Expense cancelled.")); onClose(); });
  return (
    <ActionDialog open danger title={t(undo ? "Undo payment" : "Cancel expense")} confirmLabel={t(undo ? "Undo payment" : "Cancel expense")} busy={a.busy} error={a.error} onClose={onClose}
      description={t(undo ? "Only for a payment recorded by mistake. The amount goes back to the account in the ledger and the expense is open again."
        : "It stays in the list but leaves every total. This can't be undone.")}
      onConfirm={() => reason.trim().length < 3 ? a.setError(t("Write a reason (at least 3 characters).")) : a.submit()}>
      <Summary expense={e} />
      <Field label="Reason"><Text value={reason} onChange={setReason} dir="auto" maxLength={500} autoFocus /></Field>
    </ActionDialog>
  );
}

export function ApprovalLimitDialog({ limit, onClose, onDone }: { limit: number | null; onClose: () => void; onDone: (msg: string) => void }) {
  const [value, setValue] = useState(text(limit));
  const amount = parseAmount(value);
  const a = useErpAction(() => erpApi.setApprovalLimit(amount), () => { onDone(t("Approval limit saved.")); onClose(); });
  return (
    <ActionDialog open title={t("Approval limit")} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose}
      description={t("An expense above this amount has to be approved by a different admin before it is paid. Leave it empty to require approval for every expense.")}
      onConfirm={() => value.trim() && !amount ? a.setError(t("Enter an amount with at most 2 decimals.")) : a.submit()}>
      <Field label="Amount in EGP"><Text value={value} onChange={setValue} inputMode="decimal" dir="ltr" maxLength={16} autoFocus /></Field>
    </ActionDialog>
  );
}
