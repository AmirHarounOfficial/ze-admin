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
  | "dashboard.customers.suspend"
  | "dashboard.providers.view"
  | "dashboard.providers.verify"
  | "dashboard.providers.manage"
  | "dashboard.bookings.view"
  | "dashboard.bookings.status.manage"
  | "dashboard.bookings.floor_plans.manage"
  | "dashboard.bookings.salons.manage"
  | "dashboard.finance.view"
  | "dashboard.finance.refunds.manage"
  | "dashboard.finance.payouts.manage"
  | "dashboard.finance.settings.manage"
  | "dashboard.treasury.view"
  | "dashboard.treasury.manage"
  | "dashboard.treasury.approve"
  | "dashboard.hr.view"
  | "dashboard.hr.manage"
  | "dashboard.hr.leave.approve" | "dashboard.erp.view" | "dashboard.erp.manage" | "dashboard.erp.approve"
  | "dashboard.marketing.view" | "dashboard.marketing.coupons.manage" | "dashboard.marketing.push.send"
  | "dashboard.catalogue.view" | "dashboard.catalogue.manage" | "dashboard.catalogue.subscriptions.manage"
  | "dashboard.support.view"
  | "dashboard.support.reply"
  | "dashboard.support.chats.view"
  | "dashboard.content.view"
  | "dashboard.content.reviews.manage"
  | "dashboard.content.banners.manage"
  | "dashboard.content.translations.manage"
  | "dashboard.system.view"
  | "dashboard.system.audit.view"
  | "dashboard.system.settings.manage"
  | "dashboard.system.access.manage";

export interface AdminProfile {
  id: number;
  name: string;
  email: string;
  roles: string[];
  permissions: Permission[];
  is_super_admin: boolean;
  two_factor_enabled: boolean;
  /** Unused recovery codes; null while two-factor is off. Missing in sessions saved by older versions. */
  recovery_codes_left?: number | null;
  last_login_at: string | null;
  // Optional: profiles cached in localStorage before these fields existed lack them.
  last_login_ip?: string | null;
  password_changed_at?: string | null;
  created_at?: string | null;
}

export type LoginResult =
  | { requires_two_factor: true; challenge_token: string; expires_in: number }
  | { requires_two_factor: false; access_token: string; token_type: "Bearer"; expires_in: number; admin: AdminProfile };

// ── Overview ────────────────────────────────────────────────────────────
export type VerticalKey = "services" | "property" | "food" | "parcel" | "restaurant" | "salon";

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
  suspended_at: string | null;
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
  suspend_reason: string | null;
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

/** What cancelling gives back (GET /bookings/{vertical}/{id}/transitions, POST .../status). */
export interface BookingStatusRefund {
  credit: boolean;
  amount: number | null;
  currency: string;
  code: "wallet_credit" | "no_payment" | "not_tracked" | "no_customer_account" | "currency_mismatch" | "nothing_to_refund";
  basis: string | null;
}

export interface BookingStatusMove {
  to: string;
  label: Localized;
  available: boolean;
  blocked: { code: "too_early" | "dates_taken"; message: string; available_from: string | null; conflict?: { id: number; reference: string } } | null;
  /** null for moves that never refund (complete, no-show…). */
  refund: BookingStatusRefund | null;
  notifies: { customer: boolean; provider: boolean; push: boolean };
}

export interface BookingTransitions {
  vertical: VerticalKey;
  id: number;
  reference: string;
  status: string;
  terminal: boolean;
  moves: BookingStatusMove[];
}

