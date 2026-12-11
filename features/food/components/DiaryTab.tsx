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
  formatAmount,
  sumNutrients,
  type MomentKey,
} from "../lib/food";
import { formatDay, momentForNow } from "../lib/days";
import { entryToItem } from "../lib/recipes";
import { DayNav } from "./DayNav";
import { EntrySheet } from "./EntrySheet";
import { QuickEntrySheet } from "./QuickEntrySheet";
import { NutritionTable } from "./NutritionTable";
import { RecipeEditorSheet } from "./RecipeEditorSheet";

export function DiaryTab({
  day,
  onDayChange,
}: {
  day: string;
  onDayChange: (d: string) => void;
}) {
  const entries = useQuery(api.food.getDay, { date: day });
  const deleteEntry = useMutation(api.food.deleteEntry);
  const { push } = useSheet();
  const [pendingDelete, setPendingDelete] = useState<Doc<"foodEntries"> | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openAdd = (moment: MomentKey) =>
    push("food-entry", <EntrySheet day={day} initialMoment={moment} />);

  const saveAsRecipe = (moment: MomentKey, rows: Doc<"foodEntries">[]) =>
    push(
      "food-recipe-edit",
      <RecipeEditorSheet
        initialName={`${MOMENT_LABEL[moment]} van ${formatDay(day).toLowerCase()}`}
        initialItems={rows.map(entryToItem)}
      />,
    );

  const filled = entries ? MOMENT_KEYS.filter((m) => entries.some((e) => e.moment === m)) : [];
  const missing = entries ? entries.filter((e) => e.valuesMissing).length : 0;

  return (
    <div>
      <DayNav day={day} onChange={onDayChange} />
      <button
        type="button"
        onClick={() => openAdd(momentForNow())}
        className="mb-12 flex w-full items-center justify-center gap-2 rounded-full bg-ink py-4 text-[15px] font-medium text-bg md:w-auto md:px-10"
      >
        <Plus className="h-4.5 w-4.5" strokeWidth={2} />
        Toevoegen
      </button>
      {deleteError && <p className="-mt-7 mb-8 text-sm text-danger">{deleteError}</p>}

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

          <section className="mt-16" aria-label="Per eetmoment en totaal">
            <h2 className="mb-4 px-1 text-[19px] font-medium tracking-tight">Per eetmoment en totaal</h2>
            <div className="rounded-card bg-surface px-4.5 pt-5 pb-1.5 md:px-6">
              <NutritionTable
                firstLabel="Moment"
                rows={MOMENT_KEYS.map((m) => {
                  const rows = entries.filter((e) => e.moment === m);
                  return { key: m, title: MOMENT_LABEL[m], values: sumNutrients(rows), quiet: rows.length === 0 };
                })}
                total={{ label: "Totaal", values: sumNutrients(entries) }}
              />
            </div>
            {missing > 0 && (
              <p className="mt-4 px-1 text-[13px] leading-snug text-orange">
                {missing === 1 ? "1 regel heeft" : `${missing} regels hebben`} nog geen voedingswaarden en{" "}
                {missing === 1 ? "telt" : "tellen"} nog niet mee. Tik erop om ze in te vullen.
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

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Toevoegen aan ${label}`}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-ink hover:border-muted-2"
    >
      <Plus className="h-4 w-4" strokeWidth={1.8} />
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
  const totals = sumNutrients(entries);

  return (
    <section className="mb-12" aria-label={MOMENT_LABEL[moment]}>
      <div className="mb-4 flex items-center justify-between px-1">
        <h2 className="text-[19px] font-medium tracking-tight">{MOMENT_LABEL[moment]}</h2>
        <AddButton label={MOMENT_LABEL[moment]} onClick={onAdd} />
      </div>

      <div className="rounded-card bg-surface px-4.5 pt-5 pb-1.5 md:px-6">
        <NutritionTable
          firstLabel="Product"
          amountLabel="Hoeveel"
          rows={entries.map((e) => ({
            key: e._id,
            title: e.productName,
            amount: `${e.estimated ? "ca. " : ""}${formatAmount(e.grams, 1)} ${e.group ? FOOD_GROUPS[e.group].unit : "g"}`,
            values: e,
            missing: !!e.valuesMissing,
            onOpen: () => onOpen(e),
            trailing: (
              <button
                type="button"
                onClick={() => onDelete(e)}
                aria-label={`${e.productName} verwijderen`}
                className="ml-auto flex h-10 w-10 items-center justify-center text-muted-2 hover:text-danger"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.6} />
              </button>
            ),
          }))}
          total={{ label: "Totaal", values: totals }}
        />
      </div>

      <button
        type="button"
        onClick={() => onSaveAsRecipe(entries)}
        className="mt-3 flex items-center gap-2 px-1 py-1.5 text-[13.5px] text-muted hover:text-ink"
      >
        <BookmarkPlus className="h-4 w-4" strokeWidth={1.6} />
        Bewaar {MOMENT_LABEL[moment].toLowerCase()} als recept
      </button>
    </section>
  );
}
