"use client";

import { useMutation, useQuery } from "convex/react";
import { BookmarkPlus, ChefHat, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Skeleton } from "@/shared/ui/Skeleton";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  FOOD_GROUPS,
  MOMENT_KEYS,
  MOMENT_LABEL,
  NUTRIENT_LABEL,
  formatAmount,
  sumNutrients,
  type MomentKey,
  type NutrientKey,
  type Nutrients,
} from "../lib/food";
import { formatDay, momentForNow } from "../lib/days";
import { entryToItem } from "../lib/recipes";
import { DayNav } from "./DayNav";
import { EntrySheet } from "./EntrySheet";
import { QuickEntrySheet } from "./QuickEntrySheet";
import { RecipeEditorSheet } from "./RecipeEditorSheet";
import { RecipePickerSheet } from "./RecipePickerSheet";

/** Rows shown per meal before "Show N more". */
const COLLAPSE_AFTER = 4;

export function DiaryTab({ day, onDayChange }: { day: string; onDayChange: (d: string) => void }) {
  const entries = useQuery(api.food.getDay, { date: day });
  const limits = useQuery(api.food.getLimits);
  const deleteEntry = useMutation(api.food.deleteEntry);
  const { push } = useSheet();
  const [pendingDelete, setPendingDelete] = useState<Doc<"foodEntries"> | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openAdd = (moment: MomentKey) =>
    push("food-entry", <EntrySheet day={day} initialMoment={moment} />);

  const saveAsRecipe = (moment: MomentKey, rows: Doc<"foodEntries">[]) =>
    push(
      "food-recipe-edit",
      <RecipeEditorSheet
        initialName={`${MOMENT_LABEL[moment]} van ${formatDay(day).toLowerCase()}`}
        initialItems={rows.map(entryToItem)}
      />
    );

  const filled = entries ? MOMENT_KEYS.filter((m) => entries.some((e) => e.moment === m)) : [];
  const empty = entries ? MOMENT_KEYS.filter((m) => !filled.includes(m)) : [];

  return (
    <div className="md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:items-start md:gap-6">
      <div>
        <DayNav day={day} onChange={onDayChange} />
        {entries === undefined || limits === undefined ? (
          <Skeleton className="mb-3 h-56 w-full rounded-card" />
        ) : (
          <DayTotals
            totals={sumNutrients(entries)}
            limits={limits}
            missing={entries.filter((e) => e.valuesMissing).length}
          />
        )}
        <div className="mb-5 flex gap-2">
          <button
            type="button"
            onClick={() => openAdd(momentForNow())}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-blue py-3.75 text-[15.5px] font-bold text-white"
          >
            <Plus className="h-5 w-5" strokeWidth={2.4} />
            Toevoegen
          </button>
          <button
            type="button"
            onClick={() => push("food-recipe-pick", <RecipePickerSheet day={day} />)}
            className="flex items-center gap-2 rounded-2xl bg-surface px-4 py-3.75 text-[15px] font-bold text-blue"
          >
            <ChefHat className="h-5 w-5" strokeWidth={2} />
            Recept
          </button>
        </div>
        {deleteError && <p className="-mt-3 mb-4 text-sm text-danger">{deleteError}</p>}
      </div>

      <div>
        {entries === undefined ? (
          MOMENT_KEYS.slice(0, 4).map((m) => <Skeleton key={m} className="mb-3 h-16 w-full rounded-card" />)
        ) : (
          <>
            {filled.map((m) => (
              <MomentSection
                key={m}
                moment={m}
                entries={entries.filter((e) => e.moment === m)}
                onAdd={() => openAdd(m)}
                onOpen={(entry) =>
                  entry.productId
                    ? push("food-entry", <EntrySheet day={day} entry={entry} />)
                    : push("food-quick", <QuickEntrySheet day={day} entry={entry} />)
                }
                onDelete={(entry) => {
                  setDeleteError(null);
                  setPendingDelete(entry);
                }}
                onSaveAsRecipe={(rows) => saveAsRecipe(m, rows)}
              />
            ))}
            {empty.map((m) => (
              <div key={m} className="mb-3 flex items-center rounded-card bg-surface py-2.5 pr-3 pl-4">
                <span className="flex-1 text-[15px] font-semibold text-muted">{MOMENT_LABEL[m]}</span>
                <AddButton label={MOMENT_LABEL[m]} onClick={() => openAdd(m)} />
              </div>
            ))}
          </>
        )}
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        danger
        message={`"${pendingDelete?.productName}" verwijderen uit ${
          pendingDelete ? MOMENT_LABEL[pendingDelete.moment].toLowerCase() : ""
        }?`}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          const entry = pendingDelete;
          setPendingDelete(null);
          if (!entry) return;
          try {
            await deleteEntry({ id: entry._id });
          } catch {
            setDeleteError("Verwijderen is niet gelukt. Controleer je verbinding en probeer het opnieuw.");
          }
        }}
      />
    </div>
  );
}

/** The nutrients in the order the design lists them. */
const ROWS: NutrientKey[] = ["protein", "carbs", "sugar", "fat", "saturatedFat"];
/** Nutrients to keep an eye on: their bar turns orange from 80 % of the limit. */
const WATCH: NutrientKey[] = ["sugar", "fat", "saturatedFat"];

