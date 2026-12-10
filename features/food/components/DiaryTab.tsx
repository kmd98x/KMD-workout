"use client";

import { useQuery } from "convex/react";
import { Plus } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Skeleton } from "@/shared/ui/Skeleton";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  FOOD_GROUPS,
  MOMENT_KEYS,
  MOMENT_LABEL,
  NUTRIENT_KEYS,
  NUTRIENT_LABEL,
  NUTRIENT_UNIT,
  formatAmount,
  sumNutrients,
  type MomentKey,
  type Nutrients,
} from "../lib/food";
import { momentForNow } from "../lib/days";
import { DayNav } from "./DayNav";
import { EntrySheet } from "./EntrySheet";

export function DiaryTab({ day, onDayChange }: { day: string; onDayChange: (d: string) => void }) {
  const entries = useQuery(api.food.getDay, { date: day });
  const limits = useQuery(api.food.getLimits);
  const { push } = useSheet();

  const openAdd = (moment: MomentKey) =>
    push("food-entry", <EntrySheet day={day} initialMoment={moment} />);

  return (
    <div className="md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:items-start md:gap-6">
      <div>
        <DayNav day={day} onChange={onDayChange} />
        {entries === undefined || limits === undefined ? (
          <Skeleton className="mb-3 h-44 w-full rounded-card" />
        ) : (
          <DayTotals totals={sumNutrients(entries)} limits={limits} />
        )}
        <button
          type="button"
          onClick={() => openAdd(momentForNow())}
          className="mb-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-blue py-4 text-[15.5px] font-bold text-white"
        >
          <Plus className="h-5 w-5" strokeWidth={2.4} />
          Eten toevoegen
        </button>
      </div>

      <div>
        {entries === undefined
          ? MOMENT_KEYS.slice(0, 4).map((m) => (
              <Skeleton key={m} className="mb-3 h-16 w-full rounded-card" />
            ))
          : MOMENT_KEYS.map((m) => (
              <MomentSection
                key={m}
                moment={m}
                entries={entries.filter((e) => e.moment === m)}
                onAdd={() => openAdd(m)}
                onOpen={(entry) => push("food-entry", <EntrySheet day={day} entry={entry} />)}
              />
            ))}
      </div>
    </div>
  );
}

function DayTotals({ totals, limits }: { totals: Nutrients; limits: Nutrients }) {
  const kcalOver = totals.kcal > limits.kcal;
  const kcalPct = limits.kcal > 0 ? Math.min(100, (totals.kcal / limits.kcal) * 100) : 0;
  return (
    <div className="mb-3 rounded-card bg-surface p-4">
      <div className="flex items-baseline justify-between">
        <div>
          <span className={`text-[30px] font-extrabold tracking-tight ${kcalOver ? "text-danger" : ""}`}>
            {formatAmount(totals.kcal)}
          </span>
          <span className="ml-1.5 text-[13px] text-muted-2">/ {formatAmount(limits.kcal)} kcal</span>
        </div>
        <span className={`text-[13px] font-semibold ${kcalOver ? "text-danger" : "text-muted"}`}>
          {kcalOver
            ? `${formatAmount(totals.kcal - limits.kcal)} te veel`
            : `${formatAmount(limits.kcal - totals.kcal)} over`}
        </span>
      </div>
      <div className="mt-2.5 mb-4 h-2 overflow-hidden rounded-full bg-surface-2">
        <div
          className={`h-full rounded-full ${kcalOver ? "bg-danger" : "bg-blue"}`}
          style={{ width: `${kcalPct}%` }}
        />
      </div>
      <div className="grid grid-cols-5 gap-2">
        {NUTRIENT_KEYS.filter((k) => k !== "kcal").map((k) => {
          const over = totals[k] > limits[k];
          return (
            <div key={k} className="min-w-0">
              <div className="truncate text-[10.5px] font-bold uppercase tracking-wide text-muted-2">
                {k === "saturatedFat" ? "Verz. vet" : k === "carbs" ? "Koolh." : NUTRIENT_LABEL[k]}
              </div>
              <div className={`mt-0.5 text-[15px] font-bold tabular-nums ${over ? "text-danger" : ""}`}>
                {formatAmount(totals[k])}
                <span className="text-[11px] font-semibold text-muted-2">{NUTRIENT_UNIT[k]}</span>
              </div>
              <div className="text-[11px] text-muted-2 tabular-nums">/ {formatAmount(limits[k])}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MomentSection({
  moment,
  entries,
  onAdd,
  onOpen,
}: {
  moment: MomentKey;
  entries: Doc<"foodEntries">[];
  onAdd: () => void;
  onOpen: (entry: Doc<"foodEntries">) => void;
}) {
  const totals = sumNutrients(entries);
  const empty = entries.length === 0;
  return (
    <div className="mb-3 rounded-card bg-surface">
      <div className="flex items-center gap-3 px-4 pt-3.5 pb-3">
        <div className="min-w-0 flex-1">
          <div className={`text-[15.5px] font-bold tracking-tight ${empty ? "text-muted" : ""}`}>
            {MOMENT_LABEL[moment]}
          </div>
          {!empty && (
            <div className="mt-0.5 truncate text-[12px] text-muted-2 tabular-nums">
              {formatAmount(totals.kcal)} kcal · E {formatAmount(totals.protein)} · K{" "}
              {formatAmount(totals.carbs)} · V {formatAmount(totals.fat)}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onAdd}
          aria-label={`Toevoegen aan ${MOMENT_LABEL[moment]}`}
          className="flex h-8.5 w-8.5 items-center justify-center rounded-full bg-surface-2 text-blue"
        >
          <Plus className="h-4.5 w-4.5" strokeWidth={2.4} />
        </button>
      </div>
      {!empty && (
        <ul className="border-t border-line">
          {entries.map((e) => (
            <li key={e._id}>
              <button
                type="button"
                onClick={() => onOpen(e)}
                className="flex w-full items-center gap-3 border-b border-line px-4 py-2.75 text-left last:border-b-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14.5px] font-semibold">{e.productName}</div>
                  <div className="truncate text-[12px] text-muted-2">
                    {formatAmount(e.grams, 1)} {e.group ? FOOD_GROUPS[e.group].unit : "g"}
                    {e.group ? ` · ${FOOD_GROUPS[e.group].label}` : ""}
                    {e.isRedMeat ? " · rood vlees" : ""}
                  </div>
                </div>
                <div className="shrink-0 text-[14px] font-semibold tabular-nums text-muted">
                  {formatAmount(e.kcal)} kcal
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
