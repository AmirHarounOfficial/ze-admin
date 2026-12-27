// One delivery driver: profile and verification, vehicles and documents, food orders, parcel jobs,
// ratings and emergency alerts. Read-only (no admin action exists for drivers).
import React, { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Bike, CheckCircle2, Clock, Package, ShoppingBag, Star } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { Avatar, BackBtn, InfoCard, InfoRow, KPICard, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { FoodOrdersTable } from "@/components/food-delivery/FoodOrdersTable";
import { foodDeliveryApi } from "@/api/endpoints";
import { ago, codeLabel, date, dateTime, duration, localized, money, num, restaurantLabel } from "@/api/format";
import type { DeliveryDriverDetail } from "@/api/types";

const BACK = "/operations/food-delivery/drivers";
type Tab = "Overview" | "Food orders" | "Parcels";

export function DriverDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("Overview");
  const valid = /^\d+$/.test(id);
  const q = useQuery({ queryKey: ["food-delivery", "driver", id], queryFn: () => foodDeliveryApi.driver(id), enabled: valid });

  if (!valid) return <Navigate to={BACK} replace />;
  if (q.isPending) return <LoadingBlock label="Loading driver…" />;
  if (q.isError) return <div className="space-y-4"><BackBtn to={BACK} /><ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;

  const d = q.data;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <BackBtn to={BACK} />
        <Avatar name={d.name} size={44} />
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg font-bold" style={{ color: C.textPrimary }} dir="auto">{d.name}</h1>
            {d.is_active ? <StatusBadge status={d.status} /> : <StatusBadge status="inactive" />}
            {d.approval_status && <StatusBadge status={d.approval_status} />}
          </div>
          <div className="text-xs mt-0.5" style={{ color: C.textMuted }}>
            <span className="font-mono">#{d.id}</span>
            {d.code && <> · <span className="font-mono">{d.code}</span></>}
            {" · "}{codeLabel(d.delivery_type)} · {t("Joined")} {date(d.created_at)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KPICard title={t("Food orders")} value={num(d.orders.total)}
          sub={`${num(d.orders.open)} ${t("open")} · ${d.orders.last_order_at ? `${t("last")} ${ago(d.orders.last_order_at)}` : t("no orders yet")}`}
          icon={<ShoppingBag size={15} />} accent={C.blueMid} />
        <KPICard title={t("Delivered value")} value={money(d.orders.gmv)} sub={`${num(d.orders.completed)} ${t("completed")} · ${num(d.orders.cancelled)} ${t("cancelled")}`}
          icon={<CheckCircle2 size={15} />} accent={C.green} />
        <KPICard title={t("Driver ride time")} value={duration(d.orders.ride_minutes)} sub={t("Picked up to delivered, completed orders")}
          icon={<Clock size={15} />} accent={C.purple} />
        <KPICard title={t("Average rating")} value={d.ratings.average !== null ? d.ratings.average.toFixed(2) : d.rating ? d.rating.toFixed(2) : "—"}
          sub={d.ratings.count > 0 ? `${num(d.ratings.count)} ${t("customer ratings")}` : t("Stored on the driver profile")}
          icon={<Star size={15} />} accent={C.orange} />
      </div>

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Overview", label: "Overview" },
        { key: "Food orders", label: "Food orders", count: d.orders.total },
        { key: "Parcels", label: "Parcels", count: d.parcels.total },
      ]} />

      {tab === "Overview" && <Overview d={d} />}
      {tab === "Food orders" && <FoodOrdersTable driverId={d.id} onOpen={o => navigate(`/operations/food-delivery/orders/${o.id}`)} />}
      {tab === "Parcels" && <Parcels d={d} />}
    </div>
  );
}

