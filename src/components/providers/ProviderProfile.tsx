// Provider detail view shared by the verification queue and the registry.
import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, CheckCircle2, XCircle, DollarSign, FileText, ExternalLink, AlertTriangle } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import {
  BackBtn, Avatar, DetailHeader, KPICard, InfoCard, InfoRow, ModuleTag, StatusBadge, Tabs, OutlineBtn,
} from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { ActionDialog, FieldLabel, inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { ProviderActionButtons, useProviderAction } from "./ProviderActions";
import { providersApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { useAuth } from "@/api/useAuth";
import { date, localized, money, num } from "@/api/format";
import type { ProviderDocument } from "@/api/types";

export function ProviderProfile({ id, backTo }: { id: string; backTo: string }) {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const [tab, setTab] = useState("Profile");

  const provider = useQuery({ queryKey: ["provider", id], queryFn: () => providersApi.get(id) });
  const actions = useProviderAction((msg, p) => {
    showToast(msg);
    if (backTo === "/providers/queue" && p.status !== "pending") navigate(backTo);
  });

  if (provider.isPending) return <LoadingBlock label="Loading provider…" height={300} />;
  if (provider.isError) {
    return <div className="space-y-4"><BackBtn to={backTo} /><ErrorBlock error={provider.error} onRetry={() => provider.refetch()} /></div>;
  }

  const p = provider.data;
  const pendingDocs = p.documents.filter(d => d.status === "pending").length;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 flex-wrap">
        <BackBtn to={backTo} />
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {p.image_url ? <img src={p.image_url} alt="" className="w-11 h-11 rounded-full object-cover" /> : <Avatar name={p.name || "?"} size={44} />}
          <DetailHeader title={p.company_name || p.name} id={String(p.id)}
            subtitle={[p.role ? t(p.role) : null, p.city, `${t("Joined")} ${date(p.created_at)}`].filter(Boolean).join(" · ")}
            badge={p.status} />
        </div>
        <div className="flex gap-2">
          <ProviderActionButtons provider={p} start={actions.start} allowed={actions.allowed} />
        </div>
      </div>

      {p.reject_reason && (p.status === "rejected" || p.status === "suspended") && (
        <div className="flex items-start gap-2 px-4 py-3 rounded-xl text-sm" style={{ background: C.redLight, color: C.red }}>
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <span><b>{p.status === "rejected" ? t("Rejection reason") : t("Suspension reason")}:</b> {p.reject_reason}</span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard title={t("Bookings")} value={num(p.stats.bookings)} sub={t("All time")} icon={<Package size={15} />} accent={C.blueMid} />
        <KPICard title={t("Completed")} value={num(p.stats.completed)} sub={t("All time")} icon={<CheckCircle2 size={15} />} accent={C.green} />
        <KPICard title={t("Cancelled")} value={num(p.stats.cancelled)} sub={t("Cancelled or rejected")} icon={<XCircle size={15} />} accent={C.red} />
        <KPICard title={t("Revenue")} value={money(p.stats.revenue)} sub={t("Completed bookings")} icon={<DollarSign size={15} />} accent={C.gold} />
      </div>

      <div className="flex items-center gap-3">
        <Tabs tabs={["Profile", "Documents"]} active={tab} onChange={setTab} />
        {pendingDocs > 0 && (
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: C.orangeLight, color: C.orange }}>
            {pendingDocs} {t("documents awaiting review")}
          </span>
        )}
      </div>

      {tab === "Profile" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <InfoCard title={t("Business Information")}>
            <InfoRow label={t("Name")} value={p.name || "—"} />
            <InfoRow label={t("Company")} value={p.company_name ?? "—"} />
            <InfoRow label={t("Type")} value={p.role ? t(p.role) : "—"} />
            <InfoRow label={t("Current module")} value={p.module ? localized(p.module.name) : "—"} />
            <InfoRow label={t("Modules")} value={p.modules.length
              ? <div className="flex flex-wrap gap-1 justify-end">{p.modules.map(m => <ModuleTag key={m.id} label={localized(m.name)} />)}</div>
              : "—"} />
            <InfoRow label={t("Belongs to")} value={p.parent
              ? <button className="underline" onClick={() => navigate(`/providers/registry/${p.parent!.id}`)}>{p.parent.name}</button>
              : "—"} />
            <InfoRow label={t("Team size")} value={p.workers_count ?? "—"} />
            <InfoRow label={t("Experience")} value={p.years_of_experience ? `${p.years_of_experience} ${t("years")}` : "—"} />
            <InfoRow label={t("Payments accepted")} value={[p.payments.online && t("Online"), p.payments.cash && t("Cash")].filter(Boolean).join(" · ") || "—"} />
          </InfoCard>
          <InfoCard title={t("Contact & Identity")}>
            <InfoRow label={t("Email")} value={p.email ?? "—"} />
            <InfoRow label={t("Phone")} value={<span dir="ltr">{p.phone ?? "—"}</span>} mono />
            <InfoRow label={t("Address")} value={[p.address.details ?? p.address.street, p.address.city, p.address.state].filter(Boolean).join(", ") || "—"} />
            <InfoRow label={t("National ID")} value={p.national_id ?? "—"} mono />
            <InfoRow label={t("Tax number")} value={p.tax_number ?? "—"} mono />
            {p.location && (
              <InfoRow label={t("Location")} value={
                <a className="underline inline-flex items-center gap-1" target="_blank" rel="noreferrer"
                  href={`https://www.openstreetmap.org/?mlat=${p.location.lat}&mlon=${p.location.lng}#map=16/${p.location.lat}/${p.location.lng}`}>
                  {t("Open map")} <ExternalLink size={11} />
                </a>
              } />
            )}
            {p.bio && <p className="text-xs mt-3 leading-relaxed" style={{ color: C.textSecondary }}>{p.bio}</p>}
          </InfoCard>
        </div>
      )}

      {tab === "Documents" && <ProviderDocuments providerId={p.id} identity={p.identity_documents} documents={p.documents} />}

      {actions.dialog}
    </div>
  );
}

