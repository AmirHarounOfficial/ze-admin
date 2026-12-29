// Live map: everything open right now that has a usable location: open food orders (delivery point),
// delivery drivers who are not offline, open home / car / roadside jobs, roadside captains with assistance on,
// open parcels (first drop-off), stays in progress and today's reservations. Positions are what the apps last
// stored; nothing is simulated. Refreshes every 30 seconds. Read-only.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import L from "leaflet";
import { AlertTriangle, ArrowRight, Compass, MapPin, Minus, Phone, Plus, Search, X } from "lucide-react";
import { C, _lang } from "@/theme";
import { t } from "@/i18n";
import { StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock } from "@/components/ui/DataStates";
import { RefreshButton } from "@/components/ui/Toolbar";
import { operationsApi } from "@/api/endpoints";
import { ago, dateTime, localized, num } from "@/api/format";
import type { LiveLayerKey, LivePoint } from "@/api/types";
import { esc, fitView, opsVerticalColor, opsVerticalLabel, targetPath, useLeafletMap } from "@/components/operations/ops";

const LAYERS: Record<LiveLayerKey, { label: string; unit?: boolean }> = {
  food_order: { label: "Food orders" },
  food_driver: { label: "Delivery drivers", unit: true },
  service_booking: { label: "Service jobs" },
  captain: { label: "Roadside captains", unit: true },
  parcel: { label: "Parcels" },
  property_stay: { label: "Stays in progress" },
  reservation: { label: "Today's reservations" },
  salon_booking: { label: "Today's salon appointments" },
};

const ROLE_LABELS: Record<string, string> = { driver: "Driver", provider: "Provider", captain: "Captain" };

function titleOf(p: LivePoint): string {
  const title = p.title ? localized(p.title) : null;
  return title && title !== "—" ? title : t(LAYERS[p.layer].label);
}

