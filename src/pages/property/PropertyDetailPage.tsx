// One rental listing: details, photos, amenities, rooms and beds, the host calendar, occupancy and bookings.
import React, { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, CalendarDays, DollarSign, ExternalLink, Home, Star } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { BackBtn, InfoCard, InfoRow, KPICard, OutlineBtn, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs, PeriodSwitch } from "@/components/ui/Toolbar";
import { PropertyBookingsTable } from "@/components/property/PropertyBookingsTable";
import { propertiesApi } from "@/api/endpoints";
import { date, dateTime, localized, money, num } from "@/api/format";
import type { OccupancyPeriod, PropertyDetail } from "@/api/types";
import { ratingLabel } from "./PropertyPage";

const BACK = "/operations/property";
type Tab = "Overview" | "Rooms" | "Calendar" | "Bookings";

const OCCUPANCY_PERIODS: { key: OccupancyPeriod; label: string }[] = [
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "365d", label: "12 Months" },
];

export function PropertyDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("Overview");
  const [period, setPeriod] = useState<OccupancyPeriod>("90d");
  const valid = /^\d+$/.test(id);
  const q = useQuery({ queryKey: ["properties", "detail", id, period], queryFn: () => propertiesApi.get(id, period), enabled: valid });

  if (!valid) return <Navigate to={BACK} replace />;
  if (q.isPending) return <LoadingBlock label="Loading listing…" />;
  if (q.isError) return <div className="space-y-4"><BackBtn to={BACK} /><ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;

  const p = q.data;
  const o = p.occupancy;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <BackBtn to={BACK} />
          {p.image_url
            ? <img src={p.image_url} alt="" className="w-12 h-12 rounded-xl object-cover" style={{ background: C.bg }} />
            : <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: C.bg, color: C.textMuted }}><Home size={18} /></div>}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold" style={{ color: C.textPrimary }} dir="auto">{p.title}</h1>
              <StatusBadge status={p.status} />
            </div>
            <div className="text-xs mt-0.5" style={{ color: C.textMuted }}>
              <span className="font-mono">#{p.id}</span>
              {p.type && <> · <span dir="auto">{localized(p.type.name)}</span></>}
              {p.city && <> · <span dir="auto">{[p.area, p.city].filter(Boolean).join(", ")}</span></>}
              {p.provider && <> · <span dir="auto">{p.provider.name ?? `#${p.provider.id}`}</span></>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <PeriodSwitch value={period} options={OCCUPANCY_PERIODS} onChange={setPeriod} />
          {p.provider && (
            <OutlineBtn small onClick={() => navigate(`/providers/registry/${p.provider!.id}`)}><ExternalLink size={12} />{t("Host profile")}</OutlineBtn>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KPICard title={t("Bookings")} value={num(p.bookings.total)}
          sub={`${num(p.bookings.upcoming)} ${t("upcoming")} · ${num(p.bookings.open)} ${t("open")} · ${num(p.bookings.cancelled)} ${t("cancelled")}`}
          icon={<BarChart3 size={15} />} accent={C.blueMid} />
        <KPICard title={t("Completed stays value")} value={money(p.completed_value, p.currency)}
          sub={`${num(p.bookings.completed)} ${t("stays")} · ${num(p.completed_nights)} ${t("nights")}`} icon={<DollarSign size={15} />} accent={C.green} />
        <KPICard title={t("Occupancy")} value={o?.rate == null ? "—" : `${o.rate}%`}
          sub={o ? `${num(o.booked_nights)} / ${num(o.bookable_nights)} ${t("nights")} · ${num(o.blocked_nights)} ${t("blocked")}` : "—"}
          icon={<CalendarDays size={15} />} accent={C.purple} />
        <KPICard title={t("Rating")} value={ratingLabel(p.rating)}
          sub={p.rating.count > 0 ? t("From guest reviews") : t("Shown on the listing; no guest reviews recorded")} icon={<Star size={15} />} accent={C.orange} />
      </div>

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Overview", label: "Overview" },
        { key: "Rooms", label: "Rooms", count: p.rooms.length },
        { key: "Calendar", label: "Calendar", count: p.calendar.length },
        { key: "Bookings", label: "Bookings", count: p.bookings.total },
      ]} />

      {tab === "Overview" && <Overview p={p} />}
      {tab === "Rooms" && <Rooms p={p} />}
      {tab === "Calendar" && <Calendar p={p} />}
      {tab === "Bookings" && <PropertyBookingsTable propertyId={p.id} />}
    </div>
  );
}

