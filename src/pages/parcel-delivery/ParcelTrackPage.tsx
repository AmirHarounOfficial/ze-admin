// One parcel booking: the shared booking detail plus the delivery side — route (pickup and drop-off
// stops), courier offers, the assigned courier and an activity log built from real timestamps.
import React from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Package, Truck } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { InfoCard, InfoRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { BookingDetailView } from "@/components/bookings/BookingDetailView";
import { parcelApi } from "@/api/endpoints";
import { codeLabel, dateTime, duration, localized, money } from "@/api/format";
import type { ParcelBookingDetail } from "@/api/types";
import { courierKind, courierLabel } from "./ParcelDeliveryPage";

const BACK = "/operations/parcel-delivery";

const ACTIVITY_LABELS: Record<string, string> = {
  placed: "Booking placed",
  status: "Status changed",
  offer: "Offer received",
  stop_delivered: "Stop delivered",
  last_update: "Last update",
};

export function ParcelTrackPage() {
  const { id = "" } = useParams();
  const valid = /^\d+$/.test(id);
  const q = useQuery({ queryKey: ["parcel", "booking", id], queryFn: () => parcelApi.get(id), enabled: valid });

  if (!valid) return <Navigate to={BACK} replace />;

  const main = q.isPending ? <LoadingBlock label="Loading delivery details…" height={100} />
    : q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} />
    : <DeliveryPanels p={q.data} />;

  return (
    <BookingDetailView vertical="parcel" id={id} backTo={BACK} aside={q.data ? <DeliverySide p={q.data} /> : null}>
      {main}
    </BookingDetailView>
  );
}

