// API client of the public support form. It never uses or touches the admin or staff sessions.
import { ApiError, BASE_URL, parse } from "./client";

const FORM_URL = BASE_URL.replace(/\/admin\/v1$/, "/support-form");
const TOKEN_KEY = "zetime_support_token";

export type SupportCategory = "booking" | "payment" | "account" | "technical" | "other";

export interface SupportFormPerson { type: "customer" | "provider" | "driver"; name: string; phone: string | null; email: string | null }

export interface SupportFormInput {
  name: string; phone: string; email: string; category: SupportCategory | "";
  subject: string; message: string; booking_reference: string;
  /** Hidden on the page; only bots fill it in. */
  fax: string;
}

/**
 * The app's token, given as /support/new#token=… A fragment is never sent to a server, and it leaves the
 * address bar at once. It is kept for this tab only, so reloading the web view doesn't sign the person out.
 */
export const supportToken = {
  take(): string | null {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    return sessionStorage.getItem(TOKEN_KEY);
  },
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
};

async function send<T>(token: string | null, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json", "Accept-Language": localStorage.getItem("zetime_lang") ?? "ar" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(FORM_URL, { method: body === undefined ? "GET" : "POST", headers, body: body === undefined ? undefined : JSON.stringify(body) })
    .catch(() => { throw new ApiError("Cannot reach the ZeTime server. Check your connection.", 0, "network_error"); });
  return (await parse<{ data: T }>(res)).data;
}

export const supportFormApi = {
  /** Who the token belongs to; null when it is missing, expired or refused. */
  me: (token: string) => send<SupportFormPerson | null>(token),
  submit: (token: string | null, input: SupportFormInput) => {
    const filled = Object.fromEntries(Object.entries(input).filter(([, v]) => v.trim() !== ""));
    return send<{ reference: string; replies_in_app: boolean }>(token, filled);
  },
};
