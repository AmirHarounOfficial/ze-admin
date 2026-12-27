// Statement checks: the balance on a bank statement compared with the ledger on the same day.
import React, { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ClipboardCheck } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { PrimaryBtn, SkeletonRow, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { FilterSelect } from "@/components/ui/Toolbar";
import { treasuryApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { dateTime, money } from "@/api/format";
import type { TreasuryAccount } from "@/api/types";
import { CheckDialog } from "./dialogs";
import { accountLabel, day } from "./shared";

export function ReconciliationTab({ accounts, today, onDone }: { accounts: TreasuryAccount[]; today: string; onDone: (msg: string) => void }) {
  const canManage = useAuth().can("dashboard.treasury.manage");
  const [account, setAccount] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const params = { account_id: account ? Number(account) : undefined, page };
  const list = useQuery({ queryKey: ["treasury", "checks", params], queryFn: () => treasuryApi.checks(params), placeholderData: keepPreviousData });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <FilterSelect label="Account" value={account} onChange={v => { setAccount(v); setPage(1); }}
          options={[{ value: "", label: "All accounts" }, ...accounts.map(a => ({ value: String(a.id), label: accountLabel(a) }))]} />
        {canManage && accounts.length > 0 && <PrimaryBtn small onClick={() => setAdding(true)}><ClipboardCheck size={13} /> {t("Check against a statement")}</PrimaryBtn>}
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>{t("Statement date")}</Th><Th>{t("Account")}</Th><Th>{t("Statement balance")}</Th><Th>{t("Ledger balance")}</Th><Th>{t("Difference")}</Th><Th>{t("Note")}</Th><Th>{t("Checked by")}</Th></tr></thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 3 }).map((_, i) => <SkeletonRow key={i} cols={7} />)
              : list.data.data.length === 0 ? <EmptyRow cols={7} label="No statement checks yet." />
              : list.data.data.map(c => (
                <tr key={c.id}>
                  <Td><span className="text-xs whitespace-nowrap">{day(c.statement_date)}</span></Td>
                  <Td><span className="text-xs" dir="auto">{accountLabel(c.account)}</span></Td>
                  <Td mono>{money(c.statement_balance)}</Td>
                  <Td mono>{money(c.ledger_balance)}</Td>
                  <Td><span className="font-mono font-semibold" style={{ color: c.difference === 0 ? C.greenText : C.red }}>{c.difference === 0 ? t("Matches") : money(c.difference)}</span></Td>
                  <Td><span className="text-xs" dir="auto">{c.note ?? "—"}</span></Td>
                  <Td><div className="text-xs" dir="auto">{c.admin?.name ?? "—"}</div><div className="text-[11px]" style={{ color: C.textMuted }}>{dateTime(c.created_at)}</div></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
      <p className="text-[11px]" style={{ color: C.textMuted }}>
        {t("The difference is the statement minus the ledger when the check was made. To clear one, record the missing entry (a bank fee, for example) and check again.")}
      </p>
      {adding && <CheckDialog accounts={accounts} today={today} onClose={() => setAdding(false)} onDone={onDone} />}
    </div>
  );
}
