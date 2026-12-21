// One restaurant: profile, halls and tables, reservation and order settings, menu, and its
// reservations and delivery orders. Read-only.
import React, { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, ExternalLink, LayoutGrid, ShoppingBag, Star, UtensilsCrossed } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { BackBtn, InfoCard, InfoRow, KPICard, ModuleTag, OutlineBtn, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { EmptyNote, Panel } from "@/components/service-modules/Panels";
import { ReservationsTable } from "@/components/restaurant/ReservationsTable";
import { FoodOrdersTable } from "@/components/food-delivery/FoodOrdersTable";
import { restaurantsApi } from "@/api/endpoints";
import { codeLabel, duration, localized, money, num } from "@/api/format";
import type { RestaurantDetail } from "@/api/types";

type Tab = "Overview" | "Floor" | "Reservations" | "Orders" | "Menu";

const BACK = "/operations/restaurant";

export function RestaurantDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("Overview");
  const valid = /^\d+$/.test(id);
  const q = useQuery({ queryKey: ["restaurant", id], queryFn: () => restaurantsApi.get(id), enabled: valid });

  if (!valid) return <Navigate to={BACK} replace />;
  if (q.isPending) return <LoadingBlock label="Loading restaurant…" />;
  if (q.isError) return <div className="space-y-4"><BackBtn to={BACK} /><ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;

  const r = q.data;
  const name = localized(r.name) === "—" ? `#${r.id}` : localized(r.name);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <BackBtn to={BACK} />
          {r.image_url
            ? <img src={r.image_url} alt="" className="w-11 h-11 rounded-xl object-cover" />
            : <span className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: C.bg }}><UtensilsCrossed size={18} color={C.textMuted} /></span>}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold" style={{ color: C.textPrimary }} dir="auto">{name}</h1>
              <StatusBadge status={r.status} />
              {r.is_delivery && <ModuleTag label={t("Delivery")} />}
            </div>
            <div className="text-xs mt-0.5" style={{ color: C.textMuted }} dir="auto">
              <span className="font-mono">#{r.id}</span>
              {r.branch && <> · {localized(r.branch)}</>}
              {r.type && <> · {localized(r.type.name)}</>}
              {r.provider && <> · {t("Owned by")} {r.provider.name ?? `#${r.provider.id}`}</>}
            </div>
          </div>
        </div>
        {r.provider && (
          <OutlineBtn small onClick={() => navigate(`/providers/registry/${r.provider!.id}`)}>
            <ExternalLink size={12} />{t("Provider profile")}
          </OutlineBtn>
        )}
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KPICard title={t("Seating capacity")} value={`${num(r.floor.seats)} ${t("seats")}`}
          sub={`${num(r.floor.tables)} ${t("tables")} · ${num(r.floor.halls)} ${t("halls")}`} icon={<LayoutGrid size={15} />} accent={C.blueMid} />
        <KPICard title={t("Reservations")} value={num(r.reservations.total)}
          sub={`${num(r.reservations.upcoming)} ${t("upcoming")} · ${num(r.reservations.cancelled)} ${t("cancelled")}`} icon={<CalendarClock size={15} />} accent={C.green} />
        <KPICard title={t("Delivery orders")} value={num(r.orders.total)}
          sub={`${money(r.orders.gmv, "EGP", true)} ${t("GMV")} · ${num(r.orders.open)} ${t("open")}`} icon={<ShoppingBag size={15} />} accent={C.purple} />
        <KPICard title={t("Average rating")} value={r.rating.average === null ? "—" : r.rating.average.toFixed(2)}
          sub={`${num(r.rating.count)} ${t("ratings (orders and reservations)")}`} icon={<Star size={15} />} accent={C.orange} />
      </div>

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Overview", label: "Overview" },
        { key: "Floor", label: "Halls & tables", count: r.floor.tables },
        { key: "Reservations", label: "Reservations", count: r.reservations.total },
        { key: "Orders", label: "Orders", count: r.orders.total },
        { key: "Menu", label: "Menu", count: r.menu.items_total },
      ]} />

      {tab === "Overview" && <Overview r={r} />}
      {tab === "Floor" && <Floor r={r} />}
      {tab === "Reservations" && <ReservationsTable restaurantId={r.id} onOpen={rv => navigate(`/bookings/restaurant/${rv.id}`)} />}
      {tab === "Orders" && <FoodOrdersTable restaurantId={r.id} onOpen={o => navigate(`/operations/food-delivery/orders/${o.id}`)} />}
      {tab === "Menu" && <Menu r={r} />}
    </div>
  );
}

