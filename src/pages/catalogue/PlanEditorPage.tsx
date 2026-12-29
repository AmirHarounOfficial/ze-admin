// Creates or edits a provider plan in four steps and a review, with a live card beside them.
import React, { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useOutletContext, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CalendarClock, CalendarDays, Check as Tick, CheckCircle2, Clock, Layers, Pencil, Plus, RefreshCw, Zap } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { BackBtn, SearchBar } from "@/components/ui/CommonUI";
import { ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { Field, Text, cairoToday, day } from "@/components/hr/shared";
import { Check, LongText, Note, Thumb, inLanguage, moduleName, useCatalogueAction } from "@/components/catalogue/shared";
import { AUDIENCE, FEATURE_LIBRARY, MONTHS, PAYMENT, PLANS_URL, Pill, PlanCard, lengthLabel, sameFeature } from "@/components/catalogue/plans";
import { catalogueApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { money, num } from "@/api/format";
import type { Localized, Plan, PlanModule } from "@/api/types";

const STEPS = [
  { title: "Modules", hint: "Choose the services" }, { title: "Plan details", hint: "Name and price" },
  { title: "Features", hint: "What the card lists" }, { title: "Validity", hint: "Length and start" },
];
const REVIEW = STEPS.length;
const DRAFT_KEY = "zetime_plan_draft";
const MAX_FEATURES = 20;

const BLANK = {
  modules: [] as number[], allModules: false,
  name_en: "", name_ar: "", description_en: "", description_ar: "", price: "", points: "", package_type: "individual" as Plan["package_type"],
  type: "prepaid" as Plan["type"], branches_limit: "", staff_limit: "", is_active: true,
  features: [] as Localized[], duration_months: 1, later: false, available_from: "",
};
type Form = typeof BLANK;

const FIELDS: Record<string, string> = {
  module_ids: "Choose at least one module, or all modules.",
  name_en: "Enter the name in English.", name_ar: "Enter the name in Arabic.", price: "Enter a price with at most 2 decimals.",
  points: "Enter whole points, zero or more.", branches_limit: "Enter a whole number, or leave it empty for no limit.",
  staff_limit: "Enter a whole number, or leave it empty for no limit.", features: "Write each feature in both languages, or remove it.",
  available_from: "Choose a day after today for the plan to go on sale.",
};
const LIMIT = /^(\d{1,4}|10000)?$/;

/** The first thing wrong in a step, as a key of FIELDS. */
function problemIn(step: number, f: Form): string | null {
  if (step === 0) return f.allModules || f.modules.length ? null : "module_ids";
  if (step === 1) return !f.name_en.trim() ? "name_en" : !f.name_ar.trim() ? "name_ar" : !/^\d{1,6}(\.\d{1,2})?$/.test(f.price.trim()) ? "price"
    : !/^(\d{1,6}|1000000)$/.test(f.points.trim()) ? "points" : !LIMIT.test(f.branches_limit.trim()) ? "branches_limit" : !LIMIT.test(f.staff_limit.trim()) ? "staff_limit" : null;
  if (step === 3) return f.later && !(f.available_from > cairoToday()) ? "available_from" : null;
  return null;
}

const formOf = (p: Plan): Form => ({
  modules: p.module_ids, allModules: p.module_ids.length === 0,
  name_en: p.name.en ?? "", name_ar: p.name.ar ?? "", description_en: p.description.en ?? "", description_ar: p.description.ar ?? "",
  price: String(p.price), points: String(p.points), package_type: p.package_type, type: p.type,
  branches_limit: String(p.branches_limit ?? ""), staff_limit: String(p.staff_limit ?? ""), is_active: p.status !== "inactive",
  features: p.features, duration_months: p.duration_months, later: p.status === "scheduled" || (p.available_from ?? "") > cairoToday(), available_from: p.available_from ?? "",
});

/** An unfinished new plan, kept in this browser. */
function readDraft(): { form: Form; step: number } | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
    return d && Array.isArray(d.form?.modules) && Array.isArray(d.form?.features) ? { form: { ...BLANK, ...d.form }, step: Math.min(REVIEW, Math.max(0, Number(d.step) || 0)) } : null;
  } catch { return null; }
}

