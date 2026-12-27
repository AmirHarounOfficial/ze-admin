// /staff/setup#token: an employee sets their password with the one-time link from HR.
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { C } from "@/theme";
import { t } from "@/i18n";
import { StaffButton, StaffError, StaffShell, staffInput } from "@/components/hr/StaffShell";
import { Field, Text, hrError } from "@/components/hr/shared";
import { staffApi } from "@/api/staff";

/** Reads the token and takes it out of the address bar and history at once. A fragment is never sent to a server. */
function takeToken(): string {
  const token = window.location.hash.slice(1);
  if (token) window.history.replaceState(null, "", window.location.pathname);
  return token;
}

export function StaffSetupPage() {
  const [token, setToken] = useState(takeToken);

  // Another link opened in the same tab only changes the fragment.
  useEffect(() => {
    const onHash = () => { const next = takeToken(); if (next) setToken(next); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  return <StaffShell><SetupForm token={token} /></StaffShell>;
}

function SetupForm({ token }: { token: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 10) return setError(t("Use at least 10 characters."));
    if (password !== again) return setError(t("The two passwords are not the same."));
    setError(null);
    setBusy(true);
    staffApi.setup(token, password, again)
      .then(() => { queryClient.removeQueries({ queryKey: ["staff"] }); navigate("/staff", { replace: true }); })
      .catch(err => setError(hrError(err)))
      .finally(() => setBusy(false));
  }

  return (
    <>
      <h1 className="text-xl font-bold" style={{ color: C.textPrimary }}>{t("Set your password")}</h1>
      {!token ? (
        <p className="text-sm mt-2" style={{ color: C.textSecondary }}>{t("Open the link from HR again. For safety, it isn't kept when this page is reloaded.")}</p>
      ) : (
        <form onSubmit={submit} className="space-y-4 mt-4">
          <p className="text-sm" style={{ color: C.textSecondary }}>{t("Choose a password of at least 10 characters. You will use it with your work email. HR can't see it.")}</p>
          <Field label="New password"><Text type="password" value={password} onChange={setPassword} autoComplete="new-password" className={staffInput} dir="ltr" autoFocus /></Field>
          <Field label="Repeat the password"><Text type="password" value={again} onChange={setAgain} autoComplete="new-password" className={staffInput} dir="ltr" /></Field>
          {error && <StaffError>{error}</StaffError>}
          <StaffButton type="submit" busy={busy}>{t("Save password and sign in")}</StaffButton>
        </form>
      )}
    </>
  );
}