export interface BookingStatusChangeResult {
  vertical: VerticalKey;
  id: number;
  from: string;
  status: string;
  refund: (BookingStatusRefund & { wallet_transaction_id: number | null }) | null;
  notified: string[];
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
  /** Treasury state; absent on the response of a decision. */
  hold?: PayoutHold | null;
  batch?: PayoutBatchRef | null;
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
  hold?: PayoutHold | null;
  batch?: PayoutBatchRef | null;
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

// ── Treasury (docs/TREASURY.md in the backend) ──────────────────────────
export type TreasuryAccountType = "bank" | "wallet" | "cash";
export type TreasuryManualCategory = "customer_collection" | "refund" | "bank_fee" | "tax" | "other";
export type TreasuryCategory = TreasuryManualCategory | "provider_payout" | "marketer_payout" | "mixed_payout" | "transfer" | "expense";
export type TreasuryBatchStatus = "draft" | "approved" | "paid" | "cancelled";
export type PayoutType = "provider" | "marketer";

export interface PayoutHold { id: number; reason: string; held_at: string }
export interface PayoutBatchRef { id: number; reference: string; status: TreasuryBatchStatus }
export interface AdminRef { id: number; name: string | null }

export interface TreasuryAccountRef { id: number; name: string; type: TreasuryAccountType; last4: string | null }

export interface TreasuryAccount extends TreasuryAccountRef {
  currency: string;
  opening_balance: number;
  opening_date: string;
  balance: number;
  closed_at: string | null;
  last_check: { statement_date: string; difference: number } | null;
}

export interface TreasuryOverview {
  currency: string;
  cash: number;
  owed: { total: number; provider_payouts: number; marketer_withdrawals: number; refunds: number };
  on_hold: { amount: number; count: number };
  after_owed: number;
  customer_wallets: { total: number; verified: boolean };
  open_batches: { draft: number; approved: number };
  /** Today in Egypt, the latest date an entry can have. */
  today: string;
  accounts: TreasuryAccount[];
}

export interface TreasuryEntry {
  id: number;
  account: TreasuryAccountRef;
  direction: "in" | "out";
  amount: number;
  category: TreasuryCategory;
  entry_date: string;
  reference: string | null;
  note: string | null;
  batch: { id: number; reference: string } | null;
  payout: { type: PayoutType; id: number } | null;
  /** The company expense it paid, while that payment stands. */
  expense: { id: number; reference: string } | null;
  /** The other account of a transfer. */
  transfer_account: TreasuryAccountRef | null;
  reversal_of: number | null;
  reversed_by: number | null;
  reversible: boolean;
  admin: AdminRef | null;
  created_at: string;
}

export interface TreasuryEntryPage extends Paginated<TreasuryEntry> {
  meta: Paginated<TreasuryEntry>["meta"] & { totals: { in: number; out: number } };
}

export interface TreasuryPayout {
  type: PayoutType;
  id: number;
  amount: number;
  method: string | null;
  status: string;
  requested_at: string | null;
  payee: { id: number; name: string | null; phone: string | null; instapay: string | null } | null;
  hold: PayoutHold | null;
  batch: PayoutBatchRef | null;
  /** Providers only. A warning, not a limit: `unrecorded` lists income the platform doesn't record as earnings. */
  earnings: {
    earned: number; paid: number; available: number; pending_total: number; exceeds: boolean;
    unrecorded: ("food" | "property" | "salon" | "parcel")[];
  } | null;
}

export interface TreasuryBatch {
  id: number;
  reference: string;
  status: TreasuryBatchStatus;
  version: number;
  account: TreasuryAccountRef;
  total: number;
  items_count: number;
  note: string | null;
  bank_reference: string | null;
  cancel_reason: string | null;
  created_by: AdminRef | null;
  created_at: string;
  approved_by: AdminRef | null;
  approved_at: string | null;
  paid_by: AdminRef | null;
  paid_at: string | null;
  cancelled_by: AdminRef | null;
  cancelled_at: string | null;
}

export interface TreasuryBatchDetail extends TreasuryBatch {
  /** `payout` is the request as it is now, null if its owner deleted it. */
  items: { type: PayoutType; id: number; amount: number; payout: TreasuryPayout | null }[];
}

export interface TreasuryCheck {
  id: number;
  account: TreasuryAccountRef;
  statement_date: string;
  statement_balance: number;
  ledger_balance: number;
  difference: number;
  note: string | null;
  admin: AdminRef | null;
  created_at: string;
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

/** What the sender filled in on the support form. Only "customer", "provider" and "driver" were checked with the app's token. */
export interface SupportRequestInfo {
  requester_type: "customer" | "provider" | "driver" | "guest";
  requester_id: number | null;
  name: string;
  phone: string | null;
  email: string | null;
  category: "booking" | "payment" | "account" | "technical" | "other";
  booking_reference: string | null;
}

export interface SupportTicket {
  id: number;
  reference: string;
  status: TicketStatus;
  subject: string | null;
  customer: SupportPerson | null;
  /** Missing from servers older than the support form. */
  request?: SupportRequestInfo | null;
  can_reply_in_app?: boolean;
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
    /** False: the server has no table for edits. */
    ready: boolean;
    stats: { total: number; missing: number; overridden: number };
    groups: string[];
  };
}

// ── Service modules & handymen (phase 4) ────────────────────────────────
export type ServiceModuleKey = "home" | "car" | "roadside";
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

// ── Food delivery & restaurants (phase 4) ───────────────────────────────
export type FoodOrderStatus = "new" | "preparing" | "ready" | "delivering" | "completed" | "rejected" | "cancelled";
export type FoodDriverStatus = "available" | "busy" | "offline";
export type ReservationStatus = "pending" | "confirmed" | "seated" | "completed" | "cancelled" | "no_show" | "rejected";
export type RestaurantStatus = "active" | "busy" | "maintenance";

/** Restaurant names are translatable; branch is often empty. */
export interface RestaurantRef { id: number; name: Localized | string | null; branch: Localized | string | null }

export interface FoodDeliveryStats {
  period: { key: ServiceModulePeriod; from: string | null; to: string };
  currency: string;
  totals: {
    orders: Metric;
    gmv: Metric;
    active: number;
    completed: number;
    cancelled: number;
    completion_rate: number | null;
    cancellation_rate: number | null;
    average_order_value: number | null;
    rating: { average: number | null; count: number };
  };
  /** Averages over completed orders of the period, in minutes. */
  timings: {
    delivery_minutes: number | null;
    accept_minutes: number | null;
    prep_minutes: number | null;
    ride_minutes: number | null;
    on_time_rate: number | null;
  };
  split: { type: Record<string, number>; payment_method: Record<string, number> };
  pipeline: { status: FoodOrderStatus; group: StatusGroup; count: number }[];
  /** Orders open right now, whatever their age. */
  live: { status: FoodOrderStatus; count: number; oldest_at: string | null }[];
  top_restaurants: (RestaurantRef & {
    orders: number; completed: number; cancelled: number; gmv: number;
    delivery_minutes: number | null; rating: number | null; ratings_count: number;
  })[];
  top_items: { name: Localized | string | null; quantity: number; orders: number; revenue: number }[];
  drivers: { total: number; active: number; available: number; busy: number; offline: number; pending_approval: number; with_open_orders: number };
  restaurants: RestaurantRef[];
}

export interface FoodOrder extends LedgerBooking {
  restaurant: RestaurantRef | null;
  type: "delivery" | "pickup";
  driver: { id: number; name: string | null } | null;
  items_count: number;
  delivered_at: string | null;
  fulfilment_minutes: number | null;
  estimated_max_minutes: number | null;
}

export interface FoodOrderTracking {
  id: number;
  reference: string;
  status: FoodOrderStatus;
  type: "delivery" | "pickup";
  restaurant: (RestaurantRef & { phone: string | null; address: string | null; provider_id: number | null }) | null;
  driver: {
    id: number; name: string; phone: string | null; vehicle_type: string | null; status: FoodDriverStatus;
    rating: number | null; is_active: boolean; approval_status: string | null;
  } | null;
  delivery: {
    address: string | null; lat: number | null; lng: number | null;
    estimated_min: number | null; estimated_max: number | null; delay_minutes: number | null;
  };
  stages: { key: string; at: string | null; minutes_since_previous: number | null }[];
  timings: {
    accept_minutes: number | null; prep_minutes: number | null; wait_for_pickup_minutes: number | null;
    ride_minutes: number | null; total_minutes: number | null; on_time: boolean | null;
  };
  tracking: { id: number; status: string; lat: number | null; lng: number | null; driver_id: number | null; at: string | null }[];
  rating: { rating: number; comment: string | null; provider_reply: string | null; created_at: string | null } | null;
}

export interface FoodDriver {
  id: number;
  name: string;
  phone: string | null;
  code: string | null;
  vehicle_type: string | null;
  delivery_type: string | null;
  status: FoodDriverStatus;
  rating: number | null;
  is_active: boolean;
  approval_status: string | null;
  restaurant: { id: number; name: Localized | string | null } | null;
  orders: { total: number; open: number; completed: number };
  last_order_at: string | null;
  last_ping_at: string | null;
  created_at: string | null;
}

export interface RestaurantStats {
  currency: string;
  restaurants: { total: number; active: number; busy: number; maintenance: number; delivery_enabled: number; taking_reservations: number };
  floor: { halls: number; tables: number; bookable_tables: number; seats: number };
  reservations: {
    total: number; open: number; completed: number; cancelled: number; cancellation_rate: number | null;
    today: number; upcoming: number; overdue_open: number; guests_upcoming: number;
    deposits_paid: { count: number; amount: number };
  };
  pipeline: { status: ReservationStatus; group: StatusGroup; count: number }[];
  waitlist_now: number;
  dining_now: number;
  rating: { average: number | null; count: number };
  options: RestaurantRef[];
}

export interface RestaurantSummary extends RestaurantRef {
  type: { id: number; name: Localized | string | null } | null;
  provider: { id: number; name: string | null } | null;
  city: string | null;
  area: string | null;
  status: RestaurantStatus;
  is_delivery: boolean;
  views: number;
  image_url: string | null;
  floor: { halls: number; tables: number; seats: number };
  reservations: { total: number; upcoming: number; completed: number; cancelled: number };
  orders: { total: number; open: number; completed: number; gmv: number };
  rating: { average: number | null; count: number };
  created_at: string | null;
}

// ── Beauty salons ──────────────────────────────────────────────────────
export type SalonType = "salon" | "freelance";
export type SalonStatus = "active" | "inactive" | "paused" | "removed";
export type SalonBookingStatus = "pending" | "confirmed" | "in_progress" | "completed" | "cancelled" | "no_show" | "rejected";
export interface SalonRef { id: number; name: Localized | null }
type SalonRating = { average: number | null; count: number };

export interface SalonStats {
  currency: string;
  salons: { total: number; active: number; inactive: number; paused: number; featured: number; freelancers: number };
  branches: number;
  stylists: number;
  services: number;
  bookings: {
    total: number; open: number; completed: number; cancelled: number; cancellation_rate: number | null;
    today: number; upcoming: number; overdue_open: number; gmv: number;
  };
  pipeline: { status: SalonBookingStatus; group: StatusGroup; count: number }[];
  queue_now: number;
  rating: SalonRating;
  options: (SalonRef & { type: SalonType })[];
}

export interface SalonSummary extends SalonRef {
  type: SalonType;
  provider: { id: number; name: string | null };
  image_url: string | null;
  city: string | null;
  area: string | null;
  phone: string | null;
  service_place: "salon" | "home" | "both";
  serves: ("men" | "women" | "kids")[];
  status: SalonStatus;
  is_active: boolean;
  is_featured: boolean;
  is_premium: boolean;
  bookings_paused: boolean;
  badge_label: string | null;
  branches_count: number;
  services_count: number;
  stylists_count: number;
  bookings: { total: number; open: number; completed: number; gmv: number };
  rating: SalonRating;
  created_at: string | null;
}

export interface SalonBranch {
  id: number; name: Localized | null; is_main: boolean; is_active: boolean; bookings_paused: boolean; address: string | null; phone: string | null; lat: number; lng: number;
  /** 0 = Sunday; no periods = closed. */
  hours: { day: number; periods: { from: string; to: string }[] }[];
}

export interface SalonDetail extends SalonSummary {
  description: Localized | null;
  cover_url: string | null;
  images: string[];
  contact: { phone: string | null; whatsapp: string | null; email: string | null };
  location: { address: string | null; lat: number | null; lng: number | null };
  business: { activity_type: string | null; commercial_register: string | null; vat_number: string | null };
  rules: {
    auto_confirm: boolean; cancellation_hours: number; home_radius_km: number | null; free_radius_km: number;
    fee_per_km: number | null; base_fee: number | null; home_min_order: number | null;
  };
  price_range: { min: number | null; max: number | null };
  branches: SalonBranch[];
  booking_statuses: { status: SalonBookingStatus; count: number }[];
  queue_now: number;
  favourites: number;
}

export interface SalonBooking {
  id: number;
  reference: string;
  salon: SalonRef | null;
  stylist: SalonRef | null;
  customer: { id: number | null; name: string | null; phone: string | null } | null;
  services: Localized[];
  date: string;
  start_time: string | null;
  end_time: string | null;
  place: "salon" | "home";
  is_walk_in: boolean;
  arrived: boolean;
  amount: number | null;
  status: SalonBookingStatus;
  status_group: StatusGroup;
  payment_status: string | null;
  payment_method: string | null;
  created_at: string | null;
}

export interface SalonService extends SalonRef {
  salon: SalonRef; branch: SalonRef | null; category: SalonRef | null; image_url: string | null;
  price: number; sale_price: number | null; duration_minutes: number; at_home: boolean; is_active: boolean;
}

export interface SalonStylist extends SalonRef {
  title: Localized | null; salon: SalonRef; branch: SalonRef | null; specialty: SalonRef | null; image_url: string | null;
  gender: "male" | "female"; rating: SalonRating; is_freelancer: boolean; is_featured: boolean; is_active: boolean;
}

export interface SalonCategory {
  id: number; parent_id: number | null; slug: string; name_en: string; name_ar: string; description_en: string | null; description_ar: string | null;
  audience: "men" | "women" | "kids" | null; sort_order: number; image_url: string | null; is_hidden: boolean; services_count: number;
}

export interface SalonOffer {
  id: number; salon: SalonRef | null; service: SalonRef | null; title_en: string | null; title_ar: string; description_en: string | null; description_ar: string | null;
  image_url: string | null; discount_percentage: number | null; starts_on: string | null; ends_on: string | null; sort_order: number; is_active: boolean;
  status: "off" | "ended" | "scheduled" | "running";
}

export interface TablePosition { x: number; y: number; width: number; height: number; rotation: number }

export interface RestaurantTable {
  id: number; code: string; capacity: number; min_guests: number | null; max_guests: number | null;
  shape: string | null; is_bookable: boolean; is_active: boolean;
  /** Null until someone places it on the floor plan. */
  position: TablePosition | null;
}

export interface RestaurantDetail extends RestaurantSummary {
  description: Localized | string | null;
  contact: { landline: string | null; phone_1: string | null; phone_2: string | null; whatsapp: string | null; email: string | null };
  location: { country: string | null; city: string | null; area: string | null; address: string | null; lat: number | null; lng: number | null };
  images: { url: string | null; is_primary: boolean }[];
  opening_hours: { day: string; from: string; to: string }[];
  halls: {
    id: number; name: string; type: Localized | string | null; is_active: boolean; layout_status: string | null;
    floor: number | null; default_duration_min: number | null; buffer_min: number | null; image_url: string | null;
    canvas: { width: number; height: number };
    tables: RestaurantTable[];
  }[];
  /** Stored per provider: shared by all restaurants of the same provider. */
  reservation_settings: {
    confirmation_mode: string | null; duration_minutes: number | null; gap_minutes: number | null; booking_cutoff_minutes: number | null;
    party_size: { min: number | null; max: number | null }; modify_until_minutes: number | null; free_cancel_until_minutes: number | null;
    payment_mode: string | null; deposit: { type: string; value: number | null } | null; no_show_fee: { type: string | null; value: number | null } | null;
    mark_no_show_after_minutes: number | null; late_grace_minutes: number | null; waitlist_enabled: boolean; walk_in_allowed: boolean;
    seating_mode: string | null; qr_checkin_enabled: boolean; multi_halls_enabled: boolean; policy: string | null;
  } | null;
  order_settings: {
    acceptance_mode: string | null; preparation_minutes: number | null; auto_cancel_after_minutes: number | null; allow_edit: boolean;
    delivery_type: string | null; auto_assign_driver: boolean; max_distance_km: number | null; min_order_value: number | null; show_out_of_stock: boolean;
  } | null;
  menu: {
    categories_total: number; items_total: number; items_active: number; items_out_of_stock: number;
    price: { min: number; max: number; average: number } | null;
    categories: {
      id: number; name: Localized | string | null; status: string; is_visible: boolean;
      items: { id: number; name: Localized | string | null; price: number | null; status: string; is_visible: boolean; is_out_of_stock: boolean; prep_time_min: number | null; calories: number | null }[];
    }[];
  };
  reservation_statuses: { status: ReservationStatus; count: number }[];
  order_statuses: { status: FoodOrderStatus; count: number }[];
  waitlist_now: number;
  dining_now: number;
  staff: number;
}

export interface Reservation extends LedgerBooking {
  restaurant: RestaurantRef | null;
  hall: { id: number; name: string | null } | null;
  table: { id: number; code: string | null } | null;
  guest_count: number;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  deposit: { amount: number | null; paid: boolean } | null;
  source: string | null;
  rating: number | null;
  checked_in_at: string | null;
  seated_at: string | null;
}

// ── Parcel delivery (phase 4) ───────────────────────────────────────────
export type ParcelStatus = "pending" | "broadcasting" | "offer_accepted" | "arrived_at_pickup" | "picked_up" | "arrived_at_dropoff" | "delivered" | "cancelled";

/** A courier is a provider (parcel company / freelancer) or a fleet driver; rows without a driver_type keep only their id. */
export interface ParcelCourier { id: number; kind: "provider" | "fleet_driver" | null; name: string | null; phone: string | null }

export interface ParcelRanked extends ModuleRanked { id: number | null; name: Localized | string | null }

export interface ParcelStats {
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
    average_value: number | null;
    rating: { average: number | null; count: number };
  };
  split: { delivery_type: Record<string, number>; payment_method: Record<string, number> };
  pipeline: { status: ParcelStatus; group: StatusGroup; count: number }[];
  live: { status: ParcelStatus; count: number; oldest_at: string | null }[];
  offers: {
    total: number;
    by_status: Record<"pending" | "accepted" | "rejected" | "expired", number>;
    bookings_with_offers: number;
    offers_per_booking: number | null;
    average_price: number | null;
    average_accepted_price: number | null;
    average_eta_minutes: number | null;
    open_for_offers_now: number;
    waiting_first_offer_now: number;
  };
  stops: { total: number; by_status: Record<"pending" | "arrived" | "delivered" | "failed", number>; multi_stop_bookings: number };
  top_categories: ParcelRanked[];
  top_vehicle_types: ParcelRanked[];
  top_couriers: (ParcelCourier & ModuleRanked)[];
  categories: { id: number; name: Localized | string | null; is_active: boolean }[];
  vehicle_types: { id: number; name: Localized | string | null; is_active: boolean }[];
}

