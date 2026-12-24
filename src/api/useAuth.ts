import { useSyncExternalStore } from "react";
import { session } from "./session";
import type { AdminProfile, Permission } from "./types";

function snapshot() {
  return `${session.getToken() ?? ""}|${localStorage.getItem("zetime_admin_profile") ?? ""}`;
}

/** Current admin and a permission check, re-rendering when the session changes. */
export function useAuth(): { admin: AdminProfile | null; can: (p: Permission) => boolean } {
  useSyncExternalStore(session.subscribe, snapshot);
  const admin = session.getAdmin();

  return {
    admin,
    can: (p: Permission) => !!admin && (admin.is_super_admin || admin.permissions.includes(p)),
  };
}