function ProviderDocuments({ providerId, identity, documents }: {
  providerId: number;
  identity: { key: string; label: string; url: string }[];
  documents: ProviderDocument[];
}) {
  const { can } = useAuth();
  const { showToast } = useOutletContext<RootCtx>();
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState<ProviderDocument | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const review = useMutation({
    mutationFn: (v: { doc: ProviderDocument; decision: "approve" | "reject"; reason?: string }) =>
      providersApi.reviewDocument(providerId, v.doc.id, v.decision, v.reason),
    onSuccess: (_docs, v) => {
      queryClient.invalidateQueries({ queryKey: ["provider", String(providerId)] });
      queryClient.invalidateQueries({ queryKey: ["providers"] });
      setRejecting(null); setReason(""); setError(null);
      showToast(v.decision === "approve" ? t("Document approved.") : t("Document rejected."));
    },
    onError: err => setError(err instanceof ApiError ? t(err.message) : t("Something went wrong")),
  });

  const canVerify = can("dashboard.providers.verify");

  return (
    <div className="space-y-4">
      <InfoCard title={t("Registration documents")}>
        {identity.length === 0 ? <p className="text-xs" style={{ color: C.textMuted }}>{t("No identity documents uploaded.")}</p> : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {identity.map(doc => (
              <a key={doc.key} href={doc.url} target="_blank" rel="noreferrer"
                className="rounded-lg border overflow-hidden block hover:opacity-90" style={{ borderColor: C.border }}>
                <img src={doc.url} alt={t(doc.label)} className="w-full h-28 object-cover" style={{ background: C.bg }} loading="lazy" />
                <div className="px-2 py-1.5 text-xs flex items-center justify-between" style={{ color: C.textSecondary }}>
                  {t(doc.label)} <ExternalLink size={11} />
                </div>
              </a>
            ))}
          </div>
        )}
      </InfoCard>

      <InfoCard title={t("Module documents")}>
        {documents.length === 0 ? <p className="text-xs" style={{ color: C.textMuted }}>{t("No module documents uploaded.")}</p> : (
          <div className="space-y-2">
            {documents.map(doc => (
              <div key={doc.id} className="flex items-center gap-3 p-3 rounded-lg border" style={{ borderColor: C.border }}>
                <FileText size={16} color={C.textMuted} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate" style={{ color: C.textPrimary }}>{localized(doc.name)}</div>
                  <div className="text-xs" style={{ color: C.textMuted }}>
                    {t("Uploaded")} {date(doc.uploaded_at)}{doc.expiry_date ? ` · ${t("Expires")} ${date(doc.expiry_date)}` : ""}
                  </div>
                </div>
                <StatusBadge status={doc.status} />
                {doc.url && <a href={doc.url} target="_blank" rel="noreferrer" className="text-xs underline" style={{ color: C.textSecondary }}>{t("View")}</a>}
                {canVerify && doc.status === "pending" && (
                  <div className="flex gap-1.5">
                    <OutlineBtn small onClick={() => review.mutate({ doc, decision: "approve" })}><CheckCircle2 size={12} />{t("Approve")}</OutlineBtn>
                    <OutlineBtn small onClick={() => { setError(null); setRejecting(doc); }}><XCircle size={12} />{t("Reject")}</OutlineBtn>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </InfoCard>

      <ActionDialog open={!!rejecting} title={t("Reject document")} description={rejecting ? localized(rejecting.name) : undefined}
        confirmLabel={t("Reject")} danger busy={review.isPending} error={error}
        onConfirm={() => {
          if (reason.trim().length < 3) { setError(t("Write a reason (at least 3 characters).")); return; }
          review.mutate({ doc: rejecting!, decision: "reject", reason: reason.trim() });
        }}
        onClose={() => { if (!review.isPending) { setRejecting(null); setReason(""); } }}>
        <div>
          <FieldLabel>{t("Reason")}</FieldLabel>
          <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} className={inputCls} style={inputStyle()} autoFocus />
        </div>
      </ActionDialog>
    </div>
  );
}
