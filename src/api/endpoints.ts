// One function per admin API endpoint.
import { api, apiBlob } from "./client";
import type {
  AdminProfile, BookingDetail, BookingRow, BookingStats, BookingStatusChangeResult, BookingTransitions, FinanceReportPoint, FinanceSettings, FinanceSummary, LedgerBooking,
  MarketerWithdrawal, MarketerWithdrawalStatus, PaymentRow, PaymentSource, PayoutStats, PayoutStatus, ProviderPayout,
  RefundRow, RefundStatus, StatusGroup, VerticalKey, AppModule, Banner, ChatMessage, CustomerChat, Review, ReviewSource,
  ReviewStats, SupportStats, SupportTicket, TicketDetail, TicketStatus, TranslationEntry, TranslationPage, CustomerDetail, CustomerSummary, LoginResult, OverviewSummary, Paginated,
  ProviderDetail, ProviderDocument, ProviderStats, ProviderStatus, ProviderSummary, TrendPoint, WalletTransaction,
  HandymanDetail, HandymanStats, HandymanSummary, ServiceBooking, ServiceModuleKey, ServiceModulePeriod, ServiceModuleStats,
  FoodDeliveryStats, FoodDriver, FoodDriverStatus, FoodOrder, FoodOrderStatus, FoodOrderTracking, Reservation, SalonBooking, SalonBookingStatus, SalonCategory, SalonDetail, SalonOffer, SalonService, SalonStats, SalonStatus, SalonStylist, SalonSummary, SalonType, ReservationStatus,
  RestaurantDetail, RestaurantStats, RestaurantStatus, RestaurantSummary,
  ParcelStats, ParcelBooking, ParcelBookingDetail, ParcelStatus, PropertyStats, PropertySummary, PropertyDetail, PropertyBooking,
  PropertyBookingStatus, PropertyListingStatus, OccupancyPeriod, RoadsideCaptain, RoadsideCaptainDetail, RoadsideCaptainStats,
  DeliveryDriverStats, DeliveryDriverDetail,
  AccessAdmin, AccessOverview, AccessRole, AuditEntry, AuditEntryDetail, AuditListParams, AuditMeta, GeneralSettingsInput,
  IntegrationsOverview, SecurityOverview, SystemSettings,
  CoverageGrid, CoverageMap, IncidentPage, IncidentSeverity, IncidentType, LiveMap, ServiceQuality,
  ComplianceCheck, ComplianceProvider, ComplianceSummary, FeedbackInsights, SupportAnalytics, SupportPeriod, Workforce, WorkforcePeriod,
  PayoutType, TreasuryAccount, TreasuryAccountRef, TreasuryAccountType, TreasuryBatch, TreasuryBatchDetail, TreasuryBatchStatus,
  TreasuryCategory, TreasuryCheck, TreasuryEntry, TreasuryEntryPage, TreasuryManualCategory, TreasuryOverview, TreasuryPayout,
  AdminActivityPage, AffiliateProgram, MarketerDetail, MarketerStats, MarketerStatus, MarketerSubscriberRow, MarketerSummary, MarketerType,
  HrBalance, HrDepartment, HrEmployeeDetail, HrEmployee, HrEmployeeInput, HrHoliday, HrLeave, HrSettings, HrSettingsInput, HrStats,
  LeaveInput, LeavePreview, LeaveStatus, LeaveTypeCode,
  EquipmentDetail, EquipmentInput, EquipmentPage, EquipmentPlace, EquipmentStatus, EquipmentType, ErpExpense, ErpExpenseInput, ErpOptions, ErpStats, ErpSummary, ErpSupplier, ErpSupplierInput,
  ExpenseCategory, ExpenseFilterStatus,
  TablePosition, CatalogueModule, CatalogueService, CatalogueServiceDetail, CatalogueServicePage, Category, Coupon, ModuleColour, Plan, PlanModule, ProviderSubscriptionDetail, ProviderSubscriptionPage, SubscriptionFilter, PushCampaign, PushCampaignPage,
} from "./types";

type Data<T> = { data: T };

/** A code from the authenticator app, or one of the saved recovery codes. */
export type TwoFactorProof = { code: string } | { recovery_code: string };

export const authApi = {
  login: (email: string, password: string) =>
    api<Data<LoginResult>>("/auth/login", { method: "POST", body: { email, password }, anonymous: true }).then(r => r.data),
  verifyTwoFactor: (challenge_token: string, proof: TwoFactorProof) =>
    api<Data<LoginResult>>("/auth/two-factor/verify", { method: "POST", body: { challenge_token, ...proof }, anonymous: true }).then(r => r.data),
  me: () => api<Data<AdminProfile>>("/auth/me").then(r => r.data),
  logout: () => api<Data<{ logged_out: boolean }>>("/auth/logout", { method: "POST" }),
  setupTwoFactor: () => api<Data<{ secret: string; otpauth_url: string }>>("/auth/two-factor/setup", { method: "POST" }).then(r => r.data),
  /** The recovery codes are shown once and can't be read again. */
  enableTwoFactor: (code: string) =>
    api<Data<{ admin: AdminProfile; recovery_codes: string[] }>>("/auth/two-factor/enable", { method: "POST", body: { code } }).then(r => r.data),
  disableTwoFactor: (proof: TwoFactorProof) => api<Data<AdminProfile>>("/auth/two-factor/disable", { method: "POST", body: proof }).then(r => r.data),
  /** Replaces every earlier recovery code. */
  newRecoveryCodes: (code: string) =>
    api<Data<{ admin: AdminProfile; recovery_codes: string[] }>>("/auth/two-factor/recovery-codes", { method: "POST", body: { code } }).then(r => r.data),
  updateProfile: (body: { name: string }) => api<Data<AdminProfile>>("/auth/me", { method: "PUT", body }).then(r => r.data),
  /** Returns a fresh token for this session; every other session is signed out. */
  changePassword: (body: { current_password: string; password: string; password_confirmation: string }) =>
    api<Data<{ access_token: string; expires_in: number; admin: AdminProfile }>>("/auth/password", { method: "POST", body }).then(r => r.data),
  activity: (params: { action?: string; page?: number; per_page?: number }) =>
    api<AdminActivityPage>("/auth/activity", { query: { ...params } }),
};

