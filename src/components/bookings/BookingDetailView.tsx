// Full view of one booking/order in any vertical. Used by the bookings and finance sections.
import React from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { User, Store, Receipt, Clock, CreditCard, RotateCcw } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { BackBtn, InfoCard, InfoRow, StatusBadge, ModuleTag, TableWrapper, Th, Td } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { bookingsApi } from "@/api/endpoints";
import { codeLabel, date, dateTime, money, verticalLabel } from "@/api/format";
import { useAuth } from "@/api/useAuth";
import type { VerticalKey } from "@/api/types";
import { ChangeStatusAction } from "./ChangeStatusAction";

export function BookingDetailView({ vertical, id, backTo, children, aside }: {
  vertical: VerticalKey;
  id: string;
  backTo: string;
  /** Extra cards under the main column (e.g. delivery tracking). */
  children?: React.ReactNode;
  /** Extra cards at the top of the side column. */
  aside?: React.ReactNode;
}) {
  const navigate = useNavigate();
  const { can } = useAuth();
  const q = useQuery({ queryKey: ["booking", vertical, id], queryFn: () => bookingsApi.get(vertical, id) });

  if (q.isPending) return <LoadingBlock label="Loading booking…" />;
  if (q.isError) return <div className="space-y-4"><BackBtn to={backTo} /><ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;

  const d = q.data;
  const b = d.booking;
  const subtotal = d.amounts.reduce((acc, a) => acc + a.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <BackBtn to={backTo} />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold font-mono" style={{ color: C.textPrimary }}>{b.reference}</h1>
              <StatusBadge status={b.status} />
              <ModuleTag label={verticalLabel(b.vertical)} />
            </div>
            <div className="text-xs mt-0.5" style={{ color: C.textMuted }}>
              {t("Created")} {dateTime(b.created_at)}
              {/* Only parcels are scheduled to a time here; the others are a day, and their time is in the details. */}
              {b.scheduled_for && <> · {t("Scheduled for")} {vertical === "parcel" ? dateTime(b.scheduled_for) : date(b.scheduled_for)}</>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {can("dashboard.bookings.status.manage") && <ChangeStatusAction vertical={vertical} id={id} customerId={b.customer?.id ?? null} />}
          <div className="text-end">
            <div className="text-xs" style={{ color: C.textMuted }}>{t("Booking value")}</div>
            <div className="text-xl font-bold font-mono" style={{ color: C.textPrimary }}>{money(b.amount)}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <InfoCard title={t("Booking details")}>
            {d.details.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>—</div>
              : d.details.map(row => <InfoRow key={row.label} label={t(row.label)} value={t(row.value)} />)}
          </InfoCard>

          {d.items && d.items.length > 0 && (
            <InfoCard title={t("Items")}>
              <TableWrapper>
                <thead><tr><Th>{t("Item")}</Th><Th>{t("Qty")}</Th><Th>{t("Unit price")}</Th><Th>{t("Total")}</Th></tr></thead>
                <tbody>
                  {d.items.map((it, i) => (
                    <tr key={i}><Td>{it.name}</Td><Td mono>{it.quantity}</Td><Td mono>{money(it.unit_price)}</Td><Td mono>{money(it.total)}</Td></tr>
                  ))}
                </tbody>
              </TableWrapper>
            </InfoCard>
          )}

          {d.amounts.length > 0 && (
            <InfoCard title={t("Amount Breakdown")}>
              {d.amounts.map(a => (
                <div key={a.label} className="flex items-center justify-between py-2.5 border-b" style={{ borderColor: C.border }}>
                  <span className="text-sm" style={{ color: C.textSecondary }}>{t(a.label)}</span>
                  <span className="font-mono text-sm font-semibold" style={{ color: C.textPrimary }}>{money(a.amount)}</span>
                </div>
              ))}
              <div className="flex items-center justify-between pt-3">
                <span className="text-sm font-bold" style={{ color: C.textPrimary }}>{t("Booking value")}</span>
                <span className="font-mono font-bold" style={{ color: C.green }}>{money(b.amount ?? subtotal)}</span>
              </div>
            </InfoCard>
          )}

          <InfoCard title={t("Status History")}>
            <ol className="space-y-3">
              {d.timeline.map((s, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="mt-1 w-2 h-2 rounded-full shrink-0" style={{ background: i === d.timeline.length - 1 ? C.gold : C.border }} />
                  <div className="flex-1 flex items-center justify-between gap-3 flex-wrap">
                    <StatusBadge status={s.status} />
                    <span className="text-xs flex items-center gap-1" style={{ color: C.textMuted }}>
                      <Clock size={11} /> {dateTime(s.at)}{s.by && <> · {codeLabel(s.by)}</>}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </InfoCard>

          {d.evidence && (
            <InfoCard title={t("Completion evidence")}>
              {d.evidence.image_url && <img src={d.evidence.image_url} alt="" className="max-h-64 rounded-lg border" style={{ borderColor: C.border }} />}
              {d.evidence.text && <p className="text-sm mt-2" style={{ color: C.textSecondary }}>{d.evidence.text}</p>}
            </InfoCard>
          )}

          {children}
        </div>

        <div className="space-y-4">
          {aside}
          <InfoCard title={t("Customer")}>
            {b.customer ? (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <User size={14} color={C.textMuted} />
                  {b.customer.id ? (
                    <button className="font-medium text-sm hover:underline" style={{ color: C.blueMid }}
                      onClick={() => navigate(`/customers/${b.customer!.id}`)}>{b.customer.name ?? `#${b.customer.id}`}</button>
                  ) : <span className="font-medium text-sm" style={{ color: C.textPrimary }}>{b.customer.name} ({t("Guest")})</span>}
                </div>
                {b.customer.phone && <InfoRow label={t("Phone")} value={<span dir="ltr">{b.customer.phone}</span>} />}
              </>
            ) : <div className="text-xs" style={{ color: C.textMuted }}>—</div>}
          </InfoCard>

          <InfoCard title={t("Provider")}>
            {b.provider ? (
              <div className="flex items-center gap-2">
                <Store size={14} color={C.textMuted} />
                <button className="font-medium text-sm hover:underline" style={{ color: C.blueMid }}
                  onClick={() => navigate(`/providers/registry/${b.provider!.id}`)}>{b.provider.name ?? `#${b.provider.id}`}</button>
              </div>
            ) : <div className="text-xs" style={{ color: C.textMuted }}>{t("Not assigned yet")}</div>}
          </InfoCard>

          <InfoCard title={t("Payment")}>
            <InfoRow label={t("Payment status")} value={b.payment_status ? <StatusBadge status={b.payment_status} /> : "—"} />
            <InfoRow label={t("Method")} value={codeLabel(b.payment_method ?? d.payment?.method)} />
            {d.payment && (
              <>
                <InfoRow label={t("Paid amount")} value={money(d.payment.amount)} mono />
                {d.payment.gateway_reference && <InfoRow label={t("Gateway Ref")} value={d.payment.gateway_reference} mono />}
                <InfoRow label={t("Payment record")} value={<span className="inline-flex items-center gap-1"><CreditCard size={12} />#{d.payment.id}</span>} />
              </>
            )}
          </InfoCard>

          {d.refunds.length > 0 && (
            <InfoCard title={t("Refunds")}>
              {d.refunds.map(r => (
                <div key={r.id} className="py-2 border-b last:border-0" style={{ borderColor: C.border }}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-mono font-semibold inline-flex items-center gap-1" style={{ color: C.textPrimary }}>
                      <RotateCcw size={12} />{money(r.amount)}
                    </span>
                    <StatusBadge status={r.status} />
                  </div>
                  {r.reason && <div className="text-xs mt-1" style={{ color: C.textSecondary }}>{r.reason}</div>}
                  <div className="text-[11px] mt-0.5" style={{ color: C.textMuted }}>{dateTime(r.created_at)}</div>
                </div>
              ))}
            </InfoCard>
          )}

          <InfoCard title={t("Platform Reference")}>
            <InfoRow label={t("Vertical")} value={verticalLabel(b.vertical)} />
            <InfoRow label={t("Record ID")} value={<span className="inline-flex items-center gap-1"><Receipt size={12} />{b.id}</span>} mono />
          </InfoCard>
        </div>
      </div>
    </div>
  );
}
