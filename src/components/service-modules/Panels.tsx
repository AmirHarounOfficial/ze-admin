// Building blocks shared by the operations dashboards (service modules, food delivery,
// restaurants): titled panel, ranked row with a bar, and a status pipeline.
import React from "react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { StatusBadge } from "@/components/ui/CommonUI";
import { money, num } from "@/api/format";
import type { StatusGroup } from "@/api/types";

export const GROUP_COLORS: Record<StatusGroup, string> = { active: C.blueMid, completed: C.green, cancelled: C.red };

export function Panel({ title, subtitle, children, actions }: {
  title: string; subtitle?: string; children: React.ReactNode; actions?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border p-5" style={{ background: C.card, borderColor: C.border }}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-bold" style={{ color: C.textPrimary }}>{t(title)}</div>
          {subtitle && <div className="text-xs" style={{ color: C.textMuted }}>{t(subtitle)}</div>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function EmptyNote({ label = "No bookings in this period." }: { label?: string }) {
  return <div className="text-xs text-center py-6" style={{ color: C.textMuted }}>{t(label)}</div>;
}

/** One ranked row: label, bar of bookings (or orders), counts and GMV. */
export function RankRow({ label, sub, bookings, max, completed, cancelled, gmv, currency, extra, unit = "bookings" }: {
  label: string; sub?: string; bookings: number; max: number; completed: number; cancelled: number; gmv: number; currency: string;
  extra?: React.ReactNode; unit?: string;
}) {
  return (
    <div className="py-2 border-b last:border-b-0" style={{ borderColor: C.border }}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold truncate" style={{ color: C.textPrimary }} dir="auto" title={label}>{label}</div>
          {sub && <div className="text-[11px]" style={{ color: C.textMuted }} dir="auto">{sub}</div>}
        </div>
        <div className="text-end shrink-0">
          <div className="text-xs font-mono" style={{ color: C.textPrimary }}>{money(gmv, currency, true)}</div>
          <div className="text-[11px]" style={{ color: C.textMuted }}>
            {num(bookings)} {t(unit)} · {num(completed)} {t("completed")} · {num(cancelled)} {t("cancelled")}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-1.5">
        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: C.bg }}>
          <div className="h-full rounded-full" style={{ width: `${(bookings / max) * 100}%`, background: C.gold }} />
        </div>
        {extra}
      </div>
    </div>
  );
}

/** Group totals plus one bar per raw status. Rows can be made clickable (e.g. to filter a list). */
export function StatusPipeline({ title = "Status pipeline", subtitle, pipeline, totals, cancellationRate, emptyLabel, onPick }: {
  title?: string;
  subtitle?: string;
  pipeline: { status: string; group: StatusGroup; count: number }[];
  totals: Record<StatusGroup, number>;
  cancellationRate?: number | null;
  emptyLabel?: string;
  onPick?: (status: string) => void;
}) {
  const max = Math.max(1, ...pipeline.map(p => p.count));
  const empty = pipeline.every(p => p.count === 0);
  return (
    <Panel title={title} subtitle={subtitle}>
      <div className="grid grid-cols-3 gap-2 mb-4 text-center">
        {(["active", "completed", "cancelled"] as StatusGroup[]).map(g => (
          <div key={g} className="rounded-lg py-2" style={{ background: C.bg }}>
            <div className="text-base font-bold" style={{ color: GROUP_COLORS[g] }}>{num(totals[g])}</div>
            <div className="text-[10px] uppercase tracking-wide" style={{ color: C.textMuted }}>{t(g === "active" ? "Open" : g === "completed" ? "Completed" : "Cancelled")}</div>
          </div>
        ))}
      </div>
      {empty ? <EmptyNote label={emptyLabel} /> : (
        <div className="space-y-2">
          {pipeline.map(p => (
            <div key={p.status} className={`flex items-center gap-2 ${onPick ? "cursor-pointer hover:opacity-80" : ""}`}
              onClick={onPick ? () => onPick(p.status) : undefined}>
              <div className="w-36 shrink-0"><StatusBadge status={p.status} /></div>
              <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: C.bg }}>
                <div className="h-full rounded-full" style={{ width: `${(p.count / max) * 100}%`, background: GROUP_COLORS[p.group] }} />
              </div>
              <span className="w-10 text-end text-xs font-mono" style={{ color: C.textPrimary }}>{p.count}</span>
            </div>
          ))}
        </div>
      )}
      {cancellationRate !== null && cancellationRate !== undefined && (
        <div className="text-[11px] mt-3" style={{ color: C.textMuted }}>{t("Cancellation Rate")}: {cancellationRate}%</div>
      )}
    </Panel>
  );
}
