// Promotional push notifications to customers who switched promotions on in the app.
import React, { useState } from "react";
import { useOutletContext } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Ban, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { OutlineBtn, PrimaryBtn, SkeletonRow, Stat, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { Field, Text } from "@/components/hr/shared";
import { LongText, Note, useCatalogueAction } from "@/components/catalogue/shared";
import { marketingApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { dateTime, num } from "@/api/format";
import type { PushCampaign } from "@/api/types";

type Action = "send" | "cancel" | "delete";
const RUNNING = ["queued", "sending"];

export function PushCampaignsPage() {
  const { showToast } = useOutletContext<RootCtx>();
  const canSend = useAuth().can("dashboard.marketing.push.send");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<PushCampaign | "new" | null>(null);
  const [acting, setActing] = useState<{ campaign: PushCampaign; action: Action } | null>(null);
  const q = useQuery({
    queryKey: ["marketing", "campaigns", page], queryFn: () => marketingApi.campaigns(page), placeholderData: keepPreviousData,
    refetchInterval: query => (query.state.data?.data.some(c => RUNNING.includes(c.status)) ? 5000 : false),
  });
  const cols = canSend ? 6 : 5;
  const reach = q.data?.meta.reach;

  return (
    <div className="space-y-4">
      <div className="flex items-stretch justify-between gap-3 flex-wrap">
        <div className="min-w-56"><Stat label={t("Phones you can reach")} value={reach === undefined ? "…" : num(reach)} color={C.green} /></div>
        {canSend && <div className="self-end"><PrimaryBtn small onClick={() => setEditing("new")}><Plus size={13} /> {t("New campaign")}</PrimaryBtn></div>}
      </div>
      <p className="text-xs" style={{ color: C.textSecondary }}>{t("Campaigns only go to customers who switched promotions on in the app's notification settings. It is off until they do.")}</p>
      {q.data && !q.data.meta.ready && <Note>{t("Push notifications are not set up on the server, so campaigns can be written but not sent.")}</Note>}
      {q.isError ? <ErrorBlock error={q.error} onRetry={() => q.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>Message</Th><Th>Status</Th><Th>Phones</Th><Th>Sent by</Th><Th>Date</Th>{canSend && <Th>Actions</Th>}</tr></thead>
          <tbody style={{ opacity: q.isPlaceholderData ? 0.6 : 1 }}>
            {q.isPending && [1, 2].map(i => <SkeletonRow key={i} cols={cols} />)}
            {q.data?.data.length === 0 && <EmptyRow cols={cols} label="No campaigns yet." />}
            {q.data?.data.map(c => (
              <tr key={c.id}>
                <Td>
                  <div className="max-w-md">
                    <div className="text-sm font-semibold" dir="auto">{c.title}</div>
                    <div className="text-xs whitespace-pre-wrap" dir="auto" style={{ color: C.textSecondary }}>{c.body}</div>
                    {c.error && <div className="text-[11px] mt-1" style={{ color: C.red }}>{t(c.error)}</div>}
                  </div>
                </Td>
                <Td><StatusBadge status={c.status} /></Td>
                <Td>
                  {c.recipients === null ? "—" : (
                    <div className="text-xs whitespace-nowrap">
                      <div>{num(c.delivered)} / {num(c.recipients)} {t("accepted")}</div>
                      {c.failed > 0 && <div style={{ color: C.red }}>{num(c.failed)} {t("not reachable")}</div>}
                    </div>
                  )}
                </Td>
                <Td>{c.sent_by ?? "—"}</Td>
                <Td><span className="text-xs whitespace-nowrap">{dateTime(c.started_at ?? c.created_at)}</span></Td>
                {canSend && (
                  <Td>
                    <div className="flex gap-1.5 flex-wrap">
                      {c.can_send && <OutlineBtn small onClick={() => setActing({ campaign: c, action: "send" })}><Send size={12} /> {t(c.status === "draft" ? "Send" : "Continue")}</OutlineBtn>}
                      {(RUNNING.includes(c.status) || c.status === "failed") && <OutlineBtn small onClick={() => setActing({ campaign: c, action: "cancel" })}><Ban size={12} /> {t("Stop")}</OutlineBtn>}
                      {c.status === "draft" && <>
                        <OutlineBtn small onClick={() => setEditing(c)}><Pencil size={12} /> {t("Edit")}</OutlineBtn>
                        <OutlineBtn small onClick={() => setActing({ campaign: c, action: "delete" })}><Trash2 size={12} /> {t("Delete")}</OutlineBtn>
                      </>}
                    </div>
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </TableWrapper>
      )}
      {q.data && q.data.meta.last_page > 1 && <Pager page={q.data.meta.current_page} lastPage={q.data.meta.last_page} total={q.data.meta.total} onChange={setPage} />}
      {editing && <CampaignDialog campaign={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onDone={showToast} />}
      {acting && <ActDialog {...acting} reach={reach ?? 0} onClose={() => setActing(null)} onDone={showToast} />}
    </div>
  );
}

const FIELDS = { title: "Write a title.", body: "Write the message." };

function CampaignDialog({ campaign: c, onClose, onDone }: { campaign?: PushCampaign; onClose: () => void; onDone: (msg: string) => void }) {
  const [title, setTitle] = useState(c?.title ?? "");
  const [body, setBody] = useState(c?.body ?? "");
  const a = useCatalogueAction(() => marketingApi.saveCampaign(c?.id ?? null, { title: title.trim(), body: body.trim() }),
    () => { onDone(t("Draft saved.")); onClose(); }, "marketing", FIELDS);
  return (
    <ActionDialog open title={t(c ? "Edit campaign" : "New campaign")} confirmLabel={t("Save draft")} busy={a.busy} error={a.error} onClose={onClose}
      description={t("Nothing is sent until you press Send in the list.")}
      onConfirm={() => !title.trim() ? a.setError(t(FIELDS.title)) : !body.trim() ? a.setError(t(FIELDS.body)) : a.submit()}>
      <Field label="Title"><Text value={title} onChange={setTitle} dir="auto" maxLength={100} autoFocus /></Field>
      <Field label="Message" hint="Everyone gets the same text, so write both languages if you need them."><LongText value={body} onChange={setBody} maxLength={300} rows={4} /></Field>
    </ActionDialog>
  );
}

function ActDialog({ campaign: c, action, reach, onClose, onDone }: { campaign: PushCampaign; action: Action; reach: number; onClose: () => void; onDone: (msg: string) => void }) {
  const resume = c.status !== "draft";
  const copy = {
    send: resume
      ? { title: "Continue campaign", text: "It continues with the customers it hasn't reached. Nobody gets it twice.", confirm: "Continue", done: "The campaign continues." }
      : { title: "Send campaign", text: "Sent notifications can't be taken back.", confirm: "Send now", done: "The campaign is being sent." },
    cancel: { title: "Stop campaign", text: "Phones that already got it keep it. The rest won't get it, and it can't be continued.", confirm: "Stop campaign", done: "Campaign stopped." },
    delete: { title: "Delete draft", text: "The draft is removed. Nothing was sent.", confirm: "Delete draft", done: "Draft deleted." },
  }[action];
  const run: Record<Action, () => Promise<unknown>> = {
    send: () => marketingApi.sendCampaign(c.id), cancel: () => marketingApi.cancelCampaign(c.id), delete: () => marketingApi.deleteCampaign(c.id),
  };
  const a = useCatalogueAction(run[action], () => { onDone(t(copy.done)); onClose(); }, "marketing", {});
  return (
    <ActionDialog open danger={action !== "send"} title={t(copy.title)} description={t(copy.text)} confirmLabel={t(copy.confirm)} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}>
      <div className="rounded-xl border p-3" style={{ borderColor: C.border, background: C.bg }}>
        <div className="text-sm font-semibold" dir="auto" style={{ color: C.textPrimary }}>{c.title}</div>
        <div className="text-xs whitespace-pre-wrap" dir="auto" style={{ color: C.textSecondary }}>{c.body}</div>
      </div>
      {action === "send" && !resume && <p className="text-sm" style={{ color: C.textPrimary }}>{t("Phones that will get it")}: <b>{num(reach)}</b></p>}
    </ActionDialog>
  );
}
