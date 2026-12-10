"use client";

import type { KeyboardEvent, ReactNode } from "react";
import type { Nutrients } from "../lib/food";

/** The six values the diëtist tracks, in the order of a food label (and of
 * the Overzicht tab): energy, fat, saturated fat, carbs, sugar, protein. */
export const NUTRITION_COLUMNS = [
  ["kcal", "Kcal"],
  ["fat", "Vet"],
  ["saturatedFat", "Verzadigd vet"],
  ["carbs", "Koolhydraten"],
  ["sugar", "Suiker"],
  ["protein", "Eiwit"],
] as const;

/** Every nutrient value with exactly two decimals, never rounded away:
 * 1.256,76 · 22,50 · 0,00. */
export const formatNutrient = (n: number) =>
  n.toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export type NutritionTableRow = {
  key: string;
  title: string;
  /** Amount column (diary): "218 g", "ca. 80 g". */
  amount?: string;
  values: Nutrients;
  /** Values unknown: kcal shows "?", the rest "–". */
  missing?: boolean;
  /** Rows without values (an empty meal) are shown quieter. */
  quiet?: boolean;
  onOpen?: () => void;
  /** Small action in the last column, e.g. a delete button. */
  trailing?: ReactNode;
};

/**
 * One row per product (or meal) with the name in the first column and every
 * value in its own column, like a spreadsheet. On a phone the table scrolls
 * sideways while the first column stays in place.
 */
export function NutritionTable({
  firstLabel,
  amountLabel,
  rows,
  total,
}: {
  firstLabel: string;
  amountLabel?: string;
  rows: NutritionTableRow[];
  total?: { label: string; values: Nutrients };
}) {
  const hasTrailing = rows.some((r) => r.trailing);
  const stickyCell = "sticky left-0 z-10 bg-surface shadow-[8px_0_8px_-8px_rgba(0,0,0,0.7)] md:shadow-none";
  const num = "px-1.5 text-right whitespace-nowrap md:px-2";

  const keyOpen = (r: NutritionTableRow) => (e: KeyboardEvent) => {
    if (r.onOpen && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      r.onOpen();
    }
  };

  return (
    <div className="overflow-x-auto [scrollbar-width:none]">
      <table className="w-full min-w-[560px] border-collapse text-[13.5px] tabular-nums md:min-w-0 md:text-[14px]">
        <thead>
          <tr className="align-bottom text-[12.5px] leading-tight font-medium text-muted">
            <th
              scope="col"
              className={`${stickyCell} w-[7.75rem] min-w-[7.75rem] pr-3 pb-3 text-left font-medium md:w-auto`}
            >
              {firstLabel}
            </th>
            {amountLabel && (
              <th scope="col" className={`${num} pb-3 font-medium`}>
                {amountLabel}
              </th>
            )}
            {NUTRITION_COLUMNS.map(([k, label]) => (
              <th key={k} scope="col" className={`${num} max-w-[5.5rem] pb-3 font-medium whitespace-normal`}>
                {label}
              </th>
            ))}
            {hasTrailing && <th className="w-10 pb-3" aria-label="Acties" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.key}
              onClick={r.onOpen}
              onKeyDown={keyOpen(r)}
              tabIndex={r.onOpen ? 0 : undefined}
              className={`border-t border-line/70 ${
                r.onOpen ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-blue" : ""
              }`}
            >
              <th scope="row" className={`${stickyCell} py-3.5 pr-3 text-left font-normal`}>
                <span className={`line-clamp-2 text-[14.5px] leading-snug ${r.quiet ? "text-muted" : "text-ink"}`}>
                  {r.title}
                </span>
              </th>
              {amountLabel && <td className={`${num} py-3.5 text-muted`}>{r.amount ?? ""}</td>}
              {NUTRITION_COLUMNS.map(([k], i) => (
                <td key={k} className={`${num} py-3.5 ${r.quiet ? "text-muted-2" : "text-ink"}`}>
                  {r.missing ? (
                    i === 0 ? (
                      <span className="text-orange">?</span>
                    ) : (
                      <span className="text-muted-2">–</span>
                    )
                  ) : (
                    formatNutrient(r.values[k])
                  )}
                </td>
              ))}
              {hasTrailing && (
                <td className="w-10 py-1 text-right" onClick={(e) => e.stopPropagation()}>
                  {r.trailing}
                </td>
              )}
            </tr>
          ))}
        </tbody>
        {total && (
          <tfoot>
            <tr className="border-t border-line">
              <th scope="row" className={`${stickyCell} py-3.5 pr-3 text-left font-semibold`}>
                {total.label}
              </th>
              {amountLabel && <td />}
              {NUTRITION_COLUMNS.map(([k]) => (
                <td key={k} className={`${num} py-3.5 font-semibold`}>
                  {formatNutrient(total.values[k])}
                </td>
              ))}
              {hasTrailing && <td />}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

/** All six values with their names, for one product, recipe or entry inside
 * a sheet. */
export function NutrientStrip({ values, className = "" }: { values: Nutrients; className?: string }) {
  return (
    <div className={`grid grid-cols-3 gap-x-2 gap-y-3 rounded-xl bg-surface-2 px-4 py-3.5 ${className}`}>
      {NUTRITION_COLUMNS.map(([k, label]) => (
        <div key={k} className="min-w-0">
          <div className="truncate text-[11.5px] text-muted">{label}</div>
          <div className="text-[14.5px] tabular-nums">{formatNutrient(values[k])}</div>
        </div>
      ))}
    </div>
  );
}
