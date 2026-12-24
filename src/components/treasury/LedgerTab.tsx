// The append-only ledger: filters, totals, CSV export of the filtered rows, and reversals.
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Download, Undo2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { IconBtn, SearchBar, SkeletonRow, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { FilterSelect } from "@/components/ui/Toolbar";
import { ActionChip } from "@/components/ui/DecisionDialog";
import { TreasuryEntryFilters, treasuryApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { money } from "@/api/format";
import type { TreasuryAccount, TreasuryCategory, TreasuryEntry } from "@/api/types";
import { TextActionDialog } from "./dialogs";
import { CATEGORY_LABELS, accountLabel, day, treasuryError } from "./shared";

export function LedgerTab({ accounts, onDone }: { accounts: TreasuryAccount[]; onDone: (msg: string) => void }) {
  const navigate = useNavigate();
  const canManage = useAuth().can("dashboard.treasury.manage");
  const [account, setAccount] = useState("");
  const [direction, setDirection] = useState<"" | "in" | "out">("");
  const [category, setCategory] = useState<"" | TreasuryCategory>("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reversing, setReversing] = useState<TreasuryEntry | null>(null);
  const filters: TreasuryEntryFilters = {
    account_id: account ? Number(account) : undefined, direction: direction || undefined, category: category || undefined,
    from: from || undefined, to: to || undefined, search: useDebounced(search).trim() || undefined,
  };
  const list = useQuery({ queryKey: ["treasury", "entries", filters, page], queryFn: () => treasuryApi.entries({ ...filters, page }), placeholderData: keepPreviousData });
  const exporting = useMutation({ mutationFn: () => treasuryApi.exportEntries(filters), onSuccess: downloadCsv, onError: e => onDone(treasuryError(e)) });
  const set = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };
  const dateInput = (label: string, value: string, onChange: (v: string) => void) => (
    <input type="date" aria-label={t(label)} title={t(label)} value={value} onChange={e => onChange(e.target.value)}
      className="px-3 py-2 rounded-lg border text-xs outline-none" style={{ borderColor: C.border, background: C.card, color: C.textPrimary }} />
  );
  const totals = list.data?.meta.totals;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <FilterSelect label="Account" value={account} onChange={set(setAccount)} options={[{ value: "", label: "All accounts" }, ...accounts.map(a => ({ value: String(a.id), label: accountLabel(a) }))]} />
        <FilterSelect label="Direction" value={direction} onChange={set(setDirection)} options={[{ value: "", label: "In and out" }, { value: "in", label: "Money in" }, { value: "out", label: "Money out" }]} />
        <FilterSelect label="Category" value={category} onChange={set(setCategory)}
          options={[{ value: "", label: "All categories" }, ...Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value: value as TreasuryCategory, label }))]} />
        {dateInput("From", from, set(setFrom))}
        {dateInput("To", to, set(setTo))}
        <SearchBar placeholder={t("Search by reference, note, entry ID…")} value={search} onChange={set(setSearch)} />
        <IconBtn icon={<Download size={12} />} label={t(exporting.isPending ? "Exporting…" : "Export CSV")} onClick={() => !exporting.isPending && exporting.mutate()} />
      </div>
      {totals && (
        <div className="flex gap-4 text-xs" style={{ color: C.textSecondary }}>
          <span>{t("Money in")}: <b className="font-mono" style={{ color: C.greenText }}>{money(totals.in)}</b></span>
          <span>{t("Money out")}: <b className="font-mono" style={{ color: C.red }}>{money(totals.out)}</b></span>
        </div>
      )}
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>{t("ID")}</Th><Th>{t("Date")}</Th><Th>{t("Account")}</Th><Th>{t("Category")}</Th><Th>{t("Amount")}</Th><Th>{t("Reference")}</Th><Th>{t("Recorded by")}</Th><Th>{t("Actions")}</Th></tr></thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} cols={8} />)
              : list.data.data.length === 0 ? <EmptyRow cols={8} label="No entries here." />
              : list.data.data.map(e => (
                <tr key={e.id}>
                  <Td mono>{e.id}</Td>
                  <Td><span className="text-xs whitespace-nowrap">{day(e.entry_date)}</span></Td>
                  <Td><span className="text-xs" dir="auto">{accountLabel(e.account)}</span></Td>
                  <Td>
                    <div className="text-xs">{t(CATEGORY_LABELS[e.category])}
                      {e.transfer_account && <span style={{ color: C.textMuted }}> · {t(e.direction === "out" ? "To" : "From")} <span dir="auto">{accountLabel(e.transfer_account)}</span></span>}</div>
                    {e.reversal_of && <Tag tone={C.purple}>{t("Reversal of")} #{e.reversal_of}</Tag>}
                    {e.reversed_by && <Tag tone={C.textMuted}>{t("Reversed by")} #{e.reversed_by}</Tag>}
                    {e.payout && <Tag tone={C.textMuted}>{t(e.payout.type === "provider" ? "Provider payout" : "Marketer withdrawal")} #{e.payout.id}</Tag>}
                  </Td>
                  <Td>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold whitespace-nowrap" style={{ color: e.direction === "in" ? C.greenText : C.red }}>
                      {e.direction === "in" ? <ArrowDownLeft size={12} aria-label={t("Money in")} /> : <ArrowUpRight size={12} aria-label={t("Money out")} />}{money(e.amount)}
                    </span>
                  </Td>
                  <Td>
                    <div className="text-xs font-mono" dir="auto">{e.reference ?? "—"}</div>
                    {e.batch ? <button className="text-[11px] hover:underline" style={{ color: C.blueMid }} dir="ltr" onClick={() => navigate(`/financial/treasury?tab=batches&batch=${e.batch!.id}`)}>{e.batch.reference}</button>
                      : e.note && <div className="text-[11px]" style={{ color: C.textMuted }} dir="auto">{e.note}</div>}
                  </Td>
                  <Td><span className="text-xs" dir="auto">{e.admin?.name ?? "—"}</span></Td>
                  <Td>{canManage && e.reversible
                    ? <ActionChip tone="red" onClick={() => setReversing(e)}><Undo2 size={12} />{t("Reverse")}</ActionChip>
                    : <span className="text-xs" style={{ color: C.textMuted }}>—</span>}</Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
      <p className="text-[11px]" style={{ color: C.textMuted }}>{t("Entries can't be edited or deleted. Entries that paid completed payouts can't be reversed; if that money comes back, record it as money in.")}</p>
      {reversing && (
        <TextActionDialog danger title="Reverse entry" subject={`#${reversing.id} · ${money(reversing.amount)}`} confirm="Reverse entry" done="Entry reversed."
          description={reversing.transfer_account ? "Writes opposite entries on both accounts of the transfer. This can be done once." : "Writes an opposite entry dated today; the original stays. This can be done once."}
          label="Reason" placeholder="e.g. Recorded twice" run={text => treasuryApi.reverseEntry(reversing.id, text)} onClose={() => setReversing(null)} onDone={onDone} />
      )}
    </div>
  );
}

function Tag({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className="block text-[11px]" style={{ color: tone }}>{children}</span>;
}

/** Quotes a cell and stops spreadsheet programs from running text that starts like a formula. */
function csvCell(value: string | number | null | undefined): string {
  const s = String(value ?? "");
  const safe = typeof value === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(rows: TreasuryEntry[]) {
  const header = ["ID", "Date", "Account", "Direction", "Category", "Amount (EGP)", "Reference", "Note", "Batch", "Reversal of", "Recorded by"].map(h => t(h));
  const lines = rows.map(e => [
    e.id, e.entry_date, accountLabel(e.account), t(e.direction === "in" ? "Money in" : "Money out"), t(CATEGORY_LABELS[e.category]),
    Number((e.direction === "in" ? e.amount : -e.amount).toFixed(2)), e.reference, e.note, e.batch?.reference, e.reversal_of, e.admin?.name,
  ]);
  // The byte order mark makes Excel read Arabic correctly.
  const csv = "\uFEFF" + [header, ...lines].map(r => r.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `zetime-treasury-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