function Overview({ p }: { p: PropertyDetail }) {
  const groups = new Map<string, string[]>();
  p.amenities.forEach(a => {
    const key = a.category ? localized(a.category.name) : t("Other");
    groups.set(key, [...(groups.get(key) ?? []), localized(a.name)]);
  });
  const yes = (v: boolean | null) => (v === null ? "—" : v ? t("Yes") : t("No"));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 space-y-4">
        {p.description && (
          <InfoCard title={t("Description")}>
            <p className="text-xs leading-relaxed" style={{ color: C.textSecondary }} dir="auto">{p.description}</p>
          </InfoCard>
        )}
        <InfoCard title={t("Photos")}>
          {p.images.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No photos uploaded.")}</div> : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {p.images.map(img => (
                <a key={img.id} href={img.url ?? undefined} target="_blank" rel="noreferrer" className="relative block rounded-lg overflow-hidden aspect-[4/3]" style={{ background: C.bg }}>
                  {img.url && <img src={img.url} alt="" className="w-full h-full object-cover" />}
                  {img.is_primary && <span className="absolute top-1 start-1 text-[10px] px-1.5 py-0.5 rounded" style={{ background: C.gold, color: "#fff" }}>{t("Cover")}</span>}
                </a>
              ))}
            </div>
          )}
        </InfoCard>
        <InfoCard title={t("Amenities")}>
          {groups.size === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No amenities listed.")}</div>
            : [...groups.entries()].map(([group, names]) => (
              <div key={group} className="mb-3 last:mb-0">
                <div className="text-[11px] font-semibold uppercase tracking-wide mb-1.5" style={{ color: C.textMuted }} dir="auto">{group}</div>
                <div className="flex flex-wrap gap-1.5">
                  {names.map((n, i) => <span key={i} className="px-2 py-0.5 rounded-full text-xs" style={{ background: C.bg, color: C.textSecondary }} dir="auto">{n}</span>)}
                </div>
              </div>
            ))}
        </InfoCard>
      </div>
      <div className="space-y-4">
        <InfoCard title={t("Pricing")}>
          <InfoRow label={t("Base price per night")} value={money(p.base_price, p.currency)} mono />
          <InfoRow label={t("Cleaning fee")} value={money(p.fees.cleaning_fee, p.currency)} mono />
          <InfoRow label={t("Security deposit")} value={money(p.fees.security_deposit, p.currency)} mono />
        </InfoCard>
        <InfoCard title={t("Capacity & rules")}>
          <InfoRow label={t("Max adults")} value={p.max_adults ?? "—"} />
          <InfoRow label={t("Max children")} value={p.house_rules.max_children ?? "—"} />
          <InfoRow label={t("Check-in from")} value={p.house_rules.check_in_time?.slice(0, 5) ?? "—"} />
          <InfoRow label={t("Check-out by")} value={p.house_rules.check_out_time?.slice(0, 5) ?? "—"} />
          <InfoRow label={t("Size")} value={p.size ? `${num(p.size.value)} ${p.size.unit}` : "—"} />
          <InfoRow label={t("Floor")} value={p.building.floor ?? "—"} />
          <InfoRow label={t("Elevator")} value={yes(p.building.has_elevator)} />
        </InfoCard>
        <InfoCard title={t("Location")}>
          <InfoRow label={t("Address")} value={p.location.address ? <span dir="auto">{p.location.address}</span> : "—"} />
          <InfoRow label={t("Area")} value={p.location.area ? <span dir="auto">{p.location.area}</span> : "—"} />
          <InfoRow label={t("City")} value={p.location.city ? <span dir="auto">{p.location.city}</span> : "—"} />
          <InfoRow label={t("Exact location shown to guests")} value={yes(p.location.is_visible)} />
          {p.location.lat !== null && p.location.lng !== null && (
            <a href={`https://www.google.com/maps?q=${p.location.lat},${p.location.lng}`} target="_blank" rel="noreferrer"
              className="text-xs underline" style={{ color: C.blueMid }}>{t("Open in maps")}</a>
          )}
        </InfoCard>
        <InfoCard title={t("Record")}>
          <InfoRow label={t("Created")} value={dateTime(p.created_at)} />
          <InfoRow label={t("Last updated")} value={dateTime(p.updated_at)} />
          {p.media.video_url && <InfoRow label={t("Video")} value={<a href={p.media.video_url} target="_blank" rel="noreferrer" className="underline">{t("Open")}</a>} />}
        </InfoCard>
      </div>
    </div>
  );
}

function Rooms({ p }: { p: PropertyDetail }) {
  if (p.rooms.length === 0) {
    return <InfoCard><div className="text-xs text-center py-6" style={{ color: C.textMuted }}>{t("The host has not added rooms to this listing.")}</div></InfoCard>;
  }
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {p.rooms.map((r, i) => (
        <div key={r.id} className="rounded-xl border p-4" style={{ background: C.card, borderColor: C.border }}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold" style={{ color: C.textPrimary }} dir="auto">{localized(r.type)}</span>
            <span className="text-[11px] font-mono" style={{ color: C.textMuted }}>{i + 1}</span>
          </div>
          <div className="text-xs mt-1.5" style={{ color: C.textSecondary }}>
            {r.beds.length === 0 ? t("No beds listed") : r.beds.map((b, j) => <span key={j} className="me-2" dir="auto">{b.count} × {localized(b.type)}</span>)}
          </div>
          {r.photos.length > 0 && <div className="text-[11px] mt-1" style={{ color: C.textMuted }}>{num(r.photos.length)} {t("photos")}</div>}
        </div>
      ))}
    </div>
  );
}

function Calendar({ p }: { p: PropertyDetail }) {
  return (
    <InfoCard title={t("Host calendar")}>
      {p.calendar.length === 0
        ? <div className="text-xs" style={{ color: C.textMuted }}>{t("No calendar ranges: every night counts as bookable for occupancy.")}</div>
        : p.calendar.map(c => (
          <div key={c.id} className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0 text-xs" style={{ borderColor: C.border }}>
            <span style={{ color: C.textPrimary }}>{date(c.from)} → {date(c.to)}</span>
            <span className="flex items-center gap-2">
              {c.note && <span style={{ color: C.textMuted }} dir="auto">{c.note}</span>}
              <StatusBadge status={c.status} />
            </span>
          </div>
        ))}
      <div className="text-[11px] mt-3" style={{ color: C.textMuted }}>
        {t("Occupancy window")}: {date(p.occupancy_window.from)} – {date(p.occupancy_window.to)}
      </div>
    </InfoCard>
  );
}
