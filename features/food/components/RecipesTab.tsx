"use client";

import { useQuery } from "convex/react";
import { Lightbulb } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import { Skeleton } from "@/shared/ui/Skeleton";
import { useSheet } from "@/shared/ui/SheetHost";
import { divideNutrients, savedRecipeTotals } from "../lib/recipes";
import { NutritionTable } from "./NutritionTable";
import { RecipeAddSheet } from "./RecipeAddSheet";
import { RecipeEditorSheet } from "./RecipeEditorSheet";
import { searchByName } from "../lib/search";

export function RecipesTab({ day }: { day: string }) {
  const recipes = useQuery(api.food.listRecipes);
  const { push, replace } = useSheet();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = useMemo(
    () => searchByName(recipes ?? [], (r) => r.name, q),
    [recipes, q]
  );

  return (
    <div>
      <div className="mb-5 flex gap-2">
        <label htmlFor="recipe-search" className="sr-only">
          Zoek een recept
        </label>
        <input
          id="recipe-search"
          type="search"
          placeholder={recipes?.length ? `Zoek in ${recipes.length} recepten…` : "Zoek een recept…"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-0 flex-1 rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
        />
        <button
          type="button"
          onClick={() => push("food-recipe-edit", <RecipeEditorSheet initialName={query.trim()} />)}
          className="shrink-0 rounded-[6px] bg-beige px-4 text-[14px] font-medium text-bg"
        >
          + Nieuw
        </button>
      </div>

      {recipes === undefined ? (
        <Skeleton className="h-60 w-full rounded-card" />
      ) : matches.length === 0 && recipes.length > 0 ? (
        <p className="py-10 text-center text-sm text-muted-2">Geen recepten gevonden.</p>
      ) : matches.length > 0 ? (
        <div className="rounded-card bg-surface px-4.5 md:px-6 pt-5 pb-1.5">
          <p className="mb-3 text-[13px] text-muted">Tik op een recept om het toe te voegen.</p>
          <NutritionTable
            firstLabel="Per portie"
            rows={matches.map((r) => ({
              key: r._id,
              title: r.name,
              values: divideNutrients(savedRecipeTotals(r), r.servings),
              onOpen: () =>
                push(
                  "food-recipe-add",
                  <RecipeAddSheet
                    recipe={r}
                    day={day}
                    onEdit={() => replace("food-recipe-edit", <RecipeEditorSheet existing={r} />)}
                  />
                ),
            }))}
          />
        </div>
      ) : null}

      <div className="mt-10 flex gap-3 rounded-card bg-surface p-5">
        <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-blue" strokeWidth={2} />
        <p className="text-[13px] leading-snug text-muted">
          <b className="text-ink">Sneller:</b> staat een maaltijd al in je dagboek? Tik daar op{" "}
          <span className="font-medium text-blue">Bewaar als recept</span>, geef hem een naam en klaar.
        </p>
      </div>
    </div>
  );
}
