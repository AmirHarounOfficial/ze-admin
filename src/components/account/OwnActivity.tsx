// The signed-in admin's own audit trail (admin_action_logs), paged. Admins have no separate
// login/session log, so sign-ins are the "auth.login" entries of this trail.
import React, { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { C } from "@/theme";
import { t } from "@/i18n";
import { SkeletonRow, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { authApi } from "@/api/endpoints";
import { session } from "@/api/session";
import { actionLabel } from "@/api/permissions";
import { ago, dateTime } from "@/api/format";

/** Loads /auth/me and refreshes the cached profile (roles, 2FA state, last sign-in). */
export function useFreshProfile() {
  const me = useQuery({ queryKey: ["auth", "me"], queryFn: authApi.me });
  useEffect(() => {
    if (me.data) session.setAdmin(me.data);
  }, [me.data]);
  return me;
}

export function OwnActivity({ action, perPage = 15, emptyLabel = "No activity recorded yet." }: {
  action?: string; perPage?: number; emptyLabel?: string;
}) {
  const [page, setPage] = useState(1);
  const params = { action, page, per_page: perPage };
  const q = useQuery({ queryKey: ["auth", "activity", params], queryFn: () => authApi.activity(params), placeholderData: keepPreviousData });
  const cols = 4;

  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;

  return (
    <div className="space-y-3">
      <TableWrapper>
        <thead><tr><Th>{t("Action")}</Th><Th>{t("Record")}</Th><Th>{t("IP address")}</Th><Th>{t("When")}</Th></tr></thead>
        <tbody style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }}>
          {q.isPending ? Array.from({ length: 4 }).map((_, i) => <SkeletonRow key={i} cols={cols} />)
            : q.data.data.length === 0 ? <EmptyRow cols={cols} label={emptyLabel} />
            : q.data.data.map(r => (
              <tr key={r.id}>
                <Td>
                  <span className="block font-medium">{actionLabel(r.action)}</span>
                  <span className="block text-[11px] font-mono" style={{ color: C.textMuted }}>{r.action}</span>
                </Td>
                <Td>{r.subject_type ? <span className="font-mono text-xs">{t(r.subject_type)} #{r.subject_id ?? "—"}</span> : <span style={{ color: C.textMuted }}>—</span>}</Td>
                <Td><span className="font-mono text-xs" dir="ltr">{r.ip ?? "—"}</span></Td>
                <Td><span title={dateTime(r.created_at)}>{ago(r.created_at)}</span></Td>
              </tr>
            ))}
        </tbody>
      </TableWrapper>
      {q.data && q.data.meta.total > perPage && (
        <Pager page={q.data.meta.current_page} lastPage={q.data.meta.last_page} total={q.data.meta.total} onChange={setPage} />
      )}
    </div>
  );
}

/** Activity counters from the first page's meta (shared query cache with OwnActivity's first page). */
export function useActivityStats() {
  const params = { action: undefined, page: 1, per_page: 15 };
  return useQuery({ queryKey: ["auth", "activity", params], queryFn: () => authApi.activity(params) });
}
