// /support/new: anyone can send a support ticket. The apps open it in a web view with #token=… to fill in the account.
import React, { useEffect, useState } from "react";
import { CheckCircle2, UserRound } from "lucide-react";
import { C, _lang, applyTheme, setLang } from "@/theme";
import { t } from "@/i18n";
import { StaffButton, StaffError, StaffShell, staffInput } from "@/components/hr/StaffShell";
import { Choice, Field, Text } from "@/components/hr/shared";
import { inputStyle } from "@/components/ui/ActionDialog";
import { LoadingBlock } from "@/components/ui/DataStates";
import { ApiError } from "@/api/client";
import { englishDigits } from "@/api/format";
import { SUPPORT_CATEGORIES } from "@/components/support/request";
import { supportFormApi, supportToken, type SupportCategory, type SupportFormInput, type SupportFormPerson } from "@/api/supportForm";

const BLANK: SupportFormInput = { name: "", phone: "", email: "", category: "", subject: "", message: "", booking_reference: "", fax: "" };
type Sent = { reference: string; replies_in_app: boolean };

/** ?lang=ar or ?lang=en, so the page opens in the app's language. */
function useLinkLanguage() {
  useState(() => {
    const lang = new URLSearchParams(window.location.search).get("lang");
    if (lang === "ar" || lang === "en") setLang(lang);
    applyTheme();
  });
}

export function SupportFormPage() {
  useLinkLanguage();
  const [token, setToken] = useState(supportToken.take);
  const [person, setPerson] = useState<SupportFormPerson | null>(null);
  const [checking, setChecking] = useState(!!token);
  // Kept here, above the shell: switching language redraws everything below it.
  const [form, setForm] = useState<SupportFormInput>(BLANK);
  const [sent, setSent] = useState<Sent | null>(null);

  useEffect(() => {
    const title = document.title;
    document.title = "ZeTime Support";
    const onHash = () => setToken(supportToken.take());
    window.addEventListener("hashchange", onHash);
    return () => { document.title = title; window.removeEventListener("hashchange", onHash); };
  }, []);

  useEffect(() => {
    if (!token) { setPerson(null); setChecking(false); return; }
    let current = true;
    setChecking(true);
    supportFormApi.me(token)
      .then(found => {
        if (!current) return;
        if (!found) { supportToken.clear(); setToken(null); return; }
        setPerson(found);
        setForm(f => ({ ...f, name: f.name || found.name, phone: f.phone || (found.phone ?? ""), email: f.email || (found.email ?? "") }));
      })
      // A suspended account or a failed check still leaves an empty form to fill in by hand.
      .catch(() => { if (current) setToken(null); })
      .finally(() => { if (current) setChecking(false); });
    return () => { current = false; };
  }, [token]);

  function useOtherDetails() {
    supportToken.clear();
    setToken(null);
    setForm(f => ({ ...f, name: "", phone: "", email: "" }));
  }

  return (
    <StaffShell title="ZeTime support">
      {checking ? <LoadingBlock height={240} />
        : sent ? <SentMessage sent={sent} onAgain={() => { setSent(null); setForm(f => ({ ...BLANK, name: f.name, phone: f.phone, email: f.email })); }} />
        : <TicketForm form={form} setForm={setForm} token={token} person={person} onSent={setSent} onOther={useOtherDetails} />}
    </StaffShell>
  );
}

function problem(f: SupportFormInput): string | null {
  if (!f.name.trim()) return "Enter your name.";
  if (!f.phone.trim() && !f.email.trim()) return "Enter a phone number or an email, so we can answer you.";
  if (!f.category) return "Choose what it is about.";
  if (!f.subject.trim()) return "Enter a subject.";
  if (!f.message.trim()) return "Describe the problem.";
  return null;
}

const FIELD_PROBLEMS: Record<string, string> = { phone: "Check the phone number.", email: "Check the email address." };

function describe(err: unknown): string {
  if (!(err instanceof ApiError)) return t("Something went wrong");
  if (err.status === 429) return t("Too many attempts. Wait a minute and try again.");
  return t(FIELD_PROBLEMS[Object.keys(err.fieldErrors)[0]] ?? err.message);
}

