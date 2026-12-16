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

/** Fixed width per value column (phone / laptop), so every table on a page
 * has its columns in exactly the same place, whatever the numbers are. */
const COLUMN_WIDTH: Record<(typeof NUTRITION_COLUMNS)[number][0], string> = {
  kcal: "w-[4.5rem] md:w-[5rem]",
  fat: "w-[3.75rem] md:w-[4.5rem]",
  saturatedFat: "w-[5rem] md:w-[6.5rem]",
  carbs: "w-[5.75rem] md:w-[7rem]",
  sugar: "w-[3.75rem] md:w-[4.75rem]",
  protein: "w-[3.75rem] md:w-[4.75rem]",
};

/** Every nutrient value with exactly two decimals, never rounded away:
 * 1.256,76 · 22,50 · 0,00. */
export const formatNutrient = (n: number) =>
  n.toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export type NutritionTableRow = {
  key: string;
  title: string;
  /** How much (diary): "218 g", "ca. 80 g". Shown under the name, so the
   * values get the room. */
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
  rows,
  total,
  extra,
  alignWithActions = false,
}: {
  firstLabel: string;
  rows: NutritionTableRow[];
  /** The sum row. With `limits`, a value above its daily limit turns red. */
  total?: { label: string; values: Nutrients; limits?: Nutrients };
  /** Quiet rows under the total, e.g. the daily limits or an average. */
  extra?: { key: string; label: string; values: Nutrients; quiet?: boolean }[];
  /** No actions here, but keep their room on a laptop, so the columns line
   * up with the tables above that do have the pencil and the bin. */
  alignWithActions?: boolean;
}) {
  const hasTrailing = rows.some((r) => r.trailing);
  const spacer = !hasTrailing && alignWithActions;
  const stickyCell = "sticky left-0 z-10 bg-tile shadow-[8px_0_8px_-8px_rgba(0,0,0,0.7)] md:bg-transparent md:shadow-none";
  const num = "px-1.5 text-right whitespace-nowrap md:px-2";
  // Headers may wrap ("Verzadigd / vet") on a phone; values never do.
  const head = "px-1.5 text-right md:px-2";
  // The actions (edit, delete) stay in view on a phone too, on the right.
  const stickyEnd =
    "sticky right-0 z-10 w-18 bg-tile shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.7)] md:static md:bg-transparent md:shadow-none";

  const keyOpen = (r: NutritionTableRow) => (e: KeyboardEvent) => {
    if (r.onOpen && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      r.onOpen();
    }
  };

  return (
    <div className="overflow-x-auto [scrollbar-width:none]">
      <table
        className={`w-full table-fixed border-collapse text-[13.5px] tabular-nums md:min-w-0 md:text-[14px] ${
          hasTrailing ? "min-w-[38.75rem]" : "min-w-[34.25rem]"
        }`}
      >
        <colgroup>
          <col />
          {NUTRITION_COLUMNS.map(([k]) => (
            <col key={k} className={COLUMN_WIDTH[k]} />
          ))}
          {hasTrailing && <col className="w-18" />}
          {spacer && <col className="w-0 md:w-18" />}
        </colgroup>
        <thead>
          <tr className="align-bottom text-[12.5px] leading-tight font-medium text-muted">
            <th scope="col" className={`${stickyCell} pr-2 pb-3 text-left font-medium`}>
              {firstLabel}
            </th>
            {NUTRITION_COLUMNS.map(([k, label]) => (
              <th key={k} scope="col" className={`${head} pb-3 font-medium`}>
                {label}
              </th>
            ))}
            {hasTrailing && <th className={`${stickyEnd} pb-3`} aria-label="Acties" />}
            {spacer && <th aria-hidden className="pb-3" />}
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
              <th scope="row" className={`${stickyCell} py-4 pr-3 text-left font-normal`}>
                <span className={`line-clamp-2 text-[14px] leading-snug ${r.quiet ? "text-muted" : "text-ink"}`}>
                  {r.title}
                </span>
                {r.amount && (
                  <span className="mt-1 block text-[12.5px] leading-none text-muted-2 tabular-nums">{r.amount}</span>
                )}
              </th>
              {NUTRITION_COLUMNS.map(([k], i) => (
                <td key={k} className={`${num} py-4 ${r.quiet ? "text-muted-2" : "text-ink"}`}>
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
                <td className={`${stickyEnd} py-1 text-right`} onClick={(e) => e.stopPropagation()}>
                  {r.trailing}
                </td>
              )}
              {spacer && <td aria-hidden />}
            </tr>
          ))}
        </tbody>
        {(total || (extra && extra.length > 0)) && (
          <tfoot>
            {total && (
              <tr className="border-t border-line">
                <th scope="row" className={`${stickyCell} py-4 pr-3 text-left font-medium`}>
                  {total.label}
                </th>
                {NUTRITION_COLUMNS.map(([k]) => (
                  <td
                    key={k}
                    className={`${num} py-4 font-medium ${
                      total.limits && total.values[k] > total.limits[k] ? "text-danger" : ""
                    }`}
                  >
                    {formatNutrient(total.values[k])}
                  </td>
                ))}
                {hasTrailing && <td />}
                {spacer && <td aria-hidden />}
              </tr>
            )}
            {extra?.map((x) => (
              <tr key={x.key} className="border-t border-line/70">
                <th
                  scope="row"
                  className={`${stickyCell} py-4 pr-3 text-left font-normal ${x.quiet ? "text-muted" : "text-ink"}`}
                >
                  {x.label}
                </th>
                {NUTRITION_COLUMNS.map(([k]) => (
                  <td key={k} className={`${num} py-4 ${x.quiet ? "text-muted-2" : "text-ink"}`}>
                    {formatNutrient(x.values[k])}
                  </td>
                ))}
                {hasTrailing && <td />}
                {spacer && <td aria-hidden />}
              </tr>
            ))}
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
    <div className={`grid grid-cols-3 gap-x-2 gap-y-3 rounded-[6px] bg-surface-2 px-4 py-4 ${className}`}>
      {NUTRITION_COLUMNS.map(([k, label]) => (
        <div key={k} className="min-w-0">
          <div className="truncate text-[11.5px] text-muted">{label}</div>
          <div className="text-[14.5px] tabular-nums">{formatNutrient(values[k])}</div>
        </div>
      ))}
    </div>
  );
}
