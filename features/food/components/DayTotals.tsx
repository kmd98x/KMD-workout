"use client";

import { NUTRIENT_LABEL, formatAmount, type NutrientKey, type Nutrients } from "../lib/food";
import { formatNutrient } from "./NutritionTable";

/** Same order as every table: vet, verzadigd vet, koolhydraten, suiker, eiwit. */
const ROWS: NutrientKey[] = ["fat", "saturatedFat", "carbs", "sugar", "protein"];
/** Nutrients to keep an eye on: their bar turns orange from 80 % of the limit. */
const WATCH: NutrientKey[] = ["sugar", "fat", "saturatedFat"];

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="h-[3px] overflow-hidden rounded-full bg-surface-2">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  );
}

/** The day against the daily limits: calories large, then one quiet line per
 * nutrient. */
export function DayTotals({ totals, limits, missing }: { totals: Nutrients; limits: Nutrients; missing: number }) {
  const kcalOver = totals.kcal > limits.kcal;
  const kcalPct = limits.kcal > 0 ? (totals.kcal / limits.kcal) * 100 : 0;
  return (
    <section className="rounded-card bg-surface px-6 pt-7 pb-3" aria-label="Dagtotaal">
      <div className="text-[11px] text-muted">Calorieën</div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className={`title text-[38px] leading-none font-light tracking-[-0.03em] tabular-nums ${kcalOver ? "text-danger" : ""}`}>
          {formatNutrient(totals.kcal)}
        </span>
        <span className="text-[12px] text-muted">kcal</span>
      </div>
      <div className="mt-2.5 mb-4 text-[11.5px] text-muted tabular-nums">
        van {formatAmount(limits.kcal)} kcal
        <span className="mx-2 text-muted-2">/</span>
        <span className={kcalOver ? "text-danger" : ""}>
          {kcalOver
            ? `${formatNutrient(totals.kcal - limits.kcal)} te veel`
            : `nog ${formatNutrient(limits.kcal - totals.kcal)} over`}
        </span>
      </div>
      <Bar pct={kcalPct} color={kcalOver ? "bg-danger" : "bg-blue"} />

      <ul className="mt-7">
        {ROWS.map((k) => {
          const limit = limits[k];
          const pct = limit > 0 ? (totals[k] / limit) * 100 : 0;
          const over = totals[k] > limit;
          const color = over ? "bg-danger" : WATCH.includes(k) && pct >= 80 ? "bg-orange" : "bg-blue";
          return (
            <li key={k} className="border-t border-line/70 py-4">
              <div className="mb-2.5 flex items-baseline justify-between gap-3 text-[12.5px]">
                <span>{NUTRIENT_LABEL[k]}</span>
                <span className="tabular-nums">
                  <span className={over ? "text-danger" : ""}>{formatNutrient(totals[k])}</span>
                  <span className="text-muted"> / {formatAmount(limit)} g</span>
                </span>
              </div>
              <Bar pct={pct} color={color} />
            </li>
          );
        })}
      </ul>
      {missing > 0 && (
        <p className="mb-3 border-t border-line/70 pt-4 text-[11px] leading-snug text-orange">
          {missing === 1 ? "1 regel heeft" : `${missing} regels hebben`} nog geen voedingswaarden en{" "}
          {missing === 1 ? "telt" : "tellen"} nog niet mee. Tik erop in je dagboek om ze in te vullen.
        </p>
      )}
    </section>
  );
}
