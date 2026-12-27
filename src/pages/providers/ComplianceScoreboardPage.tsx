// Provider compliance: every provider account run through rule-based checks (identity, company papers, module
// documents, expiry, rating, cancellations) with a score = passed / applicable checks, documents and driver
// approval state, expiring documents and the latest verification decisions. Read-only; providers are approved,
// rejected or suspended from the verification queue / provider profile.
import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, FileText, Gauge, ShieldCheck, Truck } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { Avatar, KPICard, SearchBar, SkeletonRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { EmptyNote, Panel } from "@/components/service-modules/Panels";
import { providersApi, type ComplianceListParams } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { ago, codeLabel, date, num } from "@/api/format";
import type { ComplianceCheck, ComplianceProvider, ComplianceSummary, ProviderStatus } from "@/api/types";

const CHECK_LABELS: Record<ComplianceCheck, string> = {
  national_id: "National ID number",
  identity_docs: "ID images (front and back)",
  company_docs: "Commercial register and tax card",
  module_docs: "Required module documents",
  no_expired_docs: "No expired documents",
  rating: "Rating",
  cancellations: "Cancellation rate",
};

const ROLE_OPTIONS = [
  { value: "", label: "All roles" },
  { value: "company", label: "Company" },
  { value: "freelance", label: "Freelance" },
  { value: "handyman", label: "Handyman" },
  { value: "provider", label: "Provider" },
];

const DECISION_LABELS: Record<string, string> = {
  "provider.approve": "Approved",
  "provider.reject": "Rejected",
  "provider.suspend": "Suspended",
  "provider.reactivate": "Reactivated",
  "provider.document_approve": "Document approved",
  "provider.document_reject": "Document rejected",
};

const scoreColor = (s: number | null) => (s === null ? C.textMuted : s === 100 ? C.green : s >= 50 ? C.orange : C.red);

function checkLabel(key: ComplianceCheck, d?: ComplianceSummary) {
  if (key === "rating" && d) return `${t("Rating")} ≥ ${d.rules.min_rating}`;
  if (key === "cancellations" && d) return `${t("Cancellation rate")} < ${d.rules.max_cancel_rate}%`;
  return t(CHECK_LABELS[key]);
}

export function ComplianceScoreboardPage() {
  const summary = useQuery({ queryKey: ["providers", "compliance"], queryFn: providersApi.compliance });
  const d = summary.data;
  const [failing, setFailing] = useState<ComplianceCheck | "any" | "">("");

  return (
    <div className="space-y-6">
      <div className="p-3.5 rounded-2xl border flex items-center justify-between gap-3"
        style={{ background: C.card, borderColor: C.border }}>
        <div className="text-xs" style={{ color: C.textSecondary }}>
          {t("Score = checks passed out of the checks that apply to the provider. Status changes are made from the verification queue.")}
        </div>
        <RefreshButton busy={summary.isFetching} onClick={() => summary.refetch()} />
      </div>

      {summary.isPending ? <LoadingBlock label="Loading compliance…" height={130} /> : summary.isError ? (
        <ErrorBlock error={summary.error} onRetry={() => summary.refetch()} />
      ) : d && (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <KPICard title="Average score" value={d.providers.average_score === null ? "—" : `${d.providers.average_score}%`}
              sub={`${num(d.providers.total)} ${t("providers checked")}`} icon={<Gauge size={15} />} accent={C.gold} />
            <KPICard title="All checks passed" value={num(d.providers.all_passed)}
              sub={`${num(d.providers.bands.partial)} ${t("partly")} · ${num(d.providers.bands.low)} ${t("below 50%")}`}
              icon={<ShieldCheck size={15} />} accent={C.green} />
            <KPICard title="Awaiting verification" value={num(d.providers.by_status.pending ?? 0)}
              sub={`${num(d.providers.by_status.suspended ?? 0)} ${t("suspended")} · ${num(d.providers.by_status.rejected ?? 0)} ${t("rejected")}`}
              icon={<AlertTriangle size={15} />} accent={C.orange} />
            <KPICard title="Drivers pending approval" value={num(d.drivers.approval.pending ?? 0)}
              sub={`${num(d.drivers.total)} ${t("delivery drivers")} · ${num(d.drivers.approval.approved ?? 0)} ${t("approved")}`}
              icon={<Truck size={15} />} accent={C.purple} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Panel title="Checks" subtitle="Providers failing each check, out of those it applies to. Click to list them.">
              {d.checks.map(c => (
                <button key={c.key} onClick={() => setFailing(failing === c.key ? "" : c.key)} disabled={!c.applicable}
                  className="w-full text-start py-2 border-b last:border-b-0 disabled:opacity-60" style={{ borderColor: C.border }}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: failing === c.key ? C.gold : C.textPrimary }}>{checkLabel(c.key, d)}</span>
                    <span className="font-mono" style={{ color: c.failing ? C.red : C.textMuted }}>
                      {c.applicable ? `${num(c.failing)} / ${num(c.applicable)}` : t("not applicable")}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden mt-1.5" style={{ background: C.bg }}>
                    <div className="h-full rounded-full" style={{ width: c.applicable ? `${(c.failing / c.applicable) * 100}%` : 0, background: C.red }} />
                  </div>
                </button>
              ))}
            </Panel>
            <Panel title="Score rules" subtitle={`${t("Ratings and bookings of the last")} ${d.rules.window_days} ${t("days")}`}>
              <ul className="text-xs space-y-1.5" style={{ color: C.textSecondary }}>
                <li>• {t("National ID number and both ID images on the account.")}</li>
                <li>• {t("Companies: commercial register and tax card uploaded.")}</li>
                <li>• {t("Module documents: every document the provider's modules require is approved (only when a module requires documents).")}</li>
                <li>• {t("No uploaded document is expired (only when the provider uploaded documents).")}</li>
                <li>• {`${t("Average rating at least")} ${d.rules.min_rating} (${t("from")} ${d.rules.min_reviews} ${t("ratings")})`}</li>
                <li>• {`${t("Cancelled or no-show below")} ${d.rules.max_cancel_rate}% ${t("of closed bookings")} (${t("from")} ${d.rules.min_bookings} ${t("closed bookings")})`}</li>
                <li>• {t("A check that does not apply is left out of the score.")}</li>
              </ul>
            </Panel>
            <Panel title="Documents" subtitle="Module documents uploaded by providers and drivers">
              <DocRow label="Required document types" value={d.documents.required_types + d.documents.module_requirements} />
              <DocRow label="Provider uploads" value={d.documents.uploaded}
                sub={Object.entries(d.documents.by_status).map(([k, v]) => `${codeLabel(k)} ${num(v)}`).join(" · ")} />
              <DocRow label="Expired" value={d.documents.expired + d.drivers.documents_expired} danger />
              <DocRow label={`${t("Expiring within")} ${d.rules.expiring_days} ${t("days")}`} value={d.documents.expiring_soon + d.drivers.documents_expiring_soon} />
              <DocRow label="Driver documents" value={Object.values(d.drivers.documents).reduce((a, b) => a + b, 0)}
                sub={Object.entries(d.drivers.documents).map(([k, v]) => `${codeLabel(k)} ${num(v)}`).join(" · ")} />
              <DocRow label="Module applications" value={Object.values(d.documents.module_applications).reduce((a, b) => a + b, 0)}
                sub={Object.entries(d.documents.module_applications).map(([k, v]) => `${codeLabel(k)} ${num(v)}`).join(" · ")} />
              {d.documents.required_types + d.documents.module_requirements === 0 && (
                <div className="text-[11px] mt-2 flex gap-1.5" style={{ color: C.textMuted }}>
                  <FileText size={12} className="shrink-0 mt-0.5" />
                  {t("No module requires documents yet, so the module documents check applies to nobody.")}
                </div>
              )}
            </Panel>
          </div>
        </>
      )}

      <ProviderChecks summary={d} failing={failing} setFailing={setFailing} />

      {d && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <Panel title="Expiring and expired documents" subtitle={`${t("Expired or expiring within")} ${d.rules.expiring_days} ${t("days")}`}>
            {d.expiring.length === 0 ? <EmptyNote label="No document with an expiry date is due." /> : (
              <TableWrapper>
                <thead><tr><Th>{t("Owner")}</Th><Th>{t("Document")}</Th><Th>{t("Expires")}</Th><Th right>{t("Days left")}</Th></tr></thead>
                <tbody>
                  {d.expiring.map(e => (
                    <ExpiringRow key={`${e.owner}-${e.owner_id}-${e.document}-${e.expires_at}`} e={e} />
                  ))}
                </tbody>
              </TableWrapper>
            )}
          </Panel>
          <Panel title="Latest verification decisions" subtitle="Provider and document decisions made in this dashboard (audit log)">
            {d.decisions.length === 0 ? <EmptyNote label="No decisions recorded yet." /> : d.decisions.map(x => (
              <DecisionRow key={x.id} x={x} />
            ))}
          </Panel>
        </div>
      )}
    </div>
  );
}

