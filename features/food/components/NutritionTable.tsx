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

/** Short names for the phone list, where each value has its name beside it. */
const SHORT_LABEL: Record<(typeof NUTRITION_COLUMNS)[number][0], string> = {
  kcal: "Kcal",
  fat: "Vet",
  saturatedFat: "Verz. vet",
  carbs: "Koolh.",
  sugar: "Suiker",
  protein: "Eiwit",
};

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
 * value in its own column, like a spreadsheet (from tablet width up). On a
 * phone every row shows its name (and amount and actions) on one line and
 * all six values with their names below it, so nothing has to scroll
 * sideways.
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
  const stickyCell = "sticky left-0 z-10 bg-[#301420] shadow-[8px_0_8px_-8px_rgba(0,0,0,0.7)] md:bg-transparent md:shadow-none";
  const num = "px-1.5 text-right whitespace-nowrap md:px-2";
  // The actions (edit, delete) stay in view on a phone too, on the right.
  const stickyEnd =
    "sticky right-0 z-10 w-18 bg-[#301420] shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.7)] md:static md:bg-transparent md:shadow-none";

  const keyOpen = (r: NutritionTableRow) => (e: KeyboardEvent) => {
    if (r.onOpen && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      r.onOpen();
    }
  };

  const values = (v: Nutrients, opts: { missing?: boolean; quiet?: boolean; strong?: boolean }) => (
    <dl className="mt-2.5 grid grid-cols-3 gap-x-3.5 gap-y-1.5 text-[13.5px] tabular-nums">
      {NUTRITION_COLUMNS.map(([k], i) => (
        <div key={k} className="flex min-w-0 items-baseline justify-between gap-1.5">
          <dt className="truncate text-[12px] text-muted-2">{SHORT_LABEL[k]}</dt>
          <dd
            className={`whitespace-nowrap ${opts.quiet ? "text-muted-2" : "text-ink"} ${
              opts.strong || i === 0 ? "font-medium" : ""
            }`}
          >
            {opts.missing ? (
              i === 0 ? (
                <span className="text-orange">?</span>
              ) : (
                <span className="text-muted-2">–</span>
              )
            ) : (
              formatNutrient(v[k])
            )}
          </dd>
        </div>
      ))}
    </dl>
  );

  return (
    <>
    <ul className="md:hidden">
      {rows.map((r, idx) => (
        <li
          key={r.key}
          onClick={r.onOpen}
          onKeyDown={keyOpen(r)}
          tabIndex={r.onOpen ? 0 : undefined}
          className={`py-3.5 ${idx > 0 ? "border-t border-line/70" : "pt-0"} ${
            r.onOpen ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-blue" : ""
          }`}
        >
          <div className="flex items-start gap-3">
            <span className={`line-clamp-2 min-w-0 flex-1 text-[15px] leading-snug ${r.quiet ? "text-muted" : "text-ink"}`}>
              {r.title}
            </span>
            {r.amount && (
              <span className="shrink-0 pt-px text-[13.5px] whitespace-nowrap text-muted tabular-nums">{r.amount}</span>
            )}
            {r.trailing && (
              <div className="-my-2.5 -mr-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                {r.trailing}
              </div>
            )}
          </div>
          {values(r.values, { missing: r.missing, quiet: r.quiet })}
        </li>
      ))}
      {total && (
        <li className="border-t border-line py-3.5">
          <div className="text-[15px] font-medium">{total.label}</div>
          {values(total.values, { strong: true })}
        </li>
      )}
    </ul>
    <div className="hidden overflow-x-auto [scrollbar-width:none] md:block">
      <table className="w-full min-w-[520px] border-collapse text-[13.5px] tabular-nums md:min-w-0 md:text-[14px]">
        <thead>
          <tr className="align-bottom text-[12.5px] leading-tight font-medium text-muted">
            <th
              scope="col"
              className={`${stickyCell} w-[7rem] min-w-[7rem] pr-2 pb-3 text-left font-medium md:w-auto`}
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
            {hasTrailing && <th className={`${stickyEnd} pb-3`} aria-label="Acties" />}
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
              </th>
              {amountLabel && <td className={`${num} py-4 text-muted`}>{r.amount ?? ""}</td>}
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
            </tr>
          ))}
        </tbody>
        {total && (
          <tfoot>
            <tr className="border-t border-line">
              <th scope="row" className={`${stickyCell} py-4 pr-3 text-left font-medium`}>
                {total.label}
              </th>
              {amountLabel && <td />}
              {NUTRITION_COLUMNS.map(([k]) => (
                <td key={k} className={`${num} py-4 font-medium`}>
                  {formatNutrient(total.values[k])}
                </td>
              ))}
              {hasTrailing && <td />}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
    </>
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
