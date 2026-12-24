"use client";

import { useMutation, useQuery } from "convex/react";
import { BookmarkPlus, Copy, Pencil, Trash2 } from "lucide-react";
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
  formatAmount,
  sumNutrients,
  type MomentKey,
} from "../lib/food";
import { formatDay } from "../lib/days";
import { entryToItem } from "../lib/recipes";
import { CopySheet } from "./CopySheet";
import { DayNav } from "./DayNav";
import { EntrySheet } from "./EntrySheet";
import { QuickEntrySheet } from "./QuickEntrySheet";
import { NutritionTable } from "./NutritionTable";
import { QuickAddForm } from "./QuickAddForm";
import { RecipeEditorSheet } from "./RecipeEditorSheet";

export function DiaryTab({
  day,
  onDayChange,
}: {
  day: string;
  onDayChange: (d: string) => void;
}) {
  const entries = useQuery(api.food.getDay, { date: day });
  const limits = useQuery(api.food.getLimits);
  const deleteEntry = useMutation(api.food.deleteEntry);
  const { push } = useSheet();
  const [pendingDelete, setPendingDelete] = useState<Doc<"foodEntries"> | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const saveAsRecipe = (moment: MomentKey, rows: Doc<"foodEntries">[]) =>
    push(
      "food-recipe-edit",
      <RecipeEditorSheet
        initialName={`${MOMENT_LABEL[moment]} van ${formatDay(day).toLowerCase()}`}
        initialItems={rows.map(entryToItem)}
      />,
    );

  const copy = (rows: Doc<"foodEntries">[], moment?: MomentKey) =>
    push(
      "food-copy",
      <CopySheet
        fromDay={day}
        moment={moment}
        count={rows.length}
        kcal={sumNutrients(rows).kcal}
        onCopied={onDayChange}
      />,
    );

  const filled = entries ? MOMENT_KEYS.filter((m) => entries.some((e) => e.moment === m)) : [];
  const missing = entries ? entries.filter((e) => e.valuesMissing).length : 0;

  return (
    <div>
      <DayNav day={day} onChange={onDayChange} />
      <div className="mb-14">
        <QuickAddForm day={day} />
      </div>
      {deleteError && <p className="-mt-9 mb-8 text-sm text-danger">{deleteError}</p>}

      {entries === undefined ? (
        MOMENT_KEYS.slice(0, 2).map((m) => <Skeleton key={m} className="mb-10 h-48 w-full rounded-card" />)
      ) : filled.length === 0 ? (
        <p className="py-14 text-center text-[14.5px] text-muted-2">Nog niets in je dagboek voor deze dag.</p>
      ) : (
        <>
          {filled.map((m) => (
            <MomentSection
              key={m}
              moment={m}
              entries={entries.filter((e) => e.moment === m)}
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
              onCopy={(rows) => copy(rows, m)}
            />
          ))}

          <section className="mt-16" aria-label="Per eetmoment en totaal">
            <h2 className="mb-4 px-1 text-[19px] font-medium tracking-tight">Per eetmoment en totaal</h2>
            <div className="-mx-5 bg-surface px-4.5 pt-5 pb-1.5 md:mx-0 md:rounded-card md:px-6">
              <NutritionTable
                firstLabel="Moment"
                alignWithActions
                rows={MOMENT_KEYS.map((m) => {
                  const rows = entries.filter((e) => e.moment === m);
                  return { key: m, title: MOMENT_LABEL[m], values: sumNutrients(rows), quiet: rows.length === 0 };
                })}
                // Above the daily limit: red, as in the Overzicht tab.
                total={{ label: "Totaal", values: sumNutrients(entries), limits }}
              />
            </div>
            <button
              type="button"
              onClick={() => copy(entries)}
              className="mt-3 flex items-center gap-2 px-1 py-1.5 text-[13.5px] text-muted hover:text-ink"
            >
              <Copy className="h-4 w-4" strokeWidth={1.6} />
              Hele dag kopiëren
            </button>
            {missing > 0 && (
              <p className="mt-4 px-1 text-[13px] leading-snug text-orange">
                {missing === 1 ? "1 regel heeft" : `${missing} regels hebben`} nog geen voedingswaarden en{" "}
                {missing === 1 ? "telt" : "tellen"} nog niet mee. Tik op het potlood om ze in te vullen.
              </p>
            )}
          </section>
        </>
      )}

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
            setDeleteError(
              "Verwijderen is niet gelukt. Controleer je verbinding en probeer het opnieuw.",
            );
          }
        }}
      />
    </div>
  );
}


function MomentSection({
  moment,
  entries,
  onOpen,
  onDelete,
  onSaveAsRecipe,
  onCopy,
}: {
  moment: MomentKey;
  entries: Doc<"foodEntries">[];
  onOpen: (entry: Doc<"foodEntries">) => void;
  onDelete: (entry: Doc<"foodEntries">) => void;
  onSaveAsRecipe: (rows: Doc<"foodEntries">[]) => void;
  onCopy: (rows: Doc<"foodEntries">[]) => void;
}) {
  return (
    <section className="mb-12" aria-label={MOMENT_LABEL[moment]}>
      <h2 className="mb-4 px-1 text-[19px] font-medium tracking-tight">{MOMENT_LABEL[moment]}</h2>

      <div className="-mx-5 bg-surface px-4.5 pt-5 pb-1.5 md:mx-0 md:rounded-card md:px-6">
        <NutritionTable
          firstLabel="Product"
          rows={entries.map((e) => ({
            key: e._id,
            title: e.productName,
            // Just the grams, as weighed (Martina weighs everything).
            amount: `${formatAmount(e.grams, 1)} ${e.group ? FOOD_GROUPS[e.group].unit : "g"}`,
            values: e,
            missing: !!e.valuesMissing,
            // The row itself is not a button: only the pencil opens it
            // (Martina: a tap on the row opened the editor by accident).
            // Pencil = change it (e.g. 40 g → 50 g); the bin = remove it.
            trailing: (
              <span className="ml-auto flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => onOpen(e)}
                  aria-label={`${e.productName} bewerken`}
                  title="Bewerken"
                  className="flex h-10 w-9 items-center justify-center text-muted hover:text-ink"
                >
                  <Pencil className="h-4 w-4" strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(e)}
                  aria-label={`${e.productName} verwijderen`}
                  title="Verwijderen"
                  className="flex h-10 w-9 items-center justify-center text-muted-2 hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </span>
            ),
          }))}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 px-1">
        <button
          type="button"
          onClick={() => onSaveAsRecipe(entries)}
          className="flex items-center gap-2 py-1.5 text-[13.5px] text-muted hover:text-ink"
        >
          <BookmarkPlus className="h-4 w-4" strokeWidth={1.6} />
          Bewaar {MOMENT_LABEL[moment].toLowerCase()} als recept
        </button>
        <button
          type="button"
          onClick={() => onCopy(entries)}
          className="flex items-center gap-2 py-1.5 text-[13.5px] text-muted hover:text-ink"
        >
          <Copy className="h-4 w-4" strokeWidth={1.6} />
          Kopiëren
        </button>
      </div>
    </section>
  );
}
