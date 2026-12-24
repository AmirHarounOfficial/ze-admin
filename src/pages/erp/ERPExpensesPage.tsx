// Company expenses: what is owed, what was paid, and the year by month, category and department.
import React, { useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { Download, Paperclip, Plus, SlidersHorizontal } from "lucide-react";
import { C, _lang } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { IconBtn, OutlineBtn, PrimaryBtn, SearchBar, SkeletonRow, Stat, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect } from "@/components/ui/Toolbar";
import { EmptyNote, Panel } from "@/components/service-modules/Panels";
import { Notice, accountLabel, day } from "@/components/treasury/shared";
import { nameOf } from "@/components/hr/shared";
import { ApprovalLimitDialog, ExpenseDialog } from "@/components/erp/expenseDialogs";
import { EXPENSE_CATEGORIES, erpError, useErpOptions } from "@/components/erp/shared";
import { erpApi, type ErpExpenseFilters } from "@/api/endpoints";
import { saveCsv } from "@/api/csv";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { money } from "@/api/format";
import type { ErpExpense, ExpenseCategory, ExpenseFilterStatus } from "@/api/types";

const selectCls = "px-3 py-2 rounded-lg border text-xs font-medium outline-none max-w-48";
const selectStyle = () => ({ borderColor: C.border, background: C.card, color: C.textPrimary });

export function ERPExpensesPage() {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const [query] = useSearchParams();
  const [status, setStatus] = useState<ExpenseFilterStatus | "">("");
  const [category, setCategory] = useState<ExpenseCategory | "">("");
  const [supplier, setSupplier] = useState(query.get("supplier") ?? "");
  const [department, setDepartment] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<"add" | "limit" | null>(null);
  const term = useDebounced(search);
  const filters: ErpExpenseFilters = {
    status: status || undefined, category: category || undefined, supplier_id: Number(supplier) || undefined, department_id: Number(department) || undefined,
    from: from || undefined, to: to || undefined, search: term || undefined,
  };
  const list = useQuery({ queryKey: ["erp", "expenses", filters, page], queryFn: () => erpApi.expenses({ ...filters, page }), placeholderData: keepPreviousData });
  const options = useErpOptions();
  const stats = useQuery({ queryKey: ["erp", "stats"], queryFn: erpApi.stats });
  const exporting = useMutation({ mutationFn: () => erpApi.exportExpenses(filters), onSuccess: exportCsv, onError: e => showToast(erpError(e)) });
  const reset = <V,>(set: (v: V) => void) => (v: V) => { set(v); setPage(1); };
  const limit = options.data?.approval_limit;
  const filtered = Object.values(filters).some(Boolean);

  return (
    <div className="space-y-4">
      <Owed />
      <div className="flex items-center gap-3 flex-wrap text-xs" style={{ color: C.textSecondary }}>
        <span className="flex-1 min-w-48">
          {options.data && (limit === null || limit === undefined
            ? t("Every expense needs approval by a second admin, because no approval limit is set.")
            : <>{t("Expenses above this amount need approval by a second admin")}: <b dir="ltr" style={{ color: C.textPrimary }}>{money(limit)}</b></>)}
        </span>
        {can("dashboard.erp.approve") && options.data && <OutlineBtn small onClick={() => setDialog("limit")}><SlidersHorizontal size={13} /> {t("Approval limit")}</OutlineBtn>}
        {can("dashboard.erp.manage") && <PrimaryBtn small onClick={() => setDialog("add")}><Plus size={13} /> {t("Add expense")}</PrimaryBtn>}
      </div>

      <div className="overflow-x-auto">
        <CountTabs value={status} onChange={reset(setStatus)} tabs={[
          { key: "", label: "All" }, { key: "to_approve", label: "To approve", count: stats.data?.to_approve || null }, { key: "unpaid", label: "Unpaid" },
          { key: "overdue", label: "Overdue", count: stats.data?.overdue || null }, { key: "paid", label: "Paid" }, { key: "cancelled", label: "Cancelled" },
        ]} />
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex-1 min-w-48"><SearchBar placeholder="Search by description, supplier or number…" value={search} onChange={reset(setSearch)} /></div>
        <FilterSelect value={category} onChange={reset(setCategory)} label="Category" options={[{ value: "" as const, label: "All categories" }, ...Object.entries(EXPENSE_CATEGORIES).map(([value, label]) => ({ value: value as ExpenseCategory, label }))]} />
        <select value={supplier} onChange={e => reset(setSupplier)(e.target.value)} aria-label={t("Supplier")} className={selectCls} style={selectStyle()}>
          <option value="">{t("All suppliers")}</option>
          {options.data?.suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={department} onChange={e => reset(setDepartment)(e.target.value)} aria-label={t("Department")} className={selectCls} style={selectStyle()}>
          <option value="">{t("All departments")}</option>
          {options.data?.departments.map(d => <option key={d.id} value={d.id}>{nameOf(d)}</option>)}
        </select>
        <input type="date" value={from} max={to || undefined} onChange={e => reset(setFrom)(e.target.value)} aria-label={t("Bills from")} title={t("Bills from")} className={selectCls} style={selectStyle()} />
        <input type="date" value={to} min={from || undefined} onChange={e => reset(setTo)(e.target.value)} aria-label={t("Bills until")} title={t("Bills until")} className={selectCls} style={selectStyle()} />
        <IconBtn icon={<Download size={12} />} label={exporting.isPending ? "Exporting…" : "Export CSV"} onClick={() => !exporting.isPending && exporting.mutate()} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>Expense</Th><Th>Category</Th><Th>Department</Th><Th>Bill date</Th><Th>Due</Th><Th>Amount</Th><Th>Status</Th></tr></thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending && [1, 2, 3].map(i => <SkeletonRow key={i} cols={7} />)}
            {list.data?.data.length === 0 && <EmptyRow cols={7} label={filtered ? "No expenses match." : "No expenses yet."} />}
            {list.data?.data.map(e => (
              <tr key={e.id} onClick={() => navigate(`/erp/expenses/${e.id}`)} className="cursor-pointer">
                <Td>
                  <button className="text-start min-w-44" onClick={ev => { ev.stopPropagation(); navigate(`/erp/expenses/${e.id}`); }}>
                    <span className="text-sm font-medium block"><bdi>{e.description}</bdi>{e.files.length > 0 && <Paperclip size={11} className="inline ms-1" aria-label={t("Has files")} />}</span>
                    <span className="text-[11px]" style={{ color: C.textMuted }}><bdi className="whitespace-nowrap">{e.reference}</bdi>{e.supplier && <> · <bdi>{e.supplier.name}</bdi></>}</span>
                  </button>
                </Td>
                <Td><span className="text-xs">{t(EXPENSE_CATEGORIES[e.category])}</span></Td>
                <Td><span className="text-xs" dir="auto">{e.department ? nameOf(e.department) : "—"}</span></Td>
                <Td><span className="text-xs whitespace-nowrap">{day(e.bill_date)}</span></Td>
                <Td><span className="text-xs whitespace-nowrap" style={{ color: e.overdue ? C.red : undefined }}>{day(e.due_date)}{e.overdue && <span className="block text-[11px]">{t("Overdue")}</span>}</span></Td>
                <Td><span className="font-mono text-sm font-semibold whitespace-nowrap">{money(e.amount)}</span></Td>
                <Td>
                  <StatusBadge status={e.status} />
                  {e.status === "draft" && <span className="text-[11px] block mt-0.5 whitespace-nowrap" style={{ color: C.textMuted }}>{t(e.needs_approval ? "Needs approval" : "Can be paid")}</span>}
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && list.data.meta.last_page > 1 && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}

      <YearSummary />

      {dialog === "add" && <ExpenseDialog onClose={() => setDialog(null)} onDone={(msg, saved) => { showToast(msg); navigate(`/erp/expenses/${saved.id}`); }} />}
      {dialog === "limit" && <ApprovalLimitDialog limit={limit ?? null} onClose={() => setDialog(null)} onDone={showToast} />}
    </div>
  );
}

function Owed() {
  // Owed and overdue cover every year, so any year gives the same figures.
  const s = useQuery({ queryKey: ["erp", "summary", new Date().getFullYear()], queryFn: () => erpApi.summary(new Date().getFullYear()) }).data;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Stat label="Still to pay" value={s ? money(s.owed.amount) : "—"} />
      <Stat label="Overdue" value={s ? money(s.overdue.amount) : "—"} color={s?.overdue.count ? C.red : undefined} />
    </div>
  );
}

function YearSummary() {
  const [year, setYear] = useState(new Date().getFullYear());
  const q = useQuery({ queryKey: ["erp", "summary", year], queryFn: () => erpApi.summary(year), placeholderData: keepPreviousData });
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  const s = q.data;
  const now = new Date().getFullYear();
  const month = (n: number) => new Intl.DateTimeFormat(_lang === "ar" ? "ar-EG" : "en", { month: "long" }).format(new Date(2026, n - 1, 15));
  return (
    <>
      <div className="flex items-center gap-3">
        <h2 className="text-base font-semibold flex-1" style={{ color: C.textPrimary }}>{t("Bills in")} {year}{s && <>: <span dir="ltr">{money(s.total)}</span></>}</h2>
        <select value={year} onChange={e => setYear(Number(e.target.value))} aria-label={t("Year")} className={selectCls} style={selectStyle()}>
          {[now, now - 1, now - 2].map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
      {s && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4" style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }}>
          <Breakdown title="By month" rows={s.months.map(m => ({ label: month(m.month), total: (Math.round(m.paid * 100) + Math.round(m.unpaid * 100)) / 100 }))} />
          <Breakdown title="By category" rows={s.by_category.map(c => ({ label: t(EXPENSE_CATEGORIES[c.category]), total: c.total }))} />
          <Breakdown title="By department" rows={s.by_department.map(d => ({ label: d.department ? nameOf(d.department) : t("No department"), total: d.total }))} />
        </div>
      )}
      <Notice>{t("Salaries aren't recorded here, so these totals are not the full cost of the company.")}</Notice>
    </>
  );
}

function Breakdown({ title, rows }: { title: string; rows: { label: string; total: number }[] }) {
  const shown = rows.filter(r => r.total > 0);
  const max = Math.max(...shown.map(r => r.total), 1);
  return (
    <Panel title={title}>
      {shown.length === 0 ? <EmptyNote label="No bills in this year." /> : (
        <div className="space-y-2.5 max-h-64 overflow-y-auto">
          {shown.map(r => (
            <div key={r.label}>
              <div className="flex justify-between gap-3 text-xs" style={{ color: C.textSecondary }}><span dir="auto">{r.label}</span><span className="font-mono whitespace-nowrap" style={{ color: C.textPrimary }}>{money(r.total)}</span></div>
              <div className="h-1.5 rounded-full mt-1 overflow-hidden" style={{ background: C.bg }}><div className="h-full rounded-full" style={{ width: `${(r.total / max) * 100}%`, background: C.gold }} /></div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

const STATUS_LABELS: Record<ErpExpense["status"], string> = { draft: "Draft", approved: "Approved", paid: "Paid", cancelled: "Cancelled" };

function exportCsv(rows: ErpExpense[]) {
  saveCsv("zetime-expenses",
    ["ID", "Bill date", "Due", "Description", "Category", "Supplier", "Tax registration number", "Department", "Invoice number", "Amount (EGP)", "VAT", "Tax withheld", "To pay", "Status", "Paid on", "Paid from", "Bank reference", "Entered by", "Approved by"].map(h => t(h)),
    rows.map(e => [
      e.reference, e.bill_date, e.due_date, e.description, t(EXPENSE_CATEGORIES[e.category]), e.supplier?.name, e.supplier?.tax_number, e.department && nameOf(e.department), e.invoice_number,
      e.amount, e.vat_amount, e.tax_withheld, e.payable, t(STATUS_LABELS[e.status]), e.payment?.date, e.payment && accountLabel(e.payment.account), e.payment?.reference, e.created_by?.name, e.approved_by?.name,
    ]));
}
