import React from "react";
import { createBrowserRouter, Navigate } from "react-router";
import { RootLayout } from "@/components/layout/RootLayout";
import { session } from "@/api/session";

// Auth
import { PreloaderScreen } from "@/pages/auth/PreloaderScreen";
import { LoginPage } from "@/pages/auth/LoginPage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { TwoFactorPage } from "@/pages/auth/TwoFactorPage";

// Overview
import { OverviewPage } from "@/pages/overview/OverviewPage";
import { OperationsMapPage } from "@/pages/overview/OperationsMapPage";
import { LiveMapPage } from "@/pages/overview/LiveMapPage";
import { IncidentWarRoomPage } from "@/pages/overview/IncidentWarRoomPage";

// Customers
import { CustomersPage } from "@/pages/customers/CustomersPage";
import { CustomerDetailPage } from "@/pages/customers/CustomerDetailPage";

// Providers
import { ProviderQueuePage } from "@/pages/providers/ProviderQueuePage";
import { MerchantRegistryPage } from "@/pages/providers/MerchantRegistryPage";
import { ProviderDetailPage } from "@/pages/providers/ProviderDetailPage";
import { ProviderQueueDetailPage } from "@/pages/providers/ProviderQueueDetailPage";
import { WorkforceCommandPage } from "@/pages/providers/WorkforceCommandPage";
import { ComplianceScoreboardPage } from "@/pages/providers/ComplianceScoreboardPage";

// Handyman
import { HandymanPage } from "@/pages/handyman/HandymanPage";
import { HandymanDetailPage } from "@/pages/handyman/HandymanDetailPage";

// Property
import { PropertyPage } from "@/pages/property/PropertyPage";
import { PropertyDetailPage } from "@/pages/property/PropertyDetailPage";

// Restaurant
import { RestaurantPage } from "@/pages/restaurant/RestaurantPage";
import { RestaurantDetailPage } from "@/pages/restaurant/RestaurantDetailPage";

// Beauty salons
import { SalonsPage } from "@/pages/salons/SalonsPage";
import { SalonDetailPage } from "@/pages/salons/SalonDetailPage";

// Food Delivery
import { FoodDeliveryPage } from "@/pages/food-delivery/FoodDeliveryPage";
import { OrderTrackPage } from "@/pages/food-delivery/OrderTrackPage";

// Roadside
import { RoadsidePage } from "@/pages/roadside/RoadsidePage";
import { DriversPage } from "@/pages/roadside/DriversPage";
import { DriverDetailPage } from "@/pages/roadside/DriverDetailPage";
import { CaptainsPage } from "@/pages/roadside/CaptainsPage";
import { CaptainDetailPage } from "@/pages/roadside/CaptainDetailPage";

// Home Services
import { HomeServicesPage } from "@/pages/home-services/HomeServicesPage";
import { HomeBookingDetailPage } from "@/pages/home-services/HomeBookingDetailPage";

// Car Services
import { CarServicesPage } from "@/pages/car-services/CarServicesPage";
import { CarJobDetailPage } from "@/pages/car-services/CarJobDetailPage";

// Parcel Delivery
import { ParcelDeliveryPage } from "@/pages/parcel-delivery/ParcelDeliveryPage";
import { ParcelTrackPage } from "@/pages/parcel-delivery/ParcelTrackPage";

// Bookings Hub
import { BookingsCommandCenterPage } from "@/pages/bookings/BookingsCommandCenterPage";
import { BookingDetailPage } from "@/pages/bookings/BookingDetailPage";
import { ServiceQualityPage } from "@/pages/bookings/ServiceQualityPage";

// Finance
import { TransactionsPage } from "@/pages/finance/TransactionsPage";
import { TransactionDetailPage } from "@/pages/finance/TransactionDetailPage";
import { CommissionsPage } from "@/pages/finance/CommissionsPage";
import { PayoutsPage } from "@/pages/finance/PayoutsPage";
import { ReportsPage } from "@/pages/finance/ReportsPage";
import { MarketersPage } from "@/pages/finance/MarketersPage";
import { MarketerDetailPage } from "@/pages/finance/MarketerDetailPage";
import { TreasuryPage } from "@/pages/finance/TreasuryPage";
import { AffiliateEnginePage } from "@/pages/finance/AffiliateEnginePage";

// Support
import { SupportPage } from "@/pages/support/SupportPage";
import { TicketDetailPage } from "@/pages/support/TicketDetailPage";
import { ChatPage } from "@/pages/support/ChatPage";
import { SupportCommandPage } from "@/pages/support/SupportCommandPage";
import { FeedbackScoreboardPage } from "@/pages/support/FeedbackScoreboardPage";

// Content
import { ReviewsPage } from "@/pages/content/ReviewsPage";
import { BannersPage } from "@/pages/content/BannersPage";
import { BannerDetailPage } from "@/pages/content/BannerDetailPage";
import { TranslationsPage } from "@/pages/content/TranslationsPage";