function DeliveryPanels({ p }: { p: ParcelBookingDetail }) {
  return (
    <>
      <InfoCard title={t("Route")}>
        <ol className="space-y-3">
          <li className="flex items-start gap-3">
            <span className="mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0" style={{ background: C.blueLight, color: C.blueMid }}><Package size={12} /></span>
            <div className="flex-1 text-xs">
              <div className="font-semibold" style={{ color: C.textPrimary }}>{t("Pickup")}</div>
              <div style={{ color: C.textSecondary }} dir="auto">{p.pickup?.label ?? "—"}</div>
              {p.pickup?.contact_name && (
                <div style={{ color: C.textMuted }}>
                  <span dir="auto">{p.pickup.contact_name}</span>{p.pickup.contact_phone && <> · <span dir="ltr">{p.pickup.contact_phone}</span></>}
                </div>
              )}
            </div>
          </li>
          {p.stops.map(s => (
            <li key={s.id} className="flex items-start gap-3">
              <span className="mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold"
                style={{ background: s.status === "delivered" ? C.greenLight : C.bg, color: s.status === "delivered" ? C.green : C.textSecondary }}>{s.order}</span>
              <div className="flex-1 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-semibold" style={{ color: C.textPrimary }} dir="auto">{s.recipient_name ?? t("Recipient")}</span>
                  <span className="flex items-center gap-2">
                    {s.delivered_at && <span style={{ color: C.textMuted }}>{dateTime(s.delivered_at)}</span>}
                    <StatusBadge status={s.status} />
                  </span>
                </div>
                {s.recipient_phone && <div style={{ color: C.textMuted }} dir="ltr">{s.recipient_phone}</div>}
                <div className="flex items-start gap-1 mt-0.5" style={{ color: C.textSecondary }}>
                  <MapPin size={11} className="mt-0.5 shrink-0" /><span dir="auto">{s.address ?? "—"}{s.building_notes && ` · ${s.building_notes}`}</span>
                </div>
                <div className="mt-0.5" style={{ color: C.textMuted }}>
                  {[s.category ? localized(s.category) : null, s.weight_kg !== null ? `${s.weight_kg} ${t("kg")}` : null, s.has_otp ? t("OTP on delivery") : null]
                    .filter(Boolean).join(" · ")}
                </div>
                {s.notes && <div className="mt-0.5" style={{ color: C.textSecondary }} dir="auto">{s.notes}</div>}
                {s.proof_photo_url && <a href={s.proof_photo_url} target="_blank" rel="noreferrer" className="underline" style={{ color: C.blueMid }}>{t("Proof of delivery")}</a>}
              </div>
            </li>
          ))}
        </ol>
      </InfoCard>

      <InfoCard title={t("Courier offers")}>
        <TableWrapper>
          <thead><tr><Th>{t("Courier")}</Th><Th>{t("Offer")}</Th><Th>{t("ETA")}</Th><Th>{t("Status")}</Th><Th>{t("Sent")}</Th></tr></thead>
          <tbody>
            {p.offers.length === 0 ? <EmptyRow cols={5} label="No courier has sent an offer yet." />
              : p.offers.map(o => (
                <tr key={o.id}>
                  <Td>
                    <span className="block" dir="auto">{courierLabel(o.courier)}{o.is_accepted_offer && <span className="ms-1" style={{ color: C.green }}>✓</span>}</span>
                    <span className="block text-xs" style={{ color: C.textMuted }}>{courierKind(o.courier)}</span>
                  </Td>
                  <Td mono>{money(o.price)}</Td>
                  <Td>{duration(o.eta_minutes)}</Td>
                  <Td><StatusBadge status={o.status} /></Td>
                  <Td><span style={{ color: C.textMuted }}>{dateTime(o.created_at)}</span></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      </InfoCard>

      <InfoCard title={t("Activity")}>
        <ol className="space-y-3">
          {p.activity.map((e, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="mt-1 w-2 h-2 rounded-full shrink-0" style={{ background: i === p.activity.length - 1 ? C.gold : C.border }} />
              <div className="flex-1 flex items-center justify-between gap-3 flex-wrap text-xs">
                <span className="flex items-center gap-2" style={{ color: C.textPrimary }}>
                  <span className="font-medium">{t(ACTIVITY_LABELS[e.type] ?? e.type)}</span>
                  {e.type === "stop_delivered" && <span style={{ color: C.textMuted }}>#{e.detail}</span>}
                  {e.type === "offer" && <span className="font-mono" style={{ color: C.textMuted }}>{money(Number(e.detail))}</span>}
                  {e.type !== "placed" && <StatusBadge status={e.status} />}
                </span>
                <span style={{ color: C.textMuted }}>{dateTime(e.at)}</span>
              </div>
            </li>
          ))}
        </ol>
        <div className="text-[11px] mt-3" style={{ color: C.textMuted }}>
          {t("Built from the booking, offer and stop timestamps; status changes appear only when the app recorded them.")}
        </div>
      </InfoCard>
    </>
  );
}

function DeliverySide({ p }: { p: ParcelBookingDetail }) {
  const navigate = useNavigate();
  const c = p.courier;
  const link = c?.kind === "provider" ? `/providers/registry/${c.id}` : c?.kind === "fleet_driver" ? `/operations/food-delivery/drivers/${c.id}` : null;
  return (
    <>
      <InfoCard title={t("Courier")}>
        {!c ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No courier assigned yet.")}</div> : (
          <>
            <div className={`flex items-center gap-2 mb-2 ${link ? "cursor-pointer" : ""}`} onClick={link ? () => navigate(link) : undefined}>
              <Truck size={14} color={C.textSecondary} />
              <span className={`text-sm font-medium ${link ? "underline" : ""}`} style={{ color: C.textPrimary }} dir="auto">{courierLabel(c)}</span>
            </div>
            <InfoRow label={t("Type")} value={courierKind(c)} />
            {c.phone && <InfoRow label={t("Phone")} value={<span dir="ltr">{c.phone}</span>} />}
          </>
        )}
      </InfoCard>
      <InfoCard title={t("Parcel")}>
        <InfoRow label={t("Category")} value={p.category ? <span dir="auto">{localized(p.category.name)}</span> : "—"} />
        <InfoRow label={t("Vehicle")} value={p.vehicle_type ? <span dir="auto">{localized(p.vehicle_type.name)}</span> : "—"} />
        <InfoRow label={t("Delivery type")} value={codeLabel(p.delivery_type)} />
        {p.scheduled_at && <InfoRow label={t("Scheduled at")} value={dateTime(p.scheduled_at)} />}
        <InfoRow label={t("Weight")} value={p.parcel.weight_kg !== null ? `${p.parcel.weight_kg} ${t("kg")}` : "—"} />
        {p.vehicle_type?.max_weight_kg != null && <InfoRow label={t("Vehicle max weight")} value={`${p.vehicle_type.max_weight_kg} ${t("kg")}`} />}
        {p.vehicle_type && <InfoRow label={t("Vehicle tariff")} value={`${money(p.vehicle_type.base_price)} + ${money(p.vehicle_type.price_per_km)}/${t("km")}`} />}
        <InfoRow label={t("Fragile")} value={p.parcel.is_fragile ? t("Yes") : t("No")} />
        <InfoRow label={t("Needs careful handling")} value={p.parcel.requires_handling ? t("Yes") : t("No")} />
        {p.parcel.photo_url && <a href={p.parcel.photo_url} target="_blank" rel="noreferrer" className="text-xs underline" style={{ color: C.blueMid }}>{t("Parcel photo")}</a>}
      </InfoCard>
      {p.cancellation && (
        <InfoCard title={t("Cancellation")}>
          <InfoRow label={t("Reason")} value={p.cancellation.reason ? <span dir="auto">{p.cancellation.reason}</span> : "—"} />
          <InfoRow label={t("Cancelled by")} value={p.cancellation.by ?? "—"} />
        </InfoCard>
      )}
    </>
  );
}
