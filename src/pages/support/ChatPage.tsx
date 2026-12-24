import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Eye, Lock } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { Avatar, SearchBar } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { MessageThread } from "@/components/support/MessageThread";
import { supportApi } from "@/api/endpoints";
import { useDebounced } from "@/api/useDebounced";
import { ago, dateTime, num } from "@/api/format";
import type { CustomerChat } from "@/api/types";

type With = "any" | "provider" | "driver";

export function ChatPage() {
  const [withType, setWithType] = useState<With>("any");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<CustomerChat | null>(null);
  const debounced = useDebounced(search);

  const params = { with: withType, search: debounced.trim() || undefined, page, per_page: 30 };
  const list = useQuery({ queryKey: ["support", "chats", params], queryFn: () => supportApi.chats(params), placeholderData: keepPreviousData });

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 text-xs px-3 py-2 rounded-lg" style={{ background: C.blueLight, color: C.blueMid }}>
        <Lock size={13} className="mt-0.5 shrink-0" />
        {t("Private conversations between customers and providers or drivers. Read them only to resolve a complaint or dispute: each conversation you open is recorded in the audit log.")}
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={withType} onChange={v => { setWithType(v); setPage(1); setSelected(null); }} tabs={[
          { key: "any", label: "All chats" }, { key: "provider", label: "With providers" }, { key: "driver", label: "With drivers" },
        ]} />
        <SearchBar placeholder={t("Search by customer, provider, driver or phone…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-2 space-y-3">
            <div className="rounded-xl border overflow-hidden" style={{ background: C.card, borderColor: C.border, opacity: list.isPlaceholderData ? 0.6 : 1 }}>
              {list.isPending ? <LoadingBlock height={240} />
                : list.data.data.length === 0 ? <div className="text-center text-sm py-10" style={{ color: C.textMuted }}>{t("No conversations found.")}</div>
                : list.data.data.map(chat => {
                  const active = selected?.id === chat.id;
                  return (
                    <button key={chat.id} onClick={() => setSelected(chat)}
                      className="w-full text-start px-4 py-3 border-b last:border-b-0 transition-colors"
                      style={{ borderColor: C.border, background: active ? C.bg : "transparent" }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium truncate" style={{ color: C.textPrimary }}>
                          {chat.customer?.name || t("Deleted customer")} ↔ {chat.counterpart.name || "—"}
                        </span>
                        <span className="text-[11px] shrink-0" style={{ color: C.textMuted }}>{ago(chat.last_message_at ?? chat.created_at)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span className="text-xs truncate" style={{ color: C.textSecondary }}>{chat.last_message ?? "—"}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded shrink-0" style={{ background: C.bg, color: C.textMuted }}>
                          {t(chat.counterpart.type === "provider" ? "Provider" : "Driver")} · {num(chat.messages_count)}
                        </span>
                      </div>
                    </button>
                  );
                })}
            </div>
            {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
          </div>

          <div className="lg:col-span-3">
            {selected ? <ChatView chat={selected} /> : (
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border h-full min-h-[240px] text-sm"
                style={{ background: C.card, borderColor: C.border, color: C.textMuted }}>
                <Eye size={20} className="opacity-60" />
                {t("Select a conversation to read it.")}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ChatView({ chat }: { chat: CustomerChat }) {
  const navigate = useNavigate();
  const detail = useQuery({ queryKey: ["support", "chat", chat.id], queryFn: () => supportApi.chat(chat.id), staleTime: 60_000 });
  const cp = chat.counterpart;

  return (
    <div className="rounded-xl border p-5 space-y-4" style={{ background: C.card, borderColor: C.border }}>
      <div className="flex items-center justify-between gap-3 border-b pb-3 flex-wrap" style={{ borderColor: C.border }}>
        <div className="flex items-center gap-2">
          <Avatar name={chat.customer?.name || "?"} size={30} />
          <div>
            <button className="text-sm font-semibold hover:underline disabled:no-underline" style={{ color: C.textPrimary }}
              disabled={!chat.customer} onClick={() => chat.customer && navigate(`/customers/${chat.customer.id}`)}>
              {chat.customer?.name || t("Deleted customer")}
            </button>
            {chat.customer?.phone && <div className="text-xs" style={{ color: C.textMuted }} dir="ltr">{chat.customer.phone}</div>}
          </div>
        </div>
        <div className="text-end">
          {cp.type === "provider" ? (
            <button className="text-sm font-semibold hover:underline" style={{ color: C.textPrimary }} onClick={() => navigate(`/providers/registry/${cp.id}`)}>
              {cp.name || "—"}
            </button>
          ) : <div className="text-sm font-semibold" style={{ color: C.textPrimary }}>{cp.name || "—"}</div>}
          <div className="text-xs" style={{ color: C.textMuted }}>
            {t(cp.type === "provider" ? "Provider" : "Driver")}{cp.phone && <> · <span dir="ltr">{cp.phone}</span></>}
          </div>
        </div>
      </div>

      {detail.isPending ? <LoadingBlock height={200} />
        : detail.isError ? <ErrorBlock error={detail.error} onRetry={() => detail.refetch()} />
        : <MessageThread messages={detail.data.messages} ownSide={cp.type} />}

      <div className="text-[11px] border-t pt-3" style={{ borderColor: C.border, color: C.textMuted }}>
        {t("Read-only.")} {t("Started")} {dateTime(chat.created_at)} · {num(chat.messages_count)} {t("messages")}
        {chat.messages_count > 500 && <> · {t("Showing the first 500 messages.")}</>}
      </div>
    </div>
  );
}