export interface ParcelBooking extends LedgerBooking {
  delivery_type: "instant" | "scheduled";
  weight_kg: number | null;
  category: { id: number; name: Localized | string | null } | null;
  vehicle_type: { id: number; name: Localized | string | null } | null;
  stops: number;
  stops_delivered: number;
  offers: number;
  courier: ParcelCourier | null;
}

export interface ParcelBookingDetail {
  id: number;
  reference: string;
  status: ParcelStatus;
  status_group: StatusGroup;
  delivery_type: "instant" | "scheduled";
  scheduled_at: string | null;
  category: { id: number; name: Localized | string | null } | null;
  vehicle_type: { id: number; name: Localized | string | null; max_weight_kg: number | null; base_price: number | null; price_per_km: number | null } | null;
  parcel: { weight_kg: number | null; description: string | null; is_fragile: boolean; requires_handling: boolean; photo_url: string | null };
  pickup: { label: string | null; contact_name: string | null; contact_phone: string | null; lat: number | null; lng: number | null } | null;
  stops: {
    id: number; order: number; recipient_name: string | null; recipient_phone: string | null; address: string | null;
    lat: number | null; lng: number | null; building_notes: string | null; notes: string | null; weight_kg: number | null;
    category: Localized | string | null; status: "pending" | "arrived" | "delivered" | "failed"; delivered_at: string | null;
    has_otp: boolean; proof_photo_url: string | null;
  }[];
  offers: { id: number; courier: ParcelCourier; price: number | null; eta_minutes: number | null; status: string; is_accepted_offer: boolean; created_at: string | null }[];
  courier: ParcelCourier | null;
  cancellation: { reason: string | null; by: string | null } | null;
  rating: { rating: number; review: string | null } | null;
  activity: { at: string | null; type: "placed" | "status" | "offer" | "stop_delivered" | "last_update"; status: string; detail: number | string | null }[];
}

