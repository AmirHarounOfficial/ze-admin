// Operations map: where bookings came from over a period (aggregated into grid cells, sized by count and
// coloured by the dominant vertical) and where supply is (providers' active service areas, restaurants,
// property listings), plus coverage by city. Read-only; no surge or geofence controls exist in the backend.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import L from "leaflet";
import { Compass, Flame, MapPin, Minus, Plus, Store } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { FilterSelect, PeriodSwitch, RefreshButton } from "@/components/ui/Toolbar";
import { EmptyNote, Panel } from "@/components/service-modules/Panels";
import { operationsApi } from "@/api/endpoints";
import { num } from "@/api/format";
import type { CoverageCell, CoverageGrid, OpsVertical, ServiceModulePeriod, SupplyPoint } from "@/api/types";
import { OPS_VERTICALS, esc, fitView, opsVerticalColor, opsVerticalLabel, targetPath, useLeafletMap } from "@/components/operations/ops";

const PERIODS: { key: ServiceModulePeriod; label: string }[] = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "365d", label: "12 Months" },
  { key: "all", label: "All time" },
];

const SUPPLY: Record<SupplyPoint["kind"], { label: string; color: string }> = {
  provider_area: { label: "Provider service areas", color: "#0F172A" },
  restaurant: { label: "Restaurants", color: "#b45309" },
  property: { label: "Property listings", color: "#db2777" },
  salon: { label: "Beauty Salons", color: "#c026d3" },
};

type VerticalFilter = "all" | OpsVertical;

function cellCount(c: CoverageCell, v: VerticalFilter): number {
  return v === "all" ? c.total : c.by_vertical[v] ?? 0;
}

