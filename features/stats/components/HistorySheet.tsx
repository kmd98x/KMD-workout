"use client";

import { useQuery } from "convex/react";
import { useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import { LineChart } from "@/shared/charts/LineChart";
import { Chip } from "@/shared/ui/Chip";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { ALL_FIELDS, dateShort, dayMonth, fmt, series, signed, type MeasureKey } from "../lib/measurements";
import { MeasurementSheet } from "./MeasurementSheet";

const RANGES = [
  { id: "3m", label: "3 mnd", days: 92 },
  { id: "6m", label: "6 mnd", days: 183 },
  { id: "1y", label: "1 jaar", days: 366 },
  { id: "all", label: "Alles", days: Infinity },
] as const;
const ROWS = 6;

/** Every measurement of one field over time: chart, change since the
 * first one, and a table. Tap a row to correct or delete it. */
export function HistorySheet() {
  const { push, pop } = useSheet();
  const entries = useQuery(api.measurements.list);
  const [key, setKey] = useState<MeasureKey>("weight");
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("6m");
  const [showAll, setShowAll] = useState(false);

  const available = useMemo(
    () => ALL_FIELDS.filter((f) => entries?.some((e) => typeof e[f.key] === "number")),
    [entries]
  );
  const def = ALL_FIELDS.find((f) => f.key === key)!;
  const all = entries ? series(entries, key) : [];
  // `now` comes from the newest point, so the range stays stable while open.
  const newest = all.length ? all[all.length - 1].ts : 0;
  const days = RANGES.find((r) => r.id === range)!.days;
  const inRange = all.filter((p) => newest - p.ts <= days * 86400000);
  const rows = [...all].reverse();
  const shown = showAll ? rows : rows.slice(0, ROWS);

  return (
    <div className="p-4">
      <SheetHeader title="Verloop" onClose={pop} closeIcon="back" />
      {entries === undefined ? (
        <div className="h-80 animate-pulse rounded-card bg-surface" />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {available.map((f) => (
              <Chip
                key={f.key}
                small
                active={key === f.key}
                onClick={() => {
                  setKey(f.key);
                  setShowAll(false);
                }}
              >
                {f.short ?? f.label}
              </Chip>
            ))}
          </div>

          {all.length === 0 ? (
            <p className="py-8 text-center text-[14px] text-muted-2">Nog geen metingen van {def.label.toLowerCase()}.</p>
          ) : (
            <>
              <div className="mb-3 rounded-card bg-surface p-4">
                <div className="mb-2 flex items-start justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted">{def.label}</div>
                    <span className="text-[30px] font-extrabold tracking-tight tabular-nums">
                      {fmt(all[all.length - 1].value, def.decimals)}
                    </span>
                    <span className="ml-1 text-[14px] text-muted">{def.unit}</span>
                  </div>
                  {all.length > 1 && (
                    <div className="text-right text-[12.5px] text-muted">
                      Sinds {dayMonth(all[0].ts)}
                      <div className="text-[16px] font-bold text-[#7fb1ff] tabular-nums">
                        {signed(all[all.length - 1].value - all[0].value, def.decimals)} {def.unit}
                      </div>
                    </div>
                  )}
                </div>
                {inRange.length >= 2 ? (
                  <LineChart
                    points={inRange.map((p) => ({ ts: p.ts, value: p.value }))}
                    formatValue={(v) => `${fmt(v, def.decimals)} ${def.unit}`}
                    fromZero={false}
                  />
                ) : (
                  <p className="py-6 text-center text-[13px] text-muted-2">
                    Te weinig metingen in deze periode voor een grafiek.
                  </p>
                )}
                <div className="mt-3 flex justify-center gap-1.5">
                  {RANGES.map((r) => (
                    <Chip key={r.id} small active={range === r.id} onClick={() => setRange(r.id)}>
                      {r.label}
                    </Chip>
                  ))}
                </div>
              </div>

              <div className="overflow-hidden rounded-card bg-surface">
                <div className="grid grid-cols-[1fr_88px_64px] px-4 py-2.5 text-[10.5px] font-bold uppercase tracking-wider text-muted">
                  <span>Datum</span>
                  <span className="text-right">{def.label}</span>
                  <span className="text-right">Verschil</span>
                </div>
                {shown.map((p, i) => {
                  const prev = rows[i + 1];
                  const entry = entries.find((e) => e._id === p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => entry && push("measure-edit", <MeasurementSheet entries={entries} existing={entry} />)}
                      className="grid w-full grid-cols-[1fr_88px_64px] items-center border-t border-line px-4 py-3 text-left text-[14.5px]"
                    >
                      <span>{dateShort(p.ts)}</span>
                      <span className="text-right font-bold tabular-nums">
                        {fmt(p.value, def.decimals, def.unit !== "cm")} {def.unit}
                      </span>
                      <span className="text-right text-[13.5px] text-muted tabular-nums">
                        {prev ? signed(p.value - prev.value, def.decimals) : "—"}
                      </span>
                    </button>
                  );
                })}
                {!showAll && rows.length > ROWS && (
                  <button
                    type="button"
                    onClick={() => setShowAll(true)}
                    className="w-full border-t border-line py-3.5 text-[14.5px] font-bold text-blue"
                  >
                    Toon alle {rows.length} metingen
                  </button>
                )}
              </div>
              <p className="mt-3 px-1 text-[12.5px] text-muted-2">Tik op een meting om hem aan te passen of te verwijderen.</p>
            </>
          )}
        </>
      )}
    </div>
  );
}
