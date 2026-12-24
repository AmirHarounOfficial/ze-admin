// Approve / reject / suspend / reactivate a provider, with a reason dialog where needed.
import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle, PauseCircle, PlayCircle } from "lucide-react";
import { t } from "@/i18n";
import { PrimaryBtn, OutlineBtn } from "@/components/ui/CommonUI";
import { ActionDialog, FieldLabel, inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { providersApi, ProviderAction } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { useAuth } from "@/api/useAuth";
import type { ProviderStatus, ProviderSummary } from "@/api/types";

const COPY: Record<ProviderAction, { title: string; confirm: string; done: string; needsReason: boolean; danger: boolean; description: string }> = {
  approve: { title: "Approve provider", confirm: "Approve & Activate", done: "Provider approved. Their account is now active.", needsReason: false, danger: false, description: "The provider is notified and can start receiving bookings." },
  reject: { title: "Reject application", confirm: "Reject", done: "Application rejected. The provider was notified.", needsReason: true, danger: true, description: "The provider sees this reason in their app." },
  suspend: { title: "Suspend provider", confirm: "Suspend", done: "Provider suspended.", needsReason: true, danger: true, description: "The provider can no longer receive bookings until reactivated." },
  reactivate: { title: "Reactivate provider", confirm: "Reactivate", done: "Provider reactivated.", needsReason: false, danger: false, description: "The provider can receive bookings again." },
};

export function availableActions(status: ProviderStatus): ProviderAction[] {
  switch (status) {
    case "pending": return ["approve", "reject"];
    case "rejected": return ["approve"];
    case "active": return ["suspend"];
    case "suspended": return ["reactivate"];
  }
}

export function useProviderAction(onDone: (msg: string, provider: ProviderSummary) => void) {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const [pending, setPending] = useState<{ id: number; name: string; action: ProviderAction } | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (p: { id: number; action: ProviderAction; reason?: string }) => providersApi.changeStatus(p.id, p.action, p.reason),
    onSuccess: (provider, vars) => {
      queryClient.invalidateQueries({ queryKey: ["providers"] });
      queryClient.invalidateQueries({ queryKey: ["provider", String(vars.id)] });
      queryClient.invalidateQueries({ queryKey: ["overview"] });
      const msg = t(COPY[vars.action].done);
      setPending(null); setReason(""); setError(null);
      onDone(msg, provider);
    },
    onError: err => setError(err instanceof ApiError ? t(err.message) : t("Something went wrong")),
  });

  const allowed = (action: ProviderAction) =>
    can(action === "approve" || action === "reject" ? "dashboard.providers.verify" : "dashboard.providers.manage");

  function confirm() {
    if (!pending) return;
    const copy = COPY[pending.action];
    if (copy.needsReason && reason.trim().length < 3) { setError(t("Write a reason (at least 3 characters).")); return; }
    mutation.mutate({ id: pending.id, action: pending.action, reason: copy.needsReason ? reason.trim() : undefined });
  }

  const copy = pending ? COPY[pending.action] : null;
  const dialog = (
    <ActionDialog
      open={!!pending}
      title={copy ? `${t(copy.title)}: ${pending!.name}` : ""}
      description={copy ? t(copy.description) : undefined}
      confirmLabel={copy ? t(copy.confirm) : ""}
      danger={copy?.danger}
      busy={mutation.isPending}
      error={error}
      onConfirm={confirm}
      onClose={() => { if (!mutation.isPending) { setPending(null); setReason(""); setError(null); } }}>
      {copy?.needsReason && (
        <div>
          <FieldLabel>{t("Reason")}</FieldLabel>
          <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={1000} autoFocus
            className={inputCls} style={inputStyle()} />
        </div>
      )}
    </ActionDialog>
  );

  return {
    dialog,
    allowed,
    start: (provider: { id: number; name: string; company_name?: string | null }, action: ProviderAction) => {
      setError(null);
      setPending({ id: provider.id, name: provider.company_name || provider.name, action });
    },
  };
}

export function ProviderActionButtons({ provider, start, allowed, small }: {
  provider: ProviderSummary;
  start: (p: ProviderSummary, a: ProviderAction) => void;
  allowed: (a: ProviderAction) => boolean;
  small?: boolean;
}) {
  return (
    <>
      {availableActions(provider.status).filter(allowed).map(action => {
        const onClick = (e: React.MouseEvent) => { e.stopPropagation(); start(provider, action); };
        switch (action) {
          case "approve": return <PrimaryBtn key={action} small={small} onClick={onClick}><CheckCircle2 size={12} />{t("Approve")}</PrimaryBtn>;
          case "reject": return <PrimaryBtn key={action} small={small} danger onClick={onClick}><XCircle size={12} />{t("Reject")}</PrimaryBtn>;
          case "suspend": return <OutlineBtn key={action} small={small} onClick={onClick}><PauseCircle size={12} />{t("Suspend")}</OutlineBtn>;
          case "reactivate": return <PrimaryBtn key={action} small={small} onClick={onClick}><PlayCircle size={12} />{t("Reactivate")}</PrimaryBtn>;
        }
      })}
    </>
  );
}
