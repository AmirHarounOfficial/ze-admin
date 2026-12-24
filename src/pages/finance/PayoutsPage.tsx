import React, { useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { Stat, SearchBar, TableWrapper, Th, Td, Avatar, StatusBadge, SkeletonRow } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { ActionChip, DecisionCopy, useDecision } from "@/components/ui/DecisionDialog";
import { PayoutLock } from "@/components/treasury/shared";
import { ExportButton } from "@/components/ui/ExportButton";
import { financeApi } from "@/api/endpoints";
import { providerPayoutsCsv, marketerWithdrawalsCsv } from "@/api/exports";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { codeLabel, dateTime, money, num } from "@/api/format";
import type { MarketerWithdrawalStatus, PayoutStatus } from "@/api/types";

type Tab = "providers" | "marketers";

export function PayoutsPage() {
  // ?tab=marketers opens the marketer withdrawals queue (linked from the marketer pages).
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get("tab") === "marketers" ? "marketers" : "providers");
  const stats = useQuery({ queryKey: ["finance", "payout-stats"], queryFn: financeApi.payoutStats });
  const s = stats.data;
  const avg = s?.providers.avg_processing_hours;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={`${t("Pending provider payouts")}${s ? ` (${num(s.providers.pending_count)})` : ""}`} value={s ? money(s.providers.pending_amount, s.currency) : "—"} color={C.orange} />
        <Stat label={`${t("Pending marketer withdrawals")}${s ? ` (${num(s.marketers.pending_count)})` : ""}`} value={s ? money(s.marketers.pending_amount, s.currency) : "—"} color={C.purple} />
        <Stat label={t("Paid This Month")} value={s ? money(s.providers.paid_this_month + s.marketers.paid_this_month, s.currency) : "—"} color={C.green} />
        <Stat label={t("Avg Processing Time")} value={avg === null || avg === undefined ? "—" : avg >= 24 ? `${(avg / 24).toFixed(1)} ${t("days")}` : `${avg} ${t("hours")}`} />
      </div>

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "providers", label: "Provider payouts", count: s?.providers.pending_count || null },
        { key: "marketers", label: "Marketer withdrawals", count: s?.marketers.pending_count || null },
      ]} />

      {tab === "providers" ? <ProviderPayouts /> : <MarketerWithdrawals />}
    </div>
  );
}

const PAYOUT_COPY: Record<"complete" | "reject", DecisionCopy> = {
  complete: {
    title: "Mark payout as paid", confirm: "Mark as paid", done: "Payout marked as paid.",
    description: "Send the money first, then confirm here. The provider's withdrawable balance goes down by this amount.",
    account: true,
    reference: { label: "Transfer reference (optional)", placeholder: "e.g. bank or InstaPay transaction number" },
  },
  reject: {
    title: "Reject payout", confirm: "Reject payout", done: "Payout rejected.", danger: true,
    description: "The request is closed and nothing is deducted. The provider can submit a new request.",
    reason: { label: "Reason", placeholder: "e.g. InstaPay account is missing" },
  },
};

