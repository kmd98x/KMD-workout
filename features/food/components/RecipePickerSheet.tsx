"use client";

import { useQuery } from "convex/react";
import { ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { formatAmount } from "../lib/food";
import { divideNutrients, savedRecipeTotals } from "../lib/recipes";
import { RecipeAddSheet } from "./RecipeAddSheet";
import { RecipeEditorSheet } from "./RecipeEditorSheet";

/** From the diary's "Recept" button: pick a recipe, then say how much. */
export function RecipePickerSheet({ day }: { day: string }) {
  const { pop, replace } = useSheet();
  const recipes = useQuery(api.food.listRecipes);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = useMemo(() => (recipes ?? []).filter((r) => !q || r.nameLower.includes(q)), [recipes, q]);

  const pick = (r: Doc<"recipes">) =>
    replace(
      "food-recipe-add",
      <RecipeAddSheet recipe={r} day={day} onChangeRecipe={() => replace("food-recipe-pick", <RecipePickerSheet day={day} />)} />
    );

  return (
    <div className="p-4">
      <SheetHeader title="Kies een recept" onClose={pop} />
      {recipes !== undefined && recipes.length === 0 ? (
        <div className="py-6 text-center">
          <p className="mb-4 text-[14px] leading-snug text-muted">
            Je hebt nog geen recepten. Bewaar een maaltijd uit je dagboek als recept, of maak er nu een.
          </p>
          <button
            type="button"
            onClick={() => replace("food-recipe-edit", <RecipeEditorSheet />)}
            className="rounded-xl bg-blue px-5 py-3 text-[14.5px] font-bold text-white"
          >
            Nieuw recept
          </button>
        </div>
      ) : (
        <>
          <input
            type="search"
            autoFocus
            placeholder="Zoek een recept…"
            aria-label="Zoek een recept"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="mb-3 w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
          />
          {recipes === undefined ? (
            <p className="py-6 text-center text-sm text-muted-2">Laden…</p>
          ) : matches.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-2">Niets gevonden.</p>
          ) : (
            <div className="overflow-hidden rounded-card bg-surface">
              {matches.map((r) => {
                const per = divideNutrients(savedRecipeTotals(r), r.servings);
                return (
                  <button
                    key={r._id}
                    type="button"
                    onClick={() => pick(r)}
                    className="flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left last:border-b-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-semibold">{r.name}</div>
                      <div className="text-[12.5px] text-muted tabular-nums">
                        {r.items.length} ingrediënten · {formatAmount(per.kcal)} kcal per portie
                      </div>
                    </div>
                    <ChevronRight className="h-4.5 w-4.5 text-muted-2" />
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