function DayTotals({ totals, limits, missing }: { totals: Nutrients; limits: Nutrients; missing: number }) {
  const kcalOver = totals.kcal > limits.kcal;
  const kcalPct = limits.kcal > 0 ? Math.min(100, (totals.kcal / limits.kcal) * 100) : 0;
  return (
    <div className="mb-3 rounded-card bg-surface p-4">
      <div className="flex items-baseline justify-between">
        <div>
          <span className={`text-[32px] font-extrabold tracking-tight tabular-nums ${kcalOver ? "text-danger" : ""}`}>
            {formatAmount(totals.kcal)}
          </span>
          <span className="ml-1.5 text-[14px] text-muted tabular-nums">/ {formatAmount(limits.kcal)} kcal</span>
        </div>
        <span className={`text-[13px] font-semibold tabular-nums ${kcalOver ? "text-danger" : "text-muted"}`}>
          {kcalOver
            ? `${formatAmount(totals.kcal - limits.kcal)} te veel`
            : `${formatAmount(limits.kcal - totals.kcal)} over`}
        </span>
      </div>
      <div className="mt-2.5 mb-4 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className={`h-full rounded-full ${kcalOver ? "bg-danger" : "bg-blue"}`} style={{ width: `${kcalPct}%` }} />
      </div>
      <div className="grid grid-cols-[104px_minmax(0,1fr)_88px] items-center gap-x-2.5 gap-y-2.75 text-[13.5px]">
        {ROWS.map((k) => {
          const limit = limits[k];
          const pct = limit > 0 ? (totals[k] / limit) * 100 : 0;
          const over = totals[k] > limit;
          const color = over ? "bg-danger" : WATCH.includes(k) && pct >= 80 ? "bg-orange" : "bg-blue";
          return (
            <div key={k} className="contents">
              <span className="truncate text-muted">{NUTRIENT_LABEL[k]}</span>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, pct)}%` }} />
              </div>
              <span className="text-right tabular-nums">
                <b className={over ? "text-danger" : ""}>{formatAmount(totals[k], 1)}</b>
                <span className="text-muted"> / {formatAmount(limit)} g</span>
              </span>
            </div>
          );
        })}
      </div>
      {missing > 0 && (
        <p className="mt-3.5 rounded-lg bg-orange/12 px-3 py-2 text-[12.5px] leading-snug text-orange">
          {missing === 1 ? "1 regel heeft" : `${missing} regels hebben`} nog geen voedingswaarden en{" "}
          {missing === 1 ? "telt" : "tellen"} nog niet mee. Tik erop om ze in te vullen.
        </p>
      )}
    </div>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Toevoegen aan ${label}`}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-blue"
    >
      <Plus className="h-4.5 w-4.5" strokeWidth={2.4} />
    </button>
  );
}

function MomentSection({
  moment,
  entries,
  onAdd,
  onOpen,
  onDelete,
  onSaveAsRecipe,
}: {
  moment: MomentKey;
  entries: Doc<"foodEntries">[];
  onAdd: () => void;
  onOpen: (entry: Doc<"foodEntries">) => void;
  onDelete: (entry: Doc<"foodEntries">) => void;
  onSaveAsRecipe: (rows: Doc<"foodEntries">[]) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const totals = sumNutrients(entries);
  const collapse = !expanded && entries.length > COLLAPSE_AFTER + 1;
  const shown = collapse ? entries.slice(0, COLLAPSE_AFTER) : entries;

  return (
    <div className="mb-3 overflow-hidden rounded-card bg-surface">
      <div className="flex items-center gap-3 pt-3.5 pr-3 pb-3 pl-4">
        <div className="min-w-0 flex-1">
          <div className="text-[16px] font-bold tracking-tight">{MOMENT_LABEL[moment]}</div>
          <div className="mt-0.5 truncate text-[12.5px] text-muted tabular-nums">
            {formatAmount(totals.kcal)} kcal · E {formatAmount(totals.protein)} · K {formatAmount(totals.carbs)} · V{" "}
            {formatAmount(totals.fat)}
          </div>
        </div>
        <AddButton label={MOMENT_LABEL[moment]} onClick={onAdd} />
      </div>
      <ul className="border-t border-line">
        {shown.map((e) => (
          <li key={e._id} className="flex items-center border-b border-line">
            <button
              type="button"
              onClick={() => onOpen(e)}
              className="flex min-w-0 flex-1 items-center gap-2.5 py-2.5 pl-4 text-left"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14.5px] font-semibold">{e.productName}</div>
                <div className="truncate text-[12px] text-muted tabular-nums">
                  {e.estimated ? "ca. " : ""}
                  {formatAmount(e.grams, 1)} {e.group ? FOOD_GROUPS[e.group].unit : "g"}
                  {e.group ? ` · ${FOOD_GROUPS[e.group].label}` : ""}
                  {e.isRedMeat ? " · rood vlees" : ""}
                  {e.valuesMissing ? " · waarden ontbreken" : ""}
                </div>
              </div>
              <span
                className={`shrink-0 text-[14px] font-semibold tabular-nums ${e.valuesMissing ? "text-orange" : "text-muted"}`}
              >
                {e.valuesMissing ? "? kcal" : `${formatAmount(e.kcal)} kcal`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(e)}
              aria-label={`${e.productName} verwijderen`}
              className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-2 hover:text-danger"
            >
              <Trash2 className="h-4.5 w-4.5" strokeWidth={2} />
            </button>
          </li>
        ))}
      </ul>
      {collapse && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="w-full border-b border-line py-3 text-[13.5px] font-semibold text-muted"
        >
          Toon nog {entries.length - COLLAPSE_AFTER} producten
        </button>
      )}
      <button
        type="button"
        onClick={() => onSaveAsRecipe(entries)}
        className="flex w-full items-center justify-center gap-2 py-3.5 text-[14.5px] font-bold text-blue"
      >
        <BookmarkPlus className="h-4.5 w-4.5" strokeWidth={2.2} />
        Bewaar {MOMENT_LABEL[moment].toLowerCase()} als recept
      </button>
    </div>
  );
}
