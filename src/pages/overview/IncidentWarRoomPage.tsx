// Incident board: items that need an operator, derived by the backend from live data with fixed rules
// (late or unaccepted food orders, bookings still open after their date, stuck parcels, driver emergency alerts,
// refunds and support tickets left waiting). Nothing is stored here: an item disappears when its record moves on.
// Read-only: each row opens the order / booking / refund / ticket page where it is handled.
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Flame, ShieldAlert, Siren } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { KPICard, SearchBar, StatusBadge, TableWrapper, Td, Th, SkeletonRow } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { operationsApi } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { ago, codeLabel, dateTime, duration, localized, money, num } from "@/api/format";
import type { Incident, IncidentSeverity, IncidentSummary, IncidentType } from "@/api/types";
import { opsVerticalColor, opsVerticalLabel, targetPath } from "@/components/operations/ops";

/** Label and the rule the backend applies ({n} = threshold in minutes from the summary). */
const TYPES: Record<IncidentType, { label: string; rule: string; threshold?: string }> = {
  emergency_alert: { label: "Driver emergency alert", rule: "A delivery driver raised an emergency alert that is still active." },
  unaccepted_food_order: { label: "Food order not accepted", rule: "Still new (not accepted by the restaurant) after {n} min.", threshold: "unaccepted_food_order" },
  late_food_order: { label: "Late food order", rule: "Not delivered by the promised time (order time + max estimate + delay; {n} min when no estimate).", threshold: "late_food_order_default_promise" },
  stale_service_booking: { label: "Service booking past its date", rule: "Home, car or roadside booking still open after its visit date." },
  stale_property_booking: { label: "Stay not closed", rule: "Still pending or confirmed after check-in, or checked in after check-out." },
  stale_reservation: { label: "Reservation past its date", rule: "Table reservation still open after its date." },
  stale_salon_booking: { label: "Salon appointment past its date", rule: "Beauty salon appointment still open after its date." },
  stuck_parcel: { label: "Stuck parcel", rule: "Open parcel with no status change for {n} min.", threshold: "stuck_parcel" },
  pending_refund: { label: "Refund waiting", rule: "Refund request pending for more than {n} min.", threshold: "pending_refund" },
  support_waiting: { label: "Customer waiting on support", rule: "Open ticket whose last message is the customer's, unanswered for {n} min.", threshold: "support_waiting" },
};

const SEVERITY_COLOR: Record<IncidentSeverity, string> = { critical: C.red, high: C.orange, moderate: C.blueMid };

type SeverityTab = "all" | IncidentSeverity;

function ruleText(type: IncidentType, summary?: IncidentSummary): string {
  const def = TYPES[type];
  const n = def.threshold ? summary?.thresholds[def.threshold] : undefined;
  return t(def.rule).replace("{n}", n !== undefined ? num(n) : "—");
}

