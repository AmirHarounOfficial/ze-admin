// Monthly attributed subscribers (bars) with the commission they earned, used on the
// marketer detail and affiliate engine pages.
import React from "react";
import { C, _lang } from "@/theme";
import { t } from "@/i18n";
import { money, num } from "@/api/format";
import type { MarketerTrendPoint } from "@/api/types";

function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(_lang === "ar" ? "ar-EG" : "en-US", { month: "short" });
}

export function ReferralTrend({ points, currency }: { points: MarketerTrendPoint[]; currency: string }) {
  const max = Math.max(1, ...points.map(p => p.subscribers));
  const total = points.reduce((a, p) => a + p.subscribers, 0);

  if (total === 0) {
    return <div className="text-xs text-center py-6" style={{ color: C.textMuted }}>{t("No referrals in the last 12 months.")}</div>;
  }

  return (
    <div className="flex items-end gap-1.5 h-36 pt-2">
      {points.map(p => (
        <div key={p.month} className="flex-1 flex flex-col items-center justify-end gap-1 h-full min-w-0"
          title={`${p.month}: ${num(p.subscribers)} ${t("subscribers")} · ${money(p.profit, currency)}`}>
          {p.subscribers > 0 && <span className="text-[10px] font-mono" style={{ color: C.textSecondary }}>{num(p.subscribers)}</span>}
          <div className="w-full rounded-t" style={{ height: `${(p.subscribers / max) * 75}%`, minHeight: p.subscribers > 0 ? 3 : 1, background: p.subscribers > 0 ? C.gold : C.border }} />
          <span className="text-[10px] truncate" style={{ color: C.textMuted }}>{monthLabel(p.month)}</span>
        </div>
      ))}
    </div>
  );
}
