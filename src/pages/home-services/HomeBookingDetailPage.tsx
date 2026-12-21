import React from "react";
import { useParams } from "react-router";
import { BookingDetailView } from "@/components/bookings/BookingDetailView";

export function HomeBookingDetailPage() {
  const { id = "" } = useParams();
  return <BookingDetailView vertical="services" id={id} backTo="/operations/home-services" />;
}