function ProviderPayouts() {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const [status, setStatus] = useState<PayoutStatus | "all">("pending");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const params = { status: status === "all" ? undefined : status, search: debounced.trim() || undefined, page, per_page: 20 };
  const list = useQuery({ queryKey: ["finance", "payouts", params], queryFn: () => financeApi.payouts(params), placeholderData: keepPreviousData });

  const canManage = can("dashboard.finance.payouts.manage");
  const accounts = useQuery({ queryKey: ["finance", "payout-accounts"], queryFn: financeApi.payoutAccounts, enabled: canManage });
  const decision = useDecision<"complete" | "reject">({
    copy: PAYOUT_COPY,
    run: (id, d, input) => financeApi.decidePayout(id, d, input),
    invalidate: [["finance"], ["treasury"]],
    onDone: showToast,
    accounts: accounts.data,
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={status} onChange={v => { setStatus(v); setPage(1); }} tabs={[
          { key: "pending", label: "Pending" }, { key: "completed", label: "Completed" }, { key: "rejected", label: "Rejected" },
          { key: "cancelled", label: "Cancelled" }, { key: "all", label: "All" },
        ]} />
        <SearchBar placeholder={t("Search by provider, email, phone, request ID…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <ExportButton sheet={providerPayoutsCsv} load={paging => financeApi.payouts({ ...params, ...paging })} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr><Th>{t("ID")}</Th><Th>{t("Provider")}</Th><Th>{t("Amount")}</Th><Th>{t("Method")}</Th><Th>{t("Pay to")}</Th>
              <Th>{t("Requested")}</Th><Th>{t("Status")}</Th><Th>{t("Actions")}</Th></tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} cols={8} />)
              : list.data.data.length === 0 ? <EmptyRow cols={8} label="No payout requests here." />
              : list.data.data.map(p => {
                const name = p.provider?.company_name || p.provider?.name || "—";
                return (
                  <tr key={p.id}>
                    <Td mono>{p.id}</Td>
                    <Td>
                      {p.provider ? (
                        <button className="flex items-center gap-2 text-start hover:underline" onClick={() => navigate(`/providers/registry/${p.provider!.id}`)}>
                          {p.provider.image_url ? <img src={p.provider.image_url} alt="" className="w-6 h-6 rounded-full object-cover" /> : <Avatar name={name} size={24} />}
                          <span>
                            <span className="block">{name}</span>
                            {p.provider.phone && <span className="block text-xs" style={{ color: C.textMuted }} dir="ltr">{p.provider.phone}</span>}
                          </span>
                        </button>
                      ) : "—"}
                    </Td>
                    <Td><span className="font-semibold font-mono" style={{ color: C.textPrimary }}>{money(p.amount)}</span></Td>
                    <Td><span className="text-xs" style={{ color: C.textSecondary }}>{codeLabel(p.method)}</span></Td>
                    <Td><span className="text-xs font-mono" style={{ color: p.provider?.instapay ? C.textPrimary : C.textMuted }}>{p.provider?.instapay ?? t("No InstaPay on file")}</span></Td>
                    <Td><span className="text-xs" style={{ color: C.textMuted }}>{dateTime(p.requested_at)}</span></Td>
                    <Td><StatusBadge status={p.status} /></Td>
                    <Td>
                      {p.hold || p.batch ? <PayoutLock hold={p.hold} batch={p.batch} /> : p.status === "pending" && canManage ? (
                        <div className="flex items-center gap-1">
                          <ActionChip tone="green" onClick={() => decision.start(p.id, "complete", `${name} · ${money(p.amount)}`)}><CheckCircle2 size={12} />{t("Mark Paid")}</ActionChip>
                          <ActionChip tone="red" onClick={() => decision.start(p.id, "reject", `${name} · ${money(p.amount)}`)}><XCircle size={12} />{t("Reject")}</ActionChip>
                        </div>
                      ) : <span className="text-xs" style={{ color: C.textMuted }}>{p.processed_at ? dateTime(p.processed_at) : "—"}</span>}
                    </Td>
                  </tr>
                );
              })}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
      {decision.dialog}
    </div>
  );
}

const MARKETER_COPY: Record<"approve" | "reject", DecisionCopy> = {
  approve: {
    title: "Approve withdrawal", confirm: "Approve & mark paid", done: "Withdrawal approved.",
    description: "Send the money to the marketer's InstaPay first, then confirm here.",
    account: true,
    reference: { label: "Transfer reference (optional)", placeholder: "e.g. InstaPay transaction number" },
  },
  reject: {
    title: "Reject withdrawal", confirm: "Reject withdrawal", done: "Withdrawal rejected. The amount was returned to the marketer's balance.", danger: true,
    description: "The amount goes back to the marketer's available profit.",
    reason: { label: "Reason", placeholder: "e.g. Duplicate request" },
  },
};

