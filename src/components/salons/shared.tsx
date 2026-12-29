// Pieces shared by the beauty salon pages.
import React, { useState } from "react";
import { Star } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { Field } from "@/components/hr/shared";
import { LongText, useCatalogueAction } from "@/components/catalogue/shared";
import { FilterSelect } from "@/components/ui/Toolbar";
import { localized, num } from "@/api/format";
import type { SalonRef } from "@/api/types";

export const SALONS_URL = "/operations/salons";

/** Every salon list and count refreshes after a change. */
export const SALONS_KEY = "salons";

const REASON_ERROR = "Write a reason (at least 5 characters).";

export const salonLabel = (s: SalonRef | null | undefined): string => {
  if (!s) return "—";
  const name = localized(s.name);
  return name === "—" ? `#${s.id}` : name;
};

export function Rating({ rating }: { rating: { average: number | null; count: number } }) {
  if (rating.average === null) return <span style={{ color: C.textMuted }}>—</span>;
  return <span className="flex items-center gap-1 text-xs whitespace-nowrap"><Star size={11} fill={C.orange} color={C.orange} />{rating.average.toFixed(1)} ({num(rating.count)})</span>;
}

export function SalonFilter({ salons, value, onChange }: { salons: SalonRef[]; value: string; onChange: (v: string) => void }) {
  return (
    <FilterSelect label="Salon" value={value} onChange={onChange}
      options={[{ value: "all", label: "All salons" }, ...salons.map(s => ({ value: String(s.id), label: salonLabel(s) }))]} />
  );
}

/** Confirms a change that must be explained in the audit log. */
export function ReasonDialog({ title, description, confirmLabel, danger, run, done, onClose, onDone }: {
  title: string; description: string; confirmLabel: string; danger?: boolean;
  run: (reason: string) => Promise<unknown>; done: string; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [reason, setReason] = useState("");
  const a = useCatalogueAction(() => run(reason.trim()), () => { onDone(t(done)); onClose(); }, SALONS_KEY, { reason: REASON_ERROR });
  return (
    <ActionDialog open danger={danger} title={title} description={t(description)} confirmLabel={t(confirmLabel)} busy={a.busy} error={a.error} onClose={onClose}
      onConfirm={() => (reason.trim().length < 5 ? a.setError(t(REASON_ERROR)) : a.submit())}>
      <Field label="Reason" hint="Kept in the audit log."><LongText value={reason} onChange={setReason} maxLength={500} /></Field>
    </ActionDialog>
  );
}