// ── Property rentals (phase 4) ──────────────────────────────────────────
export type PropertyListingStatus = "pending" | "active" | "inactive" | "rejected";
export type PropertyBookingStatus = "pending" | "confirmed" | "checked_in" | "completed" | "not_attend" | "canceled" | "unknown";
export type OccupancyPeriod = "7d" | "30d" | "90d" | "365d";

export interface PropertyOccupancy { rate: number | null; booked_nights: number; bookable_nights: number; blocked_nights: number }
/** listed_* = stored on the listing (what the apps show); average/count = computed from property reviews. */
export interface PropertyRating { listed_average: number | null; listed_count: number; average: number | null; count: number }

export interface PropertyStats {
  period: { key: ServiceModulePeriod; from: string | null; to: string };
  currency: string;
  listings: {
    total: number; by_status: Record<PropertyListingStatus, number>; rooms: number; cities: number;
    with_bookings: number; average_base_price: number | null;
  };
  totals: {
    bookings: Metric; gmv: Metric; active: number; completed: number; cancelled: number;
    completion_rate: number | null; cancellation_rate: number | null;
    average_stay_nights: number | null; average_nightly_rate: number | null;
  };
  occupancy: { from: string; to: string; booked_nights: number; bookable_nights: number; rate: number | null };
  now: { in_house: number; arrivals_today: number; arrivals_next_7_days: number; pending_requests: number; overdue_check_ins: number };
  pipeline: { status: PropertyBookingStatus; group: StatusGroup; count: number }[];
  split: { payment_method: Record<string, number>; payment_status: Record<string, number> };
  rating: PropertyRating;
  types: { id: number; name: Localized | string | null; listings: number }[];
  cities: string[];
}

export interface PropertySummary {
  id: number;
  title: string;
  status: PropertyListingStatus | string;
  type: { id: number; name: Localized | string | null } | null;
  provider: { id: number; name: string | null } | null;
  city: string | null;
  area: string | null;
  base_price: number | null;
  currency: string;
  max_adults: number | null;
  size: { value: number; unit: string } | null;
  rooms: number;
  rating: PropertyRating;
  created_at: string | null;
  image_url: string | null;
  bookings: { total: number; upcoming: number; open: number; completed: number; cancelled: number; gmv: number };
  occupancy: PropertyOccupancy | null;
}

export interface PropertyRoom { id: number; type: Localized | string | null; beds: { type: Localized | string | null; count: number }[]; photos: (string | null)[] }

/** The summary's "rooms" is a count; the detail returns the room list instead. */
export interface PropertyDetail extends Omit<PropertySummary, "rooms"> {
  rooms: PropertyRoom[];
  occupancy_window: { from: string; to: string };
  description: string | null;
  location: { country: string | null; city: string | null; area: string | null; address: string | null; lat: number | null; lng: number | null; is_visible: boolean | null };
  house_rules: { check_in_time: string | null; check_out_time: string | null; max_children: number | null; children_equivalent_to_adult: number | null };
  fees: { security_deposit: number | null; cleaning_fee: number | null };
  building: { floor: number | null; has_elevator: boolean | null };
  media: { video_url: string | null; vr_url: string | null };
  images: { id: number; url: string | null; is_primary: boolean }[];
  amenities: { id: number; name: Localized | string | null; category: { id: number; name: Localized | string | null } | null }[];
  calendar: { id: number; from: string; to: string; status: "available" | "booked" | "blocked"; note: string | null }[];
  booking_statuses: { status: PropertyBookingStatus; count: number }[];
  completed_value: number;
  completed_nights: number;
  updated_at: string | null;
}

export interface PropertyBooking extends LedgerBooking {
  property: { id: number; title: string | null } | null;
  check_in: string | null;
  check_out: string | null;
  nights: number | null;
  guests: { adults: number; children: number; infants: number };
}

// ── Roadside captains & delivery fleet (phase 4) ────────────────────────
export interface RoadsideCaptain {
  id: number;
  name: string;
  company_name: string | null;
  role: string | null;
  phone: string | null;
  image_url: string | null;
  status: ProviderStatus;
  /** providers.street_assistant_status: dispatch only goes to captains who switched it on. */
  online: boolean;
  created_at: string | null;
  services_listed: number;
  jobs: { total: number; open: number; completed: number; cancelled: number; gmv: number };
  rating: { average: number | null; count: number };
}

export interface RoadsideCaptainDetail extends RoadsideCaptain {
  email: string | null;
  city: string | null;
  address: string | null;
  completed_value: number;
  last_job_at: string | null;
  statuses: { status: string; count: number }[];
  services: { id: number; title: Localized | string | null; price: number | null; is_active: boolean; jobs: number }[];
}

export interface RoadsideCaptainStats {
  total: number; online: number; with_open_jobs: number; active: number; pending: number; suspended: number; rejected: number;
  services_listed: number; rating: { average: number | null; count: number };
}

export interface DeliveryDriverStats {
  total: number; active: number; available: number; busy: number; offline: number;
  approval: Record<string, number>; delivery_type: Record<string, number>; vehicle_type: Record<string, number>;
  with_open_orders: number; with_open_parcels: number; emergencies_active: number;
}

export interface DeliveryDriverDetail {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  code: string | null;
  vehicle_type: string | null;
  delivery_type: string | null;
  status: FoodDriverStatus;
  rating: number | null;
  is_active: boolean;
  approval_status: string | null;
  restaurant: RestaurantRef | null;
  company: { id: number; name: string | null } | null;
  verification: { email_verified: boolean; phone_verified: boolean; has_national_id: boolean; has_bank_account: boolean; bank_name: string | null };
  location: { lat: number | null; lng: number | null; last_ping_at: string | null };
  daily_goal: { earnings: number | null; deliveries: number | null };
  orders: { total: number; open: number; completed: number; cancelled: number; gmv: number; ride_minutes: number | null; last_order_at: string | null };
  ratings: { average: number | null; count: number; recent: { id: number; order_id: number | null; rating: number; comment: string | null; created_at: string | null }[] };
  parcels: {
    total: number; open: number; completed: number; cancelled: number; gmv: number;
    offers: { total: number; accepted: number; pending: number };
    recent: { id: number; reference: string; status: ParcelStatus; status_group: StatusGroup; amount: number | null; created_at: string | null }[];
  };
  vehicles: { id: number; type: Localized | string | null; make: Localized | string | null; model: Localized | string | null; color: Localized | string | null; year: number | null; plate: string; approval_status: string }[];
  documents: { id: number; type: string; status: string; url: string | null; uploaded_at: string | null; expires_at: string | null; rejection_reason: string | null }[];
  emergencies: { id: number; type: string; status: string; created_at: string | null; resolved_at: string | null }[];
  created_at: string | null;
}

