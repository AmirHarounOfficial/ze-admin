// Stores the admin's access token and profile between page loads.
import type { AdminProfile } from "./types";

const TOKEN_KEY = "zetime_admin_token";
const ADMIN_KEY = "zetime_admin_profile";
const CHALLENGE_KEY = "zetime_admin_2fa_challenge";

type Listener = () => void;
const listeners = new Set<Listener>();

export const session = {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },

  getAdmin(): AdminProfile | null {
    const raw = localStorage.getItem(ADMIN_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AdminProfile;
    } catch {
      return null;
    }
  },

  isAuthenticated(): boolean {
    return !!localStorage.getItem(TOKEN_KEY);
  },

  setToken(token: string) {
    localStorage.setItem(TOKEN_KEY, token);
    notify();
  },

  setAdmin(admin: AdminProfile) {
    localStorage.setItem(ADMIN_KEY, JSON.stringify(admin));
    notify();
  },

  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ADMIN_KEY);
    sessionStorage.removeItem(CHALLENGE_KEY);
    // Keys used by the earlier mock login.
    localStorage.removeItem("zetime_auth");
    localStorage.removeItem("zetime_user");
    notify();
  },

  /** The short-lived 2FA challenge lives in sessionStorage so a refresh of /2fa keeps it. */
  setChallenge(token: string, email: string) {
    sessionStorage.setItem(CHALLENGE_KEY, JSON.stringify({ token, email }));
  },

  getChallenge(): { token: string; email: string } | null {
    const raw = sessionStorage.getItem(CHALLENGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  clearChallenge() {
    sessionStorage.removeItem(CHALLENGE_KEY);
  },

  subscribe(fn: Listener): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

function notify() {
  listeners.forEach(fn => fn());
}
