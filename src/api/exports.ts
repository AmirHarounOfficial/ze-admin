// Columns of the CSV files that list pages can download.
import { localized, codeLabel, verticalLabel, parseDate } from "./format";
import type {
  AuditEntry, CustomerSummary, HandymanSummary, LedgerBooking, MarketerSummary, MarketerWithdrawal, PaymentRow, ProviderPayout, ProviderSubscription, ProviderSummary,
  RefundRow, RoadsideCaptain, SalonBooking, SalonSummary,
} from "./types";
import { actionLabel } from "./permissions";
import { t } from "@/i18n";
import { PAYMENT_SOURCE } from "@/components/catalogue/subscriptions";

type Cell = string | number | null | undefined;

export interface CsvSheet<T> {
  name: string;
  columns: [label: string, cell: (row: T) => Cell][];
  /** Only when `id` alone is not unique in the list. */
  key?: (row: T) => string;
}

/** Cairo time, in a form that spreadsheets read as a date. */
const when = (iso: string | null | undefined): string => parseDate(iso)?.toLocaleString("sv-SE", { timeZone: "Africa/Cairo" }).slice(0, 16) ?? "";
const code = (value: string | null | undefined): string => (value ? codeLabel(value) : "");

export const customersCsv: CsvSheet<CustomerSummary> = {
  name: "zetime-customers",
  columns: [
    ["ID", c => c.id], ["Name", c => c.name], ["Email", c => c.email], ["Phone", c => c.phone],
    ["Wallet", c => c.wallet?.balance], ["Bookings", c => c.bookings_count], ["Suspended since", c => when(c.suspended_at)], ["Joined", c => when(c.created_at)],
  ],
};

export const providersCsv: CsvSheet<ProviderSummary> = {
  name: "zetime-providers",
  columns: [
    ["ID", p => p.id], ["Name", p => p.name], ["Company", p => p.company_name], ["Type", p => code(p.role)], ["Module", p => (p.module ? localized(p.module.name) : "")],
    ["Email", p => p.email], ["Phone", p => p.phone], ["City", p => p.city], ["Status", p => code(p.status)], ["Joined", p => when(p.created_at)],
  ],
};

export const bookingsCsv: CsvSheet<LedgerBooking> = {
  name: "zetime-bookings",
  key: b => `${b.vertical}-${b.id}`,
  columns: [
    ["Reference", b => b.reference], ["Vertical", b => verticalLabel(b.vertical)], ["Customer", b => b.customer?.name], ["Phone", b => b.customer?.phone],
    ["Provider", b => b.provider?.name], ["Amount", b => b.amount], ["Status", b => code(b.status)], ["Payment status", b => code(b.payment_status)],
    ["Method", b => code(b.payment_method)], ["Scheduled for", b => when(b.scheduled_for)], ["Created", b => when(b.created_at)],
  ],
};

export const transactionsCsv: CsvSheet<PaymentRow> = {
  name: "zetime-transactions",
  key: p => `${p.source}-${p.id}`,
  columns: [
    ["ID", p => p.id], ["Reference", p => p.booking?.reference], ["Vertical", p => (p.booking ? verticalLabel(p.booking.vertical) : "")],
    ["Customer", p => p.customer?.name], ["Provider", p => p.provider?.name], ["Amount", p => p.amount], ["Commission", p => p.commission], ["Tax", p => p.tax],
    ["Status", p => code(p.status)], ["Method", p => code(p.method)], ["Gateway reference", p => p.gateway_reference], ["Date", p => when(p.created_at)],
  ],
};

export const refundsCsv: CsvSheet<RefundRow> = {
  name: "zetime-refunds",
  columns: [
    ["ID", r => r.id], ["Reference", r => r.booking?.reference], ["Customer", r => r.customer?.name], ["Provider", r => r.provider?.name],
    ["Amount", r => r.amount], ["Currency", r => r.currency], ["Status", r => code(r.status)], ["Reason", r => r.reason],
    ["Requested", r => when(r.requested_at)], ["Processed", r => when(r.processed_at)],
  ],
};

export const providerPayoutsCsv: CsvSheet<ProviderPayout> = {
  name: "zetime-provider-payouts",
  columns: [
    ["ID", p => p.id], ["Provider", p => p.provider?.name], ["Company", p => p.provider?.company_name], ["Phone", p => p.provider?.phone],
    ["Amount", p => p.amount], ["Method", p => code(p.method)], ["Status", p => code(p.status)], ["Requested", p => when(p.requested_at)], ["Processed", p => when(p.processed_at)],
  ],
};

