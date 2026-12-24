// One expense: the bill, who approved and paid it, and its files.
import React, { useRef, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, Copy, Download, FileText, Pencil, Trash2, Undo2, Upload, Wallet, X } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { BackBtn, InfoCard, InfoRow, OutlineBtn, PrimaryBtn, StatusBadge } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { Notice, accountLabel, day } from "@/components/treasury/shared";
import { nameOf } from "@/components/hr/shared";
import { ApproveExpenseDialog, ExpenseDialog, ExpenseReasonDialog, PayExpenseDialog } from "@/components/erp/expenseDialogs";
import { EXPENSE_CATEGORIES, erpError, expenseActions, useErpAction } from "@/components/erp/shared";
import { erpApi } from "@/api/endpoints";
import { saveBlob } from "@/api/csv";
import { useAuth } from "@/api/useAuth";
import { dateTime, money, num } from "@/api/format";
import type { ErpExpense, ExpenseFile } from "@/api/types";

type Dialog = "edit" | "copy" | "approve" | "pay" | "undo" | "cancel";

export function ERPExpenseDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const q = useQuery({ queryKey: ["erp", "expense", id], queryFn: () => erpApi.expense(id) });

  if (q.isPending) return <LoadingBlock />;
  if (q.isError) return <div className="space-y-4"><BackBtn to="/erp/expenses" /><ErrorBlock error={q.error} onRetry={() => q.refetch()} /></div>;
  const e = q.data;
  const actions = expenseActions(e, can);
  const common = { expense: e, onClose: () => setDialog(null), onDone: showToast };
  const who = (admin: { name: string | null } | null, at: string | null) => (admin ? <><bdi>{admin.name ?? "—"}</bdi> · {dateTime(at)}</> : "—");

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <BackBtn to="/erp/expenses" />
        <div className="flex-1 min-w-48">
          <div className="flex items-center gap-2 flex-wrap"><h1 className="text-lg font-bold" dir="auto" style={{ color: C.textPrimary }}>{e.description}</h1><StatusBadge status={e.status} /></div>
          <div className="text-xs" style={{ color: C.textMuted }}><bdi>{e.reference}</bdi> · {t(EXPENSE_CATEGORIES[e.category])}</div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {actions.edit && <OutlineBtn small onClick={() => setDialog("edit")}><Pencil size={13} /> {t("Edit")}</OutlineBtn>}
          {actions.copy && <OutlineBtn small onClick={() => setDialog("copy")}><Copy size={13} /> {t("Copy to a new expense")}</OutlineBtn>}
          {actions.undo && <OutlineBtn small onClick={() => setDialog("undo")}><Undo2 size={13} /> {t("Undo payment")}</OutlineBtn>}
          {actions.cancel && <OutlineBtn small onClick={() => setDialog("cancel")}><X size={13} /> {t("Cancel expense")}</OutlineBtn>}
          {actions.approve && <PrimaryBtn small onClick={() => setDialog("approve")}><Check size={13} /> {t("Approve")}</PrimaryBtn>}
          {actions.pay && <PrimaryBtn small onClick={() => setDialog("pay")}><Wallet size={13} /> {t("Record payment")}</PrimaryBtn>}
        </div>
      </div>

      {e.needs_approval && <Notice>{t(e.is_own ? "You entered this expense, so another admin has to approve it before it is paid." : "This expense needs approval before it is paid.")}</Notice>}
      {e.overdue && <Notice tone="warn">{t("This bill is past its due date.")}</Notice>}
      {e.status === "cancelled" && <Notice tone="warn">{t("Cancelled")}: <bdi>{e.cancel_reason}</bdi></Notice>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <InfoCard title="Bill">
          <InfoRow label="Amount" value={<b dir="ltr">{money(e.amount)}</b>} />
          {e.vat_amount !== null && <InfoRow label="VAT in this amount" value={<span dir="ltr">{money(e.vat_amount)}</span>} />}
          {e.tax_withheld !== null && <InfoRow label="Tax withheld" value={<span dir="ltr">{money(e.tax_withheld)}</span>} />}
          {e.tax_withheld !== null && <InfoRow label="To pay" value={<b dir="ltr">{money(e.payable)}</b>} />}
          {e.original_amount !== null && <InfoRow label="Original amount" value={<span dir="ltr">{num(e.original_amount)} {e.original_currency}</span>} />}
          <InfoRow label="Supplier" value={<bdi>{e.supplier?.name ?? "—"}</bdi>} />
          <InfoRow label="Department" value={<bdi>{e.department ? nameOf(e.department) : "—"}</bdi>} />
          <InfoRow label="Invoice number" value={<bdi>{e.invoice_number ?? "—"}</bdi>} />
          <InfoRow label="Bill date" value={<span>{day(e.bill_date)}</span>} />
          <InfoRow label="Due date" value={<span>{day(e.due_date)}</span>} />
        </InfoCard>
        <div className="space-y-4">
          <InfoCard title="Approval and payment">
            <InfoRow label="Entered by" value={who(e.created_by, e.created_at)} />
            <InfoRow label="Approved by" value={who(e.approved_by, e.approved_at)} />
            {e.payment && <InfoRow label="Payment recorded by" value={<bdi>{e.payment.by?.name ?? "—"}</bdi>} />}
            {e.payment && <InfoRow label="Paid on" value={<span>{day(e.payment.date)}</span>} />}
            {e.payment && <InfoRow label="Paid from" value={<bdi>{accountLabel(e.payment.account)}</bdi>} />}
            {e.payment && <InfoRow label="Bank reference" value={<bdi>{e.payment.reference ?? "—"}</bdi>} />}
            {e.cancelled_by && <InfoRow label="Cancelled by" value={who(e.cancelled_by, e.cancelled_at)} />}
          </InfoCard>
          <Files expense={e} canAdd={actions.addFile} canRemove={actions.removeFile} onDone={showToast} />
        </div>
      </div>

      {dialog === "edit" && <ExpenseDialog {...common} />}
      {dialog === "copy" && <ExpenseDialog copyOf={e} onClose={() => setDialog(null)} onDone={(msg, saved) => { showToast(msg); navigate(`/erp/expenses/${saved.id}`); }} />}
      {dialog === "approve" && <ApproveExpenseDialog {...common} />}
      {dialog === "pay" && <PayExpenseDialog {...common} />}
      {(dialog === "undo" || dialog === "cancel") && <ExpenseReasonDialog kind={dialog} {...common} />}
    </div>
  );
}

