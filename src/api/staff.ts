// API client and session for ZeTime's own staff (/staff). Separate from the admin client on purpose:
// its own tokens, storage keys and base URL, so neither session can be used or ended by the other.
import { useSyncExternalStore } from "react";
import { ApiError, BASE_URL, parse } from "./client";
import type { HrHoliday, LeaveBalance, LeaveInput, LeavePreview, LeaveStatus, LeaveTypeCode, Paginated } from "./types";

const STAFF_URL = (import.meta.env.VITE_STAFF_API_BASE_URL as string | undefined)?.replace(/\/$/, "")
  ?? BASE_URL.replace(/\/admin\/v1$/, "/staff/v1");

const ACCESS_KEY = "zetime_staff_access";
const REFRESH_KEY = "zetime_staff_refresh";

interface Tokens { access_token: string; refresh_token: string }

const listeners = new Set<() => void>();
const notify = () => listeners.forEach(fn => fn());

export const staffSession = {
  access: () => localStorage.getItem(ACCESS_KEY),
  refresh: () => localStorage.getItem(REFRESH_KEY),
  set(tokens: Tokens) {
    localStorage.setItem(REFRESH_KEY, tokens.refresh_token);
    localStorage.setItem(ACCESS_KEY, tokens.access_token);
    notify();
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    notify();
  },
};

function subscribe(fn: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === ACCESS_KEY || e.key === null) fn(); };
  listeners.add(fn);
  window.addEventListener("storage", onStorage); // signed in or out in another tab
  return () => { listeners.delete(fn); window.removeEventListener("storage", onStorage); };
}

export const useStaffSignedIn = () => useSyncExternalStore(subscribe, () => !!staffSession.access());

interface Options { method?: "GET" | "POST"; query?: Record<string, string | number>; body?: unknown }

function send(path: string, { method = "GET", query, body }: Options, token: string | null): Promise<Response> {
  const url = new URL(STAFF_URL + path);
  Object.entries(query ?? {}).forEach(([k, v]) => url.searchParams.set(k, String(v)));
  const headers: Record<string, string> = { Accept: "application/json", "Accept-Language": localStorage.getItem("zetime_lang") ?? "ar" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => {
    throw new ApiError("Cannot reach the ZeTime server. Check your connection.", 0, "network_error");
  });
}

/** A signed-in request: renews the access token once, and ends the session when the server no longer accepts it. */
async function staff<T>(path: string, options: Options = {}): Promise<T> {
  const used = staffSession.access();
  let res = await send(path, options, used);
  if (res.status === 401 && (await renew(used))) res = await send(path, options, staffSession.access());
  if (res.status === 401) staffSession.clear(); // /staff then shows its sign-in form
  return parse<T>(res);
}

let renewing: Promise<boolean> | null = null;

/** Refresh tokens work once, so only one tab renews at a time and the others pick up its result. */
function renew(used: string | null): Promise<boolean> {
  const run = async () => {
    if (staffSession.access() !== used) return !!staffSession.access();
    const refresh = staffSession.refresh();
    if (!refresh) return false;
    const res = await send("/auth/refresh", { method: "POST" }, refresh);
    if (res.status === 401) return false;
    staffSession.set((await parse<{ data: Tokens }>(res)).data); // other failures throw and keep the session
    return true;
  };
  renewing ??= Promise.resolve(navigator.locks ? navigator.locks.request("zetime_staff_refresh", run) : run()).finally(() => { renewing = null; });
  return renewing;
}

const open = async (path: string, body: unknown) => staffSession.set((await parse<{ data: Tokens }>(await send(path, { method: "POST", body }, null))).data);

export interface StaffLeave {
  id: number; type: LeaveTypeCode; start_date: string; end_date: string; days: number; status: LeaveStatus;
  note: string | null; reject_reason: string | null; cancel_reason: string | null; created_at: string; decided_at: string | null;
}

export const staffApi = {
  login: (email: string, password: string) => open("/auth/login", { email, password }),
  setup: (token: string, password: string, password_confirmation: string) => open("/auth/setup", { token, password, password_confirmation }),
  /** Always signs out here, even when the server can't be reached. */
  logout: () => send("/auth/logout", { method: "POST", body: { refresh_token: staffSession.refresh() } }, staffSession.access()).catch(() => null).finally(staffSession.clear),
  me: () => staff<{ data: { name_en: string; name_ar: string; job_title: string } }>("/me").then(r => r.data),
  balance: (year: number) => staff<{ data: LeaveBalance }>("/balance", { query: { year } }).then(r => r.data),
  holidays: () => staff<{ data: Omit<HrHoliday, "id">[] }>("/holidays").then(r => r.data),
  leaves: (page: number) => staff<Paginated<StaffLeave>>("/leaves", { query: { page } }),
  preview: ({ type, start_date, end_date }: LeaveInput) => staff<{ data: LeavePreview }>("/leaves/preview", { query: { type, start_date, end_date } }).then(r => r.data),
  request: (body: LeaveInput) => staff<{ data: StaffLeave }>("/leaves", { method: "POST", body }),
  cancel: (id: number) => staff<{ data: StaffLeave }>(`/leaves/${id}/cancel`, { method: "POST" }),
};
