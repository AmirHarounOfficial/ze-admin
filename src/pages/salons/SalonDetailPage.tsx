// One salon or freelancer: profile, branches, appointments, services and team, and the switches an admin has.
import React, { useState } from "react";
import { Navigate, useNavigate, useOutletContext, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, ExternalLink, PauseCircle, Pencil, PlayCircle, Power, Scissors, Star, Users2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { BackBtn, InfoCard, InfoRow, KPICard, ModuleTag, OutlineBtn, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { Field, Text, WEEKDAYS } from "@/components/hr/shared";
import { Check, Thumb, useCatalogueAction } from "@/components/catalogue/shared";
import { SalonBookingsTable } from "@/components/salons/SalonBookingsTable";
import { SalonServicesTable } from "@/components/salons/SalonServicesTable";
import { SalonStylistsTable } from "@/components/salons/SalonStylistsTable";
import { ReasonDialog, SALONS_KEY, SALONS_URL, salonLabel } from "@/components/salons/shared";
import { salonsApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { codeLabel, localized, money, num } from "@/api/format";
import type { SalonBranch, SalonDetail } from "@/api/types";

type Tab = "Overview" | "Appointments" | "Services" | "Team";
type Dialog = "power" | "pause" | "display" | null;

const PLACES = { salon: "At the salon", home: "At home", both: "Salon and home" };
const AUDIENCES = { men: "Men", women: "Women", kids: "Kids" };

export function SalonDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const canEdit = useAuth().can("dashboard.bookings.salons.manage");
  const [tab, setTab] = useState<Tab>("Overview");
  const [dialog, setDialog] = useState<Dialog>(null);
  const valid = /^\d+$/.test(id);
  const q = useQuery({ queryKey: [SALONS_KEY, "one", id], queryFn: () => salonsApi.get(id), enabled: valid });

  if (!valid) return <Navigate to={SALONS_URL} replace />;
  if (q.isPending) return <LoadingBlock label="Loading salon…" />;
  if (q.isError) return <div className="space-y-4"><BackBtn to={SALONS_URL} /><ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;
  const s = q.data;
  const close = () => setDialog(null);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <BackBtn to={SALONS_URL} />
          <Thumb url={s.image_url} className="w-11 h-11 rounded-xl" />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-bold" style={{ color: C.textPrimary }} dir="auto">{salonLabel(s)}</h1>
              <StatusBadge status={s.status} />
              {s.type === "freelance" && <ModuleTag label={t("Freelancer")} />}
              {s.is_featured && <ModuleTag label={t("Featured")} />}
              {s.is_premium && <ModuleTag label={t("Premium")} />}
            </div>
            <div className="text-xs mt-0.5" style={{ color: C.textMuted }}>
              <span className="font-mono">#{s.id}</span> · {t("Owned by")} <bdi>{s.provider.name ?? `#${s.provider.id}`}</bdi>
            </div>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {canEdit && s.status !== "removed" && (
            <>
              <OutlineBtn small onClick={() => setDialog("display")}><Pencil size={12} /> {t("Badge and position")}</OutlineBtn>
              <OutlineBtn small onClick={() => setDialog("pause")}>{s.bookings_paused ? <PlayCircle size={12} /> : <PauseCircle size={12} />} {t(s.bookings_paused ? "Resume bookings" : "Pause bookings")}</OutlineBtn>
              <OutlineBtn small onClick={() => setDialog("power")}><Power size={12} /> {t(s.is_active ? "Turn off" : "Turn on")}</OutlineBtn>
            </>
          )}
          <OutlineBtn small onClick={() => navigate(`/providers/registry/${s.provider.id}`)}><ExternalLink size={12} /> {t("Provider profile")}</OutlineBtn>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KPICard title={t("Appointments")} value={num(s.bookings.total)} sub={`${num(s.bookings.open)} ${t("open")} · ${num(s.bookings.completed)} ${t("completed")}`} icon={<CalendarClock size={15} />} accent={C.green} />
        <KPICard title={t("Completed value")} value={money(s.bookings.gmv, "EGP", true)} sub={`${t("Prices")} ${money(s.price_range.min)} – ${money(s.price_range.max)}`} icon={<Scissors size={15} />} accent={C.gold} />
        <KPICard title={t("Team")} value={num(s.stylists_count)} sub={`${num(s.services_count)} ${t("services")} · ${num(s.branches_count)} ${t("branches")}`} icon={<Users2 size={15} />} accent={C.blueMid} />
        <KPICard title={t("Average rating")} value={s.rating.average === null ? "—" : s.rating.average.toFixed(2)} sub={`${num(s.rating.count)} ${t("reviews")} · ${num(s.favourites)} ${t("favourites")}`} icon={<Star size={15} />} accent={C.orange} />
      </div>

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "Overview", label: "Overview" }, { key: "Appointments", label: "Appointments", count: s.bookings.total },
        { key: "Services", label: "Services", count: s.services_count }, { key: "Team", label: "Team", count: s.stylists_count },
      ]} />
      {tab === "Overview" && <Overview s={s} />}
      {tab === "Appointments" && <SalonBookingsTable salonId={s.id} />}
      {tab === "Services" && <SalonServicesTable salonId={s.id} />}
      {tab === "Team" && <SalonStylistsTable salonId={s.id} />}

      {dialog === "power" && (
        <ReasonDialog danger={s.is_active} title={`${t(s.is_active ? "Turn off" : "Turn on")}: ${salonLabel(s)}`}
          description={s.is_active ? "Customers can't find or open it any more. Existing appointments stay as they are." : "Customers can find it and book again."}
          confirmLabel={s.is_active ? "Turn off" : "Turn on"} done="Salon saved." run={reason => salonsApi.save(s.id, { is_active: !s.is_active, reason })} onClose={close} onDone={showToast} />
      )}
      {dialog === "pause" && (
        <ReasonDialog title={`${t(s.bookings_paused ? "Resume bookings" : "Pause bookings")}: ${salonLabel(s)}`}
          description={s.bookings_paused ? "Customers can book again." : "Customers still see it but can't make new bookings."}
          confirmLabel={s.bookings_paused ? "Resume bookings" : "Pause bookings"} done="Salon saved."
          run={reason => salonsApi.save(s.id, { bookings_paused: !s.bookings_paused, reason })} onClose={close} onDone={showToast} />
      )}
      {dialog === "display" && <DisplayDialog salon={s} onClose={close} onDone={showToast} />}
    </div>
  );
}