function DocRow({ label, value, sub, danger }: { label: string; value: number; sub?: string; danger?: boolean }) {
  return (
    <div className="flex items-start justify-between py-1.5 border-b last:border-b-0 text-xs gap-3" style={{ borderColor: C.border }}>
      <div>
        <div style={{ color: C.textPrimary }}>{t(label)}</div>
        {sub && <div className="text-[11px]" style={{ color: C.textMuted }}>{sub}</div>}
      </div>
      <span className="font-mono font-semibold" style={{ color: danger && value ? C.red : C.textPrimary }}>{num(value)}</span>
    </div>
  );
}

function ExpiringRow({ e }: { e: ComplianceSummary["expiring"][number] }) {
  const navigate = useNavigate();
  const to = e.owner === "driver" ? `/staff/drivers/${e.owner_id}` : `/providers/registry/${e.owner_id}`;
  return (
    <tr className="cursor-pointer hover:bg-slate-500/5" onClick={() => navigate(to)}>
      <Td><div className="text-xs font-semibold" dir="auto">{e.name ?? `#${e.owner_id}`}</div>
        <div className="text-[11px]" style={{ color: C.textMuted }}>{t(e.owner === "driver" ? "Driver" : "Provider")}</div></Td>
      <Td><span className="text-xs">{codeLabel(e.document)}</span> <StatusBadge status={e.status} /></Td>
      <Td><span className="text-xs">{date(e.expires_at)}</span></Td>
      <Td right mono><span style={{ color: e.days_left < 0 ? C.red : e.days_left <= 7 ? C.orange : undefined }}>{e.days_left}</span></Td>
    </tr>
  );
}

