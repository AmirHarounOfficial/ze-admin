import React from "react";
import {
  BadgeCheck, BellRing, FolderTree, LayoutGrid, TicketPercent, Receipt, Laptop, LayoutDashboard, Map, Navigation, Users, Building2, ShieldCheck, UserCog, HardHat, Bike,
  Home, Wrench, Car, UtensilsCrossed, Scissors, Pizza, Package, Truck, CreditCard, Wallet, Calculator,
  Megaphone, FileBarChart2, Ticket, MessageSquare, Star, FileText, User, Calendar,
  Layers, Settings, KeyRound, Plug, ScrollText, Users2,
  CalendarCheck2, Briefcase, LifeBuoy, Shield, ShieldAlert, BarChart3, Gauge, Award
} from "lucide-react";
import { Page, NavItem } from "@/types";
import { PAGE_TITLES, PAGE_URLS } from "@/constants/navigation";

export type SubDashboardId =
  | "overview"
  | "bookings"
  | "providers"
  | "finance"
  | "employees"
  | "erp"
  | "catalogue"
  | "support"
  | "system";

export interface NavGroup {
  group: string;
  items: NavItem[];
}

export interface SubDashboardConfig {
  id: SubDashboardId;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  defaultPage: Page;
  defaultUrl: string;
  groups: NavGroup[];
}

