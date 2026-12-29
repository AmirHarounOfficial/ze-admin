// "Change status" for one booking: the moves the backend allows from the current status
// (docs/BOOKING_STATUS_RULES.md in the API repo), a required reason, and what will happen to
// the customer's money and notifications before the admin confirms.
import React, { useState } from "react";
import { Link, useOutletContext } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Bell, BellOff, Wallet } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { StatusBadge } from "@/components/ui/CommonUI";
import { ActionDialog, FieldLabel, inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { bookingsApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { date, dateTime, localized, money } from "@/api/format";
import type { BookingStatusChangeResult, BookingStatusMove, BookingStatusRefund, VerticalKey } from "@/api/types";

const ERRORS: Record<string, string> = {
  status_changed: "This booking changed while the dialog was open. The latest status is loaded; check it and try again.",
  invalid_transition: "This change isn't allowed from the booking's current status.",
  invalid_status: "This status doesn't exist for this booking type.",
  too_early: "This change isn't available yet.",
  dates_taken: "These dates are already taken by another confirmed stay.",
};

export function ChangeStatusAction({ vertical, id, customerId }: { vertical: VerticalKey; id: string; customerId: number | null }) {
  const { showToast } = useOutletContext<RootCtx>();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["booking", vertical, id, "transitions"],
    queryFn: () => bookingsApi.transitions(vertical, id),
    enabled: open,
    staleTime: 0,
  });

  const mutation = useMutation({
    mutationFn: (body: { to: string; reason: string; expected_status: string }) => bookingsApi.changeStatus(vertical, id, body),
    onSuccess: res => {
      // Status, wallet balance and every list that shows this booking.
      queryClient.invalidateQueries({ predicate: query => query.queryKey[0] !== "auth" });
      close();
      showToast(doneMessage(res));
    },
    onError: err => {
      if (err instanceof ApiError && err.status === 409) {
        setTo(null);
        q.refetch();
        queryClient.invalidateQueries({ queryKey: ["booking", vertical, id] });
      }
      setError(err instanceof ApiError ? t(ERRORS[err.code] ?? err.message) : t("Something went wrong"));
    },
  });

  function close() {
    setOpen(false); setTo(null); setReason(""); setError(null);
  }

  function confirm() {
    if (!q.data) return;
    if (!to) { setError(t("Choose the new status.")); return; }
    if (reason.trim().length < 5) { setError(t("Write a reason (at least 5 characters).")); return; }
    setError(null);
    mutation.mutate({ to, reason: reason.trim(), expected_status: q.data.status });
  }

  const chosen = q.data?.moves.find(m => m.to === to) ?? null;

  return (
    <>
      <button onClick={() => setOpen(true)}
        className="px-3 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5"
        style={{ borderColor: C.border, color: C.textPrimary, background: C.card }}>
        <ArrowLeftRight size={13} /> {t("Change status")}
      </button>

      <ActionDialog
        open={open}
        title={q.data ? `${t("Change status")}: ${q.data.reference}` : t("Change status")}
        description={t("Only the changes allowed from the current status are listed. The reason is saved in the audit log.")}
        confirmLabel={t("Change status")}
        danger={chosen?.to === "cancelled" || chosen?.to === "canceled"}
        busy={mutation.isPending}
        error={error}
        onConfirm={confirm}
        onClose={() => { if (!mutation.isPending) close(); }}>
        {q.isPending ? <div className="text-xs" style={{ color: C.textMuted }}>{t("Loading allowed changes…")}</div>
          : q.isError ? <div className="text-xs" style={{ color: C.red }}>{q.error instanceof ApiError ? t(q.error.message) : t("Something went wrong")}</div>
          : (
            <>
              <div className="flex items-center gap-2 text-xs" style={{ color: C.textSecondary }}>
                {t("Current status")}: {q.data.status ? <StatusBadge status={q.data.status} /> : <span>{t("Blank (bad data)")}</span>}
              </div>

              {q.data.terminal ? (
                <div className="text-xs px-3 py-2 rounded-lg" style={{ background: C.bg, color: C.textSecondary }}>
                  {t("This booking is finished (completed, delivered or cancelled), so its status can't be changed.")}
                </div>
              ) : (
                <div>
                  <FieldLabel>{t("New status")}</FieldLabel>
                  <div className="space-y-2">
                    {q.data.moves.map(m => <MoveOption key={m.to} move={m} selected={to === m.to} onSelect={() => { setTo(m.to); setError(null); }} />)}
                  </div>
                </div>
              )}

              {chosen && (
                <div className="space-y-2 text-xs rounded-lg px-3 py-2.5" style={{ background: C.bg }}>
                  <RefundLine refund={chosen.refund} customerId={customerId} vertical={vertical} />
                  <NotifyLine move={chosen} />
                </div>
              )}

              {!q.data.terminal && (
                <div>
                  <FieldLabel>{t("Reason")}</FieldLabel>
                  <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={500} dir="auto"
                    placeholder={t("Why is the status being changed? (at least 5 characters)")} className={inputCls} style={inputStyle()} />
                </div>
              )}
            </>
          )}
      </ActionDialog>
    </>
  );
}

