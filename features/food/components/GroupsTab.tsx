"use client";

import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { Chip } from "@/shared/ui/Chip";
import { Skeleton } from "@/shared/ui/Skeleton";
import { addDays, formatDayMonth, mondayOf, todayDayKey } from "../lib/days";
import { FOOD_GROUP_KEYS, FOOD_GROUPS, RED_MEAT_WEEKLY_LIMIT, formatAmount } from "../lib/food";
import { DayNav } from "./DayNav";

/** Blue up to the goal, orange just past it, red once clearly over — the
 * same thresholds the old dietitian page used. */
function levelColor(pct: number) {
  return pct > 110 ? "bg-danger" : pct > 100 ? "bg-orange" : "bg-blue";
}
function levelText(pct: number) {
  return pct > 110 ? "text-danger" : pct > 100 ? "text-orange" : "";
}

/** The dietitian's daily food-group goals: one day, or a Mon–Fri week
 * with the weekly red meat limit. */
export function GroupsTab({ day, onDayChange }: { day: string; onDayChange: (d: string) => void }) {
  const [view, setView] = useState<"day" | "week">("day");
  return (
    <div>
      <div className="mb-5 flex gap-2">
        <Chip small active={view === "day"} onClick={() => setView("day")}>
          Dag
        </Chip>
        <Chip small active={view === "week"} onClick={() => setView("week")}>
          Week (ma–vr)
        </Chip>
      </div>
      {view === "day" ? <GroupsDay day={day} onDayChange={onDayChange} /> : <GroupsWeek day={day} />}
    </div>
  );
}

function GroupsDay({ day, onDayChange }: { day: string; onDayChange: (d: string) => void }) {
  const totals = useQuery(api.food.getGroupTotals, { from: day, to: day });
  const groups = totals?.[day]?.groups ?? {};
  return (
    <div>
      <DayNav day={day} onChange={onDayChange} />
      {totals === undefined ? (
        <Skeleton className="h-96 w-full rounded-card" />
      ) : (
        <div className="rounded-card bg-surface px-5 py-2">
          {FOOD_GROUP_KEYS.map((g) => {
            const goal = FOOD_GROUPS[g];
            const eaten = groups[g] ?? 0;
            const pct = (eaten / goal.max) * 100;
            return (
              <div key={g} className="border-b border-line/70 py-3.5 last:border-b-0">
                <div className="mb-1.5 flex items-baseline justify-between gap-3">
                  <span className="truncate text-[14.5px] font-semibold">{goal.label}</span>
                  <span className={`shrink-0 text-[13px] tabular-nums ${levelText(pct) || "text-muted"}`}>
                    {formatAmount(eaten)} / {goal.max} {goal.unit}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                  <div
                    className={`h-full rounded-full ${levelColor(pct)}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-3 px-1 text-[12px] leading-snug text-muted-2">
        Alleen dagboekregels met een categorie tellen hier mee. Oude regels zonder categorie kun je
        er een geven door erop te tikken in het Dagboek.
      </p>
    </div>
  );
}

const DAY_LABELS = ["ma", "di", "wo", "do", "vr"];

function GroupsWeek({ day }: { day: string }) {
  const [offset, setOffset] = useState(0);
  const monday = addDays(mondayOf(day), offset * 7);
  const friday = addDays(monday, 4);
  const days = DAY_LABELS.map((_, i) => addDays(monday, i));
  const totals = useQuery(api.food.getGroupTotals, { from: monday, to: friday });
  const redMeat = days.reduce((sum, d) => sum + (totals?.[d]?.redMeat ?? 0), 0);
  const redPct = (redMeat / RED_MEAT_WEEKLY_LIMIT) * 100;
  const isThisWeek = monday === mondayOf(todayDayKey());

  return (
    <div>
      <div className="mb-4 flex items-center justify-between rounded-card bg-surface px-3 py-3">
        <button
          type="button"
          aria-label="Vorige week"
          onClick={() => setOffset((o) => o - 1)}
          className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold text-ink active:bg-surface-2"
        >
          &#8592;
        </button>
        <div className="text-center">
          <div className="text-[14px] font-bold">{isThisWeek ? "Deze week" : "Week"}</div>
          <div className="text-[12px] text-muted-2">
            {formatDayMonth(monday)} – {formatDayMonth(friday)}
          </div>
        </div>
        <button
          type="button"
          aria-label="Volgende week"
          onClick={() => setOffset((o) => o + 1)}
          className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold text-ink active:bg-surface-2"
        >
          &#8594;
        </button>
      </div>

      <div className="mb-4 rounded-card bg-surface p-5">
        <div className="mb-1.5 flex items-baseline justify-between">
          <span className="text-[14.5px] font-bold">Rood vlees deze week</span>
          <span
            className={`text-[13.5px] font-semibold tabular-nums ${
              redPct > 100 ? "text-danger" : redPct > 80 ? "text-orange" : "text-muted"
            }`}
          >
            {formatAmount(redMeat)} / {RED_MEAT_WEEKLY_LIMIT} g
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface-2">
          <div
            className={`h-full rounded-full ${redPct > 100 ? "bg-danger" : redPct > 80 ? "bg-orange" : "bg-blue"}`}
            style={{ width: `${Math.min(100, redPct)}%` }}
          />
        </div>
      </div>

      {totals === undefined ? (
        <Skeleton className="h-96 w-full rounded-card" />
      ) : (
        <div className="overflow-x-auto rounded-card bg-surface">
          <table className="w-full min-w-[340px] border-collapse text-[12.5px] tabular-nums">
            <thead>
              <tr className="border-b border-line text-muted-2">
                <th className="px-3 py-2.5 text-left font-bold">Categorie</th>
                {days.map((d, i) => (
                  <th key={d} className="px-1 py-2.5 text-right font-bold last:pr-3">
                    {DAY_LABELS[i]}
                    <div className="text-[10.5px] font-semibold">{formatDayMonth(d)}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FOOD_GROUP_KEYS.map((g) => {
                const goal = FOOD_GROUPS[g];
                return (
                  <tr key={g} className="border-b border-line last:border-b-0">
                    <td className="max-w-[118px] px-3 py-2.25">
                      <div className="truncate font-semibold text-ink">{goal.label}</div>
                      <div className="text-[10.5px] text-muted-2">
                        max {goal.max} {goal.unit}
                      </div>
                    </td>
                    {days.map((d) => {
                      const eaten = totals[d]?.groups[g] ?? 0;
                      const pct = (eaten / goal.max) * 100;
                      return (
                        <td
                          key={d}
                          className={`px-1 py-2.25 text-right last:pr-3 ${
                            eaten === 0 ? "text-muted-2" : levelText(pct) || "text-ink"
                          }`}
                        >
                          {eaten === 0 ? "–" : formatAmount(eaten)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
