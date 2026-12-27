import React from "react";
import { ServiceModuleDashboard } from "@/components/service-modules/ServiceModuleDashboard";

export function HomeServicesPage() {
  return <ServiceModuleDashboard module="home" bookingPath={id => `/operations/home-services/bookings/${id}`} />;
}
