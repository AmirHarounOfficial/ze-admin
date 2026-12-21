// One function per admin API endpoint.
import { api } from "./client";
import type {
  AdminProfile, BookingDetail, BookingRow, BookingStats, FinanceReportPoint, FinanceSettings, FinanceSummary, LedgerBooking,
  MarketerWithdrawal, MarketerWithdrawalStatus, PaymentRow, PaymentSource, PayoutStats, PayoutStatus, ProviderPayout,
  RefundRow, RefundStatus, StatusGroup, VerticalKey, CustomerDetail, CustomerSummary, LoginResult, OverviewSummary, Paginated,
  ProviderDetail, ProviderDocument, ProviderStats, ProviderStatus, ProviderSummary, TrendPoint, WalletTransaction,
} from "./types";

type Data<T> = { data: T };

export const authApi = {
  login: (email: string, password: string) =>
    api<Data<LoginResult>>("/auth/login", { method: "POST", body: { email, password }, anonymous: true }).then(r => r.data),
  verifyTwoFactor: (challenge_token: string, code: string) =>
    api<Data<LoginResult>>("/auth/two-factor/verify", { method: "POST", body: { challenge_token, code }, anonymous: true }).then(r => r.data),
  me: () => api<Data<AdminProfile>>("/auth/me").then(r => r.data),
  logout: () => api<Data<{ logged_out: boolean }>>("/auth/logout", { method: "POST" }),
  setupTwoFactor: () => api<Data<{ secret: string; otpauth_url: string }>>("/auth/two-factor/setup", { method: "POST" }).then(r => r.data),
  enableTwoFactor: (code: string) => api<Data<AdminProfile>>("/auth/two-factor/enable", { method: "POST", body: { code } }).then(r => r.data),
  disableTwoFactor: (code: string) => api<Data<AdminProfile>>("/auth/two-factor/disable", { method: "POST", body: { code } }).then(r => r.data),
};

export type OverviewPeriod = "7d" | "30d" | "90d" | "365d";

export const overviewApi = {
  summary: (period: OverviewPeriod) => api<Data<OverviewSummary>>("/overview/summary", { query: { period } }).then(r => r.data),
  trend: (months = 12) => api<Data<TrendPoint[]>>("/overview/trend", { query: { months } }).then(r => r.data),
  recentBookings: (limit = 10) => api<Data<BookingRow[]>>("/overview/recent-bookings", { query: { limit } }).then(r => r.data),
};

export interface CustomerListParams {
  search?: string;
  sort?: "newest" | "oldest" | "name";
  page?: number;
  per_page?: number;
}

export const customersApi = {
  list: (params: CustomerListParams) => api<Paginated<CustomerSummary>>("/customers", { query: { ...params } }),
  get: (id: number | string) => api<Data<CustomerDetail>>(`/customers/${id}`).then(r => r.data),
  walletTransactions: (id: number | string, page = 1) =>
    api<Paginated<WalletTransaction>>(`/customers/${id}/wallet-transactions`, { query: { page } }),
  adjustWallet: (id: number | string, body: { type: "credit" | "debit"; amount: number; reason: string }) =>
    api<Data<{ balance: number; currency: string; transaction: WalletTransaction }>>(`/customers/${id}/wallet/adjust`, { method: "POST", body })
      .then(r => r.data),
};

export interface ProviderListParams {
  status?: ProviderStatus;
  module_id?: number;
  role?: string;
  search?: string;
  sort?: "newest" | "oldest" | "name";
  page?: number;
  per_page?: number;
}

export type ProviderAction = "approve" | "reject" | "suspend" | "reactivate";

