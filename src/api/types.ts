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
  | "dashboard.providers.manage";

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
