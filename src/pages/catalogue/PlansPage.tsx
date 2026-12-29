// Plans that providers subscribe to.
import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Pencil, Plus, Power, Trash2, TrendingUp, Users2, Wallet } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ActionDialog } from "@/components/ui/ActionDialog";
import { KPICard, OutlineBtn, PrimaryBtn, SearchBar, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, LoadingBlock } from "@/components/ui/DataStates";
import { CountTabs } from "@/components/ui/Toolbar";
import { day } from "@/components/hr/shared";
import { Note, inLanguage, moduleName, useCatalogueAction } from "@/components/catalogue/shared";
import { AUDIENCE, PAYMENT, PLANS_URL, Pill, lengthLabel } from "@/components/catalogue/plans";
import { SUBSCRIPTIONS_URL } from "@/components/catalogue/subscriptions";
import { catalogueApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { date, money, num } from "@/api/format";
import type { Plan } from "@/api/types";

type Tab = "all" | Plan["status"];
const MODULES_SHOWN = 2;

export function PlansPage() {
  const { showToast } = useOutletContext<RootCtx>();
  const navigate = useNavigate();
  const canEdit = useAuth().can("dashboard.catalogue.manage");
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState<Plan | null>(null);
  const [switching, setSwitching] = useState<Plan | null>(null);
  const q = useQuery({ queryKey: ["catalogue", "plans"], queryFn: catalogueApi.plans });
  const stats = useQuery({ queryKey: ["catalogue", "subscriptions", "stats"], queryFn: () => catalogueApi.subscriptions({ per_page: 5 }) }).data?.meta.stats;

  if (q.isPending) return <LoadingBlock height={280} />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data.meta.ready) return <Note>{t("The plans table on this server is missing columns that the provider app uses. Run the database migrations, then open this page again.")}</Note>;

  const plans = q.data.data, modules = q.data.meta.modules ?? [];
  const count = (s: Plan["status"]) => plans.filter(p => p.status === s).length;
  const term = search.trim().toLowerCase();
  const shown = plans.filter(p => (tab === "all" || p.status === tab) && (!term || `${p.name.en} ${p.name.ar}`.toLowerCase().includes(term)));
  const cols = canEdit ? 8 : 7;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-xs" style={{ color: C.textSecondary }}>{t("Changes apply to new subscriptions. Providers keep the points and dates they already bought.")}</p>
        {canEdit && <PrimaryBtn small onClick={() => navigate(`${PLANS_URL}/new`)}><Plus size={13} /> {t("New plan")}</PrimaryBtn>}
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <KPICard title="Total plans" value={num(plans.length)} sub={`${num(count("inactive"))} ${t("inactive")}`} icon={<BadgeCheck size={15} />} accent={C.blueMid} />
        <KPICard title="Active plans" value={num(count("active"))} sub={`${num(count("scheduled"))} ${t("scheduled")}`} icon={<TrendingUp size={15} />} accent={C.green} />
        <KPICard title="Running subscriptions" value={num(stats?.active)} sub={`${num(stats?.new_this_month)} ${t("new this month")}`} icon={<Users2 size={15} />} accent={C.orange} />
        <KPICard title="Paid by card this month" value={money(stats?.card_fees_this_month)} sub="Money that really came in" icon={<Wallet size={15} />} accent={C.gold} />
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={tab} onChange={setTab} tabs={[
          { key: "all", label: "All", count: plans.length }, { key: "active", label: "Active", count: count("active") },
          { key: "scheduled", label: "Scheduled", count: count("scheduled") }, { key: "inactive", label: "Inactive", count: count("inactive") },
        ]} />
        <div className="flex-1 min-w-48"><SearchBar placeholder="Search for a plan…" value={search} onChange={setSearch} /></div>
      </div>

      <TableWrapper>
        <thead><tr><Th>Plan</Th><Th>Modules</Th><Th>Price</Th><Th>Points</Th><Th>Length</Th><Th>Subscribers</Th><Th>Status</Th>{canEdit && <Th>Actions</Th>}</tr></thead>
        <tbody>
          {shown.length === 0 && <EmptyRow cols={cols} label={plans.length ? "No plans match." : "No plans yet."} />}
          {shown.map(p => {
            const own = modules.filter(m => p.module_ids.includes(m.id));
            return (
              <tr key={p.id}>
                <Td>
                  <div className="text-sm font-medium" dir="auto">{inLanguage(p.name)}</div>
                  <div className="text-[11px]" style={{ color: C.textMuted }}>{t(AUDIENCE[p.package_type])} · {t(PAYMENT[p.type])}{p.created_at && <> · {date(p.created_at)}</>}</div>
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1 max-w-56" title={own.map(moduleName).join("، ")}>
                    {own.length === 0 ? <Pill tone="plain">{t("All modules")}</Pill> : own.slice(0, MODULES_SHOWN).map(m => <Pill key={m.id}>{moduleName(m)}</Pill>)}
                    {own.length > MODULES_SHOWN && <Pill tone="plain"><span dir="ltr">+{num(own.length - MODULES_SHOWN)}</span></Pill>}
                  </div>
                </Td>
                <Td><span className="font-mono text-xs whitespace-nowrap">{money(p.price)}</span></Td>
                <Td><span className="text-xs">{num(p.points)}</span></Td>
                <Td><span className="text-xs whitespace-nowrap">{lengthLabel(p.duration_months)}</span></Td>
                <Td>
                  <button className="text-xs text-start hover:underline" onClick={() => navigate(`${SUBSCRIPTIONS_URL}?plan=${p.id}`)}>
                    {num(p.active_subscriptions_count)} {t("running")}<span className="block text-[11px]" style={{ color: C.textMuted }}>{num(p.subscriptions_count)} {t("in total")}</span>
                  </button>
                </Td>
                <Td><StatusBadge status={p.status} />{p.status === "scheduled" && <div className="text-[11px] mt-1 whitespace-nowrap" style={{ color: C.textMuted }}>{t("From")} {day(p.available_from)}</div>}</Td>
                {canEdit && (
                  <Td>
                    <div className="flex gap-1.5 whitespace-nowrap">
                      <OutlineBtn small onClick={() => navigate(`${PLANS_URL}/${p.id}/edit`)}><Pencil size={12} /> {t("Edit")}</OutlineBtn>
                      <OutlineBtn small onClick={() => setSwitching(p)}><Power size={12} /> {t(p.status === "inactive" ? "Turn on" : "Turn off")}</OutlineBtn>
                      {p.subscriptions_count === 0 && <OutlineBtn small onClick={() => setDeleting(p)}><Trash2 size={12} /> {t("Delete")}</OutlineBtn>}
                    </div>
                  </Td>
                )}
              </tr>
            );
          })}
        </tbody>
      </TableWrapper>
      {switching && <StatusDialog plan={switching} onClose={() => setSwitching(null)} onDone={showToast} />}
      {deleting && <DeleteDialog plan={deleting} onClose={() => setDeleting(null)} onDone={showToast} />}
    </div>
  );
}

