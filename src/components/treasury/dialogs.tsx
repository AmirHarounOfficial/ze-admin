// Treasury dialogs: account, entry, transfer, statement check, and the simple confirm / reason ones.
import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { C } from "@/theme";
import { t } from "@/i18n";
import { ActionDialog, FieldLabel, inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { treasuryApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { money } from "@/api/format";
import type { TreasuryAccount, TreasuryAccountType, TreasuryManualCategory } from "@/api/types";
import { ACCOUNT_TYPE_LABELS, AccountSelect, CATEGORY_LABELS, accountLabel, parseAmount, treasuryError } from "./shared";

interface Common { onClose: () => void; onDone: (msg: string) => void }

/** Runs a treasury write, refreshes every page that shows its effect, then closes the dialog. */
export function useTreasuryAction(run: () => Promise<unknown>, done: string, { onClose, onDone }: Common) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const refresh = () => [["treasury"], ["finance"]].forEach(queryKey => queryClient.invalidateQueries({ queryKey }));
  const m = useMutation({
    mutationFn: run,
    onSuccess: () => { refresh(); onDone(t(done)); onClose(); },
    onError: e => {
      setError(treasuryError(e));
      // A refusal usually means the page is out of date (paid, held or edited by someone else).
      if (e instanceof ApiError && e.code !== "validation_error" && e.status >= 400 && e.status < 500) refresh();
    },
  });
  return { busy: m.isPending, error, setError, submit: () => { setError(null); m.mutate(); } };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><FieldLabel>{t(label)}</FieldLabel>{children}</div>;
}

function Text({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return <input value={value} onChange={e => onChange(e.target.value)} className={inputCls} style={inputStyle()} {...rest} />;
}

const amountProps = { inputMode: "decimal" as const, dir: "ltr" as const, placeholder: "0.00", maxLength: 16 };

export function AccountDialog({ today, ...common }: Common & { today: string }) {
  const [name, setName] = useState("");
  const [type, setType] = useState<TreasuryAccountType>("bank");
  const [last4, setLast4] = useState("");
  const [opening, setOpening] = useState("");
  const [openingDate, setOpeningDate] = useState(today);
  const a = useTreasuryAction(() => treasuryApi.createAccount({
    name: name.trim(), type, last4: type !== "cash" && last4 ? last4 : undefined, opening_balance: parseAmount(opening)!, opening_date: openingDate,
  }), "Account added.", common);

  function confirm() {
    if (name.trim().length < 2) return a.setError(t("Enter a name for the account."));
    if (last4 && type !== "cash" && !/^\d{4}$/.test(last4)) return a.setError(t("Enter only the last 4 digits. Cash boxes have none."));
    if (parseAmount(opening) === null) return a.setError(t("Enter an amount with at most 2 decimals."));
    a.submit();
  }

  return (
    <ActionDialog open title={t("Add account")} description={t("The opening balance and its date can't be changed later. Enter what the account really held at the start of that day.")}
      confirmLabel={t("Add account")} busy={a.busy} error={a.error} onConfirm={confirm} onClose={common.onClose}>
      <Field label="Name"><Text value={name} onChange={setName} dir="auto" maxLength={100} autoFocus placeholder={t("e.g. CIB main account")} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type">
          <select value={type} onChange={e => setType(e.target.value as TreasuryAccountType)} className={inputCls} style={inputStyle()}>
            {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}
          </select>
        </Field>
        {type !== "cash" && (
          <Field label="Last 4 digits (optional)"><Text value={last4} onChange={v => setLast4(v.replace(/\D/g, ""))} inputMode="numeric" dir="ltr" maxLength={4} placeholder="1234" /></Field>
        )}
        <Field label="Opening balance (EGP)"><Text value={opening} onChange={setOpening} {...amountProps} /></Field>
        <Field label="Opening date"><Text type="date" value={openingDate} onChange={setOpeningDate} max={today} /></Field>
      </div>
    </ActionDialog>
  );
}

function useMovement(today: string) {
  const [amount, setAmount] = useState("");
  const [entryDate, setEntryDate] = useState(today);
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const parsed = parseAmount(amount);
  return {
    problem: parsed === null || Number(parsed) <= 0 ? t("Enter an amount above zero with at most 2 decimals.") : null,
    body: () => ({ amount: parsed!, entry_date: entryDate, reference: reference.trim() || undefined, note: note.trim() || undefined }),
    fields: (
      <>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (EGP)"><Text value={amount} onChange={setAmount} {...amountProps} /></Field>
          <Field label="Date"><Text type="date" value={entryDate} onChange={setEntryDate} max={today} /></Field>
        </div>
        <Field label="Bank reference (optional)"><Text value={reference} onChange={setReference} maxLength={120} dir="auto" /></Field>
        <Field label="Note (optional)"><Text value={note} onChange={setNote} maxLength={500} dir="auto" /></Field>
      </>
    ),
  };
}

const MANUAL: TreasuryManualCategory[] = ["customer_collection", "refund", "bank_fee", "tax", "other"];

export function EntryDialog({ accounts, today, ...common }: Common & { accounts: TreasuryAccount[]; today: string }) {
  const [account, setAccount] = useState(accounts.length === 1 ? String(accounts[0].id) : "");
  const [direction, setDirection] = useState<"in" | "out">("in");
  const [category, setCategory] = useState<TreasuryManualCategory>("customer_collection");
  const move = useMovement(today);
  const a = useTreasuryAction(() => treasuryApi.createEntry({ account_id: Number(account), direction, category, ...move.body() }), "Entry recorded.", common);

  return (
    <ActionDialog open title={t("Record money in or out")}
      description={t("Record what already happened at the bank. Entries can't be edited or deleted; a mistake is fixed with a reversal.")}
      confirmLabel={t("Record entry")} busy={a.busy} error={a.error} onClose={common.onClose}
      onConfirm={() => !account ? a.setError(t("Choose an account.")) : move.problem ? a.setError(move.problem) : a.submit()}>
      <Field label="Account"><AccountSelect accounts={accounts} value={account} onChange={setAccount} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Direction">
          <select value={direction} onChange={e => { const d = e.target.value as "in" | "out"; setDirection(d); setCategory(d === "in" ? "customer_collection" : "bank_fee"); }}
            className={inputCls} style={inputStyle()}>
            <option value="in">{t("Money in")}</option>
            <option value="out">{t("Money out")}</option>
          </select>
        </Field>
        <Field label="Category">
          <select value={category} onChange={e => setCategory(e.target.value as TreasuryManualCategory)} className={inputCls} style={inputStyle()}>
            {MANUAL.map(k => <option key={k} value={k}>{t(CATEGORY_LABELS[k])}</option>)}
          </select>
        </Field>
      </div>
      {move.fields}
      <p className="text-[11px]" style={{ color: C.textMuted }}>{t("Provider and marketer payouts are recorded by a payout batch or from the Payouts page, not here.")}</p>
    </ActionDialog>
  );
}

export function TransferDialog({ accounts, today, ...common }: Common & { accounts: TreasuryAccount[]; today: string }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const move = useMovement(today);
  const a = useTreasuryAction(() => treasuryApi.transfer({ from_account_id: Number(from), to_account_id: Number(to), ...move.body() }), "Transfer recorded.", common);
  const balance = accounts.find(x => String(x.id) === from)?.balance;

  return (
    <ActionDialog open title={t("Transfer between accounts")} description={t("Records a transfer you already made between two of your own accounts.")}
      confirmLabel={t("Record transfer")} busy={a.busy} error={a.error} onClose={common.onClose}
      onConfirm={() => !from || !to || from === to ? a.setError(t("Choose two different accounts.")) : move.problem ? a.setError(move.problem) : a.submit()}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="From"><AccountSelect accounts={accounts} value={from} onChange={setFrom} />
          {balance !== undefined && <div className="text-[11px] mt-1" style={{ color: C.textMuted }}>{t("Balance")}: {money(balance)}</div>}</Field>
        <Field label="To"><AccountSelect accounts={accounts.filter(x => String(x.id) !== from)} value={to} onChange={setTo} /></Field>
      </div>
      {move.fields}
    </ActionDialog>
  );
}

export function CheckDialog({ accounts, today, ...common }: Common & { accounts: TreasuryAccount[]; today: string }) {
  const [account, setAccount] = useState(accounts.length === 1 ? String(accounts[0].id) : "");
  const [statementDate, setStatementDate] = useState(today);
  const [balance, setBalance] = useState("");
  const [note, setNote] = useState("");
  const a = useTreasuryAction(() => treasuryApi.createCheck({
    account_id: Number(account), statement_date: statementDate, statement_balance: parseAmount(balance, true)!, note: note.trim() || undefined,
  }), "Check saved.", common);

  return (
    <ActionDialog open title={t("Check against a statement")} description={t("Enter the closing balance on the bank statement. It is compared with the ledger on the same day; no entry is written.")}
      confirmLabel={t("Save check")} busy={a.busy} error={a.error} onClose={common.onClose}
      onConfirm={() => !account ? a.setError(t("Choose an account.")) : parseAmount(balance, true) === null ? a.setError(t("Enter an amount with at most 2 decimals.")) : a.submit()}>
      <Field label="Account"><AccountSelect accounts={accounts} value={account} onChange={setAccount} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Statement date"><Text type="date" value={statementDate} onChange={setStatementDate} max={today} /></Field>
        <Field label="Statement balance (EGP)"><Text value={balance} onChange={setBalance} {...amountProps} /></Field>
      </div>
      <Field label="Note (optional)"><Text value={note} onChange={setNote} maxLength={500} dir="auto" /></Field>
    </ActionDialog>
  );
}

export function CloseAccountDialog({ account, ...common }: Common & { account: TreasuryAccount }) {
  const a = useTreasuryAction(() => treasuryApi.closeAccount(account.id), "Account closed.", common);
  return (
    <ActionDialog open danger title={t("Close account?")} description={accountLabel(account)} confirmLabel={t("Close account")}
      busy={a.busy} error={a.error} onConfirm={a.submit} onClose={common.onClose}>
      <p className="text-xs" style={{ color: C.textSecondary }}>
        {t("The balance must be zero and no payout batch may be open on it. The account and its history stay visible, but it can't be used or reopened.")}
      </p>
    </ActionDialog>
  );
}

/** A dialog that asks for one line of text: a reason, or the bank reference of a paid batch. */
export function TextActionDialog({ title, subject, description, label, placeholder, confirm, done, danger, run, ...common }: Common & {
  title: string; subject: string; description: string; label: string; placeholder?: string; confirm: string; done: string; danger?: boolean;
  run: (text: string) => Promise<unknown>;
}) {
  const [text, setText] = useState("");
  const a = useTreasuryAction(() => run(text.trim()), done, common);
  return (
    <ActionDialog open danger={danger} title={`${t(title)}: ${subject}`} description={t(description)} confirmLabel={t(confirm)} busy={a.busy} error={a.error}
      onConfirm={() => text.trim().length < 3 ? a.setError(t("Write at least 3 characters.")) : a.submit()} onClose={common.onClose}>
      <Field label={label}><Text value={text} onChange={setText} dir="auto" maxLength={120} autoFocus placeholder={placeholder ? t(placeholder) : undefined} /></Field>
    </ActionDialog>
  );
}

export function ConfirmDialog({ title, subject, description, confirm, done, run, ...common }: Common & {
  title: string; subject: string; description: string; confirm: string; done: string; run: () => Promise<unknown>;
}) {
  const a = useTreasuryAction(run, done, common);
  return <ActionDialog open title={`${t(title)}: ${subject}`} description={t(description)} confirmLabel={t(confirm)} busy={a.busy} error={a.error}
    onConfirm={a.submit} onClose={common.onClose} />;
}