export const SUB_DASHBOARDS: SubDashboardConfig[] = [
  {
    id: "overview",
    title: "Overview Hub",
    subtitle: "Live Operations & Telemetry",
    description: "Real-time executive board, geospatial telemetry and dispatch tracking.",
    icon: <LayoutDashboard size={18} />,
    color: "#2563EB",
    bgColor: "rgba(37, 99, 235, 0.12)",
    defaultPage: "overview",
    defaultUrl: "/overview",
    groups: [
      {
        group: "Live Monitoring",
        items: [
          { label: "Live Executive Board", icon: <LayoutDashboard size={15} />, page: "overview" },
          { label: "Operations Map",        icon: <Map size={15} />,             page: "map" },
          { label: "Live Map",              icon: <Navigation size={15} />,      page: "live-map" },
          { label: "Incident War Room",     icon: <ShieldAlert size={15} />,     page: "incidents" },
        ],
      },
    ],
  },
  {
    id: "bookings",
    title: "Bookings & Operations",
    subtitle: "Services & Fleet Delivery",
    description: "Hospitality bookings, rentals, field services, fleet deliveries and roadside dispatch.",
    icon: <CalendarCheck2 size={18} />,
    color: "#DB8C00",
    bgColor: "rgba(219, 140, 0, 0.12)",
    defaultPage: "bookings-command",
    defaultUrl: "/bookings/command-center",
    groups: [
      {
        group: "Operations Hub",
        items: [
          { label: "Command Center",     icon: <Gauge size={15} />,    page: "bookings-command" },
          { label: "Quality Scoreboard", icon: <Award size={15} />,    page: "bookings-quality" },
        ],
      },
      {
        group: "Hospitality & Bookings",
        items: [
          { label: "Restaurant Booking", icon: <UtensilsCrossed size={15} />, page: "restaurant" },
          { label: "Beauty Salons",      icon: <Scissors size={15} />,        page: "salons" },
          { label: "Property Rentals",   icon: <Home size={15} />,            page: "property" },
        ],
      },
      {
        group: "Field Services",
        items: [
          { label: "Home Services",     icon: <Wrench size={15} />,          page: "home-services" },
          { label: "Car Services",      icon: <Car size={15} />,             page: "car-services" },
          { label: "Roadside & Assist", icon: <Truck size={15} />,           page: "roadside" },
        ],
      },
      {
        group: "Logistics & Delivery",
        items: [
          { label: "Food Delivery",   icon: <Pizza size={15} />,   page: "food-delivery" },
          { label: "Parcel Delivery", icon: <Package size={15} />, page: "parcel-delivery" },
        ],
      },
    ],
  },
  {
    id: "providers",
    title: "Providers & Staff",
    subtitle: "Merchants, Partners & Workforce",
    description: "Merchant verification queue, active providers registry and field crew roster.",
    icon: <Briefcase size={18} />,
    color: "#06854d",
    bgColor: "rgba(6, 133, 77, 0.12)",
    defaultPage: "providers-queue",
    defaultUrl: "/providers/queue",
    groups: [
      {
        group: "Partners & Merchants",
        items: [
          {
            label: "Providers Center",
            icon: <Building2 size={15} />,
            children: [
              { label: "Verification Queue", icon: <ShieldCheck size={14} />, page: "providers-queue" },
              { label: "Merchant Registry",  icon: <Building2 size={14} />,   page: "providers-registry" },
              { label: "Workforce Roster",   icon: <Users2 size={14} />,     page: "providers-workforce" },
              { label: "Compliance Scoreboard", icon: <ShieldCheck size={14} />, page: "providers-compliance" },
            ],
          },
          { label: "Customers Register", icon: <Users size={15} />, page: "customers" },
        ],
      },
      {
        group: "Staff Management",
        items: [
          {
            label: "Field Staff",
            icon: <UserCog size={15} />,
            children: [
              { label: "Handyman",         icon: <HardHat size={14} />,    page: "handyman" },
              { label: "Delivery Drivers", icon: <Bike size={14} />,       page: "drivers" },
              { label: "Road Captains",    icon: <Navigation size={14} />, page: "captains" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "finance",
    title: "Finance & Reports",
    subtitle: "Treasury, Ledger & Settlement",
    description: "Financial reports, ledger transactions, merchant payouts, and affiliate commissions.",
    icon: <BarChart3 size={18} />,
    color: "#de8208",
    bgColor: "rgba(222, 130, 8, 0.12)",
    defaultPage: "reports",
    defaultUrl: "/financial/reports",
    groups: [
      {
        group: "Financial Intelligence",
        items: [
          { label: "Treasury",               icon: <Wallet size={15} />,        page: "financial-treasury" },
          { label: "Financial Reports",     icon: <FileBarChart2 size={15} />, page: "reports" },
          { label: "Transaction Ledger",    icon: <CreditCard size={15} />,    page: "transactions" },
        ],
      },
      {
        group: "Disbursements & Rates",
        items: [
          { label: "Payouts & Withdrawals", icon: <Wallet size={15} />,     page: "payouts" },
          { label: "Commission Settings",   icon: <Calculator size={15} />, page: "commissions" },
        ],
      },
      {
        group: "Promotions & Affiliates",
        items: [
          { label: "Affiliate Engine",      icon: <Megaphone size={15} />,  page: "financial-affiliates" },
          { label: "Promoters & Marketers", icon: <Megaphone size={15} />,  page: "marketers" },
        ],
      },
    ],
  },
  {
    id: "employees",
    title: "HRM & Employees",
    subtitle: "Human Capital & Departmental Operations",
    description: "Employee directories, organizational units, leave requests and leave settings.",
    icon: <Users2 size={18} />,
    color: "#7C3AED",
    bgColor: "rgba(124, 58, 237, 0.12)",
    defaultPage: "hrm-employees",
    defaultUrl: "/hrm/employees",
    groups: [
      {
        group: "Organization",
        items: [
          { label: "Employees",   icon: <User size={15} />,      page: "hrm-employees" },
          { label: "Departments", icon: <Building2 size={15} />, page: "hrm-departments" },
        ],
      },
      {
        group: "Leave",
        items: [
          { label: "Leave Requests", icon: <Calendar size={15} />, page: "hrm-leaves" },
          { label: "Leave settings", icon: <Settings size={15} />, page: "hrm-settings" },
        ],
      },
    ],
  },
  {
    id: "erp",
    title: "Enterprise ERP",
    subtitle: "Expenses, suppliers and equipment",
    description: "Company bills and payments, suppliers, and equipment with who has it.",
    icon: <Layers size={18} />,
    color: "#0284C7",
    bgColor: "rgba(2, 132, 199, 0.12)",
    defaultPage: "erp-expenses",
    defaultUrl: "/erp/expenses",
    groups: [
      {
        group: "Company costs",
        items: [
          { label: "Expenses", icon: <Receipt size={15} />, page: "erp-expenses" },
          { label: "Suppliers", icon: <Building2 size={15} />, page: "erp-suppliers" },
          { label: "Equipment", icon: <Laptop size={15} />, page: "erp-equipment" },
        ],
      },
    ],
  },
  {
    id: "catalogue",
    title: "Catalogue & Marketing",
    subtitle: "What the apps sell and promote",
    description: "Modules, categories, services, provider plans, subscriptions, coupons and push campaigns.",
    icon: <LayoutGrid size={18} />,
    color: "#7C3AED",
    bgColor: "rgba(124, 58, 237, 0.12)",
    defaultPage: "catalogue-services",
    defaultUrl: "/catalogue/services",
    groups: [
      {
        group: "Catalogue",
        items: [
          { label: "Modules",        icon: <LayoutGrid size={15} />, page: "catalogue-modules" },
          { label: "Categories",     icon: <FolderTree size={15} />, page: "catalogue-categories" },
          { label: "Services",       icon: <Wrench size={15} />,     page: "catalogue-services" },
          { label: "Provider plans", icon: <BadgeCheck size={15} />, page: "catalogue-plans" },
          { label: "Subscriptions",  icon: <CreditCard size={15} />, page: "catalogue-subscriptions" },
        ],
      },
      {
        group: "Marketing",
        items: [
          { label: "Coupons",        icon: <TicketPercent size={15} />, page: "coupons" },
          { label: "Push campaigns", icon: <BellRing size={15} />,      page: "push-campaigns" },
        ],
      },
    ],
  },
  {
    id: "support",
    title: "Support & CMS",
    subtitle: "Helpdesk, Chat & Content Management",
    description: "Customer service tickets, real-time messaging, review moderation, and banner campaigns.",
    icon: <LifeBuoy size={18} />,
    color: "#0D9488",
    bgColor: "rgba(13, 148, 136, 0.12)",
    defaultPage: "support",
    defaultUrl: "/support/tickets",
    groups: [
      {
        group: "Help Desk Command & Operations",
        items: [
          { label: "Desk Command Center", icon: <Ticket size={15} />,        page: "support-command" },
          { label: "Feedback & NPS",      icon: <Star size={15} />,          page: "support-feedback" },
          { label: "Support Tickets",     icon: <Ticket size={15} />,        page: "support" },
          { label: "Unified Chat Logs",   icon: <MessageSquare size={15} />, page: "chat" },
        ],
      },
      {
        group: "Content & Localization",
        items: [
          { label: "Reviews & Ratings", icon: <Star size={15} />,      page: "reviews" },
          { label: "Banners & Offers",  icon: <FileText size={15} />,  page: "banners" },
          { label: "Translations Desk", icon: <GlobeIcon size={15} />, page: "translations" },
        ],
      },
    ],
  },
  {
    id: "system",
    title: "System Administration",
    subtitle: "Security, Integrations & Audit",
    description: "Global configurations, Spatie role permissions, webhook integrations and audit ledger.",
    icon: <Shield size={18} />,
    color: "#475569",
    bgColor: "rgba(71, 85, 105, 0.12)",
    defaultPage: "settings",
    defaultUrl: "/system/settings",
    groups: [
      {
        group: "Configuration",
        items: [
          { label: "General Config", icon: <Settings size={15} />,   page: "settings" },
          { label: "Access Control", icon: <KeyRound size={15} />,   page: "permissions" },
          { label: "Integrations",   icon: <Plug size={15} />,       page: "integrations" },
        ],
      },
      {
        group: "Security & Governance",
        items: [
          { label: "Security Command", icon: <ShieldAlert size={15} />, page: "system-security" },
          { label: "Audit Logs",       icon: <ScrollText size={15} />,  page: "audit" },
          { label: "My Profile",       icon: <User size={15} />,        page: "my-profile" },
          { label: "Account Security", icon: <Shield size={15} />,      page: "account-security" },
        ],
      },
    ],
  },
];

function GlobeIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
}

// Map each page to its parent sub-dashboard
const PAGE_TO_SUB_DASHBOARD: Record<Page, SubDashboardId> = {
  overview: "overview",
  map: "overview",
  "live-map": "overview",
  incidents: "overview",

  "bookings-command": "bookings",
  "bookings-quality": "bookings",

  restaurant: "bookings",
  salons: "bookings",
  property: "bookings",
  "home-services": "bookings",
  "car-services": "bookings",
  "food-delivery": "bookings",
  "parcel-delivery": "bookings",
  roadside: "bookings",

  "providers-queue": "providers",
  "providers-registry": "providers",
  "providers-workforce": "providers",
  "providers-compliance": "providers",
  customers: "providers",
  handyman: "providers",
  drivers: "providers",
  captains: "providers",

  reports: "finance",
  transactions: "finance",
  payouts: "finance",
  commissions: "finance",
  marketers: "finance",
  "financial-treasury": "finance",
  "financial-affiliates": "finance",

  "hrm-employees": "employees",
  "hrm-departments": "employees",
  "hrm-leaves": "employees",
  "hrm-settings": "employees",

  "erp-expenses": "erp",
  "erp-suppliers": "erp",
  "erp-equipment": "erp",

  "catalogue-modules": "catalogue",
  "catalogue-categories": "catalogue",
  "catalogue-services": "catalogue",
  "catalogue-plans": "catalogue",
  "catalogue-subscriptions": "catalogue",
  coupons: "catalogue",
  "push-campaigns": "catalogue",

  support: "support",
  chat: "support",
  "support-command": "support",
  "support-feedback": "support",
  reviews: "support",
  banners: "support",
  translations: "support",

  settings: "system",
  permissions: "system",
  integrations: "system",
  audit: "system",
  "system-security": "system",
  "my-profile": "system",
  "account-security": "system",
};

export function getSubDashboardById(id: SubDashboardId): SubDashboardConfig {
  return SUB_DASHBOARDS.find(d => d.id === id) || SUB_DASHBOARDS[0];
}

export function getSubDashboardForPage(page: Page): SubDashboardConfig {
  const id = PAGE_TO_SUB_DASHBOARD[page] || "overview";
  return getSubDashboardById(id);
}

export function getSubDashboardForPath(pathname: string): SubDashboardConfig {
  // Check exact prefixes
  if (pathname.startsWith("/bookings")) return getSubDashboardById("bookings");
  if (pathname.startsWith("/financial")) return getSubDashboardById("finance");
  if (pathname.startsWith("/hrm")) return getSubDashboardById("employees");
  if (pathname.startsWith("/erp")) return getSubDashboardById("erp");
  if (pathname.startsWith("/catalogue") || pathname.startsWith("/marketing")) return getSubDashboardById("catalogue");
  if (pathname.startsWith("/support")) return getSubDashboardById("support");
  if (pathname.startsWith("/system") || pathname.startsWith("/account")) return getSubDashboardById("system");
  if (pathname.startsWith("/providers") || pathname.startsWith("/customers") || pathname.startsWith("/staff")) return getSubDashboardById("providers");
  if (
    pathname.startsWith("/operations/property") ||
    pathname.startsWith("/operations/restaurant") ||
    pathname.startsWith("/operations/salons") ||
    pathname.startsWith("/operations/food-delivery") ||
    pathname.startsWith("/operations/roadside") ||
    pathname.startsWith("/operations/home-services") ||
    pathname.startsWith("/operations/car-services") ||
    pathname.startsWith("/operations/parcel-delivery")
  ) {
    return getSubDashboardById("bookings");
  }
  return getSubDashboardById("overview");
}

export interface SearchScreenResult {
  type: "screen";
  title: string;
  page: Page;
  url: string;
  subDashboard: SubDashboardConfig;
}

export interface SearchDashboardResult {
  type: "dashboard";
  dashboard: SubDashboardConfig;
}

export function searchSubDashboardsAndScreens(query: string): {
  dashboards: SubDashboardConfig[];
  screens: SearchScreenResult[];
} {
  const q = query.trim().toLowerCase();
  if (!q) {
    return { dashboards: SUB_DASHBOARDS, screens: [] };
  }

  // Matching dashboards
  const matchedDashboards = SUB_DASHBOARDS.filter(d =>
    d.title.toLowerCase().includes(q) ||
    d.subtitle.toLowerCase().includes(q) ||
    d.description.toLowerCase().includes(q) ||
    d.id.toLowerCase().includes(q)
  );

  // Matching individual screens
  const matchedScreens: SearchScreenResult[] = [];

  for (const dashboard of SUB_DASHBOARDS) {
    for (const group of dashboard.groups) {
      for (const item of group.items) {
        if (item.page) {
          const title = PAGE_TITLES[item.page] || item.label;
          if (title.toLowerCase().includes(q) || item.label.toLowerCase().includes(q)) {
            matchedScreens.push({
              type: "screen",
              title,
              page: item.page,
              url: PAGE_URLS[item.page],
              subDashboard: dashboard,
            });
          }
        }
        if (item.children) {
          for (const child of item.children) {
            if (child.page) {
              const title = PAGE_TITLES[child.page] || child.label;
              if (title.toLowerCase().includes(q) || child.label.toLowerCase().includes(q)) {
                matchedScreens.push({
                  type: "screen",
                  title,
                  page: child.page,
                  url: PAGE_URLS[child.page],
                  subDashboard: dashboard,
                });
              }
            }
          }
        }
      }
    }
  }

  return {
    dashboards: matchedDashboards,
    screens: matchedScreens.slice(0, 8),
  };
}
