// Access control: admin accounts and roles (spatie/laravel-permission, guard "admin").
// Writes need dashboard.system.access.manage; the backend enforces the safety rules
// (no self-changes, super admin role locked, last super admin protected, grant only what you hold).
import React, { useMemo, useState } from "react";
import { useOutletContext } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, KeyRound, Lock, Pencil, Plus, ShieldCheck, ShieldOff, Trash2, UserPlus } from "lucide-react";
import { C, _lang } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { Avatar, OutlineBtn, PrimaryBtn, StatusBadge, Stat, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { ActionDialog, FieldLabel, inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { systemApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { useAuth } from "@/api/useAuth";
import { ago, dateTime } from "@/api/format";
import type { AccessAdmin, AccessOverview, AccessPermission, AccessRole } from "@/api/types";

type Tab = "admins" | "roles";

function errorText(err: unknown): string {
  if (!(err instanceof ApiError)) return t("Something went wrong");
  const f = err.fieldErrors;
  if (f.email) return f.email[0] === "validation.unique" ? t("This email is already used by another admin account.") : t("Enter a valid email address.");
  if (f.password) return t("Use at least 8 characters for the password.");
  if (f.name) return f.name[0] === "validation.unique" ? t("A role with this name already exists.")
    : t("Use 2–50 letters, numbers, spaces, - or _ for the name.");
  if (f.role || f.permissions || Object.keys(f).some(k => k.startsWith("permissions."))) return t("Pick a valid role and permissions.");
  return t(err.message);
}

const areaTitle = (a: string) => t(a.charAt(0).toUpperCase() + a.slice(1));
const permLabel = (p: AccessPermission) => (_lang === "ar" ? p.label.ar : p.label.en);

export function PermissionsPage() {
  const { showToast } = useOutletContext<RootCtx>();
  const { can } = useAuth();
  const canManage = can("dashboard.system.access.manage");
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ["system", "access"], queryFn: systemApi.access });
  const [tab, setTab] = useState<Tab>("admins");

  const done = (msg: string) => { queryClient.invalidateQueries({ queryKey: ["system", "access"] }); showToast(msg); };

  if (q.isPending) return <LoadingBlock />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  const data = q.data;
  const active = data.admins.filter(a => a.is_active);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={t("Active admins")} value={active.length} color={C.green} />
        <Stat label={t("Super admins")} value={data.rules.active_super_admins} color={C.purple} />
        <Stat label={t("Without 2FA")} value={active.filter(a => !a.two_factor_enabled).length} color={C.orange} />
        <Stat label={t("Roles")} value={data.roles.length} />
      </div>

      {!canManage && (
        <div className="flex items-center gap-2 text-xs px-4 py-3 rounded-xl border" style={{ background: C.bg, borderColor: C.border, color: C.textSecondary }}>
          <Lock size={14} /> {t("You can view roles and admins. Changing them needs the manage admin accounts and roles permission.")}
        </div>
      )}

      <CountTabs value={tab} onChange={setTab} tabs={[
        { key: "admins", label: "Admin accounts", count: data.admins.length },
        { key: "roles", label: "Roles & permissions", count: data.roles.length },
      ]} />

      {tab === "admins" ? <AdminsTab data={data} canManage={canManage} onDone={done} />
        : <RolesTab data={data} canManage={canManage} onDone={done} />}
    </div>
  );
}

// ── Admin accounts ──────────────────────────────────────────────────────

type AdminDialog =
  | { kind: "create" }
  | { kind: "edit"; admin: AccessAdmin }
  | { kind: "role"; admin: AccessAdmin }
  | { kind: "status"; admin: AccessAdmin }
  | { kind: "delete"; admin: AccessAdmin };

