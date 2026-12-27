// Delivery drivers (the fleet that carries food orders and, when allowed, parcels). Read-only:
// no admin approve/reject exists for drivers in the backend or the old panel.
import React from "react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { DriverFleet } from "@/components/food-delivery/DriverFleet";

export function DriversPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold" style={{ color: C.textPrimary }}>{t("Delivery drivers")}</h1>
        <div className="text-xs" style={{ color: C.textMuted }}>
          {t("Fleet drivers carry food orders and, when their delivery type allows shipping, parcel bookings.")}
        </div>
      </div>
      <DriverFleet />
    </div>
  );
}
