import React, { useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, RotateCcw, Send } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { BackBtn, DetailHeader, InfoCard, InfoRow, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { MessageThread } from "@/components/support/MessageThread";
import { REQUESTER_LABEL, SUPPORT_CATEGORIES } from "@/components/support/request";
import { supportApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { useAuth } from "@/api/useAuth";
import { dateTime, money, num, verticalLabel } from "@/api/format";

export function TicketDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const canReply = can("dashboard.support.reply");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const detail = useQuery({ queryKey: ["support", "ticket", id], queryFn: () => supportApi.ticket(id), refetchInterval: 20_000 });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["support"] });
  const onError = (err: unknown) => setError(err instanceof ApiError ? t(err.message) : t("Something went wrong"));

  const reply = useMutation({
    mutationFn: (message: string) => supportApi.reply(Number(id), message),
    onSuccess: res => {
      setDraft(""); setError(null); refresh();
      const { realtime, push } = res.meta.delivery;
      showToast(realtime && push ? t("Reply sent.") : t("Reply saved, but the customer's app may not be notified right away."));
    },
    onError,
  });
  const assign = useMutation({
    mutationFn: (adminId: number | null) => supportApi.assign(Number(id), adminId),
    onSuccess: () => { setError(null); refresh(); showToast(t("Ticket assignment updated.")); },
    onError,
  });
  const setClosed = useMutation({
    mutationFn: (action: "close" | "reopen") => supportApi.setClosed(Number(id), action),
    onSuccess: (_r, action) => { setError(null); refresh(); showToast(t(action === "close" ? "Ticket closed." : "Ticket reopened.")); },
    onError,
  });

  if (detail.isPending) return <LoadingBlock height={320} />;
  if (detail.isError) return <div className="space-y-4"><BackBtn to="/support/tickets" /><ErrorBlock error={detail.error} onRetry={() => detail.refetch()} /></div>;

  const { ticket, messages, customer, agents } = detail.data;
  const closed = ticket.status === "closed";
  const form = ticket.request;
  const noAppChat = ticket.can_reply_in_app === false;
  const busy = reply.isPending || assign.isPending || setClosed.isPending;
  const send = () => { const m = draft.trim(); if (m && !busy) reply.mutate(m); };

  return (
    <div className="space-y-4">
      <BackBtn to="/support/tickets" />
      <DetailHeader title="Support ticket" id={ticket.reference} badge={ticket.status}
        subtitle={`${t("Opened")} ${dateTime(ticket.created_at)}`}
        actions={canReply && (
          <button disabled={busy} onClick={() => setClosed.mutate(closed ? "reopen" : "close")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold"
            style={{ borderColor: C.border, color: closed ? C.textPrimary : C.greenText, background: C.card }}>
            {closed ? <><RotateCcw size={13} />{t("Reopen ticket")}</> : <><CheckCircle2 size={13} />{t("Close ticket")}</>}
          </button>
        )} />

      {ticket.subject && <p dir="auto" className="text-sm -mt-2" style={{ color: C.textSecondary }}>{ticket.subject}</p>}

      {error && <div className="text-xs px-3 py-2 rounded-lg" style={{ background: C.redLight, color: C.red }}>{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border p-5 space-y-4" style={{ background: C.card, borderColor: C.border }}>
          <MessageThread messages={messages} ownSide="admin" userLabel={form ? REQUESTER_LABEL[form.requester_type] : undefined} />
          {noAppChat ? (
            <div className="text-xs border-t pt-3" style={{ borderColor: C.border, color: C.textSecondary }}>
              {t("This person has no app chat. Contact them by phone or email, then close the ticket.")}
            </div>
          ) : canReply ? (
            <form className="border-t pt-4 space-y-2" style={{ borderColor: C.border }} onSubmit={e => { e.preventDefault(); send(); }}>
              <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={3} maxLength={2000}
                placeholder={t("Write a reply to the customer…")} className={inputCls} style={inputStyle()}
                onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } }} />
              <div className="flex items-center justify-between">
                <span className="text-[11px]" style={{ color: C.textMuted }}>
                  {closed ? t("Replying reopens the ticket.") : t("Ctrl + Enter to send. The customer gets it in the app chat.")}
                </span>
                <button type="submit" disabled={busy || !draft.trim()}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white"
                  style={{ background: C.gold, opacity: busy || !draft.trim() ? 0.6 : 1 }}>
                  <Send size={13} /> {t("Send reply")}
                </button>
              </div>
            </form>
          ) : (
            <div className="text-xs border-t pt-3" style={{ borderColor: C.border, color: C.textMuted }}>
              {t("You can read this ticket but not reply to it.")}
            </div>
          )}
        </div>

        <div className="space-y-4">
          {form && (
            <InfoCard title="Sent from the support form">
              <InfoRow label="Name" value={<>{form.name} ({t(REQUESTER_LABEL[form.requester_type])})</>} />
              <InfoRow label="Phone" value={form.phone ? <a href={`tel:${form.phone.replace(/[^+\d]/g, "")}`} dir="ltr" className="hover:underline">{form.phone}</a> : "—"} />
              <InfoRow label="Email" value={form.email ? <a href={`mailto:${form.email}`} dir="ltr" className="hover:underline break-all">{form.email}</a> : "—"} />
              <InfoRow label="About" value={t(SUPPORT_CATEGORIES[form.category] ?? form.category)} />
              {form.booking_reference && <InfoRow label="Booking number" value={<bdi>{form.booking_reference}</bdi>} />}
              {form.requester_type === "provider" && form.requester_id && can("dashboard.providers.view") && (
                <button className="text-xs font-semibold hover:underline mt-2" style={{ color: C.gold }} onClick={() => navigate(`/providers/registry/${form.requester_id}`)}>{t("Provider profile")}</button>
              )}
              {form.requester_type === "guest" && <div className="text-[11px] mt-2" style={{ color: C.textMuted }}>{t("Not signed in: these details were typed by the sender and are not verified. Don't share account information.")}</div>}
            </InfoCard>
          )}

          {(ticket.customer || !form) && <InfoCard title="Customer">
            {ticket.customer ? (
              <>
                <InfoRow label="Name" value={
                  <button className="hover:underline" onClick={() => navigate(`/customers/${ticket.customer!.id}`)}>{ticket.customer.name || "—"}</button>
                } />
                <InfoRow label="Phone" value={<span dir="ltr">{ticket.customer.phone ?? "—"}</span>} />
                <InfoRow label="Email" value={ticket.customer.email ?? "—"} />
                {customer && <InfoRow label="Bookings" value={num(customer.bookings_total)} />}
                {customer && <InfoRow label="Support tickets" value={num(customer.support_tickets)} />}
              </>
            ) : <div className="text-xs" style={{ color: C.textMuted }}>{t("This customer account was deleted.")}</div>}
          </InfoCard>}

          <InfoCard title="Assignment">
            {canReply ? (
              <select value={ticket.agent?.id ?? ""} disabled={busy} aria-label={t("Assigned agent")}
                onChange={e => assign.mutate(e.target.value ? Number(e.target.value) : null)}
                className={inputCls} style={inputStyle()}>
                <option value="">{t("Unassigned")}</option>
                {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                {ticket.agent && !agents.some(a => a.id === ticket.agent!.id) && <option value={ticket.agent.id}>{ticket.agent.name}</option>}
              </select>
            ) : <div className="text-sm" style={{ color: C.textPrimary }}>{ticket.agent?.name ?? t("Unassigned")}</div>}
            {!noAppChat && <div className="text-[11px] mt-2" style={{ color: C.textMuted }}>{t("Replying to an unassigned ticket assigns it to you.")}</div>}
          </InfoCard>

          {customer && customer.recent_bookings.length > 0 && (
            <InfoCard title="Recent bookings">
              <div className="space-y-2">
                {customer.recent_bookings.map(b => (
                  <button key={`${b.vertical}-${b.id}`} onClick={() => navigate(`/bookings/${b.vertical}/${b.id}`)}
                    className="w-full text-start p-2.5 rounded-lg border hover:bg-slate-50/60" style={{ borderColor: C.border }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono" style={{ color: C.textPrimary }}>{b.reference}</span>
                      {b.status && <StatusBadge status={b.status} />}
                    </div>
                    <div className="text-[11px] mt-1" style={{ color: C.textMuted }}>
                      {verticalLabel(b.vertical)} · {b.provider_name ?? "—"} · {money(b.amount)} · {dateTime(b.created_at)}
                    </div>
                  </button>
                ))}
              </div>
            </InfoCard>
          )}
        </div>
      </div>
    </div>
  );
}