export const providersApi = {
  list: (params: ProviderListParams) => api<Paginated<ProviderSummary>>("/providers", { query: { ...params } }),
  stats: () => api<Data<ProviderStats>>("/providers/stats").then(r => r.data),
  get: (id: number | string) => api<Data<ProviderDetail>>(`/providers/${id}`).then(r => r.data),
  changeStatus: (id: number | string, action: ProviderAction, reason?: string) =>
    api<Data<ProviderSummary>>(`/providers/${id}/${action}`, { method: "POST", body: reason ? { reason } : {} }).then(r => r.data),
  reviewDocument: (id: number | string, documentId: number, decision: "approve" | "reject", reason?: string) =>
    api<Data<ProviderDocument[]>>(`/providers/${id}/documents/${documentId}/${decision}`, {
      method: "POST", body: reason ? { reason } : {},
    }).then(r => r.data),
};

// ── Bookings ────────────────────────────────────────────────────────────
export type BookingsPeriod = "today" | "7d" | "30d" | "90d";

export interface BookingListParams {
  vertical?: VerticalKey;
  status_group?: StatusGroup;
  status?: string;
  search?: string;
  from?: string;
  to?: string;
  customer_id?: number;
  provider_id?: number;
  sort?: "newest" | "oldest";
  page?: number;
  per_page?: number;
}

export const bookingsApi = {
  list: (params: BookingListParams) => api<Paginated<LedgerBooking>>("/bookings", { query: { ...params } }),
  stats: (period: BookingsPeriod) => api<Data<BookingStats>>("/bookings/stats", { query: { period } }).then(r => r.data),
  get: (vertical: VerticalKey, id: number | string) => api<Data<BookingDetail>>(`/bookings/${vertical}/${id}`).then(r => r.data),
};

// ── Finance ─────────────────────────────────────────────────────────────
export interface PaymentListParams {
  source?: PaymentSource;
  status?: string;
  method?: string;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  per_page?: number;
}

export const financeApi = {
  summary: (period: OverviewPeriod) => api<Data<FinanceSummary>>("/finance/summary", { query: { period } }).then(r => r.data),
  report: (months = 12) => api<Data<FinanceReportPoint[]>>("/finance/report", { query: { months } }).then(r => r.data),
  transactions: (params: PaymentListParams) => api<Paginated<PaymentRow>>("/finance/transactions", { query: { ...params } }),
  refunds: (params: { status?: RefundStatus; search?: string; page?: number; per_page?: number }) =>
    api<Paginated<RefundRow>>("/finance/refunds", { query: { ...params } }),
  decideRefund: (id: number, decision: "approve" | "reject", note?: string) =>
    api<Data<RefundRow>>(`/finance/refunds/${id}/${decision}`, { method: "POST", body: note ? { note } : {} }).then(r => r.data),
  payouts: (params: { status?: PayoutStatus; method?: string; search?: string; page?: number; per_page?: number }) =>
    api<Paginated<ProviderPayout>>("/finance/payouts", { query: { ...params } }),
  payoutStats: () => api<Data<PayoutStats>>("/finance/payouts/stats").then(r => r.data),
  decidePayout: (id: number, decision: "complete" | "reject", body: { reason?: string; reference?: string }) =>
    api<Data<ProviderPayout>>(`/finance/payouts/${id}/${decision}`, { method: "POST", body }).then(r => r.data),
  marketerWithdrawals: (params: { status?: MarketerWithdrawalStatus; search?: string; page?: number; per_page?: number }) =>
    api<Paginated<MarketerWithdrawal>>("/finance/marketer-withdrawals", { query: { ...params } }),
  decideMarketerWithdrawal: (id: number, decision: "approve" | "reject", body: { reason?: string; reference?: string }) =>
    api<Data<MarketerWithdrawal>>(`/finance/marketer-withdrawals/${id}/${decision}`, { method: "POST", body }).then(r => r.data),
  settings: () => api<Data<FinanceSettings>>("/finance/settings").then(r => r.data),
  updateSettings: (body: Omit<FinanceSettings, "currency">) =>
    api<Data<FinanceSettings>>("/finance/settings", { method: "PUT", body }).then(r => r.data),
};