const yesNo = (v: boolean) => t(v ? "Yes" : "No");
const minutes = (v: number | null) => (v === null ? "—" : duration(v));

function Overview({ r }: { r: RestaurantDetail }) {
  const rs = r.reservation_settings;
  const os = r.order_settings;
  const c = r.contact;
  const loc = r.location;
  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
      <InfoCard title={t("Contact & Location")}>
        {r.description && <p className="text-xs mb-3" style={{ color: C.textSecondary }} dir="auto">{localized(r.description)}</p>}
        <InfoRow label={t("Address")} value={<span dir="auto">{[loc.address, loc.area, loc.city, loc.country].filter(Boolean).join(", ") || "—"}</span>} />
        {loc.lat !== null && loc.lng !== null && <InfoRow label={t("Coordinates")} value={<span dir="ltr">{loc.lat}, {loc.lng}</span>} mono />}
        {c.phone_1 && <InfoRow label={t("Phone")} value={<span dir="ltr">{c.phone_1}</span>} />}
        {c.phone_2 && <InfoRow label={t("Phone 2")} value={<span dir="ltr">{c.phone_2}</span>} />}
        {c.landline && <InfoRow label={t("Landline")} value={<span dir="ltr">{c.landline}</span>} />}
        {c.whatsapp && <InfoRow label={t("WhatsApp")} value={<span dir="ltr">{c.whatsapp}</span>} />}
        {c.email && <InfoRow label={t("Email")} value={c.email} />}
        <InfoRow label={t("Profile views")} value={num(r.views)} />
        <InfoRow label={t("Staff accounts")} value={num(r.staff)} />
      </InfoCard>

      <InfoCard title={t("Opening hours")}>
        {r.opening_hours.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No working hours set.")}</div>
          : r.opening_hours.map(h => <InfoRow key={h.day} label={t(h.day)} value={<span dir="ltr" className="font-mono">{h.from}–{h.to}</span>} />)}
        <div className="grid grid-cols-2 gap-2 mt-3 text-center">
          <div className="rounded-lg py-2" style={{ background: C.bg }}>
            <div className="text-base font-bold" style={{ color: C.textPrimary }}>{num(r.waitlist_now)}</div>
            <div className="text-[10px] uppercase tracking-wide" style={{ color: C.textMuted }}>{t("Waitlist now")}</div>
          </div>
          <div className="rounded-lg py-2" style={{ background: C.bg }}>
            <div className="text-base font-bold" style={{ color: C.textPrimary }}>{num(r.dining_now)}</div>
            <div className="text-[10px] uppercase tracking-wide" style={{ color: C.textMuted }}>{t("Tables in use now")}</div>
          </div>
        </div>
      </InfoCard>

      <InfoCard title={t("Status breakdown")}>
        <div className="text-[11px] font-bold uppercase tracking-wide mb-1" style={{ color: C.textMuted }}>{t("Reservations")}</div>
        {r.reservation_statuses.filter(s => s.count > 0).length === 0 ? <div className="text-xs mb-2" style={{ color: C.textMuted }}>—</div>
          : r.reservation_statuses.filter(s => s.count > 0).map(s => <StatusCount key={s.status} status={s.status} count={s.count} />)}
        <div className="text-[11px] font-bold uppercase tracking-wide mt-3 mb-1" style={{ color: C.textMuted }}>{t("Delivery orders")}</div>
        {r.order_statuses.filter(s => s.count > 0).length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>—</div>
          : r.order_statuses.filter(s => s.count > 0).map(s => <StatusCount key={s.status} status={s.status} count={s.count} />)}
      </InfoCard>

      <InfoCard title={t("Reservation settings")}>
        {!rs ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No reservation settings saved.")}</div> : (
          <>
            <div className="text-[11px] mb-2" style={{ color: C.textMuted }}>{t("Shared by all restaurants of this provider.")}</div>
            <InfoRow label={t("Confirmation")} value={rs.confirmation_mode ? codeLabel(rs.confirmation_mode) : "—"} />
            <InfoRow label={t("Reservation length")} value={minutes(rs.duration_minutes)} />
            <InfoRow label={t("Gap between reservations")} value={minutes(rs.gap_minutes)} />
            <InfoRow label={t("Booking cutoff")} value={minutes(rs.booking_cutoff_minutes)} />
            <InfoRow label={t("Party size")} value={`${rs.party_size.min ?? "?"}–${rs.party_size.max ?? "?"}`} />
            <InfoRow label={t("Free cancellation until")} value={rs.free_cancel_until_minutes === null ? "—" : `${duration(rs.free_cancel_until_minutes)} ${t("before")}`} />
            <InfoRow label={t("Payment")} value={rs.payment_mode ? codeLabel(rs.payment_mode) : "—"} />
            {rs.deposit && <InfoRow label={t("Deposit")} value={rs.deposit.type === "percentage" ? `${rs.deposit.value}%` : money(rs.deposit.value)} />}
            {rs.no_show_fee && <InfoRow label={t("No-show fee")} value={rs.no_show_fee.type === "percentage" ? `${rs.no_show_fee.value}%` : money(rs.no_show_fee.value)} />}
            <InfoRow label={t("Mark no-show after")} value={minutes(rs.mark_no_show_after_minutes)} />
            <InfoRow label={t("Seating")} value={rs.seating_mode ? codeLabel(rs.seating_mode) : "—"} />
            <InfoRow label={t("Waitlist")} value={yesNo(rs.waitlist_enabled)} />
            <InfoRow label={t("Walk-ins")} value={yesNo(rs.walk_in_allowed)} />
            <InfoRow label={t("QR check-in")} value={yesNo(rs.qr_checkin_enabled)} />
            {rs.policy && <p className="text-xs mt-2" style={{ color: C.textSecondary }} dir="auto">{rs.policy}</p>}
          </>
        )}
      </InfoCard>

      <InfoCard title={t("Order & delivery settings")}>
        {!os ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No order settings saved.")}</div> : (
          <>
            <InfoRow label={t("Order acceptance")} value={os.acceptance_mode ? codeLabel(os.acceptance_mode) : "—"} />
            <InfoRow label={t("Preparation time")} value={minutes(os.preparation_minutes)} />
            <InfoRow label={t("Auto-cancel unaccepted after")} value={minutes(os.auto_cancel_after_minutes)} />
            <InfoRow label={t("Customers can edit orders")} value={yesNo(os.allow_edit)} />
            <InfoRow label={t("Delivery by")} value={os.delivery_type === "platform" ? t("Platform drivers") : os.delivery_type === "self" ? t("Restaurant's own drivers") : "—"} />
            <InfoRow label={t("Auto-assign driver")} value={yesNo(os.auto_assign_driver)} />
            <InfoRow label={t("Max delivery distance")} value={os.max_distance_km === null ? "—" : `${os.max_distance_km} km`} />
            <InfoRow label={t("Minimum order")} value={money(os.min_order_value)} />
          </>
        )}
      </InfoCard>

      {r.images.length > 0 && (
        <InfoCard title={t("Photos")}>
          <div className="grid grid-cols-3 gap-2">
            {r.images.map((img, i) => img.url && <img key={i} src={img.url} alt="" className="w-full h-20 object-cover rounded-lg" />)}
          </div>
        </InfoCard>
      )}
    </div>
  );
}

