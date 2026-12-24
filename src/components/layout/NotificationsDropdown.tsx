import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { Building2, Wallet, Ticket, Bell, CalendarClock, FileSignature, Receipt, X } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { useNavBadges } from "@/api/useNavBadges";
import { PAGE_URLS } from "@/constants/navigation";
import { Page } from "@/types";

type AttentionType = "all" | "provider" | "finance" | "support" | "hr" | "erp";

/**
 * Work waiting on an admin, one row per live sidebar badge. The admin API has
 * no notification feed, so this lists the same counts the sidebar shows
 * (already filtered by permission, hidden at 0) rather than mock events.
 */
const ATTENTION: { page: Page; type: Exclude<AttentionType, "all">; title: string; body: string; icon: React.ReactNode; color: string }[] = [
  { page: "providers-queue", type: "provider", title: "Providers awaiting verification", body: "Applications waiting for review in the verification queue", icon: <Building2 size={14} />, color: "#3b82f6" },
  { page: "payouts",         type: "finance",  title: "Payout requests pending",          body: "Provider payouts and marketer withdrawals waiting for approval", icon: <Wallet size={14} />,    color: "#10b981" },
  { page: "support",         type: "support",  title: "Tickets waiting on support",       body: "New tickets and tickets awaiting an agent reply",               icon: <Ticket size={14} />,    color: "#f59e0b" },
  { page: "hrm-leaves",      type: "hr",       title: "Leave requests to decide",         body: "Staff leave requests waiting for approval or rejection",       icon: <CalendarClock size={14} />, color: "#7c3aed" },
  { page: "erp-expenses",    type: "erp",      title: "Company expenses",                 body: "Expenses waiting for approval or past their due date",         icon: <Receipt size={14} />,       color: "#0284c7" },
  { page: "erp-suppliers",   type: "erp",      title: "Supplier contracts to renew",      body: "Contracts that renew within 30 days or whose date has passed", icon: <FileSignature size={14} />, color: "#0284c7" },
];

/** Total of everything waiting on the signed-in admin; drives the bell count. */
export function useAttentionCount(): number {
  const badges = useNavBadges();
  return ATTENTION.reduce((acc, a) => acc + (badges[a.page] ?? 0), 0);
}

export function NotificationsDropdown({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const badges = useNavBadges();
  const [filter, setFilter] = useState<AttentionType>("all");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  const items = ATTENTION
    .map(a => ({ ...a, count: badges[a.page] ?? 0 }))
    .filter(a => a.count > 0);
  const total = items.reduce((acc, a) => acc + a.count, 0);
  const countFor = (type: AttentionType) =>
    type === "all" ? total : items.filter(a => a.type === type).reduce((acc, a) => acc + a.count, 0);

  const filters: { key: AttentionType; label: string }[] = [
    { key: "all",      label: "All" },
    { key: "provider", label: "Providers" },
    { key: "finance",  label: "Finance" },
    { key: "support",  label: "Support" },
    { key: "hr",       label: "Staff leave" },
    { key: "erp",      label: "Expenses" },
  ];
  const visible = filter === "all" ? items : items.filter(a => a.type === filter);

  return (
    <div ref={ref} className="absolute top-12 end-0 z-50 flex flex-col rounded-xl border shadow-2xl overflow-hidden"
      style={{ width: 400, maxHeight: 560, background: C.card, borderColor: C.border }}>

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b shrink-0" style={{ borderColor: C.border }}>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold" style={{ color: C.textPrimary }}>{t("Notifications")}</span>
          {total > 0 && (
            <span className="text-xs font-bold px-1.5 py-0.5 rounded-full" style={{ background: C.gold, color: "#fff", lineHeight: 1.4 }}>
              {total}
            </span>
          )}
        </div>
        <button onClick={onClose} className="w-6 h-6 rounded flex items-center justify-center hover:bg-gray-100 transition-colors">
          <X size={13} color={C.textMuted} />
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-0 px-4 pt-3 pb-2 shrink-0 overflow-x-auto" style={{ borderBottom: `1px solid ${C.border}` }}>
        {filters.map(f => {
          const active = filter === f.key;
          const cnt = countFor(f.key);
          return (
            <button key={f.key} onClick={() => setFilter(f.key)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors mr-1"
              style={{ background: active ? C.gold : "transparent", color: active ? "#fff" : C.textSecondary }}>
              {t(f.label)}
              {cnt > 0 && (
                <span className="text-xs font-bold px-1 rounded-full" style={{ background: active ? "rgba(255,255,255,0.3)" : C.goldLight, color: active ? "#fff" : C.gold, lineHeight: 1.6 }}>
                  {cnt}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* List */}
      <div className="overflow-y-auto flex-1">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2">
            <Bell size={28} color={C.border} />
            <span className="text-sm" style={{ color: C.textMuted }}>{t("No notifications")}</span>
          </div>
        ) : visible.map(n => (
          <button key={n.page}
            onClick={() => { onClose(); navigate(PAGE_URLS[n.page]); }}
            className="w-full flex items-start gap-3 px-4 py-3.5 text-start transition-colors hover:bg-gray-50 border-b last:border-0"
            style={{ borderColor: C.border }}>
            <div className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: n.color + "18", color: n.color }}>
              {n.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold leading-snug" style={{ color: C.textPrimary }}>{t(n.title)}</span>
                <span className="text-xs font-bold px-1.5 rounded-full shrink-0" style={{ background: C.gold, color: "#fff", lineHeight: 1.6 }}>
                  {n.count}
                </span>
              </div>
              <p className="text-xs mt-0.5 leading-relaxed" style={{ color: C.textMuted }}>{t(n.body)}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