function dominant(c: CoverageCell): OpsVertical {
  return (Object.entries(c.by_vertical) as [OpsVertical, number][]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "services";
}

export function OperationsMapPage() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<ServiceModulePeriod>("90d");
  const [grid, setGrid] = useState<CoverageGrid>("city");
  const [vertical, setVertical] = useState<VerticalFilter>("all");
  const [showSupply, setShowSupply] = useState(true);
  const q = useQuery({ queryKey: ["operations", "coverage", period, grid], queryFn: () => operationsApi.coverage(period, grid) });
  const d = q.data;

  const { containerRef, mapRef } = useLeafletMap();
  const group = useRef<L.LayerGroup | null>(null);
  const lastFit = useRef<string | null>(null);

  const cells = useMemo(() => (d?.cells ?? []).filter(c => cellCount(c, vertical) > 0)
    .sort((a, b) => cellCount(b, vertical) - cellCount(a, vertical)), [d, vertical]);
  const max = Math.max(1, ...cells.map(c => cellCount(c, vertical)));

  // Fit to the data whenever a new period / grid loads.
  useEffect(() => {
    const key = `${period}|${grid}`;
    if (!d || !mapRef.current || lastFit.current === key) return;
    fitView(mapRef.current, d.bounds);
    lastFit.current = key;
  }, [d, period, grid, mapRef]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !d) return;
    group.current?.remove();
    const g = L.layerGroup().addTo(map);
    group.current = g;

    cells.forEach(c => {
      const n = cellCount(c, vertical);
      const color = opsVerticalColor(vertical === "all" ? dominant(c) : vertical);
      const breakdown = (Object.entries(c.by_vertical) as [OpsVertical, number][])
        .map(([v, k]) => `${esc(opsVerticalLabel(v))}: ${k}`).join("<br/>");
      L.circleMarker([c.lat, c.lng], {
        radius: 6 + 22 * Math.sqrt(n / max), color, weight: 1.5, fillColor: color, fillOpacity: 0.35,
      }).bindTooltip(`<b>${num(n)} ${esc(t("bookings"))}</b><br/>${breakdown}`).addTo(g);
    });

    if (showSupply) {
      d.supply.forEach(s => {
        const m = L.circleMarker([s.lat, s.lng], { radius: 4, color: "#fff", weight: 1.5, fillColor: SUPPLY[s.kind].color, fillOpacity: 1 })
          .bindTooltip(`<b>${esc(t(SUPPLY[s.kind].label))}</b><br/>${esc(s.name ?? "—")}${s.city ? ` · ${esc(s.city)}` : ""}`)
          .addTo(g);
        const path = targetPath(s.target);
        if (path) m.on("click", () => navigate(path));
      });
    }
  }, [d, cells, vertical, max, showSupply, mapRef, navigate]);

  const totalBookings = (d?.verticals ?? []).reduce((a, v) => a + v.bookings, 0);
  const located = (d?.verticals ?? []).reduce((a, v) => a + v.located, 0);
  const supplyCount = (kind: SupplyPoint["kind"]) => (d?.supply ?? []).filter(s => s.kind === kind).length;
  const verticalOptions: { value: VerticalFilter; label: string }[] = [
    { value: "all", label: "All verticals" },
    ...(d?.verticals ?? []).map(v => ({ value: v.key as VerticalFilter, label: OPS_VERTICALS[v.key]?.label ?? v.key })),
  ];

  return (
    <div className="space-y-5">
      <div className="p-3.5 rounded-2xl border flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3"
        style={{ background: C.card, borderColor: C.border }}>
        <PeriodSwitch value={period} options={PERIODS} onChange={setPeriod} />
        <div className="flex items-center gap-2 flex-wrap">
          <FilterSelect value={vertical} onChange={setVertical} options={verticalOptions} label="Vertical" />
          <FilterSelect value={grid} onChange={setGrid} label="Grid size"
            options={[{ value: "city", label: "City grid (~11 km)" }, { value: "district", label: "District grid (~1 km)" }]} />
          <label className="flex items-center gap-1.5 text-xs font-medium px-2" style={{ color: C.textSecondary }}>
            <input type="checkbox" checked={showSupply} onChange={e => setShowSupply(e.target.checked)} />
            {t("Show supply")}
          </label>
          <RefreshButton busy={q.isFetching} onClick={() => q.refetch()} />
        </div>
      </div>

      {q.isError && <ErrorBlock error={q.error} onRetry={() => q.refetch()} />}
      {q.isPending ? <LoadingBlock label="Loading map data…" height={110} /> : d && (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
          <KPICard title={t("Bookings in period")} value={num(totalBookings)} sub={t("All verticals, created in the period")} icon={<MapPin size={15} />} accent={C.blueMid} />
          <KPICard title={t("With a location")} value={totalBookings ? `${Math.round((located / totalBookings) * 100)}%` : "—"}
            sub={`${num(located)} ${t("drawn on the map")}`} icon={<Compass size={15} />} accent={C.green} />
          <KPICard title={t("Demand cells")} value={num(d.cells_total)} sub={t(grid === "city" ? "City grid (~11 km)" : "District grid (~1 km)")} icon={<Flame size={15} />} accent={C.orange} />
          <KPICard title={t("Supply points")} value={num(d.supply.length)}
            sub={`${num(supplyCount("provider_area"))} ${t("areas")} · ${num(supplyCount("restaurant"))} ${t("restaurants")} · ${num(supplyCount("property"))} ${t("listings")}`}
            icon={<Store size={15} />} accent={C.purple} />
        </div>
      )}

      <div className="rounded-2xl overflow-hidden border relative" style={{ borderColor: C.border, height: 520 }}>
        <div ref={containerRef} className="absolute inset-0 w-full h-full" />
        <div className="absolute top-3.5 end-3.5 z-[1000] flex flex-col gap-1.5">
          {[
            { icon: <Plus size={14} />, label: "Zoom In", onClick: () => mapRef.current?.zoomIn() },
            { icon: <Minus size={14} />, label: "Zoom Out", onClick: () => mapRef.current?.zoomOut() },
            { icon: <Compass size={14} />, label: "Fit to data", onClick: () => mapRef.current && fitView(mapRef.current, d?.bounds) },
          ].map(b => (
            <button key={b.label} onClick={b.onClick} title={t(b.label)} aria-label={t(b.label)}
              className="w-8 h-8 rounded-xl border shadow-md flex items-center justify-center"
              style={{ background: C.card, borderColor: C.border, color: C.textPrimary }}>
              {b.icon}
            </button>
          ))}
        </div>
        <div className="absolute bottom-3.5 start-3.5 z-[1000] px-3 py-2 rounded-xl border shadow-md text-[10px] space-y-1"
          style={{ background: `${C.card}E6`, borderColor: C.border, color: C.textSecondary }}>
          <div className="font-bold" style={{ color: C.textPrimary }}>{t("Circle size = bookings in the cell")}</div>
          {(d?.verticals ?? []).filter(v => v.located > 0).map(v => (
            <div key={v.key} className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: opsVerticalColor(v.key) }} />{opsVerticalLabel(v.key)}
            </div>
          ))}
          {showSupply && (Object.keys(SUPPLY) as SupplyPoint["kind"][]).map(k => (
            <div key={k} className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full border" style={{ background: SUPPLY[k].color, borderColor: "#fff" }} />{t(SUPPLY[k].label)}
            </div>
          ))}
        </div>
      </div>

      {d && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <Panel title="Hot spots" subtitle="Grid cells with the most bookings in the period">
            {cells.length === 0 ? <EmptyNote /> : (
              <div className="space-y-1">
                {cells.slice(0, 10).map((c, i) => {
                  const n = cellCount(c, vertical);
                  return (
                    <button key={c.key} onClick={() => mapRef.current?.flyTo([c.lat, c.lng], grid === "city" ? 11 : 14, { duration: 0.8 })}
                      className="w-full text-start py-2 border-b last:border-b-0 hover:opacity-80" style={{ borderColor: C.border }}>
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-semibold" style={{ color: C.textPrimary }}>
                          #{i + 1} <span className="font-mono" dir="ltr">{c.lat.toFixed(3)}, {c.lng.toFixed(3)}</span>
                        </span>
                        <span className="font-mono" style={{ color: C.textPrimary }}>{num(n)}</span>
                      </div>
                      <div className="flex h-1.5 rounded-full overflow-hidden mt-1.5" style={{ background: C.bg, width: `${(n / max) * 100}%`, minWidth: 8 }}>
                        {(Object.entries(c.by_vertical) as [OpsVertical, number][]).filter(([v]) => vertical === "all" || v === vertical).map(([v, k]) => (
                          <div key={v} style={{ width: `${(k / n) * 100}%`, background: opsVerticalColor(v) }} title={`${opsVerticalLabel(v)}: ${k}`} />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Panel>

          <Panel title="Location coverage by vertical" subtitle="Bookings created in the period and how many carry a usable location">
            <TableWrapper>
              <thead><tr><Th>{t("Vertical")}</Th><Th right>{t("Bookings")}</Th><Th right>{t("Located")}</Th><Th right>{t("Share")}</Th></tr></thead>
              <tbody>
                {d.verticals.length === 0 ? <EmptyRow cols={4} label="No bookings in this period." /> : d.verticals.map(v => (
                  <tr key={v.key}>
                    <Td><span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: opsVerticalColor(v.key) }} />{opsVerticalLabel(v.key)}</span></Td>
                    <Td right mono>{num(v.bookings)}</Td>
                    <Td right mono>{num(v.located)}</Td>
                    <Td right mono>{v.bookings ? `${Math.round((v.located / v.bookings) * 100)}%` : "—"}</Td>
                  </tr>
                ))}
              </tbody>
            </TableWrapper>
          </Panel>

          <div className="xl:col-span-2">
            <Panel title="Coverage by city" subtitle="Supply by city, and bookings in the period at venues with a known city (food orders and reservations by restaurant, stays by property). Home, car and roadside bookings only carry a free-text address.">
              <TableWrapper>
                <thead><tr>
                  <Th>{t("City")}</Th><Th right>{t("Bookings")}</Th><Th right>{t("Providers")}</Th><Th right>{t("Service areas")}</Th>
                  <Th right>{t("Restaurants")}</Th><Th right>{t("Listings")}</Th>
                </tr></thead>
                <tbody>
                  {d.cities.length === 0 ? <EmptyRow cols={6} label="No city data." /> : d.cities.map(c => (
                    <tr key={c.city}>
                      <Td><span dir="auto">{c.city}</span></Td>
                      <Td right mono>{num(c.bookings)}</Td>
                      <Td right mono>{num(c.providers)}</Td>
                      <Td right mono>{num(c.provider_areas)}</Td>
                      <Td right mono>{num(c.restaurants)}</Td>
                      <Td right mono>{num(c.listings)}</Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrapper>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