export function LiveMapPage() {
  const navigate = useNavigate();
  const live = useQuery({ queryKey: ["operations", "live-map"], queryFn: operationsApi.liveMap, refetchInterval: 30_000 });
  const data = live.data;
  const [hidden, setHidden] = useState<Set<LiveLayerKey>>(new Set());
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const { containerRef, mapRef } = useLeafletMap();
  const layerGroup = useRef<L.LayerGroup | null>(null);
  const markers = useRef<Record<string, L.CircleMarker>>({});
  const fitted = useRef(false);

  const points = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.points ?? []).filter(p => !hidden.has(p.layer)
      && (!overdueOnly || p.overdue)
      && (!q || [p.reference, titleOf(p), p.subtitle, p.customer?.name, p.customer?.phone, p.person?.name]
        .some(v => v && String(v).toLowerCase().includes(q))));
  }, [data, hidden, overdueOnly, search]);
  const selected = points.find(p => p.key === selectedKey) ?? null;

  // Fit the view to the data the first time it arrives (Egypt when there is none).
  useEffect(() => {
    if (!data || fitted.current || !mapRef.current) return;
    fitView(mapRef.current, data.bounds);
    fitted.current = true;
  }, [data, mapRef]);

  // Redraw markers when the data or filters change.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    layerGroup.current?.remove();
    const group = L.layerGroup().addTo(map);
    layerGroup.current = group;
    markers.current = {};

    points.forEach(p => {
      const color = opsVerticalColor(p.vertical);
      const isSelected = p.key === selectedKey;
      const unit = LAYERS[p.layer].unit;
      const marker = L.circleMarker([p.lat, p.lng], {
        radius: isSelected ? 11 : unit ? 6 : 8,
        color: p.overdue ? C.red : unit ? "#0F172A" : "#fff",
        weight: p.overdue || isSelected ? 3 : 2,
        dashArray: p.overdue ? "3 3" : undefined,
        fillColor: color,
        fillOpacity: unit ? 0.6 : 0.9,
      }).addTo(group);
      marker.bindTooltip(`<b>${esc(t(LAYERS[p.layer].label))}</b> ${esc(p.reference ?? "")}<br/>${esc(titleOf(p))}`, {
        direction: "top", className: _lang === "ar" ? "text-right" : "",
      });
      marker.on("click", () => setSelectedKey(p.key));
      markers.current[p.key] = marker;
    });

    // Pickup / restaurant leg of the selected delivery.
    if (selected?.from) {
      L.polyline([[selected.from.lat, selected.from.lng], [selected.lat, selected.lng]], { color: opsVerticalColor(selected.vertical), weight: 2, dashArray: "6 6" }).addTo(group);
      L.circleMarker([selected.from.lat, selected.from.lng], { radius: 5, color: "#fff", weight: 2, fillColor: "#0F172A", fillOpacity: 1 })
        .bindTooltip(esc(t(selected.layer === "parcel" ? "Pickup" : "Restaurant"))).addTo(group);
    }
  }, [points, selectedKey, selected, mapRef]);

  function focus(p: LivePoint) {
    setSelectedKey(p.key);
    mapRef.current?.flyTo([p.lat, p.lng], Math.max(mapRef.current.getZoom(), 13), { duration: 0.8 });
  }

  function toggleLayer(key: LiveLayerKey) {
    setHidden(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  const missing = (data?.layers ?? []).reduce((acc, l) => acc + Math.max(0, l.total - l.on_map), 0);
  const overdueCount = (data?.points ?? []).filter(p => p.overdue).length;

  return (
    <div className="flex flex-col gap-4" style={{ minHeight: "calc(100vh - 120px)" }}>
      <div className="p-3 rounded-2xl border flex flex-col xl:flex-row items-start xl:items-center justify-between gap-3"
        style={{ background: C.card, borderColor: C.border }}>
        <div className="flex items-center gap-1.5 flex-wrap">
          {(data?.layers ?? []).map(l => {
            const on = !hidden.has(l.key);
            return (
              <button key={l.key} onClick={() => toggleLayer(l.key)} aria-pressed={on}
                className="text-xs px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 border"
                style={{ background: on ? C.sidebar : C.bg, color: on ? "#fff" : C.textSecondary, borderColor: on ? C.sidebar : C.border }}>
                <span>{t(LAYERS[l.key].label)}</span>
                <span className="px-1.5 rounded-full text-[10px] font-mono" style={{ background: on ? "rgba(255,255,255,0.25)" : C.border }}>
                  {num(l.on_map)}
                </span>
              </button>
            );
          })}
          <button onClick={() => setOverdueOnly(v => !v)} aria-pressed={overdueOnly}
            className="text-xs px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 border"
            style={{ background: overdueOnly ? C.red : C.bg, color: overdueOnly ? "#fff" : C.red, borderColor: overdueOnly ? C.red : `${C.red}55` }}>
            <AlertTriangle size={12} /> {t("Past due only")} <span className="font-mono text-[10px]">{num(overdueCount)}</span>
          </button>
        </div>
        <div className="flex items-center gap-2">
          {data && <span className="text-[11px]" style={{ color: C.textMuted }}>{t("Updated")} {ago(data.generated_at)}</span>}
          <RefreshButton busy={live.isFetching} onClick={() => live.refetch()} />
        </div>
      </div>

      {live.isError && <ErrorBlock error={live.error} onRetry={() => live.refetch()} />}
      {missing > 0 && (
        <div className="text-xs px-3 py-2 rounded-xl border flex items-center gap-2" style={{ borderColor: C.border, background: C.card, color: C.textSecondary }}>
          <MapPin size={13} style={{ color: C.orange }} />
          {num(missing)} {t("open items have no usable location and are not on the map.")}
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-4 flex-1" style={{ minHeight: 560 }}>
        <div className="flex-1 rounded-2xl overflow-hidden border relative" style={{ borderColor: C.border, minHeight: 450 }}>
          <div ref={containerRef} className="absolute inset-0 w-full h-full" />
          <div className="absolute top-3.5 start-3.5 z-[1000] px-3 py-1.5 rounded-xl border shadow-md flex items-center gap-2"
            style={{ background: `${C.card}E6`, borderColor: C.border }}>
            <span className="w-2 h-2 rounded-full" style={{ background: live.isFetching ? C.orange : C.green }} />
            <span className="text-xs font-bold" style={{ color: C.textPrimary }}>{num(points.length)} {t("on the map")}</span>
          </div>
          <div className="absolute top-3.5 end-3.5 z-[1000] flex flex-col gap-1.5">
            {[
              { icon: <Plus size={14} />, label: "Zoom In", onClick: () => mapRef.current?.zoomIn() },
              { icon: <Minus size={14} />, label: "Zoom Out", onClick: () => mapRef.current?.zoomOut() },
              { icon: <Compass size={14} />, label: "Fit to data", onClick: () => mapRef.current && fitView(mapRef.current, data?.bounds) },
            ].map(b => (
              <button key={b.label} onClick={b.onClick} title={t(b.label)} aria-label={t(b.label)}
                className="w-8 h-8 rounded-xl border shadow-md flex items-center justify-center"
                style={{ background: C.card, borderColor: C.border, color: C.textPrimary }}>
                {b.icon}
              </button>
            ))}
          </div>
          <Legend />
        </div>

        <div className="w-full lg:w-80 rounded-2xl border flex flex-col overflow-hidden shrink-0" style={{ background: C.card, borderColor: C.border, maxHeight: 680 }}>
          {selected ? (
            <PointDetail point={selected} onClose={() => setSelectedKey(null)} onOpen={path => navigate(path)} />
          ) : (
            <>
              <div className="p-3.5 border-b space-y-2.5" style={{ borderColor: C.border }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: C.textPrimary }}>{t("Open right now")}</span>
                  <span className="text-[11px] font-mono" style={{ color: C.textMuted }}>{num(points.length)}</span>
                </div>
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border" style={{ background: C.bg, borderColor: C.border }}>
                  <Search size={13} style={{ color: C.textMuted }} />
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t("Reference, customer, driver…")}
                    className="bg-transparent text-xs outline-none flex-1" style={{ color: C.textPrimary }} />
                  {search && <button onClick={() => setSearch("")} aria-label={t("Clear")}><X size={12} style={{ color: C.textMuted }} /></button>}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "thin" }}>
                {live.isPending && <div className="p-6 text-center text-xs" style={{ color: C.textMuted }}>{t("Loading…")}</div>}
                {points.slice(0, 300).map(p => (
                  <button key={p.key} onClick={() => focus(p)} className="w-full text-start p-3 border-b hover:bg-slate-500/5" style={{ borderColor: C.border }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold truncate" style={{ color: opsVerticalColor(p.vertical) }}>{t(LAYERS[p.layer].label)}</span>
                      <span className="text-[11px] font-mono shrink-0" style={{ color: C.textMuted }}>{p.reference}</span>
                    </div>
                    <div className="text-xs font-medium truncate mt-0.5" style={{ color: C.textPrimary }} dir="auto">{titleOf(p)}</div>
                    <div className="flex items-center justify-between mt-1.5 gap-2">
                      {p.status ? <StatusBadge status={p.status} /> : <span />}
                      {p.overdue
                        ? <span className="text-[10px] font-bold" style={{ color: C.red }}>{t("Past due")}</span>
                        : <span className="text-[10px]" style={{ color: C.textMuted }}>{ago(p.created_at)}</span>}
                    </div>
                  </button>
                ))}
                {data && points.length === 0 && (
                  <div className="p-8 text-center text-xs" style={{ color: C.textMuted }}>{t("Nothing open matches these filters.")}</div>
                )}
                {points.length > 300 && (
                  <div className="p-3 text-center text-[11px]" style={{ color: C.textMuted }}>{t("Showing the first 300; narrow the search to see more.")}</div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Legend() {
  const items: [string, string][] = [["food", "Food Delivery"], ["home", "Home Services"], ["car", "Car Services"], ["roadside", "Roadside Rescue"], ["parcel", "Parcel Delivery"], ["property", "Property Rentals"], ["restaurant", "Restaurant Bookings"], ["salon", "Beauty Salons"]];
  return (
    <div className="absolute bottom-3.5 start-3.5 z-[1000] px-3 py-2 rounded-xl border shadow-md text-[10px] space-y-1"
      style={{ background: `${C.card}E6`, borderColor: C.border, color: C.textSecondary }}>
      {items.map(([k, label]) => (
        <div key={k} className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: opsVerticalColor(k as never) }} />{t(label)}
        </div>
      ))}
      <div className="flex items-center gap-1.5 pt-1 border-t" style={{ borderColor: C.border }}>
        <span className="w-2.5 h-2.5 rounded-full border-2 border-dashed" style={{ borderColor: C.red }} />{t("Past due")}
      </div>
      <div className="flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full border-2" style={{ borderColor: "#0F172A" }} />{t("Driver / captain")}
      </div>
    </div>
  );
}

function PointDetail({ point: p, onClose, onOpen }: { point: LivePoint; onClose: () => void; onOpen: (path: string) => void }) {
  const path = targetPath(p.target);
  const row = (label: string, value: React.ReactNode) => value ? (
    <div className="flex items-start justify-between gap-3 py-1.5 border-b text-xs" style={{ borderColor: C.border }}>
      <span style={{ color: C.textMuted }}>{t(label)}</span>
      <span className="text-end" style={{ color: C.textPrimary }}>{value}</span>
    </div>
  ) : null;
  const phone = (v: string | null | undefined) => v ? (
    <a href={`tel:${v}`} dir="ltr" className="inline-flex items-center gap-1 hover:underline"><Phone size={11} />{v}</a>
  ) : null;

  return (
    <div className="p-4 flex flex-col gap-2 overflow-y-auto">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[11px] font-bold" style={{ color: opsVerticalColor(p.vertical) }}>{opsVerticalLabel(p.vertical)} · {t(LAYERS[p.layer].label)}</div>
          <div className="text-sm font-bold mt-0.5" style={{ color: C.textPrimary }} dir="auto">{titleOf(p)}</div>
          {p.reference && <div className="text-[11px] font-mono" style={{ color: C.textMuted }}>{p.reference}</div>}
        </div>
        <button onClick={onClose} aria-label={t("Close")}><X size={14} style={{ color: C.textMuted }} /></button>
      </div>
      <div className="flex items-center gap-2">
        {p.status && <StatusBadge status={p.status} />}
        {p.overdue && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: C.redLight, color: C.red }}>{t("Past due")}</span>}
      </div>
      <div>
        {row("Address", p.subtitle && <span dir="auto" className="whitespace-pre-line">{p.subtitle}</span>)}
        {row("Customer", p.customer?.name && <span dir="auto">{p.customer.name}</span>)}
        {row("Customer phone", phone(p.customer?.phone))}
        {p.person && row(ROLE_LABELS[p.person.role] ?? "Assigned", <span dir="auto">{p.person.name ?? "—"}</span>)}
        {p.person && row("Phone", phone(p.person.phone))}
        {row("Scheduled for", p.scheduled_for && dateTime(p.scheduled_for))}
        {row("Promised by", p.due_at && dateTime(p.due_at))}
        {row(LAYERS[p.layer].unit ? "Last update" : "Created", p.created_at && `${dateTime(p.created_at)} (${ago(p.created_at)})`)}
        {row("Coordinates", <span dir="ltr" className="font-mono">{p.lat.toFixed(5)}, {p.lng.toFixed(5)}</span>)}
      </div>
      {path && (
        <button onClick={() => onOpen(path)} className="mt-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white"
          style={{ background: C.gold }}>
          {t("Open details")} <ArrowRight size={13} className="rtl:rotate-180" />
        </button>
      )}
    </div>
  );
}
