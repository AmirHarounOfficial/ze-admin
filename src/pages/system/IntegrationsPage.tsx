// Read-only status of third-party integrations, derived from the backend config. The API never
// returns keys or secrets — only whether they are set and non-secret identifiers.
import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, Cloud, CreditCard, Globe, Languages, Lock, Mail, Map as MapIcon, MessageSquare, Radio, Server, Hash, CheckCircle2, XCircle } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { Stat } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { RefreshButton } from "@/components/ui/Toolbar";
import { systemApi } from "@/api/endpoints";
import { num } from "@/api/format";
import type { IntegrationStatus } from "@/api/types";

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  push: <Bell size={15} />, realtime: <Radio size={15} />, sms: <MessageSquare size={15} />, email: <Mail size={15} />,
  maps: <MapIcon size={15} />, auth: <Lock size={15} />, content: <Languages size={15} />, finance: <Globe size={15} />,
  infrastructure: <Server size={15} />, monitoring: <Hash size={15} />,
};

const CATEGORY_LABELS: Record<string, string> = {
  push: "Push notifications", realtime: "Real-time", sms: "SMS & WhatsApp", email: "Email", maps: "Maps & routing",
  auth: "Sign-in", content: "Content", finance: "Currency", infrastructure: "Infrastructure", monitoring: "Monitoring",
};

export function IntegrationsPage() {
  const q = useQuery({ queryKey: ["system", "integrations"], queryFn: systemApi.integrations });

  if (q.isPending) return <LoadingBlock />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={t("Integrations checked")} value={d.summary.total} />
        <Stat label={t("Configured")} value={d.summary.configured} color={C.green} />
        <Stat label={t("Not configured")} value={d.summary.not_configured} color={C.orange} />
        <Stat label={t("Server environment")} value={d.environment} />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs px-4 py-2.5 rounded-xl border flex-1" style={{ background: C.bg, borderColor: C.border, color: C.textSecondary }}>
          <Lock size={14} className="shrink-0" />
          {t("Read from the server configuration. Keys and secrets are never shown; they are changed in the server environment, not here. No test messages are sent.")}
        </div>
        <RefreshButton busy={q.isFetching} onClick={() => q.refetch()} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {d.integrations.map(i => <IntegrationCard key={i.key} item={i} />)}

        <div className="rounded-xl border p-4 space-y-2" style={{ background: C.card, borderColor: C.border }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: C.bg, color: C.textSecondary }}><CreditCard size={15} /></div>
            <div className="flex-1">
              <div className="text-sm font-semibold" style={{ color: C.textPrimary }}>{t("Online payments")}</div>
              <div className="text-[11px]" style={{ color: C.textMuted }}>{t("Payments")}</div>
            </div>
            <Configured ok={d.payments.gateway_configured} />
          </div>
          <p className="text-xs" style={{ color: C.textSecondary }}>{t(d.payments.note)}</p>
          <div className="text-xs" style={{ color: C.textSecondary }}>
            {t("Payment methods recorded on service payments:")}{" "}
            {d.payments.methods_used.length
              ? d.payments.methods_used.map(m => <span key={m.method} className="font-mono me-2" style={{ color: C.textPrimary }}>{m.method} ({num(m.total)})</span>)
              : <span style={{ color: C.textMuted }}>{t("none yet")}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Configured({ ok }: { ok: boolean }) {
  return ok
    ? <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ background: C.greenLight, color: C.greenText }}><CheckCircle2 size={12} /> {t("Configured")}</span>
    : <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ background: C.orangeLight, color: C.orange }}><XCircle size={12} /> {t("Not configured")}</span>;
}

function IntegrationCard({ item }: { item: IntegrationStatus }) {
  return (
    <div className="rounded-xl border p-4 space-y-3" style={{ background: C.card, borderColor: C.border }}>
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: item.configured ? C.greenLight : C.bg, color: item.configured ? C.greenText : C.textSecondary }}>
          {CATEGORY_ICONS[item.category] ?? <Cloud size={15} />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold" style={{ color: C.textPrimary }}>{t(item.name)}</div>
          <div className="text-[11px]" style={{ color: C.textMuted }}>{t(CATEGORY_LABELS[item.category] ?? item.category)}</div>
        </div>
        <Configured ok={item.configured} />
      </div>
      <p className="text-xs" style={{ color: C.textSecondary }}>{t(item.purpose)}</p>
      <div className="rounded-lg border divide-y" style={{ borderColor: C.border }}>
        {item.details.map(d => (
          <div key={d.label} className="flex items-center justify-between px-3 py-1.5 text-xs" style={{ borderColor: C.border }}>
            <span style={{ color: C.textSecondary }}>{t(d.label)}</span>
            <span className="font-mono" dir="ltr" style={{ color: d.value === "not set" || d.value === "missing" || !d.value ? C.orange : C.textPrimary }}>
              {d.value === "set" ? t("set") : d.value === "not set" ? t("not set") : d.value === "present" ? t("present") : d.value === "missing" ? t("missing") : d.value ?? "—"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
