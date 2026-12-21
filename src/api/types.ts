// Response shapes of the ZeTime admin API (/api/admin/v1). Keep in step with
// the Laravel controllers in app/Http/Controllers/AdminApi/V1.

export type Localized = { en: string; ar: string };

export interface Paginated<T> {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

// ── Auth ────────────────────────────────────────────────────────────────
export type Permission =
  | "dashboard.overview.view"
  | "dashboard.customers.view"
  | "dashboard.customers.wallet.adjust"
  | "dashboard.providers.view"
  | "dashboard.providers.verify"
  | "dashboard.providers.manage"
  | "dashboard.bookings.view"
  | "dashboard.finance.view"
  | "dashboard.finance.refunds.manage"
  | "dashboard.finance.payouts.manage"
  | "dashboard.finance.settings.manage"
  | "dashboard.support.view"
  | "dashboard.support.reply"
  | "dashboard.support.chats.view"
  | "dashboard.content.view"
  | "dashboard.content.reviews.manage"
  | "dashboard.content.banners.manage"
  | "dashboard.content.translations.manage";

export interface AdminProfile {
  id: number;
  name: string;
  email: string;
  roles: string[];
  permissions: Permission[];
  is_super_admin: boolean;
  two_factor_enabled: boolean;
  last_login_at: string | null;
}

export type LoginResult =
  | { requires_two_factor: true; challenge_token: string; expires_in: number }
  | { requires_two_factor: false; access_token: string; token_type: "Bearer"; expires_in: number; admin: AdminProfile };

// ── Overview ────────────────────────────────────────────────────────────
export type VerticalKey = "services" | "property" | "food" | "parcel" | "restaurant";

export interface Metric {
  value: number;
  previous?: number;
  change_pct?: number | null;
}

export interface OverviewSummary {
  period: { key: string; from: string; to: string };
  currency: string;
  kpis: {
    gmv: Metric;
    bookings: Metric;
    completed: Metric;
    cancellation_rate: Metric;
    new_customers: Metric;
    active_now: Metric;
    customers_total: Metric;
    providers_active: Metric;
    providers_pending: Metric;
  };
  by_vertical: { key: VerticalKey; label: Localized; bookings: number; completed: number; cancelled: number; gmv: number }[];
}

export interface TrendPoint {
  month: string;
  gmv: number;
  bookings: number;
  by_vertical: Partial<Record<VerticalKey, { gmv: number; bookings: number }>>;
}

export interface BookingRow {
  id: number;
  vertical: VerticalKey;
  reference: string;
  customer: { id: number; name: string | null } | null;
  amount: number | null;
  status: string;
  created_at: string | null;
}

// ── Customers ───────────────────────────────────────────────────────────
export interface CustomerSummary {
  id: number;
  name: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  image_url: string | null;
  bookings_count: number | null;
  wallet: { balance: number; currency: string } | null;
  created_at: string | null;
}

export interface WalletTransaction {
  id: number;
  type: "credit" | "debit";
  transaction_type: string;
  amount: number;
  description: Localized | string | null;
  booking_id: number | null;
  status: string;
  created_at: string | null;
}

export interface CustomerDetail extends CustomerSummary {
  middlename: string | null;
  gender: string | null;
  country_code: string | null;
  email_verified_at: string | null;
  signup_method: "google" | "email";
  stats: {
    total_bookings: number;
    total_spent: number;
    by_vertical: { key: VerticalKey; label: Localized; bookings: number; spent: number }[];
  };
  recent_bookings: BookingRow[];
  recent_wallet_transactions: WalletTransaction[];
}

// ── Providers ───────────────────────────────────────────────────────────
export type ProviderStatus = "pending" | "active" | "rejected" | "suspended";

export interface ProviderSummary {
  id: number;
  name: string;
  company_name: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
  image_url: string | null;
  status: ProviderStatus;
  reject_reason: string | null;
  module: { id: number; name: Localized } | null;
  city: string | null;
  created_at: string | null;
  bookings_count?: number;
  pending_documents?: number;
}

export interface ProviderDocument {
  id: number;
  key: string;
  name: Localized | string;
  module_id: number | null;
  status: "pending" | "approved" | "rejected" | "expired";
  expiry_date: string | null;
  url: string | null;
  uploaded_at: string | null;
}

export interface ProviderDetail extends ProviderSummary {
  middlename: string | null;
  username: string | null;
  bio: string | null;
  years_of_experience: number | null;
  national_id: string | null;
  tax_number: string | null;
  address: Partial<Record<"country" | "state" | "city" | "street" | "details", string>>;
  location: { lat: number; lng: number } | null;
  parent: { id: number; name: string } | null;
  workers_count: number | null;
  payments: { online: boolean; cash: boolean };
  modules: { id: number; name: Localized; is_active: boolean }[];
  identity_documents: { key: string; label: string; url: string }[];
  documents: ProviderDocument[];
  stats: { bookings: number; completed: number; cancelled: number; revenue: number };
}

export interface ProviderStats {
  pending: number;
  active: number;
  rejected: number;
  suspended: number;
  approved_today: number;
  rejected_today: number;
}

// ── Bookings (phase 2) ──────────────────────────────────────────────────
export type StatusGroup = "active" | "completed" | "cancelled";

export interface LedgerBooking {
  id: number;
  vertical: VerticalKey;
  reference: string;
  customer: { id: number | null; name: string | null; phone: string | null } | null;
  provider: { id: number; name: string | null } | null;
  amount: number | null;
  status: string;
  status_group: StatusGroup;
  payment_status: string | null;
  payment_method: string | null;
  scheduled_for: string | null;
  created_at: string | null;
}

export interface BookingStatsVertical {
  key: VerticalKey;
  label: Localized;
  bookings: number;
  active: number;
  completed: number;
  cancelled: number;
  gmv: number;
  cancellation_rate: number | null;
  open_now: number;
  pipeline: { status: string; group: StatusGroup; count: number }[];
}

export interface BookingStats {
  period: { key: string; from: string; to: string };
  totals: {
    bookings: Metric;
    gmv: Metric;
    active: number;
    completed: number;
    cancelled: number;
    cancellation_rate: number | null;
    open_now: number;
  };
  verticals: BookingStatsVertical[];
  currency: string;
}

export interface BookingDetail {
  booking: LedgerBooking;
  details: { label: string; value: string }[];
  amounts: { label: string; amount: number }[];
  items?: { name: string; quantity: number; unit_price: number | null; total: number | null }[];
  payment: { id: number; amount: number | null; status: string | null; method: string | null; type: string | null; gateway_reference: string | null; created_at: string | null } | null;
  refunds: { id: number; amount: number | null; status: string; reason: string | null; created_at: string | null }[];
  timeline: { status: string; at: string | null; by: string | null }[];
  evidence: { image_url: string | null; text: string | null } | null;
}

// ── Finance (phase 2) ───────────────────────────────────────────────────
export interface FinanceSummary {
  period: { key: string; from: string; to: string };
  kpis: { gmv: Metric; revenue: Metric; taxes: Metric; payouts: Metric; refunds: Metric };
  take_rate: number | null;
  by_vertical: { key: VerticalKey; label: Localized; gmv: number; revenue: number; share: number; take_rate: number | null }[];
  liabilities: { customer_wallets: number; pending_provider_payouts: number; pending_marketer_withdrawals: number; pending_refunds: number };
  counts: { pending_refunds: number; pending_payouts: number; pending_marketer_withdrawals: number };
  currency: string;
}

export interface FinanceReportPoint {
  month: string;
  gmv: number;
  revenue: number;
  taxes: number;
  payouts: number;
  refunds: number;
}

export type PaymentSource = "services" | "property" | "parcel";

export interface PaymentRow {
  id: string;
  source: PaymentSource;
  booking: { vertical: VerticalKey; id: number; reference: string } | null;
  customer: { id: number; name: string | null } | null;
  provider: { id: number; name: string | null } | null;
  amount: number | null;
  commission: number | null;
  tax: number | null;
  status: string | null;
  method: string | null;
  gateway_reference: string | null;
  created_at: string | null;
}

export type RefundStatus = "pending" | "approved" | "rejected";

export interface RefundRow {
  id: number;
  amount: number | null;
  currency: string;
  status: RefundStatus;
  reason: string | null;
  requested_at: string | null;
  processed_at: string | null;
  customer: { id: number; name: string; phone: string | null } | null;
  provider: { id: number; name: string } | null;
  booking: { vertical: VerticalKey; id: number; reference: string; status: string | null } | null;
  payment: { id: number; amount: number | null; status: string | null; method: string | null; gateway_reference: string | null } | null;
}

export type PayoutStatus = "pending" | "completed" | "rejected" | "cancelled";

export interface ProviderPayout {
  id: number;
  amount: number | null;
  method: string | null;
  status: PayoutStatus;
  requested_at: string | null;
  processed_at: string | null;
  provider: {
    id: number; name: string; company_name: string | null; email: string | null; phone: string | null;
    image_url: string | null; role: string | null; instapay: string | null;
  } | null;
}

export type MarketerWithdrawalStatus = "pending" | "approved" | "rejected" | "cancelled";

export interface MarketerWithdrawal {
  id: number;
  amount: number | null;
  method: string | null;
  status: MarketerWithdrawalStatus;
  requested_at: string | null;
  processed_at: string | null;
  marketer: {
    id: number; code: string | null; instapay: string | null; available_profit: number | null;
    type: string | null; name: string | null; phone: string | null;
  } | null;
}

export interface PayoutStats {
  providers: { pending_count: number; pending_amount: number; paid_this_month: number; avg_processing_hours: number | null };
  marketers: { pending_count: number; pending_amount: number; paid_this_month: number };
  currency: string;
}

export interface FinanceSettings {
  currency: string;
  tax_percentage: number;
  service_fee_percentage: number;
  payout_frequency: "daily" | "weekly" | "monthly";
  payout_day: string | null;
  payout_processing_days: number;
}

// ── Support ─────────────────────────────────────────────────────────────
export type TicketStatus = "new" | "awaiting_agent" | "awaiting_customer" | "closed";

export interface SupportPerson {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  image_url: string | null;
}

export interface SupportTicket {
  id: number;
  reference: string;
  status: TicketStatus;
  subject: string | null;
  customer: SupportPerson | null;
  agent: { id: number; name: string } | null;
  last_message: string | null;
  last_sender: ChatMessage["sender_type"] | null;
  last_message_at: string | null;
  unread: number;
  messages_count: number;
  created_at: string | null;
}

export interface ChatMessage {
  id: number;
  sender_type: "user" | "admin" | "provider" | "driver";
  sender_id: number;
  sender_name: string | null;
  message: string | null;
  attachment_url: string | null;
  is_read: boolean;
  created_at: string | null;
}

export interface SupportStats {
  counts: Record<TicketStatus | "open" | "mine", number>;
  first_response_minutes_30d: number | null;
  first_responses_30d: number;
  tickets_opened_30d: number;
  agents: { id: number; name: string; open_tickets: number; replies_30d: number; last_login_at: string | null }[];
  chats: { provider: number; driver: number };
}

export interface TicketDetail {
  ticket: SupportTicket;
  messages: ChatMessage[];
  customer: {
    bookings_total: number;
    recent_bookings: {
      vertical: VerticalKey; id: number; reference: string; status: string | null;
      amount: number | null; provider_name: string | null; created_at: string | null;
    }[];
    support_tickets: number;
  } | null;
  agents: { id: number; name: string }[];
}

export interface CustomerChat {
  id: number;
  customer: SupportPerson | null;
  counterpart: { type: "provider" | "driver"; id: number; name: string | null; phone: string | null };
  last_message: string | null;
  last_message_at: string | null;
  messages_count: number;
  created_at: string | null;
}

// ── Content ─────────────────────────────────────────────────────────────
export type ReviewSource = "services" | "food" | "property" | "salons";

export interface Review {
  source: ReviewSource;
  id: number;
  rating: number;
  comment: string | null;
  target_name: string | null;
  customer: { id: number; name: string | null } | null;
  provider: { id: number; name: string | null } | null;
  booking: { vertical: VerticalKey; id: number } | null;
  reply: string | null;
  visible: boolean;
  can_delete: boolean;
  can_hide: boolean;
  created_at: string | null;
}

export interface ReviewStats {
  total: number;
  average: number | null;
  count_30d: number;
  average_30d: number | null;
  average_prev_30d: number | null;
  low_30d: number;
  low_total: number;
  by_source: {
    key: ReviewSource; count: number; average: number | null; average_30d: number | null;
    count_30d: number; low_30d: number; distribution: Record<string, number>;
  }[];
}

export type BannerLinkType = "module" | "service" | "provider" | "external";

export interface Banner {
  id: number;
  image_url: string | null;
  link_type: BannerLinkType;
  link: string;
  link_label: string | null;
  module_id: number | null;
  module_name: string | null;
  placement: "home" | "promotions";
  is_prom: boolean;
  available_until: string | null;
  status: "active" | "expired";
  created_at: string | null;
  updated_at: string | null;
}

export interface AppModule { id: number; name_en: string; name_ar: string; is_active: boolean }

export interface TranslationEntry {
  group: string;
  key: string;
  en: string | null;
  ar: string | null;
  defaults: { en: string | null; ar: string | null };
  overridden: boolean;
  missing: boolean;
}

export interface TranslationPage {
  data: TranslationEntry[];
  meta: Paginated<TranslationEntry>["meta"] & {
    stats: { total: number; missing: number; overridden: number };
    groups: string[];
  };
}

// ── Service modules & handymen (phase 4) ────────────────────────────────
export type ServiceModuleKey = "home" | "car";
export type ServiceModulePeriod = "7d" | "30d" | "90d" | "365d" | "all";

/** Counts shared by the module "top" lists. */
export interface ModuleRanked { bookings: number; completed: number; cancelled: number; gmv: number }

export interface ServiceModuleStats {
  module: { id: number; key: ServiceModuleKey; name: Localized | null; is_active: boolean };
  period: { key: ServiceModulePeriod; from: string | null; to: string };
  currency: string;
  totals: {
    bookings: Metric;
    gmv: Metric;
    active: number;
    completed: number;
    cancelled: number;
    completion_rate: number | null;
    cancellation_rate: number | null;
    open_now: number;
    active_providers: number;
    rating: { average: number | null; count: number };
  };
  catalogue: { services_total: number; services_active: number; providers_listing: number; categories: number };
  pipeline: { status: string; group: StatusGroup; count: number }[];
  top_categories: (ModuleRanked & { id: number; name: Localized | null })[];
  top_services: (ModuleRanked & { id: number; title: Localized | string | null; rating: number | null; ratings_count: number })[];
  top_providers: (ModuleRanked & { id: number; name: string | null; role: string })[];
  vehicles: { bookings_with_car: number; cars_serviced: number; top_brands: { brand: string; bookings: number }[] } | null;
}

/** A services-vertical booking with its service, category, handyman and car. */
export interface ServiceBooking extends LedgerBooking {
  service: { id: number; title: Localized | string | null } | null;
  category: { id: number; name: Localized | null } | null;
  handyman: { id: number; name: string | null } | null;
  car: { id: number; label: string | null; plate: string | null } | null;
}

export interface HandymanJobs { total: number; open: number; completed: number; cancelled: number; completion_rate: number | null }
export interface HandymanArea { id: number; city: string; state: string | null; is_active: boolean; source: "assigned" | "own" }

export interface HandymanSummary {
  id: number;
  name: string;
  phone: string | null;
  image_url: string | null;
  status: ProviderStatus;
  enabled_by_company: boolean;
  company: { id: number; name: string } | null;
  designation: Localized | null;
  created_at: string | null;
  skills: string[];
  areas: HandymanArea[];
  jobs: HandymanJobs;
  rating: { average: number | null; count: number };
}

export interface HandymanDetail extends HandymanSummary {
  email: string | null;
  years_of_experience: number | null;
  bio: string | null;
  city: string | null;
  available_today: boolean;
  available_tomorrow: boolean;
  schedule: { day: string; from: string; to: string }[];
  completed_value: number;
  handyman_fees: number | null;
  last_job_at: string | null;
  reviews: { id: number; rating: number; review: string | null; booking_id: number; customer: { id: number; name: string } | null; created_at: string | null }[];
}

export interface HandymanStats {
  total: number;
  pending: number;
  active: number;
  rejected: number;
  suspended: number;
  disabled_by_company: number;
  with_jobs: number;
  rating: { average: number | null; count: number };
  companies: { id: number; name: string; handymen: number }[];
}
