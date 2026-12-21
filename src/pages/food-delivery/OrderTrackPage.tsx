// One food order: the shared booking detail (items, amounts, customer, status history) plus the
// delivery side — stage timings, restaurant, driver, drop-off and the driver's location pings.
import React from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Bike, MapPin, Star, Store } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { InfoCard, InfoRow, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { BookingDetailView } from "@/components/bookings/BookingDetailView";
import { foodDeliveryApi } from "@/api/endpoints";
import { codeLabel, dateTime, duration, restaurantLabel } from "@/api/format";
import type { FoodOrderTracking } from "@/api/types";

const BACK = "/operations/food-delivery";

const STAGE_LABELS: Record<string, string> = {
  placed: "Order placed",
  accepted: "Accepted by restaurant",
  ready: "Ready",
  picked_up: "Picked up",
  delivered: "Delivered",
  rejected: "Rejected",
};

export function OrderTrackPage() {
  const { id = "" } = useParams();
  const valid = /^\d+$/.test(id);
  const q = useQuery({ queryKey: ["food-delivery", "order", id], queryFn: () => foodDeliveryApi.tracking(id), enabled: valid });

  if (!valid) return <Navigate to={BACK} replace />;

  const tracking = q.isPending ? <LoadingBlock label="Loading delivery tracking…" height={100} />
    : q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} />
    : <DeliveryPanels o={q.data} />;

  return (
    <BookingDetailView vertical="food" id={id} backTo={BACK} aside={q.data ? <DeliverySide o={q.data} /> : null}>
      {tracking}
    </BookingDetailView>
  );
}

