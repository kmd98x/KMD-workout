"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Chip } from "@/shared/ui/Chip";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { MOMENT_KEYS, MOMENT_LABEL, formatAmount, parseAmount, scaleNutrients, type MomentKey } from "../lib/food";
import { formatLongDay, momentForNow } from "../lib/days";
import { divideNutrients, savedRecipeTotals } from "../lib/recipes";

const PORTIONS = [0.5, 1, 1.5, 2];
const PREVIEW_ROWS = 4;

const portionLabel = (n: number) =>
  `${n === 0.5 ? "½" : n === 1.5 ? "1½" : formatAmount(n, 2)} ${n > 1 ? "porties" : "portie"}`;

/** Put a saved recipe in the diary: pick the meal and how much you ate.
 * Every ingredient becomes its own diary line. */
export function RecipeAddSheet({
  recipe,
  day,
  onChangeRecipe,
}: {
  recipe: Doc<"recipes">;
  day: string;
  onChangeRecipe?: () => void;
}) {
  const { pop } = useSheet();
  const addRecipeToDiary = useMutation(api.food.addRecipeToDiary);
  const [moment, setMoment] = useState<MomentKey>(momentForNow());
  const [portions, setPortions] = useState(1);
  const [custom, setCustom] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const eaten = custom !== null ? parseAmount(custom) : portions;
  const factor = eaten > 0 ? eaten / recipe.servings : 0;
  const perServing = divideNutrients(savedRecipeTotals(recipe), recipe.servings);
  const total = scaleNutrients(perServing, eaten > 0 ? eaten * 100 : 0);
  const rest = recipe.items.length - PREVIEW_ROWS;

  async function add() {
    if (saving) return;
    if (!(factor > 0)) return setError("Vul in hoeveel porties je hebt gegeten.");
    setSaving(true);
    setError(null);
    try {
      await addRecipeToDiary({ id: recipe._id, date: day, moment, factor });
      pop();
    } catch {
      setError("Toevoegen is niet gelukt. Controleer je verbinding en probeer het opnieuw.");
      setSaving(false);
    }
  }

  return (
    <div className="p-4">
      <SheetHeader title="Recept toevoegen" onClose={pop} />
      <p className="-mt-2 mb-4 text-center text-[12.5px] text-muted">{formatLongDay(day)}</p>

      <div className="mb-5 flex items-center gap-3 rounded-card bg-surface px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15.5px] font-bold">{recipe.name}</div>
          <div className="text-[12.5px] text-muted tabular-nums">
            {recipe.items.length} ingrediënten · {formatAmount(perServing.kcal)} kcal per portie
          </div>
        </div>
        {onChangeRecipe && (
          <button type="button" onClick={onChangeRecipe} className="text-[13.5px] font-bold text-blue">
            Wijzig
          </button>
        )}
      </div>

      <div className="mb-1.5 text-[12.5px] font-semibold text-muted">Moment</div>
      <div className="mb-5 flex flex-wrap gap-2">
        {MOMENT_KEYS.map((m) => (
          <Chip key={m} small active={moment === m} onClick={() => setMoment(m)}>
            {MOMENT_LABEL[m]}
          </Chip>
        ))}
      </div>

      <div className="mb-1.5 text-[12.5px] font-semibold text-muted">Hoeveel heb je gegeten?</div>
      <div className="mb-3 flex flex-wrap gap-2">
        {PORTIONS.map((n) => (
          <Chip
            key={n}
            small
            active={custom === null && portions === n}
            onClick={() => {
              setCustom(null);
              setPortions(n);
            }}
          >
            {portionLabel(n)}
          </Chip>
        ))}
        <Chip small active={custom !== null} onClick={() => setCustom(custom ?? "")}>
          Anders…
        </Chip>
      </div>
      {custom !== null && (
        <div className="mb-3 flex items-center gap-2">
          <input
            autoFocus
            type="text"
            inputMode="decimal"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="bijv. 0,75"
            aria-label="Aantal porties"
            className="w-28 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-base outline-none focus:border-blue"
          />
          <span className="text-[14px] text-muted">porties</span>
        </div>
      )}

      <div className="mt-2 mb-4 overflow-hidden rounded-card bg-surface">
        <div className="flex justify-between px-4 pt-3.5 pb-2 text-[13px]">
          <span className="font-semibold">Komt zo in je dagboek</span>
          <span className="text-muted">{recipe.items.length} regels</span>
        </div>
        {recipe.items.slice(0, PREVIEW_ROWS).map((it, i) => (
          <div key={i} className="flex justify-between gap-3 border-t border-line px-4 py-2.25 text-[13.5px]">
            <span className="truncate">{it.productName}</span>
            <span className="shrink-0 text-muted tabular-nums">{formatAmount(it.grams * factor, 1)} g</span>
          </div>
        ))}
        {rest > 0 && (
          <div className="border-t border-line px-4 py-2.25 text-[13.5px] text-muted">
            en nog {rest} {rest === 1 ? "ingrediënt" : "ingrediënten"}
          </div>
        )}
        <div className="border-t border-line px-4 py-3 text-[14px] tabular-nums">
          <b>{formatAmount(total.kcal)} kcal</b>
          <span className="text-muted">
            {" "}
            · E {formatAmount(total.protein)} · K {formatAmount(total.carbs)} · V {formatAmount(total.fat)}
          </span>
        </div>
      </div>

      {error && <p className="mb-3 text-sm text-danger">{error}</p>}
      <button
        type="button"
        onClick={add}
        disabled={saving}
        className="w-full rounded-2xl bg-blue py-4 text-[15.5px] font-bold text-white disabled:opacity-50"
      >
        {saving ? "Toevoegen…" : `Toevoegen aan ${MOMENT_LABEL[moment]}`}
      </button>
      <p className="mt-3 mb-1 px-1 text-[12.5px] leading-snug text-muted-2">
        Elk ingrediënt komt als losse regel in je dagboek. Zo tellen ze goed mee bij Diëtist en kun je er later nog
        één aanpassen.
      </p>
    </div>
  );
}

