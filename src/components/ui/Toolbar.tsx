// Small building blocks for list toolbars: period switch and filter selects.
import React from "react";
import { Calendar, RefreshCw } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";

export function PeriodSwitch<P extends string>({ value, options, onChange }: {
  value: P;
  options: { key: P; label: string }[];
  onChange: (p: P) => void;
}) {
  return (
    <div className="flex items-center p-1 rounded-xl gap-1 border" style={{ borderColor: C.border, background: C.bg }}>
      <span className="text-[10px] font-bold uppercase tracking-wider px-2" style={{ color: C.textMuted }}>
        <Calendar size={12} className="inline me-1" />{t("Period")}
      </span>
      {options.map(p => (
        <button key={p.key} onClick={() => onChange(p.key)} aria-pressed={value === p.key}
          className="text-xs px-2.5 py-1 rounded-lg font-semibold transition-all"
          style={{ background: value === p.key ? C.gold : "transparent", color: value === p.key ? "#fff" : C.textSecondary }}>
          {t(p.label)}
        </button>
      ))}
    </div>
  );
}

export function RefreshButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} disabled={busy}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold"
      style={{ background: C.bg, borderColor: C.border, color: C.textPrimary }}>
      <RefreshCw size={13} className={busy ? "animate-spin" : ""} />
      <span className="hidden sm:inline">{t("Refresh")}</span>
    </button>
  );
}

export function FilterSelect<V extends string>({ value, onChange, options, label }: {
  value: V;
  onChange: (v: V) => void;
  options: { value: V; label: string }[];
  label: string;
}) {
  return (
    <select value={value} onChange={e => onChange(e.target.value as V)} aria-label={t(label)}
      className="px-3 py-2 rounded-lg border text-xs font-medium outline-none"
      style={{ borderColor: C.border, background: C.card, color: C.textPrimary }}>
      {options.map(o => <option key={o.value} value={o.value}>{t(o.label)}</option>)}
    </select>
  );
}

/** Pill tabs with an optional count badge per tab. */
export function CountTabs<K extends string>({ value, tabs, onChange }: {
  value: K;
  tabs: { key: K; label: string; count?: number | null }[];
  onChange: (k: K) => void;
}) {
  return (
    <div className="flex items-center gap-1 p-1 rounded-lg border w-fit" style={{ borderColor: C.border, background: C.card }}>
      {tabs.map(s => (
        <button key={s.key} onClick={() => onChange(s.key)} aria-pressed={value === s.key}
          className="px-3 py-1.5 rounded-md text-xs font-semibold"
          style={{ background: value === s.key ? C.gold : "transparent", color: value === s.key ? "#fff" : C.textSecondary }}>
          {t(s.label)}
          {s.count !== undefined && s.count !== null && <span className="ms-1 opacity-75">{s.count}</span>}
        </button>
      ))}
    </div>
  );
}
