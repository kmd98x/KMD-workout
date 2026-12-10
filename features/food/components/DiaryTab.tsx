"use client";

import { useMutation, useQuery } from "convex/react";
import { BookmarkPlus, Plus, Trash2 } from "lucide-react";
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

/** Rows shown per meal before "Show N more". */
const COLLAPSE_AFTER = 6;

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
        <button
          type="button"
          onClick={() => openAdd(momentForNow())}
          className="mb-8 flex w-full items-center justify-center gap-2 rounded-2xl bg-blue py-4 text-[15.5px] font-bold text-white"
        >
          <Plus className="h-5 w-5" strokeWidth={2.4} />
          Toevoegen
        </button>
        {deleteError && <p className="-mt-5 mb-6 text-sm text-danger">{deleteError}</p>}
      </div>

      <div>
        {entries === undefined ? (
          MOMENT_KEYS.slice(0, 3).map((m) => <Skeleton key={m} className="mb-5 h-40 w-full rounded-card" />)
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
            {empty.length > 0 && (
              <div className={`flex flex-wrap gap-2 ${filled.length > 0 ? "mt-7" : ""}`}>
                {empty.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => openAdd(m)}
                    aria-label={`Toevoegen aan ${MOMENT_LABEL[m]}`}
                    className="flex items-center gap-1.5 rounded-full border border-line py-2.5 pr-4 pl-3 text-[14px] font-semibold text-muted transition-colors hover:border-muted-2"
                  >
                    <Plus className="h-4 w-4 text-blue" strokeWidth={2.4} />
                    {MOMENT_LABEL[m]}
                  </button>
                ))}
              </div>
            )}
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
    <div className="mb-4 rounded-card bg-surface p-5">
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
      <div className="mt-3 mb-5 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className={`h-full rounded-full ${kcalOver ? "bg-danger" : "bg-blue"}`} style={{ width: `${kcalPct}%` }} />
      </div>
      <div className="grid grid-cols-[104px_minmax(0,1fr)_88px] items-center gap-x-3 gap-y-3.5 text-[13.5px]">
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
        <p className="mt-4.5 rounded-lg bg-orange/12 px-3 py-2 text-[12.5px] leading-snug text-orange">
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

/** Shared column layout of a meal table: product, kcal, protein, carbs, fat.
 * The rows keep a slot on the right for the delete button, so every row,
 * the header and the total line up. On a phone a row has two lines (name,
 * then amount and numbers); from tablet width it is one line. */
const WIDE_COLS = "md:grid-cols-[minmax(0,1fr)_60px_56px_56px_52px] md:gap-x-2";
const COLS = `grid grid-cols-[minmax(0,1fr)_46px_42px_42px_38px] items-baseline gap-x-1.5 ${WIDE_COLS}`;
const TRASH_SLOT = "pr-9";

/** Macro grams: one decimal below 10 g, whole grams above. */
const grams = (n: number) => formatAmount(n, n < 10 ? 1 : 0);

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
    <section className="mb-5 overflow-hidden rounded-card bg-surface" aria-label={MOMENT_LABEL[moment]}>
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <h2 className="text-[19px] font-bold tracking-tight">{MOMENT_LABEL[moment]}</h2>
        <AddButton label={MOMENT_LABEL[moment]} onClick={onAdd} />
      </div>

      <div className="px-5">
        <div className={`${COLS} ${TRASH_SLOT} pb-2 text-right text-[11.5px] font-medium text-muted-2`}>
          <span />
          <span>kcal</span>
          <span>Eiwit</span>
          <span>Koolh.</span>
          <span>Vet</span>
        </div>

        <ul>
          {shown.map((e) => {
            const missing = !!e.valuesMissing;
            const unit = e.group ? FOOD_GROUPS[e.group].unit : "g";
            const amount = `${e.estimated ? "ca. " : ""}${formatAmount(e.grams, 1)} ${unit}`;
            return (
              <li key={e._id} className="relative border-t border-line/70">
                <button
                  type="button"
                  onClick={() => onOpen(e)}
                  className={`block w-full py-3 text-left md:grid md:items-center ${WIDE_COLS} ${TRASH_SLOT}`}
                >
                  <span className="block min-w-0">
                    <span className="line-clamp-2 text-[15px] leading-snug font-medium">{e.productName}</span>
                    <span className="mt-0.5 hidden text-[12.5px] text-muted tabular-nums md:block">{amount}</span>
                  </span>
                  <span className={`${COLS} mt-1 text-right text-[14px] tabular-nums md:contents`}>
                    <span className="truncate text-left text-[12.5px] text-muted md:hidden">{amount}</span>
                    {missing ? (
                      <>
                        <span className="font-semibold text-orange">?</span>
                        <span className="text-muted-2">–</span>
                        <span className="text-muted-2">–</span>
                        <span className="text-muted-2">–</span>
                      </>
                    ) : (
                      <>
                        <span className="font-semibold">{formatAmount(e.kcal)}</span>
                        <span className="text-muted">{grams(e.protein)}</span>
                        <span className="text-muted">{grams(e.carbs)}</span>
                        <span className="text-muted">{grams(e.fat)}</span>
                      </>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(e)}
                  aria-label={`${e.productName} verwijderen`}
                  className="absolute top-1/2 -right-2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-muted-2 hover:text-danger"
                >
                  <Trash2 className="h-4.25 w-4.25" strokeWidth={1.9} />
                </button>
              </li>
            );
          })}
        </ul>

        {collapse && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="w-full border-t border-line/70 py-3 text-[13.5px] font-semibold text-muted"
          >
            Toon nog {entries.length - COLLAPSE_AFTER} producten
          </button>
        )}

        <div className={`${COLS} ${TRASH_SLOT} border-t border-line py-3.5 text-right text-[14px] font-bold tabular-nums`}>
          <span className="text-left text-[13px] font-semibold text-muted">Totaal</span>
          <span>{formatAmount(totals.kcal)}</span>
          <span>{grams(totals.protein)}</span>
          <span>{grams(totals.carbs)}</span>
          <span>{grams(totals.fat)}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSaveAsRecipe(entries)}
        className="flex w-full items-center justify-center gap-2 border-t border-line/70 py-3.5 text-[14px] font-semibold text-blue"
      >
        <BookmarkPlus className="h-4.25 w-4.25" strokeWidth={2.1} />
        Bewaar {MOMENT_LABEL[moment].toLowerCase()} als recept
      </button>
    </section>
  );
}
