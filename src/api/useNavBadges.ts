import { useQuery } from "@tanstack/react-query";
import { financeApi, erpApi, hrApi, providersApi, supportApi } from "./endpoints";
import { useAuth } from "./useAuth";
import type { Page, NavItem } from "@/types";

const REFRESH_MS = 60_000;

/**
 * Live sidebar badge counts, keyed by page. Only pages backed by a real
 * admin API count appear; a page is absent when its count is 0 or the
 * signed-in admin lacks the permission to see it.
 *
 * Query keys are shared with the pages so the sidebar and the page they
 * point to always show the same number.
 */
export function useNavBadges(): Partial<Record<Page, number>> {
  const { can } = useAuth();

  const support = useQuery({
    queryKey: ["support", "stats"],
    queryFn: supportApi.stats,
    enabled: can("dashboard.support.view"),
    refetchInterval: REFRESH_MS,
  });
  const providers = useQuery({
    queryKey: ["providers", "stats"],
    queryFn: providersApi.stats,
    enabled: can("dashboard.providers.view"),
    refetchInterval: REFRESH_MS,
  });
  const payouts = useQuery({
    queryKey: ["finance", "payout-stats"],
    queryFn: financeApi.payoutStats,
    enabled: can("dashboard.finance.view"),
    refetchInterval: REFRESH_MS,
  });

  const leave = useQuery({
    queryKey: ["hr", "stats"],
    queryFn: hrApi.stats,
    enabled: can("dashboard.hr.view") && can("dashboard.hr.leave.approve"),
    refetchInterval: REFRESH_MS,
  });

  const erp = useQuery({
    queryKey: ["erp", "stats"],
    queryFn: erpApi.stats,
    enabled: can("dashboard.erp.view") && (can("dashboard.erp.manage") || can("dashboard.erp.approve")),
    refetchInterval: REFRESH_MS,
  });

  const counts: Partial<Record<Page, number>> = {};
  const set = (page: Page, n: number | undefined) => { if (n && n > 0) counts[page] = n; };

  if (support.data) set("support", (support.data.counts.new ?? 0) + (support.data.counts.awaiting_agent ?? 0));
  if (providers.data) set("providers-queue", providers.data.pending);
  if (payouts.data) set("payouts", payouts.data.providers.pending_count + payouts.data.marketers.pending_count);

  // Only for admins who can decide. The page's own query fills this cache too, so check again here.
  if (leave.data && can("dashboard.hr.leave.approve")) set("hrm-leaves", leave.data.pending_to_decide);

  if (erp.data) {
    set("erp-expenses", (can("dashboard.erp.approve") ? erp.data.to_approve : 0) + (can("dashboard.erp.manage") ? erp.data.overdue : 0));
    if (can("dashboard.erp.manage")) set("erp-suppliers", erp.data.renewals);
  }

  return counts;
}

/** Sum of the live badges on every screen inside the given nav groups. */
export function sumBadges(groups: { items: NavItem[] }[], counts: Partial<Record<Page, number>>): number {
  const walk = (items: NavItem[]): number =>
    items.reduce((acc, it) => acc + (it.page ? counts[it.page] ?? 0 : 0) + (it.children ? walk(it.children) : 0), 0);
  return groups.reduce((acc, g) => acc + walk(g.items), 0);
}
