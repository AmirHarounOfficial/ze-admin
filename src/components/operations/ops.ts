// Shared bits for the operations maps and the incident board: vertical labels/colours,
// where a marker or incident opens, and a Leaflet map bound to a div.
import { useEffect, useRef } from "react";
import L from "leaflet";
import { _dark } from "@/theme";
import { t } from "@/i18n";
import type { MapBounds, OpsTarget, OpsVertical } from "@/api/types";

export const OPS_VERTICALS: Record<OpsVertical, { label: string; color: string }> = {
  food: { label: "Food Delivery", color: "#DB8C00" },
  home: { label: "Home Services", color: "#06854d" },
  car: { label: "Car Services", color: "#2563EB" },
  roadside: { label: "Roadside Rescue", color: "#EF4444" },
  services: { label: "Services", color: "#0891b2" },
  parcel: { label: "Parcel Delivery", color: "#7C3AED" },
  property: { label: "Property Rentals", color: "#db2777" },
  restaurant: { label: "Restaurant Bookings", color: "#b45309" },
  salon: { label: "Beauty Salons", color: "#c026d3" },
};

export function opsVerticalLabel(v: OpsVertical | null | undefined): string {
  return v ? t(OPS_VERTICALS[v]?.label ?? v) : "—";
}

export function opsVerticalColor(v: OpsVertical | null | undefined): string {
  return (v && OPS_VERTICALS[v]?.color) || "#64748B";
}

/** Dashboard route for a map marker / incident target, or null when there is no page for it. */
export function targetPath(target: OpsTarget | null | undefined): string | null {
  if (!target) return null;
  switch (target.kind) {
    case "booking": return `/bookings/${target.vertical}/${target.id}`;
    case "food_order": return `/operations/food-delivery/orders/${target.id}`;
    case "parcel": return `/operations/parcel-delivery/parcels/${target.id}`;
    case "driver": return `/operations/food-delivery/drivers/${target.id}`;
    case "captain": return `/operations/roadside/captains/${target.id}`;
    case "provider": return `/providers/registry/${target.id}`;
    case "restaurant": return `/operations/restaurant/providers/${target.id}`;
    case "salon": return `/operations/salons/${target.id}`;
    case "property": return `/operations/property/listings/${target.id}`;
    case "refund": return "/financial/transactions";
    case "ticket": return `/support/tickets/${target.id}`;
    default: return null;
  }
}

/** Egypt, used when there is nothing to fit the view to. */
export const DEFAULT_VIEW: L.LatLngBoundsExpression = [[22.0, 24.7], [31.7, 36.9]];

export function fitView(map: L.Map, bounds: MapBounds | null | undefined) {
  if (!bounds) { map.fitBounds(DEFAULT_VIEW); return; }
  const { south, north, west, east } = bounds;
  // A single point (or a tight cluster) gets a street-level zoom rather than the max zoom.
  if (Math.abs(north - south) < 0.01 && Math.abs(east - west) < 0.01) { map.setView([(north + south) / 2, (east + west) / 2], 14); return; }
  map.fitBounds([[south, west], [north, east]], { padding: [30, 30] });
}

/** Creates a Leaflet map with OpenStreetMap tiles (CARTO dark tiles in dark mode) inside the ref'd div. */
export function useLeafletMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: false, scrollWheelZoom: true, worldCopyJump: true });
    L.tileLayer(_dark
      ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    map.fitBounds(DEFAULT_VIEW);
    mapRef.current = map;

    const timer = setTimeout(() => map.invalidateSize(), 200);
    const onResize = () => map.invalidateSize();
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return { containerRef, mapRef };
}

/** Escapes text placed inside Leaflet popup / icon HTML. */
export function esc(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
