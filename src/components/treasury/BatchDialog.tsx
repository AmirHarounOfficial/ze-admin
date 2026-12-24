// Create or edit a draft payout batch: the paying account and the payouts it pays.
import React, { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { ActionDialog, FieldLabel, inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { SearchBar } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { treasuryApi } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { money } from "@/api/format";
import type { PayoutType, TreasuryAccount, TreasuryBatchDetail, TreasuryPayout } from "@/api/types";
import { useTreasuryAction } from "./dialogs";
import { AccountSelect, EarningsNote, sumAmounts } from "./shared";

interface Picked { type: PayoutType; id: number; amount: number; name: string }
const keyOf = (p: { type: PayoutType; id: number }) => `${p.type}:${p.id}`;

export function BatchDialog({ accounts, batch, onClose, onDone }: {
  accounts: TreasuryAccount[]; batch?: TreasuryBatchDetail; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [account, setAccount] = useState(batch ? String(batch.account.id) : accounts.length === 1 ? String(accounts[0].id) : "");
  const [note, setNote] = useState(batch?.note ?? "");
  const [picked, setPicked] = useState<Picked[]>(() => (batch?.items ?? []).map(i => ({ type: i.type, id: i.id, amount: i.amount, name: i.payout?.payee?.name ?? "—" })));
  const [type, setType] = useState<PayoutType>("provider");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const params = { type, state: "available" as const, search: useDebounced(search).trim() || undefined, page, per_page: 20 };
  const list = useQuery({ queryKey: ["treasury", "payouts", params], queryFn: () => treasuryApi.payouts(params), placeholderData: keepPreviousData });

  const total = sumAmounts(picked.map(p => p.amount));
  const balance = accounts.find(a => String(a.id) === account)?.balance;
  const chosen = new Set(picked.map(keyOf));
  const save = useTreasuryAction(() => treasuryApi.saveBatch(batch?.id ?? null, {
    account_id: Number(account), items: picked.map(p => ({ type: p.type, id: p.id })), note: note.trim() || undefined,
  }), batch ? "Batch updated." : "Batch created. Another admin has to approve it.", { onClose, onDone });

  const add = (p: TreasuryPayout) => setPicked(s => [...s, { type: p.type, id: p.id, amount: p.amount, name: p.payee?.name ?? "—" }]);
  const remove = (p: Picked) => setPicked(s => s.filter(x => keyOf(x) !== keyOf(p)));

  function confirm() {
    if (!account) return save.setError(t("Choose an account."));
    if (picked.length === 0 || picked.length > 200) return save.setError(t("Choose at least one payout, and at most 200."));
    save.submit();
  }

  return (
    <ActionDialog open wide title={batch ? `${t("Edit batch")}: ${batch.reference}` : t("New payout batch")}
      description={t("Pick the payouts to pay together. No money moves: after another admin approves, you make the transfer and record its reference.")}
      confirmLabel={batch ? t("Save") : t("Create batch")} busy={save.busy} error={save.error} onConfirm={confirm} onClose={onClose}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div><FieldLabel>{t("Pay from")}</FieldLabel><AccountSelect accounts={accounts} value={account} onChange={setAccount} />
          {balance !== undefined && (
            <div className="text-[11px] mt-1" style={{ color: total > balance ? C.orange : C.textMuted }}>
              {t("Balance")}: {money(balance)}{total > balance && <> · {t("Less than this batch. Record money in before paying it.")}</>}
            </div>
          )}</div>
        <div><FieldLabel>{t("Note (optional)")}</FieldLabel>
          <input value={note} onChange={e => setNote(e.target.value)} maxLength={500} dir="auto" className={inputCls} style={inputStyle()} /></div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <CountTabs value={type} onChange={v => { setType(v); setPage(1); }} tabs={[{ key: "provider", label: "Provider payouts" }, { key: "marketer", label: "Marketer withdrawals" }]} />
          <SearchBar placeholder={t("Search by name, phone, request ID…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        </div>
        {list.isPending ? <LoadingBlock height={90} /> : list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
          <div className="rounded-xl border max-h-[32vh] overflow-y-auto" style={{ borderColor: C.border }}>
            {list.data.data.length === 0 && (
              <p className="text-xs p-4 text-center" style={{ color: C.textMuted }}>{t("No pending payouts to add. Payouts on hold or in another open batch are not listed.")}</p>
            )}
            {list.data.data.map(p => (
              <div key={p.id} className="flex items-center gap-3 px-3 py-2 border-b last:border-b-0" style={{ borderColor: C.border }}>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium" style={{ color: C.textPrimary }}><span dir="auto">{p.payee?.name ?? "—"}</span> <span style={{ color: C.textMuted }}>#{p.id}</span></div>
                  <EarningsNote payout={p} />
                </div>
                <span className="text-xs font-mono font-semibold" style={{ color: C.textPrimary }}>{money(p.amount)}</span>
                <button type="button" disabled={chosen.has(keyOf(p))} onClick={() => add(p)}
                  className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded font-semibold"
                  style={{ background: C.blueLight, color: C.blueMid, opacity: chosen.has(keyOf(p)) ? 0.45 : 1 }}>
                  <Plus size={12} /> {chosen.has(keyOf(p)) ? t("Added") : t("Add")}
                </button>
              </div>
            ))}
          </div>
        )}
        {list.data && list.data.meta.last_page > 1 && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
      </div>

      <div className="rounded-xl border p-3" style={{ borderColor: C.border, background: C.bg }}>
        <div className="flex justify-between text-xs font-semibold mb-2" style={{ color: C.textPrimary }}>
          <span>{t("In this batch")} ({picked.length})</span><span className="font-mono">{money(total)}</span>
        </div>
        <div className="flex flex-wrap gap-1.5 max-h-[18vh] overflow-y-auto">
          {picked.map(p => (
            <span key={keyOf(p)} className="inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-md border" style={{ background: C.card, borderColor: C.border, color: C.textPrimary }}>
              <span dir="auto">{p.name}</span> #{p.id} · {money(p.amount)}
              <button type="button" onClick={() => remove(p)} aria-label={t("Remove")}><X size={11} color={C.red} /></button>
            </span>
          ))}
          {picked.length === 0 && <span className="text-[11px]" style={{ color: C.textMuted }}>{t("Nothing added yet.")}</span>}
        </div>
      </div>
    </ActionDialog>
  );
}