export function PlanEditorPage() {
  const { id } = useParams();
  const canEdit = useAuth().can("dashboard.catalogue.manage");
  const q = useQuery({ queryKey: ["catalogue", "plans"], queryFn: catalogueApi.plans });

  if (!canEdit) return <Navigate to={PLANS_URL} replace />;
  if (q.isPending) return <LoadingBlock height={320} />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  const plan = id ? q.data.data.find(p => String(p.id) === id) : undefined;
  if (!q.data.meta.ready || (id && !plan)) return <Navigate to={PLANS_URL} replace />;
  return <Editor key={id ?? "new"} plan={plan} modules={q.data.meta.modules ?? []} />;
}

function Editor({ plan, modules }: { plan?: Plan; modules: PlanModule[] }) {
  const navigate = useNavigate();
  const { showToast } = useOutletContext<RootCtx>();
  const [draft] = useState(() => (plan ? null : readDraft()));
  const [f, setF] = useState<Form>(() => (plan ? formOf(plan) : draft?.form ?? BLANK));
  const [step, setStep] = useState(plan ? REVIEW : draft?.step ?? 0);
  const [sure, setSure] = useState(false);
  const [dropping, setDropping] = useState(false);
  const saved = useRef(false);
  const set = <K extends keyof Form>(key: K) => (v: Form[K]) => setF(p => ({ ...p, [key]: v }));
  const limit = (v: string) => (v.trim() === "" ? null : Number(v));

  const a = useCatalogueAction(() => catalogueApi.savePlan(plan?.id ?? null, {
    name_en: f.name_en.trim(), name_ar: f.name_ar.trim(), description_en: f.description_en.trim() || null, description_ar: f.description_ar.trim() || null,
    price: f.price.trim(), package_type: f.package_type, type: f.type, duration_months: f.duration_months, points: Number(f.points),
    branches_limit: limit(f.branches_limit), staff_limit: limit(f.staff_limit), features: f.features,
    module_ids: f.allModules ? [] : f.modules, is_active: f.is_active, available_from: f.available_from || null,
  }), () => {
    saved.current = true;
    if (!plan) localStorage.removeItem(DRAFT_KEY);
    showToast(t(plan ? "Plan saved." : "Plan created."));
    navigate(PLANS_URL);
  }, "catalogue", FIELDS);

  useEffect(() => {
    if (!plan && !saved.current && (f !== BLANK || step > 0)) localStorage.setItem(DRAFT_KEY, JSON.stringify({ form: f, step }));
  }, [plan, f, step]);

  // An answer to the message makes it out of date.
  const { setError } = a;
  useEffect(() => setError(null), [f, sure, setError]);

  function go(to: number) {
    // Forward only past steps that are complete.
    for (let s = 0; s < Math.min(to, REVIEW); s++) {
      const problem = problemIn(s, f);
      if (problem) { setStep(s); a.setError(t(FIELDS[problem])); return; }
    }
    a.setError(null);
    setStep(to);
    window.scrollTo({ top: 0 });
  }
  function save() {
    for (let s = 0; s < REVIEW; s++) if (problemIn(s, f)) return go(REVIEW);
    sure ? a.submit() : a.setError(t("Tick the box to confirm first."));
  }
  function addFeature(x: Localized) {
    if (f.features.length >= MAX_FEATURES) return a.setError(t("A plan can list at most 20 features."));
    a.setError(null);
    if (!f.features.some(y => sameFeature(x, y))) set("features")([...f.features, { en: x.en, ar: x.ar }]);
  }

  const chosen = f.allModules ? [] : modules.filter(m => f.modules.includes(m.id));
  const card = (
    <PlanCard modules={chosen} dropping={dropping} onRemove={step === 2 ? i => set("features")(f.features.filter((_, j) => j !== i)) : undefined}
      plan={{ name: { en: f.name_en, ar: f.name_ar }, description: { en: f.description_en, ar: f.description_ar }, price: Number(f.price) || 0, points: Number(f.points) || 0, duration_months: f.duration_months, package_type: f.package_type, features: f.features }} />
  );

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3"><BackBtn to={PLANS_URL} /><h1 className="text-lg font-bold" style={{ color: C.textPrimary }}>{plan ? `${t("Edit plan")}: ${inLanguage(plan.name)}` : t("New plan")}</h1></div>
        {!plan && <span className="flex items-center gap-2 text-xs" style={{ color: C.textMuted }}>{t("Your progress is saved in this browser.")}
          <button type="button" className="underline text-xs" onClick={() => { localStorage.removeItem(DRAFT_KEY); setF(BLANK); setStep(0); setSure(false); a.setError(null); }}>{t("Start over")}</button></span>}
      </div>

      <Stepper step={step} onGo={go} />

      <div className={`grid gap-6 items-start ${step === 0 || step === REVIEW ? "" : "lg:grid-cols-[minmax(0,1fr)_340px]"}`}>
        <div className="space-y-4">
          {step === 0 && <ModulesStep f={f} setF={setF} modules={modules} />}
          {step === 1 && <DetailsStep f={f} set={set} />}
          {step === 2 && <FeaturesStep f={f} chosen={chosen} modules={modules} onAdd={addFeature} />}
          {step === 3 && <ValidityStep f={f} set={set} />}
          {step === REVIEW && <Review f={f} modules={chosen} isNew={!plan} onEdit={go} sure={sure} setSure={setSure} />}
          {a.error && <div role="alert" className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg" style={{ background: C.redLight, color: C.red }}><AlertCircle size={13} className="shrink-0" /> {a.error}</div>}
          <div className="flex items-center justify-between gap-3 border-t pt-4" style={{ borderColor: C.border }}>
            <button type="button" className="px-4 py-2 rounded-lg border text-sm font-medium" style={{ borderColor: C.border, color: C.textPrimary }}
              onClick={() => (step === 0 ? navigate(PLANS_URL) : go(step - 1))}>{t(step === 0 ? "Cancel" : "Back")}</button>
            <button type="button" disabled={a.busy} className="px-5 py-2 rounded-lg text-sm font-semibold text-white flex items-center gap-2"
              style={{ background: "linear-gradient(135deg, #7C3AED, #5B21B6)", opacity: a.busy ? 0.7 : 1 }} onClick={() => (step === REVIEW ? save() : go(step + 1))}>
              {a.busy && <RefreshCw size={13} className="animate-spin" />}
              {t(step === REVIEW ? (plan ? "Save plan" : "Create plan") : step === REVIEW - 1 ? "Continue to review" : "Continue")}
            </button>
          </div>
        </div>
        {step > 0 && step < REVIEW && (
          <div className="lg:sticky lg:top-4 space-y-2"
            onDragOver={step === 2 ? e => { e.preventDefault(); setDropping(true); } : undefined}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false); }}
            onDrop={step === 2 ? e => { e.preventDefault(); setDropping(false); const x = FEATURE_LIBRARY[Number(e.dataTransfer.getData("text/plain") || -1)]; if (x) addFeature(x); } : undefined}>
            <div className="text-xs font-semibold" style={{ color: C.purple }}>{t("Card preview")}</div>
            {card}
          </div>
        )}
      </div>
    </div>
  );
}

