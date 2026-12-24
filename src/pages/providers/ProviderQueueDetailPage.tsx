import React from "react";
import { useParams } from "react-router";
import { ProviderProfile } from "@/components/providers/ProviderProfile";

export function ProviderQueueDetailPage() {
  const { id = "" } = useParams();
  return <ProviderProfile id={id} backTo="/providers/queue" />;
}
