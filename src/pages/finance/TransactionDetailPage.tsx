import React from "react";
import { Navigate, useParams } from "react-router";
import { BookingDetailView } from "@/components/bookings/BookingDetailView";
import type { VerticalKey } from "@/api/types";

const VERTICALS: VerticalKey[] = ["services", "property", "food", "parcel", "restaurant", "salon"];

/** /financial/transactions/:id where id is "<vertical>-<bookingId>", e.g. "property-27". */
export function TransactionDetailPage() {
  const { id = "" } = useParams();
  const [vertical, bookingId] = id.split("-");
  if (!VERTICALS.includes(vertical as VerticalKey) || !/^\d+$/.test(bookingId ?? "")) {
    return <Navigate to="/financial/transactions" replace />;
  }
  return <BookingDetailView vertical={vertical as VerticalKey} id={bookingId} backTo="/financial/transactions" />;
}
