// Treasury: a record of ZeTime's own money kept by the finance team. Nothing on this page moves money.
// Rules live in the backend (docs/TREASURY.md there).
import React, { useState } from "react";
import { useOutletContext, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, HandCoins, Landmark, Lock, PauseCircle, Plus, Scale, Wallet } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { KPICard, OutlineBtn, PrimaryBtn, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs, RefreshButton } from "@/components/ui/Toolbar";
import { BatchesTab } from "@/components/treasury/BatchesTab";
import { LedgerTab } from "@/components/treasury/LedgerTab";
import { ReconciliationTab } from "@/components/treasury/ReconciliationTab";
import { AccountDialog, CloseAccountDialog, EntryDialog, TransferDialog } from "@/components/treasury/dialogs";
import { ACCOUNT_TYPE_LABELS, AccountIcon, Notice, day } from "@/components/treasury/shared";
import { treasuryApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { money, num } from "@/api/format";
import type { TreasuryAccount, TreasuryOverview } from "@/api/types";

const TABS = ["overview", "batches", "ledger", "reconciliation"] as const;
type Tab = (typeof TABS)[number];
type Dialog = { kind: "account" | "entry" | "transfer" } | { kind: "close"; account: TreasuryAccount };

export function TreasuryPage() {
  const { showToast } = useOutletContext<RootCtx>();
  const canManage = useAuth().can("dashboard.treasury.manage");
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const q = useQuery({ queryKey: ["treasury", "overview"], queryFn: treasuryApi.overview });
  const tab: Tab = TABS.find(x => x === params.get("tab")) ?? "overview";
  const batchId = Number(params.get("batch")) || null;

  if (q.isPending) return <LoadingBlock />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  const o = q.data;
  const openAccounts = o.accounts.filter(a => !a.closed_at);
  const dialogProps = { today: o.today, onClose: () => setDialog(null), onDone: showToast };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <CountTabs value={tab} onChange={v => setParams({ tab: v })} tabs={[
          { key: "overview", label: "Overview" },
          { key: "batches", label: "Batches", count: o.open_batches.draft + o.open_batches.approved || null },
          { key: "ledger", label: "Ledger" },
          { key: "reconciliation", label: "Reconciliation" },
        ]} />
        <div className="flex items-center gap-2 flex-wrap">
          {canManage && openAccounts.length > 0 && <PrimaryBtn small onClick={() => setDialog({ kind: "entry" })}><Plus size={13} /> {t("Record entry")}</PrimaryBtn>}
          {canManage && openAccounts.length > 1 && <OutlineBtn small onClick={() => setDialog({ kind: "transfer" })}><ArrowLeftRight size={13} /> {t("Transfer")}</OutlineBtn>}
          {canManage && o.accounts.length > 0 && <OutlineBtn small onClick={() => setDialog({ kind: "account" })}><Landmark size={13} /> {t("Add account")}</OutlineBtn>}
          <RefreshButton busy={q.isFetching} onClick={() => q.refetch()} />
        </div>
      </div>

      {!canManage && (
        <div className="flex items-center gap-2 text-xs px-4 py-3 rounded-xl border" style={{ background: C.bg, borderColor: C.border, color: C.textSecondary }}>
          <Lock size={14} /> {t("You can view Treasury. Recording entries and batches needs the manage treasury permission.")}
        </div>
      )}

      {tab === "overview" && <OverviewTab o={o} canManage={canManage} onAdd={() => setDialog({ kind: "account" })} onClose={account => setDialog({ kind: "close", account })} />}
      {tab === "batches" && <BatchesTab overview={o} openAccounts={openAccounts} batchId={batchId} onDone={showToast}
        onOpen={id => setParams(id ? { tab: "batches", batch: String(id) } : { tab: "batches" })} />}
      {tab === "ledger" && <LedgerTab accounts={o.accounts} onDone={showToast} />}
      {tab === "reconciliation" && <ReconciliationTab accounts={o.accounts} today={o.today} onDone={showToast} />}

      {dialog?.kind === "account" && <AccountDialog {...dialogProps} />}
      {dialog?.kind === "entry" && <EntryDialog accounts={openAccounts} {...dialogProps} />}
      {dialog?.kind === "transfer" && <TransferDialog accounts={openAccounts} {...dialogProps} />}
      {dialog?.kind === "close" && <CloseAccountDialog account={dialog.account} onClose={dialogProps.onClose} onDone={showToast} />}
    </div>
  );
}