function Overview({ d }: { d: DeliveryDriverDetail }) {
  const yesNo = (v: boolean) => <StatusBadge status={v ? "approved" : "missing"} />;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 space-y-4">
        <InfoCard title={t("Vehicles")}>
          {d.vehicles.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No vehicle registered.")}</div>
            : d.vehicles.map(v => (
              <div key={v.id} className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0 text-xs" style={{ borderColor: C.border }}>
                <span className="flex items-center gap-2" style={{ color: C.textPrimary }}>
                  <Bike size={13} />
                  <span dir="auto">{[localized(v.make), localized(v.model), v.year].filter(x => x && x !== "—").join(" ")}</span>
                  <span style={{ color: C.textMuted }} dir="auto">{localized(v.type)} · {localized(v.color)}</span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="font-mono" dir="ltr">{v.plate}</span>
                  <StatusBadge status={v.approval_status} />
                </span>
              </div>
            ))}
        </InfoCard>
        <InfoCard title={t("Documents")}>
          {d.documents.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No documents uploaded.")}</div>
            : d.documents.map(doc => (
              <div key={doc.id} className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0 text-xs" style={{ borderColor: C.border }}>
                <span style={{ color: C.textPrimary }}>
                  {doc.url ? <a href={doc.url} target="_blank" rel="noreferrer" className="underline">{codeLabel(doc.type)}</a> : codeLabel(doc.type)}
                  {doc.expires_at && <span className="ms-2" style={{ color: C.textMuted }}>{t("Expires")} {date(doc.expires_at)}</span>}
                  {doc.rejection_reason && <span className="block" style={{ color: C.red }} dir="auto">{doc.rejection_reason}</span>}
                </span>
                <StatusBadge status={doc.status} />
              </div>
            ))}
        </InfoCard>
        <InfoCard title={t("Recent ratings")}>
          {d.ratings.recent.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No customer ratings yet.")}</div>
            : d.ratings.recent.map(r => (
              <div key={r.id} className="py-2 border-b last:border-b-0 text-xs" style={{ borderColor: C.border }}>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1"><Star size={11} fill={C.orange} color={C.orange} />{r.rating.toFixed(1)}</span>
                  <span style={{ color: C.textMuted }}>{dateTime(r.created_at)}</span>
                </div>
                {r.comment && <div className="mt-1" style={{ color: C.textSecondary }} dir="auto">{r.comment}</div>}
              </div>
            ))}
        </InfoCard>
      </div>
      <div className="space-y-4">
        <InfoCard title={t("Contact")}>
          <InfoRow label={t("Phone")} value={d.phone ? <span dir="ltr">{d.phone}</span> : "—"} />
          <InfoRow label={t("Email")} value={d.email ?? "—"} />
          <InfoRow label={t("Restaurant")} value={d.restaurant ? <span dir="auto">{restaurantLabel(d.restaurant)}</span> : t("Platform")} />
          {d.company && <InfoRow label={t("Company")} value={<span dir="auto">{d.company.name ?? `#${d.company.id}`}</span>} />}
          <InfoRow label={t("Vehicle")} value={codeLabel(d.vehicle_type)} />
          <InfoRow label={t("Last location ping")} value={ago(d.location.last_ping_at)} />
        </InfoCard>
        <InfoCard title={t("Verification")}>
          <InfoRow label={t("Email verified")} value={yesNo(d.verification.email_verified)} />
          <InfoRow label={t("Phone verified")} value={yesNo(d.verification.phone_verified)} />
          <InfoRow label={t("National ID on file")} value={yesNo(d.verification.has_national_id)} />
          <InfoRow label={t("Bank account on file")} value={yesNo(d.verification.has_bank_account)} />
          {d.verification.bank_name && <InfoRow label={t("Bank")} value={<span dir="auto">{d.verification.bank_name}</span>} />}
        </InfoCard>
        <InfoCard title={t("Emergency alerts")}>
          {d.emergencies.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No emergency alerts.")}</div>
            : d.emergencies.map(e => (
              <div key={e.id} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                <span className="flex items-center gap-1" style={{ color: C.textPrimary }}><AlertTriangle size={11} color={C.red} />{codeLabel(e.type)}</span>
                <span className="flex items-center gap-2"><span style={{ color: C.textMuted }}>{ago(e.created_at)}</span><StatusBadge status={e.status} /></span>
              </div>
            ))}
        </InfoCard>
      </div>
    </div>
  );
}

function Parcels({ d }: { d: DeliveryDriverDetail }) {
  const navigate = useNavigate();
  const p = d.parcels;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KPICard title={t("Parcel jobs")} value={num(p.total)} sub={`${num(p.open)} ${t("open")} · ${num(p.completed)} ${t("delivered")}`}
          icon={<Package size={15} />} accent={C.blueMid} />
        <KPICard title={t("Delivered value")} value={money(p.gmv)} sub={`${num(p.cancelled)} ${t("cancelled")}`} icon={<CheckCircle2 size={15} />} accent={C.green} />
        <KPICard title={t("Offers sent")} value={num(p.offers.total)} sub={`${num(p.offers.accepted)} ${t("accepted")} · ${num(p.offers.pending)} ${t("pending")}`}
          icon={<ShoppingBag size={15} />} accent={C.purple} />
        <KPICard title={t("Offer acceptance")} value={p.offers.total > 0 ? `${Math.round((p.offers.accepted * 100) / p.offers.total)}%` : "—"}
          sub={t("Accepted offers ÷ offers sent")} icon={<Star size={15} />} accent={C.orange} />
      </div>
      <TableWrapper>
        <thead><tr><Th>{t("Booking")}</Th><Th>{t("Status")}</Th><Th>{t("Amount")}</Th><Th>{t("Created")}</Th></tr></thead>
        <tbody>
          {p.recent.length === 0 ? <EmptyRow cols={4} label="This driver has no parcel jobs." />
            : p.recent.map(b => (
              <tr key={b.id} className="cursor-pointer hover:bg-slate-500/5" onClick={() => navigate(`/operations/parcel-delivery/parcels/${b.id}`)}>
                <Td mono>{b.reference}</Td>
                <Td><StatusBadge status={b.status} /></Td>
                <Td mono>{money(b.amount)}</Td>
                <Td><span style={{ color: C.textMuted }}>{dateTime(b.created_at)}</span></Td>
              </tr>
            ))}
        </tbody>
      </TableWrapper>
      {p.total > p.recent.length && <div className="text-xs" style={{ color: C.textMuted }}>{t("Showing the 10 most recent parcel jobs.")}</div>}
    </div>
  );
}