type DialogProps = { plan: Plan; onClose: () => void; onDone: (msg: string) => void };

function StatusDialog({ plan, onClose, onDone }: DialogProps) {
  const on = plan.status === "inactive";
  const a = useCatalogueAction(() => catalogueApi.setPlanActive(plan.id, on), () => { onDone(t("Plan saved.")); onClose(); }, "catalogue", {});
  return (
    <ActionDialog open danger={!on} title={`${t(on ? "Turn on" : "Turn off")}: ${inLanguage(plan.name)}`} confirmLabel={t(on ? "Turn on" : "Turn off")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}
      description={t(on ? "Providers can choose it again." : "Providers can't buy it any more. Subscriptions already bought keep running.")} />
  );
}

function DeleteDialog({ plan, onClose, onDone }: DialogProps) {
  const a = useCatalogueAction(() => catalogueApi.deletePlan(plan.id), () => { onDone(t("Plan deleted.")); onClose(); }, "catalogue", {});
  return (
    <ActionDialog open danger title={`${t("Delete plan")}: ${inLanguage(plan.name)}`} confirmLabel={t("Delete plan")} busy={a.busy} error={a.error} onClose={onClose} onConfirm={a.submit}
      description={t("Providers can't choose it any more. It can't be brought back.")} />
  );
}
