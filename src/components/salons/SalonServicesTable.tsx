// Services salons offer. Salons write them; admins can only turn them on or off.
import React, { useState } from "react";
import { useOutletContext } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { OutlineBtn, SearchBar, SkeletonRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { Thumb } from "@/components/catalogue/shared";
import { salonsApi } from "@/api/endpoints";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { duration, localized, money } from "@/api/format";
import type { SalonRef, SalonService } from "@/api/types";
import { ReasonDialog, SALONS_KEY, SalonFilter, salonLabel } from "./shared";

type State = "all" | "on" | "off";

export function SalonServicesTable({ salonId, salons = [] }: { salonId?: number; salons?: SalonRef[] }) {
  const { showToast } = useOutletContext<RootCtx>();
  const canEdit = useAuth().can("dashboard.bookings.salons.manage");
  const [state, setState] = useState<State>("all");
  const [salon, setSalon] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [switching, setSwitching] = useState<SalonService | null>(null);
  const debounced = useDebounced(search);
  const params = { salon_id: salonId ?? (salon === "all" ? undefined : Number(salon)), status: state === "all" ? undefined : state, search: debounced.trim() || undefined, page, per_page: 20 };
  const list = useQuery({ queryKey: [SALONS_KEY, "services", params], queryFn: () => salonsApi.services(params), placeholderData: keepPreviousData });
  const one = salonId !== undefined;
  const cols = 5 + (one ? 0 : 1) + (canEdit ? 1 : 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <FilterSelect label="Status" value={state} onChange={v => { setState(v); setPage(1); }}
          options={[{ value: "all", label: "On and off" }, { value: "on", label: "On" }, { value: "off", label: "Off" }]} />
        {!one && salons.length > 1 && <SalonFilter salons={salons} value={salon} onChange={v => { setSalon(v); setPage(1); }} />}
        <SearchBar placeholder={t("Search by service or salon…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <RefreshButton busy={list.isFetching} onClick={() => list.refetch()} />
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>{t("Service")}</Th>{!one && <Th>{t("Salon")}</Th>}<Th>{t("Category")}</Th><Th>{t("Price")}</Th><Th>{t("Duration")}</Th><Th>{t("Status")}</Th>{canEdit && <Th>{t("Actions")}</Th>}</tr></thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? [1, 2, 3].map(i => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No services match these filters." />
              : list.data.data.map(s => (
                <tr key={s.id}>
                  <Td>
                    <div className="flex items-center gap-2">
                      <Thumb url={s.image_url} className="w-8 h-8 rounded-lg" />
                      <div className="min-w-0">
                        <span className="block font-medium max-w-[240px] truncate" dir="auto">{localized(s.name)}</span>
                        <span className="block text-xs" style={{ color: C.textMuted }} dir="auto">
                          {[s.branch && localized(s.branch.name), s.at_home && t("Also at home")].filter(Boolean).join(" · ") || `#${s.id}`}
                        </span>
                      </div>
                    </div>
                  </Td>
                  {!one && <Td><span dir="auto">{salonLabel(s.salon)}</span></Td>}
                  <Td><span dir="auto">{s.category ? localized(s.category.name) : "—"}</span></Td>
                  <Td>
                    <span className="font-mono">{money(s.sale_price ?? s.price)}</span>
                    {s.sale_price !== null && <span className="block text-xs font-mono line-through" style={{ color: C.textMuted }}>{money(s.price)}</span>}
                  </Td>
                  <Td>{duration(s.duration_minutes)}</Td>
                  <Td><StatusBadge status={s.is_active ? "active" : "inactive"} /></Td>
                  {canEdit && <Td><OutlineBtn small onClick={() => setSwitching(s)}>{t(s.is_active ? "Turn off" : "Turn on")}</OutlineBtn></Td>}
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
      {switching && (
        <ReasonDialog danger={switching.is_active} title={`${t(switching.is_active ? "Turn off service" : "Turn on service")}: ${localized(switching.name)}`}
          description={switching.is_active ? "Customers can't book it any more. Existing bookings stay. The salon can turn it back on in its app." : "Customers can book it again."}
          confirmLabel={switching.is_active ? "Turn off" : "Turn on"} done="Service saved."
          run={reason => salonsApi.saveService(switching.id, { is_active: !switching.is_active, reason })} onClose={() => setSwitching(null)} onDone={showToast} />
      )}
    </div>
  );
}