function DecisionRow({ x }: { x: ComplianceSummary["decisions"][number] }) {
  const navigate = useNavigate();
  return (
    <div className="py-2 border-b last:border-b-0 text-xs" style={{ borderColor: C.border }}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="font-semibold" style={{ color: x.action.endsWith("reject") || x.action.endsWith("suspend") ? C.red : C.green }}>
            {t(DECISION_LABELS[x.action] ?? x.action)}
          </span>
          {x.provider && (
            <button className="ms-2 hover:underline" dir="auto" style={{ color: C.textPrimary }} onClick={() => navigate(`/providers/registry/${x.provider!.id}`)}>
              {x.provider.name ?? `#${x.provider.id}`}
            </button>
          )}
        </div>
        <span className="text-[11px] shrink-0" style={{ color: C.textMuted }}>{ago(x.created_at)}</span>
      </div>
      <div className="text-[11px] mt-0.5" style={{ color: C.textMuted }}>
        {x.admin && <span>{t("By")} {x.admin}</span>}
        {x.reason && <span dir="auto"> · {x.reason}</span>}
      </div>
    </div>
  );
}

function ProviderChecks({ summary, failing, setFailing }: {
  summary?: ComplianceSummary; failing: ComplianceCheck | "any" | ""; setFailing: (v: ComplianceCheck | "any" | "") => void;
}) {
  const navigate = useNavigate();
  const [status, setStatus] = useState<ProviderStatus | "">("");
  const [role, setRole] = useState("");
  const [sort, setSort] = useState<"score" | "newest">("score");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const params: ComplianceListParams = {
    status: status || undefined, role: role || undefined, failing: failing || undefined,
    search: debounced.trim() || undefined, sort, page, per_page: 20,
  };
  const list = useQuery({
    queryKey: ["providers", "compliance", "list", params],
    queryFn: () => providersApi.complianceProviders(params),
    placeholderData: keepPreviousData,
  });
  const reset = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };

  return (
    <Panel title="Providers" subtitle="Lowest score first. Open a provider to review documents or change its status.">
      <div className="flex items-center gap-2 flex-wrap mb-3">
        <SearchBar placeholder="Search by name, company, email, phone or ID…" value={search} onChange={reset(setSearch)} />
        <FilterSelect label="Status" value={status} onChange={reset(setStatus)} options={[
          { value: "", label: "All statuses" }, { value: "active", label: "Active" }, { value: "pending", label: "Pending" },
          { value: "suspended", label: "Suspended" }, { value: "rejected", label: "Rejected" },
        ]} />
        <FilterSelect label="Role" value={role} onChange={reset(setRole)} options={ROLE_OPTIONS} />
        <FilterSelect label="Failing check" value={failing} onChange={reset(setFailing)} options={[
          { value: "", label: "Any result" }, { value: "any", label: "Failing any check" },
          ...(Object.keys(CHECK_LABELS) as ComplianceCheck[]).map(k => ({ value: k, label: CHECK_LABELS[k] })),
        ]} />
        <FilterSelect label="Sort" value={sort} onChange={reset(setSort)} options={[
          { value: "score", label: "Lowest score first" }, { value: "newest", label: "Newest first" },
        ]} />
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <>
          <TableWrapper>
            <thead><tr>
              <Th>{t("Provider")}</Th><Th>{t("Status")}</Th><Th right>{t("Score")}</Th><Th>{t("Failing checks")}</Th>
              <Th right>{t("Rating")}</Th><Th right>{t("Cancellation rate")}</Th>
            </tr></thead>
            <tbody>
              {list.isPending ? <SkeletonRow cols={6} /> : list.data.data.length === 0 ? (
                <EmptyRow cols={6} label="No provider matches these filters." />
              ) : list.data.data.map(p => (
                <ProviderRow key={p.id} p={p} summary={summary} onOpen={() => navigate(`/providers/registry/${p.id}`)} />
              ))}
            </tbody>
          </TableWrapper>
          {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
        </>
      )}
    </Panel>
  );
}