function TicketForm({ form: f, setForm, token, person, onSent, onOther }: {
  form: SupportFormInput; setForm: React.Dispatch<React.SetStateAction<SupportFormInput>>;
  token: string | null; person: SupportFormPerson | null; onSent: (s: Sent) => void; onOther: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof SupportFormInput) => (value: string) => { setError(null); setForm(x => ({ ...x, [key]: value })); };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const wrong = problem(f);
    if (wrong) return setError(t(wrong));
    setError(null);
    setBusy(true);
    supportFormApi.submit(token, f).then(onSent).catch(err => { setError(describe(err)); setBusy(false); });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <h1 className="text-xl font-bold" style={{ color: C.textPrimary }}>{t("How can we help?")}</h1>
        <p className="text-sm mt-1" style={{ color: C.textSecondary }}>{t("Tell us what happened and our support team will answer you.")}</p>
      </div>

      {person && (
        <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm" style={{ background: C.goldLight, color: C.textPrimary }}>
          <UserRound size={16} className="shrink-0" style={{ color: C.gold }} />
          <span className="flex-1 min-w-0">{t("Your details come from your ZeTime account.")}</span>
          <button type="button" onClick={onOther} className="text-xs font-semibold underline shrink-0">{t("Not you?")}</button>
        </div>
      )}

      <Field label="Full name"><Text value={f.name} onChange={set("name")} maxLength={120} autoComplete="name" className={staffInput} /></Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Phone"><Text type="tel" dir="ltr" value={f.phone} onChange={v => set("phone")(englishDigits(v))} maxLength={30} autoComplete="tel" className={staffInput} /></Field>
        <Field label="Email"><Text type="email" dir="ltr" value={f.email} onChange={set("email")} maxLength={190} autoComplete="email" className={staffInput} /></Field>
      </div>
      <Field label="What is it about?">
        <Choice label="What is it about?" value={f.category} onChange={v => set("category")(v as SupportCategory)} className={staffInput}
          options={[{ value: "", label: t("Choose…") }, ...Object.entries(SUPPORT_CATEGORIES).map(([value, label]) => ({ value, label: t(label) }))]} />
      </Field>
      <Field label="Booking number (optional)"><Text dir="ltr" value={f.booking_reference} onChange={v => set("booking_reference")(englishDigits(v))} maxLength={50} className={staffInput} /></Field>
      <Field label="Subject"><Text value={f.subject} onChange={set("subject")} maxLength={150} className={staffInput} /></Field>
      <Field label="Describe the problem">
        <textarea value={f.message} onChange={e => set("message")(e.target.value)} rows={5} maxLength={2000} className={staffInput} style={inputStyle()} />
      </Field>
      <div aria-hidden="true" className="hidden"><input tabIndex={-1} autoComplete="off" name="fax" value={f.fax} onChange={e => set("fax")(e.target.value)} /></div>

      {error && <StaffError>{error}</StaffError>}
      <StaffButton type="submit" busy={busy}>{t("Send ticket")}</StaffButton>
    </form>
  );
}

function SentMessage({ sent, onAgain }: { sent: Sent; onAgain: () => void }) {
  return (
    <div className="rounded-xl border p-6 text-center space-y-3" role="status" style={{ background: C.card, borderColor: C.border }}>
      <CheckCircle2 size={40} className="mx-auto" style={{ color: C.greenText }} />
      <h1 className="text-xl font-bold" style={{ color: C.textPrimary }}>{t("We received your ticket")}</h1>
      <p className="text-sm" style={{ color: C.textSecondary }}>{t(sent.replies_in_app
        ? "Our answer will appear in the app, in your chat with ZeTime support."
        : "We will contact you by phone or email.")}</p>
      <div className="text-xs" style={{ color: C.textMuted }}>{t("Ticket number")}</div>
      <div className="text-lg font-mono font-bold" dir="ltr" lang={_lang} style={{ color: C.textPrimary }}>{sent.reference}</div>
      <button type="button" onClick={onAgain} className="text-sm font-semibold underline" style={{ color: C.gold }}>{t("Send another ticket")}</button>
    </div>
  );
}
