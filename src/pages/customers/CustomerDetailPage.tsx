import React, { useState } from "react";
import { useParams, useOutletContext } from "react-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, DollarSign, CreditCard, PlusCircle, MinusCircle, UserCheck, UserX } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import {
  BackBtn, Avatar, DetailHeader, OutlineBtn, KPICard, InfoCard, InfoRow, StatusBadge, Tabs, TableWrapper, Th, Td,
} from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { ActionDialog, FieldLabel, inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { Field, Text, useHrAction } from "@/components/hr/shared";
import { customersApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { useAuth } from "@/api/useAuth";
import { date, dateTime, localized, money, num, verticalLabel, VERTICAL_COLORS } from "@/api/format";

export function CustomerDetailPage() {
  const { id = "" } = useParams();
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const [tab, setTab] = useState("Booking History");
  const [ledgerPage, setLedgerPage] = useState(1);
  const [suspending, setSuspending] = useState(false);
  const [adjust, setAdjust] = useState<"credit" | "debit" | null>(null);

  const customer = useQuery({ queryKey: ["customer", id], queryFn: () => customersApi.get(id) });
  const ledger = useQuery({
    queryKey: ["customer", id, "ledger", ledgerPage],
    queryFn: () => customersApi.walletTransactions(id, ledgerPage),
    enabled: tab === "Wallet Ledger",
    placeholderData: keepPreviousData,
  });

  if (customer.isPending) return <LoadingBlock label="Loading customer…" height={300} />;
  if (customer.isError) {
    return (
      <div className="space-y-4">
        <BackBtn to="/customers" />
        <ErrorBlock error={customer.error} onRetry={() => customer.refetch()} />
      </div>
    );
  }

  const c = customer.data;
  const currency = c.wallet?.currency ?? "EGP";
  const maxVertical = Math.max(1, ...c.stats.by_vertical.map(v => v.bookings));

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <BackBtn to="/customers" />
        <div className="flex items-center gap-3 flex-1">
          {c.image_url ? <img src={c.image_url} alt="" className="w-11 h-11 rounded-full object-cover" /> : <Avatar name={c.name || "?"} size={44} />}
          <DetailHeader title={c.name || `#${c.id}`} id={String(c.id)} subtitle={`${t("Joined")} ${date(c.created_at)}`} />
        </div>
        {can("dashboard.customers.suspend") && (
          <OutlineBtn small onClick={() => setSuspending(true)}>
            {c.suspended_at ? <UserCheck size={13} /> : <UserX size={13} />}{t(c.suspended_at ? "Reactivate" : "Suspend")}
          </OutlineBtn>
        )}
      </div>

      {c.suspended_at && (
        <div className="rounded-xl px-4 py-3 text-xs space-y-1" style={{ background: C.redLight, color: C.red }}>
          <div className="font-semibold">{t("Suspended since")} {dateTime(c.suspended_at)}</div>
          {c.suspend_reason && <div dir="auto">{c.suspend_reason}</div>}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KPICard title={t("Total Bookings")} value={num(c.stats.total_bookings)} sub={t("All verticals")} icon={<Package size={15} />} accent={C.blueMid} />
        <KPICard title={t("Total Spent")} value={money(c.stats.total_spent, currency)} sub={t("Completed bookings")} icon={<DollarSign size={15} />} accent={C.green} />
        <KPICard title={t("Wallet Balance")} value={money(c.wallet?.balance ?? 0, currency)} sub={t("Available credit")} icon={<CreditCard size={15} />} accent={C.orange} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <InfoCard title={t("Personal Info")}>
          <InfoRow label={t("Full Name")} value={c.name || "—"} />
          <InfoRow label={t("Email")} value={c.email ?? "—"} />
          <InfoRow label={t("Phone")} value={<span dir="ltr">{c.phone ?? "—"}</span>} mono />
          <InfoRow label={t("Gender")} value={c.gender ? t(c.gender) : "—"} />
          <InfoRow label={t("Sign-up method")} value={c.signup_method === "google" ? "Google" : t("Email")} />
          <InfoRow label={t("Email verified")} value={c.email_verified_at ? date(c.email_verified_at) : t("Not verified")} />
        </InfoCard>
        <InfoCard title={t("Bookings by Vertical")}>
          {c.stats.by_vertical.map(v => (
            <div key={v.key} className="flex items-center gap-3 py-2 border-b last:border-b-0" style={{ borderColor: C.border }}>
              <span className="text-xs flex-1" style={{ color: C.textSecondary }}>{verticalLabel(v.key)}</span>
              <div className="h-1.5 rounded-full overflow-hidden w-24" style={{ background: C.border }}>
                <div className="h-full rounded-full" style={{ width: `${(v.bookings / maxVertical) * 100}%`, background: VERTICAL_COLORS[v.key] }} />
              </div>
              <span className="text-xs font-medium w-10 text-end" style={{ color: C.textPrimary }}>{num(v.bookings)}</span>
              <span className="text-xs font-mono w-24 text-end" style={{ color: C.textMuted }}>{money(v.spent, currency)}</span>
            </div>
          ))}
        </InfoCard>
      </div>

      <Tabs tabs={["Booking History", "Wallet Ledger"]} active={tab} onChange={setTab} />

      {tab === "Booking History" && (
        <TableWrapper>
          <thead><tr><Th>{t("Reference")}</Th><Th>{t("Vertical")}</Th><Th>{t("Amount")}</Th><Th>{t("Date")}</Th><Th>{t("Status")}</Th></tr></thead>
          <tbody>
            {c.recent_bookings.length === 0 ? <EmptyRow cols={5} label="No bookings yet." /> : c.recent_bookings.map(b => (
              <tr key={`${b.vertical}-${b.id}`} className="hover:bg-slate-500/5 transition-colors">
                <Td mono>{b.reference}</Td>
                <Td>{verticalLabel(b.vertical)}</Td>
                <Td mono>{money(b.amount, currency)}</Td>
                <Td>{dateTime(b.created_at)}</Td>
                <Td><StatusBadge status={b.status} /></Td>
              </tr>
            ))}
          </tbody>
        </TableWrapper>
      )}

      {tab === "Wallet Ledger" && (
        <div className="space-y-3">
          <div className="rounded-xl border p-5 flex items-center justify-between" style={{ background: C.card, borderColor: C.border }}>
            <div>
              <div className="text-xs font-medium mb-1" style={{ color: C.textMuted }}>{t("Current Wallet Balance")}</div>
              <div className="text-2xl font-bold" style={{ color: C.textPrimary }}>{money(c.wallet?.balance ?? 0, currency)}</div>
            </div>
            {can("dashboard.customers.wallet.adjust") && (
              <div className="flex gap-2">
                <OutlineBtn small onClick={() => setAdjust("credit")}><PlusCircle size={12} />{t("Add Credit")}</OutlineBtn>
                <OutlineBtn small onClick={() => setAdjust("debit")}><MinusCircle size={12} />{t("Deduct")}</OutlineBtn>
              </div>
            )}
          </div>
          {ledger.isError ? <ErrorBlock error={ledger.error} onRetry={() => ledger.refetch()} /> : (
            <TableWrapper>
              <thead><tr><Th>{t("TX ID")}</Th><Th>{t("Description")}</Th><Th>{t("Kind")}</Th><Th>{t("Amount")}</Th><Th>{t("Date")}</Th><Th>{t("Type")}</Th></tr></thead>
              <tbody>
                {ledger.isPending ? <tr><td colSpan={6}><LoadingBlock height={100} /></td></tr>
                  : ledger.data.data.length === 0 ? <EmptyRow cols={6} label="No wallet transactions yet." />
                  : ledger.data.data.map(w => (
                    <tr key={w.id} className="hover:bg-slate-500/5 transition-colors">
                      <Td mono>{w.id}</Td>
                      <Td><span className="text-xs">{localized(w.description)}</span></Td>
                      <Td><span className="text-xs capitalize" style={{ color: C.textSecondary }}>{t(w.transaction_type)}</span></Td>
                      <Td mono>
                        <span style={{ color: w.type === "credit" ? C.green : C.red }}>
                          {w.type === "credit" ? "+" : "−"}{money(w.amount, currency)}
                        </span>
                      </Td>
                      <Td>{dateTime(w.created_at)}</Td>
                      <Td><StatusBadge status={w.type} /></Td>
                    </tr>
                  ))}
              </tbody>
            </TableWrapper>
          )}
          {ledger.data && ledger.data.meta.last_page > 1 && (
            <Pager page={ledger.data.meta.current_page} lastPage={ledger.data.meta.last_page} total={ledger.data.meta.total} onChange={setLedgerPage} />
          )}
        </div>
      )}

      {suspending && (
        <SuspendDialog customerId={c.id} name={c.name || `#${c.id}`} suspend={!c.suspended_at}
          onClose={() => setSuspending(false)} onDone={msg => { setSuspending(false); showToast(msg); }} />
      )}

      <WalletAdjustDialog
        customerId={c.id}
        type={adjust}
        currency={currency}
        balance={c.wallet?.balance ?? 0}
        onClose={() => setAdjust(null)}
        onDone={msg => { setAdjust(null); showToast(msg); }}
      />
    </div>
  );
}

function SuspendDialog({ customerId, name, suspend, onClose, onDone }: {
  customerId: number; name: string; suspend: boolean; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [reason, setReason] = useState("");
  const a = useHrAction(() => customersApi.setSuspended(customerId, suspend, reason.trim()),
    () => onDone(t(suspend ? "Customer suspended." : "Customer reactivated.")), ["customer", "customers"],
    e => e instanceof ApiError ? t(e.message) : t("Something went wrong"));
  return (
    <ActionDialog open danger={suspend} title={`${t(suspend ? "Suspend customer" : "Reactivate customer")}: ${name}`}
      description={t(suspend
        ? "They can't use the app from now on, on any device. Their bookings and wallet stay as they are, so deal with open bookings yourself."
        : "They can use the app again. They may need to sign in.")}
      confirmLabel={t(suspend ? "Suspend customer" : "Reactivate")} busy={a.busy} error={a.error} onClose={onClose}
      onConfirm={() => reason.trim().length < 3 ? a.setError(t("Write a reason (at least 3 characters).")) : a.submit()}>
      <Field label="Reason" hint="Only admins see it."><Text value={reason} onChange={setReason} dir="auto" maxLength={500} autoFocus /></Field>
    </ActionDialog>
  );
}

function WalletAdjustDialog({ customerId, type, currency, balance, onClose, onDone }: {
  customerId: number; type: "credit" | "debit" | null; currency: string; balance: number;
  onClose: () => void; onDone: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => customersApi.adjustWallet(customerId, { type: type!, amount: Number(amount), reason: reason.trim() }),
    onSuccess: res => {
      queryClient.invalidateQueries({ queryKey: ["customer", String(customerId)] });
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      setAmount(""); setReason(""); setError(null);
      onDone(`${t("Wallet updated. New balance:")} ${money(res.balance, res.currency)}`);
    },
    onError: err => setError(err instanceof ApiError ? t(err.message) : t("Something went wrong")),
  });

  function submit() {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) { setError(t("Enter an amount greater than zero.")); return; }
    if (type === "debit" && value > balance) { setError(t("The amount is more than the wallet balance.")); return; }
    if (reason.trim().length < 3) { setError(t("Write a reason (at least 3 characters). The customer sees it in their wallet.")); return; }
    setError(null);
    mutation.mutate();
  }

  return (
    <ActionDialog
      open={type !== null}
      title={type === "credit" ? t("Add wallet credit") : t("Deduct from wallet")}
      description={`${t("Current balance")}: ${money(balance, currency)}. ${t("This is recorded in the audit log.")}`}
      confirmLabel={type === "credit" ? t("Add Credit") : t("Deduct")}
      danger={type === "debit"}
      busy={mutation.isPending}
      error={error}
      onConfirm={submit}
      onClose={() => { if (!mutation.isPending) { setError(null); onClose(); } }}>
      <div>
        <FieldLabel>{t("Amount")} ({currency})</FieldLabel>
        <input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)}
          className={inputCls} style={inputStyle()} autoFocus />
      </div>
      <div>
        <FieldLabel>{t("Reason")}</FieldLabel>
        <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={500}
          className={inputCls} style={inputStyle()} placeholder={t("e.g. Compensation for late delivery on order 1234")} />
      </div>
    </ActionDialog>
  );
}