// ── Marketers / affiliate programme ─────────────────────────────────────
export type MarketerStatus = "pending" | "active" | "inactive" | "rejected";
export type MarketerType = "user" | "provider";

/** The user or provider behind a marketer or an attributed subscriber. */
export interface MarketerParty {
  kind: MarketerType;
  id: number;
  name: string | null;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  image_url: string | null;
}

export interface MarketerProfit {
  earned: number;
  pending: number;
  available: number;
  requested: number;
  withdrawn: number;
}

export interface MarketerSummary {
  id: number;
  code: string;
  type: MarketerType | null;
  status: MarketerStatus;
  instapay: string | null;
  owner: MarketerParty | null;
  subscribers: number;
  last_referral_at: string | null;
  profit: MarketerProfit;
  created_at: string | null;
}

export interface MarketerTrendPoint { month: string; subscribers: number; profit: number }

export interface MarketerDetail extends MarketerSummary {
  documents: { instapay_image_url: string | null; file_url: string | null };
  reject_reasons: { reason: string; created_at: string | null }[];
  stored_total_profit: number | null;
  withdrawals: Record<MarketerWithdrawalStatus, { count: number; amount: number }>;
  trend: MarketerTrendPoint[];
  currency: string;
}

export interface ProgramProfit extends MarketerProfit {
  released: number;
  requested_count: number;
}

export interface MarketerStats {
  total: number;
  by_status: Record<MarketerStatus, number>;
  by_type: Record<MarketerType, number>;
  subscribers: number;
  subscribers_this_month: number;
  profit: ProgramProfit;
  currency: string;
}

export interface MarketerSubscriberRow {
  id: number;
  used_code: string | null;
  profit: number;
  /** pending = inside the 14-day hold, releasing = hold over (released by the nightly job), released = in available profit */
  profit_state: "pending" | "releasing" | "released";
  created_at: string | null;
  subscriber: MarketerParty | null;
  provider_id: number | null;
  subscription: { plan: string | null; status: string; payment_status: string; end_date: string | null } | null;
}

export interface AffiliateProgram {
  funnel: { applied: number; pending: number; approved: number; active: number; rejected: number; with_referrals: number };
  profit: ProgramProfit;
  trend: MarketerTrendPoint[];
  top_marketers: MarketerSummary[];
  coupons: {
    id: number; code: string; discount_amount: number; active: boolean; module: Localized | null;
    uses: number; users: number; last_used_at: string | null;
  }[];
  plans: { id: number; name: string; price: number; duration: string; subscriptions: number; active: number; paid: number; paid_monthly_fees: number }[];
  subscription_payments: { paid: number; pending: number; failed: number };
  currency: string;
}

// ── My account ──────────────────────────────────────────────────────────
export interface AdminActivity {
  id: number;
  action: string;
  subject_type: string | null;
  subject_id: number | null;
  payload: Record<string, unknown> | null;
  ip: string | null;
  created_at: string | null;
}

export interface AdminActivityPage extends Paginated<AdminActivity> {
  meta: Paginated<AdminActivity>["meta"] & {
    stats: { actions_total: number; actions_30d: number; logins_30d: number; distinct_ips_30d: number };
  };
}

// ── System: audit log ───────────────────────────────────────────────────
export interface AuditEntry {
  id: number;
  action: string;
  admin: { id: number; name: string | null; email: string | null };
  subject_type: string | null;
  subject_id: number | null;
  has_payload: boolean;
  ip: string | null;
  created_at: string | null;
}

export interface AuditEntryDetail extends AuditEntry {
  payload: Record<string, unknown> | null;
}

export interface AuditMeta {
  stats: { total: number; last_24h: number; last_7d: number; writes_7d: number; admins_7d: number; first_at: string | null };
  admins: { id: number; name: string; email: string; deleted: boolean; total: number }[];
  action_groups: { group: string; total: number; actions: { action: string; total: number }[] }[];
  subject_types: string[];
  failed_logins_logged: boolean;
}

export interface AuditListParams {
  admin_id?: number;
  action?: string;
  subject_type?: string;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  per_page?: number;
}

// ── System: access control ──────────────────────────────────────────────
export interface AccessPermission { name: string; area: string; label: Localized; known: boolean }

export interface AccessRole {
  id: number;
  name: string;
  description: string | null;
  status: boolean;
  is_super: boolean;
  permissions: string[];
  admins_count: number;
  created_at: string | null;
}

export interface AccessAdmin {
  id: number;
  name: string;
  email: string;
  roles: string[];
  is_super_admin: boolean;
  is_active: boolean;
  two_factor_enabled: boolean;
  last_login_at: string | null;
  last_login_ip: string | null;
  password_changed_at: string | null;
  created_at: string | null;
}

export interface AccessOverview {
  permissions: AccessPermission[];
  roles: AccessRole[];
  admins: AccessAdmin[];
  rules: { super_role: string; me: number; i_am_super_admin: boolean; active_super_admins: number; password_min: number };
}

// ── System: settings ────────────────────────────────────────────────────
export interface GeneralSettings {
  app_name: string | null;
  email: string | null;
  contact_number: string | null;
  timezone: string | null;
  default_language: string | null;
  currency: string | null;
  logo_url: string | null;
  icon_url: string | null;
  updated_at: string | null;
}

export type GeneralSettingsInput = Pick<GeneralSettings, "app_name" | "email" | "contact_number" | "timezone" | "default_language" | "currency">;

export interface SystemSettings {
  general: GeneralSettings;
  platform: {
    support_phone: string | null;
    support_email: string | null;
    minimum_document_validity_days: number | null;
    provider_phone_registration_enabled: boolean;
    delivery_km_price: number | null;
    street_assistant_module: { id: number; name: Localized } | null;
  };
  finance: { tax_percentage: number; service_fee_percentage: number; payout_frequency: string; payout_processing_days: number };
  modules: { id: number; name: Localized; is_active: boolean }[];
  provider_settings: { table: string; label: string; rows: number }[];
  options: { timezones: string[]; languages: string[] };
}

// ── System: integrations ────────────────────────────────────────────────
export interface IntegrationStatus {
  key: string;
  category: string;
  name: string;
  purpose: string;
  configured: boolean;
  details: { label: string; value: string | null }[];
}

export interface IntegrationsOverview {
  environment: string;
  summary: { total: number; configured: number; not_configured: number };
  integrations: IntegrationStatus[];
  payments: { gateway_configured: boolean; note: string; methods_used: { method: string; total: number }[] };
}

// ── System: security ────────────────────────────────────────────────────
export type SecurityFlag = "no_2fa" | "never_signed_in" | "dormant" | "old_password" | "no_role";

export interface SecurityAdminRow extends AccessAdmin {
  password_age_days: number | null;
  flags: SecurityFlag[];
}

export interface SecurityLogEntry {
  id: number;
  action?: string;
  admin: { id: number; name: string | null };
  subject_type?: string | null;
  subject_id?: number | null;
  ip: string | null;
  created_at: string | null;
}

export interface SecurityOverview {
  admins: {
    total: number; active: number; inactive: number; super_admins: number; without_2fa: number;
    never_signed_in: number; dormant: number; old_password: number; without_role: number;
  };
  logins: { last_24h: number; last_7d: number; last_30d: number; distinct_ips_30d: number; failed_logged: boolean; recent: SecurityLogEntry[] };
  sensitive: { last_30d: number; by_action_30d: { action: string; total: number }[]; recent: SecurityLogEntry[] };
  policy: { password_max_age_days: number; dormant_after_days: number; access_token_hours: number };
  admin_list: SecurityAdminRow[];
}