function MarketerWithdrawals() {
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const [status, setStatus] = useState<MarketerWithdrawalStatus | "all">("pending");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const params = { status: status === "all" ? undefined : status, search: debounced.trim() || undefined, page, per_page: 20 };
  const list = useQuery({ queryKey: ["finance", "marketer-withdrawals", params], queryFn: () => financeApi.marketerWithdrawals(params), placeholderData: keepPreviousData });

  const canManage = can("dashboard.finance.payouts.manage");
  const accounts = useQuery({ queryKey: ["finance", "payout-accounts"], queryFn: financeApi.payoutAccounts, enabled: canManage });
  const decision = useDecision<"approve" | "reject">({
    copy: MARKETER_COPY,
    run: (id, d, input) => financeApi.decideMarketerWithdrawal(id, d, input),
    invalidate: [["finance"], ["treasury"]],
    onDone: showToast,
    accounts: accounts.data,
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={status} onChange={v => { setStatus(v); setPage(1); }} tabs={[
          { key: "pending", label: "Pending" }, { key: "approved", label: "Approved" }, { key: "rejected", label: "Rejected" },
          { key: "cancelled", label: "Cancelled" }, { key: "all", label: "All" },
        ]} />
        <SearchBar placeholder={t("Search by marketer code, InstaPay, request ID…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <ExportButton sheet={marketerWithdrawalsCsv} load={paging => financeApi.marketerWithdrawals({ ...params, ...paging })} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr><Th>{t("ID")}</Th><Th>{t("Marketer")}</Th><Th>{t("Code")}</Th><Th>{t("Amount")}</Th><Th>{t("Pay to")}</Th>
              <Th>{t("Available profit")}</Th><Th>{t("Requested")}</Th><Th>{t("Status")}</Th><Th>{t("Actions")}</Th></tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} cols={9} />)
              : list.data.data.length === 0 ? <EmptyRow cols={9} label="No withdrawal requests here." />
              : list.data.data.map(w => {
                const name = w.marketer?.name || "—";
                return (
                  <tr key={w.id}>
                    <Td mono>{w.id}</Td>
                    <Td>
                      <div>{name}</div>
                      <div className="text-xs" style={{ color: C.textMuted }}>
                        {w.marketer?.type ? t(w.marketer.type) : ""}{w.marketer?.phone && <> · <span dir="ltr">{w.marketer.phone}</span></>}
                      </div>
                    </Td>
                    <Td mono>{w.marketer?.code ?? "—"}</Td>
                    <Td><span className="font-semibold font-mono" style={{ color: C.textPrimary }}>{money(w.amount)}</span></Td>
                    <Td><span className="text-xs font-mono">{w.marketer?.instapay ?? "—"}</span></Td>
                    <Td mono>{money(w.marketer?.available_profit)}</Td>
                    <Td><span className="text-xs" style={{ color: C.textMuted }}>{dateTime(w.requested_at)}</span></Td>
                    <Td><StatusBadge status={w.status} /></Td>
                    <Td>
                      {w.hold || w.batch ? <PayoutLock hold={w.hold} batch={w.batch} /> : w.status === "pending" && canManage ? (
                        <div className="flex items-center gap-1">
                          <ActionChip tone="green" onClick={() => decision.start(w.id, "approve", `${name} · ${money(w.amount)}`)}><CheckCircle2 size={12} />{t("Approve")}</ActionChip>
                          <ActionChip tone="red" onClick={() => decision.start(w.id, "reject", `${name} · ${money(w.amount)}`)}><XCircle size={12} />{t("Reject")}</ActionChip>
                        </div>
                      ) : <span className="text-xs" style={{ color: C.textMuted }}>{w.processed_at ? dateTime(w.processed_at) : "—"}</span>}
                    </Td>
                  </tr>
                );
              })}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
      {decision.dialog}
    </div>
  );
}