function Floor({ r }: { r: RestaurantDetail }) {
  if (r.halls.length === 0) return <Panel title="Halls & tables"><EmptyNote label="This restaurant has no halls set up for table reservations." /></Panel>;
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {r.halls.map(h => (
        <Panel key={h.id} title={h.name} subtitle={[h.type ? localized(h.type) : null, h.floor !== null ? `${t("Floor")} ${h.floor}` : null].filter(Boolean).join(" · ")}
          actions={<div className="flex gap-1">{!h.is_active && <StatusBadge status="inactive" />}{h.layout_status && <ModuleTag label={codeLabel(h.layout_status)} />}</div>}>
          <div className="text-[11px] mb-2" style={{ color: C.textMuted }}>
            {num(h.tables.length)} {t("tables")} · {num(h.tables.filter(tb => tb.is_active).reduce((a, tb) => a + tb.capacity, 0))} {t("seats")}
            {h.default_duration_min !== null && <> · {t("Default reservation")} {duration(h.default_duration_min)}</>}
          </div>
          {h.tables.length === 0 ? <EmptyNote label="No tables in this hall." /> : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {h.tables.map(tb => (
                <div key={tb.id} className="rounded-lg border p-2 text-center" title={tb.shape ?? undefined}
                  style={{ borderColor: C.border, background: tb.is_active && tb.is_bookable ? C.bg : "transparent", opacity: tb.is_active ? 1 : 0.5 }}>
                  <div className="text-xs font-bold font-mono" style={{ color: C.textPrimary }}>{tb.code}</div>
                  <div className="text-[11px]" style={{ color: C.textSecondary }}>{tb.capacity} {t("seats")}</div>
                  {!tb.is_bookable && <div className="text-[10px]" style={{ color: C.orange }}>{t("Not bookable")}</div>}
                </div>
              ))}
            </div>
          )}
        </Panel>
      ))}
    </div>
  );
}

