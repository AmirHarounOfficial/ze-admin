import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { Stat, SearchBar, TableWrapper, Th, Td, StatusBadge, SkeletonRow, ModuleTag } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect } from "@/components/ui/Toolbar";
import { ActionChip, DecisionCopy, useDecision } from "@/components/ui/DecisionDialog";
import { ExportButton } from "@/components/ui/ExportButton";
import { financeApi, PaymentListParams } from "@/api/endpoints";
import { transactionsCsv, refundsCsv } from "@/api/exports";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { codeLabel, dateTime, money, num, verticalLabel } from "@/api/format";
import type { PaymentSource, RefundStatus } from "@/api/types";

type Tab = "payments" | "refunds";

export function TransactionsPage() {
  const [tab, setTab] = useState<Tab>("payments");
  const summary = useQuery({ queryKey: ["finance", "summary", "30d"], queryFn: () => financeApi.summary("30d") });
  const s = summary.data;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={t("GMV (30 days)")} value={s ? money(s.kpis.gmv.value, s.currency, true) : "—"} />
        <Stat label={t("Platform revenue (30 days)")} value={s ? money(s.kpis.revenue.value, s.currency) : "—"} color={C.green} />
        <Stat label={t("Refunded (30 days)")} value={s ? money(s.kpis.refunds.value, s.currency) : "—"} color={C.orange} />
        <Stat label={t("Pending refunds")} value={s ? num(s.counts.pending_refunds) : "—"} color={C.red} />
      </div>

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "payments", label: "Payments" },
        { key: "refunds", label: "Refunds", count: s?.counts.pending_refunds || null },
      ]} />

      {tab === "payments" ? <PaymentsTable /> : <RefundsTable />}
    </div>
  );
}

