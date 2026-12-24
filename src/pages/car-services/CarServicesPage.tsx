import React from "react";
import { ServiceModuleDashboard } from "@/components/service-modules/ServiceModuleDashboard";

export function CarServicesPage() {
  return <ServiceModuleDashboard module="car" bookingPath={id => `/operations/car-services/jobs/${id}`} />;
}
