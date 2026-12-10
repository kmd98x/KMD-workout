"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Ring } from "@/shared/charts/Ring";
import { Skeleton } from "@/shared/ui/Skeleton";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  MOMENT_KEYS,
  MOMENT_LABEL,
  NUTRIENT_KEYS,
  NUTRIENT_LABEL,
  NUTRIENT_UNIT,
  formatAmount,
  sumNutrients,
} from "../lib/food";
import { DayNav } from "./DayNav";
import { LimitsSheet } from "./LimitsSheet";
import { NutritionTable, formatNutrient } from "./NutritionTable";

/** The day at a glance: a table per eetmoment with the total, then one ring
 * per nutrient against its daily limit. */
export function OverviewTab({
  day,
  onDayChange,
}: {
  day: string;
  onDayChange: (d: string) => void;
}) {
  const entries = useQuery(api.food.getDay, { date: day });
  const limits = useQuery(api.food.getLimits);
  const { push } = useSheet();

  return (
    <div>
      <DayNav day={day} onChange={onDayChange} />

      {entries === undefined || limits === undefined ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {NUTRIENT_KEYS.map((k) => (
            <Skeleton key={k} className="h-48 rounded-card" />
          ))}
        </div>
      ) : (
        (() => {
          const totals = sumNutrients(entries);
          return (
            <>
              <section className="mb-10 rounded-card bg-surface px-5 pt-5 pb-1.5">
                <h2 className="mb-4 text-[17px] font-semibold tracking-tight">
                  Per eetmoment en totaal
                </h2>
                <NutritionTable
                  firstLabel="Moment"
                  rows={MOMENT_KEYS.map((m) => {
                    const rows = entries.filter((e) => e.moment === m);
                    return {
                      key: m,
                      title: MOMENT_LABEL[m],
                      values: sumNutrients(rows),
                      quiet: rows.length === 0,
                    };
                  })}
                  total={{ label: "Totaal", values: totals }}
                />
              </section>
              <h2 className="mb-3.5 text-[17px] font-semibold tracking-tight">
                Ten opzichte van je daglimieten
              </h2>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                {NUTRIENT_KEYS.map((k) => {
                  const over = totals[k] > limits[k];
                  return (
                    <div
                      key={k}
                      className="flex flex-col items-center rounded-card bg-surface px-3 py-5"
                    >
                      <div className="mb-3.5 text-[13px] font-medium text-muted">
                        {NUTRIENT_LABEL[k]}
                      </div>
                      <Ring value={totals[k]} max={limits[k]}>
                        <span
                          className={`text-[15px] font-bold tabular-nums ${over ? "text-danger" : ""}`}
                        >
                          {formatNutrient(totals[k])}
                        </span>
                        <span className="text-[11px] text-muted-2">
                          {NUTRIENT_UNIT[k]}
                        </span>
                      </Ring>
                      <div
                        className={`mt-3 text-[12.5px] tabular-nums ${over ? "font-semibold text-danger" : "text-muted-2"}`}
                      >
                        {over
                          ? `${formatNutrient(totals[k] - limits[k])} ${NUTRIENT_UNIT[k]} te veel`
                          : `van ${formatAmount(limits[k])} ${NUTRIENT_UNIT[k]}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          );
        })()
      )}

      <div className="mt-6 flex items-center justify-between rounded-card bg-surface px-5 py-4.5">
        <div>
          <div className="text-[14.5px] font-bold">Daglimieten</div>
          <div className="text-[12.5px] text-muted-2">
            {limits?.isDefault ? "Standaardlimieten" : "Je eigen limieten"}
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            limits && push("food-limits", <LimitsSheet initial={limits} />)
          }
          className="text-[14px] font-bold text-blue"
        >
          Aanpassen
        </button>
      </div>
    </div>
  );
}
