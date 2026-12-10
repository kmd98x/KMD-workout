"use client";

import type { ReactNode } from "react";
import { formatAmount, type Nutrients } from "../lib/food";

/** The six values the diëtist tracks, in the order of a food label (and of
 * the Overzicht tab): energy, fat, saturated fat, carbs, sugar, protein. */
export const NUTRITION_COLUMNS = [
  ["kcal", "kcal"],
  ["fat", "Vet"],
  ["saturatedFat", "Verz. vet"],
  ["carbs", "Koolh."],
  ["sugar", "Suiker"],
  ["protein", "Eiwit"],
] as const;

/** Grams: one decimal below 10 g, whole grams above. kcal: whole. */
export const formatNutrient = (key: keyof Nutrients, n: number) =>
  key === "kcal" ? formatAmount(n) : formatAmount(n, n < 10 ? 1 : 0);

/* Layout. On a phone a row has two lines: the name (and amount) on top, the
 * six numbers underneath in equal columns. From tablet width a row is one
 * line: name, then six fixed columns. `md:contents` lets the numbers join
 * the row's grid there. Rows with a button on the right (delete) keep a
 * slot free, so header, rows and total stay aligned. */
const WIDE = "md:grid md:grid-cols-[minmax(0,1fr)_repeat(6,60px)] md:items-center md:gap-x-2";
const SIX = "grid grid-cols-6 gap-x-1 md:contents";
const SLOT = "pr-9";

function Numbers({ values, missing, strong }: { values: Nutrients; missing?: boolean; strong?: boolean }) {
  if (missing) {
    return (
      <>
        <span className="text-orange">?</span>
        {NUTRITION_COLUMNS.slice(1).map(([k]) => (
          <span key={k} className="text-muted-2">
            –
          </span>
        ))}
      </>
    );
  }
  return (
    <>
      {NUTRITION_COLUMNS.map(([k]) => (
        <span key={k} className={strong ? "font-semibold text-ink" : "text-ink"}>
          {formatNutrient(k, values[k])}
        </span>
      ))}
    </>
  );
}

/** Column labels. `caption` shows left of the labels from tablet width. */
export function NutritionHeader({ caption, slot }: { caption?: string; slot?: boolean }) {
  return (
    <div
      className={`grid grid-cols-6 items-end gap-x-1 pb-2 text-right text-[11px] leading-tight font-medium text-muted-2 md:grid-cols-[minmax(0,1fr)_repeat(6,60px)] md:gap-x-2 ${slot ? SLOT : ""}`}
    >
      <span className="hidden text-left md:block">{caption}</span>
      {NUTRITION_COLUMNS.map(([k, label]) => (
        <span key={k}>{label}</span>
      ))}
    </div>
  );
}

export function NutritionRow({
  title,
  meta,
  values,
  missing,
  onClick,
  trailing,
}: {
  title: string;
  meta?: string;
  values: Nutrients;
  missing?: boolean;
  onClick: () => void;
  trailing?: ReactNode;
}) {
  return (
    <li className="relative border-t border-line/70">
      <button type="button" onClick={onClick} className={`block w-full py-3.5 text-left ${WIDE} ${trailing ? SLOT : ""}`}>
        <span className="flex min-w-0 items-baseline gap-3 md:block">
          <span className="line-clamp-2 min-w-0 flex-1 text-[15px] leading-snug font-medium">{title}</span>
          {meta && (
            <span className="shrink-0 text-[12.5px] text-muted tabular-nums md:mt-0.5 md:block">{meta}</span>
          )}
        </span>
        <span className={`mt-1.5 text-right text-[14px] tabular-nums md:mt-0 ${SIX}`}>
          <Numbers values={values} missing={missing} />
        </span>
      </button>
      {trailing && <span className="absolute top-1/2 -right-2 -translate-y-1/2">{trailing}</span>}
    </li>
  );
}

export function NutritionTotal({ label, values, slot }: { label: string; values: Nutrients; slot?: boolean }) {
  return (
    <div className={`border-t border-line py-3.5 ${WIDE} ${slot ? SLOT : ""}`}>
      <span className="block text-[13px] font-semibold text-muted">{label}</span>
      <span className={`mt-1 text-right text-[14px] font-semibold tabular-nums md:mt-0 ${SIX}`}>
        <Numbers values={values} strong />
      </span>
    </div>
  );
}

/** All six values side by side with their names, for one product, recipe or
 * entry inside a sheet. */
export function NutrientStrip({ values, className = "" }: { values: Nutrients; className?: string }) {
  return (
    <div className={`grid grid-cols-6 gap-1 rounded-xl bg-surface-2 px-1 py-2.5 text-center ${className}`}>
      {NUTRITION_COLUMNS.map(([k, label]) => (
        <div key={k} className="min-w-0">
          <div className="text-[14px] tabular-nums">{formatNutrient(k, values[k])}</div>
          <div className="truncate text-[10.5px] text-muted">{label}</div>
        </div>
      ))}
    </div>
  );
}
