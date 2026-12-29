// Stylists of salons, and freelancers.
import React, { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { ModuleTag, OutlineBtn, SearchBar, SkeletonRow, StatusBadge, TableWrapper, Td, Th } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { FilterSelect, RefreshButton } from "@/components/ui/Toolbar";
import { Thumb } from "@/components/catalogue/shared";
import { salonsApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { localized } from "@/api/format";
import type { SalonRef, SalonStylist } from "@/api/types";
import { Rating, ReasonDialog, SALONS_KEY, SALONS_URL, SalonFilter, salonLabel } from "./shared";

type State = "all" | "on" | "off";

export function SalonStylistsTable({ salonId, salons = [] }: { salonId?: number; salons?: SalonRef[] }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const { showToast } = useOutletContext<RootCtx>();
  const canEdit = useAuth().can("dashboard.bookings.salons.manage");
  const [state, setState] = useState<State>("all");
  const [salon, setSalon] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [switching, setSwitching] = useState<SalonStylist | null>(null);
  const debounced = useDebounced(search);
  const params = { salon_id: salonId ?? (salon === "all" ? undefined : Number(salon)), status: state === "all" ? undefined : state, search: debounced.trim() || undefined, page, per_page: 20 };
  const list = useQuery({ queryKey: [SALONS_KEY, "stylists", params], queryFn: () => salonsApi.stylists(params), placeholderData: keepPreviousData });
  const feature = useMutation({
    mutationFn: (s: SalonStylist) => salonsApi.saveStylist(s.id, { is_featured: !s.is_featured }),
    onSuccess: () => { showToast(t("Stylist saved.")); client.invalidateQueries({ queryKey: [SALONS_KEY] }); },
    onError: err => showToast(err instanceof ApiError ? t(err.message) : t("Something went wrong")),
  });
  const one = salonId !== undefined;
  const cols = 4 + (one ? 0 : 1) + (canEdit ? 1 : 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <FilterSelect label="Status" value={state} onChange={v => { setState(v); setPage(1); }}
          options={[{ value: "all", label: "On and off" }, { value: "on", label: "On" }, { value: "off", label: "Off" }]} />
        {!one && salons.length > 1 && <SalonFilter salons={salons} value={salon} onChange={v => { setSalon(v); setPage(1); }} />}
        <SearchBar placeholder={t("Search by stylist or salon…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
        <RefreshButton busy={list.isFetching} onClick={() => list.refetch()} />
      </div>
      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>{t("Stylist")}</Th>{!one && <Th>{t("Salon")}</Th>}<Th>{t("Specialty")}</Th><Th>{t("Rating")}</Th><Th>{t("Status")}</Th>{canEdit && <Th>{t("Actions")}</Th>}</tr></thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? [1, 2, 3].map(i => <SkeletonRow key={i} cols={cols} />)
              : list.data.data.length === 0 ? <EmptyRow cols={cols} label="No stylists match these filters." />
              : list.data.data.map(s => (
                <tr key={s.id}>
                  <Td>
                    <div className="flex items-center gap-2">
                      <Thumb url={s.image_url} className="w-8 h-8 rounded-full" />
                      <div className="min-w-0">
                        <span className="flex items-center gap-1.5 font-medium"><bdi>{localized(s.name)}</bdi>{s.is_featured && <Sparkles size={12} color={C.gold} aria-label={t("Featured")} />}</span>
                        <span className="block text-xs" style={{ color: C.textMuted }} dir="auto">
                          {[s.title && localized(s.title), s.branch && localized(s.branch.name)].filter(Boolean).join(" · ") || `#${s.id}`}
                        </span>
                      </div>
                    </div>
                  </Td>
                  {!one && (
                    <Td>
                      {s.is_freelancer ? <ModuleTag label={t("Freelancer")} />
                        : <button className="text-sm text-start hover:underline" style={{ color: C.blueMid }} onClick={() => navigate(`${SALONS_URL}/${s.salon.id}`)}><bdi>{salonLabel(s.salon)}</bdi></button>}
                    </Td>
                  )}
                  <Td><span dir="auto">{s.specialty ? localized(s.specialty.name) : "—"}</span></Td>
                  <Td><Rating rating={s.rating} /></Td>
                  <Td><StatusBadge status={s.is_active ? "active" : "inactive"} /></Td>
                  {canEdit && (
                    <Td>
                      <div className="flex gap-1.5">
                        <OutlineBtn small onClick={() => { if (!feature.isPending) feature.mutate(s); }}>{t(s.is_featured ? "Stop featuring" : "Feature")}</OutlineBtn>
                        {/* A freelancer is turned off as a whole, on their own page. */}
                        {s.is_freelancer
                          ? !one && <OutlineBtn small onClick={() => navigate(`${SALONS_URL}/${s.salon.id}`)}>{t("Open page")}</OutlineBtn>
                          : <OutlineBtn small onClick={() => setSwitching(s)}>{t(s.is_active ? "Turn off" : "Turn on")}</OutlineBtn>}
                      </div>
                    </Td>
                  )}
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
      {switching && (
        <ReasonDialog danger={switching.is_active} title={`${t(switching.is_active ? "Turn off stylist" : "Turn on stylist")}: ${localized(switching.name)}`}
          description={switching.is_active ? "Customers can't choose this stylist any more. Existing bookings stay. The salon can turn them back on in its app." : "Customers can choose this stylist again."}
          confirmLabel={switching.is_active ? "Turn off" : "Turn on"} done="Stylist saved."
          run={reason => salonsApi.saveStylist(switching.id, { is_active: !switching.is_active, reason })} onClose={() => setSwitching(null)} onDone={showToast} />
      )}
    </div>
  );
}