export const marketerWithdrawalsCsv: CsvSheet<MarketerWithdrawal> = {
  name: "zetime-marketer-withdrawals",
  columns: [
    ["ID", w => w.id], ["Code", w => w.marketer?.code], ["Name", w => w.marketer?.name], ["Phone", w => w.marketer?.phone],
    ["Amount", w => w.amount], ["Method", w => code(w.method)], ["Status", w => code(w.status)], ["Requested", w => when(w.requested_at)], ["Processed", w => when(w.processed_at)],
  ],
};

export const marketersCsv: CsvSheet<MarketerSummary> = {
  name: "zetime-marketers",
  columns: [
    ["ID", m => m.id], ["Code", m => m.code], ["Name", m => m.owner?.name], ["Type", m => code(m.type)], ["Status", m => code(m.status)],
    ["Subscribers", m => m.subscribers], ["Last referral", m => when(m.last_referral_at)], ["Joined", m => when(m.created_at)],
  ],
};

export const handymenCsv: CsvSheet<HandymanSummary> = {
  name: "zetime-handymen",
  columns: [
    ["ID", h => h.id], ["Name", h => h.name], ["Phone", h => h.phone], ["Company", h => h.company?.name], ["Status", h => code(h.status)],
    ["Skills", h => h.skills.join(", ")], ["Rating", h => h.rating.average], ["Joined", h => when(h.created_at)],
  ],
};

export const captainsCsv: CsvSheet<RoadsideCaptain> = {
  name: "zetime-captains",
  columns: [
    ["ID", c => c.id], ["Name", c => c.name], ["Company", c => c.company_name], ["Phone", c => c.phone], ["Status", c => code(c.status)],
    ["Jobs", c => c.jobs.total], ["Completed", c => c.jobs.completed], ["GMV", c => c.jobs.gmv], ["Rating", c => c.rating.average], ["Joined", c => when(c.created_at)],
  ],
};

export const auditCsv: CsvSheet<AuditEntry> = {
  name: "zetime-audit-log",
  columns: [
    ["ID", a => a.id], ["Date", a => when(a.created_at)], ["Admin", a => a.admin.name], ["Email", a => a.admin.email], ["Action", a => actionLabel(a.action)],
    ["Record type", a => a.subject_type], ["Record ID", a => a.subject_id], ["IP", a => a.ip],
  ],
};

export const subscriptionsCsv: CsvSheet<ProviderSubscription> = {
  name: "zetime-subscriptions",
  columns: [
    ["ID", s => s.id], ["Provider", s => s.provider?.name], ["Phone", s => s.provider?.phone], ["Plan", s => (s.plan ? localized(s.plan.name) : "")],
    ["Status", s => code(s.state)], ["Started on", s => s.start_date], ["Ends on", s => s.end_date], ["Points", s => s.points], ["Used", s => s.used_points],
    ["Amount with tax", s => s.fee], ["Payment", s => (s.payment_source ? t(PAYMENT_SOURCE[s.payment_source]) : code(s.payment_status))], ["Transaction", s => s.transaction_id], ["Bought", s => when(s.created_at)],
  ],
};

export const salonsCsv: CsvSheet<SalonSummary> = {
  name: "zetime-salons",
  columns: [
    ["ID", s => s.id], ["Name", s => localized(s.name)], ["Type", s => code(s.type)], ["Provider", s => s.provider.name], ["City", s => s.city], ["Phone", s => s.phone],
    ["Branches", s => s.branches_count], ["Services", s => s.services_count], ["Team", s => s.stylists_count], ["Bookings", s => s.bookings.total],
    ["Completed value", s => s.bookings.gmv], ["Rating", s => s.rating.average], ["Status", s => code(s.status)], ["Joined", s => when(s.created_at)],
  ],
};

export const salonBookingsCsv: CsvSheet<SalonBooking> = {
  name: "zetime-salon-bookings",
  columns: [
    ["Reference", b => b.reference], ["Salon", b => (b.salon ? localized(b.salon.name) : "")], ["Stylist", b => (b.stylist ? localized(b.stylist.name) : "")],
    ["Customer", b => b.customer?.name], ["Phone", b => b.customer?.phone], ["Services", b => b.services.map(s => localized(s)).join(" + ")],
    ["Date", b => b.date], ["Time", b => b.start_time], ["Place", b => code(b.place)], ["Amount", b => b.amount], ["Status", b => code(b.status)],
    ["Payment status", b => code(b.payment_status)], ["Method", b => code(b.payment_method)], ["Created", b => when(b.created_at)],
  ],
};
