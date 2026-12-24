// Thin fetch wrapper for the ZeTime admin API: base URL, bearer token,
// JSON errors, one silent token refresh on expiry, and sign-out on 401.
import { session } from "./session";

export const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "")
  ?? "http://127.0.0.1:8000/api/admin/v1";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
    public fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Query;
  body?: unknown;
  /** Skip the Authorization header (login, 2FA verify). */
  anonymous?: boolean;
}

let refreshing: Promise<boolean> | null = null;

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return parse<T>(await request(path, options));
}

/** A file that needs the bearer token, so a plain link can't fetch it. */
export async function apiBlob(path: string): Promise<Blob> {
  const res = await request(path);
  return res.ok ? res.blob() : parse<Blob>(res);
}

/** Sends with one silent token refresh; any other 401 signs out. */
async function request(path: string, options: RequestOptions = {}): Promise<Response> {
  const res = await send(path, options);

  if (res.status === 401 && !options.anonymous) {
    const body = await res.clone().json().catch(() => null);
    if (body?.error?.code === "token_expired" && (await refreshToken())) {
      return send(path, options);
    }
    session.clear();
    if (!window.location.pathname.startsWith("/login")) {
      window.location.assign("/login");
    }
  }

  return res;
}

function send(path: string, { method = "GET", query, body, anonymous }: RequestOptions): Promise<Response> {
  const url = new URL(BASE_URL + path);
  Object.entries(query ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  });

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": localStorage.getItem("zetime_lang") ?? "ar",
  };
  // FormData (file uploads) sets its own multipart Content-Type with the boundary.
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  const token = session.getToken();
  if (token && !anonymous) headers.Authorization = `Bearer ${token}`;

  const payload = body === undefined ? undefined : isForm ? body : JSON.stringify(body);
  return fetch(url, { method, headers, body: payload })
    .catch(() => {
      throw new ApiError("Cannot reach the ZeTime server. Check your connection.", 0, "network_error");
    });
}

export async function parse<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (res.ok) return body as T;

  // Our controllers return { error: { code, message } }; Laravel validation returns { message, errors }.
  const message = body?.error?.message ?? body?.message ?? `Request failed (${res.status})`;
  const code = body?.error?.code ?? (res.status === 422 ? "validation_error" : res.status === 404 ? "not_found" : "http_error");
  throw new ApiError(message, res.status, code, body?.errors ?? {});
}

function refreshToken(): Promise<boolean> {
  refreshing ??= send("/auth/refresh", { method: "POST" })
    .then(async res => {
      if (!res.ok) return false;
      const body = await res.json();
      session.setToken(body.data.access_token);
      return true;
    })
    .catch(() => false)
    .finally(() => { refreshing = null; });
  return refreshing;
}
