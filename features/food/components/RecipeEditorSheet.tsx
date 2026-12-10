"use client";

import { useMutation } from "convex/react";
import { Minus, Plus, X } from "lucide-react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import {
  FOOD_GROUP_KEYS,
  FOOD_GROUPS,
  formatAmount,
  parseAmount,
  sumNutrients,
  type FoodGroupKey,
} from "../lib/food";
import {
  divideNutrients,
  itemTotals,
  newKey,
  per100Of,
  recipeToItems,
  type RecipeItemDraft,
} from "../lib/recipes";
import { ProductPickerSheet } from "./ProductPickerSheet";

const inputClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue";

/** Create or edit a recipe: a name, how many servings it makes, and its
 * ingredients with grams. */
export function RecipeEditorSheet({
  existing,
  initialName,
  initialItems,
}: {
  existing?: Doc<"recipes">;
  initialName?: string;
  initialItems?: RecipeItemDraft[];
}) {
  const { push, pop } = useSheet();
  const saveRecipe = useMutation(api.food.saveRecipe);
  const deleteRecipe = useMutation(api.food.deleteRecipe);

  const [name, setName] = useState(existing?.name ?? initialName ?? "");
  const [servings, setServings] = useState(existing?.servings ?? 1);
  const [items, setItems] = useState<RecipeItemDraft[]>(
    () => (existing ? recipeToItems(existing) : initialItems ?? [])
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const totals = sumNutrients(items.map((it) => itemTotals(it.per100, parseAmount(it.grams))));
  const perServing = divideNutrients(totals, servings);

  const update = (key: string, patch: Partial<RecipeItemDraft>) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  function addIngredient() {
    push(
      "food-product-picker",
      <ProductPickerSheet
        onPick={(p) => {
          setItems((list) => [
            ...list,
            {
              key: newKey(),
              productId: p._id,
              productName: p.name,
              grams: "",
              isRedMeat: false,
              per100: per100Of(p),
            },
          ]);
          setError(null);
        }}
      />
    );
  }

  async function save() {
    if (saving) return;
    if (!name.trim()) return setError("Geef het recept een naam.");
    if (items.length === 0) return setError("Voeg minstens één ingrediënt toe.");
    const bad = items.find((it) => !(parseAmount(it.grams) > 0));
    if (bad) return setError(`Vul de grammen in bij "${bad.productName}".`);
    setSaving(true);
    setError(null);
    try {
      await saveRecipe({
        id: existing?._id,
        name: name.trim(),
        servings,
        items: items.map((it) => ({
          productId: it.productId,
          productName: it.productName,
          grams: parseAmount(it.grams),
          group: it.group,
          isRedMeat: it.isRedMeat,
          ...it.per100,
        })),
      });
      pop();
    } catch {
      setError("Opslaan is niet gelukt. Controleer je verbinding en probeer het opnieuw.");
      setSaving(false);
    }
  }

  return (
    <div className="p-4">
      <SheetHeader title={existing ? "Recept bewerken" : "Nieuw recept"} onClose={pop} />

      <label htmlFor="recipe-name" className="mb-1.5 block text-[12.5px] font-semibold text-muted">
        Naam van het recept
      </label>
      <input
        id="recipe-name"
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Bijv. bulgur met kip"
        className={`${inputClass} mb-3`}
      />

      <div className="mb-5 flex items-center gap-3 rounded-card bg-surface px-4 py-3">
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold">Porties</div>
          <div className="text-[12.5px] text-muted">Hoeveel keer eet je hiervan?</div>
        </div>
        <button
          type="button"
          onClick={() => setServings((n) => Math.max(1, n - 1))}
          aria-label="Eén portie minder"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-blue"
        >
          <Minus className="h-4.5 w-4.5" strokeWidth={2.4} />
        </button>
        <span className="w-6 text-center text-[18px] font-extrabold tabular-nums">{servings}</span>
        <button
          type="button"
          onClick={() => setServings((n) => Math.min(50, n + 1))}
          aria-label="Eén portie meer"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-blue"
        >
          <Plus className="h-4.5 w-4.5" strokeWidth={2.4} />
        </button>
      </div>

      <div className="mb-2 ml-1 text-[12px] font-bold uppercase tracking-wider text-muted">
        Ingrediënten ({items.length})
      </div>
      {items.length > 0 && (
        <div className="mb-3 overflow-hidden rounded-card bg-surface">
          {items.map((it) => {
            const kcal = itemTotals(it.per100, parseAmount(it.grams)).kcal;
            return (
              <div key={it.key} className="flex items-center gap-2 border-b border-line py-2.5 pr-1.5 pl-4 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14.5px] font-semibold">{it.productName}</div>
                  <div className="flex items-center gap-1 text-[12px] text-muted tabular-nums">
                    <span>{formatAmount(kcal)} kcal ·</span>
                    <label className="sr-only" htmlFor={`grp-${it.key}`}>
                      Categorie van {it.productName}
                    </label>
                    <select
                      id={`grp-${it.key}`}
                      value={it.group ?? ""}
                      onChange={(e) =>
                        update(it.key, {
                          group: (e.target.value || undefined) as FoodGroupKey | undefined,
                          isRedMeat: e.target.value === "meat" ? it.isRedMeat : false,
                        })
                      }
                      className={`min-w-0 max-w-36 bg-transparent text-[12px] outline-none ${it.group ? "text-muted" : "text-blue"}`}
                    >
                      <option value="">Kies categorie</option>
                      {FOOD_GROUP_KEYS.map((g) => (
                        <option key={g} value={g}>
                          {FOOD_GROUPS[g].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {it.group === "meat" && (
                    <label className="mt-1 flex items-center gap-2 text-[12px] text-muted">
                      <input
                        type="checkbox"
                        checked={it.isRedMeat}
                        onChange={(e) => update(it.key, { isRedMeat: e.target.checked })}
                        className="h-4 w-4 accent-[var(--color-blue)]"
                      />
                      Rood vlees
                    </label>
                  )}
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  value={it.grams}
                  onChange={(e) => update(it.key, { grams: e.target.value })}
                  placeholder="0"
                  aria-label={`Gram ${it.productName}`}
                  className="w-16 rounded-[10px] border border-line bg-surface-2 px-2 py-2 text-right text-base tabular-nums outline-none focus:border-blue"
                />
                <span className="text-[13px] text-muted">g</span>
                <button
                  type="button"
                  onClick={() => setItems((list) => list.filter((x) => x.key !== it.key))}
                  aria-label={`${it.productName} uit recept halen`}
                  className="flex h-10 w-10 items-center justify-center text-muted-2 hover:text-danger"
                >
                  <X className="h-4.5 w-4.5" strokeWidth={2.2} />
                </button>
              </div>
            );
          })}
        </div>
      )}
      <button
        type="button"
        onClick={addIngredient}
        className="mb-5 w-full rounded-xl border-[1.6px] border-dashed border-line py-3 text-[14px] font-bold text-blue"
      >
        + Ingrediënt toevoegen
      </button>

      <div className="mb-4 rounded-card bg-surface p-4">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-[14px] text-muted">{servings > 1 ? "Per portie" : "Totaal"}</span>
          <span>
            <span className="text-[24px] font-extrabold tabular-nums">{formatAmount(perServing.kcal)}</span>
            <span className="text-[13px] text-muted"> kcal</span>
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1 text-center">
          {(
            [
              ["protein", "eiwit"],
              ["carbs", "koolh."],
              ["sugar", "suiker"],
              ["fat", "vet"],
              ["saturatedFat", "verz. vet"],
            ] as const
          ).map(([k, label]) => (
            <div key={k}>
              <div className="text-[15px] font-bold tabular-nums">{formatAmount(perServing[k], 1)}</div>
              <div className="text-[11px] text-muted">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {error && <p className="mb-3 text-sm text-danger">{error}</p>}
      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="w-full rounded-2xl bg-blue py-4 text-[15.5px] font-bold text-white disabled:opacity-50"
      >
        {saving ? "Opslaan…" : "Recept opslaan"}
      </button>
      {existing && (
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="mx-auto mt-5 mb-1 block text-[15px] font-semibold text-danger"
        >
          Recept verwijderen
        </button>
      )}

      <ConfirmDialog
        open={confirmDelete}
        danger
        message={`Recept "${existing?.name}" verwijderen? Wat al in je dagboek staat blijft staan.`}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          if (!existing) return;
          try {
            await deleteRecipe({ id: existing._id });
            pop();
          } catch {
            setError("Verwijderen is niet gelukt. Probeer het opnieuw.");
          }
        }}
      />
    </div>
  );
}
