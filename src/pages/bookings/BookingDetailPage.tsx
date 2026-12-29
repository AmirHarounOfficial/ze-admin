import React from "react";
import { Navigate, useParams } from "react-router";
import { BookingDetailView } from "@/components/bookings/BookingDetailView";
import type { VerticalKey } from "@/api/types";

const VERTICALS: VerticalKey[] = ["services", "property", "food", "parcel", "restaurant", "salon"];

export function BookingDetailPage() {
  const { vertical = "", id = "" } = useParams();
  if (!VERTICALS.includes(vertical as VerticalKey)) return <Navigate to="/bookings/command-center" replace />;
  return <BookingDetailView vertical={vertical as VerticalKey} id={id} backTo="/bookings/command-center" />;
}
