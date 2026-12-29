import React, { useState } from "react";
import { useOutletContext } from "react-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Info, RotateCcw, Save } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { Stat, SearchBar, TableWrapper, Th, Td, SkeletonRow, StatusBadge } from "@/components/ui/CommonUI";
import { EmptyRow, ErrorBlock, Pager } from "@/components/ui/DataStates";
import { CountTabs, FilterSelect } from "@/components/ui/Toolbar";
import { inputCls, inputStyle } from "@/components/ui/ActionDialog";
import { contentApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import { useAuth } from "@/api/useAuth";
import { useDebounced } from "@/api/useDebounced";
import { num } from "@/api/format";
import type { TranslationEntry } from "@/api/types";

type Filter = "all" | "missing" | "overridden";

export function TranslationsPage() {
  const { can } = useAuth();
  const mayEdit = can("dashboard.content.translations.manage");
  const [filter, setFilter] = useState<Filter>("all");
  const [group, setGroup] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const params = { filter, group: group || undefined, search: debounced.trim() || undefined, page, per_page: 50 };
  const list = useQuery({ queryKey: ["content", "translations", params], queryFn: () => contentApi.translations(params), placeholderData: keepPreviousData });
  const meta = list.data?.meta;
  const canEdit = mayEdit && meta?.ready !== false;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        <Stat label={t("Strings")} value={meta ? num(meta.stats.total) : "—"} />
        <Stat label={t("Missing Arabic")} value={meta ? num(meta.stats.missing) : "—"} color={C.orange} />
        <Stat label={t("Edited here")} value={meta ? num(meta.stats.overridden) : "—"} color={C.blueMid} />
      </div>

      {meta?.ready === false && (
        <div className="text-xs px-3 py-2.5 rounded-lg" style={{ background: C.orangeLight, color: C.orange }}>
          {t("You can read the texts but not edit them: the language_lines table is missing on the server.")}
        </div>
      )}

      <div className="flex items-start gap-2 text-xs px-3 py-2 rounded-lg" style={{ background: C.blueLight, color: C.blueMid }}>
        <Info size={13} className="mt-0.5 shrink-0" />
        {t("These are the messages the server sends to the apps (errors, notifications, emails). Edits take effect right away, without an app update. Text inside the app screens themselves is not here.")}
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <CountTabs value={filter} onChange={v => { setFilter(v); setPage(1); }} tabs={[
          { key: "all", label: "All" },
          { key: "missing", label: "Missing Arabic", count: meta?.stats.missing ?? null },
          { key: "overridden", label: "Edited here", count: meta?.stats.overridden ?? null },
        ]} />
        <FilterSelect label="Group" value={group} onChange={v => { setGroup(v); setPage(1); }}
          options={[{ value: "", label: "All groups" }, ...(meta?.groups ?? []).map(g => ({ value: g, label: g === "*" ? "General (JSON)" : g }))]} />
        <SearchBar placeholder={t("Search key, English or Arabic text…")} value={search} onChange={v => { setSearch(v); setPage(1); }} />
      </div>

      {list.isError ? <ErrorBlock error={list.error} onRetry={() => list.refetch()} /> : (
        <TableWrapper>
          <thead><tr><Th>{t("Key")}</Th><Th>{t("English")}</Th><Th>{t("Arabic")}</Th><Th>{t("Status")}</Th>{canEdit && <Th>{t("Actions")}</Th>}</tr></thead>
          <tbody style={{ opacity: list.isPlaceholderData ? 0.6 : 1 }}>
            {list.isPending ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} cols={canEdit ? 5 : 4} />)
              : list.data.data.length === 0 ? <EmptyRow cols={canEdit ? 5 : 4} label="No strings match." />
              : list.data.data.map(entry => <TranslationRow key={`${entry.group}\0${entry.key}`} entry={entry} canEdit={canEdit} />)}
          </tbody>
        </TableWrapper>
      )}
      {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}

function TranslationRow({ entry, canEdit }: { entry: TranslationEntry; canEdit: boolean }) {
  const queryClient = useQueryClient();
  const { showToast } = useOutletContext<RootCtx>();
  const [en, setEn] = useState(entry.en ?? "");
  const [ar, setAr] = useState(entry.ar ?? "");
  const [error, setError] = useState<string | null>(null);
  const dirty = en !== (entry.en ?? "") || ar !== (entry.ar ?? "");

  const save = useMutation({
    mutationFn: (body: { en: string; ar: string }) => contentApi.updateTranslation({ group: entry.group, key: entry.key, ...body }),
    onSuccess: (saved, body) => {
      setEn(saved.en ?? ""); setAr(saved.ar ?? ""); setError(null);
      queryClient.invalidateQueries({ queryKey: ["content", "translations"] });
      const reset = body.en === (entry.defaults.en ?? "") && body.ar === (entry.defaults.ar ?? "");
      showToast(t(reset ? "Restored the original text." : "Translation saved."));
    },
    onError: err => setError(err instanceof ApiError ? t(err.message) : t("Something went wrong")),
  });

  const status = entry.missing ? "missing" : entry.overridden ? "edited" : "translated";
  const area = (value: string, onChange: (v: string) => void, dir: "ltr" | "rtl", fallback: string | null) => canEdit
    ? <textarea value={value} onChange={e => onChange(e.target.value)} dir={dir} rows={Math.min(4, Math.max(1, Math.ceil(value.length / 60)))}
        maxLength={2000} className={`${inputCls} text-xs`} style={inputStyle()} placeholder={fallback ?? ""} />
    : <span className="text-xs" dir={dir}>{value || "—"}</span>;

  return (
    <tr>
      <Td>
        <div className="font-mono text-[11px] break-all max-w-[220px]" style={{ color: C.textPrimary }}>{entry.key}</div>
        <div className="text-[10px]" style={{ color: C.textMuted }}>{entry.group === "*" ? t("General (JSON)") : entry.group}</div>
      </Td>
      <Td>{area(en, setEn, "ltr", entry.defaults.en)}</Td>
      <Td>{area(ar, setAr, "rtl", entry.defaults.ar)}</Td>
      <Td>
        {status === "edited"
          ? <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: C.blueLight, color: C.blueMid }}>{t("Edited here")}</span>
          : <StatusBadge status={status} />}
      </Td>
      {canEdit && (
        <Td>
          <div className="flex items-center gap-1">
            <button disabled={!dirty || save.isPending} onClick={() => save.mutate({ en, ar })} title={t("Save")}
              className="p-1.5 rounded border" style={{ borderColor: C.border, color: dirty ? C.gold : C.textMuted, opacity: dirty ? 1 : 0.5 }}>
              <Save size={13} />
            </button>
            {entry.overridden && (
              <button disabled={save.isPending} onClick={() => save.mutate({ en: entry.defaults.en ?? "", ar: entry.defaults.ar ?? "" })}
                title={t("Restore the original text")} className="p-1.5 rounded border" style={{ borderColor: C.border, color: C.textSecondary }}>
                <RotateCcw size={13} />
              </button>
            )}
          </div>
          {error && <div className="text-[10px] mt-1 max-w-[140px]" style={{ color: C.red }}>{error}</div>}
        </Td>
      )}
    </tr>
  );
}