// ── Operations: maps, incidents, service quality ────────────────────────
/** Booking verticals with home / car / roadside split out of "services". */
export type OpsVertical = "home" | "car" | "roadside" | "services" | "property" | "food" | "parcel" | "restaurant" | "salon";

/** Where a map marker or incident opens in the dashboard. */
export type OpsTarget =
  | { kind: "booking"; vertical: VerticalKey; id: number }
  | { kind: "food_order" | "parcel" | "driver" | "captain" | "provider" | "restaurant" | "salon" | "property" | "refund" | "ticket"; id: number };

export type LiveLayerKey = "food_order" | "food_driver" | "service_booking" | "captain" | "parcel" | "property_stay" | "reservation" | "salon_booking";

export interface LivePoint {
  key: string;
  layer: LiveLayerKey;
  vertical: OpsVertical;
  id: number;
  reference: string | null;
  status: string | null;
  lat: number;
  lng: number;
  title: Localized | string | null;
  subtitle: string | null;
  customer: { name: string | null; phone: string | null } | null;
  person: { role: "driver" | "provider" | "captain"; id: number; name: string | null; phone: string | null } | null;
  created_at: string | null;
  scheduled_for: string | null;
  due_at: string | null;
  overdue: boolean;
  /** Pickup / restaurant point for deliveries. */
  from: { lat: number; lng: number } | null;
  target: OpsTarget | null;
}

export interface MapBounds { south: number; north: number; west: number; east: number }

export interface LiveMap {
  generated_at: string;
  layers: { key: LiveLayerKey; on_map: number; total: number; truncated: boolean; offline?: number }[];
  points: LivePoint[];
  bounds: MapBounds | null;
}

export type CoverageGrid = "city" | "district";

export interface CoverageCell { key: string; lat: number; lng: number; total: number; by_vertical: Partial<Record<OpsVertical, number>> }

export interface SupplyPoint {
  kind: "provider_area" | "restaurant" | "property" | "salon";
  id: number; lat: number; lng: number; name: string | null; city: string | null; target: OpsTarget;
}

export interface CoverageMap {
  period: { key: ServiceModulePeriod; from: string | null; to: string };
  grid: CoverageGrid;
  verticals: { key: OpsVertical; bookings: number; located: number }[];
  cells: CoverageCell[];
  cells_total: number;
  supply: SupplyPoint[];
  cities: { city: string; providers: number; provider_areas: number; restaurants: number; listings: number; bookings: number }[];
  bounds: MapBounds | null;
}

export type IncidentType =
  | "emergency_alert" | "unaccepted_food_order" | "late_food_order" | "stale_service_booking"
  | "stale_property_booking" | "stale_reservation" | "stale_salon_booking" | "stuck_parcel" | "pending_refund" | "support_waiting";
export type IncidentSeverity = "critical" | "high" | "moderate";

export interface Incident {
  key: string;
  type: IncidentType;
  severity: IncidentSeverity;
  id: number;
  reference: string | null;
  vertical: OpsVertical | null;
  status: string | null;
  /** Restaurant / service / property name, alert type, refund reason or the customer's last message. */
  title: Localized | string | null;
  customer: { name: string | null; phone: string | null } | null;
  party: { role: "driver" | "provider" | "restaurant" | "agent"; id: number; name: string | null; phone?: string | null } | null;
  amount: number | null;
  currency: string;
  location: { lat: number; lng: number } | null;
  due_at: string | null;
  /** When the rule was first breached. */
  since: string | null;
  overdue_minutes: number;
  last_update_at: string | null;
  created_at: string | null;
  target: OpsTarget | null;
}

export interface IncidentSummary {
  generated_at: string;
  total: number;
  by_severity: Record<IncidentSeverity, number>;
  by_type: { type: IncidentType; count: number; critical: number; high: number; moderate: number; truncated: boolean }[];
  thresholds: Record<string, number>;
}

export interface IncidentPage extends Paginated<Incident> { summary: IncidentSummary }


export interface QualityProvider {
  id: number;
  name: string | null;
  role: string | null;
  verticals: VerticalKey[];
  rating: { average: number | null; count: number; low: number };
  bookings: number;
  closed: number;
  completed: number;
  cancelled: number;
  no_show: number;
  /** Cancelled + no-show over closed bookings. */
  cancellation_rate: number | null;
}

export interface ServiceQuality {
  period: { key: ServiceModulePeriod; from: string | null; to: string };
  thresholds: { min_reviews: number; min_bookings: number };
  ratings: {
    average: number | null;
    count: number;
    low: number;
    previous_average: number | null;
    previous_count: number | null;
    by_source: { source: ReviewSource; average: number | null; count: number; low: number; previous_average: number | null }[];
    bucket: "day" | "week" | "month";
    trend: { bucket: string; average: number; count: number; by_source: Partial<Record<ReviewSource, { average: number | null; count: number }>> }[];
  };
  verticals: {
    key: OpsVertical; bookings: number; open: number; completed: number; cancelled: number; no_show: number;
    completion_rate: number | null; cancellation_rate: number | null; no_show_rate: number | null;
    rating: { average: number | null; count: number };
  }[];
  categories: { id: number; name: Localized | null; vertical: OpsVertical; average: number | null; count: number; low: number }[];
  providers: { lowest_rated: QualityProvider[]; most_cancelled: QualityProvider[] };
}

// ── Compliance, workforce, support desk and feedback analytics (phase 7b) ──
export type ComplianceCheck = "national_id" | "identity_docs" | "company_docs" | "module_docs" | "no_expired_docs" | "rating" | "cancellations";

export interface ComplianceSummary {
  rules: { min_reviews: number; min_rating: number; min_bookings: number; max_cancel_rate: number; expiring_days: number; window_days: number };
  providers: {
    total: number;
    by_status: Partial<Record<ProviderStatus, number>>;
    average_score: number | null;
    bands: { full: number; partial: number; low: number };
    all_passed: number;
  };
  checks: { key: ComplianceCheck; applicable: number; failing: number }[];
  documents: {
    required_types: number;
    module_requirements: number;
    uploaded: number;
    by_status: Record<string, number>;
    expired: number;
    expiring_soon: number;
    module_applications: Record<string, number>;
  };
  drivers: {
    total: number;
    approval: Record<string, number>;
    documents: Record<string, number>;
    documents_expired: number;
    documents_expiring_soon: number;
  };
  expiring: {
    owner: "provider" | "driver"; owner_id: number; name: string | null; document: string; status: string;
    expires_at: string; days_left: number;
  }[];
  decisions: {
    id: number; action: string; provider: { id: number; name: string | null } | null; reason: string | null;
    admin: string | null; created_at: string | null;
  }[];
}

export interface ComplianceProvider {
  id: number;
  name: string;
  role: string | null;
  status: ProviderStatus;
  reject_reason: string | null;
  image_url: string | null;
  city: string | null;
  created_at: string | null;
  /** null = the check does not apply to this provider. */
  checks: Record<ComplianceCheck, boolean | null>;
  failing: ComplianceCheck[];
  score: number | null;
  documents: { uploaded: number; required: number; missing: number; expired: number };
  rating: { average: number | null; count: number };
  closed_bookings: number;
  cancellation_rate: number | null;
}

export type WorkforcePeriod = "7d" | "30d" | "90d" | "365d";
export type WorkforceRole = "company" | "freelance" | "handyman" | "provider" | "other";

export interface WorkforcePerformer {
  id: number; name: string; role: string | null; status: ProviderStatus; company_id: number | null; city: string | null;
  jobs: number; completed: number; cancelled: number; open: number; completion_rate: number | null;
  rating: { average: number | null; count: number };
}