function AdminsTab({ data, canManage, onDone }: { data: AccessOverview; canManage: boolean; onDone: (msg: string) => void }) {
  const [dialog, setDialog] = useState<AdminDialog | null>(null);
  const { rules } = data;

  /** Why the signed-in admin cannot change this account, or null. */
  const lockReason = (a: AccessAdmin): string | null => {
    if (a.id === rules.me) return t("This is you. Use My account for your own profile and password.");
    if (a.is_super_admin && !rules.i_am_super_admin) return t("Only a super admin can change a super admin account.");
    return null;
  };
  const isLastSuper = (a: AccessAdmin) => a.is_super_admin && a.is_active && rules.active_super_admins <= 1;

  return (
    <div className="space-y-3">
      {canManage && (
        <div className="flex justify-end">
          <PrimaryBtn onClick={() => setDialog({ kind: "create" })}><UserPlus size={13} /> {t("New admin")}</PrimaryBtn>
        </div>
      )}
      <TableWrapper>
        <thead><tr>
          <Th>{t("Admin")}</Th><Th>{t("Role")}</Th><Th>{t("Status")}</Th><Th>{t("2FA")}</Th><Th>{t("Last sign-in")}</Th>
          {canManage && <Th right>{t("Actions")}</Th>}
        </tr></thead>
        <tbody>
          {data.admins.map(a => {
            const lock = lockReason(a);
            return (
              <tr key={a.id} className="hover:bg-slate-50/60">
                <Td>
                  <div className="flex items-center gap-2">
                    <Avatar name={a.name} size={26} />
                    <div>
                      <div className="font-medium" dir="auto">{a.name}{a.id === rules.me && <span className="ms-1 text-[10px] px-1.5 py-0.5 rounded" style={{ background: C.goldLight, color: C.gold }}>{t("You")}</span>}</div>
                      <div className="text-[11px]" style={{ color: C.textMuted }} dir="ltr">{a.email}</div>
                    </div>
                  </div>
                </Td>
                <Td>
                  {a.roles.length ? a.roles.map(r => (
                    <span key={r} className="inline-block text-[11px] px-2 py-0.5 rounded-md font-mono me-1"
                      style={{ background: r === rules.super_role ? C.purpleLight : C.blueLight, color: r === rules.super_role ? C.purple : C.blueMid }}>
                      {r === rules.super_role ? t("Super admin") : r}
                    </span>
                  )) : <span className="text-xs" style={{ color: C.orange }}>{t("No role")}</span>}
                </Td>
                <Td><StatusBadge status={a.is_active ? "active" : "inactive"} /></Td>
                <Td>{a.two_factor_enabled
                  ? <span className="inline-flex items-center gap-1 text-xs" style={{ color: C.greenText }}><ShieldCheck size={13} /> {t("On")}</span>
                  : <span className="inline-flex items-center gap-1 text-xs" style={{ color: C.orange }}><ShieldOff size={13} /> {t("Off")}</span>}</Td>
                <Td>{a.last_login_at
                  ? <span className="text-xs" title={dateTime(a.last_login_at)}>{ago(a.last_login_at)}{a.last_login_ip && <span className="block text-[11px] font-mono" style={{ color: C.textMuted }} dir="ltr">{a.last_login_ip}</span>}</span>
                  : <span className="text-xs" style={{ color: C.textMuted }}>{t("Never")}</span>}</Td>
                {canManage && (
                  <Td right>
                    {lock ? <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: C.textMuted }} title={lock}><Lock size={12} /> {t("Locked")}</span> : (
                      <div className="flex justify-end gap-1.5 flex-wrap">
                        <OutlineBtn small onClick={() => setDialog({ kind: "edit", admin: a })}><Pencil size={11} /> {t("Edit")}</OutlineBtn>
                        <OutlineBtn small onClick={() => setDialog({ kind: "role", admin: a })}><KeyRound size={11} /> {t("Role")}</OutlineBtn>
                        <OutlineBtn small onClick={() => setDialog({ kind: "status", admin: a })}>{a.is_active ? t("Deactivate") : t("Activate")}</OutlineBtn>
                        <button onClick={() => setDialog({ kind: "delete", admin: a })} disabled={isLastSuper(a)} aria-label={t("Delete")}
                          className="px-2 py-1 rounded border text-xs" style={{ borderColor: C.border, color: C.red, opacity: isLastSuper(a) ? 0.4 : 1 }}>
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </Td>
                )}
              </tr>
            );
          })}
        </tbody>
      </TableWrapper>
      <p className="text-[11px]" style={{ color: C.textMuted }}>
        {t("Each admin has one role. You cannot change your own account here, and the last active super admin cannot be deactivated, deleted or lose the role. Every change is recorded in the audit log.")}
      </p>

      {dialog?.kind === "create" && <AdminFormDialog data={data} onClose={() => setDialog(null)} onDone={onDone} />}
      {dialog?.kind === "edit" && <AdminFormDialog data={data} admin={dialog.admin} onClose={() => setDialog(null)} onDone={onDone} />}
      {dialog?.kind === "role" && <AdminRoleDialog data={data} admin={dialog.admin} lastSuper={isLastSuper(dialog.admin)} onClose={() => setDialog(null)} onDone={onDone} />}
      {(dialog?.kind === "status" || dialog?.kind === "delete") && (
        <AdminConfirmDialog kind={dialog.kind} admin={dialog.admin} lastSuper={isLastSuper(dialog.admin)} onClose={() => setDialog(null)} onDone={onDone} />
      )}
    </div>
  );
}