function PaymentsTable() {
  const navigate = useNavigate();
  const [source, setSource] = useState<PaymentSource | "all">("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const params: PaymentListParams = {
    source: source === "all" ? undefined : source,
    status: status === "all" ? undefined : status,
    search: debounced.trim() || undefined,
    page,
    per_page: 20,
  };
  const list = useQuery({ queryKey: ["finance", "transactions", params], queryFn: () => financeApi.transactions(params), placeholderData: keepPreviousData });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <SearchBar placeholder={t("Search by reference, customer, provider, gateway ref…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <ExportButton sheet={transactionsCsv} load={paging => financeApi.transactions({ ...params, ...paging })} />
        <FilterSelect label="Vertical" value={source} onChange={v => { setSource(v); setPage(1); }} options={[
          { value: "all", label: "All verticals" }, { value: "services", label: "Services" },
          { value: "property", label: "Property Rentals" }, { value: "parcel", label: "Parcel Delivery" },
        ]} />
        <FilterSelect label="Status" value={status} onChange={v => { setStatus(v); setPage(1); }} options={[
          { value: "all", label: "All statuses" }, { value: "paid", label: "Paid" }, { value: "pending", label: "Pending" },
          { value: "unpaid", label: "Unpaid" }, { value: "refunded", label: "Refunded" },
        ]} />
      </div>
      <p className="text-[11px]" style={{ color: C.textMuted }}>
        {t("Food and restaurant orders don't keep a payment record yet; see them in Bookings.")}
      </p>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr><Th>{t("Booking")}</Th><Th>{t("Vertical")}</Th><Th>{t("Customer")}</Th><Th>{t("Provider")}</Th><Th>{t("Amount")}</Th>
              <Th>{t("Commission")}</Th><Th>{t("Method")}</Th><Th>{t("Status")}</Th><Th>{t("Date")}</Th></tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} cols={9} />)
              : list.data.data.length === 0 ? <EmptyRow cols={9} label="No payments match these filters." />
              : list.data.data.map(p => (
                <tr key={p.id} className={p.booking ? "hover:bg-slate-500/5 cursor-pointer" : ""}
                  onClick={() => p.booking && navigate(`/financial/transactions/${p.booking.vertical}-${p.booking.id}`)}>
                  <Td mono>{p.booking?.reference ?? "—"}</Td>
                  <Td><ModuleTag label={verticalLabel(p.source)} /></Td>
                  <Td>{p.customer?.name ?? "—"}</Td>
                  <Td>{p.provider?.name ?? "—"}</Td>
                  <Td mono>{money(p.amount)}</Td>
                  <Td mono><span style={{ color: p.commission ? C.green : C.textMuted }}>{money(p.commission)}</span></Td>
                  <Td><span style={{ color: C.textSecondary }}>{codeLabel(p.method)}</span></Td>
                  <Td>{p.status ? <StatusBadge status={p.status} /> : "—"}</Td>
                  <Td><span style={{ color: C.textMuted }}>{dateTime(p.created_at)}</span></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}

const REFUND_COPY: Record<"approve" | "reject", DecisionCopy> = {
  approve: {
    title: "Approve refund", confirm: "Approve refund", done: "Refund approved. The payment is marked as refunded.",
    description: "Return the money to the customer through the original payment channel. This marks the payment as refunded; it does not move money.",
  },
  reject: {
    title: "Reject refund", confirm: "Reject refund", done: "Refund rejected.", danger: true,
    description: "The refund request is closed. Record why for the audit log.",
    reason: { label: "Reason", placeholder: "e.g. Service was completed as booked" },
  },
};

function RefundsTable() {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const [status, setStatus] = useState<RefundStatus | "all">("pending");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const params = { status: status === "all" ? undefined : status, search: debounced.trim() || undefined, page, per_page: 20 };
  const list = useQuery({ queryKey: ["finance", "refunds", params], queryFn: () => financeApi.refunds(params), placeholderData: keepPreviousData });

  const decision = useDecision<"approve" | "reject">({
    copy: REFUND_COPY,
    run: (id, d, input) => financeApi.decideRefund(id, d, input.reason),
    invalidate: [["finance"], ["booking"]],
    onDone: showToast,
  });
  const canManage = can("dashboard.finance.refunds.manage");

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={status} onChange={v => { setStatus(v); setPage(1); }} tabs={[
          { key: "pending", label: "Pending" }, { key: "approved", label: "Approved" },
          { key: "rejected", label: "Rejected" }, { key: "all", label: "All" },
        ]} />
        <SearchBar placeholder={t("Search by customer, phone, booking…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <ExportButton sheet={refundsCsv} load={paging => financeApi.refunds({ ...params, ...paging })} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr><Th>{t("ID")}</Th><Th>{t("Customer")}</Th><Th>{t("Booking")}</Th><Th>{t("Amount")}</Th><Th>{t("Reason")}</Th>
              <Th>{t("Payment")}</Th><Th>{t("Requested")}</Th><Th>{t("Status")}</Th><Th>{t("Actions")}</Th></tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} cols={9} />)
              : list.data.data.length === 0 ? <EmptyRow cols={9} label="No refund requests here." />
              : list.data.data.map(r => (
                <tr key={r.id}>
                  <Td mono>{r.id}</Td>
                  <Td>
                    <div>{r.customer?.name ?? "—"}</div>
                    {r.customer?.phone && <div className="text-xs" style={{ color: C.textMuted }} dir="ltr">{r.customer.phone}</div>}
                  </Td>
                  <Td>
                    {r.booking ? (
                      <button className="font-mono text-xs hover:underline" style={{ color: C.blueMid }}
                        onClick={() => navigate(`/financial/transactions/${r.booking!.vertical}-${r.booking!.id}`)}>{r.booking.reference}</button>
                    ) : "—"}
                  </Td>
                  <Td mono>{money(r.amount, r.currency)}</Td>
                  <Td><span className="text-xs" style={{ color: C.textSecondary }}>{r.reason ?? "—"}</span></Td>
                  <Td>
                    {r.payment ? (
                      <div className="text-xs">
                        <span className="font-mono">{money(r.payment.amount)}</span>
                        <span style={{ color: C.textMuted }}> · {codeLabel(r.payment.method)}</span>
                      </div>
                    ) : "—"}
                  </Td>
                  <Td><span className="text-xs" style={{ color: C.textMuted }}>{dateTime(r.requested_at)}</span></Td>
                  <Td><StatusBadge status={r.status} /></Td>
                  <Td>
                    {r.status === "pending" && canManage ? (
                      <div className="flex items-center gap-1">
                        <ActionChip tone="green" onClick={() => decision.start(r.id, "approve", `#${r.id}`)}><CheckCircle2 size={12} />{t("Approve")}</ActionChip>
                        <ActionChip tone="red" onClick={() => decision.start(r.id, "reject", `#${r.id}`)}><XCircle size={12} />{t("Reject")}</ActionChip>
                      </div>
                    ) : <span className="text-xs" style={{ color: C.textMuted }}>{r.processed_at ? dateTime(r.processed_at) : "—"}</span>}
                  </Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
      {decision.dialog}
    </div>
  );
}