export interface Workforce {
  period: { key: WorkforcePeriod; from: string; to: string };
  totals: { providers: number; active: number; by_status: Record<ProviderStatus, number>; new_in_period: number };
  roles: ({ role: WorkforceRole; total: number } & Record<ProviderStatus, number>)[];
  availability: {
    active: number; available_today: number; available_tomorrow: number; with_schedule: number;
    scheduled_today: number; scheduled_tomorrow: number; today: string;
    by_weekday: { day: string; providers: number }[];
  };
  utilization: {
    active: number; with_open_jobs: number; with_jobs_today: number; open_jobs: number; open_jobs_today: number;
    unassigned_open_jobs: number; by_role: { role: WorkforceRole; active: number; busy: number }[];
  };
  modules: { id: number; name: Localized; providers: number }[];
  bucket: "day" | "week" | "month";
  signups: ({ bucket: string; drivers: number } & Record<WorkforceRole, number>)[];
  performers: {
    jobs_in_period: number; completed_in_period: number; active_with_jobs: number; jobs_per_active_provider: number | null;
    top: WorkforcePerformer[]; lowest_completion: WorkforcePerformer[]; idle_count: number; idle: WorkforcePerformer[];
  };
}

export type SupportPeriod = "7d" | "30d" | "90d" | "365d";

export interface SupportAnalytics {
  period: { key: SupportPeriod; from: string; to: string };
  bucket: "day" | "week" | "month";
  totals: {
    tickets_opened: number; tickets_active: number; customer_messages: number; agent_replies: number;
    closes: number; reopens: number; reopen_rate: number | null; chats_started: number; chat_messages: number;
  };
  volume: { bucket: string; tickets: number; customer_messages: number; agent_replies: number; chats: number; chat_messages: number }[];
  first_response: {
    tickets: number; answered: number; unanswered: number; median_minutes: number | null; p90_minutes: number | null;
    distribution: { key: "under_15m" | "under_1h" | "under_4h" | "under_24h" | "over_24h"; count: number }[];
  };
  agents: {
    id: number; name: string; active: boolean; replies: number; tickets_replied: number; closed: number; reopened: number;
    assigned: number; open_tickets: number; last_login_at: string | null;
  }[];
  customers: { id: number; name: string | null; messages: number; tickets: number; last_at: string | null }[];
}

export type FeedbackReason = "delay" | "no_show" | "behaviour" | "quality" | "wrong_order" | "cleanliness" | "price";

export interface FeedbackInsights {
  period: { key: ServiceModulePeriod; from: string | null; to: string };
  ratings: {
    average: number | null; count: number; low: number; commented: number;
    previous_average: number | null; previous_count: number | null; previous_low: number | null;
  };
  replies: { sources: ReviewSource[]; reviews: number; replied: number };
  distribution: { stars: number; count: number; by_source: Record<ReviewSource, number> }[];
  sources: { source: ReviewSource; average: number | null; count: number; low: number; commented: number; previous_average: number | null }[];
  bucket: "day" | "week" | "month";
  trend: { bucket: string; average: number; count: number; low: number; by_source: Partial<Record<ReviewSource, { average: number | null; count: number }>> }[];
  services_by_module: { module_id: number | null; name: Localized | null; average: number | null; count: number; low: number }[];
  reasons: {
    scanned: number; with_comment: number; no_comment: number; unmatched: number;
    groups: { key: FeedbackReason; count: number; keywords: string[] }[];
  };
  providers: {
    id: number; name: string | null; sources: ReviewSource[]; average: number | null; count: number; low: number;
    low_share: number | null; last_low_at: string | null;
  }[];
}

// ── HR: ZeTime's own staff (backend docs/HRM.md) ────────────────────────
export type LeaveTypeCode = "annual" | "casual" | "sick" | "maternity" | "paternity" | "unpaid";
export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";
export type EmployeeStatus = "active" | "on_leave" | "left";
export type ContractType = "permanent" | "fixed_term" | "part_time";

export interface HrPerson { id: number; employee_number: string; name_en: string; name_ar: string; has_left: boolean }

export interface HrEmployee {
  id: number; employee_number: string; name_en: string; name_ar: string; job_title: string;
  phone: string | null; email: string | null;
  department: { id: number; name_en: string; name_ar: string } | null;
  manager: HrPerson | null;
  start_date: string; contract_type: ContractType; contract_end_date: string | null;
  annual_days_override: number | null;
  status: EmployeeStatus; left_on: string | null; left_reason: string | null;
  sign_in: { state: "none" | "link_sent" | "link_expired" | "ready"; link_expires_at: string | null; last_login_at: string | null };
  /** The same person's dashboard login, if HR linked one. */
  admin: { id: number; name: string; email: string; active: boolean } | null;
  is_self: boolean;
}

export interface HrEmployeeDetail extends HrEmployee {
  /** Company equipment they still have. */
  equipment: { id: number; tag: string; name: string }[]; reports: HrPerson[] }

export interface HrEmployeeInput {
  employee_number: string; name_en: string; name_ar: string; job_title: string; department_id: number | null; manager_id: number | null;
  phone: string | null; email: string | null; start_date: string; contract_type: ContractType; contract_end_date: string | null;
  annual_days_override: number | null;
}

export interface HrDepartment { id: number; name_en: string; name_ar: string; manager: HrPerson | null; headcount: number }

export interface HrStats { employees: number; on_leave_today: number; left: number; departments: number; pending: number; pending_to_decide: number }

/** null = no limit. Casual days are inside annual, so annual lists them apart. */
export interface LeaveBalanceRow {
  type: LeaveTypeCode; entitlement: number | null; adjustments: number; used: number; pending: number;
  casual_used: number; casual_pending: number; remaining: number | null; available: number | null;
}

export interface LeaveBalance { year: number; types: LeaveBalanceRow[]; next_change: { date: string; days: number } | null }

export interface HrBalance extends LeaveBalance {
  adjustments: { id: number; type: LeaveTypeCode; days: number; reason: string; admin: string | null; created_at: string }[];
}

export interface HrLeave {
  id: number; employee: HrPerson; type: LeaveTypeCode; start_date: string; end_date: string; days: number; status: LeaveStatus;
  note: string | null; override_reason: string | null; recorded_by: string | null;
  decided_by: string | null; decided_at: string | null; reject_reason: string | null;
  cancelled_by: string | null; cancelled_at: string | null; cancel_reason: string | null; created_at: string;
  /** The signed-in admin's own leave: another admin has to decide it. */
  is_own: boolean;
}

export interface LeavePreview {
  days: number; over_balance: boolean; overlaps: boolean;
  years: { year: number; days: number; remaining: number | null; available: number | null }[];
}

export interface LeaveInput { type: LeaveTypeCode; start_date: string; end_date: string; note?: string }

export interface HrHoliday { id: number; date: string; name_en: string; name_ar: string }

export interface HrSettings {
  annual_first_year: number; annual_after_one_year: number; annual_after_ten_years: number;
  /** 0 = Sunday ... 6 = Saturday */
  weekly_days_off: number[];
  leave_types: { code: LeaveTypeCode; days_per_year: number | null }[];
  confirmed_at: string | null; confirmed_by: string | null;
  holidays: HrHoliday[];
}

export interface HrSettingsInput {
  annual_first_year: number; annual_after_one_year: number; annual_after_ten_years: number; weekly_days_off: number[];
  leave_types: Partial<Record<LeaveTypeCode, number | null>>;
}

// ── ERP (docs/ERP.md in the backend) ────────────────────────────────────
export type ExpenseCategory = "software" | "telecom" | "marketing" | "rent" | "equipment" | "professional" | "travel" | "other";
export type ExpenseStatus = "draft" | "approved" | "paid" | "cancelled";
export type ExpenseFilterStatus = ExpenseStatus | "unpaid" | "overdue" | "to_approve";

export interface ErpSupplierRef { id: number; name: string; tax_number: string | null; archived: boolean }
export interface DepartmentRef { id: number; name_en: string; name_ar: string }
export interface ExpenseFile { id: number; name: string; mime: string; size: number }