// System
import { SettingsPage } from "@/pages/system/SettingsPage";
import { PermissionsPage } from "@/pages/system/PermissionsPage";
import { AuditPage } from "@/pages/system/AuditPage";
import { IntegrationsPage } from "@/pages/system/IntegrationsPage";
import { SecurityCommandPage } from "@/pages/system/SecurityCommandPage";

// HRM
import { HRMEmployeesPage } from "@/pages/hrm/HRMEmployeesPage";
import { HRMEmployeeDetailPage } from "@/pages/hrm/HRMEmployeeDetailPage";
import { HRMDepartmentsPage } from "@/pages/hrm/HRMDepartmentsPage";
import { HRMLeavesPage } from "@/pages/hrm/HRMLeavesPage";
import { HRMSettingsPage } from "@/pages/hrm/HRMSettingsPage";

// Public support form, opened by the apps in a web view
import { SupportFormPage } from "@/pages/public/SupportFormPage";

// Staff area: ZeTime's own employees, with their own sign-in
import { StaffHomePage } from "@/pages/staff/StaffHomePage";
import { StaffSetupPage } from "@/pages/staff/StaffSetupPage";

// ERP
import { ModulesPage } from "@/pages/catalogue/ModulesPage";
import { CategoriesPage } from "@/pages/catalogue/CategoriesPage";
import { ServicesPage } from "@/pages/catalogue/ServicesPage";
import { PlansPage } from "@/pages/catalogue/PlansPage";
import { PlanEditorPage } from "@/pages/catalogue/PlanEditorPage";
import { SubscriptionsPage } from "@/pages/catalogue/SubscriptionsPage";
import { SubscriptionDetailPage } from "@/pages/catalogue/SubscriptionDetailPage";
import { CouponsPage } from "@/pages/marketing/CouponsPage";
import { PushCampaignsPage } from "@/pages/marketing/PushCampaignsPage";
import { ERPExpensesPage } from "@/pages/erp/ERPExpensesPage";
import { ERPExpenseDetailPage } from "@/pages/erp/ERPExpenseDetailPage";
import { ERPSuppliersPage } from "@/pages/erp/ERPSuppliersPage";
import { ERPEquipmentPage } from "@/pages/erp/ERPEquipmentPage";

// Account
import { MyProfilePage } from "@/pages/account/MyProfilePage";
import { AccountSecurityPage } from "@/pages/account/AccountSecurityPage";

function ProtectedLayout() {
  if (!session.isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }
  return <RootLayout />;
}

function PublicAuthRoute({ children }: { children: React.ReactNode }) {
  if (session.isAuthenticated()) {
    return <Navigate to="/overview" replace />;
  }
  return <>{children}</>;
}