function roleOptions(data: AccessOverview) {
  return data.roles
    .filter(r => !r.is_super || data.rules.i_am_super_admin)
    .map(r => ({ value: r.name, label: r.is_super ? t("Super admin") + ` (${r.name})` : r.name }));
}

function AdminFormDialog({ data, admin, onClose, onDone }: {
  data: AccessOverview; admin?: AccessAdmin; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [name, setName] = useState(admin?.name ?? "");
  const [email, setEmail] = useState(admin?.email ?? "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: () => admin
      ? systemApi.updateAdmin(admin.id, { name: name.trim(), email: email.trim(), ...(password ? { password } : {}) })
      : systemApi.createAdmin({ name: name.trim(), email: email.trim(), password, role: role || null }),
    onSuccess: () => { onDone(admin ? t("Admin account updated.") : t("Admin account created.")); onClose(); },
    onError: e => setError(errorText(e)),
  });

  function submit() {
    if (!name.trim() || !email.trim()) { setError(t("Enter a name and an email address.")); return; }
    if ((!admin || password) && password.length < data.rules.password_min) { setError(t("Use at least 8 characters for the password.")); return; }
    setError(null);
    m.mutate();
  }

  return (
    <ActionDialog open title={admin ? t("Edit admin account") : t("New admin account")}
      description={admin ? t("A new password signs this admin out of every session.") : t("No email is sent. Share the password with the new admin yourself; they can change it under My account.")}
      confirmLabel={admin ? t("Save") : t("Create admin")} busy={m.isPending} error={error} onConfirm={submit} onClose={onClose}>
      <div><FieldLabel>{t("Name")}</FieldLabel>
        <input value={name} onChange={e => setName(e.target.value)} className={inputCls} style={inputStyle()} dir="auto" maxLength={255} /></div>
      <div><FieldLabel>{t("Email")}</FieldLabel>
        <input type="email" value={email} onChange={e => setEmail(e.target.value)} className={inputCls} style={inputStyle()} dir="ltr" maxLength={255} /></div>
      <div><FieldLabel>{admin ? t("New password (leave empty to keep)") : t("Password")}</FieldLabel>
        <input type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className={inputCls} style={inputStyle()} dir="ltr" /></div>
      {!admin && (
        <div><FieldLabel>{t("Role")}</FieldLabel>
          <select value={role} onChange={e => setRole(e.target.value)} className={inputCls} style={inputStyle()}>
            <option value="">{t("No role (no access yet)")}</option>
            {roleOptions(data).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select></div>
      )}
    </ActionDialog>
  );
}

function AdminRoleDialog({ data, admin, lastSuper, onClose, onDone }: {
  data: AccessOverview; admin: AccessAdmin; lastSuper: boolean; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [role, setRole] = useState(admin.roles[0] ?? "");
  const [error, setError] = useState<string | null>(lastSuper ? t("This is the last active super admin and must keep the super admin role.") : null);
  const m = useMutation({
    mutationFn: () => systemApi.setAdminRole(admin.id, role || null),
    onSuccess: () => { onDone(t("Role updated.")); onClose(); },
    onError: e => setError(errorText(e)),
  });
  return (
    <ActionDialog open title={t("Change role")} description={`${admin.name} · ${admin.email}`} confirmLabel={t("Save")}
      busy={m.isPending} error={error} onConfirm={() => !lastSuper && m.mutate()} onClose={onClose}>
      <div><FieldLabel>{t("Role")}</FieldLabel>
        <select value={role} onChange={e => setRole(e.target.value)} disabled={lastSuper} className={inputCls} style={inputStyle()}>
          <option value="">{t("No role (no access)")}</option>
          {roleOptions(data).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select></div>
    </ActionDialog>
  );
}

function AdminConfirmDialog({ kind, admin, lastSuper, onClose, onDone }: {
  kind: "status" | "delete"; admin: AccessAdmin; lastSuper: boolean; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const deactivating = kind === "status" && admin.is_active;
  const blocked = lastSuper && (kind === "delete" || deactivating);
  const m = useMutation({
    mutationFn: (): Promise<unknown> => kind === "delete" ? systemApi.deleteAdmin(admin.id) : systemApi.setAdminActive(admin.id, !admin.is_active),
    onSuccess: () => {
      onDone(kind === "delete" ? t("Admin account deleted.") : admin.is_active ? t("Admin account deactivated.") : t("Admin account activated."));
      onClose();
    },
    onError: e => setError(errorText(e)),
  });
  const title = kind === "delete" ? t("Delete admin account?") : deactivating ? t("Deactivate admin account?") : t("Activate admin account?");
  const desc = kind === "delete"
    ? t("The account is removed from the dashboard and can no longer sign in. Its audit history is kept.")
    : deactivating ? t("The admin is signed out and cannot sign in until the account is activated again.")
    : t("The admin can sign in again with their current password.");
  return (
    <ActionDialog open title={title} description={`${admin.name} · ${admin.email}`} danger={kind === "delete" || deactivating}
      confirmLabel={kind === "delete" ? t("Delete") : deactivating ? t("Deactivate") : t("Activate")}
      busy={m.isPending} error={blocked ? t("This is the last active super admin.") : error}
      onConfirm={() => !blocked && m.mutate()} onClose={onClose}>
      <p className="text-xs" style={{ color: C.textSecondary }}>{desc}</p>
    </ActionDialog>
  );
}

// ── Roles & permissions ─────────────────────────────────────────────────

function RolesTab({ data, canManage, onDone }: { data: AccessOverview; canManage: boolean; onDone: (msg: string) => void }) {
  const [editing, setEditing] = useState<AccessRole | "new" | null>(null);
  const [deleting, setDeleting] = useState<AccessRole | null>(null);
  const myRoles = data.admins.find(a => a.id === data.rules.me)?.roles ?? [];
  const areas = useMemo(() => groupByArea(data.permissions), [data.permissions]);
  const known = new Set(data.permissions.map(p => p.name));

  const roleLock = (r: AccessRole): string | null => {
    if (r.is_super) return t("The super admin role always has every permission.");
    if (myRoles.includes(r.name)) return t("You cannot change a role you hold yourself.");
    return null;
  };

  return (
    <div className="space-y-3">
      {canManage && (
        <div className="flex justify-end">
          <PrimaryBtn onClick={() => setEditing("new")}><Plus size={13} /> {t("New role")}</PrimaryBtn>
        </div>
      )}
      <div className="rounded-xl border overflow-hidden" style={{ background: C.card, borderColor: C.border }}>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr style={{ background: C.bg, borderBottom: `1px solid ${C.border}` }}>
                <th className="px-4 py-3 text-start font-semibold" style={{ color: C.textPrimary }}>{t("Permission")}</th>
                {data.roles.map(r => {
                  const lock = roleLock(r);
                  const extra = r.permissions.filter(p => !known.has(p)).length;
                  return (
                    <th key={r.id} className="px-3 py-3 text-center font-semibold align-top min-w-[120px]" style={{ color: C.textPrimary }}>
                      <div className="font-mono">{r.is_super ? t("Super admin") : r.name}</div>
                      <div className="text-[10px] font-normal" style={{ color: C.textMuted }}>{r.admins_count} {t("admins")}</div>
                      {extra > 0 && <div className="text-[10px] font-normal" style={{ color: C.orange }} title={r.permissions.filter(p => !known.has(p)).join(", ")}>+{extra} {t("non-dashboard")}</div>}
                      {canManage && (lock ? <Lock size={11} className="mx-auto mt-1" color={C.textMuted} aria-label={lock} /> : (
                        <div className="flex justify-center gap-1 mt-1.5">
                          <button onClick={() => setEditing(r)} className="px-1.5 py-0.5 rounded border" style={{ borderColor: C.border }} aria-label={t("Edit")}><Pencil size={11} /></button>
                          <button onClick={() => setDeleting(r)} className="px-1.5 py-0.5 rounded border" style={{ borderColor: C.border, color: C.red }} aria-label={t("Delete")}><Trash2 size={11} /></button>
                        </div>
                      ))}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {areas.map(([area, perms]) => (
                <React.Fragment key={area}>
                  <tr><td colSpan={data.roles.length + 1} className="px-4 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: C.textMuted }}>{areaTitle(area)}</td></tr>
                  {perms.map(p => (
                    <tr key={p.name} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2 border-b" style={{ borderColor: C.border }}>
                        <div style={{ color: C.textPrimary }}>{permLabel(p)}</div>
                        <div className="text-[10px] font-mono" style={{ color: C.textMuted }} dir="ltr">{p.name}</div>
                      </td>
                      {data.roles.map(r => (
                        <td key={r.id} className="px-3 py-2 border-b text-center" style={{ borderColor: C.border }}>
                          {r.permissions.includes(p.name)
                            ? <CheckCircle2 size={14} className="mx-auto" color={r.is_super ? C.purple : C.green} />
                            : <span style={{ color: C.textMuted }}>—</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-[11px]" style={{ color: C.textMuted }}>
        {t("The super admin role cannot be edited. Roles still held by admins cannot be deleted. If you are not a super admin you can only grant permissions you hold.")}
      </p>

      {editing && <RoleDialog data={data} role={editing === "new" ? null : editing} areas={areas} onClose={() => setEditing(null)} onDone={onDone} />}
      {deleting && <DeleteRoleDialog role={deleting} onClose={() => setDeleting(null)} onDone={onDone} />}
    </div>
  );
}

function groupByArea(perms: AccessPermission[]): [string, AccessPermission[]][] {
  const map = new Map<string, AccessPermission[]>();
  perms.forEach(p => map.set(p.area, [...(map.get(p.area) ?? []), p]));
  return Array.from(map.entries());
}

function RoleDialog({ data, role, areas, onClose, onDone }: {
  data: AccessOverview; role: AccessRole | null; areas: [string, AccessPermission[]][]; onClose: () => void; onDone: (msg: string) => void;
}) {
  const known = new Set(data.permissions.map(p => p.name));
  const [name, setName] = useState(role?.name ?? "");
  // Only dashboard (guard "admin") permissions can be set; anything else on the role is dropped on save.
  const [selected, setSelected] = useState<Set<string>>(new Set((role?.permissions ?? []).filter(p => known.has(p))));
  const [error, setError] = useState<string | null>(null);
  const dropped = (role?.permissions ?? []).filter(p => !known.has(p));
  const m = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), permissions: Array.from(selected) };
      return role ? systemApi.updateRole(role.id, body) : systemApi.createRole(body);
    },
    onSuccess: () => { onDone(role ? t("Role updated.") : t("Role created.")); onClose(); },
    onError: e => setError(errorText(e)),
  });
  const toggle = (p: string) => setSelected(s => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n; });

  return (
    <ActionDialog open title={role ? t("Edit role") : t("New role")} confirmLabel={role ? t("Save") : t("Create role")}
      description={role ? t("Admins holding this role get the new permissions right away.") : undefined}
      busy={m.isPending} error={error} onClose={onClose}
      onConfirm={() => { if (name.trim().length < 2) { setError(t("Use 2–50 letters, numbers, spaces, - or _ for the name.")); return; } setError(null); m.mutate(); }}>
      <div><FieldLabel>{t("Role name")}</FieldLabel>
        <input value={name} onChange={e => setName(e.target.value)} maxLength={50} className={inputCls} style={inputStyle()} dir="ltr" /></div>
      {dropped.length > 0 && (
        <div className="text-[11px] px-3 py-2 rounded-lg" style={{ background: C.orangeLight, color: C.orange }}>
          {t("Saving removes these permissions that do not belong to the dashboard:")} <span className="font-mono" dir="ltr">{dropped.join(", ")}</span>
        </div>
      )}
      <div className="max-h-[45vh] overflow-y-auto space-y-3 pe-1">
        {areas.map(([area, perms]) => (
          <div key={area}>
            <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: C.textMuted }}>{areaTitle(area)}</div>
            {perms.map(p => (
              <label key={p.name} className="flex items-start gap-2 py-1 text-xs cursor-pointer">
                <input type="checkbox" checked={selected.has(p.name)} onChange={() => toggle(p.name)} className="mt-0.5" />
                <span><span style={{ color: C.textPrimary }}>{permLabel(p)}</span>
                  <span className="block text-[10px] font-mono" style={{ color: C.textMuted }} dir="ltr">{p.name}</span></span>
              </label>
            ))}
          </div>
        ))}
      </div>
    </ActionDialog>
  );
}

function DeleteRoleDialog({ role, onClose, onDone }: { role: AccessRole; onClose: () => void; onDone: (msg: string) => void }) {
  const inUse = role.admins_count > 0;
  const [error, setError] = useState<string | null>(inUse ? t("Move the admins who hold this role to another role first.") : null);
  const m = useMutation({
    mutationFn: () => systemApi.deleteRole(role.id),
    onSuccess: () => { onDone(t("Role deleted.")); onClose(); },
    onError: e => setError(errorText(e)),
  });
  return (
    <ActionDialog open danger title={t("Delete role?")} description={role.name} confirmLabel={t("Delete")}
      busy={m.isPending} error={error} onConfirm={() => !inUse && m.mutate()} onClose={onClose}>
      <p className="text-xs" style={{ color: C.textSecondary }}>{t("The role and its permission list are removed. This is recorded in the audit log.")}</p>
    </ActionDialog>
  );
}
