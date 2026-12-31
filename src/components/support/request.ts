// Labels for tickets sent from the public support form.
import type { SupportCategory } from "@/api/supportForm";
import type { SupportRequestInfo } from "@/api/types";

export const SUPPORT_CATEGORIES: Record<SupportCategory, string> = {
  booking: "A booking or order",
  payment: "Payment or refund",
  account: "My account",
  technical: "A problem in the app",
  other: "Something else",
};

export const REQUESTER_LABEL: Record<SupportRequestInfo["requester_type"], string> = {
  customer: "Customer",
  provider: "Provider",
  driver: "Driver",
  guest: "Guest",
};
