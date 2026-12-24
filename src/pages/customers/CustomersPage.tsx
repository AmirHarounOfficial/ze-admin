import React, { useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { SearchBar, TableWrapper, Th, Td, SkeletonRow, StatusBadge, Avatar } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { FilterSelect } from "@/components/ui/Toolbar";
import { ExportButton } from "@/components/ui/ExportButton";
import { customersApi, CustomerListParams } from "@/api/endpoints";
import { customersCsv } from "@/api/exports";
import { useDebounced } from "@/api/useDebounced";
import { date, money, num } from "@/api/format";

export function CustomersPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<NonNullable<CustomerListParams["sort"]>>("newest");
  const [status, setStatus] = useState<"all" | NonNullable<CustomerListParams["status"]>>("all");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);

  const params: CustomerListParams = { search: debouncedSearch.trim() || undefined, status: status === "all" ? undefined : status, sort, page, per_page: 20 };
  const list = useQuery({
    queryKey: ["customers", params],
    queryFn: () => customersApi.list(params),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <SearchBar placeholder={t("Search by name, email, phone…")} value={search}
          onChange={v => { setSearch(v); setPage(1); }} />
        <FilterSelect label="Status" value={status} onChange={v => { setStatus(v as typeof status); setPage(1); }}
          options={[{ value: "all", label: t("All customers") }, { value: "active", label: t("Active") }, { value: "suspended", label: t("Suspended") }]} />
        <select value={sort} onChange={e => { setSort(e.target.value as typeof sort); setPage(1); }}
          className="px-3 py-2 rounded-lg border text-xs font-medium outline-none"
          style={{ borderColor: C.border, background: C.card, color: C.textPrimary }} aria-label={t("Sort")}>
          <option value="newest">{t("Newest first")}</option>
          <option value="oldest">{t("Oldest first")}</option>
          <option value="name">{t("Name (A–Z)")}</option>
        </select>
        <ExportButton sheet={customersCsv} load={paging => customersApi.list({ ...params, ...paging })} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead>
            <tr>
              <Th>{t("ID")}</Th><Th>{t("Name")}</Th><Th>{t("Email")}</Th><Th>{t("Phone")}</Th>
              <Th>{t("Wallet")}</Th><Th>{t("Bookings")}</Th><Th>{t("Joined")}</Th><Th>{""}</Th>
            </tr>
          </thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} cols={8} />)
              : list.data.data.length === 0 ? <EmptyRow cols={8} label="No customers match your search." />
              : list.data.data.map(c => (
                <tr key={c.id} onClick={() => navigate(`/customers/${c.id}`)} className="hover:bg-slate-500/5 transition-colors cursor-pointer">
                  <Td mono>{c.id}</Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      {c.image_url
                        ? <img src={c.image_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                        : <Avatar name={c.name || "?"} size={24} />}
                      <span className="font-medium">{c.name || "—"}</span>
                      {c.suspended_at && <StatusBadge status="suspended" />}
                    </div>
                  </Td>
                  <Td><span style={{ color: C.textSecondary }}>{c.email ?? "—"}</span></Td>
                  <Td mono><span className="text-xs" dir="ltr">{c.phone ?? "—"}</span></Td>
                  <Td mono>{c.wallet ? money(c.wallet.balance, c.wallet.currency) : "—"}</Td>
                  <Td>{num(c.bookings_count)}</Td>
                  <Td><span style={{ color: C.textMuted }}>{date(c.created_at)}</span></Td>
                  <Td><ChevronRight size={14} color={C.textMuted} className="rtl:rotate-180" /></Td>
                </tr>
              ))}
          </tbody>
        </TableWrapper>
      )}

      {list.data && (
        <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />
      )}
    </div>
  );
}