function Menu({ r }: { r: RestaurantDetail }) {
  const m = r.menu;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <InfoCard><InfoRow label={t("Categories")} value={num(m.categories_total)} /></InfoCard>
        <InfoCard><InfoRow label={t("Dishes active")} value={`${num(m.items_active)} / ${num(m.items_total)}`} /></InfoCard>
        <InfoCard><InfoRow label={t("Out of stock")} value={num(m.items_out_of_stock)} /></InfoCard>
        <InfoCard><InfoRow label={t("Price range")} value={m.price ? `${money(m.price.min)} – ${money(m.price.max)}` : "—"} /></InfoCard>
      </div>
      {m.categories.length === 0 ? <Panel title="Menu"><EmptyNote label="No menu categories yet." /></Panel> : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {m.categories.map(cat => (
            <Panel key={cat.id} title={localized(cat.name)} subtitle={`${num(cat.items.length)} ${t("dishes")}`}
              actions={<div className="flex gap-1">{cat.status !== "active" && <StatusBadge status={cat.status} />}{!cat.is_visible && <StatusBadge status="hidden" />}</div>}>
              {cat.items.length === 0 ? <EmptyNote label="No dishes in this category." /> : cat.items.map(it => (
                <div key={it.id} className="flex items-center justify-between gap-3 py-1.5 text-xs border-b last:border-b-0" style={{ borderColor: C.border }}>
                  <span className="truncate" style={{ color: C.textPrimary }} dir="auto">{localized(it.name)}</span>
                  <span className="flex items-center gap-2 shrink-0">
                    {it.is_out_of_stock && <span style={{ color: C.red }}>{t("Out of stock")}</span>}
                    {(it.status !== "active" || !it.is_visible) && <StatusBadge status="hidden" />}
                    <span className="font-mono" style={{ color: C.textSecondary }}>{money(it.price)}</span>
                  </span>
                </div>
              ))}
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusCount({ status, count }: { status: string; count: number }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-xs border-b last:border-b-0" style={{ borderColor: C.border }}>
      <StatusBadge status={status} />
      <span className="font-mono" style={{ color: C.textPrimary }}>{num(count)}</span>
    </div>
  );
}