function DisplayDialog({ salon: s, onClose, onDone }: { salon: SalonDetail; onClose: () => void; onDone: (msg: string) => void }) {
  const [featured, setFeatured] = useState(s.is_featured);
  const [premium, setPremium] = useState(s.is_premium);
  const [badge, setBadge] = useState(s.badge_label ?? "");
  const a = useCatalogueAction(() => salonsApi.save(s.id, { is_featured: featured, is_premium: premium, badge_label: badge.trim() || null }),
    () => { onDone(t("Salon saved.")); onClose(); }, SALONS_KEY, { badge_label: "Use at most 60 characters." });
  return (
    <ActionDialog open title={`${t("Badge and position")}: ${salonLabel(s)}`} confirmLabel={t("Save")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}>
      <Check label="Featured" hint="Listed higher, with a “featured” badge." checked={featured} onChange={setFeatured} />
      <Check label="Premium" hint="Shows a “premium” badge instead of “featured”." checked={premium} onChange={setPremium} />
      <Field label="Badge text (optional)" hint="Replaces the badges above. The same text shows in both languages."><Text value={badge} onChange={setBadge} dir="auto" maxLength={60} /></Field>
    </ActionDialog>
  );
}

function Overview({ s }: { s: SalonDetail }) {
  const r = s.rules;
  const km = (v: number | null) => (v === null ? "—" : `${num(v)} ${t("km")}`);
  const homeVisits = s.service_place !== "salon";
  const used = s.booking_statuses.filter(x => x.count > 0);
  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
      <InfoCard title={t("Profile")}>
        {s.description && <p className="text-xs mb-3 whitespace-pre-line" style={{ color: C.textSecondary }} dir="auto">{localized(s.description)}</p>}
        <InfoRow label={t("Service place")} value={t(PLACES[s.service_place])} />
        <InfoRow label={t("Serves")} value={s.serves.map(x => t(AUDIENCES[x])).join(", ") || "—"} />
        <InfoRow label={t("Address")} value={<span dir="auto">{[s.location.address, s.area, s.city].filter(Boolean).join(", ") || "—"}</span>} />
        {s.contact.phone && <InfoRow label={t("Phone")} value={<span dir="ltr">{s.contact.phone}</span>} />}
        {s.contact.whatsapp && <InfoRow label={t("WhatsApp")} value={<span dir="ltr">{s.contact.whatsapp}</span>} />}
        {s.contact.email && <InfoRow label={t("Email")} value={s.contact.email} />}
        {s.business.commercial_register && <InfoRow label={t("Commercial register")} value={s.business.commercial_register} mono />}
        {s.business.vat_number && <InfoRow label={t("VAT number")} value={s.business.vat_number} mono />}
      </InfoCard>

      <InfoCard title={t("Booking rules")}>
        <InfoRow label={t("Confirmation")} value={t(r.auto_confirm ? "Automatic" : "By the salon")} />
        <InfoRow label={t("Free cancellation until")} value={`${num(r.cancellation_hours)} ${t("hours before")}`} />
        {homeVisits && (
          <>
            <InfoRow label={t("Home visit area")} value={km(r.home_radius_km)} />
            <InfoRow label={t("Free travel up to")} value={km(r.free_radius_km)} />
            <InfoRow label={t("Fee per km")} value={money(r.fee_per_km)} />
            {r.base_fee !== null && <InfoRow label={t("Base travel fee")} value={money(r.base_fee)} />}
            {r.home_min_order !== null && <InfoRow label={t("Smallest home order")} value={money(r.home_min_order)} />}
          </>
        )}
        <InfoRow label={t("Walk-ins waiting now")} value={num(s.queue_now)} />
        <div className="text-[11px] font-bold uppercase tracking-wide mt-3 mb-1" style={{ color: C.textMuted }}>{t("Appointments by status")}</div>
        {used.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>—</div>
          : used.map(x => <div key={x.status} className="flex items-center justify-between py-1"><StatusBadge status={x.status} /><span className="font-mono text-xs">{num(x.count)}</span></div>)}
      </InfoCard>

      <InfoCard title={t("Branches")}>
        {s.branches.length === 0 ? <div className="text-xs" style={{ color: C.textMuted }}>{t(s.type === "freelance" ? "A freelancer has no branches." : "No branches yet.")}</div>
          : s.branches.map(b => <Branch key={b.id} branch={b} />)}
      </InfoCard>
    </div>
  );
}

function Branch({ branch: b }: { branch: SalonBranch }) {
  return (
    <details className="py-2 border-b last:border-b-0" style={{ borderColor: C.border }} open={b.is_main}>
      <summary className="cursor-pointer text-sm font-medium" style={{ color: C.textPrimary }}>
        <bdi>{localized(b.name)}</bdi>{" "}
        {b.is_main && <ModuleTag label={t("Main")} />}{" "}
        {!b.is_active ? <StatusBadge status="inactive" /> : b.bookings_paused && <StatusBadge status="paused" />}
      </summary>
      <div className="text-xs mt-1.5 space-y-0.5" style={{ color: C.textSecondary }}>
        {b.address && <div dir="auto">{b.address}</div>}
        {b.phone && <div><bdi dir="ltr">{b.phone}</bdi></div>}
        {b.hours.map(h => (
          <div key={h.day} className="flex justify-between">
            <span>{t(WEEKDAYS[h.day] ?? "—")}</span>
            {h.periods.length === 0 ? <span style={{ color: C.textMuted }}>{t("Closed")}</span> : <bdi dir="ltr" className="font-mono">{h.periods.map(p => `${p.from}–${p.to}`).join(", ")}</bdi>}
          </div>
        ))}
      </div>
    </details>
  );
}