function Stepper({ step, onGo }: { step: number; onGo: (s: number) => void }) {
  return (
    <div className="space-y-3">
      <div className="flex justify-between text-xs">
        <span style={{ color: C.textSecondary }}>{step === REVIEW ? t("Review and confirm") : `${t("Step")} ${num(step + 1)} ${t("of")} ${num(REVIEW)}`}</span>
        <span style={{ color: C.purple }}>{num(Math.round((step / REVIEW) * 100))}% {t("complete")}</span>
      </div>
      <ol className="grid grid-cols-4 gap-1">
        {STEPS.map((s, i) => {
          const done = i < step, now = i === step;
          return (
            <li key={s.title} className="relative">
              {i > 0 && <span aria-hidden className="absolute top-[18px] h-0.5 end-1/2 w-full" style={{ background: i <= step ? C.purple : C.border }} />}
              <button type="button" aria-current={now ? "step" : undefined} onClick={() => onGo(i)} className="relative z-10 w-full flex flex-col items-center text-center gap-1">
                <span className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold border-2"
                  style={done ? { background: C.purple, borderColor: C.purple, color: "#fff" } : now ? { background: "#18181B", borderColor: C.purple, color: "#fff" } : { background: C.card, borderColor: C.border, color: C.textMuted }}>
                  {done ? <Tick size={16} /> : num(i + 1)}
                </span>
                <span className="text-xs font-semibold" style={{ color: done ? C.purple : now ? C.textPrimary : C.textMuted }}>{t(s.title)}</span>
                <span className="text-[11px] hidden sm:block" style={{ color: C.textMuted }}>{t(s.hint)}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const Heading = ({ title, hint }: { title: string; hint: string }) => (
  <div><h2 className="text-xl font-bold" style={{ color: C.textPrimary }}>{t(title)}</h2><p className="text-sm mt-1" style={{ color: C.textSecondary }}>{t(hint)}</p></div>
);

const Box = ({ children }: { children: React.ReactNode }) => <div className="rounded-2xl border p-5 space-y-4" style={{ background: C.card, borderColor: C.border }}>{children}</div>;

/** One of a few large options. */
function Option({ on, onClick, title, hint, icon, center }: { on: boolean; onClick: () => void; title: string; hint?: string; icon?: React.ReactNode; center?: boolean }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`rounded-xl border-2 p-3 flex items-center gap-3 ${center ? "justify-center text-center" : "text-start"}`}
      style={{ borderColor: on ? C.purple : C.border, background: on ? C.purpleLight : C.bg }}>
      {icon && <span style={{ color: on ? C.purple : C.textMuted }}>{icon}</span>}
      <span><span className="block text-sm font-semibold" style={{ color: on ? C.purple : C.textPrimary }}>{t(title)}</span>{hint && <span className="block text-[11px]" style={{ color: C.textSecondary }}>{t(hint)}</span>}</span>
    </button>
  );
}

type SetField = <K extends keyof Form>(key: K) => (v: Form[K]) => void;

function ModulesStep({ f, setF, modules }: { f: Form; setF: React.Dispatch<React.SetStateAction<Form>>; modules: PlanModule[] }) {
  const toggle = (id: number) => setF(p => ({ ...p, allModules: false, modules: p.modules.includes(id) ? p.modules.filter(x => x !== id) : [...p.modules, id] }));
  const tile = (key: React.Key, on: boolean, onClick: () => void, picture: React.ReactNode, title: string, note?: string) => (
    <button key={key} type="button" aria-pressed={on} onClick={onClick} className="relative rounded-2xl border-2 p-5 text-start transition-shadow hover:shadow-md"
      style={{ background: C.card, borderColor: on ? C.purple : C.border }}>
      {on && <span className="absolute top-3 end-3 w-6 h-6 rounded-full flex items-center justify-center" style={{ background: C.purple }}><Tick size={14} color="#fff" /></span>}
      {picture}
      <span className="block mt-3 text-sm font-bold" style={{ color: C.textPrimary }}>{title}</span>
      {note && <span className="block text-xs mt-0.5" style={{ color: C.textSecondary }}>{note}</span>}
    </button>
  );
  return (
    <>
      <Heading title="Choose the modules" hint="Only providers who work in these modules see the plan and can buy it. You can choose more than one." />
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
        {tile("all", f.allModules, () => setF(p => ({ ...p, allModules: !p.allModules, modules: [] })),
          <span className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: C.purpleLight }}><Layers size={22} color={C.purple} /></span>, t("All modules"), t("Also modules added later"))}
        {modules.map(m => tile(m.id, !f.allModules && f.modules.includes(m.id), () => toggle(m.id), <Thumb url={m.image_url} contain className="w-12 h-12 rounded-xl" />, moduleName(m), m.is_active ? undefined : t("inactive")))}
      </div>
    </>
  );
}

function DetailsStep({ f, set }: { f: Form; set: SetField }) {
  return (
    <>
      <Heading title="Plan details" hint="The basics that providers see before they buy." />
      <Box>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Name in English"><Text value={f.name_en} onChange={set("name_en")} dir="ltr" maxLength={100} /></Field>
          <Field label="Name in Arabic"><Text value={f.name_ar} onChange={set("name_ar")} dir="rtl" maxLength={100} /></Field>
          <Field label="Description in English (optional)"><LongText value={f.description_en} onChange={set("description_en")} maxLength={500} dir="ltr" /></Field>
          <Field label="Description in Arabic (optional)"><LongText value={f.description_ar} onChange={set("description_ar")} maxLength={500} dir="rtl" /></Field>
          <Field label="Price (EGP)" hint="Before tax."><Text value={f.price} onChange={set("price")} dir="ltr" inputMode="decimal" placeholder="0.00" /></Field>
          <Field label="Points balance" hint="Points the provider gets when they buy."><Text value={f.points} onChange={set("points")} dir="ltr" inputMode="numeric" placeholder="1000" /></Field>
        </div>
        <Group label="Who can buy it">{Object.entries(AUDIENCE).map(([v, label]) => <Option key={v} center on={f.package_type === v} onClick={() => set("package_type")(v as Form["package_type"])} title={label} />)}</Group>
        <Group label="Payment">{Object.entries(PAYMENT).map(([v, label]) => <Option key={v} center on={f.type === v} onClick={() => set("type")(v as Form["type"])} title={label} />)}</Group>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Branches" hint="Empty means no limit."><Text value={f.branches_limit} onChange={set("branches_limit")} dir="ltr" inputMode="numeric" /></Field>
          <Field label="Staff" hint="Empty means no limit."><Text value={f.staff_limit} onChange={set("staff_limit")} dir="ltr" inputMode="numeric" /></Field>
        </div>
        <Check label="The plan is active" hint="Turn it off to save the plan without selling it." checked={f.is_active} onChange={set("is_active")} />
      </Box>
    </>
  );
}

const Group = ({ label, children, cols = "grid-cols-2" }: { label: string; children: React.ReactNode; cols?: string }) => (
  <div role="group" aria-label={t(label)}><div className="text-xs font-semibold mb-1.5" style={{ color: C.textSecondary }}>{t(label)}</div><div className={`grid gap-3 ${cols}`}>{children}</div></div>
);

function FeaturesStep({ f, chosen, modules, onAdd }: { f: Form; chosen: PlanModule[]; modules: PlanModule[]; onAdd: (x: Localized) => void }) {
  const [search, setSearch] = useState("");
  const [own, setOwn] = useState<Localized>({ en: "", ar: "" });
  const term = search.trim().toLowerCase();
  const offered = FEATURE_LIBRARY.map((x, i) => ({ ...x, i }))
    .filter(x => x.module === "all" || f.allModules || chosen.some(m => m.id === x.module))
    .filter(x => !term || `${x.en} ${x.ar}`.toLowerCase().includes(term));
  const ready = own.en.trim() && own.ar.trim();
  return (
    <>
      <Heading title="Features" hint="Choose the lines that the plan card lists. They describe the plan; they don't switch anything on or off in the app." />
      <div className="rounded-xl px-4 py-3 flex items-center gap-3 text-sm" style={{ background: C.purpleLight, color: C.purple }}><Zap size={16} className="shrink-0" /><span>{t("Points balance")}: <b>{num(Number(f.points) || 0)}</b></span></div>
      <Box>
        <div className="flex items-center justify-between"><b className="text-sm" style={{ color: C.textPrimary }}>{t("Feature library")}</b><span className="text-xs" style={{ color: C.textMuted }}>{num(offered.length)}</span></div>
        <SearchBar placeholder="Search for a feature…" value={search} onChange={setSearch} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {offered.map(x => {
            const used = f.features.some(y => sameFeature(x, y));
            const mod = modules.find(m => m.id === x.module);
            return (
              <div key={x.i} draggable={!used} onDragStart={e => e.dataTransfer.setData("text/plain", String(x.i))} className={`rounded-xl border p-3 flex items-center gap-2 ${used ? "" : "cursor-grab"}`}
                style={{ borderColor: C.border, background: C.bg, opacity: used ? 0.55 : 1 }}>
                <span className="flex-1 min-w-0"><span className="block text-xs font-semibold mb-1" style={{ color: C.textPrimary }}>{inLanguage(x)}</span><Pill tone={mod ? "purple" : "plain"}>{mod ? moduleName(mod) : t("Any module")}</Pill></span>
                <button type="button" disabled={used} aria-label={`${t("Add")}: ${inLanguage(x)}`} onClick={() => onAdd(x)} className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ background: C.card, color: used ? C.green : C.purple }}>
                  {used ? <Tick size={14} /> : <Plus size={14} />}
                </button>
              </div>
            );
          })}
        </div>
        {offered.length === 0 && <p className="text-xs text-center py-3" style={{ color: C.textMuted }}>{t("Nothing matches.")}</p>}
      </Box>
      <Box>
        <b className="text-sm" style={{ color: C.textPrimary }}>{t("Write your own")}</b>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
          <Text value={own.en ?? ""} onChange={en => setOwn(p => ({ ...p, en }))} dir="ltr" maxLength={200} placeholder={t("English")} aria-label={t("English")} />
          <Text value={own.ar ?? ""} onChange={ar => setOwn(p => ({ ...p, ar }))} dir="rtl" maxLength={200} placeholder={t("Arabic")} aria-label={t("Arabic")} />
          <button type="button" disabled={!ready} onClick={() => { onAdd({ en: own.en!.trim(), ar: own.ar!.trim() }); setOwn({ en: "", ar: "" }); }}
            className="px-3 py-2 rounded-lg text-xs font-semibold text-white" style={{ background: C.purple, opacity: ready ? 1 : 0.5 }}>{t("Add")}</button>
        </div>
      </Box>
    </>
  );
}

