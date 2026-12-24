// Payout batches (list and detail) and the pending payouts they are made from, with hold / release.
import React, { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CheckCircle2, ChevronLeft, PauseCircle, Pencil, PlayCircle, Plus, Send, XCircle } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { OutlineBtn, PrimaryBtn, SearchBar, SkeletonRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect } from "@/components/ui/Toolbar";
import { ActionChip } from "@/components/ui/DecisionDialog";
import { treasuryApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { codeLabel, dateTime, money } from "@/api/format";
import type { AdminRef, PayoutType, TreasuryAccount, TreasuryBatchDetail, TreasuryBatchStatus, TreasuryOverview, TreasuryPayout } from "@/api/types";
import { BatchDialog } from "./BatchDialog";
import { ConfirmDialog, TextActionDialog } from "./dialogs";
import { EarningsNote, Notice, PayoutLock, accountLabel } from "./shared";

interface Props { overview: TreasuryOverview; openAccounts: TreasuryAccount[]; onDone: (msg: string) => void }

export function BatchesTab({ batchId, onOpen, ...props }: Props & { batchId: number | null; onOpen: (id: number | null) => void }) {
  const [view, setView] = useState<"batches" | "payouts">("batches");
  if (batchId) return <BatchDetail id={batchId} onBack={() => onOpen(null)} {...props} />;
  return (
    <div className="space-y-3">
      <CountTabs value={view} onChange={setView} tabs={[
        { key: "batches", label: "Payout batches", count: props.overview.open_batches.draft + props.overview.open_batches.approved || null },
        { key: "payouts", label: "Pending payouts" },
      ]} />
      {view === "batches" ? <BatchList onOpen={onOpen} {...props} /> : <PendingPayouts onDone={props.onDone} />}
    </div>
  );
}

function BatchList({ openAccounts, onDone, onOpen }: Props & { onOpen: (id: number) => void }) {
  const canManage = useAuth().can("dashboard.treasury.manage");
  const [status, setStatus] = useState<TreasuryBatchStatus | "all">("all");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const params = { status: status === "all" ? undefined : status, page };
  const list = useQuery({ queryKey: ["treasury", "batches", params], queryFn: () => treasuryApi.batches(params), placeholderData: keepPreviousData });

  return (
    <>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <CountTabs value={status} onChange={v => { setStatus(v); setPage(1); }} tabs={[
          { key: "all", label: "All" }, { key: "draft", label: "Draft" }, { key: "approved", label: "Approved" },
          { key: "paid", label: "Paid" }, { key: "cancelled", label: "Cancelled" },
        ]} />
        {canManage && openAccounts.length > 0 && <PrimaryBtn small onClick={() => setCreating(true)}><Plus size={13} /> {t("New batch")}</PrimaryBtn>}
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead><tr>
            <Th>{t("Batch")}</Th><Th>{t("Pay from")}</Th><Th>{t("Payouts")}</Th><Th>{t("Total")}</Th><Th>{t("Created by")}</Th><Th>{t("Approved by")}</Th><Th>{t("Status")}</Th>
          </tr></thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 3 }).map((_, i) => <SkeletonRow key={i} cols={7} />)
              : list.data.data.length === 0 ? <EmptyRow cols={7} label="No payout batches here." />
              : list.data.data.map(b => (
                <tr key={b.id} onClick={() => onOpen(b.id)} className="cursor-pointer hover:bg-slate-50/60">
                  <Td><button className="font-mono text-xs font-semibold hover:underline" style={{ color: C.blueMid }} dir="ltr">{b.reference}</button>
                    {b.note && <div className="text-[11px]" style={{ color: C.textMuted }} dir="auto">{b.note}</div>}</Td>
                  <Td><span dir="auto">{accountLabel(b.account)}</span></Td>
                  <Td>{b.items_count}</Td>
                  <Td><span className="font-mono font-semibold">{money(b.total)}</span></Td>
                  <Td><Who admin={b.created_by} at={b.created_at} /></Td>
                  <Td><Who admin={b.approved_by} at={b.approved_at} /></Td>
                  <Td><StatusBadge status={b.status} /></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
      {creating && <BatchDialog accounts={openAccounts} onClose={() => setCreating(false)} onDone={onDone} />}
    </>
  );
}

function Who({ admin, at }: { admin: AdminRef | null; at: string | null }) {
  if (!admin) return <span style={{ color: C.textMuted }}>—</span>;
  return <div className="text-xs"><div dir="auto">{admin.name ?? `#${admin.id}`}</div><div className="text-[11px]" style={{ color: C.textMuted }}>{dateTime(at)}</div></div>;
}

type BatchAction = "edit" | "approve" | "pay" | "cancel";

function BatchDetail({ id, onBack, openAccounts, onDone }: Props & { id: number; onBack: () => void }) {
  const { admin, can } = useAuth();
  const [action, setAction] = useState<BatchAction | null>(null);
  const q = useQuery({ queryKey: ["treasury", "batch", id], queryFn: () => treasuryApi.batch(id) });
  const back = <OutlineBtn small onClick={onBack}><ChevronLeft size={13} className="rtl:rotate-180" /> {t("All batches")}</OutlineBtn>;
  if (q.isPending) return <LoadingBlock />;
  if (q.isError) return <div className="space-y-3">{back}<ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;

  const b = q.data;
  const mine = admin?.id === b.created_by?.id;
  const canManage = can("dashboard.treasury.manage");
  const canApprove = can("dashboard.treasury.approve");
  const open = b.status === "draft" || b.status === "approved";
  const blocked = open ? b.items.filter(i => problemOf(i) !== null).length : 0;
  const close = () => setAction(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        {back}
        <h2 className="text-base font-bold" style={{ color: C.textPrimary }} dir="ltr">{b.reference}</h2>
        <StatusBadge status={b.status} />
        <div className="ms-auto flex gap-2 flex-wrap">
          {b.status === "draft" && canManage && mine && <OutlineBtn small onClick={() => setAction("edit")}><Pencil size={12} /> {t("Edit")}</OutlineBtn>}
          {open && canManage && <OutlineBtn small onClick={() => setAction("cancel")}><XCircle size={12} color={C.red} /> {t("Cancel batch")}</OutlineBtn>}
          {b.status === "draft" && canApprove && !mine && <PrimaryBtn small onClick={() => setAction("approve")}><CheckCircle2 size={12} /> {t("Approve")}</PrimaryBtn>}
          {b.status === "approved" && canManage && <PrimaryBtn small onClick={() => setAction("pay")}><Send size={12} /> {t("Mark as paid")}</PrimaryBtn>}
        </div>
      </div>

      {b.status === "draft" && mine && <Notice>{t("You created this batch, so another admin has to approve it.")}</Notice>}
      {b.status === "draft" && !mine && !canApprove && <Notice>{t("Waiting for an admin with the approve payout batches permission.")}</Notice>}
      {b.status === "approved" && <Notice>{t("Approved. Make the transfer at the bank, then mark the batch as paid with its reference.")}</Notice>}
      {blocked > 0 && <Notice tone="warn">{t("Some payouts changed since they were added, so this batch can't be approved or paid. Remove them from the draft, release the hold, or cancel the batch.")}</Notice>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 rounded-xl border p-4 text-xs" style={{ background: C.card, borderColor: C.border }}>
        <Fact label="Total"><span className="font-mono font-bold text-base">{money(b.total)}</span></Fact>
        <Fact label="Pay from"><span dir="auto">{accountLabel(b.account)}</span></Fact>
        <Fact label="Created by"><Who admin={b.created_by} at={b.created_at} /></Fact>
        <Fact label="Approved by"><Who admin={b.approved_by} at={b.approved_at} /></Fact>
        {b.paid_by && <Fact label="Marked as paid by"><Who admin={b.paid_by} at={b.paid_at} /></Fact>}
        {b.bank_reference && <Fact label="Bank reference"><span className="font-mono" dir="auto">{b.bank_reference}</span></Fact>}
        {b.cancelled_by && <Fact label="Cancelled by"><Who admin={b.cancelled_by} at={b.cancelled_at} /></Fact>}
        {b.cancel_reason && <Fact label="Reason"><span dir="auto">{b.cancel_reason}</span></Fact>}
        {b.note && <Fact label="Note"><span dir="auto">{b.note}</span></Fact>}
      </div>

      <TableWrapper>
        <thead><tr><Th>{t("Payout")}</Th><Th>{t("Payee")}</Th><Th>{t("Pay to")}</Th><Th>{t("Amount")}</Th><Th>{t("Status")}</Th></tr></thead>
        <tbody>
          {b.items.map(i => {
            const problem = open ? problemOf(i) : null;
            return (
              <tr key={`${i.type}:${i.id}`}>
                <Td><div className="text-xs">{t(i.type === "provider" ? "Provider payout" : "Marketer withdrawal")} #{i.id}</div></Td>
                <Td><div dir="auto">{i.payout?.payee?.name ?? "—"}</div>{i.payout && <EarningsNote payout={i.payout} />}</Td>
                <Td><span className="text-xs font-mono" dir="ltr">{i.payout?.payee?.instapay ?? "—"}</span></Td>
                <Td><span className="font-mono font-semibold">{money(i.amount)}</span></Td>
                <Td>{i.payout && <StatusBadge status={i.payout.status} />}
                  {problem && <div className="text-[11px] mt-1" style={{ color: C.red }} dir="auto">{problem}</div>}</Td>
              </tr>
            );
          })}
        </tbody>
      </TableWrapper>

      {action === "edit" && <BatchDialog accounts={openAccounts} batch={b} onClose={close} onDone={onDone} />}
      {action === "approve" && (
        <ConfirmDialog title="Approve batch" subject={`${b.reference} · ${money(b.total)}`} confirm="Approve" done="Batch approved."
          description="You confirm that these payouts and amounts are right. The batch can't be edited afterwards."
          run={() => treasuryApi.approveBatch(b.id, b.version)} onClose={close} onDone={onDone} />
      )}
      {action === "pay" && (
        <TextActionDialog title="Mark batch as paid" subject={`${b.reference} · ${money(b.total)}`} confirm="Mark as paid" done="Batch paid. Every payout in it is completed."
          description="Only after the money was sent. This writes the ledger entry and completes every payout in the batch. It can't be undone."
          label="Bank reference" placeholder="e.g. bank or InstaPay transaction number" run={text => treasuryApi.payBatch(b.id, text)} onClose={close} onDone={onDone} />
      )}
      {action === "cancel" && (
        <TextActionDialog danger title="Cancel batch" subject={b.reference} confirm="Cancel batch" done="Batch cancelled. Its payouts are pending again."
          description="The payouts stay pending and can be paid another way." label="Reason" run={text => treasuryApi.cancelBatch(b.id, text)} onClose={close} onDone={onDone} />
      )}
    </div>
  );
}

/** Why this payout stops its open batch from being approved or paid, or null. */
function problemOf(i: TreasuryBatchDetail["items"][number]): string | null {
  if (!i.payout) return t("The request was deleted by its owner.");
  if (i.payout.status !== "pending") return t("No longer pending.");
  if (i.payout.hold) return `${t("Payout on hold")}: ${i.payout.hold.reason}`;
  if (Math.round(i.payout.amount * 100) !== Math.round(i.amount * 100)) return `${t("The amount changed to")} ${money(i.payout.amount)}`;
  return null;
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><div className="mb-1" style={{ color: C.textMuted }}>{t(label)}</div><div style={{ color: C.textPrimary }}>{children}</div></div>;
}

function PendingPayouts({ onDone }: { onDone: (msg: string) => void }) {
  const canManage = useAuth().can("dashboard.treasury.manage");
  const [type, setType] = useState<PayoutType>("provider");
  const [state, setState] = useState<"all" | "available" | "on_hold" | "in_batch">("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<{ kind: "hold" | "release"; payout: TreasuryPayout } | null>(null);
  const params = { type, state: state === "all" ? undefined : state, search: useDebounced(search).trim() || undefined, page };
  const list = useQuery({ queryKey: ["treasury", "payouts", params], queryFn: () => treasuryApi.payouts(params), placeholderData: keepPreviousData });
  const subject = target ? `${target.payout.payee?.name ?? `#${target.payout.id}`} · ${money(target.payout.amount)}` : "";

  return (
    <>
      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={type} onChange={v => { setType(v); setPage(1); }} tabs={[{ key: "provider", label: "Provider payouts" }, { key: "marketer", label: "Marketer withdrawals" }]} />
        <FilterSelect label="State" value={state} onChange={v => { setState(v); setPage(1); }} options={[
          { value: "all", label: "All pending" }, { value: "available", label: "Can be batched" }, { value: "on_hold", label: "Payout on hold" }, { value: "in_batch", label: "In an open batch" },
        ]} />
        <SearchBar placeholder={t("Search by name, phone, request ID…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>{t("ID")}</Th><Th>{t("Payee")}</Th><Th>{t("Amount")}</Th><Th>{t("Method")}</Th><Th>{t("Requested")}</Th><Th>{t("State")}</Th>{canManage && <Th>{t("Actions")}</Th>}</tr></thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 3 }).map((_, i) => <SkeletonRow key={i} cols={7} />)
              : list.data.data.length === 0 ? <EmptyRow cols={7} label="No pending payouts here." />
              : list.data.data.map(p => (
                <tr key={p.id}>
                  <Td mono>{p.id}</Td>
                  <Td><div dir="auto">{p.payee?.name ?? "—"}</div><EarningsNote payout={p} /></Td>
                  <Td><span className="font-mono font-semibold">{money(p.amount)}</span></Td>
                  <Td><span className="text-xs">{codeLabel(p.method)}</span></Td>
                  <Td><span className="text-xs" style={{ color: C.textMuted }}>{dateTime(p.requested_at)}</span></Td>
                  <Td>{p.hold || p.batch ? <PayoutLock hold={p.hold} batch={p.batch} /> : <span className="text-xs" style={{ color: C.textMuted }}>{t("Can be batched")}</span>}</Td>
                  {canManage && (
                    <Td>{p.hold
                      ? <ActionChip tone="green" onClick={() => setTarget({ kind: "release", payout: p })}><PlayCircle size={12} />{t("Release")}</ActionChip>
                      : <ActionChip tone="red" onClick={() => setTarget({ kind: "hold", payout: p })}><PauseCircle size={12} />{t("Put on hold")}</ActionChip>}</Td>
                  )}
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
      {target?.kind === "hold" && (
        <TextActionDialog danger title="Put payout on hold" subject={subject} confirm="Put on hold" done="Payout put on hold."
          description="It can't be paid, rejected or batched until it is released. If it is in an open batch, that batch can't be approved or paid."
          label="Reason" placeholder="e.g. Checking the bank details" run={text => treasuryApi.hold(target.payout.type, target.payout.id, text)} onClose={() => setTarget(null)} onDone={onDone} />
      )}
      {target?.kind === "release" && (
        <ConfirmDialog title="Release payout" subject={subject} confirm="Release" done="Payout released." description="It can be paid again."
          run={() => treasuryApi.release(target.payout.hold!.id)} onClose={() => setTarget(null)} onDone={onDone} />
      )}
    </>
  );
}