export function IncidentWarRoomPage() {
  const navigate = useNavigate();
  const [severity, setSeverity] = useState<SeverityTab>("all");
  const [type, setType] = useState<"all" | IncidentType>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const term = useDebounced(search.trim());

  const params = { severity: severity === "all" ? undefined : severity, type: type === "all" ? undefined : type, search: term || undefined, page, per_page: 25 };
  const q = useQuery({
    queryKey: ["operations", "incidents", params],
    queryFn: () => operationsApi.incidents(params),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const summary = q.data?.summary;
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  const open = (i: Incident) => {
    const path = targetPath(i.target);
    if (path) navigate(path);
  };

  return (
    <div className="space-y-5">
      {q.isError && !q.data ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
          <KPICard title={t("Open incidents")} value={summary ? num(summary.total) : "…"} sub={t("Across every rule below")} icon={<ShieldAlert size={15} />} accent={C.sidebar} />
          <KPICard title={t("Critical")} value={summary ? num(summary.by_severity.critical) : "…"} sub={t("Emergencies and badly late orders")} icon={<Siren size={15} />} accent={C.red} />
          <KPICard title={t("High")} value={summary ? num(summary.by_severity.high) : "…"} sub={t("Committed work left open")} icon={<Flame size={15} />} accent={C.orange} />
          <KPICard title={t("Moderate")} value={summary ? num(summary.by_severity.moderate) : "…"} sub={t("Needs a follow-up")} icon={<AlertTriangle size={15} />} accent={C.blueMid} />
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {summary.by_type.map(bt => {
            const active = type === bt.type;
            return (
              <button key={bt.type} onClick={() => reset(setType)(active ? "all" : bt.type)} aria-pressed={active}
                className="text-start rounded-2xl border p-3.5 transition-colors"
                style={{ background: active ? C.goldLight : C.card, borderColor: active ? C.gold : C.border }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold" style={{ color: C.textPrimary }}>{t(TYPES[bt.type].label)}</span>
                  <span className="text-lg font-bold font-mono" style={{ color: bt.count ? SEVERITY_COLOR[bt.critical ? "critical" : bt.high ? "high" : "moderate"] : C.textMuted }}>
                    {num(bt.count)}
                  </span>
                </div>
                <div className="text-[11px] mt-1" style={{ color: C.textMuted }}>{ruleText(bt.type, summary)}</div>
                {bt.count > 0 && (
                  <div className="flex gap-2 mt-2 text-[10px] font-semibold">
                    {(["critical", "high", "moderate"] as IncidentSeverity[]).filter(s => bt[s] > 0).map(s => (
                      <span key={s} style={{ color: SEVERITY_COLOR[s] }}>{num(bt[s])} {codeLabel(s)}</span>
                    ))}
                    {bt.truncated && <span style={{ color: C.textMuted }}>{t("(first rows only)")}</span>}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <CountTabs value={severity} onChange={reset(setSeverity)} tabs={[
          { key: "all", label: "All", count: summary?.total ?? null },
          { key: "critical", label: "Critical", count: summary?.by_severity.critical ?? null },
          { key: "high", label: "High", count: summary?.by_severity.high ?? null },
          { key: "moderate", label: "Moderate", count: summary?.by_severity.moderate ?? null },
        ]} />
        <div className="flex items-center gap-2 flex-wrap">
          <div className="w-64"><SearchBar placeholder={t("Reference, customer, provider…")} value={search} onChange={reset(setSearch)} /></div>
          <FilterSelect value={type} onChange={reset(setType)} label="Incident type"
            options={[{ value: "all", label: "All types" }, ...(Object.keys(TYPES) as IncidentType[]).map(k => ({ value: k, label: TYPES[k].label }))]} />
          {summary && <span className="text-[11px]" style={{ color: C.textMuted }}>{t("Updated")} {ago(summary.generated_at)}</span>}
          <RefreshButton busy={q.isFetching} onClick={() => q.refetch()} />
        </div>
      </div>

      <TableWrapper>
        <thead>
          <tr>
            <Th>{t("Severity")}</Th><Th>{t("Incident")}</Th><Th>{t("Vertical")}</Th><Th>{t("Status")}</Th>
            <Th>{t("Customer")}</Th><Th>{t("Assigned")}</Th><Th>{t("Overdue for")}</Th><Th> </Th>
          </tr>
        </thead>
        <tbody>
          {q.isPending ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} cols={8} />)
            : (q.data?.data.length ?? 0) === 0 ? <EmptyRow cols={8} label="No open incidents match these filters." />
            : q.data!.data.map(i => <IncidentRow key={i.key} incident={i} onOpen={() => open(i)} />)}
        </tbody>
      </TableWrapper>
      {q.data && q.data.meta.last_page > 1 && (
        <Pager page={q.data.meta.current_page} lastPage={q.data.meta.last_page} total={q.data.meta.total} onChange={setPage} />
      )}
    </div>
  );
}

function IncidentRow({ incident: i, onOpen }: { incident: Incident; onOpen: () => void }) {
  const title = i.title ? (i.type === "emergency_alert" ? codeLabel(String(i.title)) : localized(i.title)) : null;
  const path = targetPath(i.target);
  return (
    <tr className={path ? "cursor-pointer hover:bg-slate-500/5" : ""} onClick={path ? onOpen : undefined}>
      <Td><StatusBadge status={i.severity} /></Td>
      <Td>
        <div className="text-xs font-semibold" style={{ color: C.textPrimary }}>{t(TYPES[i.type].label)}</div>
        <div className="text-[11px] flex items-center gap-1.5" style={{ color: C.textMuted }}>
          {i.reference && <span className="font-mono">{i.reference}</span>}
          {title && title !== "—" && <span className="truncate max-w-[220px]" dir="auto" title={title}>{title}</span>}
        </div>
        {i.amount !== null && <div className="text-[11px] font-mono" style={{ color: C.textSecondary }}>{money(i.amount, i.currency)}</div>}
      </Td>
      <Td>
        {i.vertical
          ? <span className="inline-flex items-center gap-1.5 text-xs"><span className="w-2 h-2 rounded-full" style={{ background: opsVerticalColor(i.vertical) }} />{opsVerticalLabel(i.vertical)}</span>
          : <span className="text-xs" style={{ color: C.textMuted }}>{t("Support")}</span>}
      </Td>
      <Td>{i.status ? <StatusBadge status={i.status} /> : "—"}</Td>
      <Td>
        <div className="text-xs" dir="auto">{i.customer?.name ?? "—"}</div>
        {i.customer?.phone && <div className="text-[11px] font-mono" dir="ltr" style={{ color: C.textMuted }}>{i.customer.phone}</div>}
      </Td>
      <Td>
        {i.party ? (
          <>
            <div className="text-xs" dir="auto">{i.party.name ?? "—"}</div>
            <div className="text-[11px]" style={{ color: C.textMuted }}>
              {codeLabel(i.party.role)}{i.party.phone && <span className="font-mono ms-1" dir="ltr">{i.party.phone}</span>}
            </div>
          </>
        ) : <span className="text-xs" style={{ color: C.textMuted }}>{t("Unassigned")}</span>}
      </Td>
      <Td>
        <div className="text-xs font-semibold" style={{ color: SEVERITY_COLOR[i.severity] }}>{duration(i.overdue_minutes)}</div>
        <div className="text-[11px]" style={{ color: C.textMuted }} title={dateTime(i.since)}>{t("since")} {dateTime(i.since)}</div>
      </Td>
      <Td>{path && <ArrowRight size={14} className="rtl:rotate-180" style={{ color: C.textMuted }} />}</Td>
    </tr>
  );
}