export interface MarketerListParams {
  status?: MarketerStatus;
  type?: MarketerType;
  search?: string;
  sort?: "newest" | "oldest" | "subscribers" | "earned" | "available";
  page?: number;
  per_page?: number;
}

export const marketersApi = {
  stats: () => api<Data<MarketerStats>>("/marketers/stats").then(r => r.data),
  list: (params: MarketerListParams) => api<Paginated<MarketerSummary>>("/marketers", { query: { ...params } }),
  get: (id: number | string) => api<Data<MarketerDetail>>(`/marketers/${id}`).then(r => r.data),
  subscribers: (id: number | string, page = 1) =>
    api<Paginated<MarketerSubscriberRow>>(`/marketers/${id}/subscribers`, { query: { page, per_page: 20 } }),
  program: () => api<Data<AffiliateProgram>>("/marketers/program").then(r => r.data),
};

export type OverviewPeriod = "7d" | "30d" | "90d" | "365d";

export const overviewApi = {
  summary: (period: OverviewPeriod) => api<Data<OverviewSummary>>("/overview/summary", { query: { period } }).then(r => r.data),
  trend: (months = 12) => api<Data<TrendPoint[]>>("/overview/trend", { query: { months } }).then(r => r.data),
  recentBookings: (limit = 10) => api<Data<BookingRow[]>>("/overview/recent-bookings", { query: { limit } }).then(r => r.data),
};

