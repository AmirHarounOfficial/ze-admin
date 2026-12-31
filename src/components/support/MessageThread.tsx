// Read-only rendering of a conversation from the apps' unified chat.
import React, { useEffect, useRef } from "react";
import { Paperclip } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { dateTime } from "@/api/format";
import type { ChatMessage } from "@/api/types";

const SENDER_LABEL: Record<ChatMessage["sender_type"], string> = {
  user: "Customer",
  admin: "Support",
  provider: "Provider",
  driver: "Driver",
};

/**
 * `ownSide` is the sender type drawn on the trailing side (support in tickets,
 * the provider or driver in customer chats); everyone else is on the leading side.
 */
export function MessageThread({ messages, ownSide, height = 460, userLabel = SENDER_LABEL.user }: {
  messages: ChatMessage[];
  ownSide: ChatMessage["sender_type"];
  height?: number;
  /** What to call the "user" side when it isn't a customer. */
  userLabel?: string;
}) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages.length]);

  const label = (m: ChatMessage) => t(m.sender_type === "user" ? userLabel : SENDER_LABEL[m.sender_type]);

  if (messages.length === 0) {
    return <div className="text-center text-sm py-10" style={{ color: C.textMuted }}>{t("No messages yet.")}</div>;
  }

  return (
    <div className="overflow-y-auto space-y-3 pe-1" style={{ maxHeight: height }}>
      {messages.map(m => {
        const own = m.sender_type === ownSide;
        return (
          <div key={m.id} className={`flex ${own ? "justify-end" : "justify-start"}`}>
            <div className="max-w-[78%]">
              <div className={`text-[11px] mb-1 ${own ? "text-end" : ""}`} style={{ color: C.textMuted }}>
                {m.sender_name || label(m)} · {label(m)} · {dateTime(m.created_at)}
              </div>
              <div dir="auto" className="px-3.5 py-2.5 rounded-2xl text-sm whitespace-pre-wrap break-words"
                style={{
                  background: own ? C.gold : C.bg,
                  color: own ? "#fff" : C.textPrimary,
                  border: own ? "none" : `1px solid ${C.border}`,
                }}>
                {m.message}
                {m.attachment_url && (
                  <a href={m.attachment_url} target="_blank" rel="noreferrer"
                    className="flex items-center gap-1 mt-1 text-xs underline" style={{ color: own ? "#fff" : C.blueMid }}>
                    <Paperclip size={12} /> {t("Attachment")}
                  </a>
                )}
              </div>
            </div>
          </div>
        );
      })}
      <div ref={end} />
    </div>
  );
}