function OverviewTab({ o, canManage, onAdd, onClose }: {
  o: TreasuryOverview; canManage: boolean; onAdd: () => void; onClose: (a: TreasuryAccount) => void;
}) {
  const started = o.accounts.length > 0;
  return (
    <div className="space-y-4">
      {!started && <FirstRun canManage={canManage} onAdd={onAdd} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KPICard title={t("Cash in accounts")} value={started ? money(o.cash) : "—"} sub={t("From your own records, not a live bank feed")} icon={<Landmark size={15} />} accent={C.green} />
        <KPICard title={t("Owed")} value={money(o.owed.total)}
          sub={`${t("Providers")} ${money(o.owed.provider_payouts)} · ${t("Marketers")} ${money(o.owed.marketer_withdrawals)} · ${t("Refunds")} ${money(o.owed.refunds)}`}
          icon={<HandCoins size={15} />} accent={C.orange} />
        <KPICard title={t("Payouts on hold")} value={money(o.on_hold.amount)} sub={`${t("Payouts")}: ${num(o.on_hold.count)} · ${t("included in owed")}`} icon={<PauseCircle size={15} />} accent={C.purple} />
        <KPICard title={t("Left after what is owed")} value={started ? money(o.after_owed) : "—"} sub={t("Cash minus owed")} icon={<Scale size={15} />} accent={o.after_owed < 0 ? C.red : C.blueMid} />
      </div>

      {started && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {o.accounts.map(a => <AccountCard key={a.id} account={a} canManage={canManage} onClose={() => onClose(a)} />)}
        </div>
      )}

      <div className="rounded-xl border p-4 flex items-start gap-3" style={{ background: C.card, borderColor: C.border }}>
        <Wallet size={18} color={C.orange} className="shrink-0 mt-0.5" />
        <div className="text-xs" style={{ color: C.textSecondary }}>
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="font-semibold" style={{ color: C.textPrimary }}>{t("Customer wallet balances")}</span>
            <span className="font-mono font-bold text-sm" style={{ color: C.textPrimary }}>{money(o.customer_wallets.total)}</span>
            {!o.customer_wallets.verified && <span className="px-2 py-0.5 rounded-full text-[11px] font-medium" style={{ background: C.orangeLight, color: C.orange }}>{t("Unverified")}</span>}
          </div>
          {t("Not counted above. These balances come from the customer app and are not matched to money ZeTime received.")}
        </div>
      </div>
    </div>
  );
}

function AccountCard({ account: a, canManage, onClose }: { account: TreasuryAccount; canManage: boolean; onClose: () => void }) {
  const check = a.last_check;
  return (
    <div className="rounded-xl border p-4 space-y-3" style={{ background: C.card, borderColor: C.border, opacity: a.closed_at ? 0.65 : 1 }}>
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: C.blueLight, color: C.blueMid }}><AccountIcon type={a.type} /></div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold truncate" style={{ color: C.textPrimary }} dir="auto">{a.name}</div>
          <div className="text-[11px]" style={{ color: C.textMuted }}>{t(ACCOUNT_TYPE_LABELS[a.type])}{a.last4 && <> · <span dir="ltr">·· {a.last4}</span></>}</div>
        </div>
        {a.closed_at ? <StatusBadge status="closed" /> : canManage && a.balance === 0 && (
          <button onClick={onClose} className="text-[11px] hover:underline" style={{ color: C.textSecondary }}>{t("Close account")}</button>
        )}
      </div>
      <div className="text-xl font-bold font-mono" style={{ color: C.textPrimary }}>{money(a.balance)}</div>
      <div className="text-[11px] space-y-0.5" style={{ color: C.textMuted }}>
        <div>{t("Opening balance")}: {money(a.opening_balance)} · {day(a.opening_date)}</div>
        <div style={{ color: check && check.difference !== 0 ? C.orange : undefined }}>
          {check ? <>{t("Last statement check")}: {day(check.statement_date)} · {check.difference === 0 ? t("Matches") : `${t("Difference")} ${money(check.difference)}`}</>
            : t("Never checked against a statement")}
        </div>
      </div>
    </div>
  );
}

function FirstRun({ canManage, onAdd }: { canManage: boolean; onAdd: () => void }) {
  const steps = [
    "Add each bank account, mobile wallet and cash box with what it holds today.",
    "Record money in and out as it happens at the bank.",
    "Pay providers and marketers in batches that a second admin approves.",
  ];
  return (
    <div className="rounded-xl border p-6 space-y-4" style={{ background: C.card, borderColor: C.border }}>
      <div>
        <h2 className="text-base font-semibold" style={{ color: C.textPrimary }}>{t("Start your treasury record")}</h2>
        <p className="text-xs mt-1" style={{ color: C.textSecondary }}>
          {t("Treasury is where your finance team records ZeTime's own money. No bank or payment gateway is connected, so nothing here moves money.")}
        </p>
      </div>
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2 text-xs" style={{ color: C.textPrimary }}>
            <span className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0" style={{ background: C.goldLight, color: C.gold }}>{i + 1}</span>{t(s)}
          </li>
        ))}
      </ol>
      <Notice>{t("Once you add an account, completing a payout on the Payouts page asks which account paid it.")}</Notice>
      {canManage && <PrimaryBtn small onClick={onAdd}><Plus size={13} /> {t("Add the first account")}</PrimaryBtn>}
    </div>
  );
}