function Files({ expense: e, canAdd, canRemove, onDone }: { expense: ErpExpense; canAdd: boolean; canRemove: boolean; onDone: (msg: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [removing, setRemoving] = useState<ExpenseFile | null>(null);
  const upload = useErpAction(() => erpApi.addExpenseFile(e.id, file!), () => { onDone(t("File added.")); setFile(null); });
  const remove = useErpAction(() => erpApi.removeExpenseFile(e.id, removing!.id), () => { onDone(t("File removed.")); setRemoving(null); });
  const download = useMutation({ mutationFn: (f: ExpenseFile) => erpApi.expenseFile(e.id, f.id).then(blob => saveBlob(blob, f.name)), onError: err => onDone(erpError(err)) });
  return (
    <InfoCard title="Invoice and receipts">
      {e.files.length === 0 && <p className="text-xs" style={{ color: C.textMuted }}>{t("No files yet.")}</p>}
      {e.files.map(f => (
        <div key={f.id} className="flex items-center gap-2 py-2 border-b last:border-b-0" style={{ borderColor: C.border }}>
          <FileText size={14} color={C.textMuted} className="shrink-0" />
          <span className="text-xs flex-1 min-w-0 truncate" dir="auto" style={{ color: C.textPrimary }} title={f.name}>{f.name}</span>
          <span className="text-[11px] whitespace-nowrap" style={{ color: C.textMuted }} dir="ltr">{num(Math.max(1, Math.round(f.size / 1024)))} KB</span>
          <button onClick={() => !download.isPending && download.mutate(f)} aria-label={`${t("Download")}: ${f.name}`} title={t("Download")} className="p-1.5 rounded hover:opacity-70"><Download size={14} color={C.blueMid} /></button>
          {canRemove && <button onClick={() => { remove.setError(null); setRemoving(f); }} aria-label={`${t("Remove")}: ${f.name}`} title={t("Remove")} className="p-1.5 rounded hover:opacity-70"><Trash2 size={14} color={C.red} /></button>}
        </div>
      ))}
      {canAdd && (
        <div className="mt-3">
          <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden" aria-label={t("Add a file")}
            onChange={ev => { upload.setError(null); setFile(ev.target.files?.[0] ?? null); ev.target.value = ""; }} />
          <OutlineBtn small onClick={() => input.current?.click()}><Upload size={13} /> {t("Add a file")}</OutlineBtn>
          <p className="text-[11px] mt-1.5" style={{ color: C.textMuted }}>{t("PDF or photo, up to 10 MB. Up to 5 files.")}</p>
        </div>
      )}
      {file && (
        <ActionDialog open title={t("Add a file")} confirmLabel={t("Upload")} busy={upload.busy} error={upload.error} onClose={() => setFile(null)}
          onConfirm={() => file.size > 10 * 1024 * 1024 ? upload.setError(t("Choose a PDF or a photo (JPG, PNG, WebP) up to 10 MB.")) : upload.submit()}
          description={t("Admins who can view expenses can download it.")}>
          <p className="text-sm break-all" dir="auto" style={{ color: C.textPrimary }}>{file.name}</p>
        </ActionDialog>
      )}
      {removing && (
        <ActionDialog open danger title={t("Remove file")} confirmLabel={t("Remove")} busy={remove.busy} error={remove.error} onClose={() => setRemoving(null)} onConfirm={remove.submit}
          description={t("The file is deleted. This can't be undone.")}>
          <p className="text-sm break-all" dir="auto" style={{ color: C.textPrimary }}>{removing.name}</p>
        </ActionDialog>
      )}
    </InfoCard>
  );
}