function ProviderRow({ p, summary, onOpen }: { p: ComplianceProvider; summary?: ComplianceSummary; onOpen: () => void }) {
  return (
    <tr className="cursor-pointer hover:bg-slate-500/5" onClick={onOpen}>
      <Td>
        <div className="flex items-center gap-2">
          <Avatar name={p.name || "?"} />
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate" dir="auto">{p.name || `#${p.id}`}</div>
            <div className="text-[11px]" style={{ color: C.textMuted }}>
              {p.role ? codeLabel(p.role) : "—"}{p.city && <span dir="auto"> · {p.city}</span>}
            </div>
          </div>
        </div>
      </Td>
      <Td><StatusBadge status={p.status} /></Td>
      <Td right mono><span className="font-bold" style={{ color: scoreColor(p.score) }}>{p.score === null ? "—" : `${p.score}%`}</span></Td>
      <Td>
        {p.failing.length === 0 ? (
          <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: C.green }}><CheckCircle2 size={12} />{t("All applicable checks passed")}</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {p.failing.map(f => (
              <span key={f} className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: C.redLight, color: C.red }}>{checkLabel(f, summary)}</span>
            ))}
          </div>
        )}
      </Td>
      <Td right mono>{p.rating.count ? `${p.rating.average?.toFixed(2)} (${num(p.rating.count)})` : "—"}</Td>
      <Td right mono>{p.cancellation_rate === null ? "—" : `${p.cancellation_rate}% (${num(p.closed_bookings)})`}</Td>
    </tr>
  );
}