export interface CustomerListParams {
  search?: string;
  status?: "active" | "suspended";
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
  setSuspended: (id: number | string, suspended: boolean, reason: string) =>
    api<Data<{ suspended_at: string | null }>>(`/customers/${id}/${suspended ? "suspend" : "reactivate"}`, { method: "POST", body: { reason } }),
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

export interface ComplianceListParams {
  status?: ProviderStatus;
  role?: string;
  failing?: ComplianceCheck | "any";
  search?: string;
  sort?: "score" | "newest";
  page?: number;
  per_page?: number;
}

export const providersApi = {
  list: (params: ProviderListParams) => api<Paginated<ProviderSummary>>("/providers", { query: { ...params } }),
  stats: () => api<Data<ProviderStats>>("/providers/stats").then(r => r.data),
  compliance: () => api<Data<ComplianceSummary>>("/providers/compliance").then(r => r.data),
  complianceProviders: (params: ComplianceListParams) =>
    api<Paginated<ComplianceProvider>>("/providers/compliance/providers", { query: { ...params } }),
  workforce: (period: WorkforcePeriod) => api<Data<Workforce>>("/providers/workforce", { query: { period } }).then(r => r.data),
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
  transitions: (vertical: VerticalKey, id: number | string) =>
    api<Data<BookingTransitions>>(`/bookings/${vertical}/${id}/transitions`).then(r => r.data),
  /** expected_status: the status the admin saw ("" for a blank one); 409 if it changed meanwhile. */
  changeStatus: (vertical: VerticalKey, id: number | string, body: { to: string; reason: string; expected_status: string }) =>
    api<Data<BookingStatusChangeResult>>(`/bookings/${vertical}/${id}/status`, { method: "POST", body }).then(r => r.data),
  quality: (period: ServiceModulePeriod) => api<Data<ServiceQuality>>("/bookings/quality", { query: { period } }).then(r => r.data),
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
  decidePayout: (id: number, decision: "complete" | "reject", body: { reason?: string; reference?: string; account_id?: number }) =>
    api<Data<ProviderPayout>>(`/finance/payouts/${id}/${decision}`, { method: "POST", body }).then(r => r.data),
  marketerWithdrawals: (params: { status?: MarketerWithdrawalStatus; marketer_id?: number; search?: string; page?: number; per_page?: number }) =>
    api<Paginated<MarketerWithdrawal>>("/finance/marketer-withdrawals", { query: { ...params } }),
  decideMarketerWithdrawal: (id: number, decision: "approve" | "reject", body: { reason?: string; reference?: string; account_id?: number }) =>
    api<Data<MarketerWithdrawal>>(`/finance/marketer-withdrawals/${id}/${decision}`, { method: "POST", body }).then(r => r.data),
  /** Open treasury accounts, to name the one that paid a payout. */
  payoutAccounts: () => api<Data<TreasuryAccountRef[]>>("/finance/payout-accounts").then(r => r.data),
  settings: () => api<Data<FinanceSettings>>("/finance/settings").then(r => r.data),
  updateSettings: (body: Omit<FinanceSettings, "currency">) =>
    api<Data<FinanceSettings>>("/finance/settings", { method: "PUT", body }).then(r => r.data),
};

// ── Treasury ────────────────────────────────────────────────────────────
// Amounts are sent as decimal strings so nothing is rounded on the way.
export interface TreasuryEntryFilters {
  account_id?: number;
  direction?: "in" | "out";
  category?: TreasuryCategory;
  from?: string;
  to?: string;
  search?: string;
}
export interface TreasuryMovement { amount: string; entry_date: string; reference?: string; note?: string }
export interface TreasuryBatchInput { account_id: number; items: { type: PayoutType; id: number }[]; note?: string }

export const treasuryApi = {
  overview: () => api<Data<TreasuryOverview>>("/treasury/overview").then(r => r.data),
  createAccount: (body: { name: string; type: TreasuryAccountType; last4?: string; opening_balance: string; opening_date: string }) =>
    api<Data<TreasuryAccount>>("/treasury/accounts", { method: "POST", body }).then(r => r.data),
  closeAccount: (id: number) => api<Data<TreasuryAccount>>(`/treasury/accounts/${id}/close`, { method: "POST" }).then(r => r.data),
  entries: (params: TreasuryEntryFilters & { page?: number; per_page?: number }) =>
    api<TreasuryEntryPage>("/treasury/entries", { query: { ...params } }),
  exportEntries: (params: TreasuryEntryFilters) =>
    api<Data<TreasuryEntry[]>>("/treasury/entries/export", { query: { ...params } }).then(r => r.data),
  createEntry: (body: TreasuryMovement & { account_id: number; direction: "in" | "out"; category: TreasuryManualCategory }) =>
    api<Data<TreasuryEntry>>("/treasury/entries", { method: "POST", body }).then(r => r.data),
  transfer: (body: TreasuryMovement & { from_account_id: number; to_account_id: number }) =>
    api<Data<TreasuryEntry[]>>("/treasury/transfers", { method: "POST", body }).then(r => r.data),
  reverseEntry: (id: number, reason: string) =>
    api<Data<TreasuryEntry[]>>(`/treasury/entries/${id}/reverse`, { method: "POST", body: { reason } }).then(r => r.data),
  checks: (params: { account_id?: number; page?: number }) => api<Paginated<TreasuryCheck>>("/treasury/reconciliations", { query: { ...params } }),
  createCheck: (body: { account_id: number; statement_date: string; statement_balance: string; note?: string }) =>
    api<Data<TreasuryCheck>>("/treasury/reconciliations", { method: "POST", body }).then(r => r.data),
  batches: (params: { status?: TreasuryBatchStatus; page?: number }) => api<Paginated<TreasuryBatch>>("/treasury/batches", { query: { ...params } }),
  batch: (id: number) => api<Data<TreasuryBatchDetail>>(`/treasury/batches/${id}`).then(r => r.data),
  saveBatch: (id: number | null, body: TreasuryBatchInput) =>
    api<Data<TreasuryBatchDetail>>(id ? `/treasury/batches/${id}` : "/treasury/batches", { method: id ? "PUT" : "POST", body }).then(r => r.data),
  approveBatch: (id: number, version: number) =>
    api<Data<TreasuryBatchDetail>>(`/treasury/batches/${id}/approve`, { method: "POST", body: { version } }).then(r => r.data),
  payBatch: (id: number, bank_reference: string) =>
    api<Data<TreasuryBatchDetail>>(`/treasury/batches/${id}/pay`, { method: "POST", body: { bank_reference } }).then(r => r.data),
  cancelBatch: (id: number, reason: string) =>
    api<Data<TreasuryBatchDetail>>(`/treasury/batches/${id}/cancel`, { method: "POST", body: { reason } }).then(r => r.data),
  payouts: (params: { type: PayoutType; state?: "available" | "on_hold" | "in_batch"; search?: string; page?: number; per_page?: number }) =>
    api<Paginated<TreasuryPayout>>("/treasury/payouts", { query: { ...params } }),
  hold: (payout_type: PayoutType, payout_id: number, reason: string) =>
    api<Data<{ id: number }>>("/treasury/holds", { method: "POST", body: { payout_type, payout_id, reason } }).then(r => r.data),
  release: (holdId: number) => api<Data<{ id: number }>>(`/treasury/holds/${holdId}/release`, { method: "POST" }).then(r => r.data),
};

// ── Support ─────────────────────────────────────────────────────────────
export interface TicketListParams {
  status?: TicketStatus | "open";
  assigned?: "me" | "unassigned" | "any";
  search?: string;
  page?: number;
  per_page?: number;
}

export const supportApi = {
  stats: () => api<Data<SupportStats>>("/support/stats").then(r => r.data),
  analytics: (period: SupportPeriod) => api<Data<SupportAnalytics>>("/support/analytics", { query: { period } }).then(r => r.data),
  tickets: (params: TicketListParams) => api<Paginated<SupportTicket>>("/support/tickets", { query: { ...params } }),
  ticket: (id: number | string) => api<Data<TicketDetail>>(`/support/tickets/${id}`).then(r => r.data),
  reply: (id: number, message: string) =>
    api<Data<{ ticket: SupportTicket; message: ChatMessage }> & { meta: { delivery: { realtime: boolean; push: boolean } } }>(
      `/support/tickets/${id}/messages`, { method: "POST", body: { message } }),
  assign: (id: number, admin_id: number | null) =>
    api<Data<SupportTicket>>(`/support/tickets/${id}/assign`, { method: "POST", body: { admin_id } }).then(r => r.data),
  setClosed: (id: number, action: "close" | "reopen") =>
    api<Data<SupportTicket>>(`/support/tickets/${id}/${action}`, { method: "POST" }).then(r => r.data),
  chats: (params: { with?: "provider" | "driver" | "any"; search?: string; page?: number; per_page?: number }) =>
    api<Paginated<CustomerChat>>("/support/chats", { query: { ...params } }),
  chat: (id: number) => api<Data<{ chat: CustomerChat; messages: ChatMessage[] }>>(`/support/chats/${id}`).then(r => r.data),
};

// ── Content ─────────────────────────────────────────────────────────────
export interface ReviewListParams {
  source?: ReviewSource;
  max_rating?: number;
  min_rating?: number;
  with_comment?: boolean;
  search?: string;
  /** Y-m-d: reviews created on or after. */
  from?: string;
  page?: number;
  per_page?: number;
}

export interface BannerInput {
  image?: File | null;
  available_until: string;
  link_type: Banner["link_type"];
  link: string;
  module_id: number | null;
  is_prom: boolean;
}

function bannerForm(input: BannerInput): FormData {
  const form = new FormData();
  if (input.image) form.append("image", input.image);
  form.append("available_until", input.available_until);
  form.append("link_type", input.link_type);
  form.append("link", input.link);
  if (input.module_id) form.append("module_id", String(input.module_id));
  form.append("is_prom", input.is_prom ? "1" : "0");
  return form;
}

export const contentApi = {
  reviews: (params: ReviewListParams) =>
    api<Paginated<Review>>("/content/reviews", { query: { ...params, with_comment: params.with_comment ? 1 : undefined } }),
  reviewStats: () => api<Data<ReviewStats>>("/content/reviews/stats").then(r => r.data),
  reviewInsights: (period: ServiceModulePeriod) =>
    api<Data<FeedbackInsights>>("/content/reviews/insights", { query: { period } }).then(r => r.data),
  deleteReview: (source: ReviewSource, id: number, reason: string) =>
    api<Data<{ deleted: boolean }>>(`/content/reviews/${source}/${id}`, { method: "DELETE", body: { reason } }),
  setReviewVisibility: (id: number, action: "hide" | "show", reason?: string) =>
    api<Data<Review>>(`/content/reviews/salons/${id}/${action}`, { method: "POST", body: reason ? { reason } : {} }).then(r => r.data),

  banners: () => api<Data<Banner[]> & { meta: { modules: AppModule[] } }>("/content/banners"),
  banner: (id: number | string) => api<Data<Banner> & { meta: { modules: AppModule[] } }>(`/content/banners/${id}`),
  createBanner: (input: BannerInput) =>
    api<Data<Banner>>("/content/banners", { method: "POST", body: bannerForm(input) }).then(r => r.data),
  updateBanner: (id: number, input: BannerInput) =>
    api<Data<Banner>>(`/content/banners/${id}`, { method: "POST", body: bannerForm(input) }).then(r => r.data),
  deleteBanner: (id: number) => api<Data<{ deleted: boolean }>>(`/content/banners/${id}`, { method: "DELETE" }),

  translations: (params: { search?: string; filter?: "all" | "missing" | "overridden"; group?: string; page?: number; per_page?: number }) =>
    api<TranslationPage>("/content/translations", { query: { ...params } }),
  updateTranslation: (body: { group: string; key: string; en: string; ar: string }) =>
    api<Data<TranslationEntry>>("/content/translations", { method: "PUT", body }).then(r => r.data),
};

// ── Service modules & handymen ──────────────────────────────────────────
export interface ServiceBookingListParams {
  status_group?: StatusGroup;
  status?: string;
  provider_id?: number;
  search?: string;
  from?: string;
  to?: string;
  sort?: "newest" | "oldest";
  page?: number;
  per_page?: number;
}

export const serviceModulesApi = {
  stats: (module: ServiceModuleKey, period: ServiceModulePeriod) =>
    api<Data<ServiceModuleStats>>(`/service-modules/${module}/stats`, { query: { period } }).then(r => r.data),
  bookings: (module: ServiceModuleKey, params: ServiceBookingListParams) =>
    api<Paginated<ServiceBooking>>(`/service-modules/${module}/bookings`, { query: { ...params } }),
};

export interface HandymanListParams {
  status?: ProviderStatus;
  company_id?: number;
  search?: string;
  sort?: "newest" | "oldest" | "name";
  page?: number;
  per_page?: number;
}

export const handymenApi = {
  list: (params: HandymanListParams) => api<Paginated<HandymanSummary>>("/handymen", { query: { ...params } }),
  stats: () => api<Data<HandymanStats>>("/handymen/stats").then(r => r.data),
  get: (id: number | string) => api<Data<HandymanDetail>>(`/handymen/${id}`).then(r => r.data),
  jobs: (id: number | string, params: Pick<ServiceBookingListParams, "status_group" | "search" | "page" | "per_page">) =>
    api<Paginated<ServiceBooking>>(`/handymen/${id}/jobs`, { query: { ...params } }),
};

// ── Food delivery & restaurants ─────────────────────────────────────────
export interface FoodOrderListParams {
  status?: FoodOrderStatus;
  status_group?: StatusGroup;
  restaurant_id?: number;
  driver_id?: number;
  type?: "delivery" | "pickup";
  payment_method?: "card" | "cash";
  search?: string;
  from?: string;
  to?: string;
  sort?: "newest" | "oldest";
  page?: number;
  per_page?: number;
}

export const foodDeliveryApi = {
  stats: (period: ServiceModulePeriod) =>
    api<Data<FoodDeliveryStats>>("/food-delivery/stats", { query: { period } }).then(r => r.data),
  orders: (params: FoodOrderListParams) => api<Paginated<FoodOrder>>("/food-delivery/orders", { query: { ...params } }),
  tracking: (id: number | string) => api<Data<FoodOrderTracking>>(`/food-delivery/orders/${id}`).then(r => r.data),
  drivers: (params: { status?: FoodDriverStatus; restaurant_id?: number; search?: string; page?: number; per_page?: number }) =>
    api<Paginated<FoodDriver>>("/food-delivery/drivers", { query: { ...params } }),
  driverStats: () => api<Data<DeliveryDriverStats>>("/food-delivery/drivers/stats").then(r => r.data),
  driver: (id: number | string) => api<Data<DeliveryDriverDetail>>(`/food-delivery/drivers/${id}`).then(r => r.data),
};

export interface ReservationListParams {
  restaurant_id?: number;
  status?: ReservationStatus;
  status_group?: StatusGroup;
  when?: "upcoming" | "past";
  search?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
}

export const restaurantsApi = {
  stats: () => api<Data<RestaurantStats>>("/restaurants/stats").then(r => r.data),
  list: (params: { status?: RestaurantStatus; search?: string; sort?: "newest" | "oldest" | "name" | "reservations" | "orders"; page?: number; per_page?: number }) =>
    api<Paginated<RestaurantSummary>>("/restaurants", { query: { ...params } }),
  get: (id: number | string) => api<Data<RestaurantDetail>>(`/restaurants/${id}`).then(r => r.data),
  reservations: (params: ReservationListParams) => api<Paginated<Reservation>>("/restaurants/reservations", { query: { ...params } }),
  saveLayout: (hallId: number, items: ({ table_id: number } & TablePosition)[]) =>
    api<Data<{ layout_status: string }>>(`/restaurants/halls/${hallId}/layout`, { method: "PUT", body: { items } }),
};

// ── Beauty salons ───────────────────────────────────────────────────────
export interface SalonBookingListParams {
  salon_id?: number; status?: SalonBookingStatus; status_group?: StatusGroup; when?: "upcoming" | "past"; place?: "salon" | "home";
  search?: string; date_from?: string; date_to?: string; page?: number; per_page?: number;
}
type SalonItemParams = { salon_id?: number; category_id?: number; status?: "on" | "off"; search?: string; page?: number; per_page?: number };
export type SalonChanges = Partial<Pick<SalonSummary, "is_active" | "is_featured" | "is_premium" | "bookings_paused" | "badge_label">> & { reason?: string };
type SalonCategoryInput = Pick<SalonCategory, "parent_id" | "name_en" | "name_ar" | "description_en" | "description_ar" | "audience" | "sort_order"> & { image: File | null };
type SalonOfferInput = Pick<SalonOffer, "title_en" | "title_ar" | "description_en" | "description_ar" | "discount_percentage" | "starts_on" | "ends_on" | "is_active" | "sort_order">
  & { salon_id: number | null; service_id: number | null; image: File | null };

export const salonsApi = {
  stats: () => api<Data<SalonStats>>("/salons/stats").then(r => r.data),
  list: (params: { type?: SalonType; status?: SalonStatus; featured?: 1; search?: string; sort?: "newest" | "oldest" | "name" | "bookings" | "rating"; page?: number; per_page?: number }) =>
    api<Paginated<SalonSummary>>("/salons", { query: { ...params } }),
  get: (id: number | string) => api<Data<SalonDetail>>(`/salons/${id}`).then(r => r.data),
  save: (id: number, body: SalonChanges) => api<Data<SalonDetail>>(`/salons/${id}`, { method: "PUT", body }),
  bookings: (params: SalonBookingListParams) => api<Paginated<SalonBooking>>("/salons/bookings", { query: { ...params } }),

  services: (params: SalonItemParams) => api<Paginated<SalonService>>("/salons/services", { query: { ...params } }),
  saveService: (id: number, body: { is_active: boolean; reason: string }) => api<Data<SalonService>>(`/salons/services/${id}`, { method: "PUT", body }),
  stylists: (params: Omit<SalonItemParams, "category_id">) => api<Paginated<SalonStylist>>("/salons/stylists", { query: { ...params } }),
  saveStylist: (id: number, body: { is_active?: boolean; is_featured?: boolean; reason?: string }) =>
    api<Data<SalonStylist>>(`/salons/stylists/${id}`, { method: "PUT", body }),

  categories: () => api<Data<SalonCategory[]>>("/salons/categories").then(r => r.data),
  saveCategory: (id: number | null, input: SalonCategoryInput) =>
    api<Data<SalonCategory>>(id ? `/salons/categories/${id}` : "/salons/categories", { method: "POST", body: formOf(input) }),
  setCategoryHidden: (id: number, hidden: boolean) => api<Data<SalonCategory>>(`/salons/categories/${id}/${hidden ? "hide" : "restore"}`, { method: "POST" }),

  offers: () => api<Data<SalonOffer[]>>("/salons/offers").then(r => r.data),
  saveOffer: (id: number | null, input: SalonOfferInput) => api<Data<SalonOffer>>(id ? `/salons/offers/${id}` : "/salons/offers", { method: "POST", body: formOf(input) }),
  deleteOffer: (id: number) => api<Data<{ deleted: boolean }>>(`/salons/offers/${id}`, { method: "DELETE" }),
};

// ── Parcel delivery, property rentals & roadside ────────────────────────
export interface ParcelBookingListParams {
  status?: ParcelStatus;
  status_group?: StatusGroup;
  delivery_type?: "instant" | "scheduled";
  category_id?: number;
  vehicle_type_id?: number;
  payment_method?: string;
  search?: string;
  from?: string;
  to?: string;
  sort?: "newest" | "oldest";
  page?: number;
  per_page?: number;
}

export const parcelApi = {
  stats: (period: ServiceModulePeriod) => api<Data<ParcelStats>>("/parcel-delivery/stats", { query: { period } }).then(r => r.data),
  bookings: (params: ParcelBookingListParams) => api<Paginated<ParcelBooking>>("/parcel-delivery/bookings", { query: { ...params } }),
  get: (id: number | string) => api<Data<ParcelBookingDetail>>(`/parcel-delivery/bookings/${id}`).then(r => r.data),
};

export interface PropertyBookingListParams {
  property_id?: number;
  status?: PropertyBookingStatus;
  status_group?: StatusGroup;
  when?: "upcoming" | "in_house" | "past";
  search?: string;
  from?: string;
  to?: string;
  sort?: "newest" | "oldest" | "check_in";
  page?: number;
  per_page?: number;
}

export const propertiesApi = {
  stats: (period: ServiceModulePeriod) => api<Data<PropertyStats>>("/properties/stats", { query: { period } }).then(r => r.data),
  list: (params: { status?: PropertyListingStatus; type_id?: number; city?: string; search?: string; sort?: "newest" | "oldest" | "price" | "bookings"; period?: OccupancyPeriod; page?: number; per_page?: number }) =>
    api<Paginated<PropertySummary>>("/properties", { query: { ...params } }),
  get: (id: number | string, period: OccupancyPeriod) => api<Data<PropertyDetail>>(`/properties/${id}`, { query: { period } }).then(r => r.data),
  bookings: (params: PropertyBookingListParams) => api<Paginated<PropertyBooking>>("/properties/bookings", { query: { ...params } }),
};

export const roadsideApi = {
  captainStats: () => api<Data<RoadsideCaptainStats>>("/roadside/captains/stats").then(r => r.data),
  captains: (params: { online?: 0 | 1; search?: string; page?: number; per_page?: number }) =>
    api<Paginated<RoadsideCaptain>>("/roadside/captains", { query: { ...params } }),
  captain: (id: number | string) => api<Data<RoadsideCaptainDetail>>(`/roadside/captains/${id}`).then(r => r.data),
};

export const systemApi = {
  audit: (params: AuditListParams) => api<Paginated<AuditEntry>>("/system/audit", { query: { ...params } }),
  auditMeta: () => api<Data<AuditMeta>>("/system/audit/meta").then(r => r.data),
  auditEntry: (id: number) => api<Data<AuditEntryDetail>>(`/system/audit/${id}`).then(r => r.data),
  security: () => api<Data<SecurityOverview>>("/system/security").then(r => r.data),
  access: () => api<Data<AccessOverview>>("/system/access").then(r => r.data),
  createRole: (body: { name: string; permissions: string[] }) =>
    api<Data<AccessRole>>("/system/roles", { method: "POST", body }).then(r => r.data),
  updateRole: (id: number, body: { name: string; permissions: string[] }) =>
    api<Data<AccessRole>>(`/system/roles/${id}`, { method: "PUT", body }).then(r => r.data),
  deleteRole: (id: number) => api<Data<{ deleted: boolean }>>(`/system/roles/${id}`, { method: "DELETE" }),
  createAdmin: (body: { name: string; email: string; password: string; role: string | null }) =>
    api<Data<AccessAdmin>>("/system/admins", { method: "POST", body }).then(r => r.data),
  updateAdmin: (id: number, body: { name: string; email: string; password?: string }) =>
    api<Data<AccessAdmin>>(`/system/admins/${id}`, { method: "PUT", body }).then(r => r.data),
  setAdminRole: (id: number, role: string | null) =>
    api<Data<AccessAdmin>>(`/system/admins/${id}/role`, { method: "PUT", body: { role } }).then(r => r.data),
  setAdminActive: (id: number, active: boolean) =>
    api<Data<AccessAdmin>>(`/system/admins/${id}/${active ? "activate" : "deactivate"}`, { method: "POST" }).then(r => r.data),
  deleteAdmin: (id: number) => api<Data<{ deleted: boolean }>>(`/system/admins/${id}`, { method: "DELETE" }),
  settings: () => api<Data<SystemSettings>>("/system/settings").then(r => r.data),
  updateSettings: (body: GeneralSettingsInput) =>
    api<Data<SystemSettings>>("/system/settings", { method: "PUT", body }).then(r => r.data),
  integrations: () => api<Data<IntegrationsOverview>>("/system/integrations").then(r => r.data),
};

// ── Operations: maps and incident board ─────────────────────────────────
export interface IncidentListParams {
  type?: IncidentType;
  severity?: IncidentSeverity;
  search?: string;
  page?: number;
  per_page?: number;
}

export const operationsApi = {
  liveMap: () => api<Data<LiveMap>>("/operations/live-map").then(r => r.data),
  coverage: (period: ServiceModulePeriod, grid: CoverageGrid) =>
    api<Data<CoverageMap>>("/operations/coverage", { query: { period, grid } }).then(r => r.data),
  incidents: (params: IncidentListParams) => api<IncidentPage>("/operations/incidents", { query: { ...params } }),
};

// ── HR: ZeTime's own staff ──────────────────────────────────────────────
export interface HrEmployeeListParams { search?: string; department_id?: number; status?: "current" | "active" | "on_leave" | "left"; page?: number; per_page?: number }
export interface HrLeaveListParams { status?: LeaveStatus; type?: LeaveTypeCode; employee_id?: number; search?: string; page?: number; per_page?: number }

const hrEmployee = (path: string, method: "POST" | "PUT", body?: unknown) => api<Data<HrEmployeeDetail>>(path, { method, body }).then(r => r.data);

export const hrApi = {
  stats: () => api<Data<HrStats>>("/hr/stats").then(r => r.data),
  employees: (params: HrEmployeeListParams) => api<Paginated<HrEmployee>>("/hr/employees", { query: { ...params } }),
  employee: (id: number | string) => api<Data<HrEmployeeDetail>>(`/hr/employees/${id}`).then(r => r.data),
  balance: (id: number | string, year: number) => api<Data<HrBalance>>(`/hr/employees/${id}/balance`, { query: { year } }).then(r => r.data),
  createEmployee: (body: HrEmployeeInput) => hrEmployee("/hr/employees", "POST", body),
  updateEmployee: (id: number, body: HrEmployeeInput) => hrEmployee(`/hr/employees/${id}`, "PUT", body),
  markLeft: (id: number, body: { left_on: string; reason: string }) => hrEmployee(`/hr/employees/${id}/leave-company`, "POST", body),
  linkAdmin: (id: number, admin_id: number | null) => hrEmployee(`/hr/employees/${id}/admin-link`, "PUT", { admin_id }),
  /** The raw token is returned once and kept nowhere. */
  issueSignInLink: (id: number) => api<Data<{ token: string; expires_at: string }>>(`/hr/employees/${id}/sign-in-link`, { method: "POST" }).then(r => r.data),
  adjust: (id: number, body: { type: LeaveTypeCode; year: number; days: number; reason: string }) =>
    api<Data<{ adjusted: boolean }>>(`/hr/employees/${id}/adjustments`, { method: "POST", body }),
  admins: () => api<Data<{ id: number; name: string; email: string; employee_id: number | null }[]>>("/hr/admins").then(r => r.data),
  departments: () => api<Data<HrDepartment[]>>("/hr/departments").then(r => r.data),
  saveDepartment: (id: number | null, body: { name_en: string; name_ar: string; manager_id: number | null }) =>
    api<Data<HrDepartment>>(id ? `/hr/departments/${id}` : "/hr/departments", { method: id ? "PUT" : "POST", body }).then(r => r.data),
  leaves: (params: HrLeaveListParams) => api<Paginated<HrLeave>>("/hr/leaves", { query: { ...params } }),
  previewLeave: (employee_id: number, l: LeaveInput) =>
    api<Data<LeavePreview>>("/hr/leaves/preview", { query: { employee_id, type: l.type, start_date: l.start_date, end_date: l.end_date } }).then(r => r.data),
  recordLeave: (body: LeaveInput & { employee_id: number; override_reason?: string }) => api<Data<HrLeave>>("/hr/leaves", { method: "POST", body }),
  approveLeave: (id: number) => api<Data<HrLeave>>(`/hr/leaves/${id}/approve`, { method: "POST" }),
  rejectLeave: (id: number, reason: string) => api<Data<HrLeave>>(`/hr/leaves/${id}/reject`, { method: "POST", body: { reason } }),
  cancelLeave: (id: number, reason: string) => api<Data<HrLeave>>(`/hr/leaves/${id}/cancel`, { method: "POST", body: { reason } }),
  settings: () => api<Data<HrSettings>>("/hr/settings").then(r => r.data),
  updateSettings: (body: HrSettingsInput) => api<Data<HrSettings>>("/hr/settings", { method: "PUT", body }).then(r => r.data),
  confirmSettings: () => api<Data<HrSettings>>("/hr/settings/confirm", { method: "POST" }).then(r => r.data),
  addHoliday: (body: { date: string; name_en: string; name_ar: string }) => api<Data<HrHoliday>>("/hr/holidays", { method: "POST", body }),
  deleteHoliday: (id: number) => api<Data<{ deleted: boolean }>>(`/hr/holidays/${id}`, { method: "DELETE" }),
};

// ── ERP: company expenses, suppliers and equipment ──────────────────────
export interface ErpExpenseFilters {
  status?: ExpenseFilterStatus; category?: ExpenseCategory; supplier_id?: number; department_id?: number; from?: string; to?: string; search?: string;
}
export interface EquipmentListParams { search?: string; type?: EquipmentType; status?: EquipmentStatus | "held_by_left"; page?: number }

const expenseCall = (path: string, method: "POST" | "PUT" | "DELETE" = "POST", body?: unknown) =>
  api<Data<ErpExpense>>(`/erp/expenses${path}`, { method, body }).then(r => r.data);

export const erpApi = {
  stats: () => api<Data<ErpStats>>("/erp/stats").then(r => r.data),
  options: () => api<Data<ErpOptions>>("/erp/options").then(r => r.data),
  summary: (year: number) => api<Data<ErpSummary>>("/erp/summary", { query: { year } }).then(r => r.data),
  setApprovalLimit: (approval_limit: string | null) => api<Data<{ approval_limit: number | null }>>("/erp/settings", { method: "PUT", body: { approval_limit } }),

  expenses: (params: ErpExpenseFilters & { page?: number }) => api<Paginated<ErpExpense>>("/erp/expenses", { query: { ...params } }),
  exportExpenses: (params: ErpExpenseFilters) => api<Data<ErpExpense[]>>("/erp/expenses/export", { query: { ...params } }).then(r => r.data),
  expense: (id: number | string) => api<Data<ErpExpense>>(`/erp/expenses/${id}`).then(r => r.data),
  createExpense: (body: ErpExpenseInput) => expenseCall("", "POST", body),
  updateExpense: (id: number, body: ErpExpenseInput) => expenseCall(`/${id}`, "PUT", body),
  approveExpense: (id: number, version: number) => expenseCall(`/${id}/approve`, "POST", { version }),
  payExpense: (id: number, body: { version: number; account_id: number; payment_date: string; bank_reference: string | null }) => expenseCall(`/${id}/pay`, "POST", body),
  undoPayment: (id: number, reason: string) => expenseCall(`/${id}/undo-payment`, "POST", { reason }),
  cancelExpense: (id: number, reason: string) => expenseCall(`/${id}/cancel`, "POST", { reason }),
  addExpenseFile: (id: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return expenseCall(`/${id}/files`, "POST", form);
  },
  removeExpenseFile: (id: number, file: number) => expenseCall(`/${id}/files/${file}`, "DELETE"),
  expenseFile: (id: number, file: number) => apiBlob(`/erp/expenses/${id}/files/${file}`),

  suppliers: (params: { search?: string; status?: "active" | "archived"; page?: number }) => api<Paginated<ErpSupplier>>("/erp/suppliers", { query: { ...params } }),
  saveSupplier: (id: number | null, body: ErpSupplierInput) =>
    api<Data<ErpSupplier>>(id ? `/erp/suppliers/${id}` : "/erp/suppliers", { method: id ? "PUT" : "POST", body }),
  archiveSupplier: (id: number, archived: boolean) => api<Data<ErpSupplier>>(`/erp/suppliers/${id}/archive`, { method: "POST", body: { archived } }),

  equipment: (params: EquipmentListParams) => api<EquipmentPage>("/erp/equipment", { query: { ...params } }),
  oneEquipment: (id: number) => api<Data<EquipmentDetail>>(`/erp/equipment/${id}`).then(r => r.data),
  saveEquipment: (id: number | null, body: EquipmentInput) =>
    api<Data<EquipmentDetail>>(id ? `/erp/equipment/${id}` : "/erp/equipment", { method: id ? "PUT" : "POST", body }),
  moveEquipment: (id: number, body: EquipmentPlace & { note: string | null }) => api<Data<EquipmentDetail>>(`/erp/equipment/${id}/move`, { method: "POST", body }),
};

// ── Catalogue & marketing ───────────────────────────────────────────────
/** Multipart body: null and undefined are left out, except "" which clears a field. */
function formOf(values: Record<string, string | number | boolean | File | null | undefined>): FormData {
  const form = new FormData();
  Object.entries(values).forEach(([key, value]) => {
    if (value === null || value === undefined) return;
    form.append(key, value instanceof File ? value : typeof value === "boolean" ? (value ? "1" : "0") : String(value));
  });
  return form;
}

type WithModules = { meta: { modules: AppModule[] } };
type ModuleInput = Pick<CatalogueModule, "name_en" | "name_ar" | "is_active"> & Record<ModuleColour, string> & { image: File | null };
type CategoryInput = { module_id: number; parent_id: number | null; title_en: string; title_ar: string; description_en: string; description_ar: string; image: File | null };
type ServiceInput = {
  title_en: string | null; title_ar: string | null; category_id: number; price: string; sale_price: string | null; inspection_price: string | null;
  is_active: boolean; reason: string;
};
type PlanInput = Pick<Plan, "package_type" | "type" | "duration_months" | "points" | "branches_limit" | "staff_limit" | "features" | "module_ids" | "available_from">
  & { name_en: string; name_ar: string; description_en: string | null; description_ar: string | null; price: string; is_active: boolean };

export const catalogueApi = {
  modules: () => api<Data<CatalogueModule[]>>("/catalogue/modules").then(r => r.data),
  saveModule: (id: number, input: ModuleInput) => api<Data<CatalogueModule>>(`/catalogue/modules/${id}`, { method: "POST", body: formOf(input) }),

  categories: () => api<Data<Category[]> & WithModules>("/catalogue/categories"),
  saveCategory: (id: number | null, input: CategoryInput) =>
    api<Data<Category>>(id ? `/catalogue/categories/${id}` : "/catalogue/categories", { method: "POST", body: formOf(input) }),
  setCategoryHidden: (id: number, hidden: boolean) =>
    api<Data<Category>>(`/catalogue/categories/${id}/${hidden ? "hide" : "restore"}`, { method: "POST" }),

  services: (params: { search?: string; module_id?: string; category_id?: string; status?: CatalogueService["status"]; page?: number }) =>
    api<CatalogueServicePage>("/catalogue/services", { query: { ...params } }),
  service: (id: number) => api<Data<CatalogueServiceDetail>>(`/catalogue/services/${id}`).then(r => r.data),
  saveService: (id: number, body: ServiceInput) => api<Data<CatalogueServiceDetail>>(`/catalogue/services/${id}`, { method: "PUT", body }),
  setServiceRemoved: (id: number, removed: boolean, reason: string) =>
    api<Data<CatalogueServiceDetail>>(`/catalogue/services/${id}/${removed ? "remove" : "restore"}`, { method: "POST", body: { reason } }),

  plans: () => api<Data<Plan[]> & { meta: { ready: boolean; modules?: PlanModule[] } }>("/catalogue/plans"),
  savePlan: (id: number | null, body: PlanInput) => api<Data<Plan>>(id ? `/catalogue/plans/${id}` : "/catalogue/plans", { method: id ? "PUT" : "POST", body }),
  deletePlan: (id: number) => api<Data<{ deleted: boolean }>>(`/catalogue/plans/${id}`, { method: "DELETE" }),
  setPlanActive: (id: number, is_active: boolean) => api<Data<Plan>>(`/catalogue/plans/${id}/status`, { method: "POST", body: { is_active } }),

  subscriptions: (params: { search?: string; state?: SubscriptionFilter; plan_id?: string; page?: number; per_page?: number }) =>
    api<ProviderSubscriptionPage>("/catalogue/subscriptions", { query: { ...params } }),
  subscription: (id: string) => api<Data<ProviderSubscriptionDetail>>(`/catalogue/subscriptions/${id}`).then(r => r.data),
  setSubscriptionEnd: (id: number, end_date: string, reason: string) =>
    api<Data<ProviderSubscriptionDetail>>(`/catalogue/subscriptions/${id}/end-date`, { method: "POST", body: { end_date, reason } }),
  stopSubscription: (id: number, reason: string) => api<Data<ProviderSubscriptionDetail>>(`/catalogue/subscriptions/${id}/stop`, { method: "POST", body: { reason } }),
};

export const marketingApi = {
  coupons: () => api<Data<Coupon[]> & WithModules>("/marketing/coupons"),
  saveCoupon: (id: number | null, body: Pick<Coupon, "code" | "discount_amount" | "module_id" | "is_active">) =>
    api<Data<Coupon>>(id ? `/marketing/coupons/${id}` : "/marketing/coupons", { method: id ? "PUT" : "POST", body }),
  deleteCoupon: (id: number) => api<Data<{ deleted: boolean }>>(`/marketing/coupons/${id}`, { method: "DELETE" }),

  campaigns: (page: number) => api<PushCampaignPage>("/marketing/campaigns", { query: { page } }),
  saveCampaign: (id: number | null, body: Pick<PushCampaign, "title" | "body">) =>
    api<Data<PushCampaign>>(id ? `/marketing/campaigns/${id}` : "/marketing/campaigns", { method: id ? "PUT" : "POST", body }),
  deleteCampaign: (id: number) => api<Data<{ deleted: boolean }>>(`/marketing/campaigns/${id}`, { method: "DELETE" }),
  sendCampaign: (id: number) => api<Data<PushCampaign>>(`/marketing/campaigns/${id}/send`, { method: "POST" }),
  cancelCampaign: (id: number) => api<Data<PushCampaign>>(`/marketing/campaigns/${id}/cancel`, { method: "POST" }),
};