export interface ErpExpense {
  id: number;
  reference: string;
  category: ExpenseCategory;
  description: string;
  supplier: ErpSupplierRef | null;
  department: DepartmentRef | null;
  amount: number;
  vat_amount: number | null;
  tax_withheld: number | null;
  /** amount without the withheld tax: what leaves the account. */
  payable: number;
  original_amount: number | null;
  original_currency: string | null;
  invoice_number: string | null;
  bill_date: string;
  due_date: string | null;
  status: ExpenseStatus;
  /** Sent back when approving and paying, so a changed draft is refused. */
  version: number;
  needs_approval: boolean;
  overdue: boolean;
  is_own: boolean;
  created_by: AdminRef | null;
  created_at: string;
  approved_by: AdminRef | null;
  approved_at: string | null;
  payment: { account: TreasuryAccountRef; date: string; reference: string | null; entry_id: number; by: AdminRef | null } | null;
  cancelled_by: AdminRef | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  files: ExpenseFile[];
}

/** Amounts are decimal strings, so no cents are lost on the way. */
export interface ErpExpenseInput {
  category: ExpenseCategory; description: string; supplier_id: number | null; department_id: number | null;
  amount: string; vat_amount: string | null; tax_withheld: string | null; original_amount: string | null; original_currency: string | null;
  invoice_number: string | null; bill_date: string; due_date: string | null;
}

export interface ErpStats { to_approve: number; overdue: number; renewals: number }

export interface ErpOptions {
  today: string;
  /** null = every expense needs approval. */
  approval_limit: number | null;
  suppliers: ErpSupplierRef[];
  departments: DepartmentRef[];
  /** Empty without the permission to use them. */
  employees: HrPerson[];
  accounts: TreasuryAccountRef[];
}

export interface ErpSummary {
  year: number;
  total: number;
  months: { month: number; paid: number; unpaid: number }[];
  by_category: { category: ExpenseCategory; total: number }[];
  by_department: { department: DepartmentRef | null; total: number }[];
  owed: { count: number; amount: number };
  overdue: { count: number; amount: number };
}

export interface ErpSupplierInput {
  name: string; contact_name: string | null; phone: string | null; email: string | null;
  tax_number: string | null; renewal_date: string | null; note: string | null;
}
export interface ErpSupplier extends ErpSupplierInput { id: number; archived_at: string | null; billed_this_year: number; owed: number }

export type EquipmentType = "computer" | "phone" | "network" | "furniture" | "vehicle" | "other";
export type EquipmentStatus = "in_use" | "in_storage" | "repair" | "disposed";

export interface Equipment {
  id: number;
  tag: string;
  name: string;
  type: EquipmentType;
  serial_number: string | null;
  purchase_date: string | null;
  cost: number | null;
  expense: { id: number; reference: string } | null;
  note: string | null;
  status: EquipmentStatus;
  employee: HrPerson | null;
  place: string | null;
}
export interface EquipmentMove { id: number; status: EquipmentStatus; employee: HrPerson | null; place: string | null; note: string | null; admin: string | null; created_at: string }
export interface EquipmentDetail extends Equipment { moves: EquipmentMove[] }
export interface EquipmentPage extends Paginated<Equipment> {
  meta: Paginated<Equipment>["meta"] & { counts: Record<EquipmentStatus | "held_by_left", number> };
}
export interface EquipmentPlace { status: EquipmentStatus; employee_id: number | null; place: string | null }
export interface EquipmentInput extends Partial<EquipmentPlace> {
  tag: string; name: string; type: EquipmentType; serial_number: string | null; purchase_date: string | null;
  cost: string | null; expense_reference: string | null; note: string | null;
}

// ── Catalogue & marketing ───────────────────────────────────────────────
export type ModuleColour = "primary_color" | "secondary_color" | "primary_two" | "secondary_two" | "dominant_color";

export interface CatalogueModule extends AppModule, Record<ModuleColour, string | null> {
  image_url: string | null;
  services_count: number;
  categories_count: number;
}

export interface Category {
  id: number;
  module_id: number;
  parent_id: number | null;
  title_en: string | null;
  title_ar: string | null;
  description_en: string | null;
  description_ar: string | null;
  image_url: string | null;
  is_hidden: boolean;
  services_count: number;
}

type CatalogueRef = { id: number; en: string | null; ar: string | null };

export interface CatalogueService {
  id: number;
  title: Localized | string | null;
  image_url: string | null;
  price: number;
  sale_price: number | null;
  inspection_price: number | null;
  status: "live" | "off" | "removed";
  module: CatalogueRef;
  category: CatalogueRef;
  provider: { id: number; name: string | null };
  created_at: string | null;
}

export interface CatalogueServiceDetail extends CatalogueService {
  title_text: Localized;
  short_description: Localized;
  long_description: Localized;
  bookings_count: number;
}

export interface CatalogueServicePage extends Paginated<CatalogueService> {
  meta: Paginated<CatalogueService>["meta"] & { counts: Record<CatalogueService["status"], number> };
}

export interface Plan {
  id: number;
  name: Localized;
  description: Localized;
  price: number;
  package_type: "individual" | "company";
  type: "prepaid" | "postpaid";
  duration_months: number;
  points: number;
  branches_limit: number | null;
  staff_limit: number | null;
  features: Localized[];
  /** Empty: every module. */
  module_ids: number[];
  available_from: string | null;
  status: "active" | "scheduled" | "inactive";
  created_at: string | null;
  subscriptions_count: number;
  active_subscriptions_count: number;
}

export interface PlanModule extends AppModule { image_url: string | null }

export type SubscriptionState = "active" | "ended" | "stopped" | "unpaid";
export type SubscriptionFilter = SubscriptionState | "ending";

export interface ProviderSubscription {
  id: number;
  provider: { id: number; name: string | null; phone: string | null; role: string | null } | null;
  plan: { id: number; name: Localized | string | null } | null;
  state: SubscriptionState;
  /** The provider's next subscription, when they bought one afterwards. */
  next_id: number | null;
  payment_status: string;
  payment_source: "card" | "free" | "unverified" | null;
  transaction_id: string | null;
  start_date: string | null;
  end_date: string | null;
  days_left: number | null;
  fee: number | null;
  points: number | null;
  used_points: number;
  carried_points: number;
  carried_until: string | null;
  created_at: string | null;
}

export interface ProviderSubscriptionDetail extends ProviderSubscription {
  tax: number | null;
  invoice_url: string | null;
  payments: { id: number; date: string | null; amount: number | null; status: string }[];
  others: ProviderSubscription[];
  changes: { id: number; action: string; admin: string | null; at: string | null; reason?: string; from?: string; to?: string }[];
}

export interface ProviderSubscriptionPage extends Paginated<ProviderSubscription> {
  meta: Paginated<ProviderSubscription>["meta"] & {
    counts: Record<SubscriptionFilter | "all", number>;
    stats: { active: number; ending_soon: number; new_this_month: number; fees_this_month: number | null; card_fees_this_month: number | null };
    ending_soon_days: number;
  };
}

export interface Coupon {
  id: number;
  code: string;
  discount_amount: number;
  module_id: number | null;
  module_name: string | null;
  is_active: boolean;
  uses: number;
  last_used_at: string | null;
  created_at: string | null;
}

export interface PushCampaign {
  id: number;
  title: string;
  body: string;
  status: "draft" | "queued" | "sending" | "sent" | "cancelled" | "failed";
  recipients: number | null;
  delivered: number;
  failed: number;
  error: string | null;
  can_send: boolean;
  created_by: string | null;
  sent_by: string | null;
  created_at: string | null;
  started_at: string | null;
  finished_at: string | null;
}

export interface PushCampaignPage extends Paginated<PushCampaign> {
  meta: Paginated<PushCampaign>["meta"] & { reach: number; ready: boolean };
}