function DeliveryPanels({ o }: { o: FoodOrderTracking }) {
  const tm = o.timings;
  return (
    <>
      <InfoCard title={t("Delivery timeline")}>
        <ol className="space-y-3">
          {o.stages.map((s, i) => (
            <li key={s.key} className="flex items-start gap-3">
              <span className="mt-1 w-2 h-2 rounded-full shrink-0" style={{ background: i === o.stages.length - 1 ? C.gold : C.border }} />
              <div className="flex-1 flex items-center justify-between gap-3 flex-wrap text-xs">
                <span className="font-medium" style={{ color: C.textPrimary }}>{t(STAGE_LABELS[s.key] ?? s.key)}</span>
                <span style={{ color: C.textMuted }}>
                  {dateTime(s.at)}
                  {s.minutes_since_previous !== null && <> · <span className="font-mono">+{duration(s.minutes_since_previous)}</span></>}
                </span>
              </div>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mt-4 text-center">
          {([
            ["Accept", tm.accept_minutes], ["Preparation", tm.prep_minutes], ["Wait for pickup", tm.wait_for_pickup_minutes],
            ["Ride", tm.ride_minutes], ["Total", tm.total_minutes],
          ] as [string, number | null][]).map(([label, v]) => (
            <div key={label} className="rounded-lg py-2" style={{ background: C.bg }}>
              <div className="text-sm font-bold font-mono" style={{ color: C.textPrimary }}>{duration(v)}</div>
              <div className="text-[10px] uppercase tracking-wide" style={{ color: C.textMuted }}>{t(label)}</div>
            </div>
          ))}
        </div>
        {tm.on_time !== null && (
          <div className="text-xs mt-3" style={{ color: tm.on_time ? C.green : C.red }}>
            {t(tm.on_time ? "Delivered within the promised time" : "Delivered later than promised")}
            {o.delivery.estimated_max !== null && <> ({t("promised")} {o.delivery.estimated_min}–{o.delivery.estimated_max} {t("min")})</>}
          </div>
        )}
      </InfoCard>

      <InfoCard title={t("Driver location pings")}>
        {o.tracking.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No tracking updates recorded for this order.")}</div> : (
          <ol className="space-y-2">
            {o.tracking.map(p => (
              <li key={p.id} className="flex items-center justify-between gap-3 text-xs flex-wrap">
                <StatusBadge status={p.status} />
                <span className="font-mono" style={{ color: C.textSecondary }} dir="ltr">
                  {p.lat !== null && p.lng !== null ? `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` : "—"}
                </span>
                <span style={{ color: C.textMuted }}>{dateTime(p.at)}</span>
              </li>
            ))}
          </ol>
        )}
      </InfoCard>

      {o.rating && (
        <InfoCard title={t("Customer rating")}>
          <div className="flex items-center gap-1 text-sm font-semibold" style={{ color: C.textPrimary }}>
            <Star size={14} fill={C.orange} color={C.orange} />{o.rating.rating.toFixed(1)}
            <span className="text-xs font-normal ms-2" style={{ color: C.textMuted }}>{dateTime(o.rating.created_at)}</span>
          </div>
          {o.rating.comment && <p className="text-sm mt-2" style={{ color: C.textSecondary }} dir="auto">{o.rating.comment}</p>}
          {o.rating.provider_reply && (
            <p className="text-xs mt-2 ps-3 border-s-2" style={{ color: C.textSecondary, borderColor: C.gold }} dir="auto">
              <span className="font-semibold">{t("Restaurant reply")}:</span> {o.rating.provider_reply}
            </p>
          )}
        </InfoCard>
      )}
    </>
  );
}

function DeliverySide({ o }: { o: FoodOrderTracking }) {
  const navigate = useNavigate();
  const d = o.delivery;
  return (
    <>
      <InfoCard title={t("Restaurant")}>
        {o.restaurant ? (
          <>
            <div className="flex items-center gap-2 mb-2">
              <Store size={14} color={C.textMuted} />
              <button className="font-medium text-sm hover:underline text-start" style={{ color: C.blueMid }} dir="auto"
                onClick={() => navigate(`/operations/restaurant/providers/${o.restaurant!.id}`)}>{restaurantLabel(o.restaurant)}</button>
            </div>
            {o.restaurant.phone && <InfoRow label={t("Phone")} value={<span dir="ltr">{o.restaurant.phone}</span>} />}
            {o.restaurant.address && <InfoRow label={t("Address")} value={<span dir="auto">{o.restaurant.address}</span>} />}
          </>
        ) : <div className="text-xs" style={{ color: C.textMuted }}>—</div>}
      </InfoCard>

      <InfoCard title={t("Driver")}>
        {o.driver ? (
          <>
            <div className="flex items-center gap-2 mb-2">
              <Bike size={14} color={C.textMuted} />
              <span className="font-medium text-sm" style={{ color: C.textPrimary }} dir="auto">{o.driver.name}</span>
              <StatusBadge status={o.driver.is_active ? o.driver.status : "inactive"} />
            </div>
            {o.driver.phone && <InfoRow label={t("Phone")} value={<span dir="ltr">{o.driver.phone}</span>} />}
            <InfoRow label={t("Vehicle")} value={o.driver.vehicle_type ? codeLabel(o.driver.vehicle_type) : "—"} />
            <InfoRow label={t("Rating")} value={o.driver.rating ? o.driver.rating.toFixed(2) : t("New")} />
          </>
        ) : <div className="text-xs" style={{ color: C.textMuted }}>{t(o.type === "pickup" ? "Pickup order — no driver" : "No driver assigned")}</div>}
      </InfoCard>

      <InfoCard title={t(o.type === "pickup" ? "Pickup" : "Drop-off")}>
        <InfoRow label={t("Order type")} value={t(o.type === "pickup" ? "Pickup" : "Delivery")} />
        {d.address && <InfoRow label={t("Delivery address")} value={<span className="whitespace-pre-line" dir="auto">{d.address}</span>} />}
        {d.lat !== null && d.lng !== null && (
          <InfoRow label={t("Coordinates")} value={<span className="inline-flex items-center gap-1 font-mono" dir="ltr"><MapPin size={11} />{d.lat.toFixed(5)}, {d.lng.toFixed(5)}</span>} />
        )}
        {d.estimated_max !== null && <InfoRow label={t("Promised time")} value={`${d.estimated_min ?? "?"}–${d.estimated_max} ${t("min")}`} />}
        {d.delay_minutes ? <InfoRow label={t("Reported delay")} value={duration(d.delay_minutes)} /> : null}
      </InfoCard>
    </>
  );
}
