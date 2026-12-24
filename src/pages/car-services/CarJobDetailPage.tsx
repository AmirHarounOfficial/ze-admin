import React from "react";
import { useParams } from "react-router";
import { BookingDetailView } from "@/components/bookings/BookingDetailView";

export function CarJobDetailPage() {
  const { id = "" } = useParams();
  return <BookingDetailView vertical="services" id={id} backTo="/operations/car-services" />;
}