function ValidityStep({ f, set }: { f: Form; set: SetField }) {
  return (
    <>
      <Heading title="Validity" hint="How long the plan runs, and when it goes on sale." />
      <Box>
        <Group label="Plan length" cols="grid-cols-2 sm:grid-cols-4">
          {Object.entries(MONTHS).map(([m, label]) => <Option key={m} center on={f.duration_months === Number(m)} onClick={() => set("duration_months")(Number(m))} title={label} />)}
        </Group>
        <Group label="On sale" cols="grid-cols-1 sm:grid-cols-2">
          <Option on={!f.later} onClick={() => { set("later")(false); set("available_from")(""); }} title="Right away" hint="As soon as it is saved" icon={<Clock size={18} />} />
          <Option on={f.later} onClick={() => set("later")(true)} title="From a later day" hint="Hidden in the app until then" icon={<CalendarClock size={18} />} />
        </Group>
        {f.later && <Field label="First day on sale"><Text type="date" value={f.available_from} onChange={set("available_from")} dir="ltr" min={cairoToday()} /></Field>}
      </Box>
      <Box>
        <b className="text-sm" style={{ color: C.textPrimary }}>{t("What happens at the end")}</b>
        <ul className="text-xs space-y-2" style={{ color: C.textSecondary }}>
          <li className="flex gap-2"><CalendarDays size={14} className="shrink-0" />{t("The plan stops on its last day, and points that were not used are removed.")}</li>
          <li className="flex gap-2"><RefreshCw size={14} className="shrink-0" />{t("If the provider buys a new plan before that day, the points left move to it until the old end date.")}</li>
        </ul>
      </Box>
    </>
  );
}

