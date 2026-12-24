// One dialog + mutation for "approve / reject this request" style actions
// (refunds, provider payouts, marketer withdrawals).
import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { C } from "@/theme";
import { t } from "@/i18n";
import { ActionDialog, FieldLabel, inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { AccountSelect } from "@/components/treasury/shared";
import { ApiError } from "@/api/client";
import type { TreasuryAccountRef } from "@/api/types";

export interface DecisionCopy {
  title: string;
  description: string;
  confirm: string;
  done: string;
  danger?: boolean;
  /** Ask for a required reason (min 3 chars). */
  reason?: { label: string; placeholder?: string };
  /** Ask for an optional free-text reference, e.g. a bank transfer number. */
  reference?: { label: string; placeholder?: string };
  /** Ask which treasury account paid, when `accounts` has any. */
  account?: boolean;
}

export interface DecisionInput { reason?: string; reference?: string; account_id?: number }

export function useDecision<D extends string>({
  copy, run, invalidate, onDone, accounts = [],
}: {
  copy: Record<D, DecisionCopy>;
  run: (id: number, decision: D, input: DecisionInput) => Promise<unknown>;
  invalidate: string[][];
  onDone: (msg: string) => void;
  accounts?: TreasuryAccountRef[];
}) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<{ id: number; label: string; decision: D } | null>(null);
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [account, setAccount] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (p: { id: number; decision: D; input: DecisionInput }) => run(p.id, p.decision, p.input),
    onSuccess: (_res, vars) => {
      invalidate.forEach(queryKey => queryClient.invalidateQueries({ queryKey }));
      close();
      onDone(t(copy[vars.decision].done));
    },
    onError: err => setError(err instanceof ApiError ? t(err.message) : t("Something went wrong")),
  });

  function close() {
    setPending(null); setReason(""); setReference(""); setAccount(""); setError(null);
  }

  function start(id: number, decision: D, label: string) {
    setPending({ id, decision, label }); setReason(""); setReference(""); setAccount(""); setError(null);
  }

  function confirm() {
    if (!pending) return;
    const c = copy[pending.decision];
    if (c.reason && reason.trim().length < 3) { setError(t("Write a reason (at least 3 characters).")); return; }
    const needsAccount = !!c.account && accounts.length > 0;
    if (needsAccount && !account) { setError(t("Choose the treasury account that paid this.")); return; }
    mutation.mutate({
      id: pending.id,
      decision: pending.decision,
      input: {
        reason: c.reason ? reason.trim() : undefined,
        reference: c.reference && reference.trim() ? reference.trim() : undefined,
        account_id: needsAccount ? Number(account) : undefined,
      },
    });
  }

  const c = pending ? copy[pending.decision] : null;
  const dialog = (
    <ActionDialog
      open={!!pending}
      title={c ? `${t(c.title)}: ${pending!.label}` : ""}
      description={c ? t(c.description) : undefined}
      confirmLabel={c ? t(c.confirm) : ""}
      danger={c?.danger}
      busy={mutation.isPending}
      error={error}
      onConfirm={confirm}
      onClose={() => { if (!mutation.isPending) close(); }}>
      {c?.account && accounts.length > 0 && (
        <div>
          <FieldLabel>{t("Paid from")}</FieldLabel>
          <AccountSelect accounts={accounts} value={account} onChange={setAccount} />
        </div>
      )}
      {c?.reason && (
        <div>
          <FieldLabel>{t(c.reason.label)}</FieldLabel>
          <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} autoFocus maxLength={500}
            placeholder={c.reason.placeholder ? t(c.reason.placeholder) : undefined} className={inputCls} style={inputStyle()} />
        </div>
      )}
      {c?.reference && (
        <div>
          <FieldLabel>{t(c.reference.label)}</FieldLabel>
          <input value={reference} onChange={e => setReference(e.target.value)} maxLength={120} autoFocus={!c.reason}
            placeholder={c.reference.placeholder ? t(c.reference.placeholder) : undefined} className={inputCls} style={inputStyle()} />
        </div>
      )}
    </ActionDialog>
  );

  return { start, dialog };
}

/** Compact coloured button used in table rows for approve / reject style actions. */
export function ActionChip({ tone, onClick, children }: { tone: "green" | "red" | "blue"; onClick: () => void; children: React.ReactNode }) {
  const colors = { green: [C.greenLight, C.green], red: [C.redLight, C.red], blue: [C.blueLight, C.blueMid] }[tone];
  return (
    <button onClick={onClick} className="text-xs px-2.5 py-1 rounded font-semibold inline-flex items-center gap-1"
      style={{ background: colors[0], color: colors[1] }}>
      {children}
    </button>
  );
}