export const router = createBrowserRouter([
  // Full-page screens without sidebar/topbar
  { path: "/loader", element: <PreloaderScreen /> },
  { path: "/login", element: <PublicAuthRoute><LoginPage /></PublicAuthRoute> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/2fa", element: <TwoFactorPage /> },

  // Staff area: never the admin shell, admin session or admin guard
  // Public: works with or without an app token, and never uses the admin session.
  { path: "/support/new", element: <SupportFormPage /> },
  { path: "/staff", element: <StaffHomePage /> },
  { path: "/staff/setup", element: <StaffSetupPage /> },

  // Admin shell with Sidebar & Topbar (protected)
  {
    path: "/",
    element: <ProtectedLayout />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: "overview", element: <OverviewPage /> },
      { path: "incidents", element: <IncidentWarRoomPage /> },
      { path: "operations/map", element: <OperationsMapPage /> },
      { path: "operations/live-map", element: <LiveMapPage /> },

      // Bookings Hub
      { path: "bookings/command-center", element: <BookingsCommandCenterPage /> },
      { path: "bookings/quality", element: <ServiceQualityPage /> },
      { path: "bookings/:vertical/:id", element: <BookingDetailPage /> },

      // Customers
      { path: "customers", element: <CustomersPage /> },
      { path: "customers/:id", element: <CustomerDetailPage /> },

      // Providers
      { path: "providers/queue", element: <ProviderQueuePage /> },
      { path: "providers/queue/:id", element: <ProviderQueueDetailPage /> },
      { path: "providers/registry", element: <MerchantRegistryPage /> },
      { path: "providers/registry/:id", element: <ProviderDetailPage /> },
      { path: "providers/workforce", element: <WorkforceCommandPage /> },
      { path: "providers/compliance", element: <ComplianceScoreboardPage /> },

      // Staff
      { path: "staff/handyman", element: <HandymanPage /> },
      { path: "staff/handyman/:id", element: <HandymanDetailPage /> },
      { path: "staff/drivers", element: <DriversPage /> },
      { path: "staff/drivers/:id", element: <DriverDetailPage /> },
      { path: "staff/captains", element: <CaptainsPage /> },
      { path: "staff/captains/:id", element: <CaptainDetailPage /> },

      // Property
      { path: "operations/property", element: <PropertyPage /> },
      { path: "operations/property/listings/:id", element: <PropertyDetailPage /> },

      // Restaurant
      { path: "operations/restaurant", element: <RestaurantPage /> },
      { path: "operations/restaurant/providers/:id", element: <RestaurantDetailPage /> },
      // Beauty salons
      { path: "operations/salons", element: <SalonsPage /> },
      { path: "operations/salons/:id", element: <SalonDetailPage /> },

      // Food Delivery
      { path: "operations/food-delivery", element: <FoodDeliveryPage /> },
      { path: "operations/food-delivery/orders/:id", element: <OrderTrackPage /> },
      { path: "operations/food-delivery/drivers", element: <DriversPage /> },
      { path: "operations/food-delivery/drivers/:id", element: <DriverDetailPage /> },

      // Roadside Assistance
      { path: "operations/roadside", element: <RoadsidePage /> },
      { path: "operations/roadside/captains", element: <CaptainsPage /> },
      { path: "operations/roadside/captains/:id", element: <CaptainDetailPage /> },

      // Home Services
      { path: "operations/home-services", element: <HomeServicesPage /> },
      { path: "operations/home-services/bookings/:id", element: <HomeBookingDetailPage /> },

      // Car Services
      { path: "operations/car-services", element: <CarServicesPage /> },
      { path: "operations/car-services/jobs/:id", element: <CarJobDetailPage /> },

      // Parcel Delivery
      { path: "operations/parcel-delivery", element: <ParcelDeliveryPage /> },
      { path: "operations/parcel-delivery/parcels/:id", element: <ParcelTrackPage /> },

      // Finance
      { path: "financial/treasury", element: <TreasuryPage /> },
      { path: "financial/transactions", element: <TransactionsPage /> },
      { path: "financial/transactions/:id", element: <TransactionDetailPage /> },
      { path: "financial/commissions", element: <CommissionsPage /> },
      { path: "financial/payouts", element: <PayoutsPage /> },
      { path: "financial/reports", element: <ReportsPage /> },
      { path: "financial/affiliates", element: <AffiliateEnginePage /> },
      { path: "financial/marketers", element: <MarketersPage /> },
      { path: "financial/marketers/:id", element: <MarketerDetailPage /> },

      // Support & Content
      { path: "support/command-center", element: <SupportCommandPage /> },
      { path: "support/feedback", element: <FeedbackScoreboardPage /> },
      { path: "support/tickets", element: <SupportPage /> },
      { path: "support/tickets/:id", element: <TicketDetailPage /> },
      { path: "support/chat", element: <ChatPage /> },
      { path: "support/reviews", element: <ReviewsPage /> },
      { path: "support/banners", element: <BannersPage /> },
      { path: "support/banners/:id", element: <BannerDetailPage /> },
      { path: "support/translations", element: <TranslationsPage /> },

      // System Settings & Administration
      { path: "system/security", element: <SecurityCommandPage /> },
      { path: "system/settings", element: <SettingsPage /> },
      { path: "system/permissions", element: <PermissionsPage /> },
      { path: "system/audit", element: <AuditPage /> },
      { path: "system/integrations", element: <IntegrationsPage /> },

      // HRM (Human Resource Management)
      { path: "hrm/employees", element: <HRMEmployeesPage /> },
      { path: "hrm/employees/:id", element: <HRMEmployeeDetailPage /> },
      { path: "hrm/departments", element: <HRMDepartmentsPage /> },
      { path: "hrm/leaves", element: <HRMLeavesPage /> },
      { path: "hrm/settings", element: <HRMSettingsPage /> },

      // Catalogue & marketing
      { path: "catalogue/modules", element: <ModulesPage /> },
      { path: "catalogue/categories", element: <CategoriesPage /> },
      { path: "catalogue/services", element: <ServicesPage /> },
      { path: "catalogue/plans", element: <PlansPage /> },
      { path: "catalogue/plans/new", element: <PlanEditorPage /> },
      { path: "catalogue/plans/:id/edit", element: <PlanEditorPage /> },
      { path: "catalogue/subscriptions", element: <SubscriptionsPage /> },
      { path: "catalogue/subscriptions/:id", element: <SubscriptionDetailPage /> },
      { path: "marketing/coupons", element: <CouponsPage /> },
      { path: "marketing/campaigns", element: <PushCampaignsPage /> },

      // ERP (Enterprise Resource Planning)
      { path: "erp/expenses", element: <ERPExpensesPage /> },
      { path: "erp/expenses/:id", element: <ERPExpenseDetailPage /> },
      { path: "erp/suppliers", element: <ERPSuppliersPage /> },
      { path: "erp/equipment", element: <ERPEquipmentPage /> },

      // Account
      { path: "account/profile", element: <MyProfilePage /> },
      { path: "account/security", element: <AccountSecurityPage /> },

      // Fallback
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);
