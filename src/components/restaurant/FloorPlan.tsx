// A restaurant hall drawn to scale. With permission, tables can be dragged, or moved with the arrow keys.
import React, { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router";
import { Move, RotateCw } from "lucide-react";
import { C } from "@/theme";
import { t } from "@/i18n";
import { RootCtx } from "@/types";
import { OutlineBtn, PrimaryBtn } from "@/components/ui/CommonUI";
import { useHrAction } from "@/components/hr/shared";
import { restaurantsApi } from "@/api/endpoints";
import { ApiError } from "@/api/client";
import type { RestaurantDetail, TablePosition } from "@/api/types";

type Hall = RestaurantDetail["halls"][number];
type Places = Record<number, TablePosition>;

const STEP = 10;
const SIZE = 60; // what the provider app gives a new table
const GAP = 30;

/** Saved places; tables that were never placed line up along the top. */
function placesOf(hall: Hall): Places {
  const perRow = Math.max(1, Math.floor((hall.canvas.width - GAP) / (SIZE + GAP)));
  let waiting = 0;
  return Object.fromEntries(hall.tables.map(tb => {
    if (tb.position) return [tb.id, tb.position];
    const n = waiting++;
    return [tb.id, { x: GAP + (n % perRow) * (SIZE + GAP), y: GAP + Math.floor(n / perRow) * (SIZE + GAP), width: SIZE, height: SIZE, rotation: 0 }];
  }));
}

export function FloorPlan({ hall, editable }: { hall: Hall; editable: boolean }) {
  const { showToast } = useOutletContext<RootCtx>();
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const [places, setPlaces] = useState<Places>(() => placesOf(hall));
  const [changed, setChanged] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);

  // New data from the server, unless it would throw away moves that are not saved yet.
  useEffect(() => { if (!changed) setPlaces(placesOf(hall)); }, [hall]);

  // Tables placed in the provider app can stand outside the stored canvas, so the drawing grows with them.
  const area = Object.values(places).reduce((a, p) => ({ width: Math.max(a.width, p.x + p.width), height: Math.max(a.height, p.y + p.height) }), hall.canvas);
  const unplaced = hall.tables.filter(tb => !tb.position).length;
  const current = selected !== null ? places[selected] : undefined;

  const save = useHrAction(
    () => restaurantsApi.saveLayout(hall.id, hall.tables.map(tb => ({ table_id: tb.id, ...places[tb.id] }))),
    () => { setChanged(false); showToast(t("Floor plan saved.")); }, "restaurant",
    e => e instanceof ApiError ? t(e.message) : t("Something went wrong"));

  function change(id: number, next: Partial<TablePosition>) {
    setPlaces(all => {
      const p = { ...all[id], ...next };
      const snap = (v: number, max: number) => Math.min(Math.max(0, Math.round(v / STEP) * STEP), Math.max(0, max));
      return { ...all, [id]: { ...p, x: snap(p.x, area.width - p.width), y: snap(p.y, area.height - p.height) } };
    });
    setChanged(true);
  }

  /** Pointer position in canvas units. */
  function point(e: React.PointerEvent) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  }

  const start = (id: number) => (e: React.PointerEvent<SVGGElement>) => {
    if (!editable || save.busy) return;
    const p = point(e);
    drag.current = { id, dx: p.x - places[id].x, dy: p.y - places[id].y };
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelected(id);
  };
  const move = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const p = point(e);
    change(drag.current.id, { x: p.x - drag.current.dx, y: p.y - drag.current.dy });
  };
  const stop = () => { drag.current = null; };

  const key = (id: number) => (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }[e.key];
    if (!editable || !by || save.busy) return;
    e.preventDefault();
    change(id, { x: places[id].x + by[0], y: places[id].y + by[1] });
  };

  return (
    <div className="space-y-2">
      <svg ref={svg} viewBox={`0 0 ${area.width} ${area.height}`} className="w-full rounded-lg border" direction="ltr" role="group" aria-label={`${t("Floor plan")}: ${hall.name}`}
        style={{ background: C.bg, borderColor: C.border, maxHeight: 460 }} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop}>
        {hall.tables.map(tb => {
          const p = places[tb.id];
          if (!p) return null;
          const usable = tb.is_active && tb.is_bookable;
          const look = { fill: C.card, stroke: selected === tb.id ? C.gold : usable ? C.blueMid : C.textMuted, strokeWidth: selected === tb.id ? 4 : 2, strokeDasharray: usable ? undefined : "6 4" };
          const round = tb.shape === "round" || tb.shape === "oval";
          return (
            <g key={tb.id} transform={`translate(${p.x} ${p.y})`} opacity={tb.is_active ? 1 : 0.5} tabIndex={editable ? 0 : undefined} role={editable ? "button" : undefined}
              aria-label={`${tb.code}, ${tb.capacity} ${t("seats")}`} onPointerDown={start(tb.id)} onKeyDown={key(tb.id)} onFocus={() => setSelected(tb.id)}
              style={{ cursor: editable ? "move" : "default", touchAction: editable ? "none" : undefined, userSelect: "none", outline: "none" }}>
              <g transform={`rotate(${p.rotation} ${p.width / 2} ${p.height / 2})`}>
                {round
                  ? <ellipse cx={p.width / 2} cy={p.height / 2} rx={p.width / 2} ry={p.height / 2} {...look} />
                  : <rect width={p.width} height={p.height} rx={6} {...look} />}
              </g>
              <text x={p.width / 2} y={p.height / 2 - 2} textAnchor="middle" fontSize={16} fontWeight={700} fill={C.textPrimary}>{tb.code}</text>
              <text x={p.width / 2} y={p.height / 2 + 16} textAnchor="middle" fontSize={13} fill={C.textSecondary}>{tb.capacity}</text>
            </g>
          );
        })}
      </svg>
      {unplaced > 0 && <div className="text-[11px]" style={{ color: C.orange }}>{t("Tables without a saved place are lined up at the top.")}</div>}
      {editable && (
        <div className="flex items-center gap-2 flex-wrap">
          {current && selected !== null ? (
            <OutlineBtn small onClick={() => change(selected, { rotation: (current.rotation + 45) % 360 })}>
              <RotateCw size={12} />{t("Turn")} {hall.tables.find(tb => tb.id === selected)?.code}
            </OutlineBtn>
          ) : <span className="text-[11px] flex items-center gap-1" style={{ color: C.textMuted }}><Move size={12} />{t("Drag a table to move it.")}</span>}
          <div className="flex-1" />
          {changed && (
            <>
              <OutlineBtn small onClick={() => { setPlaces(placesOf(hall)); setChanged(false); setSelected(null); save.setError(null); }}>{t("Undo changes")}</OutlineBtn>
              <PrimaryBtn small onClick={() => { if (!save.busy) save.submit(); }}>{t(save.busy ? "Saving…" : "Save floor plan")}</PrimaryBtn>
            </>
          )}
        </div>
      )}
      {save.error && <div role="alert" className="text-xs" style={{ color: C.red }}>{save.error}</div>}
    </div>
  );
}