function Review({ f, modules, isNew, onEdit, sure, setSure }: { f: Form; modules: PlanModule[]; isNew: boolean; onEdit: (s: number) => void; sure: boolean; setSure: (v: boolean) => void }) {
  const limit = (v: string) => (v.trim() ? num(Number(v)) : t("No limit"));
  const fact = (icon: React.ReactNode, label: string, value: string) => (
    <div className="rounded-xl p-3" style={{ background: "rgba(255,255,255,0.08)" }}><div className="flex items-center gap-1.5 text-[11px] text-slate-300">{icon} {t(label)}</div><b className="text-sm text-white">{value}</b></div>
  );
  const part = (title: string, step: number, body: React.ReactNode) => (
    <div className="rounded-2xl border" style={{ background: C.card, borderColor: C.border }}>
      <div className="flex justify-between items-center px-5 py-3 border-b" style={{ borderColor: C.border }}>
        <b className="text-sm" style={{ color: C.textPrimary }}>{t(title)}</b>
        <button type="button" onClick={() => onEdit(step)} className="text-xs flex items-center gap-1" style={{ color: C.purple }}><Pencil size={12} /> {t("Edit")}</button>
      </div>
      <div className="p-5">{body}</div>
    </div>
  );
  const value = (label: string, v: string) => <div key={label}><div className="text-[11px]" style={{ color: C.textMuted }}>{t(label)}</div><div className="text-sm font-medium break-words" style={{ color: C.textPrimary }}><bdi>{v || "—"}</bdi></div></div>;
  return (
    <>
      <Heading title="Review and confirm" hint="Check the plan before you save it." />
      <div className="rounded-2xl p-5 space-y-4" style={{ background: "linear-gradient(135deg, #18181B, #1E1B2E)" }}>
        <div className="flex justify-between gap-4 flex-wrap">
          <div><div className="text-xl font-bold text-white" dir="auto">{inLanguage({ en: f.name_en, ar: f.name_ar })}</div><div className="text-xs text-slate-300 mt-1">{t(AUDIENCE[f.package_type])} · {t(f.is_active ? "Active" : "Inactive")}</div></div>
          <div className="text-end"><div className="text-2xl font-bold text-white">{money(Number(f.price) || 0)}</div><div className="text-[11px] text-slate-300">{t("before tax")}</div></div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {fact(<Zap size={12} />, "Points", num(Number(f.points) || 0))}
          {fact(<CalendarDays size={12} />, "Length", lengthLabel(f.duration_months))}
          {fact(<Layers size={12} />, "Modules", f.allModules ? t("All") : num(modules.length))}
          {fact(<CheckCircle2 size={12} />, "Features", num(f.features.length))}
        </div>
      </div>
      {part("Modules", 0, <div className="flex flex-wrap gap-2">{f.allModules ? <Pill>{t("All modules")}</Pill> : modules.map(m => <Pill key={m.id}>{moduleName(m)}</Pill>)}</div>)}
      {part("Plan details", 1, <div className="grid grid-cols-2 md:grid-cols-3 gap-4">{[
        value("Name in English", f.name_en), value("Name in Arabic", f.name_ar), value("Payment", t(PAYMENT[f.type])),
        value("Branches", limit(f.branches_limit)), value("Staff", limit(f.staff_limit)), value("Description", inLanguage({ en: f.description_en, ar: f.description_ar })),
      ]}</div>)}
      {part("Features", 2, f.features.length ? <ul className="grid sm:grid-cols-2 gap-2">{f.features.map((x, i) => <li key={i} className="text-xs flex gap-2" style={{ color: C.textPrimary }}><Tick size={14} color={C.green} className="shrink-0" /><span dir="auto">{inLanguage(x)}</span></li>)}</ul> : <span className="text-xs" style={{ color: C.textMuted }}>{t("No features listed.")}</span>)}
      {part("Validity", 3, <div className="grid grid-cols-2 gap-4">{value("Plan length", lengthLabel(f.duration_months))}{value("On sale", f.later ? `${t("From")} ${day(f.available_from)}` : t("Right away"))}</div>)}
      <Note><Check label={isNew ? "I checked the price, points and length" : "I checked the changes"} checked={sure} onChange={setSure}
        hint="Later changes apply only to new subscriptions. Providers keep what they already bought." /></Note>
    </>
  );
}