function MoveOption({ move, selected, onSelect }: { move: BookingStatusMove; selected: boolean; onSelect: () => void }) {
  const b = move.blocked;
  return (
    <label className="flex items-start gap-2.5 rounded-lg border px-3 py-2"
      style={{ borderColor: selected ? C.gold : C.border, opacity: move.available ? 1 : 0.6, cursor: move.available ? "pointer" : "not-allowed" }}>
      <input type="radio" name="booking-status-to" className="mt-0.5" checked={selected} disabled={!move.available} onChange={onSelect} />
      <div className="flex-1">
        <div className="text-sm font-medium" style={{ color: C.textPrimary }}>{localized(move.label)}</div>
        {b && (
          <div className="text-[11px] mt-0.5" style={{ color: C.textMuted }}>
            {b.code === "too_early" && b.available_from
              ? <>{t("Available from")} {move.to === "no_show" ? dateTime(b.available_from) : date(b.available_from)}</>
              : b.code === "dates_taken"
                ? <>{t("These dates overlap another confirmed stay")}{b.conflict && <> (<span className="font-mono" dir="ltr">{b.conflict.reference}</span>)</>}</>
                : t(b.message)}
          </div>
        )}
      </div>
    </label>
  );
}

function RefundLine({ refund, customerId, vertical }: { refund: BookingStatusRefund | null; customerId: number | null; vertical: VerticalKey }) {
  const icon = <Wallet size={13} className="shrink-0 mt-0.5" />;
  if (!refund) {
    return <div className="flex items-start gap-1.5" style={{ color: C.textSecondary }}>{icon}{t("No refund for this change.")}</div>;
  }
  if (refund.credit) {
    return (
      <div className="flex items-start gap-1.5 font-semibold" style={{ color: C.green }}>
        {icon}<span><span className="font-mono">{money(refund.amount, refund.currency)}</span> {t("will be credited to the customer's wallet.")}
          {/* No wallet payment behind it: "paid" is only a mark, and the customer app can set it. */}
          {refund.basis === "price" && (
            <span className="block mt-1" style={{ color: C.orange }}>{t("No payment was found for this booking, only a “paid” mark that the app can set. Make sure the money arrived before you cancel.")}</span>
          )}
        </span>
      </div>
    );
  }
  const text: Record<string, string> = {
    no_payment: "No payment recorded — no refund.",
    not_tracked: vertical === "salon"
      ? "Salon bookings only carry a “paid” mark that the app sets, so nothing is refunded automatically. If you know the customer was charged, credit their wallet from the customer page."
      : "Food orders keep no payment record, so nothing is refunded automatically. If you know the customer was charged, credit their wallet from the customer page.",
    no_customer_account: "Guest booking without a customer account — no wallet to refund.",
    currency_mismatch: "The booking isn't in EGP, so it can't be refunded to the wallet automatically.",
    nothing_to_refund: "Nothing left to refund for this booking.",
  };
  return (
    <div className="flex items-start gap-1.5" style={{ color: refund.code === "not_tracked" ? C.orange : C.textSecondary }}>
      {icon}
      <span>
        {t(text[refund.code] ?? "No refund.")}
        {refund.code === "not_tracked" && customerId && (
          <> <Link to={`/customers/${customerId}`} className="underline font-semibold" style={{ color: C.blueMid }}>{t("Open customer wallet")}</Link></>
        )}
      </span>
    </div>
  );
}

function NotifyLine({ move }: { move: BookingStatusMove }) {
  const n = move.notifies;
  const text = n.push ? "The customer gets an app notification, and the customer and provider apps update live."
    : n.customer ? "The customer and courier apps update live (no push notification)."
    : "No notification is sent for this booking type; tell the customer if needed.";
  return (
    <div className="flex items-start gap-1.5" style={{ color: C.textSecondary }}>
      {n.customer ? <Bell size={13} className="shrink-0 mt-0.5" /> : <BellOff size={13} className="shrink-0 mt-0.5" />}{t(text)}
    </div>
  );
}

function doneMessage(res: BookingStatusChangeResult): string {
  const base = t("Booking status changed");
  if (res.refund?.credit) return `${base} · ${money(res.refund.amount, res.refund.currency)} ${t("credited to the customer's wallet")}`;
  return base;
}
